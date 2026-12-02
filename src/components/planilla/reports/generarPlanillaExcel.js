// src/components/planilla/reports/generarPlanillaExcel.js
import ExcelJS from "exceljs";

/**
 * Excel de la planilla: una fila por trabajador con el detalle de lo que gana, lo que se le descuenta y lo que se le paga.
 * La planilla y los honorarios ("por fuera") de una misma persona son dos boletas (dos contratos) y salen en la misma fila.
 * Los totales y las columnas derivadas llevan fórmulas de Excel para que la jefa pueda corregir un monto y todo se recalcule.
 */

const PERIODICIDAD = { 7: "SEMANAL", 15: "QUINCENAL", 30: "MENSUAL" };
const FORMATO_MONTO = '#,##0.00;[Red]-#,##0.00;"-"';

// Conceptos que tienen su propia columna; el resto de descuentos va en "Otros descuentos"
const PENSION = ["ONP", "AFP_APORTE", "AFP_SEGURO", "AFP_COMISION"];
const INGRESOS_APARTE = ["ASIGNACION_FAMILIAR", "MOVILIDAD", "HONORARIOS"];

const COLORES = {
  titulo: "1F3A5F", cabecera: "2F5D8A", cabeceraNeto: "E8935A", cabeceraTotal: "5FAE6B", cabeceraPension: "7B6BB0",
  empleado: "FDE9DC", obrero: "E3F0DA", pescador: "DCEAF7", totales: "FFE699", blanco: "FFFFFF",
};

const COLUMNAS = [
  { clave: "numero", titulo: "Nº", ancho: 5 },
  { clave: "nombre", titulo: "NOMBRES Y APELLIDOS", ancho: 36 },
  { clave: "cargo", titulo: "CARGO", ancho: 26 },
  { clave: "mes", titulo: "MES CORRESPONDIENTE", ancho: 14 },
  { clave: "remuneracionPlanilla", titulo: "REMUN. PLANILLA", ancho: 13, monto: true },
  { clave: "asignacion", titulo: "ASIG. FAMIL.", ancho: 11, monto: true },
  { clave: "porFuera", titulo: "POR FUERA (HONORARIOS)", ancho: 14, monto: true },
  { clave: "remuneracionReal", titulo: "REMUN. REAL", ancho: 13, monto: true, formula: true },
  { clave: "dias", titulo: "DÍAS TRABAJADOS", ancho: 10 },
  { clave: "remuneracionBruta", titulo: "REMUN. BRUTA", ancho: 13, monto: true, formula: true },
  { clave: "regimen", titulo: "RÉGIMEN PENS.", ancho: 16, pension: true },
  { clave: "porcentaje", titulo: "%", ancho: 8, pension: true, formula: true },
  { clave: "pension", titulo: "DCTO ONP Y/O AFP", ancho: 13, monto: true, pension: true },
  { clave: "renta5ta", titulo: "RENTA 5TA.", ancho: 11, monto: true },
  { clave: "renta4ta", titulo: "RENTA 4TA.", ancho: 11, monto: true },
  { clave: "otrosDescuentos", titulo: "OTROS DCTOS / PRÉSTAMO", ancho: 14, monto: true },
  { clave: "movilidad", titulo: "MOVILIDAD", ancho: 12, monto: true },
  { clave: "adelanto", titulo: "ADELANTO", ancho: 11, monto: true },
  { clave: "netoPlanilla", titulo: "NETO PLANILLA", ancho: 14, monto: true, neto: true },
  { clave: "netoPorFuera", titulo: "POR FUERA", ancho: 12, monto: true, neto: true },
  { clave: "totalPagar", titulo: "TOTAL A PAGAR", ancho: 14, monto: true, total: true, formula: true },
  { clave: "essalud", titulo: "ESSALUD", ancho: 12, monto: true },
];

const numero = (valor) => Number(valor || 0);
const letra = (clave) => {
  const indice = COLUMNAS.findIndex((c) => c.clave === clave) + 1;
  return indice > 26 ? `A${String.fromCharCode(64 + indice - 26)}` : String.fromCharCode(64 + indice);
};
const fechaTexto = (valor) => {
  const f = new Date(valor);
  return `${String(f.getUTCDate()).padStart(2, "0")}/${String(f.getUTCMonth() + 1).padStart(2, "0")}/${f.getUTCFullYear()}`;
};
const borde = { style: "thin", color: { argb: "FFBFBFBF" } };
const bordes = { top: borde, left: borde, bottom: borde, right: borde };
const relleno = (rgb) => ({ type: "pattern", pattern: "solid", fgColor: { argb: `FF${rgb}` } });

