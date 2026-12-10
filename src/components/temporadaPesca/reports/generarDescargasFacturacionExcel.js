// src/components/temporadaPesca/reports/generarDescargasFacturacionExcel.js
import ExcelJS from "exceljs";

const COLUMNAS = [
  { header: "N°", width: 6 },
  { header: "Fecha", width: 12 },
  { header: "Embarcación", width: 16 },
  { header: "Cliente", width: 30 },
  { header: "Especie", width: 14 },
  { header: "TM descargadas", width: 15 },
  { header: "Prefactura", width: 16 },
  { header: "Orden de servicio", width: 18 },
  { header: "TM facturadas", width: 14 },
  { header: "Precio / TM", width: 13 },
  { header: "Moneda", width: 9 },
  { header: "Importe (sin IGV)", width: 16 },
  { header: "T.C.", width: 8 },
  { header: "Importe S/", width: 15 },
  { header: "Importe US$", width: 15 },
  { header: "Stock cargado", width: 13 },
];
const ULTIMA_COL = String.fromCharCode(64 + COLUMNAS.length);

const SECCIONES = [
  { estado: "PENDIENTE", titulo: "DESCARGAS PENDIENTES DE FACTURAR" },
  { estado: "FACTURADA", titulo: "DESCARGAS FACTURADAS" },
  { estado: "FLUJO ANTERIOR", titulo: "DESCARGAS DEL FLUJO ANTERIOR (CON SALIDA Y PREFACTURA AUTOMÁTICA, SIN ORDEN DE SERVICIO)" },
];

const suma = (filas, campo) => filas.reduce((s, f) => s + Number(f[campo] || 0), 0);

/**
 * Reporte detallado de descargas pendientes y facturadas de una temporada, con subtotales en soles y dólares.
 * Los importes ya vienen convertidos desde el servidor al tipo de cambio de cada prefactura.
 * @param {{ temporada: Object, filas: Array }} data
 * @returns {Promise<Blob>}
 */
export async function generarDescargasFacturacionExcel(data) {
  const { temporada, filas = [] } = data;
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet("Descargas");
  ws.views = [{ showGridLines: false }];
  COLUMNAS.forEach((c, i) => (ws.getColumn(i + 1).width = c.width));

  const titulo = ws.addRow([`DESCARGAS PENDIENTES Y FACTURADAS - TEMPORADA ${temporada?.numeroResolucion || temporada?.id || ""}`]);
  ws.mergeCells(`A${titulo.number}:${ULTIMA_COL}${titulo.number}`);
  titulo.font = { bold: true, size: 13 };
  titulo.alignment = { horizontal: "center" };
  ws.addRow([]);

  const estiloCabecera = (row) => {
    row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 9 };
    row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E79" } };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    row.height = 26;
  };
  const formatoNumeros = (row) => {
    [6, 9].forEach((c) => (row.getCell(c).numFmt = "#,##0.000"));
    [10, 12, 14, 15].forEach((c) => (row.getCell(c).numFmt = "#,##0.00"));
    row.getCell(13).numFmt = "0.000";
  };

  SECCIONES.forEach(({ estado, titulo: tituloSeccion }) => {
    const grupo = filas.filter((f) => f.estado === estado);
    // El flujo anterior solo se muestra si existen descargas en ese estado
    if (estado === "FLUJO ANTERIOR" && !grupo.length) return;

    const t = ws.addRow([tituloSeccion]);
    ws.mergeCells(`A${t.number}:${ULTIMA_COL}${t.number}`);
    t.font = { bold: true, size: 10 };
    t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E1F2" } };
    estiloCabecera(ws.addRow(COLUMNAS.map((c) => c.header)));

    if (!grupo.length) {
      const vacio = ws.addRow(["No hay descargas en este estado."]);
      ws.mergeCells(`A${vacio.number}:${ULTIMA_COL}${vacio.number}`);
      vacio.font = { italic: true, size: 9 };
    }

    grupo.forEach((f, i) => {
      const fecha = f.fecha ? new Date(f.fecha).toLocaleDateString("es-PE") : "";
      const row = ws.addRow([
        i + 1, fecha, f.embarcacion || "", f.cliente || "", f.especie || "", f.toneladasDescargadas,
        f.preFactura || "", f.ordenServicio || "", f.toneladasFacturadas ?? "", f.precioUnitario ?? "", f.moneda || "",
        f.importe ?? "", f.tipoCambio ?? "", f.importeSoles ?? "", f.importeDolares ?? "", f.stockCargado ? "SI" : "NO",
      ]);
      row.font = { size: 9 };
      formatoNumeros(row);
    });

    if (grupo.length) {
      const sub = ws.addRow([
        "", "", "", "", `SUBTOTAL ${estado}`, suma(grupo, "toneladasDescargadas"), "", "", suma(grupo, "toneladasFacturadas"), "", "", "", "",
        suma(grupo, "importeSoles"), suma(grupo, "importeDolares"),
      ]);
      sub.font = { bold: true, size: 9 };
      sub.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } };
      formatoNumeros(sub);
    }
    ws.addRow([]);
  });

  // Total general: toneladas descargadas de todas las descargas con stock y valorización solo de lo facturado
  const facturadas = filas.filter((f) => f.estado === "FACTURADA");
  const total = ws.addRow([
    "", "", "", "", "TOTAL GENERAL", suma(filas, "toneladasDescargadas"), "", "", suma(facturadas, "toneladasFacturadas"), "", "", "", "",
    suma(facturadas, "importeSoles"), suma(facturadas, "importeDolares"),
  ]);
  total.font = { bold: true, size: 10 };
  total.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } };
  formatoNumeros(total);

  const nota = ws.addRow(["Importes sin IGV. Soles y dólares calculados con el tipo de cambio de cada prefactura."]);
  ws.mergeCells(`A${nota.number}:${ULTIMA_COL}${nota.number}`);
  nota.font = { italic: true, size: 8 };

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
