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

/**
 * Genera la boleta de pago en PDF de un trabajador con el formato del reporte R08 de PLAME
 * ("Trabajador - Datos de boleta de pago"): encabezado del empleador, datos del trabajador, jornada (días laborados, no laborados,
 * subsidiados y horas), motivos de suspensión, ingresos con su código PLAME, descuentos, neto y aportes del empleador.
 * Los conceptos ocultos en boleta y las provisiones no se imprimen.
 *
 * @param {Object} data
 * @param {Object} data.planilla - Planilla (empresa, descripción, fechas); en la boleta mensual, el periodo del mes
 * @param {Object} data.trabajador - Boleta del trabajador con su personal, conceptos y suspensiones
 * @returns {Promise<Blob>} PDF generado
 */
export async function generarBoletaPlanillaPDF(data) {
  const { planilla, trabajador } = data;
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontNormal = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const ANCHO = 595;
  const ALTO = 842;
  const margen = 36;
  const anchoUtil = ANCHO - margen * 2;
  const gris = rgb(0.3, 0.3, 0.3);
  let pagina = pdfDoc.addPage([ANCHO, ALTO]);
  let numeroPagina = 1;
  let y = ALTO - 40;

  const texto = (valor, x, yPos, { size = 8.5, bold = false, color = rgb(0, 0, 0) } = {}) =>
    pagina.drawText(String(valor ?? ""), { x, y: yPos, size, font: bold ? fontBold : fontNormal, color });
  const textoDerecha = (valor, xDerecha, yPos, opciones = {}) => {
    const font = opciones.bold ? fontBold : fontNormal;
    texto(valor, xDerecha - font.widthOfTextAtSize(String(valor), opciones.size || 8.5), yPos, opciones);
  };
  const linea = (yPos, grosor = 0.5) =>
    pagina.drawLine({ start: { x: margen, y: yPos }, end: { x: ANCHO - margen, y: yPos }, thickness: grosor, color: gris });
  const fondo = (yPos, alto, color = rgb(0.9, 0.93, 0.98)) =>
    pagina.drawRectangle({ x: margen, y: yPos, width: anchoUtil, height: alto, color });
  const encabezadoPagina = () => {
    texto("R08: Trabajador - Datos de boleta de pago", margen, y, { size: 11, bold: true });
    textoDerecha(`Página ${numeroPagina}`, ANCHO - margen, y, { size: 8 });
    y -= 16;
  };
  // Si no cabe lo que sigue, continúa en otra hoja con el mismo encabezado
  const asegurarEspacio = (necesario) => {
    if (y - necesario > 50) return;
    pagina = pdfDoc.addPage([ANCHO, ALTO]);
    numeroPagina += 1;
    y = ALTO - 40;
    encabezadoPagina();
  };

  // Encabezado del empleador
  encabezadoPagina();
  fondo(y - 6, 18);
  texto("RUC:", margen + 4, y - 1, { bold: true });
  texto(planilla.empresa?.ruc || "-", margen + 30, y - 1);
  texto("Empleador:", margen + 110, y - 1, { bold: true });
  texto(planilla.empresa?.razonSocial || "-", margen + 160, y - 1);
  textoDerecha(`Periodo (MM/AAAA): ${periodoPlame(planilla.fechaFin)}`, ANCHO - margen - 4, y - 1, { bold: true });
  y -= 14;
  texto(`PDT Planilla Electrónica - PLAME   |   ${planilla.descripcion || ""}   |   ${formatearFecha(planilla.fechaInicio)} al ${formatearFecha(planilla.fechaFin)}`, margen, y - 4, { size: 7.5, color: gris });
  y -= 18;

  // Datos del trabajador
  const personal = trabajador.personal || {};
  const categoria = trabajador.esPescador ? "PESCADOR" : trabajador.esObrero ? "OBRERO" : "EMPLEADO";
  const campo = (etiqueta, valor, x, yPos, anchoEtiqueta) => {
    texto(etiqueta, x, yPos, { bold: true });
    texto(valor, x + anchoEtiqueta, yPos);
  };
  campo("Documento:", personal.numeroDocumento || "-", margen, y, 56);
  campo("Nombres y apellidos:", `${personal.apellidos || ""} ${personal.nombres || ""}`.trim(), margen + 170, y, 92);
  y -= 13;
  campo("Fecha de ingreso:", formatearFecha(personal.fechaIngreso), margen, y, 78);
  campo("Cargo:", personal.cargo?.descripcion || "-", margen + 170, y, 34);
  campo("Categoría:", categoria, margen + 400, y, 48);
  y -= 13;
  campo("Régimen pensionario:", personal.entidadPension?.descripcion || "-", margen, y, 92);
  campo("CUSPP:", personal.cuspp || "-", margen + 260, y, 36);
  campo("Remuneración básica:", `S/ ${formatearMonto(trabajador.remuneracionBasica)}`, margen + 400, y, 92);
  y -= 8;
  linea(y);

  // Jornada laboral: días laborados, no laborados, subsidiados y horas de jornada ordinaria
  y -= 14;
  texto("Jornada laboral", margen, y, { size: 9.5, bold: true });
  y -= 13;
  campo("Días laborados:", String(Number(trabajador.diasTrabajados)), margen, y, 66);
  campo("Días no laborados:", String(Number(trabajador.diasNoLaborados || 0)), margen + 130, y, 76);
  campo("Días subsidiados:", String(Number(trabajador.diasSubsidiados || 0)), margen + 280, y, 74);
  const horas = trabajador.horasJornada;
  campo("Jornada ordinaria (horas):", horas === null || horas === undefined ? "-" : formatearMonto(horas).replace(/\.00$/, ""), margen + 400, y, 104);
  y -= 8;

  // Motivos de suspensión de labores
  const suspensiones = trabajador.suspensiones || [];
  if (suspensiones.length > 0) {
    y -= 8;
    fondo(y - 4, 14);
    texto("Tipo", margen + 4, y, { bold: true });
    texto("Motivo de suspensión", margen + 40, y, { bold: true });
    textoDerecha("N.º días", ANCHO - margen - 4, y, { bold: true });
    for (const s of suspensiones) {
      asegurarEspacio(16);
      y -= 13;
      texto(s.tipoSuspensionLaboral?.codigoPlame || "", margen + 4, y);
      texto(s.tipoSuspensionLaboral?.descripcion || "", margen + 40, y);
      textoDerecha(String(s.dias), ANCHO - margen - 4, y);
    }
    y -= 4;
  }
  linea(y);

  // Cuadro de conceptos: código, concepto, ingresos, descuentos y neto
  const visibles = (trabajador.conceptos || []).filter((c) => c.conceptoPlanilla?.visibleEnBoleta !== false && c.naturaleza !== "PROVISION");
  const COLUMNA_INGRESO = ANCHO - margen - 150;
  const COLUMNA_DESCUENTO = ANCHO - margen - 78;
  const COLUMNA_NETO = ANCHO - margen - 4;
  y -= 16;
  fondo(y - 4, 15);
  texto("Código", margen + 4, y, { bold: true });
  texto("Conceptos", margen + 50, y, { bold: true });
  textoDerecha("Ingresos", COLUMNA_INGRESO, y, { bold: true });
  textoDerecha("Descuentos", COLUMNA_DESCUENTO, y, { bold: true });
  textoDerecha("Neto", COLUMNA_NETO, y, { bold: true });

  const seccion = (nombre, naturaleza, columna, total) => {
    const filas = visibles.filter((c) => c.naturaleza === naturaleza);
    if (filas.length === 0) return;
    asegurarEspacio(34);
    y -= 17;
    texto(nombre, margen + 4, y, { size: 9, bold: true });
    for (const fila of filas) {
      asegurarEspacio(16);
      y -= 13;
      texto(fila.conceptoPlanilla?.codigoPlame || "", margen + 4, y);
      texto(fila.descripcion, margen + 50, y);
      textoDerecha(formatearMonto(fila.monto), columna, y);
    }
    y -= 14;
    linea(y + 9, 0.3);
    texto(`Total ${nombre.toLowerCase()}`, margen + 50, y, { bold: true });
    textoDerecha(formatearMonto(total), columna, y, { bold: true });
  };
  seccion("Ingresos", "INGRESO", COLUMNA_INGRESO, trabajador.totalIngresos);
  seccion("Descuentos (aportes del trabajador)", "DESCUENTO", COLUMNA_DESCUENTO, trabajador.totalDescuentos);

  // Neto a pagar
  asegurarEspacio(44);
  y -= 28;
  pagina.drawRectangle({ x: margen, y: y - 8, width: anchoUtil, height: 24, color: rgb(0.9, 0.93, 0.98), borderColor: gris, borderWidth: 0.5 });
  texto("NETO A PAGAR (S/)", margen + 8, y, { size: 11, bold: true });
  textoDerecha(formatearMonto(trabajador.totalNeto), COLUMNA_NETO - 4, y, { size: 11, bold: true });

  // Aportes del empleador (no se descuentan al trabajador)
  seccion("Aportes de empleador", "APORTE", COLUMNA_INGRESO, trabajador.totalAportesEmpleador);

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
