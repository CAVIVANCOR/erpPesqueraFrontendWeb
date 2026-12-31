// generarParteExcel.js
// PARTE DE PRODUCCIÓN en Excel, con el formato de la planta. El contenido sale de parteProduccionReporte.js (el mismo del PDF).
import ExcelJS from "exceljs";
import { armarParteReporte } from "./parteProduccionReporte";

const BORDE = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
const GRIS = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E5E5" } };
const AMARILLO = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF8C" } };

export const generarParteExcel = async (parte) => {
  const r = armarParteReporte(parte);
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet("Parte de Producción", {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  [34, 30, 16, 16, 16, 12, 12, 16, 14, 14, 16].forEach((w, i) => (hoja.getColumn(i + 1).width = w));

  let fila = 1;
  const titulo = hoja.getCell(fila, 1);
  titulo.value = r.titulo;
  titulo.font = { bold: true, size: 14 };
  fila += 2;
  r.cabecera.forEach(([k, v]) => {
    hoja.getCell(fila, 1).value = k;
    hoja.getCell(fila, 1).font = { bold: true };
    hoja.getCell(fila, 2).value = v;
    fila += 1;
  });
  fila += 1;

  // Tabla con encabezado gris, bordes y columnas numéricas alineadas a la derecha
  const tabla = (encabezados, filas, { totales = null, resaltarUltima = false, numericas = [] } = {}) => {
    const escribir = (valores, { negrita = false, fondo = null } = {}) => {
      valores.forEach((v, i) => {
        const c = hoja.getCell(fila, i + 1);
        c.value = v;
        c.border = BORDE;
        c.font = { bold: negrita, size: 9 };
        if (fondo) c.fill = fondo;
        if (numericas.includes(i)) c.alignment = { horizontal: "right" };
      });
      fila += 1;
    };
    escribir(encabezados, { negrita: true, fondo: GRIS });
    filas.forEach((f, i) => escribir(f, resaltarUltima && i === filas.length - 1 ? { negrita: true, fondo: AMARILLO } : {}));
    if (totales) escribir(totales, { negrita: true });
    fila += 1;
  };

  if (r.materiaPrima.length) {
    tabla(
      ["MATERIA PRIMA", "PROVEEDOR", "FECHA INGRESO A PLANTA", "GUIA INGRESO PLANTA", "N° GUIA FAC", "No. CUB", "KG x CUB.", "PESO TOTAL (KG)", "PESO TOTAL (TN)", "PRECIO", "TOTAL"],
      r.materiaPrima.map((p) => [p.producto, p.proveedor, p.fechaIngreso, p.guiaIngreso, p.guiaFactura, p.cubetas, p.kgPorCubeta, p.pesoKg, p.pesoTn, p.precio, p.total]),
      { numericas: [5, 6, 7, 8, 9, 10] },
    );
  }
  tabla(["PRODUCTO TERMINADO", "ALMACEN", "CANTIDAD", "UNIDAD DE MEDIDA", "% COSTO", "COSTO S/", "COSTO UNIT.", "RENDIMIENTO"], r.productos.map((x) => [x.nombre, x.almacen, x.cantidad, x.unidad, x.porcentaje, x.costo, x.costoUnitario, x.rendimiento]), { numericas: [2, 4, 5, 6, 7] });
  r.secciones.forEach((s) => {
    // Detalle de insumos sin stock: producto, unidad, cantidad usada, costo unitario y costo total (debe cuadrar con las facturas descontadas)
    if (s.consumos.length) {
      tabla([`${s.titulo} - CONSUMO`, "U.M.", "CONS. TOTAL", "P.P. UNIDAD", "COSTO TOTAL"], s.consumos.map((c) => [c.producto, c.unidad, c.cantidad, c.precio, c.subtotal]), { totales: ["", "", "", "TOTAL CONSUMO", s.consumoTotal], numericas: [2, 3, 4] });
    }
    if (!s.lineas.length) return;
    // Insumos con stock con control de envases: se agregan las columnas de merma por máquina, por cierre, abolladas de fábrica, producción buena y total utilizado
    const extra = s.control ? 5 : 0;
    tabla(
      [s.titulo, "PROVEEDOR", ...(s.control ? ["POR MAQUINA", "POR CIERRE", "ABOLLADAS DE FABRICA", "PRODUCCION (BUENAS)", "TOTAL UTILIZADO"] : []), s.cantidad, s.precio, "SUB TOTAL", "IGV", "TOTAL"],
      s.lineas.map((l) => [l.producto, l.proveedor, ...(s.control ? [l.mermaMaquina, l.mermaCierre, l.abolladas, l.buenas, l.totalUtilizado] : []), l.cantidad, l.precio, l.subtotal, l.igv, l.total]),
      { totales: ["", "", ...(s.control ? ["", "", "", "", ""] : []), "", s.consumos.length ? `TOTAL FACTURAS (dif. ${s.diferenciaConsumo})` : "TOTAL SECCION", s.subtotal, s.igv, s.total], numericas: Array.from({ length: 5 + extra }, (_, i) => i + 2) },
    );
  });
  tabla(["RESUMEN DE COSTOS Y RENDIMIENTO", "S/"], r.resumen, { resaltarUltima: true, numericas: [1] });
  hoja.getCell(fila, 1).value = "OBSERVACION:";
  hoja.getCell(fila, 1).font = { bold: true };
  hoja.getCell(fila, 2).value = r.observaciones;
  fila += 2;
  hoja.getCell(fila, 1).value = "RESPONSABLE DE PRODUCCION:";
  hoja.getCell(fila, 1).font = { bold: true };
  hoja.getCell(fila, 2).value = r.responsable;

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
};
