// registroComprasOficial.js
// Datos del REGISTRO DE COMPRAS - FORMATO 8.1 (el libro oficial que se entrega a SUNAT), compartidos por el PDF y el Excel para que ambos salgan
// idénticos. Cada comprobante es una fila; los montos van en SOLES (tipo de cambio efectivo que calcula el servidor: *PEN y tipoCambioAplicado);
// las notas de crédito van en negativo y llevan la referencia del comprobante que modifican.
//
// Clasificación de cada detalle (misma regla que el archivo electrónico PLE):
//   INAFECTO               ► "Valor de las adquisiciones no gravadas"
//   EXONERADO / OC exonerada ► "Valor de las adquisiciones no gravadas"
//   GRAVADO (por defecto)  ► base imponible + IGV, en el primer bloque (adquisiciones gravadas destinadas a operaciones gravadas y/o de exportación)
// Número correlativo (CUO): "11" (subdiario de compras locales), el mes y un correlativo de 4 dígitos (11-070001...).
import { fechaLibro, montoLibro } from "../../preFactura/reports/registroVentasOficial";

export { fechaLibro, montoLibro };

const a2 = (valor) => Number(valor || 0);
const redondear = (valor) => Math.round((a2(valor) + Number.EPSILON) * 100) / 100;
// Sin ceros a la izquierda en el número, como en el libro impreso (00001778 ► 1778)
const sinCeros = (texto) => {
  const limpio = String(texto ?? "").trim();
  return /^\d+$/.test(limpio) ? String(Number(limpio)) : limpio;
};

const NOMBRES_MES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SETIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
export const SUBDIARIO_COMPRAS = "11 REGISTRO COMPRAS LOCALES - VTAS GRAVADAS";
const ID_ESTADO_ANULADA = 42;

/**
 * Arma el libro: filas ya con sus montos y los totales.
 * @param {Array} ordenes órdenes de compra del periodo, ordenadas por fecha de emisión del comprobante
 * @param {{mes?: number, anio?: number, nombrePeriodo?: string}} periodo
 */