/** Suma de los conceptos de las boletas que cumplan el filtro */
const sumar = (boletas, filtro) =>
  boletas.reduce((total, b) => total + b.conceptos.filter(filtro).reduce((s, c) => s + numero(c.monto), 0), 0);
const codigoDe = (concepto) => String(concepto.conceptoPlanilla?.codigo || "").toUpperCase();

/** Agrupa las boletas por persona y calcula cada columna de su fila */
const armarFilas = (planilla) => {
  const porPersona = new Map();
  for (const boleta of planilla.trabajadores || []) {
    if (!porPersona.has(boleta.personalId)) porPersona.set(boleta.personalId, []);
    porPersona.get(boleta.personalId).push(boleta);
  }
  const mes = fechaTexto(planilla.fechaFin);

  return [...porPersona.values()].map((boletas) => {
    const personal = boletas[0].personal;
    const deplanilla = boletas.filter((b) => !b.contratoPersonal?.esLocacionServicios);
    const delocacion = boletas.filter((b) => b.contratoPersonal?.esLocacionServicios);
    const ingresos = (c) => c.naturaleza === "INGRESO";
    const principal = deplanilla[0] || boletas[0];
    const categoria = principal.esPescador ? "pescador" : principal.esObrero ? "obrero" : "empleado";
    const pension = sumar(deplanilla, (c) => c.naturaleza === "DESCUENTO" && PENSION.includes(codigoDe(c)));
    const renta5ta = sumar(deplanilla, (c) => codigoDe(c) === "RENTA_5TA");
    const adelanto = sumar(deplanilla, (c) => codigoDe(c) === "ADELANTO");

    return {
      categoria,
      nombre: `${personal.apellidos} ${personal.nombres}`.trim(),
      cargo: personal.cargo?.descripcion || "",
      mes,
      remuneracionPlanilla: sumar(deplanilla, (c) => ingresos(c) && !INGRESOS_APARTE.includes(codigoDe(c))),
      asignacion: sumar(deplanilla, (c) => codigoDe(c) === "ASIGNACION_FAMILIAR"),
      porFuera: sumar(delocacion, (c) => ingresos(c)),
      dias: deplanilla.length ? Math.max(...deplanilla.map((b) => numero(b.diasTrabajados))) : 0,
      regimen: personal.entidadPension?.descripcion || "",
      pension,
      renta5ta,
      renta4ta: 0,
      otrosDescuentos: sumar(deplanilla, (c) => c.naturaleza === "DESCUENTO" && !PENSION.includes(codigoDe(c)) && !["RENTA_5TA", "ADELANTO"].includes(codigoDe(c))),
      movilidad: sumar(deplanilla, (c) => codigoDe(c) === "MOVILIDAD"),
      adelanto,
      netoPlanilla: deplanilla.reduce((s, b) => s + numero(b.totalNeto), 0),
      netoPorFuera: delocacion.reduce((s, b) => s + numero(b.totalNeto), 0),
      essalud: sumar(deplanilla, (c) => c.naturaleza === "APORTE" && codigoDe(c) === "ESSALUD"),
    };
  });
};

/**
 * @param {Object} planilla - Detalle de la planilla (GET /planillas/:id) con sus boletas y conceptos
 * @returns {Promise<Blob>} Excel generado
 */
