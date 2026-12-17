/**
 * generarLiquidacionEmbarcacionPDF.js
 *
 * PDF de la LIQUIDACIÓN DE PESCA TRIPULANTES CONSUMO de UNA embarcación, con el formato de la hoja de liquidación: ingresos por descarga,
 * egresos (petróleo consumido y gastos de descarga), resumen (utilidad, base de tripulantes, adelantos, motorista, patrón), total por pagar
 * y katana. Recibe el cálculo que entrega el servidor (liquidacionPescaConsumo.service.js): aquí no se calcula nada.
 * Un resultado negativo se imprime negativo, en rojo.
 */
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { limpiar, incrustarLogo } from "../../preFactura/ComprobanteElectronicoPDF";
import { dinero, fechaCorta, fechaCompleta, anioLiquidacion, mesLiquidacion } from "./formatoLiquidacion";

const A4 = [595.28, 841.89];
const M = 40;
const ANCHO = A4[0] - M * 2;
const NEGRO = rgb(0, 0, 0);
const GRIS = rgb(0.4, 0.4, 0.4);
const BANDA = rgb(0.86, 0.86, 0.86);
const CELESTE = rgb(0.78, 0.89, 0.96);
const AMARILLO = rgb(1, 1, 0.62);
const VERDE = rgb(0.82, 0.94, 0.82);
const ROJO = rgb(0.78, 0, 0);
const AZUL = rgb(0.1, 0.2, 0.62);

