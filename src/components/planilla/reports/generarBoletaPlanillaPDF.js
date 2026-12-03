// src/components/planilla/reports/generarBoletaPlanillaPDF.js
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

const formatearMonto = (valor) =>
  Number(valor || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatearFecha = (fecha) =>
  fecha ? new Date(fecha).toLocaleDateString("es-PE", { timeZone: "UTC" }) : "-";

// Periodo en el formato de PLAME: MM/AAAA, tomado de la fecha fin (igual que AFPnet y PLAME)
const periodoPlame = (fechaFin) => {
  if (!fechaFin) return "-";
  const f = new Date(fechaFin);
  return `${String(f.getUTCMonth() + 1).padStart(2, "0")}/${f.getUTCFullYear()}`;
};

// ── Paleta: un solo color de acento (el del logo de la empresa) con sus tintes, más grises neutros ──────────────
const COLOR_RESPALDO = [0.12, 0.27, 0.45]; // azul sobrio cuando la empresa no tiene logo o no se puede leer
const mezclarConBlanco = (c, proporcionBlanco) => c.map((v) => v + (1 - v) * proporcionBlanco);
const aRgb = (c) => rgb(c[0], c[1], c[2]);

/** Color dominante del logo (ignora blancos, negros y grises) para usarlo como acento; null si no se puede determinar */
const colorDominanteDelLogo = async (bytes, esPng) => {
  try {
    const mapa = await createImageBitmap(new Blob([bytes], { type: esPng ? "image/png" : "image/jpeg" }));
    const lado = 48;
    const lienzo = document.createElement("canvas");
    lienzo.width = lado;
    lienzo.height = lado;
    const contexto = lienzo.getContext("2d", { willReadFrequently: true });
    contexto.drawImage(mapa, 0, 0, lado, lado);
    const { data } = contexto.getImageData(0, 0, lado, lado);
    const cubos = new Map();
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (a < 200 || (max > 235 && min > 215) || max < 40 || max - min < 28) continue;
      const clave = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      const cubo = cubos.get(clave) || { n: 0, r: 0, g: 0, b: 0 };
      cubo.n += 1; cubo.r += r; cubo.g += g; cubo.b += b;
      cubos.set(clave, cubo);
    }
    const mayor = [...cubos.values()].sort((x, y) => y.n - x.n)[0];
    if (!mayor) return null;
    let color = [mayor.r / mayor.n / 255, mayor.g / mayor.n / 255, mayor.b / mayor.n / 255];
    // Un acento demasiado claro no se lee con texto blanco encima: se oscurece
    const luminancia = 0.299 * color[0] + 0.587 * color[1] + 0.114 * color[2];
    if (luminancia > 0.5) color = color.map((v) => v * 0.65);
    return color;
  } catch {
    return null;
  }
};

/** Carga el logo de la empresa y su color de acento; sin logo, la boleta usa el azul de respaldo */
const cargarLogo = async (pdfDoc, empresa) => {
  if (!empresa?.logo || !empresa?.id) return { imagen: null, color: null };
  try {
    const respuesta = await fetch(`${import.meta.env.VITE_API_URL}/empresas-logo/${empresa.id}/logo`);
    if (!respuesta.ok) return { imagen: null, color: null };
    const bytes = await respuesta.arrayBuffer();
    const esPng = empresa.logo.toLowerCase().includes(".png");
    const imagen = esPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
    return { imagen, color: await colorDominanteDelLogo(bytes, esPng) };
  } catch (error) {
    console.error("Error al cargar el logo de la empresa:", error);
    return { imagen: null, color: null };
  }
};

/** Carga la firma del gerente general (ficha de Personal, campo urlFirma); sin firma, el espacio queda vacío para firmar a mano */
const cargarFirma = async (pdfDoc, persona) => {
  if (!persona?.urlFirma) return null;
  try {
    const url = persona.urlFirma.startsWith("http") ? persona.urlFirma : `${import.meta.env.VITE_UPLOADS_URL}/personal-firmas/${persona.urlFirma}`;
    const respuesta = await fetch(url);
    if (!respuesta.ok) return null;
    const bytes = await respuesta.arrayBuffer();
    return persona.urlFirma.toLowerCase().includes(".png") ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
  } catch (error) {
    console.error("Error al cargar la firma del gerente general:", error);
    return null;
  }
};

