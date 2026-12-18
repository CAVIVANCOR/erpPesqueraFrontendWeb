// generarEstadoGyPPDF.js
// ESTADO DE GANANCIAS Y PERDIDAS (por función) en PDF vertical, con el formato del estado que presenta la empresa: encabezado centrado,
// tabla de tres columnas (concepto, anexo, importe) con líneas por fila, subtotales en negrita con "S/." y resultado final resaltado.
// Los montos salen de estadoGyPFuncion.js (los mismos que usa el Excel).
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { armarEstadoGyPFuncion, fechaCorteEstado, montoEstado, expresadoEn } from "./estadoGyPFuncion";

const NEGRO = rgb(0, 0, 0);
const CELESTE = rgb(0.86, 0.92, 0.97);
const ALTO_FILA = 17;

export async function generarEstadoGyPPDF(data) {
  const { empresa, periodo, moneda, cuentasTodas, cuentas, rangoFechas } = data;
  const lineas = armarEstadoGyPFuncion(cuentasTodas || cuentas || []);

  const pdfDoc = await PDFDocument.create();
  const negrita = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const normal = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const anchoPagina = 595.28;
  const altoPagina = 841.89;
  const margen = 45;
  const anchoUtil = anchoPagina - margen * 2;
  const anchos = { concepto: anchoUtil * 0.56, anexo: anchoUtil * 0.16, importe: anchoUtil * 0.28 };
  const xAnexo = margen + anchos.concepto;
  const xImporte = xAnexo + anchos.anexo;

  const pagina = pdfDoc.addPage([anchoPagina, altoPagina]);
  const centrado = (texto, y, size, font) =>
    pagina.drawText(texto, { x: (anchoPagina - font.widthOfTextAtSize(texto, size)) / 2, y, size, font, color: NEGRO });

  let y = altoPagina - 55;
  centrado(String(empresa?.razonSocial || "").toUpperCase(), y, 11, negrita);
  y -= 16;
  centrado(`RUC ${empresa?.ruc || ""}`, y, 10, normal);
  y -= 22;
  centrado("ESTADO DE GANANCIAS Y PERDIDAS", y, 10.5, negrita);
  y -= 16;
  centrado(fechaCorteEstado(periodo, rangoFechas), y, 10, normal);
  y -= 15;
  centrado(expresadoEn(moneda), y, 9.5, normal);
  y -= 30;

  // Encabezado de la columna de importes ("S/.")
  pagina.drawText("S/.", { x: xImporte + 6, y: y + 9, size: 10, font: negrita, color: NEGRO });

  const celda = (x, ancho, yFila) =>
    pagina.drawRectangle({ x, y: yFila, width: ancho, height: ALTO_FILA, borderColor: NEGRO, borderWidth: 0.6 });

  for (const l of lineas) {
    const yFila = y - ALTO_FILA + 4;
    const esTotal = l.tipo === "total";
    celda(margen, anchos.concepto, yFila);
    celda(xAnexo, anchos.anexo, yFila);
    if (l.resaltar) pagina.drawRectangle({ x: xImporte, y: yFila, width: anchos.importe, height: ALTO_FILA, color: CELESTE, borderColor: NEGRO, borderWidth: 0.6 });
    else celda(xImporte, anchos.importe, yFila);

    if (l.etiqueta) {
      const font = esTotal || l.tipo === "titulo" ? negrita : normal;
      // Los subtotales van sangrados hacia el centro, como en el estado de la empresa
      const x = esTotal ? margen + anchos.concepto * 0.22 : margen + 4;
      pagina.drawText(l.etiqueta, { x, y: yFila + 5, size: 9.5, font, color: NEGRO });
    }
    if (l.anexo) pagina.drawText(l.anexo, { x: xAnexo + 8, y: yFila + 5, size: 9, font: normal, color: NEGRO });
    if (l.monto !== undefined && l.monto !== null) {
      const font = esTotal ? negrita : normal;
      const texto = montoEstado(l.monto);
      pagina.drawText(texto, { x: xImporte + anchos.importe - 6 - font.widthOfTextAtSize(texto, 9.5), y: yFila + 5, size: 9.5, font, color: NEGRO });
      if (esTotal) pagina.drawText("S/.", { x: xImporte + 6, y: yFila + 5, size: 9.5, font: negrita, color: NEGRO });
    }
    y -= ALTO_FILA;
  }

  return new Blob([await pdfDoc.save()], { type: "application/pdf" });
}
