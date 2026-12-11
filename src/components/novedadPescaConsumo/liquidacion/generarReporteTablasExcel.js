/**
 * generarReporteTablasExcel.js
 * Generador genérico de Excel para los reportes en tablas de la novedad de pesca consumo (misma definición que generarReporteTablasPDF.js).
 * Las columnas con alinear "der" se escriben como NÚMEROS cuando el texto lo es, para poder sumar y filtrar en Excel.
 */
import ExcelJS from "exceljs";

const relleno = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const BORDE = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };

// "27,306.25" -> 27306.25; cualquier otro texto se deja igual
const comoNumero = (valor) => {
  if (typeof valor !== "string" || !/^-?[\d,]+(\.\d+)?$/.test(valor.trim())) return valor;
  return Number(valor.replace(/,/g, ""));
};

export async function generarReporteTablasExcel(data) {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet("Reporte");
  hoja.views = [{ showGridLines: false }];
  const maxColumnas = Math.max(...data.secciones.map((s) => s.columnas.length));
  for (let i = 1; i <= maxColumnas; i += 1) hoja.getColumn(i).width = 16;
  let fila = 1;

  hoja.getCell(fila, 1).value = data.empresa?.razonSocial || "";
  hoja.getCell(fila, 1).font = { bold: true, size: 12 };
  fila += 1;
  hoja.getCell(fila, 1).value = data.titulo;
  hoja.getCell(fila, 1).font = { bold: true, size: 14 };
  fila += 1;
  if (data.subtitulo) {
    hoja.getCell(fila, 1).value = data.subtitulo;
    hoja.getCell(fila, 1).font = { italic: true, size: 10 };
    fila += 1;
  }
  fila += 1;

  for (const seccion of data.secciones) {
    hoja.mergeCells(fila, 1, fila, seccion.columnas.length);
    const banda = hoja.getCell(fila, 1);
    banda.value = seccion.titulo;
    banda.font = { bold: true, size: 11 };
    banda.fill = relleno("FFDCDCDC");
    fila += 1;
    seccion.columnas.forEach((c, i) => {
      const celda = hoja.getCell(fila, i + 1);
      celda.value = c.titulo;
      celda.font = { bold: true, size: 10 };
      celda.fill = relleno("FFC7E3F5");
      celda.border = BORDE;
      celda.alignment = { horizontal: c.alinear === "der" ? "right" : c.alinear === "centro" ? "center" : "left", wrapText: true };
    });
    fila += 1;
    const escribirFila = (valores, negrita = false, fondo = null) => {
      valores.forEach((v, i) => {
        const columna = seccion.columnas[i];
        const celda = hoja.getCell(fila, i + 1);
        celda.value = columna.alinear === "der" ? comoNumero(v) : v;
        celda.font = { bold: negrita, size: 10 };
        celda.border = BORDE;
        if (fondo) celda.fill = relleno(fondo);
        if (columna.alinear === "der") {
          celda.alignment = { horizontal: "right" };
          if (typeof celda.value === "number") celda.numFmt = Number.isInteger(celda.value) ? "#,##0" : "#,##0.00;[Red]-#,##0.00";
        }
      });
      fila += 1;
    };
    seccion.filas.forEach((f) => escribirFila(f));
    if (seccion.totales) escribirFila(seccion.totales, true, "FFDCDCDC");
    fila += 1;
  }

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
