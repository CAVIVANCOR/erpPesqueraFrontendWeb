// Formatos compartidos por los reportes de la liquidación de pesca consumo (PDF, Excel y pantalla)

const MESES_CORTOS = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "set.", "oct.", "nov.", "dic."];
const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SETIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];

/** Importe con separador de miles y 2 decimales; un negativo conserva su signo (la liquidación puede salir negativa). */
export const dinero = (valor, decimales = 2) => {
  const numero = Number(valor || 0);
  return numero.toLocaleString("en-US", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
};

export const numeroSimple = (valor, decimales = 2) => dinero(valor, decimales);

/** 10-ago. */
export const fechaCorta = (fecha) => {
  if (!fecha) return "";
  const d = new Date(fecha);
  return `${String(d.getDate()).padStart(2, "0")}-${MESES_CORTOS[d.getMonth()]}`;
};

/** 10/08/2026 */
export const fechaCompleta = (fecha) => {
  if (!fecha) return "";
  const d = new Date(fecha);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

export const nombreMes = (fecha) => (fecha ? MESES[new Date(fecha).getMonth()] : "");

/** Ejercicio al que pertenece la liquidación: el de su fecha o, si no tiene, el de la novedad. */
export const anioLiquidacion = (calculo) => {
  const fecha = calculo?.liquidacion?.fechaLiquidacion || calculo?.novedad?.fechaFin || new Date();
  return new Date(fecha).getFullYear();
};

/** Mes de la liquidación: el de sus descargas (la primera) o el de la fecha de liquidación. */
export const mesLiquidacion = (calculo) => {
  const primera = calculo?.ingresos?.lineas?.find((l) => l.fecha)?.fecha || calculo?.liquidacion?.fechaLiquidacion || calculo?.novedad?.fechaInicio;
  return nombreMes(primera);
};

/** Nombre de archivo seguro (sin espacios ni caracteres especiales). */
export const nombreArchivo = (...partes) =>
  partes
    .filter(Boolean)
    .join("_")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_");
