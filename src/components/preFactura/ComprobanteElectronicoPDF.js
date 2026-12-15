/**
 * ComprobanteElectronicoPDF.js
 *
 * Representación impresa (PDF) del comprobante electrónico de venta (factura, boleta, nota de crédito o débito) emitido
 * por el ERP con Smart PSE. Usa pdf-lib como el resto de PDFs del ERP (ver PreFacturaPDF.js) y se guarda en la venta con el
 * mismo servicio de PDF (módulo "pre-factura" > urlPreFacturaPdf), que es el PDF que muestra PdfComprobanteVentaCard.
 *
 * Los datos salen del propio comprobante (lo que se firmó y envió a SUNAT), no de la venta: así el PDF dice exactamente
 * lo mismo que el XML. El monto en letras (leyenda 1000) lo entrega el servidor para que coincida con el XML, y el QR es el
 * que se generó al aceptarse el comprobante.
 */

import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";
import { formatearNumero } from "../../utils/utils";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import { getPersonalPorId } from "../../api/personal";

const A4 = [595.28, 841.89];
const MARGEN = 40;
const AZUL = rgb(0.16, 0.5, 0.73);
const GRIS = rgb(0.45, 0.45, 0.45);

const TITULO_TIPO = {
  "01": "FACTURA ELECTRÓNICA",
  "03": "BOLETA DE VENTA ELECTRÓNICA",
  "07": "NOTA DE CRÉDITO ELECTRÓNICA",
  "08": "NOTA DE DÉBITO ELECTRÓNICA",
};

