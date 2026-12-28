// src/components/reportes/ConciliacionCajaBancosExcel.js
// Conciliación Tesorería vs Contabilidad de caja y bancos en Excel: hoja "Resumen" (una fila por cuenta) y hoja "Partidas" (el detalle que explica cada diferencia).
import ExcelJS from "exceljs";
import { fechaCorta } from "./LibroCajaBancosPDF.js";

const BORDE = { style: "thin", color: { argb: "FF000000" } };
const BORDES = { top: BORDE, left: BORDE, bottom: BORDE, right: BORDE };
const FORMATO_NUMERO = "#,##0.00;-#,##0.00";

const cabecera = (fila, titulos) => {
  titulos.forEach((t, i) => {
    const c = fila.getCell(i + 1);
    c.value = t;
    c.font = { bold: true, size: 9 };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = BORDES;
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
  });
};

export const generarConciliacionCajaBancosExcel = async (data) => {
  const { empresa, fechaHasta, cuentas, incluyePendientes } = data;
  const libro = new ExcelJS.Workbook();

  const resumen = libro.addWorksheet("Resumen");
  resumen.getCell("A1").value = "Conciliación Tesorería vs Contabilidad - Caja y Bancos";
  resumen.getCell("A1").font = { bold: true, size: 12 };
  resumen.getCell("A2").value = `${empresa.razonSocial} - RUC ${empresa.ruc}`;
  resumen.getCell("A3").value = `Al ${fechaCorta(fechaHasta)} - ${incluyePendientes ? "incluye asientos pendientes y aprobados" : "solo asientos aprobados"}. Importes en la moneda de cada cuenta.`;
  const titulosResumen = ["Cuenta", "Denominación", "Mon", "Cuentas corrientes", "Tesorería", "Contabilidad", "Diferencia (Contab. - Tesor.)", "Asientos sin movimiento de caja", "Movimientos de caja sin asiento", "Importes distintos", "Saldo inicial", "No explicado"];
  cabecera(resumen.getRow(5), titulosResumen);
  [10, 34, 6, 34, 16, 16, 18, 18, 18, 16, 14, 14].forEach((a, i) => (resumen.getColumn(i + 1).width = a));
  let fila = 6;
  for (const c of cuentas) {
    const valores = [c.codigo, c.nombre, c.moneda, c.cuentasCorrientes, c.tesoreria, c.contabilidad, c.diferencia, c.partidas.asientosSinMovimiento.total, c.partidas.movimientosSinAsiento.total, c.partidas.importesDistintos.total, c.partidas.saldoInicial.diferencia, c.noExplicado];
    valores.forEach((v, i) => {
      const celda = resumen.getRow(fila).getCell(i + 1);
      celda.value = v;
      celda.border = BORDES;
      celda.font = { size: 9, bold: i === 6 && !c.cuadra, color: i === 6 && !c.cuadra ? { argb: "FFC00000" } : undefined };
      if (i >= 4) celda.numFmt = FORMATO_NUMERO;
    });
    fila += 1;
  }
  resumen.views = [{ state: "frozen", ySplit: 5, showGridLines: false }];

  // Detalle de las partidas que explican cada diferencia
  const partidas = libro.addWorksheet("Partidas");
  cabecera(partidas.getRow(1), ["Cuenta", "Partida", "N° asiento / movimiento", "Fecha", "Descripción", "Origen / estado", "Importe Contabilidad", "Importe Tesorería"]);
  [10, 34, 22, 11, 70, 30, 18, 18].forEach((a, i) => (partidas.getColumn(i + 1).width = a));
  let f = 2;
  const agregar = (cuenta, partida, numero, fecha, descripcion, origen, contab, tesor) => {
    [cuenta, partida, numero, fechaCorta(fecha), descripcion, origen, contab, tesor].forEach((v, i) => {
      const celda = partidas.getRow(f).getCell(i + 1);
      celda.value = v === undefined || v === "" ? null : v;
      celda.border = BORDES;
      celda.font = { size: 9 };
      if (i >= 6) celda.numFmt = FORMATO_NUMERO;
    });
    f += 1;
  };
  for (const c of cuentas) {
    for (const x of c.partidas.asientosSinMovimiento.items) agregar(c.codigo, "Asiento sin movimiento de caja", x.numeroAsiento, x.fecha, x.descripcion, `${x.origen} / ${x.estado}`, x.importe, null);
    for (const x of c.partidas.movimientosSinAsiento.items) agregar(c.codigo, "Movimiento de caja sin asiento", `MC-${x.movimientoId}`, x.fecha, x.descripcion, "Tesorería", null, x.importe);
    for (const x of c.partidas.importesDistintos.items) agregar(c.codigo, "Importe distinto", `MC-${x.movimientoId}`, x.fecha, x.descripcion, `Diferencia ${x.diferencia.toFixed(2)}`, x.importeContabilidad, x.importeTesoreria);
    if (Math.abs(c.partidas.saldoInicial.diferencia) > 0.01) agregar(c.codigo, "Saldo inicial", "", null, "Saldo inicial de Tesorería contra asientos de saldo inicial", "", c.partidas.saldoInicial.contabilidad, c.partidas.saldoInicial.tesoreria);
  }
  partidas.views = [{ state: "frozen", ySplit: 1 }];

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
};
