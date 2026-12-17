// registroVentasOficial.js
// Datos del REGISTRO DE VENTAS E INGRESOS - FORMATO 14.1 (el libro oficial que se entrega a SUNAT), compartidos por el PDF y el Excel para que
// ambos salgan idénticos. Cada comprobante es una fila; los montos van en SOLES (campos *PEN que calcula el servidor con el tipo de cambio efectivo);
// las notas de crédito van en negativo y llevan la referencia del comprobante que modifican.
//
// Clasificación de cada operación (misma regla que el archivo electrónico PLE):
//   EXPORTACIÓN  tipo de operación SUNAT 02xx  ► "Valor facturado de la exportación" (sin IGV)
//   GRAVADA      afectación IGV 10-17           ► base imponible + IGV
//   EXONERADA    afectación IGV 20-21           ► importe en la columna Exonerada
//   INAFECTA     afectación IGV 30-36           ► importe en la columna Inafecta
// Número correlativo (CUO): "05" ventas nacionales o "06" exportaciones, el mes y un correlativo de 4 dígitos por tipo (05-070001, 06-070001...).

const a2 = (valor) => Number(valor || 0);
const redondear = (valor) => Math.round((a2(valor) + Number.EPSILON) * 100) / 100;
// Sin ceros a la izquierda en el número, como en el libro impreso (00001778 ► 1778)
const sinCeros = (texto) => {
  const limpio = String(texto ?? "").trim();
  return /^\d+$/.test(limpio) ? String(Number(limpio)) : limpio;
};

/** dd/mm/aaaa tomando la fecha tal como se guardó (sin desfase por zona horaria). */
export const fechaLibro = (fecha) => {
  if (!fecha) return "";
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
};

const NOMBRES_MES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SETIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];

/** Documento afectado por una NC/ND: del sistema si existe y, si no, del número escrito (serie F = factura, B = boleta). */
const referenciaNota = (pf) => {
  const afectado = pf.dcmtoAfectoNCND;
  let serie = afectado?.numSerieDocFinal || "";
  let numero = afectado?.numCorreDocFinal || "";
  let tipo = afectado?.tipoDocumentoFinal?.codigoSunat || "";
  if ((!serie || !numero) && pf.numeroDcmtoAfectoNCND) {
    const [s, ...resto] = String(pf.numeroDcmtoAfectoNCND).split("-");
    serie = serie || s?.trim() || "";
    numero = numero || resto.join("-").trim();
  }
  if (!tipo && serie) tipo = String(serie).toUpperCase().startsWith("B") ? "03" : "01";
  return { fecha: fechaLibro(pf.fechaDcmtoAfectoNCND), tipo, serie, numero: sinCeros(numero) };
};

/**
 * Arma el libro: filas ya con sus montos y los totales.
 * @param {Array} preFacturas documentos facturados del periodo, ordenados por fecha de emisión
 * @param {{mes?: number, nombrePeriodo?: string}} periodo
 */