export async function generarPlanillaExcel(planilla) {
  const libro = new ExcelJS.Workbook();
  libro.creator = "ERP";
  const hoja = libro.addWorksheet("Planilla", { views: [{ state: "frozen", xSplit: 2, ySplit: 5 }] });
  const filas = armarFilas(planilla);
  const ultima = letra(COLUMNAS[COLUMNAS.length - 1].clave);

  COLUMNAS.forEach((c, i) => { hoja.getColumn(i + 1).width = c.ancho; });
  const tipo = PERIODICIDAD[planilla.periodicidadDias] || "POR TEMPORADA";

  // Título
  hoja.mergeCells(`A1:${ultima}1`);
  hoja.getCell("A1").value = `PLANILLA ${tipo} - ${planilla.empresa?.razonSocial || ""}`;
  hoja.getCell("A1").font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
  hoja.getCell("A1").fill = relleno(COLORES.titulo);
  hoja.getCell("A1").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  hoja.getRow(1).height = 28;
  hoja.mergeCells(`A2:${ultima}2`);
  hoja.getCell("A2").value = `DEL ${fechaTexto(planilla.fechaInicio)} AL ${fechaTexto(planilla.fechaFin)}  |  ${planilla.descripcion || ""}  |  Estado: ${planilla.estado?.descripcion || ""}`;
  hoja.getCell("A2").font = { bold: true, size: 11, color: { argb: "FF1F3A5F" } };
  hoja.getCell("A2").fill = relleno("DCE6F1");
  hoja.getCell("A2").alignment = { indent: 1 };
  hoja.getRow(3).height = 6;

  // Cabecera
  const filaCabecera = 5;
  const cabecera = hoja.getRow(filaCabecera);
  COLUMNAS.forEach((c, i) => {
    const celda = cabecera.getCell(i + 1);
    celda.value = c.titulo;
    celda.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    celda.fill = relleno(c.neto ? COLORES.cabeceraNeto : c.total ? COLORES.cabeceraTotal : c.pension ? COLORES.cabeceraPension : COLORES.cabecera);
    celda.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    celda.border = bordes;
  });
  cabecera.height = 34;

  // Filas de trabajadores, con el color de su categoría
  const primera = filaCabecera + 1;
  filas.forEach((fila, indice) => {
    const r = primera + indice;
    const row = hoja.getRow(r);
    const valores = { ...fila, numero: indice + 1 };
    COLUMNAS.forEach((c, i) => {
      const celda = row.getCell(i + 1);
      if (c.clave === "remuneracionReal") celda.value = { formula: `${letra("remuneracionPlanilla")}${r}+${letra("asignacion")}${r}+${letra("porFuera")}${r}` };
      else if (c.clave === "remuneracionBruta") celda.value = { formula: `${letra("remuneracionPlanilla")}${r}+${letra("asignacion")}${r}` };
      else if (c.clave === "porcentaje") celda.value = { formula: `IF(${letra("remuneracionBruta")}${r}=0,0,${letra("pension")}${r}/${letra("remuneracionBruta")}${r})` };
      else if (c.clave === "totalPagar") celda.value = { formula: `${letra("netoPlanilla")}${r}+${letra("netoPorFuera")}${r}` };
      else celda.value = valores[c.clave];
      celda.fill = relleno(c.neto ? "FBE3D1" : c.total ? "D9EDD7" : COLORES[fila.categoria]);
      celda.border = bordes;
      celda.font = { size: 10, bold: Boolean(c.total || c.neto) };
      if (c.monto) { celda.numFmt = FORMATO_MONTO; celda.alignment = { horizontal: "right" }; }
      if (c.clave === "porcentaje") { celda.numFmt = "0.00%"; celda.alignment = { horizontal: "center" }; }
      if (["numero", "dias", "mes"].includes(c.clave)) celda.alignment = { horizontal: "center" };
    });
  });

  // Totales
  const ultimaFila = primera + filas.length - 1;
  const filaTotal = ultimaFila + 1;
  const total = hoja.getRow(filaTotal);
  COLUMNAS.forEach((c, i) => {
    const celda = total.getCell(i + 1);
    celda.fill = relleno(COLORES.totales);
    celda.border = bordes;
    celda.font = { bold: true, size: 10 };
    if (i === 1) celda.value = `TOTAL (${filas.length} trabajadores)`;
    if (c.monto && filas.length) {
      celda.value = { formula: `SUM(${letra(c.clave)}${primera}:${letra(c.clave)}${ultimaFila})` };
      celda.numFmt = FORMATO_MONTO;
      celda.alignment = { horizontal: "right" };
    }
  });
  total.height = 22;

  hoja.autoFilter = { from: { row: filaCabecera, column: 1 }, to: { row: ultimaFila, column: COLUMNAS.length } };
  hoja.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
