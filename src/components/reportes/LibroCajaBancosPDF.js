// src/components/reportes/LibroCajaBancosPDF.js
// Libro de Caja y Bancos en PDF horizontal: Formato 1.1 "Detalle de los Movimientos del Efectivo" y Formato 1.2 "Detalle de los Movimientos de la Cuenta Corriente".
// Los datos vienen de GET /contabilidad/libro-caja-bancos (ver libroCajaBancos.service.js); este archivo solo los dibuja. El Excel (LibroCajaBancosExcel.js) usa los mismos datos.
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { formatearNumero } from "../../utils/utils.js";

// La fuente estándar del PDF (WinAnsi) no admite saltos de línea, tabulaciones ni caracteres fuera de su juego: se reemplazan por un espacio
const limpiar = (texto) =>
  String(texto ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");

// Las fechas están guardadas a medianoche de Perú (05:00 UTC): el día es el de la fecha UTC
export const fechaCorta = (valor) => {
  if (!valor) return "";
  const d = new Date(valor);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCFullYear()).slice(2)}`;
};

// Columnas de cada formato. `arriba` y `abajo` son las dos líneas del título de la columna; las columnas con `grupo` van bajo un título común.
// El 1.2 agrega MEDIO PAGO y APELLIDOS/NOMBRES RAZON SOCIAL. Los anchos suman el ancho útil (801.89).
export const COLUMNAS_POR_FORMATO = {
  "1.1": [
    { clave: "numeroRegistro", ancho: 70, arriba: "NUMERO", abajo: "REGISTRO" },
    { clave: "fechaOperacion", ancho: 46, arriba: "FECHA", abajo: "OPERACION" },
    { clave: "descripcion", ancho: 184, arriba: "DESCRIPCION", abajo: "OPERACION" },
    { clave: "tipoDocumento", ancho: 24, abajo: "TD", grupo: "DOCUMENTO TRANSACCION" },
    { clave: "numeroDocumento", ancho: 68, abajo: "NUMERO", grupo: "DOCUMENTO TRANSACCION" },
    { clave: "fechaDocumento", ancho: 40, abajo: "FECHA", grupo: "DOCUMENTO TRANSACCION" },
    { clave: "moneda", ancho: 22, arriba: "MON" },
    { clave: "cuentaAsociadaCodigo", ancho: 46, abajo: "CODIGO", grupo: "CUENTA CONTABLE ASOCIADA" },
    { clave: "cuentaAsociadaNombre", ancho: 138, abajo: "DENOMINACION", grupo: "CUENTA CONTABLE ASOCIADA" },
    { clave: "deudor", ancho: 54, abajo: "DEUDOR", grupo: "SALDOS Y MOVIMIENTOS", derecha: true },
    { clave: "acreedor", ancho: 54, abajo: "ACREEDOR", grupo: "SALDOS Y MOVIMIENTOS", derecha: true },
    { clave: "saldo", ancho: 55.89, abajo: "SALDO", grupo: "SALDOS Y MOVIMIENTOS", derecha: true },
  ],
  "1.2": [
    { clave: "numeroRegistro", ancho: 62, arriba: "NUMERO", abajo: "REGISTRO" },
    { clave: "fechaOperacion", ancho: 42, arriba: "FECHA", abajo: "OPERACION" },
    { clave: "medioPago", ancho: 52, arriba: "MEDIO", abajo: "PAGO" },
    { clave: "descripcion", ancho: 112, arriba: "DESCRIPCION", abajo: "OPERACION" },
    { clave: "razonSocial", ancho: 106, arriba: "APELLIDOS/NOMBRES", abajo: "RAZON SOCIAL" },
    { clave: "tipoDocumento", ancho: 20, abajo: "TD", grupo: "DOCUMENTO TRANSACCION" },
    { clave: "numeroDocumento", ancho: 56, abajo: "NUMERO", grupo: "DOCUMENTO TRANSACCION" },
    { clave: "fechaDocumento", ancho: 38, abajo: "FECHA", grupo: "DOCUMENTO TRANSACCION" },
    { clave: "moneda", ancho: 20, arriba: "MON" },
    { clave: "cuentaAsociadaCodigo", ancho: 42, abajo: "CODIGO", grupo: "CUENTA CONTABLE ASOCIADA" },
    { clave: "cuentaAsociadaNombre", ancho: 96, abajo: "DENOMINACION", grupo: "CUENTA CONTABLE ASOCIADA" },
    { clave: "deudor", ancho: 51, abajo: "DEUDOR", grupo: "SALDOS Y MOVIMIENTOS", derecha: true },
    { clave: "acreedor", ancho: 51, abajo: "ACREEDOR", grupo: "SALDOS Y MOVIMIENTOS", derecha: true },
    { clave: "saldo", ancho: 53.89, abajo: "SALDO", grupo: "SALDOS Y MOVIMIENTOS", derecha: true },
  ],
};

const PAGINA = { ancho: 841.89, alto: 595.28, margen: 20 };

export async function generarLibroCajaBancosPDF(data) {
  const { empresa, periodo, cuentas, formato = "1.1", titulo, codigoLibro, expresadoEn = "SOLES", borrador = false } = data;
  const COLUMNAS = COLUMNAS_POR_FORMATO[formato] || COLUMNAS_POR_FORMATO["1.1"];
  const pdfDoc = await PDFDocument.create();
  const fuente = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const negrita = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const { ancho, alto, margen } = PAGINA;
  const TAM = 6.5;
  const ALTO_FILA = 9.5;
  const Y_MINIMO = margen + 14;
  const impresion = new Date().toLocaleDateString("es-PE");

  let pagina = null;
  let y = 0;
  let numeroPagina = 0;

  // Recorta el texto con puntos suspensivos para que quepa en la columna (una sola línea por fila, como el formato oficial)
  const ajustar = (texto, anchoMax, f = fuente, tam = TAM) => {
    let t = limpiar(texto);
    if (f.widthOfTextAtSize(t, tam) <= anchoMax) return t;
    while (t.length > 1 && f.widthOfTextAtSize(`${t}...`, tam) > anchoMax) t = t.slice(0, -1);
    return `${t}...`;
  };
  const escribir = (texto, x, yy, f = fuente, tam = TAM, color = rgb(0, 0, 0)) => pagina.drawText(limpiar(texto), { x, y: yy, size: tam, font: f, color });
  const escribirDerecha = (texto, xDerecha, yy, f = fuente, tam = TAM) => {
    const t = limpiar(texto);
    pagina.drawText(t, { x: xDerecha - f.widthOfTextAtSize(t, tam), y: yy, size: tam, font: f, color: rgb(0, 0, 0) });
  };
  const linea = (x1, y1, x2, y2, grosor = 0.5) => pagina.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: grosor, color: rgb(0, 0, 0) });

  const xDe = {};
  COLUMNAS.reduce((acc, c) => {
    xDe[c.clave] = acc;
    return acc + c.ancho;
  }, margen);
  const xFinal = margen + COLUMNAS.reduce((a, c) => a + c.ancho, 0);

  // Encabezado de cada página: datos del libro y títulos de las columnas (agrupados como el formato oficial)
  const nuevaPagina = () => {
    pagina = pdfDoc.addPage([ancho, alto]);
    numeroPagina += 1;
    y = alto - margen - 8;
    escribir(titulo, margen, y, negrita, 8);
    escribir(`PAG. ${numeroPagina}`, xFinal - 90, y, negrita, 8);
    y -= 11;
    escribir("Periodo:", margen, y, negrita, 7);
    escribir(periodo, margen + 62, y, negrita, 7);
    escribir(codigoLibro, xFinal - 90, y, negrita, 7);
    y -= 10;
    escribir("RUC:", margen, y, negrita, 7);
    escribir(empresa.ruc, margen + 62, y, negrita, 7);
    escribir(impresion, xFinal - 90, y, negrita, 7);
    y -= 10;
    escribir("Razon Social:", margen, y, negrita, 7);
    escribir(empresa.razonSocial, margen + 62, y, negrita, 7);
    y -= 10;
    escribir("Expresado en:", margen, y, negrita, 7);
    escribir(expresadoEn, margen + 62, y, negrita, 7);
    // Con asientos pendientes el libro no es oficial: se rotula en cada página
    if (borrador) {
      const rotulo = "BORRADOR - INCLUYE ASIENTOS PENDIENTES DE APROBACION (NO OFICIAL)";
      escribir(rotulo, xFinal - negrita.widthOfTextAtSize(rotulo, 8), y, negrita, 8, rgb(0.75, 0, 0));
    }
    y -= 12;

    // Cabecera de la tabla: dos filas. Arriba, el título de la columna o del grupo; abajo, el subtítulo.
    const arriba = y;
    const filaGrupo = arriba - 9;
    const abajo = arriba - 20;
    linea(margen, arriba, xFinal, arriba);
    const grupos = [];
    for (const c of COLUMNAS) {
      const x = xDe[c.clave];
      if (c.grupo) {
        const g = grupos.find((e) => e.titulo === c.grupo);
        if (g) g.hasta = x + c.ancho;
        else grupos.push({ titulo: c.grupo, desde: x, hasta: x + c.ancho });
      } else {
        escribir(c.arriba, x + 2, arriba - 7, negrita);
      }
      if (c.abajo) {
        if (c.derecha) escribirDerecha(c.abajo, x + c.ancho - 2, arriba - 17, negrita);
        else escribir(c.abajo, x + 2, arriba - 17, negrita);
      }
    }
    for (const g of grupos) {
      escribir(g.titulo, g.desde + (g.hasta - g.desde - negrita.widthOfTextAtSize(g.titulo, TAM)) / 2, arriba - 7, negrita);
      linea(g.desde, filaGrupo, g.hasta, filaGrupo);
    }
    linea(margen, abajo, xFinal, abajo);
    // Verticales: completas en el borde de cada columna o grupo; dentro de un grupo solo en la fila de subtítulos (el título del grupo queda libre)
    COLUMNAS.forEach((c, i) => {
      const dentroDeGrupo = c.grupo && COLUMNAS[i - 1]?.grupo === c.grupo;
      linea(xDe[c.clave], dentroDeGrupo ? filaGrupo : arriba, xDe[c.clave], abajo, 0.4);
    });
    linea(xFinal, arriba, xFinal, abajo, 0.4);
    y = abajo - 3;
  };

  const asegurarEspacio = (filas = 1) => {
    if (!pagina || y - filas * ALTO_FILA < Y_MINIMO) nuevaPagina();
  };

  const dibujarFila = (valores, { negritaFila = false } = {}) => {
    asegurarEspacio();
    y -= ALTO_FILA - 1.5;
    const f = negritaFila ? negrita : fuente;
    for (const c of COLUMNAS) {
      const valor = valores[c.clave];
      if (valor === undefined || valor === null || valor === "") continue;
      const x = xDe[c.clave];
      if (c.derecha) escribirDerecha(typeof valor === "number" ? formatearNumero(valor, 2) : valor, x + c.ancho - 2, y, f);
      else escribir(ajustar(valor, c.ancho - 3, f), x + 2, y, f);
    }
    y -= 1.5;
  };

  nuevaPagina();
  if (!cuentas || cuentas.length === 0) {
    y -= 10;
    escribir("No hay cuentas ni movimientos para el periodo seleccionado.", margen, y, negrita, 8);
  }

  for (const cuenta of cuentas || []) {
    asegurarEspacio(5);
    y -= 4;
    // Título de la cuenta: código y denominación; en el 1.2 también el anexo (banco) y el N° de cuenta
    y -= ALTO_FILA;
    escribir(cuenta.codigo, margen + 2, y, negrita, 7);
    escribir(cuenta.nombre, margen + 60, y, negrita, 7);
    escribir(`(${cuenta.moneda === "MN" ? "SOLES" : "DOLARES"})`, margen + 260, y, negrita, 7);
    if (formato === "1.2") {
      y -= ALTO_FILA;
      escribir(`Anexo: ${cuenta.codigo} ${cuenta.banco}`, margen + 2, y, fuente, 7);
      escribir(`Cuenta: ${cuenta.numeroCuenta}`, margen + 260, y, fuente, 7);
    } else if (cuenta.numeroCuenta && cuenta.numeroCuenta !== "S/N") {
      y -= ALTO_FILA;
      escribir(`Cuenta: ${cuenta.numeroCuenta}`, margen + 2, y, fuente, 7);
    }
    y -= 2;
    dibujarFila({ descripcion: "SALDO ANTERIOR", saldo: cuenta.saldoAnterior }, { negritaFila: true });
    for (const m of cuenta.movimientos) {
      dibujarFila({
        numeroRegistro: m.numeroRegistro,
        fechaOperacion: fechaCorta(m.fechaOperacion),
        medioPago: m.medioPago,
        descripcion: m.descripcion,
        razonSocial: m.razonSocial,
        tipoDocumento: m.tipoDocumento,
        numeroDocumento: m.numeroDocumento,
        fechaDocumento: fechaCorta(m.fechaDocumento),
        moneda: m.moneda,
        cuentaAsociadaCodigo: m.cuentaAsociadaCodigo,
        cuentaAsociadaNombre: m.cuentaAsociadaNombre,
        deudor: m.deudor ? m.deudor : "",
        acreedor: m.acreedor ? m.acreedor : "",
        saldo: m.saldo,
      });
    }
    // Totales y saldo final de la cuenta
    asegurarEspacio(2);
    linea(xDe.deudor, y, xFinal, y, 0.4);
    dibujarFila({ descripcion: "TOTAL", deudor: cuenta.totalDeudor, acreedor: cuenta.totalAcreedor }, { negritaFila: true });
    dibujarFila({ descripcion: "SALDO", saldo: cuenta.saldoFinal }, { negritaFila: true });
    // Si el saldo de Tesorería de la cuenta no coincide con la suma de sus movimientos, se avisa (la cadena de saldos de la cuenta corriente está desordenada)
    if (cuenta.saldoTesoreria !== null && cuenta.saldoTesoreria !== undefined && Math.abs(cuenta.saldoTesoreria - cuenta.saldoFinal) > 0.01) {
      asegurarEspacio();
      y -= ALTO_FILA - 1.5;
      escribir(
        `AVISO: el saldo de la cuenta en Tesoreria es ${formatearNumero(cuenta.saldoTesoreria, 2)} (diferencia ${formatearNumero(cuenta.saldoTesoreria - cuenta.saldoFinal, 2)}): revise la cadena de saldos de esta cuenta corriente.`,
        xDe[COLUMNAS[2].clave],
        y,
        negrita,
        TAM,
        rgb(0.75, 0, 0),
      );
      y -= 1.5;
    }
    y -= 4;
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: "application/pdf" });
}
