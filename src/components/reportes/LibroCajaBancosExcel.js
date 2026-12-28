// src/components/reportes/LibroCajaBancosExcel.js
// Libro de Caja y Bancos en Excel: Formato 1.1 (efectivo) y Formato 1.2 (cuenta corriente). Mismos datos y columnas que el PDF (LibroCajaBancosPDF.js).
import ExcelJS from "exceljs";
import { fechaCorta, COLUMNAS_POR_FORMATO } from "./LibroCajaBancosPDF.js";

const BORDE = { style: "thin", color: { argb: "FF000000" } };
const BORDES = { top: BORDE, left: BORDE, bottom: BORDE, right: BORDE };
const FORMATO_NUMERO = "#,##0.00;-#,##0.00";
const ANCHOS = {
  numeroRegistro: 16, fechaOperacion: 11, medioPago: 14, descripcion: 50, razonSocial: 34, tipoDocumento: 6, numeroDocumento: 16, fechaDocumento: 11, moneda: 6,
  cuentaAsociadaCodigo: 11, cuentaAsociadaNombre: 40, deudor: 15, acreedor: 15, saldo: 16,
};
const letra = (indice) => String.fromCharCode(65 + indice);

export const generarLibroCajaBancosExcel = async (data) => {
  const { empresa, periodo, cuentas, formato = "1.1", titulo, codigoLibro, expresadoEn = "SOLES", borrador = false } = data;
  const COLUMNAS = COLUMNAS_POR_FORMATO[formato] || COLUMNAS_POR_FORMATO["1.1"];
  const ultima = letra(COLUMNAS.length - 1);
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet(`Libro Caja y Bancos ${formato}`);
  hoja.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } };
  COLUMNAS.forEach((c, i) => (hoja.getColumn(i + 1).width = ANCHOS[c.clave]));

  const encabezado = (fila, etiqueta, valor) => {
    hoja.getCell(`A${fila}`).value = etiqueta;
    hoja.getCell(`A${fila}`).font = { bold: true };
    hoja.getCell(`B${fila}`).value = valor;
    hoja.getCell(`B${fila}`).font = { bold: true };
  };
  hoja.getCell("A1").value = titulo;
  hoja.getCell("A1").font = { bold: true, size: 12 };
  encabezado(2, "Periodo:", periodo);
  encabezado(3, "RUC:", empresa.ruc);
  encabezado(4, "Razon Social:", empresa.razonSocial);
  encabezado(5, "Expresado en:", expresadoEn);
  // Con asientos pendientes el libro no es oficial: se rotula en la hoja
  if (borrador) {
    hoja.getCell("A6").value = "BORRADOR - INCLUYE ASIENTOS PENDIENTES DE APROBACION (NO OFICIAL)";
    hoja.getCell("A6").font = { bold: true, color: { argb: "FFC00000" } };
  }
  hoja.getCell(`${ultima}2`).value = codigoLibro;
  hoja.getCell(`${ultima}2`).font = { bold: true };
  hoja.getCell(`${ultima}2`).alignment = { horizontal: "right" };

  // Cabecera de la tabla en dos filas, con los grupos combinados como en el formato oficial
  const f1 = 7;
  const f2 = 8;
  const celdaCabecera = (ref, texto) => {
    const c = hoja.getCell(ref);
    c.value = texto;
    c.font = { bold: true, size: 9 };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = BORDES;
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
  };
  const grupos = [];
  COLUMNAS.forEach((c, i) => {
    const l = letra(i);
    if (c.grupo) {
      const g = grupos.find((e) => e.titulo === c.grupo);
      if (g) g.hasta = l;
      else grupos.push({ titulo: c.grupo, desde: l, hasta: l });
      celdaCabecera(`${l}${f2}`, c.abajo);
    } else {
      hoja.mergeCells(`${l}${f1}:${l}${f2}`);
      celdaCabecera(`${l}${f1}`, c.abajo ? `${c.arriba}\n${c.abajo}` : c.arriba);
    }
  });
  for (const g of grupos) {
    if (g.desde !== g.hasta) hoja.mergeCells(`${g.desde}${f1}:${g.hasta}${f1}`);
    celdaCabecera(`${g.desde}${f1}`, g.titulo);
  }
  hoja.getRow(f1).height = 20;
  hoja.views = [{ showGridLines: false, state: "frozen", ySplit: f2 }];
  hoja.pageSetup.printTitlesRow = `${f1}:${f2}`;

  let fila = f2 + 1;
  const escribirFila = (valores, { negrita = false, relleno = null } = {}) => {
    const r = hoja.getRow(fila);
    COLUMNAS.forEach((c, i) => {
      const celda = r.getCell(i + 1);
      const valor = valores[c.clave];
      celda.value = valor === "" || valor === undefined ? null : valor;
      celda.border = BORDES;
      celda.font = { bold: negrita, size: 9 };
      if (c.derecha) {
        celda.numFmt = FORMATO_NUMERO;
        celda.alignment = { horizontal: "right" };
      }
      if (relleno) celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: relleno } };
    });
    fila += 1;
  };
  const filaTexto = (texto, opciones = {}) => {
    hoja.mergeCells(`A${fila}:${ultima}${fila}`);
    const c = hoja.getCell(`A${fila}`);
    c.value = texto;
    c.font = { bold: opciones.negrita ?? false, size: opciones.tam ?? 9, color: opciones.color ? { argb: opciones.color } : undefined };
    if (opciones.relleno) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: opciones.relleno } };
    fila += 1;
  };

  if (!cuentas || cuentas.length === 0) filaTexto("No hay cuentas ni movimientos para el periodo seleccionado.", { negrita: true });

  for (const cuenta of cuentas || []) {
    filaTexto(`${cuenta.codigo}   ${cuenta.nombre}   (${cuenta.moneda === "MN" ? "SOLES" : "DOLARES"})`, { negrita: true, tam: 10, relleno: "FFE8EEF7" });
    if (formato === "1.2") filaTexto(`Anexo: ${cuenta.codigo} ${cuenta.banco}     Cuenta: ${cuenta.numeroCuenta}`);
    else if (cuenta.numeroCuenta && cuenta.numeroCuenta !== "S/N") filaTexto(`Cuenta: ${cuenta.numeroCuenta}`);
    escribirFila({ descripcion: "SALDO ANTERIOR", saldo: cuenta.saldoAnterior }, { negrita: true });
    for (const m of cuenta.movimientos) {
      escribirFila({ ...m, fechaOperacion: fechaCorta(m.fechaOperacion), fechaDocumento: fechaCorta(m.fechaDocumento), deudor: m.deudor || "", acreedor: m.acreedor || "" });
    }
    escribirFila({ descripcion: "TOTAL", deudor: cuenta.totalDeudor, acreedor: cuenta.totalAcreedor }, { negrita: true, relleno: "FFF2F2F2" });
    escribirFila({ descripcion: "SALDO", saldo: cuenta.saldoFinal }, { negrita: true, relleno: "FFF2F2F2" });
    if (cuenta.saldoTesoreria !== null && cuenta.saldoTesoreria !== undefined && Math.abs(cuenta.saldoTesoreria - cuenta.saldoFinal) > 0.01) {
      filaTexto(
        `AVISO: el saldo de la cuenta en Tesoreria es ${cuenta.saldoTesoreria.toFixed(2)} (diferencia ${(cuenta.saldoTesoreria - cuenta.saldoFinal).toFixed(2)}): revise la cadena de saldos de esta cuenta corriente.`,
        { negrita: true, color: "FFC00000" },
      );
    }
    fila += 1;
  }

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
};