export function armarRegistroComprasOficial(ordenes, periodo = {}) {
  const fechaBase = ordenes.find((oc) => oc.fechaContable || oc.fechaFacturacion);
  const fechaRef = fechaBase ? new Date(fechaBase.fechaContable || fechaBase.fechaFacturacion) : null;
  const mes = String(periodo.mes || (fechaRef ? fechaRef.getUTCMonth() + 1 : 0)).padStart(2, "0");

  const filas = ordenes.map((oc, indice) => {
    const tipoDoc = oc.tipoDocumentoFinal?.codigoSunat || "";
    const esNota = ["07", "08"].includes(tipoDoc);
    const anulada = Number(oc.estadoId) === ID_ESTADO_ANULADA;
    const tc = a2(oc.tipoCambioAplicado || oc.tipoCambio || 1);

    // Separar lo gravado de lo no gravado según la afectación de cada detalle
    let gravado = 0;
    let noGravado = 0;
    if (Array.isArray(oc.detalles) && oc.detalles.length) {
      for (const d of oc.detalles) {
        const subtotal = a2(d.subtotal) * tc;
        const categoria = d.tipoAfectacionIGV?.categoria;
        if (categoria === "INAFECTO" || categoria === "EXONERADO" || oc.esExoneradoAlIGV) noGravado += subtotal;
        else gravado += subtotal;
      }
    } else if (oc.esExoneradoAlIGV) noGravado = a2(oc.subtotalPEN ?? oc.subtotal);
    else gravado = a2(oc.subtotalPEN ?? oc.subtotal);
    let igv = a2(oc.totalIGVPEN ?? oc.totalIGV);

    // Las notas de crédito restan: se imprimen en negativo. Una compra anulada figura sin importes
    const signo = tipoDoc === "07" ? -1 : 1;
    const factor = anulada ? 0 : signo;
    gravado = redondear(Math.abs(gravado) * factor);
    noGravado = redondear(Math.abs(noGravado) * factor);
    igv = redondear(Math.abs(igv) * factor);
    const total = redondear(gravado + igv + noGravado);

    const afectado = oc.dcmtoAfectoNCND;
    const esMonedaExtranjera = oc.moneda?.codigoSunat && oc.moneda.codigoSunat !== "PEN";

    return {
      cuo: `11-${mes}${String(indice + 1).padStart(4, "0")}`,
      fechaEmision: fechaLibro(oc.fechaFacturacion),
      fechaVencimiento: fechaLibro(oc.fechaVencimiento),
      tipoDoc,
      serie: oc.numSerieDocFinal || "",
      anioDua: "",
      numero: sinCeros(oc.numCorreDocFinal),
      tipoDocProveedor: oc.proveedor?.tipoDocumento?.codSunat || "",
      nroDocProveedor: oc.proveedor?.numeroDocumento || "",
      razonSocial: oc.proveedor?.razonSocial || "",
      baseGravada: gravado,
      igv,
      noGravado,
      isc: 0,
      icbper: 0,
      otrosTributos: 0,
      total,
      // El tipo de cambio solo se muestra en operaciones en moneda extranjera
      tipoCambio: esMonedaExtranjera ? tc : null,
      referencia: esNota
        ? {
            fecha: fechaLibro(oc.fechaDcmtoAfectoNCND),
            tipo: afectado?.tipoDocumentoFinal?.codigoSunat || "",
            serie: afectado?.numSerieDocFinal || "",
            numero: sinCeros(afectado?.numCorreDocFinal),
          }
        : { fecha: "", tipo: "", serie: "", numero: "" },
      porcentajeIgv: gravado !== 0 ? a2(oc.porcentajeIGV || 18) : 0,
    };
  });

  const suma = (lista, campo) => redondear(lista.reduce((s, f) => s + f[campo], 0));
  const totales = Object.fromEntries(["baseGravada", "igv", "noGravado", "isc", "icbper", "otrosTributos", "total"].map((c) => [c, suma(filas, c)]));
  // Resumen por tasa de IGV (el libro cierra con "TOTAL I.G.V. 18%")
  const tasas = [...new Set(filas.filter((f) => f.porcentajeIgv > 0).map((f) => f.porcentajeIgv))].sort((a, b) => a - b);
  const porTasa = tasas.map((tasa) => {
    const grupo = filas.filter((f) => f.porcentajeIgv === tasa);
    return { tasa, baseGravada: suma(grupo, "baseGravada"), igv: suma(grupo, "igv"), total: suma(grupo, "total") };
  });

  const nombrePeriodo = periodo.nombrePeriodo ? String(periodo.nombrePeriodo).toUpperCase() : `${NOMBRES_MES[Number(mes) - 1] || ""} ${periodo.anio || ""}`.trim();
  return { filas, totales, porTasa, nombrePeriodo };
}

/** Valores de cada fila en el orden de las 31 columnas del libro (texto para el PDF, números para el Excel con `crudo`). */
export const celdasFila = (f, formato = (v) => montoLibro(v)) => [
  f.cuo, f.fechaEmision, f.fechaVencimiento, f.tipoDoc, f.serie, f.anioDua, f.numero, f.tipoDocProveedor, f.nroDocProveedor, f.razonSocial,
  formato(f.baseGravada), formato(f.igv), formato(0), formato(0), formato(0), formato(0),
  formato(f.noGravado), formato(f.isc), formato(f.icbper), formato(f.otrosTributos), formato(f.total),
  "", "", "", f.tipoCambio ? Number(f.tipoCambio).toFixed(4) : "",
  f.referencia.fecha || "", f.referencia.tipo, f.referencia.serie, f.referencia.numero, "", formato(f.porcentajeIgv),
];

