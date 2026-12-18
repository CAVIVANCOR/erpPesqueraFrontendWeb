// generarRegistroComprasPDF.js
// REGISTRO DE COMPRAS - FORMATO 8.1 (libro oficial que se entrega a SUNAT), en PDF horizontal. Misma estructura que el libro impreso:
// encabezado del contribuyente en cada página con su número (PAG. n), cabecera de columnas en tres niveles, una fila por comprobante,
// TOTAL SUBDIARIO, TOTAL GENERAL y TOTAL I.G.V. por tasa. Los datos salen de registroComprasOficial.js (los mismos que usa el Excel).
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { limpiar } from "../../preFactura/ComprobanteElectronicoPDF";
import { armarRegistroComprasOficial, celdasFila, CABECERA_COMPRAS, COLUMNAS_IMPORTE, SUBDIARIO_COMPRAS, montoLibro } from "./registroComprasOficial";

const A4_HORIZONTAL = [841.89, 595.28];
const MARGEN = 8;
const NEGRO = rgb(0, 0, 0);
const ALTO_FILA = 9;
const TAMANO = 5;
const TAMANO_CABECERA = 3.9;
const ALTO_NIVEL = 12;

// Ancho relativo de las 31 columnas; se escalan al ancho útil de la página
const RELATIVOS = [38, 40, 40, 16, 36, 26, 26, 14, 52, 90, 42, 38, 40, 40, 34, 34, 40, 26, 28, 28, 46, 32, 28, 28, 28, 40, 16, 26, 32, 14, 22];
const ALINEA_DER = new Set(COLUMNAS_IMPORTE);

export async function generarRegistroComprasPDF(data) {
  const { empresa, periodo, ordenesCompra } = data;
  const libro = armarRegistroComprasOficial(ordenesCompra, periodo);

  const pdfDoc = await PDFDocument.create();
  const fuente = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const negrita = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const [anchoPagina, altoPagina] = A4_HORIZONTAL;
  const escala = (anchoPagina - MARGEN * 2) / RELATIVOS.reduce((s, w) => s + w, 0);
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
  // Recorta el texto con punto final si no cabe en la columna
  const ajustar = (valor, ancho, size = TAMANO, font = fuente) => {
    let t = limpiar(valor);
    if (font.widthOfTextAtSize(t, size) <= ancho) return t;
    while (t.length > 1 && font.widthOfTextAtSize(`${t}.`, size) > ancho) t = t.slice(0, -1);
    return `${t}.`;
  };
  // Parte el texto de la cabecera en renglones que quepan en el ancho de su celda
  const renglones = (valor, ancho) => {
    const lineas = [];
    let actual = "";
    for (const palabra of limpiar(valor).split(" ")) {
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
    texto("Formato 8.1 - Registro de Compras", MARGEN, y, { size: 8, font: negrita });
    texto(`PAG.   ${numeroPagina}`, anchoPagina - MARGEN - 60, y, { size: 8, font: negrita });
    y -= 11;
    texto("Periodo:", MARGEN, y, { size: 7, font: negrita });
    texto(libro.nombrePeriodo, MARGEN + 55, y, { size: 7, font: negrita });
    texto("CTLIBR08", anchoPagina - MARGEN - 60, y, { size: 7, font: negrita });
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
    for (const [c0, c1, n0, n1, titulo] of CABECERA_COMPRAS) {
      const x = xCol[c0];
      const ancho = xCol[c1 + 1] - x;
      const yArriba = yTope - n0 * ALTO_NIVEL;
      const alto = (n1 - n0 + 1) * ALTO_NIVEL;
      pagina.drawRectangle({ x, y: yArriba - alto, width: ancho, height: alto, borderColor: NEGRO, borderWidth: 0.4 });
      const lineas = renglones(titulo, ancho);
      const altoTexto = lineas.length * (TAMANO_CABECERA + 0.7);
      let yy = yArriba - (alto - altoTexto) / 2 - TAMANO_CABECERA;
      for (const linea of lineas) {
        texto(linea, x, yy, { size: TAMANO_CABECERA, font: negrita, alinear: "centro", ancho });
        yy -= TAMANO_CABECERA + 0.7;
      }
    }
    y = yTope - ALTO_NIVEL * 3 - 8;
  };

  // Línea de totales: etiqueta a partir de la columna indicada y los importes en sus columnas
  const lineaTotal = (etiqueta, columnaEtiqueta, valores) => {
    texto(etiqueta, xCol[columnaEtiqueta], y, { font: negrita, size: 5.6 });
    Object.entries(valores).forEach(([col, valor]) =>
      texto(montoLibro(valor), xCol[col], y, { font: negrita, size: 5.6, alinear: "der", ancho: anchos[col] - 1.5 }),
    );
    y -= ALTO_FILA + 1;
  };
  const t = libro.totales;
  const columnasTotal = { 10: t.baseGravada, 11: t.igv, 12: 0, 13: 0, 14: 0, 15: 0, 16: t.noGravado, 17: t.isc, 18: t.icbper, 19: t.otrosTributos, 20: t.total };

  dibujarCabeceraPagina();
  texto(`SUBDIARIO - ${SUBDIARIO_COMPRAS}`, MARGEN, y, { font: negrita, size: 5.6 });
  y -= ALTO_FILA + 1;
  for (const f of libro.filas) {
    if (y - ALTO_FILA < MARGEN + 4) dibujarCabeceraPagina();
    celdasFila(f).forEach((valor, i) => {
      const der = ALINEA_DER.has(i);
      texto(ajustar(valor, anchos[i] - 3), xCol[i] + (der ? 0 : 1.2), y, { alinear: der ? "der" : "izq", ancho: anchos[i] - 1.5 });
    });
    y -= ALTO_FILA;
  }

  // Totales del libro: TOTAL SUBDIARIO, TOTAL GENERAL y TOTAL I.G.V. por tasa (si no caben, pasan a una página nueva con su cabecera)
  if (y - (4 + libro.porTasa.length) * (ALTO_FILA + 1) - 12 < MARGEN) dibujarCabeceraPagina();
  y -= 4;
  lineaTotal("TOTAL SUBDIARIO", 3, columnasTotal);
  y -= 3;
  lineaTotal("TOTAL GENERAL", 3, columnasTotal);
  y -= 3;
  for (const g of libro.porTasa) lineaTotal(`TOTAL I.G.V. ${g.tasa}%`, 2, { 10: g.baseGravada, 11: g.igv, 20: g.total });

  // Resumen final del subdiario, en hoja aparte con su cabecera como en el libro impreso
  dibujarCabeceraPagina();
  lineaTotal(`TOTAL SUBDIARIO ${SUBDIARIO_COMPRAS}`, 0, columnasTotal);
  y -= 6;
  lineaTotal("TOTAL GENERAL SUBDIARIO 11:", 3, columnasTotal);

  return new Blob([await pdfDoc.save()], { type: "application/pdf" });
}
