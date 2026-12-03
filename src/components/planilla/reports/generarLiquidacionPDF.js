// src/components/planilla/reports/generarLiquidacionPDF.js
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { cargarLogo, cargarFirma, COLOR_RESPALDO, mezclarConBlanco, aRgb } from "./generarBoletaPlanillaPDF";

const monto = (valor) => Number(valor || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fecha = (valor) => (valor ? new Date(valor).toLocaleDateString("es-PE", { timeZone: "UTC" }) : "-");
const MS_DIA = 24 * 60 * 60 * 1000;

// Cada beneficio trunco se reconoce por el nombre con que el concepto quedó guardado en la boleta (los crea el script de conceptos de liquidación)
const SECCIONES = [
  { clave: "CTS", titulo: "1.- COMPENSACION POR TIEMPO DE SERVICIOS", total: "TOTAL DE CTS", patron: /CTS TRUNCA/i },
  { clave: "VACACIONES", titulo: "2.- VACACIONES TRUNCAS", total: "TOTAL DE VACACIONES", patron: /VACACIONES TRUNCAS/i },
  { clave: "GRATIFICACION", titulo: "3.- GRATIFICACIONES TRUNCAS", total: "TOTAL GRATIFICACIONES TRUNCAS", patron: /^GRATIFICACION TRUNCA/i },
  { clave: "BONIFICACION", titulo: "4.- BONIFICACION EXTRAORDINARIA", total: "TOTAL BONIFICACION", patron: /BONIFICACION EXTRAORDINARIA TRUNCA/i },
];

/**
 * Liquidación de beneficios sociales de un trabajador cesado (no es una boleta de pago): CTS, vacaciones, gratificación y bonificación
 * extraordinaria truncas, el descuento de AFP/ONP sobre la parte remunerativa (las vacaciones) y el total por pagar. Lleva el logo y los
 * colores de la empresa y la firma del gerente general (representante legal), con la declaración de conformidad del trabajador.
 * El sueldo de los días trabajados hasta el cese se paga y se detalla en la boleta de la misma planilla, no en este documento.
 *
 * @param {Object} data
 * @param {Object} data.planilla - Planilla de liquidación (empresa, fechas, representante)
 * @param {Object} data.trabajador - Boleta del trabajador cesado con su personal y conceptos
 * @returns {Promise<Blob>} PDF generado
 */
export async function generarLiquidacionPDF(data) {
  const { planilla, trabajador } = data;
  const empresa = planilla.empresa || {};
  const personal = trabajador.personal || {};
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontNormal = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const { imagen: logo, color: colorLogo } = await cargarLogo(pdfDoc, empresa);
  const base = colorLogo || COLOR_RESPALDO;
  const COLOR = {
    acento: aRgb(base), tinte: aRgb(mezclarConBlanco(base, 0.88)), blanco: rgb(1, 1, 1),
    grilla: rgb(0.74, 0.76, 0.8), gris: rgb(0.35, 0.37, 0.4), texto: rgb(0.1, 0.1, 0.12),
  };

  const ANCHO = 595;
  const ALTO = 842;
  const margen = 48;
  const pagina = pdfDoc.addPage([ANCHO, ALTO]);
  let y = ALTO - 40;
  const ancho = (t, size, bold) => (bold ? fontBold : fontNormal).widthOfTextAtSize(String(t ?? ""), size);
  const texto = (t, x, yPos, { size = 9, bold = false, color = COLOR.texto } = {}) =>
    pagina.drawText(String(t ?? ""), { x, y: yPos, size, font: bold ? fontBold : fontNormal, color });
  const derecha = (t, xDerecha, yPos, o = {}) => texto(t, xDerecha - ancho(t, o.size || 9, o.bold), yPos, o);
  const centro = (t, xCentro, yPos, o = {}) => texto(t, xCentro - ancho(t, o.size || 9, o.bold) / 2, yPos, o);

  // ── Encabezado: logo y datos del empleador ──
  if (logo) {
    const t = logo.size();
    const escala = Math.min(70 / t.width, 44 / t.height);
    pagina.drawImage(logo, { x: margen, y: y - 40, width: t.width * escala, height: t.height * escala });
  }
  const xEmpresa = margen + (logo ? 82 : 0);
  texto(empresa.razonSocial || "", xEmpresa, y - 10, { size: 11, bold: true, color: COLOR.acento });
  texto(`RUC ${empresa.ruc || "-"}`, xEmpresa, y - 23, { size: 8, color: COLOR.gris });
  if (empresa.direccionFiscal) texto(String(empresa.direccionFiscal).slice(0, 80), xEmpresa, y - 34, { size: 8, color: COLOR.gris });
  y -= 62;
  pagina.drawRectangle({ x: margen, y: y - 4, width: ANCHO - margen * 2, height: 22, color: COLOR.acento });
  centro("LIQUIDACIÓN DE BENEFICIOS SOCIALES", ANCHO / 2, y + 3, { size: 13, bold: true, color: COLOR.blanco });
  y -= 30;

  // ── Datos del trabajador ──
  const dato = (etiqueta, valor, negrita = true) => {
    texto(etiqueta, margen, y, { size: 9, bold: true });
    texto(":", margen + 90, y, { size: 9 });
    texto(valor, margen + 105, y, { size: 9, bold: negrita });
    y -= 14;
  };
  const fechaCese = planilla.fechaFin;
  dato("Nombre", `${personal.apellidos || ""} ${personal.nombres || ""}`.trim());
  dato("DNI", personal.numeroDocumento || "-");
  dato("Cargo", personal.cargo?.descripcion || "-", false);
  dato("Fecha Ingreso", fecha(personal.fechaIngreso), false);
  dato("Fecha Cese", fecha(fechaCese), false);
  if (personal.motivoCese) dato("Motivo del Cese", personal.motivoCese, false);
  dato("RMV", `S/ ${monto(trabajador.remuneracionBasica)}`);
  y -= 8;

  // ── Beneficios truncos ──
  const conceptos = trabajador.conceptos || [];
  const diasPeriodo = Math.round((new Date(fechaCese).getTime() - new Date(planilla.fechaInicio).getTime()) / MS_DIA) + 1;
  const importes = {};
  let totalBeneficios = 0;
  const xImporte = ANCHO - margen;
  for (const seccion of SECCIONES) {
    const filas = conceptos.filter((c) => c.naturaleza === "INGRESO" && seccion.patron.test(String(c.descripcion || "")));
    const subtotal = filas.reduce((s, c) => s + Number(c.monto || 0), 0);
    importes[seccion.clave] = subtotal;
    totalBeneficios += subtotal;
    texto(seccion.titulo, margen, y, { size: 10, bold: true });
    y -= 15;
    for (const c of filas) {
      texto(fecha(planilla.fechaInicio), margen + 10, y, { size: 8.5 });
      texto("AL", margen + 88, y, { size: 8.5 });
      texto(fecha(fechaCese), margen + 110, y, { size: 8.5 });
      if (c.base) derecha(monto(c.base), margen + 250, y, { size: 8.5 });
      texto(`${Number(c.cantidad || diasPeriodo)} Días`, margen + 275, y, { size: 8.5 });
      derecha(monto(c.monto), xImporte - 8, y, { size: 8.5 });
      y -= 14;
    }
    derecha(seccion.total, xImporte - 110, y - 3, { size: 8.5, bold: true });
    pagina.drawRectangle({ x: xImporte - 100, y: y - 8, width: 100, height: 16, borderColor: COLOR.texto, borderWidth: 1, color: COLOR.tinte });
    derecha(`S/. ${monto(subtotal)}`, xImporte - 6, y - 3, { size: 9, bold: true });
    y -= 26;
  }

  // ── Descuentos: AFP/ONP sobre lo remunerativo (vacaciones). La retención de 5.ª y el sueldo se detallan en la boleta de la planilla ──
  const pensiones = conceptos.filter((c) => c.naturaleza === "DESCUENTO" && Number(c.base) > 0 && !/QUINTA|5TA|RENTA/i.test(String(c.descripcion || "")));
  const tasa = pensiones.reduce((s, c) => s + Number(c.monto || 0) / Number(c.base), 0);
  const descuento = Math.round(importes.VACACIONES * tasa * 100) / 100;
  texto("5.- DESCUENTOS", margen, y, { size: 10, bold: true });
  y -= 15;
  if (descuento > 0) {
    derecha(monto(importes.VACACIONES), margen + 250, y, { size: 8.5 });
    derecha(`${(tasa * 100).toFixed(2)}%`, margen + 320, y, { size: 8.5 });
    derecha(`(${monto(descuento)})`, xImporte - 8, y, { size: 8.5 });
    y -= 14;
  }
  derecha("TOTAL DESCUENTOS AFP", xImporte - 110, y - 3, { size: 8.5, bold: true });
  pagina.drawRectangle({ x: xImporte - 100, y: y - 8, width: 100, height: 16, borderColor: COLOR.texto, borderWidth: 1, color: COLOR.tinte });
  derecha(`-S/. ${monto(descuento)}`, xImporte - 6, y - 3, { size: 9, bold: true });
  y -= 36;

  // ── Total por pagar ──
  const total = totalBeneficios - descuento;
  texto("TOTAL POR PAGAR", margen + 40, y, { size: 14, bold: true, color: COLOR.acento });
  texto("S/.", margen + 250, y, { size: 11, bold: true });
  pagina.drawRectangle({ x: xImporte - 120, y: y - 8, width: 120, height: 26, color: COLOR.acento });
  derecha(`S/.${monto(total)}`, xImporte - 8, y + 1, { size: 13, bold: true, color: COLOR.blanco });
  y -= 46;

  texto(`He recibido de ${empresa.razonSocial || "la empresa"} el total de mis Beneficios Sociales y sin más que reclamar,`, margen, y, { size: 9, color: COLOR.gris });
  texto("firmo la presente en señal de conformidad.", margen, y - 12, { size: 9, color: COLOR.gris });

  // ── Firmas: empleador (gerente general, representante legal) y trabajador ──
  const gerente = planilla.representante || planilla.aprobadorGerente || null;
  const firma = await cargarFirma(pdfDoc, gerente);
  y -= 90;
  if (firma) {
    const t = firma.size();
    const escala = Math.min(150 / t.width, 56 / t.height);
    pagina.drawImage(firma, { x: margen + 110 - (t.width * escala) / 2, y: y + 2, width: t.width * escala, height: t.height * escala });
  }
  pagina.drawLine({ start: { x: margen + 10, y }, end: { x: margen + 210, y }, thickness: 0.5, color: COLOR.texto });
  pagina.drawLine({ start: { x: ANCHO - margen - 210, y }, end: { x: ANCHO - margen - 10, y }, thickness: 0.5, color: COLOR.texto });
  centro("EMPLEADOR", margen + 110, y - 12, { size: 8.5, bold: true });
  if (gerente) {
    centro(`${gerente.apellidos || ""} ${gerente.nombres || ""}`.trim(), margen + 110, y - 23, { size: 8, color: COLOR.gris });
    if (gerente.cargo?.descripcion) centro(gerente.cargo.descripcion, margen + 110, y - 33, { size: 7.5, color: COLOR.gris });
  }
  centro("TRABAJADOR", ANCHO - margen - 110, y - 12, { size: 8.5, bold: true });
  centro(`${personal.apellidos || ""} ${personal.nombres || ""}`.trim(), ANCHO - margen - 110, y - 23, { size: 8, color: COLOR.gris });
  centro(`DNI ${personal.numeroDocumento || "-"}`, ANCHO - margen - 110, y - 33, { size: 7.5, color: COLOR.gris });

  return new Blob([await pdfDoc.save()], { type: "application/pdf" });
}
