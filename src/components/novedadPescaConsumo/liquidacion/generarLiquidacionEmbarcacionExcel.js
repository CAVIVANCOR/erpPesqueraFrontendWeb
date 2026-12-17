/**
 * generarLiquidacionEmbarcacionExcel.js
 * Excel de la liquidación de pesca consumo de UNA embarcación (mismas secciones que el PDF). Recibe el cálculo del servidor.
 * Los importes salen como números (se pueden sumar y filtrar en Excel); un negativo se muestra en rojo.
 */
import ExcelJS from "exceljs";
import { fechaCorta, fechaCompleta, anioLiquidacion, mesLiquidacion } from "./formatoLiquidacion";

const FORMATO_DINERO = '#,##0.00;[Red]-#,##0.00';
const FORMATO_ENTERO = "#,##0";
const FORMATO_KG = "#,##0.0";
const relleno = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const BANDA = relleno("FFDCDCDC");
const CELESTE = relleno("FFC7E3F5");
const AMARILLO = relleno("FFFFFF9E");
const VERDE = relleno("FFD1F0D1");
const BORDE = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };

export async function generarLiquidacionEmbarcacionExcel(calculo) {
  const { ingresos, petroleo, gastos, adelantos, resumen, parametros } = calculo;
  // Liquidación parcial: se liquida por partes (sin katana ni número); la final las suma y agrega la katana
  const esParcial = Boolean(calculo.liquidacion?.esParcial);
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet("Liquidacion");
  hoja.views = [{ showGridLines: false }];
  [14, 26, 12, 12, 14, 12, 16].forEach((ancho, i) => (hoja.getColumn(i + 1).width = ancho));
  let fila = 1;

  const escribir = (valores, { negrita = false, fondo = null, formatos = [], borde = false, alinear = [] } = {}) => {
    const r = hoja.getRow(fila);
    valores.forEach((v, i) => {
      const celda = r.getCell(i + 1);
      celda.value = v;
      celda.font = { bold: negrita, size: 10 };
      if (fondo) celda.fill = fondo;
      if (borde) celda.border = BORDE;
      if (formatos[i]) celda.numFmt = formatos[i];
      if (alinear[i]) celda.alignment = { horizontal: alinear[i] };
    });
    fila += 1;
    return r;
  };
  const titulo = (texto) => {
    hoja.mergeCells(fila, 1, fila, 7);
    const celda = hoja.getCell(fila, 1);
    celda.value = texto;
    celda.font = { bold: true, size: 11 };
    celda.fill = BANDA;
    celda.alignment = { horizontal: "center" };
    fila += 1;
  };

  hoja.mergeCells(fila, 1, fila, 7);
  const cab = hoja.getCell(fila, 1);
  cab.value = `LIQUIDACION${esParcial ? ` PARCIAL ${calculo.liquidacion.orden}` : ""} DE PESCA TRIPULANTES CONSUMO ${anioLiquidacion(calculo)}`;
  cab.font = { bold: true, size: 13 };
  cab.alignment = { horizontal: "center" };
  fila += 1;
  escribir(esParcial ? ["PARCIAL N°", calculo.liquidacion.orden] : ["LIQ. N°", calculo.liquidacion?.numeroLiquidacion || "-"], { negrita: true });
  escribir(["EMPRESA", calculo.novedad?.empresa?.razonSocial || ""]);
  escribir(["EMBARCACION", calculo.embarcacion?.nombre || ""], { negrita: true });
  escribir(["FECHA", `MES ${mesLiquidacion(calculo)} ${anioLiquidacion(calculo)}`]);
  escribir(["PATRON", calculo.patron || "-"]);
  escribir(["MOTORISTA", calculo.motorista || "-"]);
  fila += 1;

  titulo("INGRESOS");
  escribir(["FECHA", "ESPECIE", "CAJAS", "KG/CAJA", "KG", "PRECIO", "TOTAL"], { negrita: true, fondo: CELESTE, borde: true });
  for (const l of ingresos.lineas) {
    escribir([fechaCorta(l.fecha), l.especie, l.nroCubetas, l.kgPorCubeta, l.kg, l.precioPorKg, l.total], { borde: true, formatos: [null, null, FORMATO_ENTERO, FORMATO_KG, FORMATO_KG, FORMATO_DINERO, FORMATO_DINERO] });
  }
  escribir(["TOTAL INGRESOS", "", ingresos.totalCubetas, "", ingresos.totalKg, "", ingresos.total], { negrita: true, fondo: BANDA, borde: true, formatos: [null, null, FORMATO_ENTERO, null, FORMATO_KG, null, FORMATO_DINERO] });
  escribir(["Peso total (TM)", "", "", "", ingresos.totalTm], { formatos: [null, null, null, null, "#,##0.000"] });
  fila += 1;

  titulo("EGRESOS");
  escribir(["PETROLEO (consumo)", "", "", "", "", "", petroleo.total], { negrita: true, formatos: [null, null, null, null, null, null, FORMATO_DINERO] });
  for (const l of petroleo.lineas) {
    escribir([fechaCorta(l.fecha), "COMBUSTIBLE", l.galones, "", "", l.precioGalon, l.total], { formatos: [null, null, FORMATO_DINERO, null, null, FORMATO_DINERO, FORMATO_DINERO] });
  }
  for (const g of gastos.grupos) {
    escribir([g.grupo.toUpperCase(), "", "", "", "", "", g.total], { negrita: true, formatos: [null, null, null, null, null, null, FORMATO_DINERO] });
    for (const l of g.lineas) escribir([fechaCompleta(l.fecha), l.concepto, "", "", "", "S/", l.monto], { formatos: [null, null, null, null, null, null, FORMATO_DINERO] });
  }
  escribir(["TOTAL EGRESOS", "", "", "", "", "", resumen.totalEgresos], { negrita: true, fondo: BANDA, formatos: [null, null, null, null, null, null, FORMATO_DINERO] });
  fila += 1;

  titulo("RESUMEN");
  const resumenFila = (etiqueta, valor, fondo = null, negrita = false) =>
    escribir([etiqueta, "", "", "", "", "", valor], { negrita, fondo, borde: true, formatos: [null, null, null, null, null, null, FORMATO_DINERO] });
  resumenFila("TOTAL INGRESOS", resumen.totalIngresos);
  resumenFila("TOTAL EGRESOS", -resumen.totalEgresos);
  resumenFila("UTILIDAD", resumen.utilidad, null, true);
  resumenFila(`${parametros.porcentajeBaseLiqPesca}% BASE TRIPULANTES`, resumen.baseTripulantes, CELESTE, true);
  resumenFila(`ADELANTOS A TRIPULANTES${adelantos.lineas.length ? ` (${adelantos.lineas.map((a) => fechaCompleta(a.fecha)).join(", ")})` : ""}`, -resumen.totalAdelantos, AMARILLO);
  resumenFila("TOTAL POR COBRAR", resumen.totalPorCobrar, AMARILLO, true);
  resumenFila(`MOTORISTA (base / ${parametros.cantPersonalCalcComisionMotorista} trip. / ${parametros.cantDivisoriaCalcComisionMotorista})`, resumen.motorista, CELESTE);
  resumenFila(`PATRON (${ingresos.totalKg} kg x ${parametros.precioxKgCalculoComisionPatron})`, resumen.patron, CELESTE);
  resumenFila("NETO ABONAR PATRON", resumen.patron, CELESTE, true);
  resumenFila("TOTAL POR PAGAR", resumen.totalPorPagar, AMARILLO, true);
  if (!esParcial) {
    resumenFila("KATANA", resumen.katana.total);
    resumenFila("TOTAL", resumen.totalFinal, VERDE, true);
  }
  fila += 1;

  // Rentabilidad por faena: ingresos menos petróleo de cada faena (para decidir si cada faena fue rentable)
  if (calculo.faenas?.length) {
    titulo("RENTABILIDAD POR FAENA");
    escribir(["FAENA", "LIQUIDACION", "FECHA", "KG", "INGRESOS", "PETROLEO", "UTILIDAD"], { negrita: true, fondo: CELESTE, borde: true });
    for (const f of calculo.faenas) {
      escribir([f.faenaId, f.parcialOrden ? `PARCIAL ${f.parcialOrden}` : esParcial ? "ESTA PARCIAL" : "FINAL", fechaCorta(f.fecha), f.kg, f.ingresos, f.totalPetroleo, f.utilidad], { borde: true, formatos: [null, null, null, FORMATO_KG, FORMATO_DINERO, FORMATO_DINERO, FORMATO_DINERO] });
    }
    fila += 1;
  }

  // Liquidaciones parciales que suma la liquidación final
  if (!esParcial && calculo.parciales?.length) {
    titulo("LIQUIDACIONES PARCIALES INCLUIDAS");
    escribir(["LIQUIDACION", "FECHA", "FAENAS", "INGRESOS", "EGRESOS", "UTILIDAD", "POR PAGAR"], { negrita: true, fondo: CELESTE, borde: true });
    const filaParcial = (nombre, fecha, faenas, r) => escribir([nombre, fecha, faenas, r.totalIngresos, r.totalEgresos, r.utilidad, r.totalPorPagar], { borde: true, formatos: [null, null, null, FORMATO_DINERO, FORMATO_DINERO, FORMATO_DINERO, FORMATO_DINERO] });
    for (const p of calculo.parciales) filaParcial(`PARCIAL ${p.orden}`, fechaCorta(p.fechaLiquidacion), `${p.faenaIds.length} faena(s)`, p.resumen);
    if (calculo.resto) filaParcial("RESTO", "", `${calculo.resto.faenaIds.length} faena(s)`, calculo.resto.resumen);
    filaParcial("TOTAL", "", "", resumen);
    fila += 1;
  }

  if (!esParcial) {
  titulo("KATANA TRIPULANTES");
  const k = resumen.katana;
  escribir(["TN TOTALES", "KG OTORGADOS", "PRECIO / KG", "TOTAL"], { negrita: true, fondo: CELESTE, borde: true });
  escribir([k.tnTotal, k.kg, k.precioPorKg, k.total], { borde: true, formatos: ["#,##0.000", FORMATO_ENTERO, FORMATO_DINERO, FORMATO_DINERO] });
  escribir([k.rango ? `Rango aplicado: de ${k.rango.inicial} a ${k.rango.final} TN` : "Sin rango de katana para estas TN"]);
  // Detalle por faena: los kg del rango se reparten según lo descargado en cada faena y cada una se valoriza a su precio
  const faenasKatana = (calculo.faenas || []).filter((f) => f.kgKatana > 0);
  if (faenasKatana.length > 0) {
    escribir(["FAENA (FECHA)", "KG DE KATANA", "PRECIO / KG", "TOTAL"], { negrita: true, fondo: CELESTE, borde: true });
    for (const f of faenasKatana) {
      escribir([`${f.faenaId} - ${fechaCorta(f.fecha)}`, f.kgKatana, f.precioKatana, f.totalKatana], { borde: true, formatos: [null, "#,##0.000", FORMATO_DINERO, FORMATO_DINERO] });
    }
  }

  }

  if (calculo.advertencias?.length) {
    fila += 1;
    escribir(["OBSERVACIONES DEL CÁLCULO"], { negrita: true });
    calculo.advertencias.forEach((a) => escribir([`- ${a}`]));
  }

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
