/**
 * SolicitudPrestamoPersonalPDF.js
 *
 * Impresión de la SOLICITUD DE PRÉSTAMO AL PERSONAL con el formato de la hoja que firma el trabajador: logo de la empresa,
 * datos de la solicitud, detalle del préstamo, motivo, texto de aceptación de la política, firma con huella y, en una segunda
 * hoja, el CRONOGRAMA DE PAGOS (cuota, fecha de vencimiento, saldo inicial, amortización y saldo final).
 * Se genera al momento para imprimir; lo que se guarda en el sistema es el escaneo firmado (campo urlSolicitudFirmadaPdf).
 * Usa pdf-lib y los mismos helpers de logo y texto que los comprobantes y la guía de remisión.
 */

import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { limpiar, formatearFecha, incrustarLogo } from "../preFactura/ComprobanteElectronicoPDF";

const A4 = [595.28, 841.89];
const MARGEN = 50;
const AZUL = rgb(0.16, 0.22, 0.5);
const NEGRO = rgb(0, 0, 0);
const GRIS = rgb(0.35, 0.35, 0.35);
const GRIS_CLARO = rgb(0.93, 0.94, 0.97);
const BLANCO = rgb(1, 1, 1);

const PERIODICIDAD = { 7: "semanal", 15: "quincenal", 30: "mensual" };

