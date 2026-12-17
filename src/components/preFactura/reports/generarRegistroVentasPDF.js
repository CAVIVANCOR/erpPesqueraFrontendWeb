// generarRegistroVentasPDF.js
// REGISTRO DE VENTAS E INGRESOS - FORMATO 14.1 (libro oficial que se entrega a SUNAT), en PDF horizontal. Misma estructura que el libro impreso:
// encabezado del contribuyente en cada página con su número (PAG. n), cabecera de columnas en tres niveles, una fila por comprobante,
// TOTAL GENERAL y TOTAL I.G.V. por tasa. Los datos salen de registroVentasOficial.js (los mismos que usa el Excel).
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { limpiar } from "../ComprobanteElectronicoPDF";
import { armarRegistroVentasOficial, montoLibro } from "./registroVentasOficial";

const A4_HORIZONTAL = [841.89, 595.28];
const MARGEN = 10;
const NEGRO = rgb(0, 0, 0);
const ALTO_FILA = 9.2;
const TAMANO = 5.6;
const TAMANO_CABECERA = 4.6;
const ALTO_NIVEL = 12;

// Ancho relativo de las 22 columnas (A..V); se escalan al ancho útil de la página
const RELATIVOS = [38, 31, 31, 15, 24, 28, 14, 44, 140, 54, 52, 38, 38, 42, 28, 54, 28, 32, 14, 24, 30, 24];

// Celdas de la cabecera: columna inicial, columna final (inclusive), nivel inicial, nivel final (0..2) y texto
const CABECERA = [
  [0, 0, 0, 2, "NÚMERO CORRELATIVO DEL REGISTRO O CÓDIGO ÚNICO DE LA OPERACIÓN"],
  [1, 1, 0, 2, "FECHA DE EMISIÓN DEL COMPROBANTE DE PAGO O DOCUMENTO"],
  [2, 2, 0, 2, "FECHA DE VMTO Y/O PAGO"],
  [3, 5, 0, 0, "COMPROBANTE DE PAGO O DOCUMENTO"],
  [3, 3, 1, 2, "TIPO"],
  [4, 4, 1, 2, "SERIE O NRO. DE MAQ. REGIST."],
  [5, 5, 1, 2, "NÚMERO"],
  [6, 8, 0, 0, "INFORMACIÓN DEL CLIENTE"],
  [6, 7, 1, 1, "DOC.IDENTIDAD"],
  [6, 6, 2, 2, "TIPO"],
  [7, 7, 2, 2, "NÚMERO"],
  [8, 8, 1, 2, "APELLIDOS Y NOMBRES O RAZÓN SOCIAL"],
  [9, 9, 0, 2, "VALOR FACTURADO DE LA EXPORTACIÓN"],
  [10, 10, 0, 2, "BASE IMPONIBLE DE LA OPERACIÓN GRAVADA"],
  [11, 12, 0, 0, "IMPORTE TOTAL DE LA OPERACIÓN"],
  [11, 11, 1, 2, "EXONERADA"],
  [12, 12, 1, 2, "INAFECTA"],
  [13, 13, 0, 2, "IGV Y/O IPM"],
  [14, 14, 0, 2, "OTROS TRIBUTOS"],
  [15, 15, 0, 2, "IMPORTE TOTAL"],
  [16, 16, 0, 2, "TIPO DE CAMBIO"],
  [17, 20, 0, 0, "REFERENCIA DEL COMPROBANTE DE PAGO O DOCUMENTO ORIGINAL QUE SE MODIFICA"],
  [17, 17, 1, 2, "FECHA"],
  [18, 18, 1, 2, "TIPO"],
  [19, 19, 1, 2, "SERIE"],
  [20, 20, 1, 2, "NÚMERO"],
  [21, 21, 0, 2, "PORC. IGV"],
];