/** Agrupa las suspensiones iguales (mismo tipo y motivo) sumando sus días: dos días de descanso vacacional salen como una sola fila de 2 */
const agruparSuspensiones = (suspensiones) => {
  const grupos = new Map();
  for (const s of suspensiones) {
    const codigo = s.tipoSuspensionLaboral?.codigoPlame || "";
    const motivo = s.tipoSuspensionLaboral?.descripcion || "";
    const clave = `${codigo}|${motivo}`;
    grupos.set(clave, { codigo, motivo, dias: (grupos.get(clave)?.dias || 0) + Number(s.dias || 0) });
  }
  return [...grupos.values()];
};

/**
 * Genera la boleta de pago en PDF de un trabajador, con los datos del reporte R08 de PLAME ("Trabajador - Datos de boleta de pago"):
 * logo y datos del empleador, datos del trabajador, jornada (días laborados, no laborados, subsidiados y horas), motivos de suspensión
 * agrupados, ingresos con su código PLAME, descuentos, neto y aportes del empleador.
 * Todo va en tablas con líneas de cuadrícula y filas alternadas; el color de acento sale del logo de la empresa.
 * Los conceptos ocultos en boleta, los de importe cero y las provisiones no se imprimen.
 *
 * @param {Object} data
 * @param {Object} data.planilla - Planilla (empresa, descripción, fechas); en la boleta mensual, el periodo del mes
 * @param {Object} data.trabajador - Boleta del trabajador con su personal, conceptos y suspensiones
 * @returns {Promise<Blob>} PDF generado
 */