/** Columnas de importes (índice desde 0): se alinean a la derecha. */
export const COLUMNAS_IMPORTE = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 30];

/** Cabecera de columnas en tres niveles: [columna inicial, columna final, nivel inicial, nivel final, texto]. */
export const CABECERA_COMPRAS = [
  [0, 0, 0, 2, "NÚMERO CORRELATIVO DEL REGISTRO O CÓDIGO ÚNICO DE LA OPERACIÓN"],
  [1, 1, 0, 2, "FECHA DE EMISIÓN DEL COMPROBANTE DE PAGO O DOCUMENTO"],
  [2, 2, 0, 2, "FECHA DE VENCIMIENTO O FECHA DE PAGO"],
  [3, 6, 0, 0, "COMPROBANTE DE PAGO O DOCUMENTO"],
  [3, 3, 1, 2, "TIPO"],
  [4, 4, 1, 2, "SERIE O CÓDIGO DE LA DEPENDENCIA ADUANERA"],
  [5, 5, 1, 2, "AÑO DE EMISIÓN DE LA DUA O DSI"],
  [6, 6, 1, 2, "NÚMERO"],
  [7, 9, 0, 0, "INFORMACIÓN DEL PROVEEDOR"],
  [7, 8, 1, 1, "DOC. IDENTIDAD"],
  [7, 7, 2, 2, "TIPO"],
  [8, 8, 2, 2, "NÚMERO"],
  [9, 9, 1, 2, "APELLIDOS Y NOMBRES, DENOMINACIÓN O RAZÓN SOCIAL"],
  [10, 11, 0, 1, "ADQUISICIONES GRAVADAS DESTINADAS A OPERACIONES GRAVADAS Y/O DE EXPORTACIÓN"],
  [10, 10, 2, 2, "BASE IMPONIBLE"],
  [11, 11, 2, 2, "IGV"],
  [12, 13, 0, 1, "ADQUISICIONES GRAVADAS DESTINADAS A OPERACIONES GRAVADAS Y/O DE EXPORTACIÓN Y A OPERACIONES NO GRAVADAS"],
  [12, 12, 2, 2, "BASE IMPONIBLE"],
  [13, 13, 2, 2, "IGV"],
  [14, 15, 0, 1, "ADQUISICIONES GRAVADAS DESTINADAS A OPERACIONES NO GRAVADAS"],
  [14, 14, 2, 2, "BASE IMPONIBLE"],
  [15, 15, 2, 2, "IGV"],
  [16, 16, 0, 2, "VALOR DE LAS ADQUISICIONES NO GRAVADAS"],
  [17, 17, 0, 2, "ISC"],
  [18, 18, 0, 2, "IMPUESTO AL CONSUMO DE LAS BOLSAS PLÁSTICAS"],
  [19, 19, 0, 2, "OTROS TRIBUTOS Y CARGOS"],
  [20, 20, 0, 2, "IMPORTE TOTAL"],
  [21, 21, 0, 2, "N° DE COMPROBANTE DE PAGO EMITIDO POR SUJETO NO DOMICILIADO"],
  [22, 23, 0, 1, "CONSTANCIA DE DEPÓSITO DE DETRACCIÓN"],
  [22, 22, 2, 2, "NÚMERO"],
  [23, 23, 2, 2, "FECHA DE EMISIÓN"],
  [24, 24, 0, 2, "TIPO DE CAMBIO"],
  [25, 28, 0, 0, "REFERENCIA DEL COMPROBANTE DE PAGO O DOCUMENTO ORIGINAL QUE SE MODIFICA"],
  [25, 25, 1, 2, "FECHA"],
  [26, 26, 1, 2, "TIPO"],
  [27, 27, 1, 2, "SERIE"],
  [28, 28, 1, 2, "NÚMERO"],
  [29, 29, 0, 2, "RET."],
  [30, 30, 0, 2, "PORC. IGV"],
];
