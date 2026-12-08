/**
 * GuiaRemisionPDF.js
 *
 * Representación impresa (PDF) de la Guía de Remisión Electrónica REMITENTE (09), con el diseño de la guía del portal de SUNAT
 * (remitente, traslado, destinatario, bienes, transportista, vehículos y conductores) más el logo y los datos de la empresa
 * emisora, igual que los comprobantes electrónicos. Usa pdf-lib y reutiliza los helpers de ComprobanteElectronicoPDF.js.
 *
 * Los datos salen de la propia guía (lo que se firmó y envió a SUNAT), no del movimiento de almacén: así el PDF dice lo mismo
 * que el XML. Estructura esperada: ver `GuiaRemisionDatos` en ublGuiaRemision.builder.js (backend), más `empresa` con
 * id, logo, dirección, teléfono y correo, y `descripcionMotivo` (texto del catálogo 20 del motivo de traslado).
 */

import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import { getPersonalPorId } from "../../api/personal";
import { limpiar, ajustarTexto, formatearFecha, incrustarLogo } from "../preFactura/ComprobanteElectronicoPDF";

const A4 = [595.28, 841.89];
const MARGEN = 40;
const AZUL = rgb(0.16, 0.5, 0.73);
const GRIS = rgb(0.45, 0.45, 0.45);
const NEGRO = rgb(0, 0, 0);

const MODALIDAD = { "01": "Público", "02": "Privado" };
const TIPO_DOCUMENTO = { 1: "DOCUMENTO NACIONAL DE IDENTIDAD", 6: "REGISTRO ÚNICO DE CONTRIBUYENTES", 4: "CARNET DE EXTRANJERÍA", 7: "PASAPORTE" };
const SI_NO = (valor) => (valor ? "SI" : "NO");

const formatearFechaHora = (fecha) => {
  const d = new Date(fecha);
  const hora = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hour12: true }).format(d);
  return `${formatearFecha(d)} ${hora.toUpperCase().replace(/\./g, "")}`;
};

// Iniciales del usuario que genera el PDF (mismo criterio que los comprobantes): primera letra de cada nombre y apellido de su ficha de Personal
const inicialesUsuario = async () => {
  const usuario = useAuthStore.getState().usuario;
  let nombre = "";
  if (usuario?.personalId) {
    try {
      const personal = await getPersonalPorId(usuario.personalId);
      nombre = `${personal?.nombres || ""} ${personal?.apellidos || ""}`.trim();
    } catch (error) {
      console.error("No se pudo obtener el personal del usuario para las iniciales de la guía:", error);
    }
  }
  return limpiar(nombre || usuario?.nombreCompleto || "").split(/\s+/).filter(Boolean).map((p) => p[0]).join("").toUpperCase();
};

/**
 * Genera los bytes del PDF de la guía de remisión remitente.
 * @param {Object} g - Guía normalizada (ver encabezado del archivo)
 */
