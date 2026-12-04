// src/components/planilla/reports/generarCierreMensualExcel.js
import ExcelJS from "exceljs";

/**
 * Excel del CIERRE MENSUAL DE PLANILLAS: exporta lo mismo que muestra el diálogo (planillas del mes, avisos que impiden cerrar,
 * asiento consolidado, asientos independientes de provisión, provisiones acumuladas por trabajador y deudas tributarias).
 * Una hoja por tema para que cada tabla conserve sus propias columnas, anchos y alineación.
 */

// Paleta única del documento: azul oscuro en encabezados y títulos, franja suave en filas alternas, ámbar para avisos
const COLOR = {
  titulo: "FF1F3864",
  encabezado: "FF2F5597",
  franja: "FFEAF0FA",
  total: "FFD9E2F3",
  aviso: "FFFFF2CC",
  textoAviso: "FF7F6000",
  borde: "FFB4C6E7",
  blanco: "FFFFFFFF",
  verde: "FFE2EFDA",
};
const FORMATO_MONEDA = "#,##0.00;[Red]-#,##0.00;-";
const borde = { style: "thin", color: { argb: COLOR.borde } };
const BORDES = { top: borde, left: borde, bottom: borde, right: borde };

const NOMBRE_MES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];

/** Título de la hoja (fila combinada a todo el ancho de la tabla) y subtítulo con el periodo */
const titulo = (hoja, texto, subtitulo, columnas) => {
  hoja.mergeCells(1, 1, 1, columnas);
  const t = hoja.getCell(1, 1);
  t.value = texto;
  t.font = { bold: true, size: 15, color: { argb: COLOR.blanco } };
  t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.titulo } };
  t.alignment = { horizontal: "center", vertical: "middle" };
  hoja.getRow(1).height = 30;
  hoja.mergeCells(2, 1, 2, columnas);
  const s = hoja.getCell(2, 1);
  s.value = subtitulo;
  s.font = { italic: true, size: 10, color: { argb: COLOR.titulo } };
  s.alignment = { horizontal: "center" };
};

/**
 * Tabla con encabezado coloreado, filas alternas, bordes y alineación por columna.
 * columnas: [{ titulo, campo|valor(fila), ancho, tipo: "texto"|"moneda"|"centro" }]; totales: { campo: valor } opcional (fila final).
 * Devuelve la fila siguiente libre.
 */
const tabla = (hoja, filaInicial, columnas, filas, totales = null, etiquetaTotal = "TOTAL") => {
  columnas.forEach((c, i) => {
    hoja.getColumn(i + 1).width = Math.max(hoja.getColumn(i + 1).width || 0, c.ancho);
  });
  const encabezado = hoja.getRow(filaInicial);
  columnas.forEach((c, i) => {
    const celda = encabezado.getCell(i + 1);
    celda.value = c.titulo;
    celda.font = { bold: true, color: { argb: COLOR.blanco } };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.encabezado } };
    celda.alignment = { horizontal: c.tipo === "moneda" ? "right" : "center", vertical: "middle", wrapText: true };
    celda.border = BORDES;
  });
  encabezado.height = 22;

  filas.forEach((fila, indice) => {
    const r = hoja.getRow(filaInicial + 1 + indice);
    columnas.forEach((c, i) => {
      const celda = r.getCell(i + 1);
      const valor = c.valor ? c.valor(fila) : fila[c.campo];
      celda.value = c.tipo === "moneda" ? Number(valor || 0) : (valor ?? "");
      if (c.tipo === "moneda") celda.numFmt = FORMATO_MONEDA;
      celda.alignment = { horizontal: c.tipo === "moneda" ? "right" : c.tipo === "centro" ? "center" : "left", vertical: "middle", wrapText: true };
      celda.border = BORDES;
      if (indice % 2 === 1) celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.franja } };
    });
  });

  let siguiente = filaInicial + 1 + filas.length;
  if (totales) {
    const r = hoja.getRow(siguiente);
    columnas.forEach((c, i) => {
      const celda = r.getCell(i + 1);
      celda.value = i === 0 ? etiquetaTotal : c.campo in totales ? Number(totales[c.campo]) : "";
      if (c.tipo === "moneda") celda.numFmt = FORMATO_MONEDA;
      celda.font = { bold: true, color: { argb: COLOR.titulo } };
      celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.total } };
      celda.alignment = { horizontal: c.tipo === "moneda" ? "right" : "left", vertical: "middle" };
      celda.border = BORDES;
    });
    siguiente += 1;
  }
  return siguiente + 1;
};

