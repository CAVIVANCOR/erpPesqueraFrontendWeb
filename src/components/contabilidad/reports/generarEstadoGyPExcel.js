// generarEstadoGyPExcel.js
// ESTADO DE GANANCIAS Y PERDIDAS (por función) en Excel, con el formato del estado que presenta la empresa: encabezado centrado,
// tabla de tres columnas (concepto, anexo, importe) con líneas por fila, subtotales en negrita con "S/." y resultado final resaltado.
// Los montos salen de estadoGyPFuncion.js (los mismos que usa el PDF).
import ExcelJS from "exceljs";
import { armarEstadoGyPFuncion, fechaCorteEstado, expresadoEn } from "./estadoGyPFuncion";

const BORDE = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
const CELESTE = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDEBF7" } };
const FORMATO_LINEA = "#,##0.00;-#,##0.00";
// En subtotales el "S/." queda a la izquierda de la celda y el número a la derecha
const FORMATO_TOTAL = '"S/."* #,##0.00;"S/."* -#,##0.00';

export const generarEstadoGyPExcel = async (data) => {
  const { empresa, periodo, moneda, cuentasTodas, cuentas, rangoFechas } = data;
  const lineas = armarEstadoGyPFuncion(cuentasTodas || cuentas || []);

  const workbook = new ExcelJS.Workbook();
  const hoja = workbook.addWorksheet("Estado de Ganancias y Pérdidas", {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1, margins: { left: 0.5, right: 0.5, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 } },
  });
  hoja.getColumn(1).width = 52;
  hoja.getColumn(2).width = 16;
  hoja.getColumn(3).width = 24;

  const encabezado = (fila, texto, opciones) => {
    hoja.mergeCells(fila, 1, fila, 3);
    const c = hoja.getCell(fila, 1);
    c.value = texto;
    c.font = opciones;
    c.alignment = { horizontal: "center" };
  };
  encabezado(1, String(empresa?.razonSocial || "").toUpperCase(), { bold: true, size: 12 });
  encabezado(2, `RUC ${empresa?.ruc || ""}`, { size: 11 });
  encabezado(4, "ESTADO DE GANANCIAS Y PERDIDAS", { bold: true, size: 11 });
  encabezado(5, fechaCorteEstado(periodo, rangoFechas), { size: 11 });
  encabezado(6, expresadoEn(moneda), { size: 10 });

  hoja.getCell(8, 3).value = "S/.";
  hoja.getCell(8, 3).font = { bold: true, size: 11 };

  let fila = 9;
  for (const l of lineas) {
    const esTotal = l.tipo === "total";
    for (let col = 1; col <= 3; col++) hoja.getCell(fila, col).border = BORDE;
    if (l.etiqueta) {
      const c = hoja.getCell(fila, 1);
      c.value = l.etiqueta;
      c.font = { bold: esTotal || l.tipo === "titulo", size: 11 };
      // Los subtotales van sangrados hacia el centro, como en el estado de la empresa
      c.alignment = { horizontal: esTotal ? "center" : "left" };
    }
    if (l.anexo) {
      hoja.getCell(fila, 2).value = l.anexo;
      hoja.getCell(fila, 2).font = { size: 10 };
      hoja.getCell(fila, 2).alignment = { horizontal: "center" };
    }
    const importe = hoja.getCell(fila, 3);
    if (l.monto !== undefined && l.monto !== null) {
      importe.value = l.monto;
      importe.numFmt = esTotal ? FORMATO_TOTAL : FORMATO_LINEA;
      importe.font = { bold: esTotal, size: 11 };
      importe.alignment = { horizontal: "right" };
    }
    if (l.resaltar) importe.fill = CELESTE;
    fila += 1;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
};
