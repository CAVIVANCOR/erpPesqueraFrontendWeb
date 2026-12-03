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

// Paleta de la boleta
const COLOR = {
  titulo: rgb(0.12, 0.27, 0.45),
  tituloTexto: rgb(1, 1, 1),
  encabezadoTabla: rgb(0.82, 0.88, 0.96),
  datos: rgb(0.95, 0.97, 1),
  ingresos: rgb(0.86, 0.94, 0.87),
  descuentos: rgb(0.99, 0.9, 0.86),
  aportes: rgb(0.93, 0.91, 0.98),
  neto: rgb(1, 0.93, 0.7),
  linea: rgb(0.55, 0.6, 0.68),
  gris: rgb(0.32, 0.32, 0.32),
};

/** Carga el logo de la empresa; si no tiene o no se puede leer, la boleta se imprime sin logo */
const cargarLogo = async (pdfDoc, empresa) => {
  if (!empresa?.logo || !empresa?.id) return null;
  try {
    const respuesta = await fetch(`${import.meta.env.VITE_API_URL}/empresas-logo/${empresa.id}/logo`);
    if (!respuesta.ok) return null;
    const bytes = await respuesta.arrayBuffer();
    return empresa.logo.toLowerCase().includes(".png") ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
  } catch (error) {
    console.error("Error al cargar el logo de la empresa:", error);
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
 * Los conceptos ocultos en boleta y las provisiones no se imprimen.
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
  const logo = await cargarLogo(pdfDoc, empresa);
  const ANCHO = 595;
  const ALTO = 842;
  const margen = 36;
  const anchoUtil = ANCHO - margen * 2;
  let pagina = pdfDoc.addPage([ANCHO, ALTO]);
  let numeroPagina = 1;
  let y = ALTO - 36;

  const texto = (valor, x, yPos, { size = 8.5, bold = false, color = rgb(0, 0, 0) } = {}) =>
    pagina.drawText(String(valor ?? ""), { x, y: yPos, size, font: bold ? fontBold : fontNormal, color });
  const textoDerecha = (valor, xDerecha, yPos, opciones = {}) => {
    const font = opciones.bold ? fontBold : fontNormal;
    texto(valor, xDerecha - font.widthOfTextAtSize(String(valor), opciones.size || 8.5), yPos, opciones);
  };
  const textoCentro = (valor, yPos, opciones = {}) => {
    const font = opciones.bold ? fontBold : fontNormal;
    texto(valor, (ANCHO - font.widthOfTextAtSize(String(valor), opciones.size || 8.5)) / 2, yPos, opciones);
  };
  const linea = (yPos, grosor = 0.5) =>
    pagina.drawLine({ start: { x: margen, y: yPos }, end: { x: ANCHO - margen, y: yPos }, thickness: grosor, color: COLOR.linea });
  const fondo = (yPos, alto, color) => pagina.drawRectangle({ x: margen, y: yPos, width: anchoUtil, height: alto, color });

  // Banda del título de la boleta (se repite en cada hoja)
  const bandaTitulo = () => {
    fondo(y - 7, 24, COLOR.titulo);
    textoCentro("BOLETA DE PAGO", y, { size: 14, bold: true, color: COLOR.tituloTexto });
    textoDerecha(`Página ${numeroPagina}`, ANCHO - margen - 6, y, { size: 7.5, color: COLOR.tituloTexto });
    y -= 22;
  };
  // Si no cabe lo que sigue, continúa en otra hoja con el mismo título
  const asegurarEspacio = (necesario) => {
    if (y - necesario > 50) return;
    pagina = pdfDoc.addPage([ANCHO, ALTO]);
    numeroPagina += 1;
    y = ALTO - 36;
    bandaTitulo();
    y -= 8;
  };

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
  texto(empresa.razonSocial || "-", xDatos, y, { size: 11, bold: true, color: COLOR.titulo });
  texto(`RUC: ${empresa.ruc || "-"}`, xDatos, y - 12, { size: 8.5 });
  const direccion = [empresa.direccion, empresa.telefono && `Tel.: ${empresa.telefono}`].filter(Boolean).join("   |   ");
  if (direccion) texto(direccion.length > 95 ? `${direccion.slice(0, 95)}...` : direccion, xDatos, y - 23, { size: 7.5, color: COLOR.gris });
  y -= Math.max(alturaLogo, 34) + 6;

  bandaTitulo();
  y -= 6;
  textoCentro(`Periodo: ${periodoPlame(planilla.fechaFin)}   |   ${planilla.descripcion || ""}   |   del ${formatearFecha(planilla.fechaInicio)} al ${formatearFecha(planilla.fechaFin)}`, y, { size: 8, color: COLOR.gris });
  y -= 14;

  // Datos del trabajador
  const personal = trabajador.personal || {};
  const categoria = trabajador.esPescador ? "PESCADOR" : trabajador.esObrero ? "OBRERO" : "EMPLEADO";
  const campo = (etiqueta, valor, x, yPos, anchoEtiqueta) => {
    texto(etiqueta, x, yPos, { bold: true });
    texto(valor, x + anchoEtiqueta, yPos);
  };
  fondo(y - 40, 54, COLOR.datos);
  y -= 8;
  campo("Documento:", personal.numeroDocumento || "-", margen + 6, y, 56);
  campo("Nombres y apellidos:", `${personal.apellidos || ""} ${personal.nombres || ""}`.trim(), margen + 190, y, 92);
  y -= 13;
  campo("Fecha de ingreso:", formatearFecha(personal.fechaIngreso), margen + 6, y, 78);
  campo("Cargo:", personal.cargo?.descripcion || "-", margen + 190, y, 34);
  campo("Categoría:", categoria, margen + 410, y, 48);
  y -= 13;
  campo("Régimen pensionario:", personal.entidadPension?.descripcion || "-", margen + 6, y, 92);
  campo("CUSPP:", personal.cuspp || "-", margen + 190, y, 36);
  y -= 13;
  campo("Remuneración básica:", `S/ ${formatearMonto(trabajador.remuneracionBasica)}`, margen + 6, y, 92);
  y -= 14;

  // Jornada laboral: días laborados, no laborados, subsidiados y horas de jornada ordinaria
  fondo(y - 4, 15, COLOR.encabezadoTabla);
  texto("JORNADA LABORAL", margen + 6, y, { size: 9, bold: true, color: COLOR.titulo });
  y -= 15;
  campo("Días laborados:", String(Number(trabajador.diasTrabajados)), margen + 6, y, 66);
  campo("Días no laborados:", String(Number(trabajador.diasNoLaborados || 0)), margen + 140, y, 76);
  campo("Días subsidiados:", String(Number(trabajador.diasSubsidiados || 0)), margen + 290, y, 74);
  const horas = trabajador.horasJornada;
  campo("Jornada ordinaria (horas):", horas === null || horas === undefined ? "-" : formatearMonto(horas).replace(/\.00$/, ""), margen + 410, y, 104);
  y -= 10;

  // Motivos de suspensión de labores (los iguales se acumulan)
  const suspensiones = agruparSuspensiones(trabajador.suspensiones || []);
  if (suspensiones.length > 0) {
    y -= 6;
    fondo(y - 4, 15, COLOR.encabezadoTabla);
    texto("Tipo", margen + 6, y, { bold: true });
    texto("Motivo de suspensión", margen + 44, y, { bold: true });
    textoDerecha("N.º días", ANCHO - margen - 6, y, { bold: true });
    for (const s of suspensiones) {
      asegurarEspacio(16);
      y -= 14;
      texto(s.codigo, margen + 6, y);
      texto(s.motivo, margen + 44, y);
      textoDerecha(String(s.dias), ANCHO - margen - 6, y);
    }
    y -= 4;
  }
  linea(y);

  // Cuadro de conceptos: código, concepto, ingresos, descuentos y neto
  // Los conceptos con importe cero (horas extra, gratificación, adelantos...) no se imprimen: solo lo que realmente se paga o se descuenta
  const visibles = (trabajador.conceptos || []).filter(
    (c) => c.conceptoPlanilla?.visibleEnBoleta !== false && c.naturaleza !== "PROVISION" && Number(c.monto) !== 0,
  );
  const COLUMNA_INGRESO = ANCHO - margen - 150;
  const COLUMNA_DESCUENTO = ANCHO - margen - 78;
  const COLUMNA_NETO = ANCHO - margen - 6;
  y -= 16;
  fondo(y - 4, 16, COLOR.titulo);
  const blanco = { bold: true, color: COLOR.tituloTexto };
  texto("Código", margen + 6, y, blanco);
  texto("Conceptos", margen + 52, y, blanco);
  textoDerecha("Ingresos", COLUMNA_INGRESO, y, blanco);
  textoDerecha("Descuentos", COLUMNA_DESCUENTO, y, blanco);
  textoDerecha("Neto", COLUMNA_NETO, y, blanco);

  // Sección con su banda de color y su subtotal; los importes van alineados a la derecha en la columna que corresponde
  const seccion = (nombre, naturaleza, columna, total, color, rotuloTotal) => {
    const filas = visibles.filter((c) => c.naturaleza === naturaleza);
    if (filas.length === 0) return;
    asegurarEspacio(48);
    y -= 18;
    fondo(y - 4, 15, color);
    texto(nombre, margen + 6, y, { size: 9, bold: true, color: COLOR.titulo });
    for (const fila of filas) {
      asegurarEspacio(18);
      y -= 14;
      texto(fila.conceptoPlanilla?.codigoPlame || "", margen + 6, y);
      texto(fila.descripcion, margen + 52, y);
      textoDerecha(formatearMonto(fila.monto), columna, y);
    }
    y -= 17;
    fondo(y - 4, 16, color);
    texto(rotuloTotal, margen + 52, y, { bold: true });
    textoDerecha(formatearMonto(total), columna, y, { bold: true });
  };
  seccion("Ingresos", "INGRESO", COLUMNA_INGRESO, trabajador.totalIngresos, COLOR.ingresos, "Total ingresos");
  seccion("Descuentos (aportes del trabajador)", "DESCUENTO", COLUMNA_DESCUENTO, trabajador.totalDescuentos, COLOR.descuentos, "Total descuentos (aportes del trabajador)");

  // Neto a pagar
  asegurarEspacio(44);
  y -= 32;
  pagina.drawRectangle({ x: margen, y: y - 8, width: anchoUtil, height: 26, color: COLOR.neto, borderColor: COLOR.linea, borderWidth: 0.7 });
  texto("NETO A PAGAR (S/)", margen + 8, y, { size: 12, bold: true, color: COLOR.titulo });
  textoDerecha(formatearMonto(trabajador.totalNeto), COLUMNA_NETO, y, { size: 12, bold: true, color: COLOR.titulo });

  // Aportes del empleador (no se descuentan al trabajador)
  seccion("Aportes de empleador", "APORTE", COLUMNA_INGRESO, trabajador.totalAportesEmpleador, COLOR.aportes, "Total aportes de empleador");

  // Firmas
  asegurarEspacio(80);
  y -= 70;
  pagina.drawLine({ start: { x: margen + 20, y }, end: { x: margen + 200, y }, thickness: 0.5, color: rgb(0, 0, 0) });
  pagina.drawLine({ start: { x: ANCHO - margen - 200, y }, end: { x: ANCHO - margen - 20, y }, thickness: 0.5, color: rgb(0, 0, 0) });
  texto("EMPLEADOR", margen + 85, y - 12, { size: 8, bold: true });
  texto("TRABAJADOR", ANCHO - margen - 135, y - 12, { size: 8, bold: true });

  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: "application/pdf" });
}
