// estadoGyPFuncion.js
// ESTADO DE GANANCIAS Y PERDIDAS POR FUNCION: estructura y montos compartidos por el PDF y el Excel para que salgan idénticos.
// Se arma con los saldos finales (incluye saldos iniciales) del balance de comprobación, por cuenta PCGE de resultados:
//   Ventas netas                      70 Ventas + 74 Descuentos, rebajas y bonificaciones concedidos (acreedoras)
//   Otros ingresos operacionales      71, 72, 73 y 75 (acreedoras)
//   Costo de ventas                   69 (deudora)
//   Gastos de administración          94 (deudora)      Gastos de venta           95 (deudora)
//   Ingresos / Gastos financieros     77 (acreedora)    67 (deudora)
//   Otros ingresos                    76 (acreedora)
//   Impuesto a la renta               88 (deudora)
// Los gastos de naturaleza (60 a 68) llegan al estado por función ya transferidos a 69, 94 y 95 mediante la cuenta 79, por eso no se suman aquí.

const redondear = (valor) => Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100;

// Evita el "-0.00" cuando un costo o gasto no tiene saldo
const negativo = (valor) => (valor === 0 ? 0 : -valor);

const NOMBRES_MES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SETIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];

/** Saldo neto de las cuentas que empiezan con alguno de los prefijos: positivo en su naturaleza (acreedora = haber - debe, deudora = debe - haber). */
const saldoDe = (cuentas, prefijos, naturaleza) =>
  redondear(
    cuentas
      .filter((c) => prefijos.some((p) => String(c.codigoCuenta || "").startsWith(p)))
      .reduce((s, c) => {
        const debe = Number(c.saldoFinalDebe || 0);
        const haber = Number(c.saldoFinalHaber || 0);
        return s + (naturaleza === "ACREEDORA" ? haber - debe : debe - haber);
      }, 0),
  );

/** "AL 31 DE AGOSTO DE 2026": con rango de fechas usa su fecha final y, si no, el último día del mes del periodo. */
export const fechaCorteEstado = (periodo = {}, rangoFechas = null) => {
  const hasta = rangoFechas?.[1] ? new Date(rangoFechas[1]) : null;
  if (hasta && !Number.isNaN(hasta.getTime())) return `AL ${hasta.getDate()} DE ${NOMBRES_MES[hasta.getMonth()]} DE ${hasta.getFullYear()}`;
  const mes = Number(periodo.mes);
  const anio = Number(periodo.anio || periodo["año"]);
  if (!mes || !anio) return String(periodo.nombrePeriodo || "").toUpperCase();
  return `AL ${new Date(anio, mes, 0).getDate()} DE ${NOMBRES_MES[mes - 1]} DE ${anio}`;
};

/**
 * Líneas del estado. Cada una: { tipo: "linea" | "total" | "titulo" | "vacio", etiqueta, monto, anexo, resaltar }.
 * Los costos y gastos van en negativo, como en el estado que presenta la empresa.
 */
export function armarEstadoGyPFuncion(cuentas = []) {
  const ventas = saldoDe(cuentas, ["70", "74"], "ACREEDORA");
  const otrosOperacionales = saldoDe(cuentas, ["71", "72", "73", "75"], "ACREEDORA");
  const ingresosBrutos = redondear(ventas + otrosOperacionales);
  const costoVentas = negativo(saldoDe(cuentas, ["69"], "DEUDORA"));
  const utilidadBruta = redondear(ingresosBrutos + costoVentas);
  const gastosAdmin = negativo(saldoDe(cuentas, ["94"], "DEUDORA"));
  const gastosVenta = negativo(saldoDe(cuentas, ["95"], "DEUDORA"));
  const utilidadOperativa = redondear(utilidadBruta + gastosAdmin + gastosVenta);
  const ingresosFinancieros = saldoDe(cuentas, ["77"], "ACREEDORA");
  const gastosFinancieros = negativo(saldoDe(cuentas, ["67"], "DEUDORA"));
  const utilidadAntesImpuestos = redondear(utilidadOperativa + ingresosFinancieros + gastosFinancieros);
  const otrosIngresos = saldoDe(cuentas, ["76"], "ACREEDORA");
  const utilidadEjercicio = redondear(utilidadAntesImpuestos + otrosIngresos);
  const impuestoRenta = negativo(saldoDe(cuentas, ["88"], "DEUDORA"));
  const utilidadNeta = redondear(utilidadEjercicio + impuestoRenta);

  // Las líneas "otros" salen en blanco cuando no tienen importe, como en el estado de la empresa
  const opcional = (monto) => (monto === 0 ? null : monto);
  return [
    { tipo: "linea", etiqueta: "Ventas Netas (ingresos operacionales)", monto: ventas },
    { tipo: "linea", etiqueta: "Otros Ingresos Operacionales", monto: opcional(otrosOperacionales) },
    { tipo: "total", etiqueta: "Total de Ingresos Brutos", monto: ingresosBrutos },
    { tipo: "vacio" },
    { tipo: "linea", etiqueta: "Costo de ventas", monto: costoVentas },
    { tipo: "total", etiqueta: "Utilidad Bruta", monto: utilidadBruta },
    { tipo: "vacio" },
    { tipo: "titulo", etiqueta: "Gastos Operacionales" },
    { tipo: "linea", etiqueta: "Gastos de Administración", monto: gastosAdmin },
    { tipo: "linea", etiqueta: "Gastos de Venta", monto: gastosVenta },
    { tipo: "total", etiqueta: "Utilidad Operativa", monto: utilidadOperativa },
    { tipo: "vacio" },
    { tipo: "titulo", etiqueta: "Otros Ingresos (gastos)" },
    { tipo: "linea", etiqueta: "Ingresos Financieros", monto: ingresosFinancieros },
    { tipo: "linea", etiqueta: "Gastos Financieros", monto: gastosFinancieros },
    { tipo: "vacio" },
    { tipo: "total", etiqueta: "Utilidad antes de PT e IR", monto: utilidadAntesImpuestos },
    { tipo: "vacio" },
    { tipo: "linea", etiqueta: "Otros Ingresos", monto: opcional(otrosIngresos) },
    { tipo: "total", etiqueta: "Utilidad del Ejercicio", monto: utilidadEjercicio, anexo: "Anexo N° 17", resaltar: true },
    { tipo: "vacio" },
    { tipo: "linea", etiqueta: "IMP. RENTA", monto: impuestoRenta },
    { tipo: "vacio" },
    { tipo: "total", etiqueta: "Utilidad Neta del Ejercicio", monto: utilidadNeta, resaltar: true },
  ];
}

/** 17,739,941.00 / -14,191,952.80 */
export const montoEstado = (valor) =>
  Number(valor || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "(Expresado en Soles)" a partir del nombre de la moneda. */
export const expresadoEn = (moneda) => {
  const nombre = String(moneda?.nombreLargo || "SOLES").toLowerCase();
  return `(Expresado en ${nombre.charAt(0).toUpperCase()}${nombre.slice(1)})`;
};