export function armarRegistroVentasOficial(preFacturas, periodo = {}) {
  // Solo operaciones fiscales: ni gerenciales ni saldos iniciales van al libro oficial
  const documentos = preFacturas.filter((pf) => !pf.esGerencial && !String(pf.tipoDocumento?.codigo || "").startsWith("SI"));
  const mes = String(periodo.mes || (documentos[0]?.fechaFacturacion ? new Date(documentos[0].fechaFacturacion).getUTCMonth() + 1 : 0)).padStart(2, "0");
  const contadores = { "05": 0, "06": 0 };

  const filas = documentos.map((pf) => {
    const tipoDoc = pf.tipoDocumentoFinal?.codigoSunat || "";
    const esNota = ["07", "08"].includes(tipoDoc);
    // Las notas de crédito restan: se imprimen en negativo
    const signo = tipoDoc === "07" ? -1 : 1;
    const subtotal = signo * Math.abs(a2(pf.subtotalPEN ?? pf.subtotal));
    const igv = signo * Math.abs(a2(pf.totalIGVPEN ?? pf.totalIGV));
    const total = signo * Math.abs(a2(pf.totalPEN ?? pf.total));

    const afectacion = pf.tipoAfectacionIGV?.codigo || "";
    const esExportacion = String(pf.tipoOperacionSunat?.codigo || "").startsWith("02");
    const esGravada = ["10", "11", "12", "13", "14", "15", "16", "17"].includes(afectacion) && !esExportacion;
    const esExonerada = ["20", "21"].includes(afectacion) && !esExportacion;
    const esInafecta = ["30", "31", "32", "33", "34", "35", "36"].includes(afectacion) && !esExportacion;

    const prefijo = esExportacion ? "06" : "05";
    contadores[prefijo] += 1;
    const esMonedaExtranjera = pf.moneda?.codigoSunat && pf.moneda.codigoSunat !== "PEN";
    const referencia = esNota ? referenciaNota(pf) : { fecha: "", tipo: "", serie: "", numero: "" };

    return {
      cuo: `${prefijo}-${mes}${String(contadores[prefijo]).padStart(4, "0")}`,
      fechaEmision: fechaLibro(pf.fechaFacturacion),
      fechaVencimiento: fechaLibro(pf.fechaVencimiento),
      tipoDoc,
      serie: pf.numSerieDocFinal || "",
      numero: sinCeros(pf.numCorreDocFinal),
      tipoDocCliente: pf.cliente?.tipoDocumento?.codSunat || "",
      nroDocCliente: pf.cliente?.numeroDocumento || "",
      // Boletas a "CLIENTES VARIOS": el libro identifica cada boleta con su serie y número ("CLIENTES VARIOS, BV EB01-2175")
      razonSocial:
        tipoDoc === "03" && /CLIENTES?\s+VARIOS/i.test(pf.cliente?.razonSocial || "")
          ? `CLIENTES VARIOS, BV ${pf.numSerieDocFinal || ""}-${sinCeros(pf.numCorreDocFinal)}`
          : pf.cliente?.razonSocial || "",
      exportacion: esExportacion ? total : 0,
      baseGravada: esGravada ? subtotal : 0,
      exonerada: esExonerada ? subtotal : 0,
      inafecta: esInafecta ? subtotal : 0,
      igv: esGravada ? igv : 0,
      otrosTributos: 0,
      total,
      // El tipo de cambio solo se muestra en operaciones en moneda extranjera
      tipoCambio: esMonedaExtranjera ? a2(pf.tipoCambioAplicado || pf.tipoCambio) : null,
      referencia,
      porcentajeIgv: esGravada ? a2(pf.porcentajeIgv || 18) : 0,
    };
  });

  const suma = (lista, campo) => redondear(lista.reduce((s, f) => s + f[campo], 0));
  const totales = Object.fromEntries(["exportacion", "baseGravada", "exonerada", "inafecta", "igv", "otrosTributos", "total"].map((c) => [c, suma(filas, c)]));
  // Resumen por tasa de IGV (el libro cierra con "TOTAL I.G.V. 18")
  const tasas = [...new Set(filas.filter((f) => f.porcentajeIgv > 0).map((f) => f.porcentajeIgv))].sort((a, b) => a - b);
  const porTasa = tasas.map((tasa) => {
    const grupo = filas.filter((f) => f.porcentajeIgv === tasa);
    return { tasa, baseGravada: suma(grupo, "baseGravada"), igv: suma(grupo, "igv"), total: suma(grupo, "total") };
  });

  const nombrePeriodo = periodo.nombrePeriodo ? String(periodo.nombrePeriodo).toUpperCase() : `${NOMBRES_MES[Number(mes) - 1] || ""} ${periodo.anio || ""}`.trim();
  return { filas, totales, porTasa, nombrePeriodo };
}

/** 0.00 con dos decimales y sin separador de miles, como el libro impreso. */
export const montoLibro = (valor) => a2(valor).toFixed(2);