export async function generarBoletaPlanillaPDF(data) {
  const { planilla, trabajador } = data;
  const empresa = planilla.empresa || {};
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontNormal = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const { imagen: logo, color: colorLogo } = await cargarLogo(pdfDoc, empresa);

  const base = colorLogo || COLOR_RESPALDO;
  const COLOR = {
    acento: aRgb(base),
    tinte: aRgb(mezclarConBlanco(base, 0.88)),
    tinteMedio: aRgb(mezclarConBlanco(base, 0.78)),
    blanco: rgb(1, 1, 1),
    franja: rgb(0.962, 0.966, 0.974),
    grilla: rgb(0.74, 0.76, 0.8),
    gris: rgb(0.35, 0.37, 0.4),
    texto: rgb(0.1, 0.1, 0.12),
  };

  const ANCHO = 595;
  const ALTO = 842;
  const margen = 36;
  const anchoUtil = ANCHO - margen * 2;
  const ALTO_FILA = 15;
  let pagina = pdfDoc.addPage([ANCHO, ALTO]);
  let numeroPagina = 1;
  let y = ALTO - 36;

  const anchoTexto = (valor, size, bold) => (bold ? fontBold : fontNormal).widthOfTextAtSize(String(valor ?? ""), size);
  /** Recorta el texto con "..." para que no se salga de su celda */
  const ajustar = (valor, ancho, size, bold) => {
    let t = String(valor ?? "");
    if (anchoTexto(t, size, bold) <= ancho) return t;
    while (t.length > 1 && anchoTexto(`${t}...`, size, bold) > ancho) t = t.slice(0, -1);
    return `${t}...`;
  };
  const texto = (valor, x, yPos, { size = 8, bold = false, color = COLOR.texto } = {}) =>
    pagina.drawText(String(valor ?? ""), { x, y: yPos, size, font: bold ? fontBold : fontNormal, color });
  const textoCentro = (valor, yPos, opciones = {}) =>
    texto(valor, (ANCHO - anchoTexto(valor, opciones.size || 8, opciones.bold)) / 2, yPos, opciones);
  const textoCentroEn = (valor, xCentro, yPos, opciones = {}) =>
    texto(valor, xCentro - anchoTexto(valor, opciones.size || 8, opciones.bold) / 2, yPos, opciones);

  /**
   * Fila de tabla con líneas de cuadrícula. `celdas`: [{ t: texto, w: ancho, align: "left" | "right" | "center", bold, color, fondo }].
   * Las celdas sin fondo propio toman el de la fila (para las franjas alternadas).
   */
  const fila = (celdas, { fondo = null, alto = ALTO_FILA, size = 8 } = {}) => {
    asegurarEspacio(alto + 2);
    let x = margen;
    for (const celda of celdas) {
      const relleno = celda.fondo || fondo;
      pagina.drawRectangle({ x, y: y - alto, width: celda.w, height: alto, color: relleno || undefined, borderColor: COLOR.grilla, borderWidth: 0.4 });
      const tam = celda.size || size;
      const contenido = ajustar(celda.t, celda.w - 8, tam, celda.bold);
      const ancho = anchoTexto(contenido, tam, celda.bold);
      const xTexto = celda.align === "right" ? x + celda.w - 4 - ancho : celda.align === "center" ? x + (celda.w - ancho) / 2 : x + 4;
      texto(contenido, xTexto, y - alto + (alto - tam) / 2 + 1.5, { size: tam, bold: celda.bold, color: celda.color || COLOR.texto });
      x += celda.w;
    }
    y -= alto;
  };

  // Banda del título de la boleta (se repite en cada hoja)
  const bandaTitulo = () => {
    pagina.drawRectangle({ x: margen, y: y - 24, width: anchoUtil, height: 28, color: COLOR.acento });
    textoCentro("BOLETA DE PAGO", y - 15, { size: 14, bold: true, color: COLOR.blanco });
    texto(`Página ${numeroPagina}`, ANCHO - margen - 6 - anchoTexto(`Página ${numeroPagina}`, 7.5), y - 14, { size: 7.5, color: COLOR.blanco });
    y -= 30;
  };
  // Si no cabe lo que sigue, continúa en otra hoja con el mismo título
  function asegurarEspacio(necesario) {
    if (y - necesario > 50) return;
    pagina = pdfDoc.addPage([ANCHO, ALTO]);
    numeroPagina += 1;
    y = ALTO - 36;
    bandaTitulo();
    y -= 6;
  }

  // Logo y datos del empleador
  let alturaLogo = 0;
  if (logo) {
    const tamano = logo.size();
    const ancho = Math.min(80, tamano.width);
    alturaLogo = Math.min(52, (ancho / tamano.width) * tamano.height);
    const anchoFinal = (alturaLogo / tamano.height) * tamano.width;
    pagina.drawImage(logo, { x: margen, y: y - alturaLogo + 8, width: anchoFinal, height: alturaLogo });
  }
  const xDatos = logo ? margen + 92 : margen;
  texto(empresa.razonSocial || "-", xDatos, y, { size: 11, bold: true, color: COLOR.acento });
  texto(`RUC: ${empresa.ruc || "-"}`, xDatos, y - 12, { size: 8.5 });
  const direccion = [empresa.direccion, empresa.telefono && `Tel.: ${empresa.telefono}`].filter(Boolean).join("   |   ");
  if (direccion) texto(ajustar(direccion, ANCHO - margen - xDatos, 7.5), xDatos, y - 23, { size: 7.5, color: COLOR.gris });
  y -= Math.max(alturaLogo, 34) + 6;

  bandaTitulo();
  y -= 4;
  textoCentro(`Periodo: ${periodoPlame(planilla.fechaFin)}   |   ${planilla.descripcion || ""}   |   del ${formatearFecha(planilla.fechaInicio)} al ${formatearFecha(planilla.fechaFin)}`, y - 8, { size: 8, color: COLOR.gris });
  y -= 18;

  // Datos del trabajador: tabla de cuatro columnas (etiqueta y valor, dos veces por fila)
  const personal = trabajador.personal || {};
  const categoria = trabajador.esPescador ? "PESCADOR" : trabajador.esObrero ? "OBRERO" : "EMPLEADO";
  const A4 = [92, 170, 92, anchoUtil - 354];
  const etiqueta = (t, w) => ({ t, w, bold: true, fondo: COLOR.tinte, color: COLOR.acento });
  const datos = (t, w, align = "left") => ({ t, w, align });
  const filaDatos = (e1, v1, e2, v2, alineaV2 = "left") => fila([etiqueta(e1, A4[0]), datos(v1, A4[1]), etiqueta(e2, A4[2]), datos(v2, A4[3], alineaV2)], { fondo: COLOR.blanco });
  filaDatos("Documento", personal.numeroDocumento || "-", "Nombres y apellidos", `${personal.apellidos || ""} ${personal.nombres || ""}`.trim());
  filaDatos("Fecha de ingreso", formatearFecha(personal.fechaIngreso), "Cargo", personal.cargo?.descripcion || "-");
  filaDatos("Categoría", categoria, "Régimen pensionario", personal.entidadPension?.descripcion || "-");
  filaDatos("CUSPP", personal.cuspp || "-", "Remuneración básica", `S/ ${formatearMonto(trabajador.remuneracionBasica)}`, "right");
  y -= 8;

  // Jornada laboral: días laborados, no laborados, subsidiados y horas de jornada ordinaria
  fila([{ t: "JORNADA LABORAL", w: anchoUtil, bold: true, color: COLOR.blanco, fondo: COLOR.acento }]);
  const horas = trabajador.horasJornada;
  const J = [anchoUtil / 4 - 22, 44, anchoUtil / 4 + 22, 44];
  const jornada = (e1, v1, e2, v2) => fila([
    etiqueta(e1, J[0]), datos(v1, J[1], "right"), etiqueta(e2, J[2]), datos(v2, J[3] + anchoUtil / 2 - 88, "right"),
  ], { fondo: COLOR.blanco });
  jornada("Días laborados", String(Number(trabajador.diasTrabajados)), "Días no laborados", String(Number(trabajador.diasNoLaborados || 0)));
  jornada("Días subsidiados", String(Number(trabajador.diasSubsidiados || 0)), "Jornada ordinaria (horas)", horas === null || horas === undefined ? "-" : formatearMonto(horas).replace(/\.00$/, ""));
  y -= 8;

  // Motivos de suspensión de labores (los iguales se acumulan)
  const suspensiones = agruparSuspensiones(trabajador.suspensiones || []);
  if (suspensiones.length > 0) {
    const S = [50, anchoUtil - 110, 60];
    fila([
      { t: "Tipo", w: S[0], bold: true, color: COLOR.blanco, fondo: COLOR.acento, align: "center" },
      { t: "Motivo de suspensión", w: S[1], bold: true, color: COLOR.blanco, fondo: COLOR.acento },
      { t: "N.º días", w: S[2], bold: true, color: COLOR.blanco, fondo: COLOR.acento, align: "right" },
    ]);
    suspensiones.forEach((s, i) => fila([
      { t: s.codigo, w: S[0], align: "center" }, { t: s.motivo, w: S[1] }, { t: String(s.dias), w: S[2], align: "right" },
    ], { fondo: i % 2 ? COLOR.franja : COLOR.blanco }));
    y -= 8;
  }

  // Cuadro de conceptos: código, concepto y tres columnas de importes (ingresos, descuentos y neto)
  const visibles = (trabajador.conceptos || []).filter(
    (c) => c.conceptoPlanilla?.visibleEnBoleta !== false && c.naturaleza !== "PROVISION" && Number(c.monto) !== 0,
  );
  const COL_IMPORTE = 84;
  const C = [48, anchoUtil - 48 - COL_IMPORTE * 3, COL_IMPORTE, COL_IMPORTE, COL_IMPORTE];
  const cabecera = (t, w, align) => ({ t, w, bold: true, color: COLOR.blanco, fondo: COLOR.acento, align });
  fila([cabecera("Código", C[0], "center"), cabecera("Conceptos", C[1]), cabecera("Ingresos", C[2], "right"), cabecera("Descuentos", C[3], "right"), cabecera("Neto", C[4], "right")], { alto: 17 });

  // Sección con su banda de título y su subtotal; el importe va en la columna que le corresponde
  const seccion = (nombre, naturaleza, indiceColumna, total, rotuloTotal) => {
    const filas = visibles.filter((c) => c.naturaleza === naturaleza);
    if (filas.length === 0) return;
    asegurarEspacio(60);
    fila([{ t: nombre, w: anchoUtil, bold: true, color: COLOR.acento, fondo: COLOR.tinteMedio }]);
    const importe = (valor, bold) => C.map((w, i) => ({ t: i === indiceColumna ? formatearMonto(valor) : "", w, align: "right", bold }));
    filas.forEach((f, i) => {
      const celdas = importe(f.monto, false);
      celdas[0] = { t: f.conceptoPlanilla?.codigoPlame || "", w: C[0], align: "center" };
      celdas[1] = { t: f.descripcion, w: C[1] };
      fila(celdas, { fondo: i % 2 ? COLOR.franja : COLOR.blanco });
    });
    const subtotal = importe(total, true);
    subtotal[0] = { t: "", w: C[0] };
    subtotal[1] = { t: rotuloTotal, w: C[1], bold: true, color: COLOR.acento };
    fila(subtotal, { fondo: COLOR.tinte });
  };
  seccion("Ingresos", "INGRESO", 2, trabajador.totalIngresos, "Total ingresos");
  seccion("Descuentos (aportes del trabajador)", "DESCUENTO", 3, trabajador.totalDescuentos, "Total descuentos (aportes del trabajador)");

  // Neto a pagar
  fila(
    [
      { t: "NETO A PAGAR (S/)", w: anchoUtil - COL_IMPORTE * 2, bold: true, size: 11, color: COLOR.blanco, fondo: COLOR.acento },
      { t: formatearMonto(trabajador.totalNeto), w: COL_IMPORTE * 2, bold: true, size: 11, align: "right", color: COLOR.blanco, fondo: COLOR.acento },
    ],
    { alto: 22 },
  );
  y -= 8;

  // Aportes del empleador (no se descuentan al trabajador)
  seccion("Aportes de empleador", "APORTE", 2, trabajador.totalAportesEmpleador, "Total aportes de empleador");

  // Firmas: el empleador firma el gerente general (representante legal de la empresa; si no está definido, quien aprobó la planilla)
  const gerente = planilla.representante || planilla.aprobadorGerente || null;
  const firma = await cargarFirma(pdfDoc, gerente);
  asegurarEspacio(110);
  y -= 80;
  if (firma) {
    const tamano = firma.size();
    const escala = Math.min(150 / tamano.width, 56 / tamano.height);
    pagina.drawImage(firma, { x: margen + 110 - (tamano.width * escala) / 2, y: y + 2, width: tamano.width * escala, height: tamano.height * escala });
  }
  pagina.drawLine({ start: { x: margen + 20, y }, end: { x: margen + 200, y }, thickness: 0.5, color: COLOR.texto });
  pagina.drawLine({ start: { x: ANCHO - margen - 200, y }, end: { x: ANCHO - margen - 20, y }, thickness: 0.5, color: COLOR.texto });
  textoCentroEn("EMPLEADOR", margen + 110, y - 12, { size: 8, bold: true });
  if (gerente) {
    textoCentroEn(`${gerente.apellidos || ""} ${gerente.nombres || ""}`.trim(), margen + 110, y - 22, { size: 7.5, color: COLOR.gris });
    if (gerente.cargo?.descripcion) textoCentroEn(gerente.cargo.descripcion, margen + 110, y - 31, { size: 7, color: COLOR.gris });
  }
  textoCentroEn("TRABAJADOR", ANCHO - margen - 110, y - 12, { size: 8, bold: true });
  textoCentroEn(`${personal.apellidos || ""} ${personal.nombres || ""}`.trim(), ANCHO - margen - 110, y - 22, { size: 7.5, color: COLOR.gris });
  textoCentroEn(`DNI ${personal.numeroDocumento || "-"}`, ANCHO - margen - 110, y - 31, { size: 7, color: COLOR.gris });

  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: "application/pdf" });
}

// Compartidos con la liquidación de beneficios sociales (mismo logo, paleta y firma del gerente)
export { cargarLogo, cargarFirma, COLOR_RESPALDO, mezclarConBlanco, aRgb };
