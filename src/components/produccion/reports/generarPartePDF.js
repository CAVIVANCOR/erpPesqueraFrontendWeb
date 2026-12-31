// generarPartePDF.js
// PARTE DE PRODUCCIÓN en PDF horizontal (A4), con el formato de la planta. El contenido sale de parteProduccionReporte.js (el mismo del Excel).
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { armarParteReporte } from "./parteProduccionReporte";

const NEGRO = rgb(0, 0, 0);
const GRIS = rgb(0.9, 0.9, 0.9);
const AMARILLO = rgb(1, 1, 0.55);
const ANCHO = 841.89;
const ALTO = 595.28;
const MARGEN = 28;
const ALTO_FILA = 13;
const TAM = 7.5;

export async function generarPartePDF(parte) {
  const r = armarParteReporte(parte);
  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
  let pagina = pdf.addPage([ANCHO, ALTO]);
  let y = ALTO - MARGEN;
  const util = ANCHO - MARGEN * 2;

  // Los textos van en ASCII para las fuentes estándar del PDF
  const limpio = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "");
  const recortar = (texto, ancho, fuente, tam) => {
    let t = limpio(texto);
    while (t.length > 1 && fuente.widthOfTextAtSize(t, tam) > ancho - 4) t = t.slice(0, -1);
    return t;
  };
  const asegurar = (alto) => {
    if (y - alto < MARGEN + 20) {
      pagina = pdf.addPage([ANCHO, ALTO]);
      y = ALTO - MARGEN;
    }
  };
  const texto = (t, x, yy, { fuente = normal, tam = TAM, ancho, derecha = false } = {}) => {
    const v = ancho ? recortar(t, ancho, fuente, tam) : limpio(t);
    const w = fuente.widthOfTextAtSize(v, tam);
    pagina.drawText(v, { x: derecha && ancho ? x + ancho - w - 3 : x + 2, y: yy, size: tam, font: fuente, color: NEGRO });
  };
  // Tabla con bordes: columnas [{ titulo, ancho (fracción), alinear }], filas de arreglos de texto
  const tabla = (columnas, filas, { totales = null, resaltarUltima = false } = {}) => {
    const sumaAnchos = columnas.reduce((a, c) => a + c.ancho, 0);
    const anchos = columnas.map((c) => (c.ancho / sumaAnchos) * util);
    const fila = (valores, { fuente = normal, fondo = null } = {}) => {
      asegurar(ALTO_FILA + 2);
      let x = MARGEN;
      valores.forEach((v, i) => {
        if (fondo) pagina.drawRectangle({ x, y: y - ALTO_FILA + 3, width: anchos[i], height: ALTO_FILA, color: fondo });
        pagina.drawRectangle({ x, y: y - ALTO_FILA + 3, width: anchos[i], height: ALTO_FILA, borderColor: NEGRO, borderWidth: 0.5 });
        texto(v, x, y - ALTO_FILA + 6, { fuente, ancho: anchos[i], derecha: columnas[i].alinear === "derecha" });
        x += anchos[i];
      });
      y -= ALTO_FILA;
    };
    fila(columnas.map((c) => c.titulo), { fuente: negrita, fondo: GRIS });
    filas.forEach((f, i) => fila(f, resaltarUltima && i === filas.length - 1 ? { fuente: negrita, fondo: AMARILLO } : {}));
    if (totales) fila(totales, { fuente: negrita });
    y -= 8;
  };

  // Encabezado
  texto(r.titulo, MARGEN, y - 12, { fuente: negrita, tam: 15 });
  y -= 24;
  r.cabecera.forEach(([k, v]) => {
    texto(k, MARGEN, y - 9, { fuente: negrita });
    texto(v, MARGEN + 110, y - 9);
    y -= ALTO_FILA;
  });
  y -= 6;

  // Materia prima
  if (r.materiaPrima.length) {
    tabla(
      [
        { titulo: "MATERIA PRIMA", ancho: 1.3 }, { titulo: "PROVEEDOR", ancho: 2 }, { titulo: "F. INGRESO A PLANTA", ancho: 1 }, { titulo: "GUIA INGRESO", ancho: 1 }, { titulo: "N° GUIA FAC", ancho: 1 }, { titulo: "No. CUB", ancho: 0.7, alinear: "derecha" },
        { titulo: "KG x CUB.", ancho: 0.8, alinear: "derecha" }, { titulo: "PESO TOTAL (KG)", ancho: 1, alinear: "derecha" }, { titulo: "PESO (TN)", ancho: 0.8, alinear: "derecha" }, { titulo: "PRECIO", ancho: 0.8, alinear: "derecha" }, { titulo: "TOTAL", ancho: 1, alinear: "derecha" },
      ],
      r.materiaPrima.map((p) => [p.producto, p.proveedor, p.fechaIngreso, p.guiaIngreso, p.guiaFactura, p.cubetas, p.kgPorCubeta, p.pesoKg, p.pesoTn, p.precio, p.total]),
    );
  }
  // Producto terminado
  tabla(
    [{ titulo: "PRODUCTO TERMINADO", ancho: 3.5 }, { titulo: "ALMACEN", ancho: 2.5 }, { titulo: "CANTIDAD", ancho: 1, alinear: "derecha" }, { titulo: "% COSTO", ancho: 0.8, alinear: "derecha" }, { titulo: "COSTO S/", ancho: 1, alinear: "derecha" }, { titulo: "COSTO UNIT.", ancho: 1, alinear: "derecha" }, { titulo: "RENDIMIENTO", ancho: 1, alinear: "derecha" }],
    r.productos.map((x) => [x.nombre, x.almacen, `${x.cantidad} ${x.unidad}`, x.porcentaje, x.costo, x.costoUnitario, x.rendimiento]),
  );
  // Secciones de insumos
  r.secciones.forEach((s) => {
    // Detalle de insumos sin stock: producto, unidad, cantidad usada, costo unitario y costo total (debe cuadrar con las facturas descontadas)
    if (s.consumos.length) {
      tabla(
        [{ titulo: `${s.titulo} - CONSUMO`, ancho: 4 }, { titulo: "U.M.", ancho: 1 }, { titulo: "CONS. TOTAL", ancho: 1.2, alinear: "derecha" }, { titulo: "P.P. UNIDAD", ancho: 1.2, alinear: "derecha" }, { titulo: "COSTO TOTAL", ancho: 1.2, alinear: "derecha" }],
        s.consumos.map((c) => [c.producto, c.unidad, c.cantidad, c.precio, c.subtotal]),
        { totales: ["", "", "", "TOTAL CONSUMO", s.consumoTotal] },
      );
    }
    if (!s.lineas.length) return;
    // Insumos con stock con control de envases: se agregan las columnas de merma por máquina, por cierre, abolladas de fábrica, producción buena y total utilizado
    const d = (v) => ({ titulo: v, ancho: 1, alinear: "derecha" });
    const control = s.control ? [d("POR MAQUINA"), d("POR CIERRE"), d("ABOLLADAS FAB."), d("PRODUCCION"), d("TOTAL UTILIZ.")] : [];
    tabla(
      [{ titulo: s.titulo, ancho: 3 }, { titulo: "PROVEEDOR", ancho: 2.5 }, ...control, d(s.cantidad), d(s.precio), d("SUB TOTAL"), d("IGV"), d("TOTAL")],
      s.lineas.map((l) => [l.producto, l.proveedor, ...(s.control ? [l.mermaMaquina, l.mermaCierre, l.abolladas, l.buenas, l.totalUtilizado] : []), l.cantidad, l.precio, l.subtotal, l.igv, l.total]),
      { totales: ["", "", ...(s.control ? ["", "", "", "", ""] : []), "", s.consumos.length ? `TOTAL FACTURAS (dif. ${s.diferenciaConsumo})` : "TOTAL SECCION", s.subtotal, s.igv, s.total] },
    );
  });
  // Resumen de costos
  tabla([{ titulo: "RESUMEN DE COSTOS Y RENDIMIENTO", ancho: 3 }, { titulo: "S/", ancho: 1, alinear: "derecha" }], r.resumen.map(([k, v]) => [k, v]), { resaltarUltima: true });
  asegurar(60);
  texto("OBSERVACION:", MARGEN, y - 9, { fuente: negrita });
  texto(r.observaciones, MARGEN + 80, y - 9, { ancho: util - 80 });
  y -= 30;
  texto("RESPONSABLE DE PRODUCCION:", MARGEN, y - 9, { fuente: negrita });
  texto(r.responsable, MARGEN + 150, y - 9);

  return new Blob([await pdf.save()], { type: "application/pdf" });
}
