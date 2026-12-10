/**
 * SolicitudPrestamoPersonalPDF.js
 *
 * Impresión de la SOLICITUD DE PRÉSTAMO AL PERSONAL con el formato de la hoja que firma el trabajador: logo de la empresa,
 * datos de la solicitud, detalle del préstamo, motivo, texto de aceptación de la política, firma con nombre completo y huella.
 * Se genera al momento para imprimir; lo que se guarda en el sistema es el escaneo firmado (campo urlSolicitudFirmadaPdf).
 * Usa pdf-lib y los mismos helpers de logo y texto que los comprobantes y la guía de remisión.
 */

import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { limpiar, formatearFecha, incrustarLogo } from "../preFactura/ComprobanteElectronicoPDF";

const A4 = [595.28, 841.89];
const MARGEN = 50;
const AZUL = rgb(0.16, 0.22, 0.5);
const NEGRO = rgb(0, 0, 0);
const GRIS = rgb(0.35, 0.35, 0.35);

const PERIODICIDAD = { 7: "semanal", 15: "quincenal", 30: "mensual" };

// Plazo de reembolso en meses comerciales (30 días) que cubre el cronograma, que es como lo fija la política (máximo 4 meses)
const plazoEnMeses = (numeroCuotas, periodicidadDias) => Math.max(1, Math.ceil((Number(numeroCuotas) * Number(periodicidadDias)) / 30));

/**
 * @param {{ prestamo: Object, empresa: Object }} datos - prestamo con personal, moneda y cuotas; empresa con id y logo
 * @returns {Promise<Blob>} PDF listo para visualizar e imprimir
 */