export async function generarPDFGuiaRemision(g) {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const [ANCHO, ALTO] = A4;
  const anchoUtil = ANCHO - MARGEN * 2;

  let page = pdfDoc.addPage(A4);
  let y = ALTO - MARGEN;

  const texto = (t, x, yy, { size = 8, bold = false, color = NEGRO, alinear = "izq", ancho = 0 } = {}) => {
    const f = bold ? fontBold : font;
    const limpio = limpiar(t);
    let xx = x;
    if (alinear === "der") xx = x + ancho - f.widthOfTextAtSize(limpio, size);
    if (alinear === "centro") xx = x + (ancho - f.widthOfTextAtSize(limpio, size)) / 2;
    page.drawText(limpio, { x: xx, y: yy, size, font: f, color });
  };
  const caja = (x, yTope, ancho, alto, grosor = 1) => page.drawRectangle({ x, y: yTope - alto, width: ancho, height: alto, borderColor: NEGRO, borderWidth: grosor });

  // Nueva hoja cuando no queda espacio para el siguiente bloque
  const asegurar = (alto) => {
    if (y - alto < MARGEN + 30) {
      page = pdfDoc.addPage(A4);
      y = ALTO - MARGEN;
    }
  };

  // Línea "Etiqueta: valor" con la etiqueta en negrita; el valor se parte en el ancho disponible. Devuelve la altura usada
  const filaEtiquetada = (etiqueta, valor, x, yy, ancho) => {
    const anchoEtiqueta = fontBold.widthOfTextAtSize(`${etiqueta}:`, 8) + 4;
    const lineas = ajustarTexto(valor || "-", font, 8, Math.max(40, ancho - anchoEtiqueta));
    texto(`${etiqueta}:`, x, yy, { bold: true });
    lineas.forEach((l, i) => texto(l, x + anchoEtiqueta, yy - i * 10));
    return lineas.length * 10;
  };

  // ───────────── ENCABEZADO: emisor a la izquierda, cuadro de la guía a la derecha ─────────────
  const anchoCuadro = 190;
  const xCuadro = ANCHO - MARGEN - anchoCuadro;
  const logo = await incrustarLogo(pdfDoc, g.empresa);
  let xEmisor = MARGEN;
  if (logo) {
    const dims = logo.size();
    const anchoLogo = 90;
    const altoLogo = Math.min(anchoLogo / (dims.width / dims.height), 70);
    page.drawImage(logo, { x: MARGEN, y: y - altoLogo, width: anchoLogo, height: altoLogo });
    xEmisor = MARGEN + anchoLogo + 10;
  }
  const anchoEmisor = xCuadro - xEmisor - 10;
  let yEmisor = y - 10;
  for (const linea of ajustarTexto(g.empresa?.razonSocial || "EMPRESA", fontBold, 11, anchoEmisor)) {
    texto(linea, xEmisor, yEmisor, { size: 11, bold: true });
    yEmisor -= 13;
  }
  if (g.empresa?.direccion) yEmisor -= filaEtiquetada("Dirección", g.empresa.direccion, xEmisor, yEmisor, anchoEmisor);
  const contacto = [g.empresa?.telefono && `Teléfono: ${g.empresa.telefono}`, g.empresa?.email && `Correo: ${String(g.empresa.email).trim().toLowerCase()}`].filter(Boolean);
  if (contacto.length > 0) {
    texto(contacto.join("   |   "), xEmisor, yEmisor, { color: GRIS });
    yEmisor -= 10;
  }

  const altoCuadro = 82;
  caja(xCuadro, y, anchoCuadro, altoCuadro, 1.5);
  texto(`R.U.C. ${g.empresa?.ruc || "-"}`, xCuadro, y - 20, { size: 12, bold: true, alinear: "centro", ancho: anchoCuadro });
  texto("GUÍA DE REMISIÓN ELECTRÓNICA", xCuadro, y - 38, { size: 9.5, bold: true, alinear: "centro", ancho: anchoCuadro });
  texto("REMITENTE", xCuadro, y - 52, { size: 9, bold: true, alinear: "centro", ancho: anchoCuadro });
  const numero = g.numeroCompleto || `${String(g.serie).toUpperCase()} - ${String(g.correlativo).padStart(8, "0")}`;
  texto(`N° ${numero}`, xCuadro, y - 72, { size: 12, bold: true, alinear: "centro", ancho: anchoCuadro });
  y = Math.min(y - altoCuadro, yEmisor) - 14;

  // ───────────── FECHA, TRASLADO Y PUNTOS ─────────────
  const mitad = anchoUtil / 2 - 6;
  const xDer = MARGEN + mitad + 12;
  y -= filaEtiquetada("Fecha y hora de emisión", formatearFechaHora(g.fechaEmision), MARGEN, y, anchoUtil) + 6;

  const filaDoble = (izq, der) => {
    const altoIzq = filaEtiquetada(izq[0], izq[1], MARGEN, y, mitad);
    const altoDer = der ? filaEtiquetada(der[0], der[1], xDer, y, mitad) : 0;
    y -= Math.max(altoIzq, altoDer) + 5;
  };
  const punto = (p) => [p?.direccion, p?.ubigeoDescripcion].filter(Boolean).join(" - ");
  filaDoble(["Fecha de inicio de traslado", formatearFecha(g.fechaInicioTraslado)], ["Punto de partida", punto(g.partida)]);
  filaDoble(["Motivo de traslado", g.descripcionMotivo || g.descripcionMotivoTraslado || g.codigoMotivoTraslado], ["Punto de llegada", punto(g.llegada)]);

  const docDest = TIPO_DOCUMENTO[Number(g.destinatario?.tipoDocumento || 6)] || "DOCUMENTO";
  y -= filaEtiquetada("Datos del Destinatario", `${g.destinatario?.razonSocial || "-"} - ${docDest} N° ${g.destinatario?.numeroDocumento || "-"}`, MARGEN, y, anchoUtil) + 8;

  // ───────────── BIENES POR TRANSPORTAR ─────────────
  texto("Bienes por transportar:", MARGEN, y, { bold: true });
  y -= 6;
  const columnas = [
    { titulo: "N°", ancho: 28, alinear: "centro" },
    { titulo: "CÓDIGO", ancho: 70, alinear: "izq" },
    { titulo: "DESCRIPCIÓN DETALLADA", ancho: anchoUtil - 28 - 70 - 70 - 70, alinear: "izq" },
    { titulo: "UNIDAD DE\nMEDIDA", ancho: 70, alinear: "centro" },
    { titulo: "CANTIDAD", ancho: 70, alinear: "der" },
  ];
  const cabeceraTabla = () => {
    page.drawRectangle({ x: MARGEN, y: y - 22, width: anchoUtil, height: 22, color: rgb(0.93, 0.95, 0.97), borderColor: NEGRO, borderWidth: 0.8 });
    let x = MARGEN;
    for (const col of columnas) {
      col.titulo.split("\n").forEach((t, k) => texto(t, x + 2, y - 9 - k * 8, { size: 7, bold: true, alinear: col.alinear === "izq" ? "izq" : "centro", ancho: col.ancho - 4 }));
      x += col.ancho;
    }
    y -= 22;
  };
  cabeceraTabla();
  for (const [indice, d] of (g.detalles || []).entries()) {
    const lineas = ajustarTexto(d.descripcion, font, 8, columnas[2].ancho - 6);
    const alto = lineas.length * 10 + 6;
    if (y - alto < MARGEN + 30) {
      asegurar(9999);
      cabeceraTabla();
    }
    page.drawRectangle({ x: MARGEN, y: y - alto, width: anchoUtil, height: alto, borderColor: rgb(0.7, 0.72, 0.76), borderWidth: 0.5 });
    texto(String(d.numero || indice + 1), MARGEN, y - 10, { alinear: "centro", ancho: columnas[0].ancho });
    texto(d.codigo || "", MARGEN + columnas[0].ancho + 3, y - 10);
    lineas.forEach((l, k) => texto(l, MARGEN + columnas[0].ancho + columnas[1].ancho + 3, y - 10 - k * 10));
    const xUnidad = MARGEN + columnas[0].ancho + columnas[1].ancho + columnas[2].ancho;
    texto(d.unidad || "", xUnidad, y - 10, { alinear: "centro", ancho: columnas[3].ancho });
    texto(Number(d.cantidad).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 3 }), xUnidad + columnas[3].ancho, y - 10, { alinear: "der", ancho: columnas[4].ancho - 4 });
    y -= alto;
  }
  y -= 10;

  // ───────────── PESO, INDICADORES Y DATOS DEL TRASLADO ─────────────
  asegurar(110);
  const ind = g.indicadores || {};
  filaDoble(["Unidad de Medida del Peso Bruto", g.unidadPeso || "KGM"], ["Indicador de retorno de vehículo con envases o embalajes vacíos", SI_NO(ind.retornoEnvases)]);
  filaDoble(["Peso Bruto total de la carga", Number(g.pesoBrutoTotal).toLocaleString("en-US", { maximumFractionDigits: 3 })], ["Indicador para registrar vehículos y conductores del transportista", SI_NO(ind.registrarVehiculosConductores)]);
  y -= 4;
  texto("Datos del traslado:", MARGEN, y, { bold: true });
  y -= 12;
  filaDoble(["Modalidad de Traslado", MODALIDAD[g.codigoModalidadTransporte] || "-"]);
  filaDoble(["Indicador de transbordo programado", SI_NO(ind.transbordo)]);
  filaDoble(["Indicador de traslado en vehículos de categoría M1 o L", SI_NO(ind.vehiculoM1L)]);

  // ───────────── TRANSPORTISTA, VEHÍCULOS Y CONDUCTORES ─────────────
  if (g.transportista) {
    asegurar(50);
    y -= 4;
    texto("Datos del transportista:", MARGEN, y, { bold: true });
    y -= 12;
    const docTrans = TIPO_DOCUMENTO[Number(g.transportista.tipoDocumento || 6)] || "DOCUMENTO";
    y -= filaEtiquetada("Transportista", `${g.transportista.razonSocial} - ${docTrans} N° ${g.transportista.numeroDocumento}`, MARGEN, y, anchoUtil) + 4;
    if (g.transportista.registroMtc) y -= filaEtiquetada("Número de registro del MTC", g.transportista.registroMtc, MARGEN, y, anchoUtil) + 4;
  }
  const vehiculos = (g.vehiculos || []).filter((v) => v.placa);
  if (vehiculos.length > 0) {
    asegurar(30 + vehiculos.length * 22);
    y -= 4;
    texto("Datos de los vehículos:", MARGEN, y, { bold: true });
    y -= 12;
    vehiculos.forEach((v, i) => {
      y -= filaEtiquetada(i === 0 ? "Principal" : "Secundario", `Número de placa: ${v.placa}${v.tuce ? `   TUCE o Certificado de Habilitación Vehicular: ${v.tuce}` : ""}`, MARGEN + 8, y, anchoUtil - 8) + 4;
    });
  }
  const conductores = (g.conductores || []).filter((c) => c.numeroDocumento);
  if (conductores.length > 0) {
    asegurar(30 + conductores.length * 24);
    y -= 4;
    texto("Datos de los conductores:", MARGEN, y, { bold: true });
    y -= 12;
    conductores.forEach((c, i) => {
      const doc = TIPO_DOCUMENTO[Number(c.tipoDocumento || 1)] || "DOCUMENTO";
      y -= filaEtiquetada(i === 0 ? "Principal" : "Secundario", `${c.apellidos} ${c.nombres} - ${doc} N° ${c.numeroDocumento}`, MARGEN + 8, y, anchoUtil - 8) + 3;
      y -= filaEtiquetada("Número de licencia de conducir", c.licencia, MARGEN + 8, y, anchoUtil - 8) + 4;
    });
  }

  if (g.observaciones) {
    asegurar(30);
    y -= 4;
    y -= filaEtiquetada("Observaciones", g.observaciones, MARGEN, y, anchoUtil) + 6;
  }

  // ───────────── PIE: leyenda, iniciales del usuario, numeración y marca de prueba ─────────────
  const iniciales = await inicialesUsuario();
  const esDemo = String(g.empresa?.facturacionElectronicaEntorno || "").toUpperCase() !== "PRODUCCION";
  const paginas = pdfDoc.getPages();
  paginas.forEach((p, i) => {
    p.drawText(limpiar("Esta es una representación impresa de la Guía de Remisión Electrónica generada en el sistema. Puede verificarla utilizando su clave SOL."), { x: MARGEN, y: 34, size: 6.5, font, color: GRIS });
    if (iniciales) p.drawText(iniciales, { x: MARGEN, y: 20, size: 8, font: fontBold, color: GRIS });
    if (esDemo) {
      const marca = "DOCUMENTO DE PRUEBA - SIN VALOR TRIBUTARIO";
      p.drawText(marca, { x: (ANCHO - fontBold.widthOfTextAtSize(marca, 8)) / 2, y: 20, size: 8, font: fontBold, color: rgb(0.8, 0.1, 0.1) });
    }
    const pie = `Pág. ${i + 1} de ${paginas.length}`;
    p.drawText(pie, { x: ANCHO - MARGEN - font.widthOfTextAtSize(pie, 7), y: 20, size: 7, font, color: GRIS });
  });

  return await pdfDoc.save();
}