export async function generarRegistroVentasPDF(data) {
  const { empresa, periodo, preFacturas } = data;
  const libro = armarRegistroVentasOficial(preFacturas, periodo);

  const pdfDoc = await PDFDocument.create();
  const fuente = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const negrita = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const [anchoPagina, altoPagina] = A4_HORIZONTAL;
  const anchoUtil = anchoPagina - MARGEN * 2;
  const escala = anchoUtil / RELATIVOS.reduce((s, w) => s + w, 0);
  const anchos = RELATIVOS.map((w) => w * escala);
  const xCol = anchos.reduce((acc, w, i) => [...acc, acc[i] + w], [MARGEN]);

  let pagina;
  let y;
  let numeroPagina = 0;

  const texto = (valor, x, yy, { size = TAMANO, font = fuente, alinear = "izq", ancho = 0 } = {}) => {
    const t = limpiar(valor);
    const w = font.widthOfTextAtSize(t, size);
    const xx = alinear === "der" ? x + ancho - w : alinear === "centro" ? x + (ancho - w) / 2 : x;
    pagina.drawText(t, { x: xx, y: yy, size, font, color: NEGRO });
  };
  // Recorta el texto con puntos suspensivos si no cabe en la columna
  const ajustar = (valor, ancho, size = TAMANO, font = fuente) => {
    let t = limpiar(valor);
    if (font.widthOfTextAtSize(t, size) <= ancho) return t;
    while (t.length > 1 && font.widthOfTextAtSize(`${t}.`, size) > ancho) t = t.slice(0, -1);
    return `${t}.`;
  };
  // Parte el texto de la cabecera en renglones que quepan en el ancho de su celda
  const renglones = (valor, ancho) => {
    const palabras = limpiar(valor).split(" ");
    const lineas = [];
    let actual = "";
    for (const palabra of palabras) {
      const prueba = actual ? `${actual} ${palabra}` : palabra;
      if (negrita.widthOfTextAtSize(prueba, TAMANO_CABECERA) <= ancho - 2 || !actual) actual = prueba;
      else {
        lineas.push(actual);
        actual = palabra;
      }
    }
    if (actual) lineas.push(actual);
    return lineas;
  };

  const dibujarCabeceraPagina = () => {
    pagina = pdfDoc.addPage(A4_HORIZONTAL);
    numeroPagina += 1;
    y = altoPagina - MARGEN - 6;
    texto("Formato 14.1- Registro de Ventas e Ingresos", MARGEN, y, { size: 8, font: negrita });
    texto(`PAG.   ${numeroPagina}`, anchoPagina - MARGEN - 60, y, { size: 8, font: negrita });
    y -= 11;
    texto("Periodo:", MARGEN, y, { size: 7, font: negrita });
    texto(libro.nombrePeriodo, MARGEN + 55, y, { size: 7, font: negrita });
    texto("CTLIBR14", anchoPagina - MARGEN - 60, y, { size: 7, font: negrita });
    y -= 10;
    texto("RUC:", MARGEN, y, { size: 7, font: negrita });
    texto(empresa.ruc || "", MARGEN + 55, y, { size: 7, font: negrita });
    y -= 10;
    texto("Razón Social:", MARGEN, y, { size: 7, font: negrita });
    texto(empresa.razonSocial || "", MARGEN + 55, y, { size: 7, font: negrita });
    y -= 10;
    texto("Expresado en:", MARGEN, y, { size: 7, font: negrita });
    texto("SOLES", MARGEN + 55, y, { size: 7, font: negrita });
    y -= 10;

    // Cabecera de columnas en tres niveles
    const yTope = y;
    for (const [c0, c1, n0, n1, titulo] of CABECERA) {
      const x = xCol[c0];
      const ancho = xCol[c1 + 1] - x;
      const yArriba = yTope - n0 * ALTO_NIVEL;
      const alto = (n1 - n0 + 1) * ALTO_NIVEL;
      pagina.drawRectangle({ x, y: yArriba - alto, width: ancho, height: alto, borderColor: NEGRO, borderWidth: 0.4 });
      const lineas = renglones(titulo, ancho);
      const altoTexto = lineas.length * (TAMANO_CABECERA + 0.8);
      let yy = yArriba - (alto - altoTexto) / 2 - TAMANO_CABECERA;
      for (const linea of lineas) {
        texto(linea, x, yy, { size: TAMANO_CABECERA, font: negrita, alinear: "centro", ancho });
        yy -= TAMANO_CABECERA + 0.8;
      }
    }
    y = yTope - ALTO_NIVEL * 3 - 8;
  };

  const celdasDe = (f) => [
    f.cuo, f.fechaEmision, f.fechaVencimiento, f.tipoDoc, f.serie, f.numero, f.tipoDocCliente, f.nroDocCliente, f.razonSocial,
    montoLibro(f.exportacion), montoLibro(f.baseGravada), montoLibro(f.exonerada), montoLibro(f.inafecta), montoLibro(f.igv), montoLibro(f.otrosTributos), montoLibro(f.total),
    f.tipoCambio ? Number(f.tipoCambio).toFixed(4) : "", f.referencia.fecha || "", f.referencia.tipo, f.referencia.serie, f.referencia.numero, montoLibro(f.porcentajeIgv),
  ];
  // Columnas de importes (alineadas a la derecha)
  const ALINEA_DER = new Set([9, 10, 11, 12, 13, 14, 15, 16, 21]);

  dibujarCabeceraPagina();
  for (const f of libro.filas) {
    if (y - ALTO_FILA < MARGEN + 4) dibujarCabeceraPagina();
    celdasDe(f).forEach((valor, i) => {
      const der = ALINEA_DER.has(i);
      texto(ajustar(valor, anchos[i] - 3), xCol[i] + (der ? 0 : 1.5), y, { alinear: der ? "der" : "izq", ancho: anchos[i] - 1.5 });
    });
    y -= ALTO_FILA;
  }

  // Totales: TOTAL GENERAL y TOTAL I.G.V. por tasa (si no caben, pasan a una página nueva con su cabecera)
  const alto = (2 + libro.porTasa.length) * ALTO_FILA + 14;
  if (y - alto < MARGEN) dibujarCabeceraPagina();
  y -= 6;
  const total = (etiqueta, valores) => {
    texto(etiqueta, xCol[8], y, { font: negrita, size: 6, alinear: "der", ancho: anchos[8] - 4 });
    Object.entries(valores).forEach(([col, valor]) => texto(montoLibro(valor), xCol[col], y, { font: negrita, size: 6, alinear: "der", ancho: anchos[col] - 1.5 }));
    y -= ALTO_FILA + 1;
  };
  const t = libro.totales;
  total("TOTAL GENERAL :", { 9: t.exportacion, 10: t.baseGravada, 11: t.exonerada, 12: t.inafecta, 13: t.igv, 14: t.otrosTributos, 15: t.total });
  y -= 4;
  for (const g of libro.porTasa) total(`TOTAL I.G.V. ${g.tasa}`, { 10: g.baseGravada, 13: g.igv, 15: g.total });

  return new Blob([await pdfDoc.save()], { type: "application/pdf" });
}
