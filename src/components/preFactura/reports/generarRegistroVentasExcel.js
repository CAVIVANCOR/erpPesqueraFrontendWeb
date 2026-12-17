// generarRegistroVentasExcel.js
// REGISTRO DE VENTAS E INGRESOS - FORMATO 14.1 (libro oficial que se entrega a SUNAT), en Excel. Misma estructura que el libro impreso:
// encabezado del contribuyente, cabecera de columnas en tres niveles, una fila por comprobante, TOTAL GENERAL y TOTAL I.G.V. por tasa.
// El archivo electrónico para el PLE se genera aparte (exportar TXT SUNAT); aquí solo el libro en formato de impresión.
import ExcelJS from "exceljs";
import { armarRegistroVentasOficial } from "./registroVentasOficial";

const BORDE = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
const FORMATO_MONTO = "0.00";
const COLUMNAS_MONTO = [10, 11, 12, 13, 14, 15, 16];

// Ancho de cada una de las 22 columnas (A..V)
const ANCHOS = [13, 12, 12, 6, 9, 10, 6, 14, 38, 14, 14, 11, 11, 12, 9, 14, 9, 12, 6, 8, 10, 9];

export async function generarRegistroVentasExcel(data) {
  const { empresa, periodo, preFacturas } = data;
  const libro = armarRegistroVentasOficial(preFacturas, periodo);

  const workbook = new ExcelJS.Workbook();
  const hoja = workbook.addWorksheet("Registro de Ventas", {
    views: [{ showGridLines: false, state: "frozen", ySplit: 9 }],
    // Hoja horizontal ajustada al ancho de una página, con la cabecera repetida en cada página impresa
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "7:9" },
  });
  ANCHOS.forEach((ancho, i) => (hoja.getColumn(i + 1).width = ancho));

  // ── Encabezado del contribuyente ──
  const datoEncabezado = (fila, etiqueta, valor) => {
    hoja.getCell(fila, 1).value = etiqueta;
    hoja.getCell(fila, 1).font = { bold: true, size: 10 };
    hoja.getCell(fila, 3).value = valor;
    hoja.getCell(fila, 3).font = { bold: true, size: 10 };
  };
  hoja.getCell(1, 1).value = "Formato 14.1- Registro de Ventas e Ingresos";
  hoja.getCell(1, 1).font = { bold: true, size: 11 };
  hoja.getCell(2, 21).value = "CTLIBR14";
  hoja.getCell(2, 21).font = { bold: true, size: 10 };
  // Número de página en cada hoja impresa (PAG. n)
  hoja.headerFooter.oddHeader = "&RPAG. &P";
  datoEncabezado(2, "Periodo:", libro.nombrePeriodo);
  datoEncabezado(3, "RUC:", empresa.ruc || "");
  datoEncabezado(4, "Razón Social:", empresa.razonSocial || "");
  datoEncabezado(5, "Expresado en:", "SOLES");

  // ── Cabecera de columnas en tres niveles (filas 7 a 9) ──
  const celda = (rango, texto) => {
    const [inicio, fin] = rango.split(":");
    if (fin && fin !== inicio) hoja.mergeCells(rango);
    const c = hoja.getCell(inicio);
    c.value = texto;
    c.font = { bold: true, size: 8 };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  };
  celda("A7:A9", "NÚMERO CORRELATIVO DEL REGISTRO O CÓDIGO ÚNICO DE LA OPERACIÓN");
  celda("B7:B9", "FECHA DE EMISIÓN DEL COMPROBANTE DE PAGO O DOCUMENTO");
  celda("C7:C9", "FECHA DE VMTO Y/O PAGO");
  celda("D7:F7", "COMPROBANTE DE PAGO O DOCUMENTO");
  celda("D8:D9", "TIPO");
  celda("E8:E9", "SERIE O NRO. DE MAQ. REGIST.");
  celda("F8:F9", "NÚMERO");
  celda("G7:I7", "INFORMACIÓN DEL CLIENTE");
  celda("G8:H8", "DOC.IDENTIDAD");
  celda("G9:G9", "TIPO");
  celda("H9:H9", "NÚMERO");
  celda("I8:I9", "APELLIDOS Y NOMBRES O RAZÓN SOCIAL");
  celda("J7:J9", "VALOR FACTURADO DE LA EXPORTACIÓN");
  celda("K7:K9", "BASE IMPONIBLE DE LA OPERACIÓN GRAVADA");
  celda("L7:M7", "IMPORTE TOTAL DE LA OPERACIÓN");
  celda("L8:L9", "EXONERADA");
  celda("M8:M9", "INAFECTA");
  celda("N7:N9", "IGV Y/O IPM");
  celda("O7:O9", "OTROS TRIBUTOS");
  celda("P7:P9", "IMPORTE TOTAL");
  celda("Q7:Q9", "TIPO DE CAMBIO");
  celda("R7:U7", "REFERENCIA DEL COMPROBANTE DE PAGO O DOCUMENTO ORIGINAL QUE SE MODIFICA");
  celda("R8:R9", "FECHA");
  celda("S8:S9", "TIPO");
  celda("T8:T9", "SERIE");
  celda("U8:U9", "NÚMERO");
  celda("V7:V9", "PORC. IGV");
  for (let fila = 7; fila <= 9; fila++) {
    for (let col = 1; col <= 22; col++) hoja.getCell(fila, col).border = BORDE;
  }
  hoja.getRow(8).height = 22;

  // ── Una fila por comprobante ──
  let fila = 10;
  for (const f of libro.filas) {
    const valores = [
      f.cuo, f.fechaEmision, f.fechaVencimiento, f.tipoDoc, f.serie, f.numero, f.tipoDocCliente, f.nroDocCliente, f.razonSocial,
      f.exportacion, f.baseGravada, f.exonerada, f.inafecta, f.igv, f.otrosTributos, f.total,
      f.tipoCambio ?? "", f.referencia.fecha || "", f.referencia.tipo, f.referencia.serie, f.referencia.numero, f.porcentajeIgv,
    ];
    valores.forEach((valor, i) => {
      const c = hoja.getCell(fila, i + 1);
      c.value = valor;
      c.font = { size: 9 };
      if (COLUMNAS_MONTO.includes(i + 1) || i + 1 === 22) c.numFmt = FORMATO_MONTO;
      if (i + 1 === 17 && f.tipoCambio) c.numFmt = "0.0000";
      if (i + 1 >= 10 && i + 1 <= 17) c.alignment = { horizontal: "right" };
    });
    fila += 1;
  }

  // ── Totales ──
  fila += 1;
  const escribirTotal = (etiqueta, valores) => {
    hoja.getCell(fila, 9).value = etiqueta;
    hoja.getCell(fila, 9).font = { bold: true, size: 9 };
    hoja.getCell(fila, 9).alignment = { horizontal: "right" };
    Object.entries(valores).forEach(([col, valor]) => {
      const c = hoja.getCell(fila, Number(col));
      c.value = valor;
      c.numFmt = FORMATO_MONTO;
      c.font = { bold: true, size: 9 };
    });
    fila += 1;
  };
  const t = libro.totales;
  escribirTotal("TOTAL GENERAL :", { 10: t.exportacion, 11: t.baseGravada, 12: t.exonerada, 13: t.inafecta, 14: t.igv, 15: t.otrosTributos, 16: t.total });
  fila += 1;
  for (const g of libro.porTasa) escribirTotal(`TOTAL I.G.V. ${g.tasa}`, { 11: g.baseGravada, 14: g.igv, 16: g.total });

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