export async function generarLiquidacionEmbarcacionPDF(calculo) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const logo = await incrustarLogo(pdfDoc, calculo.novedad?.empresa);
  const { ingresos, petroleo, gastos, adelantos, resumen, parametros } = calculo;
  // Liquidación parcial: se liquida por partes (sin katana ni número); la final las suma y agrega la katana
  const esParcial = Boolean(calculo.liquidacion?.esParcial);

  let page = pdfDoc.addPage(A4);
  let y = A4[1] - M;

  const texto = (valor, x, yy, { size = 8.5, negrita = false, color = NEGRO, alinear = "izq", ancho = 0 } = {}) => {
    const f = negrita ? bold : font;
    const t = limpiar(valor);
    let xx = x;
    if (alinear === "der") xx = x + ancho - f.widthOfTextAtSize(t, size);
    if (alinear === "centro") xx = x + (ancho - f.widthOfTextAtSize(t, size)) / 2;
    page.drawText(t, { x: xx, y: yy, size, font: f, color });
  };
  // Importes: un negativo se destaca en rojo
  const importe = (valor, x, yy, ancho, { negrita = false, size = 8.5 } = {}) =>
    texto(dinero(valor), x, yy, { size, negrita, alinear: "der", ancho, color: Number(valor) < 0 ? ROJO : NEGRO });

  const nuevaPagina = () => {
    page = pdfDoc.addPage(A4);
    y = A4[1] - M;
  };
  const asegurar = (alto) => {
    if (y - alto < M + 20) nuevaPagina();
  };
  const caja = (x, yTope, ancho, alto, relleno = null, borde = true) =>
    page.drawRectangle({ x, y: yTope - alto, width: ancho, height: alto, color: relleno || undefined, borderColor: borde ? NEGRO : undefined, borderWidth: borde ? 0.5 : 0 });
  const banda = (titulo) => {
    asegurar(24);
    caja(M, y, ANCHO, 15, BANDA, false);
    texto(titulo.split("").join(" "), M, y - 11, { size: 9, negrita: true, alinear: "centro", ancho: ANCHO });
    y -= 22;
  };

  // ── Encabezado: logo, título y número de liquidación ──
  if (logo) {
    const d = logo.size();
    const escala = Math.min(95 / d.width, 36 / d.height);
    page.drawImage(logo, { x: M, y: y - d.height * escala, width: d.width * escala, height: d.height * escala });
  }
  caja(M + 100, y, ANCHO - 100, 16, BANDA, false);
  texto(`LIQUIDACION${esParcial ? ` PARCIAL ${calculo.liquidacion.orden}` : ""} DE PESCA TRIPULANTES CONSUMO ${anioLiquidacion(calculo)}`, M + 100, y - 11.5, { size: 10, negrita: true, alinear: "centro", ancho: ANCHO - 100 });
  y -= 24;
  texto(esParcial ? `PARCIAL N° ${calculo.liquidacion.orden}` : `LIQ. N° ${calculo.liquidacion?.numeroLiquidacion || "-"}`, M, y - 8, { size: 9, negrita: true, color: AZUL, alinear: "der", ancho: ANCHO });
  y -= 22;

  const dato = (etiqueta, valor, { rojo = false } = {}) => {
    texto(etiqueta, M, y, { size: 8.5, negrita: true });
    texto(":", M + 78, y, { size: 8.5, negrita: true });
    texto(valor, M + 90, y, { size: 9, negrita: true, color: rojo ? ROJO : NEGRO });
    y -= 13;
  };
  dato("EMBARCACION", calculo.embarcacion?.nombre || "");
  dato("FECHA", `MES ${mesLiquidacion(calculo)} ${anioLiquidacion(calculo)}`);
  dato("PATRON", calculo.patron || "-", { rojo: true });
  dato("MOTORISTA", calculo.motorista || "-", { rojo: true });
  y -= 6;

  // ── INGRESOS ──
  banda("INGRESOS");
  const col = [
    { t: "FECHA", w: 55, a: "izq" },
    { t: "ESPECIE", w: 105, a: "izq" },
    { t: "CAJAS", w: 55, a: "der" },
    { t: "KG/CAJA", w: 60, a: "der" },
    { t: "KG", w: 75, a: "der" },
    { t: "PRECIO", w: 60, a: "der" },
    { t: "TOTAL", w: 105, a: "der" },
  ];
  const fila = (celdas, { negrita = false, relleno = null, alto = 13 } = {}) => {
    asegurar(alto + 2);
    if (relleno) caja(M, y + 2, ANCHO, alto, relleno, false);
    let x = M;
    col.forEach((c, i) => {
      texto(celdas[i], x + 3, y - 7, { size: 8, negrita, alinear: c.a, ancho: c.w - 6 });
      x += c.w;
    });
    y -= alto;
  };
  fila(col.map((c) => c.t), { negrita: true, relleno: CELESTE });
  for (const l of ingresos.lineas) {
    fila([fechaCorta(l.fecha), l.especie, dinero(l.nroCubetas, 0), dinero(l.kgPorCubeta, 1), dinero(l.kg, 1), dinero(l.precioPorKg), dinero(l.total)]);
  }
  fila(["TOTAL INGRESOS", "", dinero(ingresos.totalCubetas, 0), "", dinero(ingresos.totalKg, 1), "", dinero(ingresos.total)], { negrita: true, relleno: BANDA });
  texto(`Peso total: ${dinero(ingresos.totalTm, 3)} TM`, M, y - 7, { size: 8, color: GRIS });
  y -= 18;

  // ── EGRESOS ──
  banda("EGRESOS");
  asegurar(30);
  texto("PETROLEO (consumo)", M, y, { size: 9, negrita: true });
  importe(petroleo.total, M, y, ANCHO, { negrita: true, size: 9 });
  y -= 12;
  for (const l of petroleo.lineas) {
    asegurar(13);
    texto(fechaCorta(l.fecha), M + 12, y, { size: 8 });
    texto(`${dinero(l.galones)} gal  COMBUSTIBLE`, M + 70, y, { size: 8 });
    texto(dinero(l.precioGalon), M + 270, y, { size: 8, alinear: "der", ancho: 60 });
    importe(l.total, M + 340, y, 100, { size: 8 });
    y -= 11;
  }
  if (petroleo.lineas.length === 0) {
    texto("Sin consumo de petróleo registrado en las faenas.", M + 12, y, { size: 8, color: GRIS });
    y -= 11;
  }
  y -= 4;
  for (const g of gastos.grupos) {
    asegurar(28);
    texto(g.grupo.toUpperCase(), M, y, { size: 9, negrita: true });
    importe(g.total, M, y, ANCHO, { negrita: true, size: 9 });
    y -= 12;
    for (const l of g.lineas) {
      asegurar(12);
      texto(fechaCompleta(l.fecha), M + 12, y, { size: 8 });
      texto(l.concepto, M + 70, y, { size: 8 });
      texto("S/", M + 340, y, { size: 8 });
      importe(l.monto, M + 345, y, 95, { size: 8 });
      y -= 11;
    }
    y -= 4;
  }
  asegurar(20);
  caja(M, y + 2, ANCHO, 14, BANDA, false);
  texto("TOTAL EGRESOS", M + 4, y - 8, { size: 9, negrita: true });
  importe(resumen.totalEgresos, M, y - 8, ANCHO - 4, { negrita: true, size: 9 });
  y -= 24;

  // ── RESUMEN ──
  banda("RESUMEN");
  const filaResumen = (etiqueta, valor, { negrita = false, relleno = null, nota = "" } = {}) => {
    asegurar(16);
    caja(M + 90, y + 2, ANCHO - 180, 14, relleno, true);
    texto(etiqueta, M + 96, y - 8, { size: 8.5, negrita });
    if (nota) texto(nota, M + 96 + 150, y - 8, { size: 8, color: GRIS });
    importe(valor, M + 90, y - 8, ANCHO - 186, { negrita });
    y -= 14;
  };
  filaResumen("TOTAL INGRESOS", resumen.totalIngresos);
  filaResumen("TOTAL EGRESOS", -resumen.totalEgresos);
  filaResumen("UTILIDAD", resumen.utilidad, { negrita: true });
  filaResumen(`${dinero(parametros.porcentajeBaseLiqPesca, 0)}% BASE TRIPULANTES`, resumen.baseTripulantes, { negrita: true, relleno: CELESTE });
  filaResumen(`ADELANTOS A TRIPULANTES${adelantos.lineas.length ? ` (${adelantos.lineas.map((a) => fechaCompleta(a.fecha)).join(", ")})` : ""}`, -resumen.totalAdelantos, { relleno: AMARILLO });
  filaResumen("TOTAL POR COBRAR", resumen.totalPorCobrar, { negrita: true, relleno: AMARILLO });
  y -= 8;
  filaResumen(`MOTORISTA  (base / ${dinero(parametros.cantPersonalCalcComisionMotorista)} trip. / ${dinero(parametros.cantDivisoriaCalcComisionMotorista, 0)})`, resumen.motorista, { relleno: CELESTE });
  filaResumen(`PATRON  (${dinero(ingresos.totalKg, 1)} kg x ${dinero(parametros.precioxKgCalculoComisionPatron)})`, resumen.patron, { relleno: CELESTE });
  filaResumen("NETO ABONAR PATRON", resumen.patron, { negrita: true, relleno: CELESTE });
  y -= 8;
  filaResumen("TOTAL POR PAGAR", resumen.totalPorPagar, { negrita: true, relleno: AMARILLO });
  if (!esParcial) {
    filaResumen("KATANA", resumen.katana.total);
    filaResumen("TOTAL", resumen.totalFinal, { negrita: true, relleno: VERDE });
  }
  y -= 10;

  // ── Tabla de ancho libre para el detalle por faena y por liquidación parcial ──
  const tabla = (columnas, filas, { totales = null } = {}) => {
    const dibujar = (celdas, { negrita = false, relleno = null } = {}) => {
      asegurar(15);
      if (relleno) caja(M, y + 2, ANCHO, 13, relleno, false);
      let x = M;
      columnas.forEach((c, i) => {
        texto(celdas[i], x + 3, y - 7, { size: 8, negrita, alinear: c.a, ancho: c.w - 6 });
        x += c.w;
      });
      y -= 13;
    };
    dibujar(columnas.map((c) => c.t), { negrita: true, relleno: CELESTE });
    filas.forEach((f) => dibujar(f));
    if (totales) dibujar(totales, { negrita: true, relleno: BANDA });
    y -= 8;
  };

  // ── RENTABILIDAD POR FAENA: ingresos menos petróleo de cada faena (para decidir si cada faena fue rentable) ──
  if (calculo.faenas?.length) {
    banda("RENTABILIDAD POR FAENA");
    const total = (campo) => calculo.faenas.reduce((suma, f) => suma + Number(f[campo] || 0), 0);
    tabla(
      [
        { t: "FAENA", w: 45, a: "izq" },
        { t: "FECHA", w: 55, a: "izq" },
        { t: "LIQUIDACION", w: 80, a: "izq" },
        { t: "KG", w: 75, a: "der" },
        { t: "INGRESOS", w: 90, a: "der" },
        { t: "PETROLEO", w: 85, a: "der" },
        { t: "UTILIDAD", w: 85, a: "der" },
      ],
      calculo.faenas.map((f) => [String(f.faenaId), fechaCorta(f.fecha), f.parcialOrden ? `PARCIAL ${f.parcialOrden}` : esParcial ? "ESTA PARCIAL" : "FINAL", dinero(f.kg, 1), dinero(f.ingresos), dinero(f.totalPetroleo), dinero(f.utilidad)]),
      { totales: ["TOTAL", "", "", dinero(total("kg"), 1), dinero(total("ingresos")), dinero(total("totalPetroleo")), dinero(total("utilidad"))] },
    );
  }

  // ── LIQUIDACIONES PARCIALES que suma la liquidación final ──
  if (!esParcial && calculo.parciales?.length) {
    banda("LIQUIDACIONES PARCIALES INCLUIDAS");
    const filasParciales = calculo.parciales.map((p) => [`PARCIAL ${p.orden}`, fechaCorta(p.fechaLiquidacion), `${p.faenaIds.length} faena(s)`, dinero(p.resumen.totalIngresos), dinero(p.resumen.totalEgresos), dinero(p.resumen.utilidad), dinero(p.resumen.totalPorPagar)]);
    if (calculo.resto) filasParciales.push(["RESTO", "", `${calculo.resto.faenaIds.length} faena(s)`, dinero(calculo.resto.resumen.totalIngresos), dinero(calculo.resto.resumen.totalEgresos), dinero(calculo.resto.resumen.utilidad), dinero(calculo.resto.resumen.totalPorPagar)]);
    tabla(
      [
        { t: "LIQUIDACION", w: 75, a: "izq" },
        { t: "FECHA", w: 55, a: "izq" },
        { t: "FAENAS", w: 75, a: "izq" },
        { t: "INGRESOS", w: 90, a: "der" },
        { t: "EGRESOS", w: 85, a: "der" },
        { t: "UTILIDAD", w: 70, a: "der" },
        { t: "POR PAGAR", w: 65, a: "der" },
      ],
      filasParciales,
      { totales: ["TOTAL", "", "", dinero(resumen.totalIngresos), dinero(resumen.totalEgresos), dinero(resumen.utilidad), dinero(resumen.totalPorPagar)] },
    );
  }

  // ── KATANA (premio final de la embarcación: solo en la liquidación final) ──
  if (!esParcial) {
  banda("KATANA TRIPULANTES");
  asegurar(60);
  const k = resumen.katana;
  const filaKatana = (celdas, negrita = false, relleno = null) => {
    if (relleno) caja(M, y + 2, ANCHO, 13, relleno, false);
    const anchos = [150, 120, 100, 145];
    let x = M;
    celdas.forEach((c, i) => {
      texto(c, x + 3, y - 7, { size: 8, negrita, alinear: i === 0 ? "izq" : "der", ancho: anchos[i] - 6 });
      x += anchos[i];
    });
    y -= 13;
  };
  filaKatana(["TN TOTALES DE LA EMBARCACION", "KG OTORGADOS", "PRECIO / KG", "TOTAL"], true, CELESTE);
  filaKatana([dinero(k.tnTotal, 3), dinero(k.kg, 0), dinero(k.precioPorKg), dinero(k.total)]);
  texto(k.rango ? `Rango de katana aplicado: de ${dinero(k.rango.inicial, 0)} a ${dinero(k.rango.final, 0)} TN` : "Las TN de la embarcación no caen en ningún rango de katana: no se otorga.", M, y - 8, { size: 8, color: GRIS });
  y -= 18;

  // Detalle de la katana por faena: los kg del rango se reparten según lo descargado en cada faena y cada una se valoriza a su precio
  const faenasKatana = (calculo.faenas || []).filter((f) => f.kgKatana > 0);
  if (faenasKatana.length > 0) {
    asegurar(30);
    filaKatana(["FAENA (FECHA)", "KG DE KATANA", "PRECIO / KG", "TOTAL"], true, CELESTE);
    for (const f of faenasKatana) {
      asegurar(14);
      filaKatana([`${f.faenaId} - ${fechaCorta(f.fecha)}`, dinero(f.kgKatana, 3), dinero(f.precioKatana), dinero(f.totalKatana)]);
    }
    y -= 8;
  }
  }

  if (calculo.advertencias?.length) {
    asegurar(14 + calculo.advertencias.length * 10);
    texto("OBSERVACIONES DEL CÁLCULO", M, y, { size: 8, negrita: true, color: ROJO });
    y -= 10;
    for (const a of calculo.advertencias.slice(0, 8)) {
      asegurar(10);
      texto(`- ${a}`, M, y, { size: 7, color: GRIS });
      y -= 9;
    }
  }

  // Numeración de páginas
  const paginas = pdfDoc.getPages();
  paginas.forEach((p, i) => p.drawText(`Página ${i + 1} de ${paginas.length}`, { x: A4[0] - M - 70, y: 22, size: 7.5, font, color: GRIS }));
  return new Blob([await pdfDoc.save()], { type: "application/pdf" });
}
