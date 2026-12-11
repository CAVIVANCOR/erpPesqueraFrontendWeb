/**
 * generarReporteTablasPDF.js
 * Generador genérico de reportes en tablas (A4 horizontal) para los reportes de la novedad de pesca consumo: resumen, distribución,
 * comisiones, reporte de pesca y consolidado. Cada reporte solo define sus secciones (ver reportesNovedadConsumo.js).
 *
 * data = { titulo, subtitulo, empresa, secciones: [{ titulo, columnas: [{ titulo, ancho, alinear }], filas: [[...]], totales: [...] }] }
 *  - ancho: peso relativo de la columna; alinear: "izq" (por defecto) | "der" | "centro".
 *  - Un importe negativo (texto que empieza con "-") se imprime en rojo.
 */
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { limpiar, incrustarLogo } from "../../preFactura/ComprobanteElectronicoPDF";

const A4_H = [841.89, 595.28];
const M = 30;
const NEGRO = rgb(0, 0, 0);
const GRIS = rgb(0.4, 0.4, 0.4);
const ROJO = rgb(0.78, 0, 0);
const BANDA = rgb(0.86, 0.86, 0.86);
const CELESTE = rgb(0.78, 0.89, 0.96);
const ALTO_FILA = 13;

export async function generarReporteTablasPDF(data) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const logo = await incrustarLogo(pdfDoc, data.empresa);
  const ancho = A4_H[0] - M * 2;

  let page = null;
  let y = 0;

  const texto = (valor, x, yy, { size = 7.5, negrita = false, color = NEGRO } = {}) => page.drawText(limpiar(valor), { x, y: yy, size, font: negrita ? bold : font, color });
  // Recorta el texto con "..." para que nunca se salga de su columna
  const ajustar = (valor, f, size, maximo) => {
    let t = limpiar(valor);
    if (f.widthOfTextAtSize(t, size) <= maximo) return t;
    while (t.length > 1 && f.widthOfTextAtSize(`${t}...`, size) > maximo) t = t.slice(0, -1);
    return `${t}...`;
  };

  const nuevaPagina = () => {
    page = pdfDoc.addPage(A4_H);
    y = A4_H[1] - M;
    if (logo) {
      const d = logo.size();
      const escala = Math.min(90 / d.width, 34 / d.height);
      page.drawImage(logo, { x: M, y: y - d.height * escala, width: d.width * escala, height: d.height * escala });
    }
    texto(data.empresa?.razonSocial || "", M + 100, y - 10, { size: 10, negrita: true });
    texto(data.empresa?.ruc ? `RUC ${data.empresa.ruc}` : "", M + 100, y - 22, { size: 8, color: GRIS });
    page.drawText(limpiar(data.titulo), { x: M + ancho - bold.widthOfTextAtSize(limpiar(data.titulo), 12), y: y - 12, size: 12, font: bold });
    if (data.subtitulo) page.drawText(limpiar(data.subtitulo), { x: M + ancho - font.widthOfTextAtSize(limpiar(data.subtitulo), 8), y: y - 25, size: 8, font, color: GRIS });
    y -= 46;
  };
  nuevaPagina();

  for (const seccion of data.secciones) {
    const pesos = seccion.columnas.reduce((s, c) => s + (c.ancho || 1), 0);
    const anchos = seccion.columnas.map((c) => ((c.ancho || 1) / pesos) * ancho);
    // Posición X de cada columna (acumulando el ancho de las anteriores)
    const xs = [];
    anchos.reduce((acumulado, a) => {
      xs.push(acumulado);
      return acumulado + a;
    }, M);
    const dibujarFila = (celdas, { negrita = false, fondo = null } = {}) => {
      if (fondo) page.drawRectangle({ x: M, y: y - ALTO_FILA + 3, width: ancho, height: ALTO_FILA, color: fondo });
      celdas.forEach((c, i) => {
        const columna = seccion.columnas[i];
        const f = negrita ? bold : font;
        const t = ajustar(c ?? "", f, 7.5, anchos[i] - 6);
        const w = f.widthOfTextAtSize(t, 7.5);
        const x = columna.alinear === "der" ? xs[i] + anchos[i] - 3 - w : columna.alinear === "centro" ? xs[i] + (anchos[i] - w) / 2 : xs[i] + 3;
        page.drawText(t, { x, y: y - 6, size: 7.5, font: f, color: String(c).startsWith("-") && /\d/.test(String(c)) ? ROJO : NEGRO });
      });
      y -= ALTO_FILA;
    };
    const cabecera = () => dibujarFila(seccion.columnas.map((c) => c.titulo), { negrita: true, fondo: CELESTE });

    if (y - 60 < M) nuevaPagina();
    page.drawRectangle({ x: M, y: y - 13, width: ancho, height: 15, color: BANDA });
    texto(seccion.titulo, M + 4, y - 8, { size: 9, negrita: true });
    y -= 20;
    cabecera();
    for (const fila of seccion.filas) {
      if (y - ALTO_FILA < M + 15) {
        nuevaPagina();
        cabecera();
      }
      dibujarFila(fila);
    }
    if (seccion.filas.length === 0) {
      texto("Sin registros", M + 4, y - 6, { color: GRIS });
      y -= ALTO_FILA;
    }
    if (seccion.totales) {
      if (y - ALTO_FILA < M + 15) nuevaPagina();
      dibujarFila(seccion.totales, { negrita: true, fondo: BANDA });
    }
    y -= 14;
  }

  const paginas = pdfDoc.getPages();
  paginas.forEach((p, i) => p.drawText(`Página ${i + 1} de ${paginas.length}`, { x: A4_H[0] - M - 70, y: 16, size: 7.5, font, color: GRIS }));
  return new Blob([await pdfDoc.save()], { type: "application/pdf" });
}