/** Subtítulo de sección dentro de una hoja (varias tablas en la misma hoja) */
const seccion = (hoja, fila, texto, columnas) => {
  hoja.mergeCells(fila, 1, fila, columnas);
  const celda = hoja.getCell(fila, 1);
  celda.value = texto;
  celda.font = { bold: true, size: 12, color: { argb: COLOR.titulo } };
  celda.border = { bottom: { style: "medium", color: { argb: COLOR.encabezado } } };
  hoja.getRow(fila).height = 20;
  return fila + 1;
};

const COLUMNAS_ASIENTO = [
  { titulo: "Cuenta", campo: "codigoCuenta", ancho: 14, tipo: "centro" },
  { titulo: "Descripción", campo: "nombreCuenta", ancho: 46 },
  { titulo: "Debe", campo: "debe", ancho: 16, tipo: "moneda" },
  { titulo: "Haber", campo: "haber", ancho: 16, tipo: "moneda" },
];

const sumar = (lineas, campo) => (lineas || []).reduce((s, l) => s + Number(l[campo] || 0), 0);

/**
 * @param {object} vista Vista previa o cierre devuelto por el servicio (lo que muestra el diálogo)
 * @param {Array} provisiones Provisiones acumuladas por trabajador
 * @returns {Promise<Blob>} Excel generado
 */
