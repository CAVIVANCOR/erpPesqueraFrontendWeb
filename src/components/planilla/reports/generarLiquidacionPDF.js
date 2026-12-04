// src/components/planilla/reports/generarLiquidacionPDF.js
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { cargarLogo, cargarFirma, COLOR_RESPALDO, mezclarConBlanco, aRgb } from "./generarBoletaPlanillaPDF";

const monto = (valor) => Number(valor || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dos = (n) => String(n).padStart(2, "0");
const fecha = (valor) => {
  if (!valor) return "-";
  const f = new Date(valor);
  return `${dos(f.getUTCDate())}/${dos(f.getUTCMonth() + 1)}/${f.getUTCFullYear()}`;
};
const MS_DIA = 24 * 60 * 60 * 1000;
const aUtc = (valor) => {
  const f = new Date(valor);
  return Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate());
};

/**
 * Inicio del periodo que se liquida de cada beneficio, acotado por la fecha de ingreso (solo para mostrarlo en el documento; los importes
 * salen de la boleta). CTS: desde el último corte semestral (1 de mayo o 1 de noviembre); gratificación y bonificación: desde el inicio del
 * semestre (1 de enero o 1 de julio); vacaciones: desde el último aniversario de ingreso.
 */
const inicioDelPeriodo = (clave, ingreso, cese) => {
  const c = new Date(cese);
  const anio = c.getUTCFullYear();
  const corte = (meses) => {
    const candidatos = [anio - 1, anio].flatMap((a) => meses.map((m) => Date.UTC(a, m, 1))).filter((t) => t <= aUtc(cese));
    return Math.max(...candidatos);
  };
  let inicio;
  if (clave === "CTS") inicio = corte([4, 10]);
  else if (clave === "VACACIONES") {
    const i = new Date(ingreso);
    const aniversario = (a) => Date.UTC(a, i.getUTCMonth(), i.getUTCDate());
    inicio = aniversario(anio) <= aUtc(cese) ? aniversario(anio) : aniversario(anio - 1);
  } else inicio = corte([0, 6]);
  return ingreso ? Math.max(inicio, aUtc(ingreso)) : inicio;
};

// Cada beneficio trunco se reconoce por el nombre con que el concepto quedó guardado en la boleta (los crea el script de conceptos de liquidación)
const BENEFICIOS = [
  { clave: "CTS", nombre: "Compensación por tiempo de servicios (CTS)", patron: /CTS TRUNCA/i },
  { clave: "VACACIONES", nombre: "Vacaciones truncas", patron: /VACACIONES TRUNCAS/i },
  { clave: "GRATIFICACION", nombre: "Gratificación trunca", patron: /^GRATIFICACION TRUNCA/i },
  { clave: "BONIFICACION", nombre: "Bonificación extraordinaria (9 %)", patron: /BONIFICACION EXTRAORDINARIA TRUNCA/i },
];