// Las fuentes estándar de PDF solo dibujan Latin-1: cualquier otro carácter (emojis, comillas tipográficas...) haría fallar
// la generación, así que se reemplaza por un espacio. También se quitan los saltos de línea.
export const limpiar = (texto) =>
  String(texto ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");

export const formatearFecha = (fecha) => {
  if (!fecha) return "-";
  const d = new Date(fecha);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

// pdf-lib no parte el texto solo: se divide en líneas que quepan en el ancho dado (una palabra muy larga se corta)
export const ajustarTexto = (texto, font, size, ancho) => {
  const lineas = [];
  let actual = "";
  for (const palabra of limpiar(texto).split(" ").filter(Boolean)) {
    let p = palabra;
    while (font.widthOfTextAtSize(p, size) > ancho) {
      let corte = p.length - 1;
      while (corte > 1 && font.widthOfTextAtSize(p.slice(0, corte), size) > ancho) corte--;
      if (actual) {
        lineas.push(actual);
        actual = "";
      }
      lineas.push(p.slice(0, corte));
      p = p.slice(corte);
    }
    const prueba = actual ? `${actual} ${p}` : p;
    if (font.widthOfTextAtSize(prueba, size) <= ancho) actual = prueba;
    else {
      lineas.push(actual);
      actual = p;
    }
  }
  if (actual) lineas.push(actual);
  return lineas.length ? lineas : [""];
};

export const incrustarLogo = async (pdfDoc, empresa) => {
  if (!empresa?.logo || !empresa?.id) return null;
  try {
    const respuesta = await fetch(`${import.meta.env.VITE_API_URL}/empresas-logo/${empresa.id}/logo`);
    if (!respuesta.ok) return null;
    const bytes = await respuesta.arrayBuffer();
    return empresa.logo.toLowerCase().includes(".png") ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
  } catch (error) {
    console.error("No se pudo cargar el logo para el PDF del comprobante:", error);
    return null;
  }
};

// QR con el formato oficial de SUNAT (RS 097-2012, anexo técnico, numeral 5.1.3): RUC|tipo|serie|número|IGV|total|fecha|
// tipo doc. cliente|nº doc. cliente|Valor Resumen (hash). Se arma siempre aquí con los datos del comprobante
const incrustarQr = async (pdfDoc, c) => {
  try {
    const contenido = [
      c.empresa?.ruc,
      c.tipoComprobante?.codigoSunat,
      c.numeroSerie,
      String(c.numeroCorrelativo).padStart(8, "0"),
      Number(c.totalIgv).toFixed(2),
      Number(c.totalComprobante).toFixed(2),
      new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date(c.fechaEmision)),
      String(Number(c.tipoDocumentoCliente?.codSunat) || 0),
      c.numeroDocumentoCliente || "-",
      c.hashCpe || "",
    ].join("|") + "|";
    const url = await QRCode.toDataURL(contenido, { margin: 1 });
    return await pdfDoc.embedPng(url);
  } catch (error) {
    console.error("No se pudo generar el QR del comprobante:", error);
    return null;
  }
};

/**
 * Genera los bytes del PDF del comprobante electrónico.
 * @param {Object} c - Comprobante tal como lo entrega GET /comprobante-electronico (empresa, moneda, detalles, cuotas, montoEnLetras...)
 */
export async function generarPDFComprobanteElectronico(c) {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const [ANCHO, ALTO] = A4;
  const anchoUtil = ANCHO - MARGEN * 2;
  const simbolo = c.moneda?.simbolo || "S/";
  const codigoTipo = String(c.tipoComprobante?.codigoSunat || "");
  const esDemo = String(c.empresa?.facturacionElectronicaEntorno || "").toUpperCase() !== "PRODUCCION";
  const num = (v, d = 2) => formatearNumero(Number(v || 0), d);

  let page = pdfDoc.addPage(A4);
  let y = ALTO - MARGEN;

  const texto = (t, x, yy, { size = 9, bold = false, color = rgb(0, 0, 0), alinear = "izq", ancho = 0 } = {}) => {
    const f = bold ? fontBold : font;
    const limpio = limpiar(t);
    let xx = x;
    if (alinear === "der") xx = x + ancho - f.widthOfTextAtSize(limpio, size);
    if (alinear === "centro") xx = x + (ancho - f.widthOfTextAtSize(limpio, size)) / 2;
    page.drawText(limpio, { x: xx, y: yy, size, font: f, color });
  };

  // Formato de la representación impresa: recuadros en negro, datos del cliente a dos columnas, tabla de ítems que ocupa la
  // hoja hasta el pie (cantidad, unidad, código, descripción, valor y precio de venta unitarios, descuento y total) y, abajo,
  // el monto en letras, el QR y el cuadro de totales.
  const NEGRO = rgb(0, 0, 0);
  const caja = (x, yTope, ancho, alto, grosor = 0.8) =>
    page.drawRectangle({ x, y: yTope - alto, width: ancho, height: alto, borderColor: NEGRO, borderWidth: grosor });

  // ───────────── ENCABEZADO: logo | datos del emisor | cuadro del comprobante, los tres del MISMO ALTO ─────────────
  // La franja mide lo que ocupe la información (el emisor, según el largo de su dirección y contacto, y como mínimo el cuadro del RUC); el logo
  // se ajusta a ese alto sin deformarse y el cuadro del comprobante se estira a él, de modo que la cabecera se vea simétrica.
  const anchoCuadro = 190;
  const xCuadro = ANCHO - MARGEN - anchoCuadro;
  const ALTO_MINIMO_CABECERA = 82;
  const SEPARACION_CABECERA = 10;
  const ANCHO_MINIMO_EMISOR = 200;

  // Parte una línea con etiquetas en negrita (Dirección:, Teléfono:, Correo:) en el ancho disponible. El correo va siempre en minúsculas
  // (en la ficha puede estar registrado en mayúsculas).
  const lineasEtiquetadas = (segmentos, anchoDisponible) => {
    const palabras = segmentos.flatMap(({ texto: t, negrita }) => limpiar(t).split(" ").filter(Boolean).map((p) => ({ p, negrita })));
    const espacio = font.widthOfTextAtSize(" ", 8);
    const lineas = [[]];
    let xx = 0;
    for (const palabra of palabras) {
      const w = (palabra.negrita ? fontBold : font).widthOfTextAtSize(palabra.p, 8);
      if (xx > 0 && xx + w > anchoDisponible) {
        lineas.push([]);
        xx = 0;
      }
      lineas[lineas.length - 1].push({ ...palabra, x: xx });
      xx += w + espacio;
    }
    return lineas;
  };
  const segmentosDireccion = c.empresa?.direccion ? [{ texto: "Dirección:", negrita: true }, { texto: c.empresa.direccion }] : null;
  const segmentosContacto = [];
  if (c.empresa?.telefono) segmentosContacto.push({ texto: "Teléfono:", negrita: true }, { texto: String(c.empresa.telefono) });
  if (c.empresa?.email) {
    if (segmentosContacto.length > 0) segmentosContacto.push({ texto: "|" });
    segmentosContacto.push({ texto: "Correo:", negrita: true }, { texto: String(c.empresa.email).trim().toLowerCase() });
  }
  // Líneas y alto del bloque del emisor para un ancho dado (se mide antes de dibujar para conocer el alto de la franja)
  const medirEmisor = (anchoDisponible) => {
    const nombre = ajustarTexto(c.empresa?.razonSocial || "EMPRESA", fontBold, 11, anchoDisponible);
    const direccion = segmentosDireccion ? lineasEtiquetadas(segmentosDireccion, anchoDisponible) : [];
    const contacto = segmentosContacto.length > 0 ? lineasEtiquetadas(segmentosContacto, anchoDisponible) : [];
    return { nombre, direccion, contacto, alto: 10 + nombre.length * 13 + (direccion.length + contacto.length) * 10 };
  };

  const logo = await incrustarLogo(pdfDoc, c.empresa);
  const dimsLogo = logo ? logo.size() : null;
  const proporcionLogo = dimsLogo ? dimsLogo.width / dimsLogo.height : 0;
  // El logo puede ocupar como máximo lo que deja libre el mínimo que necesita el emisor para que sus datos no queden apretados
  const maxAnchoLogo = Math.max(0, xCuadro - MARGEN - SEPARACION_CABECERA * 2 - ANCHO_MINIMO_EMISOR);
  let altoCabecera = ALTO_MINIMO_CABECERA;
  let anchoLogo = 0;
  let emisor = null;
  // El ancho del logo depende del alto de la franja y el alto de la franja del ancho que queda al emisor: se converge en pocas pasadas
  for (let pasada = 0; pasada < 4; pasada += 1) {
    anchoLogo = logo ? Math.min(altoCabecera * proporcionLogo, maxAnchoLogo) : 0;
    emisor = medirEmisor(xCuadro - (MARGEN + (logo ? anchoLogo + SEPARACION_CABECERA : 0)) - SEPARACION_CABECERA);
    const altoNecesario = Math.max(ALTO_MINIMO_CABECERA, emisor.alto);
    if (Math.abs(altoNecesario - altoCabecera) < 0.5) break;
    altoCabecera = altoNecesario;
  }
  altoCabecera = Math.max(ALTO_MINIMO_CABECERA, emisor.alto);

  let xEmisor = MARGEN;
  if (logo) {
    // Llena el alto de la franja sin deformarse; si por su forma (muy apaisado) llega al ancho máximo, se reduce proporcionalmente y se centra
    let anchoLogoReal = Math.min(anchoLogo, altoCabecera * proporcionLogo);
    let altoLogoReal = anchoLogoReal / proporcionLogo;
    if (altoLogoReal > altoCabecera) {
      altoLogoReal = altoCabecera;
      anchoLogoReal = altoLogoReal * proporcionLogo;
    }
    page.drawImage(logo, { x: MARGEN + (anchoLogo - anchoLogoReal) / 2, y: y - altoCabecera + (altoCabecera - altoLogoReal) / 2, width: anchoLogoReal, height: altoLogoReal });
    xEmisor = MARGEN + anchoLogo + SEPARACION_CABECERA;
  }

  // Datos del emisor centrados verticalmente en la franja: razón social, Dirección: y Teléfono: | Correo:
  let yEmisor = y - (altoCabecera - emisor.alto) / 2 - 10;
  for (const linea of emisor.nombre) {
    texto(linea, xEmisor, yEmisor, { size: 11, bold: true });
    yEmisor -= 13;
  }
  for (const linea of [...emisor.direccion, ...emisor.contacto]) {
    for (const palabra of linea) {
      page.drawText(palabra.p, { x: xEmisor + palabra.x, y: yEmisor, size: 8, font: palabra.negrita ? fontBold : font, color: GRIS });
    }
    yEmisor -= 10;
  }

  // Cuadro del comprobante: del alto de la franja, con sus tres líneas centradas verticalmente
  caja(xCuadro, y, anchoCuadro, altoCabecera, 1.5);
  const desplazamientoCuadro = (altoCabecera - ALTO_MINIMO_CABECERA) / 2;
  texto(`R.U.C. ${c.empresa?.ruc || "-"}`, xCuadro, y - 24 - desplazamientoCuadro, { size: 12, bold: true, alinear: "centro", ancho: anchoCuadro });
  texto(TITULO_TIPO[codigoTipo] || "COMPROBANTE ELECTRÓNICO", xCuadro, y - 46 - desplazamientoCuadro, { size: 10.5, bold: true, alinear: "centro", ancho: anchoCuadro });
  texto(c.numeroCompleto || `${c.numeroSerie}-${String(c.numeroCorrelativo).padStart(8, "0")}`, xCuadro, y - 68 - desplazamientoCuadro, { size: 13, bold: true, alinear: "centro", ancho: anchoCuadro });

  y -= altoCabecera + 14;

  // ───────────── DATOS DEL CLIENTE Y DEL COMPROBANTE (dos columnas) ─────────────
  const dibujarFilas = (filasBloque, x, anchoEtiqueta, anchoTotal, yInicio) => {
    let yy = yInicio;
    for (const [etiqueta, valor] of filasBloque) {
      const lineas = ajustarTexto(valor || "-", font, 8, anchoTotal - anchoEtiqueta - 6);
      texto(etiqueta, x, yy - 8, { size: 8, bold: true });
      texto(":", x + anchoEtiqueta - 8, yy - 8, { size: 8, bold: true });
      lineas.forEach((l, i) => texto(l, x + anchoEtiqueta, yy - 8 - i * 10, { size: 8 }));
      yy -= Math.max(1, lineas.length) * 10 + 4;
    }
    return yy;
  };
  const direccionReal = c.direccionCliente && !/^sin direcci[oó]n$/i.test(String(c.direccionCliente).trim());
  const totalEnSoles = String(c.moneda?.codigoSunat || "PEN").toUpperCase() === "PEN" ? Number(c.totalComprobante) : Number(c.totalComprobante) * Number(c.tipoCambio || 1);
  const mostrarDireccionCliente = codigoTipo === "03" ? Boolean(direccionReal) && totalEnSoles > 700 : codigoTipo === "01" ? true : Boolean(direccionReal);
  const anchoColIzq = 320;
  const xColDer = MARGEN + anchoColIzq + 14;
  const filasIzq = [
    // Orden de la cabecera: primero el cliente (señor(es) y dirección) y después las fechas
    ["SEÑOR(ES)", c.razonSocialCliente],
    // La dirección es obligatoria en facturas. En boletas solo se imprime si hay una real y la boleta supera S/ 700; nunca "Sin dirección"
    mostrarDireccionCliente ? ["DIRECCIÓN", c.direccionCliente] : null,
    // Solo la fecha: la hora de emisión no se imprime (sigue viajando en el XML a SUNAT)
    ["FECHA DE EMISIÓN", formatearFecha(c.fechaEmision)],
    c.fechaVencimiento ? ["FECHA DE VENCIMIENTO", formatearFecha(c.fechaVencimiento)] : null,
    // Notas de crédito y débito: documento que modifican y motivo (catálogo 09 / 10 de SUNAT)
    ["07", "08"].includes(codigoTipo) && c.comprobanteModifica ? ["DOC. QUE MODIFICA", [c.comprobanteModifica.tipoComprobante?.descripcion, c.comprobanteModifica.numeroCompleto].filter(Boolean).join(" ")] : null,
    ["07", "08"].includes(codigoTipo) && c.motivoNotaCreditoDebito ? ["MOTIVO", `${c.motivoNotaCreditoDebito.codigoSunat} - ${c.motivoNotaCreditoDebito.descripcion}`] : null,
  ].filter(Boolean);
  const filasDer = [
    // Una sola línea: el tipo de documento del cliente como etiqueta (RUC, DNI...) y su número como valor
    [String(c.tipoDocumentoCliente?.codigo || "DOCUMENTO").toUpperCase(), c.numeroDocumentoCliente],
    ["MONEDA", c.moneda?.nombreLargo || c.moneda?.codigoSunat],
    ["FORMA DE PAGO", c.formaPago?.nombre],
  ];
  const yIzq = dibujarFilas(filasIzq, MARGEN, 112, anchoColIzq, y);
  const yDer = dibujarFilas(filasDer, xColDer, 92, MARGEN + anchoUtil - xColDer, y);
  y = Math.min(yIzq, yDer) - 8;

  // Referencias del comprobante en una sola fila, con la etiqueta en negrita: la guía de remisión a la izquierda (guía SUNAT del movimiento de
  // salida de almacén de la venta) y la orden de compra a la derecha (el "N° Dcmto Ref." de la venta). Solo se imprime la que tenga valor.
  const referencias = [
    c.guiaRemision ? { etiqueta: "GUÍA DE REMISIÓN", valor: c.guiaRemision, x: MARGEN, ancho: anchoColIzq } : null,
    c.ordenCompra ? { etiqueta: "ORDEN DE COMPRA", valor: c.ordenCompra, x: xColDer, ancho: MARGEN + anchoUtil - xColDer } : null,
  ].filter(Boolean);
  if (referencias.length > 0) {
    let yReferencias = y;
    for (const ref of referencias) {
      const anchoEtiqueta = fontBold.widthOfTextAtSize(`${ref.etiqueta}:`, 8) + 6;
      const lineas = ajustarTexto(ref.valor, font, 8, ref.ancho - anchoEtiqueta);
      texto(`${ref.etiqueta}:`, ref.x, y - 8, { size: 8, bold: true });
      lineas.forEach((l, i) => texto(l, ref.x + anchoEtiqueta, y - 8 - i * 10, { size: 8 }));
      yReferencias = Math.min(yReferencias, y - Math.max(1, lineas.length) * 10 - 4);
    }
    y = yReferencias - 4;
  }

  // ───────────── TABLA DE ÍTEMS ─────────────
  const columnas = [
    { titulo: "CANT.", ancho: 38, alinear: "centro" },
    { titulo: "UNID.", ancho: 36, alinear: "centro" },
    { titulo: "CÓD.", ancho: 46, alinear: "centro" },
    { titulo: "DESCRIPCIÓN", ancho: 211, alinear: "izq" },
    { titulo: "VALOR VTA.\nUNITARIO", ancho: 66, alinear: "der" },
    { titulo: "PRECIO VTA.\nUNITARIO", ancho: 66, alinear: "der" },
    { titulo: "TOTAL", ancho: 52, alinear: "der" },
  ];
  const anchoTabla = columnas.reduce((s, col) => s + col.ancho, 0);
  const COL_DESCRIPCION = 3;
  const ALTO_CABECERA = 24;
  // BLOQUES INFORMATIVOS AL PIE, a todo el ancho y bajo el monto en letras, el QR y los totales: "Información de la detracción" (si el comprobante la
  // tiene) y "Información del crédito" (facturas al crédito). Su alto se calcula antes porque la tabla de ítems debe dejarles lugar.
  const ALTO_LINEA_INFO = 11;
  const ANCHO_ETIQUETA_INFO = 150;
  const tieneDetraccion = Boolean(c.sujetoDetraccion && Number(c.montoDetraccion) > 0);
  const cuotasCredito = c.cuotas || [];
  const altoDetraccion = tieneDetraccion ? ALTO_LINEA_INFO * 4 + 8 : 0;
  const altoCreditoInfo = cuotasCredito.length > 0 ? ALTO_LINEA_INFO * 3 + 8 : 0;
  const bloquesInfo = [altoDetraccion, altoCreditoInfo].filter(Boolean);
  const SEPARACION_BLOQUES = 4;
  const ALTO_BLOQUES = bloquesInfo.length > 0 ? bloquesInfo.reduce((s, h) => s + h, 0) + SEPARACION_BLOQUES * bloquesInfo.length : 0;
  // ───────────── PRIMER BLOQUE DEL PIE (monto en letras, QR, cuentas y totales) ─────────────
  // Se mide antes de dibujar la tabla para pegarlo a los bloques informativos finales (detracción y crédito): la tabla de ítems se extiende hasta
  // él y no queda un hueco en blanco entre ambos.
  // Las líneas de ANTICIPO (anticipo = true) no son ítems: se muestran en los totales como descuento y en las leyendas
  const lineasAnticipo = (c.detalles || []).filter((d) => d.anticipo);
  const totalAnticipos = lineasAnticipo.reduce((suma, d) => suma + Number(d.total || 0), 0);

  const anchoTotales = 170;
  const xTotales = MARGEN + anchoUtil - anchoTotales;
  const anchoIzquierda = xTotales - MARGEN - 10;

  const filasTotales = [
    ["OP. GRATUITAS", c.totalGratuito],
    ["OP. EXONERADA", c.totalExonerado],
    ["OP. INAFECTA", c.totalInafecto],
    ["OP. GRAVADA", c.totalGravado],
    ["I.S.C.", c.totalIsc],
    ["I.G.V.", c.totalIgv],
    totalAnticipos > 0 && ["(-) ANTICIPOS", -totalAnticipos],
    [totalAnticipos > 0 ? "IMPORTE A PAGAR" : "IMPORTE TOTAL", c.totalComprobante, true],
  ].filter(Boolean);
  // Monto en letras en un recuadro
  // El monto en letras guardado en el comprobante es la leyenda de SUNAT ("TRESCIENTOS TREINTA Y UNO Y 58/100 DOLARES AMERICANOS"). En el PDF se
  // imprime solo el importe en letras, en minúsculas y precedido de "SON:": "SON: Trescientos treinta y uno con 58/100 dólares americanos"
  // (sin repetir el importe en cifras, que ya está en el cuadro de totales). El XML conserva la leyenda original.
  const textoMontoEnLetras = () => {
    const original = String(c.montoEnLetras || "").trim();
    const partes = original.match(/^(.*?)\s+(?:Y|CON)\s+(\d{1,2})\/100\s+(.*)$/i);
    if (!partes) return `SON: ${original.toLowerCase().replace(/^./, (l) => l.toUpperCase())}`;
    const palabras = partes[1].toLowerCase().replace(/^./, (l) => l.toUpperCase());
    const moneda = partes[3].toLowerCase().replace(/\bdolares\b/g, "dólares");
    return `SON: ${palabras} con ${partes[2]}/100 ${moneda}`;
  };
  const lineasSon = ajustarTexto(textoMontoEnLetras(), fontBold, 8, anchoIzquierda - 8);
  const altoSon = lineasSon.length * 10 + 8;
  const leyendas = [];
  if (lineasAnticipo.length > 0) {
    leyendas.push(`ANTICIPOS DESCONTADOS: ${lineasAnticipo.map((d) => `${d.codigoProducto} (${simbolo} ${num(d.total)})`).join(", ")}`);
  }
  // Junto al QR solo va la leyenda del SPOT; el porcentaje, el monto, la cuenta y los datos del crédito se imprimen únicamente en los recuadros del final
  if (c.sujetoDetraccion && Number(c.montoDetraccion) > 0) {
    leyendas.push("Operación sujeta al Sistema de Pago de Obligaciones Tributarias (SPOT)");
  }
  const LADO_QR = 80;
  const ALTO_FILA_CUENTA = 11;
  const filasCuentasPie = ["01", "03"].includes(codigoTipo) ? (c.cuentasDeposito || []).length : 0;
  // El QR y la tabla de cuentas van lado a lado: manda el más alto
  const altoQrYCuentas = Math.max(LADO_QR, filasCuentasPie > 0 ? 2 + (filasCuentasPie + 1) * ALTO_FILA_CUENTA : 0);
  const altoLeyendas = leyendas.reduce((s, leyenda) => s + ajustarTexto(leyenda, font, 7.5, anchoIzquierda).length * 9 + 3, 0);
  const altoBloqueIzquierdo = altoSon + 6 + altoLeyendas + 4 + altoQrYCuentas;
  const altoBloqueDerecho = filasTotales.length * 12 + 6;
  const ALTO_PRIMER_BLOQUE = Math.max(altoBloqueIzquierdo, altoBloqueDerecho) + 2;
  const SEPARACION_PRIMER_BLOQUE = 6;
  // Reserva al pie: el primer bloque pegado a los bloques informativos; la tabla llega hasta ahí en cada hoja
  const ALTO_PIE = ALTO_BLOQUES + SEPARACION_PRIMER_BLOQUE + ALTO_PRIMER_BLOQUE + 8;
  let yTopeTabla = y;

  const dibujarCabeceraTabla = () => {
    yTopeTabla = y;
    let x = MARGEN;
    for (const col of columnas) {
      col.titulo.split("\n").forEach((t, k) => texto(t, x + 2, y - 10 - k * 8, { size: 7, bold: true, alinear: "centro", ancho: col.ancho - 4 }));
      x += col.ancho;
    }
    y -= ALTO_CABECERA;
  };

  // Marco de la tabla hasta el pie reservado, con la línea bajo los títulos y las divisiones de columnas
  const cerrarMarcoTabla = () => {
    const yFondo = MARGEN + ALTO_PIE;
    caja(MARGEN, yTopeTabla, anchoTabla, yTopeTabla - yFondo);
    page.drawLine({ start: { x: MARGEN, y: yTopeTabla - ALTO_CABECERA }, end: { x: MARGEN + anchoTabla, y: yTopeTabla - ALTO_CABECERA }, thickness: 0.8, color: NEGRO });
    let x = MARGEN;
    for (const col of columnas.slice(0, -1)) {
      x += col.ancho;
      page.drawLine({ start: { x, y: yTopeTabla }, end: { x, y: yFondo }, thickness: 0.6, color: NEGRO });
    }
  };

  const nuevaPagina = () => {
    cerrarMarcoTabla();
    page = pdfDoc.addPage(A4);
    y = ALTO - MARGEN;
  };

  dibujarCabeceraTabla();
  for (const d of (c.detalles || []).filter((linea) => !linea.anticipo)) {
    // La línea puede ir sin descripción armada (mostrarDescripcionArmada = false): entonces solo se imprime la observación, igual que en el XML
    const sinDescripcionArmada = d.mostrarDescripcionArmada === false;
    const anchoDesc = columnas[COL_DESCRIPCION].ancho - 6;
    // La descripción armada y la observación de la línea (la misma que viaja en el XML) se imprimen como UN solo texto continuo: mismo tamaño,
    // mismo color y la misma letra normal (sin negrita), una a continuación de la otra (los saltos de línea de la observación se vuelven espacios).
    const textoLinea = [sinDescripcionArmada ? null : d.descripcion, d.observaciones]
      .map((t) => String(t ?? "").replace(/\s*[\r\n]+\s*/g, " ").trim())
      .filter(Boolean)
      .join(" ");
    const lineasDesc = ajustarTexto(textoLinea, font, 8, anchoDesc);
    const alto = Math.max(lineasDesc.length * 10, 10) + 6;
    if (y - alto < MARGEN + ALTO_PIE + 4) {
      nuevaPagina();
      dibujarCabeceraTabla();
    }
    const cantidad = Number(d.cantidad || 0);
    // El precio de venta unitario incluye el IGV (total de la línea entre la cantidad); el valor unitario es el que viaja al XML
    const precioVentaUnitario = cantidad > 0 ? Number(d.total || 0) / cantidad : 0;
    const celdas = [
      num(d.cantidad, 2),
      d.nombreUnidad || d.codigoUnidadSUNAT || "",
      d.codigoProducto || "",
      null,
      num(d.valorUnitario, 2),
      num(precioVentaUnitario, 2),
      num(d.total, 2),
    ];
    let x = MARGEN;
    columnas.forEach((col, i) => {
      if (i === COL_DESCRIPCION) {
        lineasDesc.forEach((l, k) => texto(l, x + 3, y - 9 - k * 10, { size: 8 }));
      } else {
        texto(celdas[i], x + 2, y - 9, { size: 8, alinear: col.alinear, ancho: col.ancho - 4 });
      }
      x += col.ancho;
    });
    y -= alto;
  }
  cerrarMarcoTabla();

  // ───────────── PIE: MONTO EN LETRAS, LEYENDAS Y QR A LA IZQUIERDA; TOTALES A LA DERECHA ─────────────
  const yPie = MARGEN + ALTO_PIE - 8;
  const altoFila = 12;
  caja(xTotales, yPie, anchoTotales, filasTotales.length * altoFila + 6);
  let yFila = yPie - 11;
  for (const [etiqueta, valor, resaltar] of filasTotales) {
    texto(etiqueta, xTotales + 4, yFila, { size: 8, bold: Boolean(resaltar) });
    texto(simbolo, xTotales + 98, yFila, { size: 8, bold: Boolean(resaltar) });
    texto(num(valor), xTotales + 100, yFila, { size: 8, bold: Boolean(resaltar), alinear: "der", ancho: anchoTotales - 104 });
    yFila -= altoFila;
  }

  // Monto en letras en un recuadro
  caja(MARGEN, yPie, anchoIzquierda, altoSon);
  lineasSon.forEach((l, k) => texto(l, MARGEN + 4, yPie - 11 - k * 10, { size: 8, bold: true }));
  let yLey = yPie - altoSon - 6;

  for (const leyenda of leyendas) {
    for (const linea of ajustarTexto(leyenda, font, 7.5, anchoIzquierda)) {
      texto(linea, MARGEN, yLey - 7, { size: 7.5 });
      yLey -= 9;
    }
    yLey -= 3;
  }

  const qr = await incrustarQr(pdfDoc, c);
  const lado = LADO_QR;
  const yQr = Math.min(yLey - 4, yPie - altoSon - 10);
  if (qr) page.drawImage(qr, { x: MARGEN, y: yQr - lado, width: lado, height: lado });
  // Junto al QR no se imprime texto de validez, hash ni estado SUNAT. En su lugar, en facturas y boletas, las CUENTAS PARA DEPÓSITO de la empresa
  // (las marcadas "mostrar en comprobantes" en Cuentas Corrientes): banco, moneda, número de cuenta y CCI, en tabla con marco y filas alternadas.
  const cuentasDeposito = c.cuentasDeposito || [];
  if (["01", "03"].includes(codigoTipo) && cuentasDeposito.length > 0) {
    const xC = MARGEN + lado + 10;
    const anchoC = anchoIzquierda - lado - 10;
    const alto = 11;
    const encabezados = ["BANCO", "MONEDA", "N° DE CUENTA", "CCI"];
    const filasCuentas = cuentasDeposito.map((q) => [q.banco?.nombre || "-", q.moneda?.simbolo || q.moneda?.codigoSunat || "-", q.numeroCuenta || "-", q.numeroCuentaCCI || "-"]);
    // Ningún dato se recorta: cada columna mide lo que necesita su texto más largo (encabezado incluido) y, si todo no cabe en el ancho disponible,
    // se reduce la letra de la tabla hasta que quepa. El ancho que sobre se reparte por igual entre las columnas.
    const RELLENO_CELDA = 8;
    const medir = (t, f, size) => f.widthOfTextAtSize(limpiar(t), size) + RELLENO_CELDA;
    const anchosNecesarios = (size) => encabezados.map((h, i) => Math.max(medir(h, font, size), ...filasCuentas.map((r) => medir(r[i], font, size))));
    let tamCuentas = 6.5;
    let anchos = anchosNecesarios(tamCuentas);
    for (const tam of [6.5, 6, 5.5, 5, 4.5]) {
      tamCuentas = tam;
      anchos = anchosNecesarios(tam);
      if (anchos.reduce((s, a) => s + a, 0) <= anchoC) break;
    }
    const sobrante = Math.max(0, anchoC - anchos.reduce((s, a) => s + a, 0));
    anchos = anchos.map((a) => a + sobrante / anchos.length);
    const dibujarFila = (celdas, yTop, { encabezado = false, franja = false } = {}) => {
      let x = xC;
      celdas.forEach((t, i) => {
        // Sin resaltar: marco fino, sin relleno de color, letra normal (sin negrita) y en negro, también en los encabezados
        page.drawRectangle({ x, y: yTop - alto, width: anchos[i], height: alto, borderColor: rgb(0.74, 0.76, 0.8), borderWidth: 0.5 });
        page.drawText(limpiar(t), { x: x + RELLENO_CELDA / 2, y: yTop - 8, size: tamCuentas, font, color: NEGRO });
        x += anchos[i];
      });
    };
    // La tabla va sin título: sus encabezados (Banco, Moneda, N° de cuenta, CCI) ya la identifican
    let yC = yQr - 2;
    dibujarFila(encabezados, yC, { encabezado: true });
    yC -= alto;
    filasCuentas.forEach((fila, i) => {
      dibujarFila(fila, yC, { franja: i % 2 === 1 });
      yC -= alto;
    });
  }

  // ───────────── BLOQUES INFORMATIVOS: DETRACCIÓN Y CRÉDITO (a todo el ancho, al final de la hoja) ─────────────
  let yBloque = MARGEN + ALTO_BLOQUES;
  const TAM_INFO = 7.5;
  // Fila "Etiqueta:  valor" dentro de un bloque; la etiqueta ocupa una columna fija para que los valores queden alineados
  const filaInfo = (yFila, etiqueta, valor, { dosPuntos = false } = {}) => {
    texto(etiqueta, MARGEN + 5, yFila, { size: TAM_INFO });
    if (dosPuntos) texto(":", MARGEN + ANCHO_ETIQUETA_INFO - 8, yFila, { size: TAM_INFO });
    texto(valor, MARGEN + ANCHO_ETIQUETA_INFO + 2, yFila, { size: TAM_INFO });
  };

  if (tieneDetraccion) {
    caja(MARGEN, yBloque, anchoUtil, altoDetraccion, 0.8);
    let yL = yBloque - 9;
    texto("Información de la detracción", MARGEN + 5, yL, { size: 8, bold: true });
    yL -= ALTO_LINEA_INFO;
    filaInfo(yL, "Leyenda:", "Operación sujeta al Sistema de Pago de Obligaciones Tributarias con el Gobierno Central");
    yL -= ALTO_LINEA_INFO;
    const codigoBien = String(c.codigoDetraccion || "").trim().padStart(3, "0");
    filaInfo(yL, "Bien o Servicio:", `${codigoBien}${c.detraccionNombre ? ` ${c.detraccionNombre}` : ""}`);
    yL -= ALTO_LINEA_INFO;
    // La detracción se paga siempre en soles: si el comprobante es en otra moneda se convierte con su tipo de cambio
    const montoDetraccionSoles = String(c.moneda?.codigoSunat || "PEN") === "PEN" ? Number(c.montoDetraccion) : Math.round(Number(c.montoDetraccion) * Number(c.tipoCambio || 1) * 100) / 100;
    filaInfo(yL, "Nro. Cta. Banco de la Nación:", c.empresa?.cuentaDetraccion || "-");
    texto("Porcentaje de detracción:", MARGEN + 255, yL, { size: TAM_INFO });
    texto(num(c.porcentajeDetraccion), MARGEN + 345, yL, { size: TAM_INFO });
    texto("Monto detracción:", MARGEN + 385, yL, { size: TAM_INFO });
    texto(`S/ ${num(montoDetraccionSoles)}`, MARGEN + 450, yL, { size: TAM_INFO, alinear: "der", ancho: 60 });
    yBloque -= altoDetraccion + SEPARACION_BLOQUES;
  }

  if (cuotasCredito.length > 0) {
    // Monto neto pendiente de pago = suma de las cuotas (total menos detracción y retención)
    const netoPendiente = cuotasCredito.reduce((s, q) => s + Number(q.montoCuota), 0);
    caja(MARGEN, yBloque, anchoUtil, altoCreditoInfo, 0.8);
    let yL = yBloque - 9;
    texto("Información del crédito", MARGEN + 5, yL, { size: 8, bold: true });
    texto(":", MARGEN + ANCHO_ETIQUETA_INFO - 8, yL, { size: TAM_INFO });
    yL -= ALTO_LINEA_INFO;
    filaInfo(yL, "Monto neto pendiente de pago", `${simbolo} ${num(netoPendiente)}`, { dosPuntos: true });
    yL -= ALTO_LINEA_INFO;
    filaInfo(yL, "Total de Cuotas", String(cuotasCredito.length), { dosPuntos: true });
    yBloque -= altoCreditoInfo + SEPARACION_BLOQUES;
  }

  // ───────────── MARCA DE PRUEBA Y NUMERACIÓN DE PÁGINAS ─────────────
  const paginas = pdfDoc.getPages();
  // Iniciales (en mayúsculas) del usuario que generó el PDF, para saber quién emitió el comprobante: primera letra de cada nombre y apellido
  // El nombre sale de la ficha de Personal del usuario (nombres y apellidos); el nombre de usuario de acceso (ej. "JIman") no sirve para calcular iniciales
  const usuarioLogueado = useAuthStore.getState().usuario;
  let nombreUsuario = "";
  if (usuarioLogueado?.personalId) {
    try {
      const personal = await getPersonalPorId(usuarioLogueado.personalId);
      nombreUsuario = `${personal?.nombres || ""} ${personal?.apellidos || ""}`.trim();
    } catch (error) {
      console.error("No se pudo obtener el personal del usuario para las iniciales del comprobante:", error);
    }
  }
  nombreUsuario = nombreUsuario || `${usuarioLogueado?.nombres || ""} ${usuarioLogueado?.apellidos || ""}`.trim() || usuarioLogueado?.nombreCompleto || "";
  const inicialesUsuario = limpiar(nombreUsuario).split(/\s+/).filter(Boolean).map((palabra) => palabra[0]).join("").toUpperCase();
  paginas.forEach((p, i) => {
    if (inicialesUsuario) {
      p.drawText(inicialesUsuario, { x: MARGEN, y: 20, size: 8, font: fontBold, color: GRIS });
    }
    if (esDemo) {
      // Centrada, para no pisar las iniciales del usuario a la izquierda ni la numeración de páginas a la derecha
      const marca = "DOCUMENTO DE PRUEBA - SIN VALOR TRIBUTARIO";
      p.drawText(marca, { x: (ANCHO - fontBold.widthOfTextAtSize(marca, 8)) / 2, y: 20, size: 8, font: fontBold, color: rgb(0.8, 0.1, 0.1) });
    }
    const t = `Pág. ${i + 1} de ${paginas.length}`;
    p.drawText(t, { x: ANCHO - MARGEN - font.widthOfTextAtSize(t, 8), y: 20, size: 8, font, color: GRIS });
  });

  return pdfDoc.save();
}

/**
 * Genera el PDF del comprobante y lo guarda en la venta (reemplaza el PDF anterior de la venta, igual que el PDF de SUNAT).
 * @returns {Promise<{success: boolean, url?: string, error?: string}>}
 */
export async function generarYSubirPDFComprobanteElectronico(comprobante, preFacturaId) {
  try {
    const bytes = await generarPDFComprobanteElectronico(comprobante);
    const formData = new FormData();
    formData.append("file", new Blob([bytes], { type: "application/pdf" }), `COMPROBANTE-${comprobante.numeroCompleto}.pdf`);
    formData.append("moduleName", "pre-factura");
    formData.append("entityId", preFacturaId);

    const token = useAuthStore.getState().token;
    const respuesta = await fetch(`${import.meta.env.VITE_API_URL}/pdf/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    if (!respuesta.ok) {
      const cuerpo = await respuesta.json().catch(() => ({}));
      throw new Error(cuerpo.error || cuerpo.mensaje || `Error HTTP ${respuesta.status} al guardar el PDF`);
    }
    const resultado = await respuesta.json();
    return { success: true, url: resultado.url };
  } catch (error) {
    console.error("Error al generar el PDF del comprobante:", error);
    return { success: false, error: error.message };
  }
}
