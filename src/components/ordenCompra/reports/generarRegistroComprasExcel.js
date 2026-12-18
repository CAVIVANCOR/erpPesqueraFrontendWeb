// generarRegistroComprasExcel.js
// REGISTRO DE COMPRAS - FORMATO 8.1 (libro oficial que se entrega a SUNAT), en Excel. Misma estructura que el libro impreso:
// encabezado del contribuyente, cabecera de columnas en tres niveles, una fila por comprobante, TOTAL SUBDIARIO, TOTAL GENERAL y
// TOTAL I.G.V. por tasa. El archivo electrónico para el PLE se genera aparte (exportar TXT SUNAT); aquí solo el libro en formato de impresión.
import ExcelJS from "exceljs";
import { armarRegistroComprasOficial, celdasFila, CABECERA_COMPRAS, COLUMNAS_IMPORTE, SUBDIARIO_COMPRAS } from "./registroComprasOficial";

const BORDE = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
const FORMATO_MONTO = "0.00";
const TOTAL_COLUMNAS = 31;
const FILA_CABECERA = 7;

// Ancho de cada una de las 31 columnas (A..AE)
const ANCHOS = [12, 11, 11, 5, 8, 7, 9, 5, 13, 38, 12, 11, 9, 9, 9, 9, 12, 8, 9, 9, 13, 12, 10, 10, 9, 11, 5, 8, 10, 5, 8];

const letra = (col) => {
  let n = col + 1;
  let s = "";
  while (n > 0) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};

export async function generarRegistroComprasExcel(data) {
  const { empresa, periodo, ordenesCompra } = data;
  const libro = armarRegistroComprasOficial(ordenesCompra, periodo);

  const workbook = new ExcelJS.Workbook();
  const hoja = workbook.addWorksheet("Registro de Compras", {
    views: [{ showGridLines: false, state: "frozen", ySplit: FILA_CABECERA + 2 }],
    // Hoja horizontal ajustada al ancho de una página, con la cabecera repetida en cada página impresa
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${FILA_CABECERA}:${FILA_CABECERA + 2}` },
  });
  ANCHOS.forEach((ancho, i) => (hoja.getColumn(i + 1).width = ancho));

  // ── Encabezado del contribuyente ──
  const datoEncabezado = (fila, etiqueta, valor) => {
    hoja.getCell(fila, 1).value = etiqueta;
    hoja.getCell(fila, 1).font = { bold: true, size: 10 };
    hoja.getCell(fila, 3).value = valor;
    hoja.getCell(fila, 3).font = { bold: true, size: 10 };
  };
  hoja.getCell(1, 1).value = "Formato 8.1 - Registro de Compras";
  hoja.getCell(1, 1).font = { bold: true, size: 11 };
  hoja.getCell(2, 30).value = "CTLIBR08";
  hoja.getCell(2, 30).font = { bold: true, size: 10 };
  // Número de página en cada hoja impresa (PAG. n)
  hoja.headerFooter.oddHeader = "&RPAG. &P";
  datoEncabezado(2, "Periodo:", libro.nombrePeriodo);
  datoEncabezado(3, "RUC:", empresa.ruc || "");
  datoEncabezado(4, "Razón Social:", empresa.razonSocial || "");
  datoEncabezado(5, "Expresado en:", "SOLES");

  // ── Cabecera de columnas en tres niveles (filas 7 a 9) ──
  for (const [c0, c1, n0, n1, titulo] of CABECERA_COMPRAS) {
    const rango = `${letra(c0)}${FILA_CABECERA + n0}:${letra(c1)}${FILA_CABECERA + n1}`;
    if (c0 !== c1 || n0 !== n1) hoja.mergeCells(rango);
    const c = hoja.getCell(`${letra(c0)}${FILA_CABECERA + n0}`);
    c.value = titulo;
    c.font = { bold: true, size: 8 };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  }
  for (let fila = FILA_CABECERA; fila <= FILA_CABECERA + 2; fila++) {
    for (let col = 1; col <= TOTAL_COLUMNAS; col++) hoja.getCell(fila, col).border = BORDE;
  }
  hoja.getRow(FILA_CABECERA).height = 24;
  hoja.getRow(FILA_CABECERA + 1).height = 30;
  hoja.getRow(FILA_CABECERA + 2).height = 24;

  // ── Subdiario y una fila por comprobante ──
  let fila = FILA_CABECERA + 3;
  hoja.getCell(fila, 1).value = `SUBDIARIO - ${SUBDIARIO_COMPRAS}`;
  hoja.getCell(fila, 1).font = { bold: true, size: 9 };
  fila += 1;
  for (const f of libro.filas) {
    celdasFila(f, (v) => Number(v)).forEach((valor, i) => {
      const c = hoja.getCell(fila, i + 1);
      c.value = valor;
      c.font = { size: 9 };
      if (COLUMNAS_IMPORTE.includes(i)) {
        c.numFmt = FORMATO_MONTO;
        c.alignment = { horizontal: "right" };
      }
    });
    fila += 1;
  }

  // ── Totales ──
  fila += 1;
  const escribirTotal = (etiqueta, columnaEtiqueta, valores) => {
    hoja.getCell(fila, columnaEtiqueta).value = etiqueta;
    hoja.getCell(fila, columnaEtiqueta).font = { bold: true, size: 9 };
    Object.entries(valores).forEach(([col, valor]) => {
      const c = hoja.getCell(fila, Number(col) + 1);
      c.value = valor;
      c.numFmt = FORMATO_MONTO;
      c.font = { bold: true, size: 9 };
      c.alignment = { horizontal: "right" };
    });
    fila += 1;
  };
  const t = libro.totales;
  const columnasTotal = { 10: t.baseGravada, 11: t.igv, 12: 0, 13: 0, 14: 0, 15: 0, 16: t.noGravado, 17: t.isc, 18: t.icbper, 19: t.otrosTributos, 20: t.total };
  escribirTotal("TOTAL SUBDIARIO", 4, columnasTotal);
  fila += 1;
  escribirTotal("TOTAL GENERAL", 4, columnasTotal);
  fila += 1;
  for (const g of libro.porTasa) escribirTotal(`TOTAL I.G.V. ${g.tasa}%`, 3, { 10: g.baseGravada, 11: g.igv, 20: g.total });
  fila += 1;
  hoja.getCell(fila, 1).value = `TOTAL SUBDIARIO ${SUBDIARIO_COMPRAS}`;
  hoja.getCell(fila, 1).font = { bold: true, size: 9 };
  Object.entries(columnasTotal).forEach(([col, valor]) => {
    const c = hoja.getCell(fila, Number(col) + 1);
    c.value = valor;
    c.numFmt = FORMATO_MONTO;
    c.font = { bold: true, size: 9 };
  });
  fila += 2;
  escribirTotal("TOTAL GENERAL SUBDIARIO 11:", 4, columnasTotal);

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