/**
 * Liquidación de beneficios sociales de un trabajador cesado (no es una boleta de pago): CTS, vacaciones, gratificación y bonificación
 * extraordinaria truncas, el descuento de AFP/ONP sobre la parte remunerativa (las vacaciones) y el total por pagar. Todo va en tablas con
 * marco, líneas de cuadrícula y filas alternadas; los importes alinean a la derecha. Lleva el logo y los colores de la empresa y la firma del
 * gerente general (representante legal). El sueldo de los días trabajados hasta el cese se detalla en la boleta de la misma planilla.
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
    acento: aRgb(base), tinte: aRgb(mezclarConBlanco(base, 0.88)), blanco: rgb(1, 1, 1), franja: rgb(0.962, 0.966, 0.974),
    grilla: rgb(0.74, 0.76, 0.8), gris: rgb(0.35, 0.37, 0.4), texto: rgb(0.1, 0.1, 0.12),
  };

  const ANCHO = 595;
  const ALTO = 842;
  const margen = 40;
  const anchoUtil = ANCHO - margen * 2;
  const pagina = pdfDoc.addPage([ANCHO, ALTO]);
  let y = ALTO - 40; // borde superior de lo próximo que se dibuja

  const medir = (t, size, bold) => (bold ? fontBold : fontNormal).widthOfTextAtSize(String(t ?? ""), size);
  const ajustar = (valor, anchoMax, size, bold) => {
    let t = String(valor ?? "");
    if (medir(t, size, bold) <= anchoMax) return t;
    while (t.length > 1 && medir(`${t}...`, size, bold) > anchoMax) t = t.slice(0, -1);
    return `${t}...`;
  };
  /** Celda con marco, fondo opcional y texto alineado y centrado verticalmente; `x` y `yTop` son su esquina superior izquierda */
  const celda = (x, yTop, w, h, { t = "", align = "left", bold = false, size = 8.5, color = COLOR.texto, fondo = null, borde = COLOR.grilla } = {}) => {
    pagina.drawRectangle({ x, y: yTop - h, width: w, height: h, color: fondo || undefined, borderColor: borde, borderWidth: 0.6 });
    const texto = ajustar(t, w - 10, size, bold);
    const ancho = medir(texto, size, bold);
    const xt = align === "right" ? x + w - 5 - ancho : align === "center" ? x + (w - ancho) / 2 : x + 5;
    pagina.drawText(texto, { x: xt, y: yTop - h / 2 - size * 0.35, size, font: bold ? fontBold : fontNormal, color });
  };
  /** Fila de tabla: columnas [{ w, t, align, bold }]; las celdas sin fondo propio toman el de la fila */
  const fila = (columnas, { alto = 20, fondo = null, ...opciones } = {}) => {
    let x = margen;
    for (const c of columnas) {
      celda(x, y, c.w, alto, { ...opciones, ...c, fondo: c.fondo || fondo });
      x += c.w;
    }
    y -= alto;
  };

  // ── Encabezado: marco con logo, empresa y fecha de emisión ──
  const ALTO_ENCABEZADO = 62;
  pagina.drawRectangle({ x: margen, y: y - ALTO_ENCABEZADO, width: anchoUtil, height: ALTO_ENCABEZADO, borderColor: COLOR.grilla, borderWidth: 0.6 });
  const ANCHO_LOGO = 120;
  pagina.drawLine({ start: { x: margen + ANCHO_LOGO, y }, end: { x: margen + ANCHO_LOGO, y: y - ALTO_ENCABEZADO }, thickness: 0.6, color: COLOR.grilla });
  if (logo) {
    const t = logo.size();
    const escala = Math.min((ANCHO_LOGO - 20) / t.width, (ALTO_ENCABEZADO - 16) / t.height);
    const w = t.width * escala;
    const h = t.height * escala;
    pagina.drawImage(logo, { x: margen + (ANCHO_LOGO - w) / 2, y: y - ALTO_ENCABEZADO + (ALTO_ENCABEZADO - h) / 2, width: w, height: h });
  }
  pagina.drawText(ajustar(empresa.razonSocial || "", anchoUtil - ANCHO_LOGO - 130, 12, true), { x: margen + ANCHO_LOGO + 12, y: y - 24, size: 12, font: fontBold, color: COLOR.acento });
  pagina.drawText(`RUC ${empresa.ruc || "-"}`, { x: margen + ANCHO_LOGO + 12, y: y - 38, size: 8.5, font: fontNormal, color: COLOR.gris });
  if (empresa.direccion) pagina.drawText(ajustar(empresa.direccion, anchoUtil - ANCHO_LOGO - 130, 8, false), { x: margen + ANCHO_LOGO + 12, y: y - 50, size: 8, font: fontNormal, color: COLOR.gris });
  y -= ALTO_ENCABEZADO;

  // ── Título ──
  fila([{ w: anchoUtil, t: "LIQUIDACIÓN DE BENEFICIOS SOCIALES", align: "center", bold: true, size: 13, color: COLOR.blanco, fondo: COLOR.acento, borde: COLOR.acento }], { alto: 26 });
  y -= 10;

  // ── Datos del trabajador: rejilla de etiqueta y valor ──
  const W = [92, 165, 92, 166];
  const par = (e1, v1, e2, v2) =>
    fila([
      { w: W[0], t: e1, bold: true, fondo: COLOR.tinte }, { w: W[1], t: v1, bold: true },
      { w: W[2], t: e2, bold: true, fondo: COLOR.tinte }, { w: W[3], t: v2, bold: true },
    ], { alto: 19 });
  const nombre = `${personal.apellidos || ""} ${personal.nombres || ""}`.trim();
  fila([{ w: W[0], t: "Nombre", bold: true, fondo: COLOR.tinte }, { w: anchoUtil - W[0], t: nombre, bold: true }], { alto: 19 });
  par("DNI", personal.numeroDocumento || "-", "Cargo", personal.cargo?.descripcion || "-");
  par("Fecha de ingreso", fecha(personal.fechaIngreso), "Fecha de cese", fecha(planilla.fechaFin));
  par("RMV", `S/ ${monto(trabajador.remuneracionBasica)}`, "Motivo del cese", personal.motivoCese || "-");
  y -= 14;

  // ── Beneficios truncos ──
  const C = [156, 62, 62, 61, 40, 40, 94]; // Concepto | Desde | Hasta | Base | Meses | Días | Importe
  const titulos = ["Beneficio", "Desde", "Hasta", "Base (S/)", "Meses", "Días", "Importe (S/)"];
  const alineaciones = ["left", "center", "center", "right", "right", "right", "right"];
  fila(titulos.map((t, i) => ({ w: C[i], t, align: i === 0 ? "left" : alineaciones[i], bold: true, color: COLOR.blanco, fondo: COLOR.acento, borde: COLOR.acento })), { alto: 20 });

  const conceptos = trabajador.conceptos || [];
  const cese = planilla.fechaFin;
  const importes = {};
  let totalBeneficios = 0;
  BENEFICIOS.forEach((b, i) => {
    const filas = conceptos.filter((c) => c.naturaleza === "INGRESO" && b.patron.test(String(c.descripcion || "")));
    const subtotal = filas.reduce((s, c) => s + Number(c.monto || 0), 0);
    importes[b.clave] = subtotal;
    totalBeneficios += subtotal;
    const desde = inicioDelPeriodo(b.clave, personal.fechaIngreso, cese);
    // Periodo en meses completos y días sobrantes (del inicio al cese, ambos inclusive): 01/01 al 17/01 = 0 meses y 17 días
    const inicio = new Date(desde);
    const finExclusivo = aUtc(cese) + MS_DIA;
    let meses = 0;
    while (Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + meses + 1, inicio.getUTCDate()) <= finExclusivo) meses += 1;
    const dias = Math.round((finExclusivo - Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + meses, inicio.getUTCDate())) / MS_DIA);
    // Base computable de cada beneficio (como en el modelo de liquidación): vacaciones y gratificación sobre la remuneración mensual (RMV);
    // la CTS sobre la RMV más 1/6 de la gratificación; la bonificación extraordinaria sobre el importe de la gratificación
    const rmv = Number(trabajador.remuneracionBasica || 0);
    const baseMonto = { CTS: rmv + rmv / 6, VACACIONES: rmv, GRATIFICACION: rmv, BONIFICACION: importes.GRATIFICACION || 0 }[b.clave] || 0;
    const celdas = [b.nombre, fecha(desde), fecha(cese), baseMonto ? monto(baseMonto) : "-", String(meses), String(dias), monto(subtotal)];
    fila(celdas.map((t, k) => ({ w: C[k], t, align: alineaciones[k], bold: k === 6 })), { alto: 22, fondo: i % 2 === 1 ? COLOR.franja : null });
  });

  // ── Descuento de AFP/ONP sobre lo remunerativo (vacaciones); la retención de 5.ª y el sueldo van en la boleta de la planilla ──
  // En la boleta de una liquidación solo hay beneficios truncos y de ellos únicamente las vacaciones son remunerativas (afectas a AFP/ONP), así que
  // los descuentos de pensión de la boleta (aporte, prima y comisión; sin la renta de 5.ª) son los de las vacaciones. La tasa efectiva sale de dividirlos.
  const descuento = Math.round(
    conceptos.filter((c) => c.naturaleza === "DESCUENTO" && !/QUINTA|5TA|RENTA/i.test(String(c.descripcion || ""))).reduce((s, c) => s + Number(c.monto || 0), 0) * 100,
  ) / 100;
  const tasa = importes.VACACIONES > 0 ? descuento / importes.VACACIONES : 0;
  const anchoLeyenda = C.slice(0, 6).reduce((s, w) => s + w, 0);
  fila([
    { w: anchoLeyenda, t: "TOTAL BENEFICIOS", align: "right", bold: true, fondo: COLOR.tinte },
    { w: C[6], t: monto(totalBeneficios), align: "right", bold: true, fondo: COLOR.tinte },
  ], { alto: 20 });
  fila([
    { w: anchoLeyenda, t: `(-) Descuento AFP/ONP sobre vacaciones (${(tasa * 100).toFixed(2)} % de ${monto(importes.VACACIONES)})`, align: "right" },
    { w: C[6], t: descuento > 0 ? `(${monto(descuento)})` : "0.00", align: "right" },
  ], { alto: 20 });
  fila([
    { w: anchoLeyenda, t: "TOTAL POR PAGAR (S/)", align: "right", bold: true, size: 12, color: COLOR.blanco, fondo: COLOR.acento, borde: COLOR.acento },
    { w: C[6], t: monto(totalBeneficios - descuento), align: "right", bold: true, size: 12, color: COLOR.blanco, fondo: COLOR.acento, borde: COLOR.acento },
  ], { alto: 28 });
  y -= 22;

  const linea = (t, yPos) => pagina.drawText(t, { x: margen, y: yPos, size: 9, font: fontNormal, color: COLOR.gris });
  linea(`He recibido de ${empresa.razonSocial || "la empresa"} el total de mis Beneficios Sociales y sin más que reclamar,`, y);
  linea("firmo la presente en señal de conformidad.", y - 13);

  // ── Firmas: empleador (gerente general, representante legal) y trabajador ──
  const gerente = planilla.representante || planilla.aprobadorGerente || null;
  const firma = await cargarFirma(pdfDoc, gerente);
  y -= 100;
  const centro = (t, xCentro, yPos, size, bold, color) =>
    pagina.drawText(t, { x: xCentro - medir(t, size, bold) / 2, y: yPos, size, font: bold ? fontBold : fontNormal, color });
  if (firma) {
    const t = firma.size();
    const escala = Math.min(150 / t.width, 56 / t.height);
    pagina.drawImage(firma, { x: margen + 125 - (t.width * escala) / 2, y: y + 2, width: t.width * escala, height: t.height * escala });
  }
  pagina.drawLine({ start: { x: margen + 10, y }, end: { x: margen + 240, y }, thickness: 0.6, color: COLOR.texto });
  pagina.drawLine({ start: { x: ANCHO - margen - 240, y }, end: { x: ANCHO - margen - 10, y }, thickness: 0.6, color: COLOR.texto });
  centro("EMPLEADOR", margen + 125, y - 12, 8.5, true, COLOR.texto);
  if (gerente) {
    centro(`${gerente.apellidos || ""} ${gerente.nombres || ""}`.trim(), margen + 125, y - 23, 8, false, COLOR.gris);
    if (gerente.cargo?.descripcion) centro(gerente.cargo.descripcion, margen + 125, y - 33, 7.5, false, COLOR.gris);
  }
  centro("TRABAJADOR", ANCHO - margen - 125, y - 12, 8.5, true, COLOR.texto);
  centro(nombre, ANCHO - margen - 125, y - 23, 8, false, COLOR.gris);
  centro(`DNI ${personal.numeroDocumento || "-"}`, ANCHO - margen - 125, y - 33, 7.5, false, COLOR.gris);

  return new Blob([await pdfDoc.save()], { type: "application/pdf" });
}