// Plazo de reembolso en meses comerciales (30 días) que cubre el cronograma, que es como lo fija la política (máximo 4 meses)
const plazoEnMeses = (numeroCuotas, periodicidadDias) => Math.max(1, Math.ceil((Number(numeroCuotas) * Number(periodicidadDias)) / 30));
const dinero = (valor) => Number(valor || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * @param {{ prestamo: Object, empresa: Object }} datos - prestamo con personal, moneda y cuotas; empresa con id y logo
 * @returns {Promise<Blob>} PDF listo para visualizar e imprimir
 */
export async function generarPDFSolicitudPrestamoPersonal({ prestamo, empresa }) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const [ANCHO, ALTO] = A4;
  const anchoUtil = ANCHO - MARGEN * 2;
  const personal = prestamo.personal || {};
  const nombre = `${personal.nombres || ""} ${personal.apellidos || ""}`.trim();
  const simbolo = prestamo.moneda?.simbolo || "";
  const cuotas = [...(prestamo.cuotas || [])].sort((a, b) => Number(a.numeroCuota) - Number(b.numeroCuota));

  let page = pdfDoc.addPage(A4);
  let y = ALTO - MARGEN;

  const texto = (valor, x, yy, { size = 10, fuente = font, color = NEGRO, ancho } = {}) => {
    // Si no cabe en el ancho dado se recorta (una línea): los textos largos de varias líneas se parten aparte
    let t = limpiar(valor);
    if (ancho) while (t.length > 1 && fuente.widthOfTextAtSize(t, size) > ancho) t = t.slice(0, -1);
    page.drawText(t, { x, y: yy, size, font: fuente, color });
  };
  const textoDerecha = (valor, xDerecha, yy, opciones = {}) => {
    const t = limpiar(valor);
    const fuente = opciones.fuente || font;
    texto(t, xDerecha - fuente.widthOfTextAtSize(t, opciones.size || 10), yy, opciones);
  };
  const textoCentrado = (valor, xCentro, yy, opciones = {}) => {
    const t = limpiar(valor);
    const fuente = opciones.fuente || font;
    texto(t, xCentro - fuente.widthOfTextAtSize(t, opciones.size || 10) / 2, yy, opciones);
  };

  const logo = await incrustarLogo(pdfDoc, empresa);
  const dibujarLogo = () => {
    if (!logo) return;
    const escala = Math.min(150 / logo.width, 60 / logo.height);
    page.drawImage(logo, { x: MARGEN, y: y - logo.height * escala, width: logo.width * escala, height: logo.height * escala });
  };

  // ════════════════════════════════════════════════════════════
  // HOJA 1: solicitud (formato de la hoja que firma el trabajador)
  // ════════════════════════════════════════════════════════════
  dibujarLogo();
  y -= 95;
  const titulo = "SOLICITUD DE PRESTAMO AL PERSONAL";
  textoCentrado(titulo, ANCHO / 2, y, { size: 15, fuente: bold, color: AZUL });
  y -= 30;

  // Banda azul con el título de cada sección (como la hoja original)
  const banda = (nombreSeccion) => {
    texto(nombreSeccion, MARGEN, y, { size: 8.5, fuente: bold });
    y -= 4;
    page.drawRectangle({ x: MARGEN, y: y - 12, width: anchoUtil, height: 12, color: AZUL });
    y -= 30;
  };
  const fila = (etiqueta, valor) => {
    texto(etiqueta, MARGEN + 6, y, { size: 9, fuente: bold, color: GRIS });
    texto(valor, MARGEN + 210, y, { size: 11, fuente: bold, ancho: anchoUtil - 220 });
    page.drawLine({ start: { x: MARGEN + 210, y: y - 3 }, end: { x: MARGEN + anchoUtil, y: y - 3 }, thickness: 0.4, color: rgb(0.8, 0.8, 0.8) });
    y -= 22;
  };

  banda("SOLICITUD");
  // Préstamo nuevo: la fecha en que se registra la solicitud. Regularización de un préstamo de 2025 (saldo inicial): la solicitud se
  // regulariza con fecha un día ANTES del desembolso original, que es cuando el trabajador lo habría pedido.
  const fechaSolicitud = (() => {
    if (prestamo.esSaldoInicial && prestamo.fechaDesembolso) {
      const d = new Date(prestamo.fechaDesembolso);
      d.setDate(d.getDate() - 1);
      return d;
    }
    return prestamo.creadoEn || new Date();
  })();
  fila("FECHA DE SOLICITUD:", formatearFecha(fechaSolicitud));
  fila("NOMBRE EMPLEADO:", nombre.toUpperCase());
  fila("FECHA DE INGRESO:", personal.fechaIngreso ? formatearFecha(personal.fechaIngreso) : "-");
  fila("DNI:", personal.numeroDocumento || "-");
  y -= 8;

  const meses = plazoEnMeses(prestamo.numeroCuotas, prestamo.periodicidadDias);
  const periodicidad = PERIODICIDAD[Number(prestamo.periodicidadDias)] || `cada ${prestamo.periodicidadDias} dias`;
  banda("DETALLES PRESTAMO");
  fila("MONTO SOLICITADO:", `${simbolo} ${dinero(prestamo.montoPrestamo)}`);
  fila("TIPO DESCUENTO (MES/QUINCENA):", `${periodicidad} - ${prestamo.numeroCuotas} cuota(s)`.toUpperCase());
  fila("PLAZO REEMBOLSO (MAXIMO 04 MESES):", `${meses} ${meses === 1 ? "mes" : "meses"}`.toUpperCase());
  y -= 12;

  texto("MOTIVO DEL PRESTAMO", MARGEN, y, { size: 10, fuente: bold, color: AZUL });
  y -= 6;
  page.drawLine({ start: { x: MARGEN, y }, end: { x: MARGEN + anchoUtil, y }, thickness: 0.6, color: AZUL });
  y -= 22;
  // El motivo puede ocupar varias líneas: se parte por palabras al ancho útil
  const palabras = limpiar(prestamo.motivo || "").split(/\s+/).filter(Boolean);
  let linea = "";
  const lineasMotivo = [];
  palabras.forEach((p) => {
    const prueba = linea ? `${linea} ${p}` : p;
    if (font.widthOfTextAtSize(prueba, 11) > anchoUtil - 10 && linea) {
      lineasMotivo.push(linea);
      linea = p;
    } else {
      linea = prueba;
    }
  });
  if (linea) lineasMotivo.push(linea);
  (lineasMotivo.length ? lineasMotivo : ["-"]).slice(0, 5).forEach((l) => {
    texto(l, MARGEN + 6, y, { size: 11 });
    y -= 16;
  });

  // Texto de aceptación de la política y firma
  y = Math.min(y - 70, 260);
  [
    "Entiendo y acepto los terminos y condiciones establecidos en la Politica de Prestamos al Personal.",
    "Comprendo que los fondos del prestamo seran descontados automaticamente de mi salario segun lo acordado.",
  ].forEach((l) => {
    texto(l, MARGEN, y, { size: 8.5, fuente: bold, ancho: anchoUtil });
    y -= 12;
  });

  y -= 70;
  page.drawLine({ start: { x: MARGEN + 20, y }, end: { x: MARGEN + 290, y }, thickness: 0.8, color: NEGRO });
  texto(nombre, MARGEN + 20, y - 14, { size: 10, ancho: 270 });
  // Recuadro para la huella digital
  page.drawRectangle({ x: MARGEN + 340, y: y - 30, width: 70, height: 85, borderColor: GRIS, borderWidth: 0.6 });
  texto("HUELLA", MARGEN + 360, y - 42, { size: 8, fuente: bold, color: GRIS });
  texto(limpiar(prestamo.numeroPrestamo || ""), MARGEN, 40, { size: 8, color: GRIS });

  // ════════════════════════════════════════════════════════════
  // HOJA 2: cronograma de pagos
  // ════════════════════════════════════════════════════════════
  if (cuotas.length > 0) {
    page = pdfDoc.addPage(A4);
    y = ALTO - MARGEN;
    dibujarLogo();
    y -= 85;
    textoCentrado("CRONOGRAMA DE PAGOS", ANCHO / 2, y, { size: 14, fuente: bold, color: AZUL });
    y -= 18;
    textoCentrado(`${nombre.toUpperCase()} - ${personal.numeroDocumento || ""}`, ANCHO / 2, y, { size: 10, fuente: bold });
    y -= 26;

    // Cuadro resumen del crédito (a la izquierda), como la hoja de cálculo que se usaba antes
    const total = Math.round(cuotas.reduce((s, c) => s + Number(c.montoCuota), 0) * 100) / 100;
    const cuotasIguales = cuotas.slice(0, -1).every((c) => Math.abs(Number(c.montoCuota) - Number(cuotas[0].montoCuota)) < 0.01);
    const esSaldoInicial = Boolean(prestamo.esSaldoInicial);
    const resumen = [
      ["Modalidad", esSaldoInicial ? "Prestamo (saldo inicial)" : "Prestamo"],
      ["Importe", `${simbolo} ${dinero(esSaldoInicial ? total : prestamo.montoPrestamo)}`],
      ["Plazo (meses)", String(meses)],
      ["Periodicidad", periodicidad.charAt(0).toUpperCase() + periodicidad.slice(1)],
      ["Fecha desembolso", prestamo.fechaDesembolso && !esSaldoInicial ? formatearFecha(prestamo.fechaDesembolso) : "Por definir"],
      ["Fecha final", formatearFecha(cuotas[cuotas.length - 1].fechaVencimiento)],
      [`Cuota ${periodicidad}`, cuotasIguales ? `${simbolo} ${dinero(cuotas[0].montoCuota)}` : "Variable"],
    ];
    const altoFila = 15;
    const anchoResumen = 230;
    page.drawRectangle({ x: MARGEN, y: y - 4 - altoFila, width: anchoResumen, height: altoFila + 4, color: AZUL });
    textoCentrado("CREDITO", MARGEN + anchoResumen / 2, y - 12, { size: 10, fuente: bold, color: BLANCO });
    y -= altoFila + 4;
    resumen.forEach(([etiqueta, valor], i) => {
      if (i % 2 === 0) page.drawRectangle({ x: MARGEN, y: y - altoFila, width: anchoResumen, height: altoFila, color: GRIS_CLARO });
      texto(etiqueta, MARGEN + 6, y - 11, { size: 9, fuente: bold, color: GRIS });
      textoDerecha(valor, MARGEN + anchoResumen - 6, y - 11, { size: 9.5, fuente: bold });
      y -= altoFila;
    });
    y -= 22;

    // Tabla de cuotas: N°, fecha, saldo inicial, amortización y saldo final (con paginación si el cronograma es largo)
    const columnas = [
      { titulo: "N°", ancho: 40, centro: true },
      { titulo: "FECHA", ancho: 110, centro: true },
      { titulo: "SALDO INICIAL", ancho: 120 },
      { titulo: "AMORTIZACION", ancho: 120 },
      { titulo: "SALDO FINAL", ancho: 105 },
    ];
    const anchoTabla = columnas.reduce((s, c) => s + c.ancho, 0);
    const xTabla = MARGEN + (anchoUtil - anchoTabla) / 2;
    const altoCelda = 16;
    const cabecera = () => {
      page.drawRectangle({ x: xTabla, y: y - altoCelda, width: anchoTabla, height: altoCelda, color: AZUL });
      let x = xTabla;
      columnas.forEach((c) => {
        textoCentrado(c.titulo, x + c.ancho / 2, y - 11.5, { size: 8.5, fuente: bold, color: BLANCO });
        x += c.ancho;
      });
      y -= altoCelda;
    };
    const filaTabla = (celdas, i, { negrita = false, relleno = null } = {}) => {
      if (y - altoCelda < MARGEN + 20) {
        page = pdfDoc.addPage(A4);
        y = ALTO - MARGEN;
        cabecera();
      }
      const colorFondo = relleno || (i % 2 === 0 ? GRIS_CLARO : null);
      if (colorFondo) page.drawRectangle({ x: xTabla, y: y - altoCelda, width: anchoTabla, height: altoCelda, color: colorFondo });
      let x = xTabla;
      columnas.forEach((c, k) => {
        const opciones = { size: 9, fuente: negrita ? bold : font };
        if (c.centro) textoCentrado(celdas[k], x + c.ancho / 2, y - 11.5, opciones);
        else textoDerecha(celdas[k], x + c.ancho - 10, y - 11.5, opciones);
        x += c.ancho;
      });
      page.drawLine({ start: { x: xTabla, y: y - altoCelda }, end: { x: xTabla + anchoTabla, y: y - altoCelda }, thickness: 0.3, color: rgb(0.75, 0.75, 0.75) });
      y -= altoCelda;
    };

    cabecera();
    let saldo = total;
    let indice = 0;
    // Un préstamo nuevo ya desembolsado muestra la fila 0 con la fecha y el monto entregado; un saldo inicial arranca en su primera cuota
    if (prestamo.fechaDesembolso && !esSaldoInicial) {
      filaTabla(["0", formatearFecha(prestamo.fechaDesembolso), dinero(total), "-", dinero(total)], indice);
      indice += 1;
    }
    cuotas.forEach((c) => {
      const amortizacion = Number(c.montoCuota);
      const saldoFinal = Math.max(0, Math.round((saldo - amortizacion) * 100) / 100);
      filaTabla([String(c.numeroCuota), formatearFecha(c.fechaVencimiento), dinero(saldo), dinero(amortizacion), saldoFinal > 0 ? dinero(saldoFinal) : "-"], indice);
      saldo = saldoFinal;
      indice += 1;
    });
    filaTabla(["", "TOTAL", "", dinero(total), ""], 1, { negrita: true, relleno: rgb(0.85, 0.87, 0.95) });
    texto(limpiar(prestamo.numeroPrestamo || ""), MARGEN, 40, { size: 8, color: GRIS });
  }

  return new Blob([await pdfDoc.save()], { type: "application/pdf" });
}