export async function generarPDFSolicitudPrestamoPersonal({ prestamo, empresa }) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const [ANCHO, ALTO] = A4;
  const anchoUtil = ANCHO - MARGEN * 2;
  const page = pdfDoc.addPage(A4);
  let y = ALTO - MARGEN;

  const texto = (valor, x, yy, { size = 10, fuente = font, color = NEGRO, ancho } = {}) => {
    // Si no cabe en el ancho dado se recorta (una línea): los textos largos de varias líneas se parten aparte
    let t = limpiar(valor);
    if (ancho) while (t.length > 1 && fuente.widthOfTextAtSize(t, size) > ancho) t = t.slice(0, -1);
    page.drawText(t, { x, y: yy, size, font: fuente, color });
  };

  // Logo de la empresa
  const logo = await incrustarLogo(pdfDoc, empresa);
  if (logo) {
    const escala = Math.min(150 / logo.width, 70 / logo.height);
    page.drawImage(logo, { x: MARGEN, y: y - logo.height * escala, width: logo.width * escala, height: logo.height * escala });
  }
  y -= 95;

  const titulo = "SOLICITUD DE PRESTAMO AL PERSONAL";
  texto(titulo, (ANCHO - bold.widthOfTextAtSize(titulo, 15)) / 2, y, { size: 15, fuente: bold, color: AZUL });
  y -= 30;

  // Banda azul con el título de cada sección (como la hoja original)
  const banda = (nombre) => {
    texto(nombre, MARGEN, y, { size: 8.5, fuente: bold });
    y -= 4;
    page.drawRectangle({ x: MARGEN, y: y - 12, width: anchoUtil, height: 12, color: AZUL });
    y -= 30;
  };
  const fila = (etiqueta, valor) => {
    texto(etiqueta, MARGEN + 6, y, { size: 9, fuente: bold, color: GRIS });
    texto(valor, MARGEN + 210, y, { size: 11, fuente: bold, ancho: anchoUtil - 220 });
    page.drawLine({ start: { x: MARGEN + 210, y: y - 3 }, end: { x: MARGEN + anchoUtil, y: y - 3 }, thickness: 0.4, color: rgb(0.8, 0.8, 0.8) });
    y -= 22;
  };

  const personal = prestamo.personal || {};
  banda("SOLICITUD");
  fila("FECHA DE SOLICITUD:", formatearFecha(prestamo.creadoEn || new Date()));
  fila("NOMBRE EMPLEADO:", `${personal.nombres || ""} ${personal.apellidos || ""}`.trim().toUpperCase());
  fila("FECHA DE INGRESO:", personal.fechaIngreso ? formatearFecha(personal.fechaIngreso) : "-");
  fila("DNI:", personal.numeroDocumento || "-");
  y -= 8;

  const meses = plazoEnMeses(prestamo.numeroCuotas, prestamo.periodicidadDias);
  const periodicidad = PERIODICIDAD[Number(prestamo.periodicidadDias)] || `cada ${prestamo.periodicidadDias} dias`;
  banda("DETALLES PRESTAMO");
  fila("MONTO SOLICITADO:", `${prestamo.moneda?.simbolo || ""} ${Number(prestamo.montoPrestamo || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  fila("TIPO DESCUENTO (MES/QUINCENA):", `${periodicidad} - ${prestamo.numeroCuotas} cuota(s)`.toUpperCase());
  fila("PLAZO REEMBOLSO (MAXIMO 04 MESES):", `${meses} ${meses === 1 ? "mes" : "meses"}`.toUpperCase());
  y -= 12;

  texto("MOTIVO DEL PRESTAMO", MARGEN, y, { size: 10, fuente: bold, color: AZUL });
  y -= 6;
  page.drawLine({ start: { x: MARGEN, y }, end: { x: MARGEN + anchoUtil, y }, thickness: 0.6, color: AZUL });
  y -= 22;
  // El motivo puede ocupar varias líneas: se parte por palabras al ancho útil
  const palabras = limpiar(prestamo.motivo || "").split(/\s+/).filter(Boolean);
  let linea = "";
  const lineasMotivo = [];
  palabras.forEach((p) => {
    const prueba = linea ? `${linea} ${p}` : p;
    if (font.widthOfTextAtSize(prueba, 11) > anchoUtil - 10 && linea) {
      lineasMotivo.push(linea);
      linea = p;
    } else {
      linea = prueba;
    }
  });
  if (linea) lineasMotivo.push(linea);
  (lineasMotivo.length ? lineasMotivo : ["-"]).slice(0, 5).forEach((l) => {
    texto(l, MARGEN + 6, y, { size: 11 });
    y -= 16;
  });

  // Texto de aceptación de la política y firma
  y = Math.min(y - 70, 260);
  const aceptacion = [
    "Entiendo y acepto los terminos y condiciones establecidos en la Politica de Prestamos al Personal.",
    "Comprendo que los fondos del prestamo seran descontados automaticamente de mi salario segun lo acordado.",
  ];
  aceptacion.forEach((l) => {
    texto(l, MARGEN, y, { size: 8.5, fuente: bold, ancho: anchoUtil });
    y -= 12;
  });

  y -= 70;
  page.drawLine({ start: { x: MARGEN + 20, y }, end: { x: MARGEN + 290, y }, thickness: 0.8, color: NEGRO });
  const nombre = `${personal.nombres || ""} ${personal.apellidos || ""}`.trim();
  texto(nombre, MARGEN + 20, y - 14, { size: 10, ancho: 270 });
  texto("(NOMBRE COMPLETO Y FIRMA)", MARGEN + 20, y - 27, { size: 8.5, fuente: bold });
  // Recuadro para la huella digital
  page.drawRectangle({ x: MARGEN + 340, y: y - 30, width: 70, height: 85, borderColor: GRIS, borderWidth: 0.6 });
  texto("HUELLA", MARGEN + 360, y - 42, { size: 8, fuente: bold, color: GRIS });

  texto(`${limpiar(prestamo.numeroPrestamo || "")}`, MARGEN, 40, { size: 8, color: GRIS });
  return new Blob([await pdfDoc.save()], { type: "application/pdf" });
}