export async function generarCierreMensualExcel(vista, provisiones = []) {
  const periodo = `${NOMBRE_MES[(vista.mes || 1) - 1]} ${vista.anio}`;
  const subtitulo = `Periodo: ${periodo}  |  Generado el ${new Date().toLocaleString("es-PE")}`;
  const libro = new ExcelJS.Workbook();
  libro.creator = "ERP Megui";
  libro.created = new Date();

  // ── Hoja 1: resumen (planillas del mes, estado del cierre y avisos que impiden contabilizar) ──
  const resumen = libro.addWorksheet("Resumen", { views: [{ showGridLines: false }] });
  titulo(resumen, "CIERRE MENSUAL DE PLANILLAS", subtitulo, 3);
  let fila = 4;
  fila = seccion(resumen, fila, "Planillas del mes", 3);
  fila = tabla(
    resumen,
    fila,
    [
      { titulo: "N.º", campo: "__n", ancho: 14, tipo: "centro" },
      { titulo: "Planilla", campo: "descripcion", ancho: 60 },
      { titulo: "Estado", valor: (p) => (p.estadoId === 149 ? "Aprobada por gerencia" : "Pendiente de aprobación"), ancho: 28, tipo: "centro" },
    ],
    (vista.planillas || []).map((p, i) => ({ ...p, __n: i + 1 })),
  );

  fila = seccion(resumen, fila, "Estado del cierre", 3);
  const estado = vista.cierre ? "Mes contabilizado" : vista.puedeContabilizar ? "Listo para contabilizar" : "Con avisos: no se puede contabilizar";
  fila = tabla(
    resumen,
    fila,
    [
      { titulo: "Concepto", campo: "concepto", ancho: 14, tipo: "texto" },
      { titulo: "Detalle", campo: "detalle", ancho: 60 },
      { titulo: "", campo: "vacio", ancho: 28 },
    ],
    [
      { concepto: "Estado", detalle: estado },
      { concepto: "Total debe", detalle: sumar(vista.lineas, "debe").toLocaleString("es-PE", { minimumFractionDigits: 2 }) },
      { concepto: "Total haber", detalle: sumar(vista.lineas, "haber").toLocaleString("es-PE", { minimumFractionDigits: 2 }) },
    ],
  );

  if ((vista.bloqueos || []).length) {
    fila = seccion(resumen, fila, "Avisos que impiden contabilizar", 3);
    vista.bloqueos.forEach((aviso) => {
      resumen.mergeCells(fila, 1, fila, 3);
      const celda = resumen.getCell(fila, 1);
      celda.value = aviso;
      celda.font = { color: { argb: COLOR.textoAviso } };
      celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.aviso } };
      celda.alignment = { wrapText: true, vertical: "middle" };
      celda.border = BORDES;
      resumen.getRow(fila).height = 32;
      fila += 1;
    });
  }

  // ── Hoja 2: asiento consolidado del mes ──
  const asiento = libro.addWorksheet("Asiento consolidado", { views: [{ showGridLines: false, state: "frozen", ySplit: 4 }] });
  titulo(asiento, "ASIENTO CONSOLIDADO DEL MES", subtitulo, 4);
  tabla(asiento, 4, COLUMNAS_ASIENTO, vista.lineas || [], { debe: sumar(vista.lineas, "debe"), haber: sumar(vista.lineas, "haber") });

  // ── Hoja 3: asientos independientes de provisión (uno por beneficio) ──
  const asientosProvision = vista.provisiones?.asientos || [];
  if (asientosProvision.length) {
    const hojaProv = libro.addWorksheet("Asientos de provisión", { views: [{ showGridLines: false }] });
    titulo(hojaProv, "ASIENTOS INDEPENDIENTES DE PROVISIÓN", subtitulo, 4);
    let f = 4;
    asientosProvision.forEach((a) => {
      f = seccion(hojaProv, f, a.glosa, 4);
      f = tabla(hojaProv, f, COLUMNAS_ASIENTO, a.lineas || [], { debe: sumar(a.lineas, "debe"), haber: sumar(a.lineas, "haber") });
    });
  }

  // ── Hoja 4: provisiones acumuladas por trabajador ──
  const hojaTrab = libro.addWorksheet("Provisiones por trabajador", { views: [{ showGridLines: false, state: "frozen", ySplit: 4 }] });
  titulo(hojaTrab, "PROVISIONES ACUMULADAS POR TRABAJADOR (RESPALDAN LAS LIQUIDACIONES)", subtitulo, 5);
  tabla(
    hojaTrab,
    4,
    [
      { titulo: "Trabajador", campo: "trabajador", ancho: 48 },
      { titulo: "Gratificación", campo: "GRATIFICACION", ancho: 16, tipo: "moneda" },
      { titulo: "Bonificación", campo: "BONIFICACION", ancho: 16, tipo: "moneda" },
      { titulo: "CTS", campo: "CTS", ancho: 16, tipo: "moneda" },
      { titulo: "Vacaciones", campo: "VACACIONES", ancho: 16, tipo: "moneda" },
    ],
    provisiones,
    {
      GRATIFICACION: sumar(provisiones, "GRATIFICACION"),
      BONIFICACION: sumar(provisiones, "BONIFICACION"),
      CTS: sumar(provisiones, "CTS"),
      VACACIONES: sumar(provisiones, "VACACIONES"),
    },
  );

  // ── Hoja 5: deudas tributarias que se generan ──
  const hojaDeudas = libro.addWorksheet("Deudas tributarias", { views: [{ showGridLines: false, state: "frozen", ySplit: 4 }] });
  titulo(hojaDeudas, "DEUDAS TRIBUTARIAS QUE SE GENERAN (SE PAGAN EN TESORERÍA)", subtitulo, 4);
  tabla(
    hojaDeudas,
    4,
    [
      { titulo: "Tipo de deuda", campo: "tipo", ancho: 44 },
      { titulo: "Cuenta", campo: "codigoCuenta", ancho: 14, tipo: "centro" },
      { titulo: "Monto", campo: "monto", ancho: 16, tipo: "moneda" },
      {
        titulo: "Vencimiento",
        valor: (d) => (d.fechaVencimiento ? new Date(d.fechaVencimiento).toLocaleDateString("es-PE") : "Falta vencimiento"),
        ancho: 20,
        tipo: "centro",
      },
    ],
    vista.deudas || [],
    { monto: sumar(vista.deudas, "monto") },
  );

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
