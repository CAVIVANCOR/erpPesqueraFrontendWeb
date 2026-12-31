// parteProduccionReporte.js
// Arma el contenido del PARTE DE PRODUCCIÓN con el formato que usa la planta: encabezado, pesca, producto terminado, servicio de maquila y un cuadro por
// cada sección de insumos (envases, aceite, etiquetas, insumos de producción, insumos de empaque), con proveedor, consumo, precio, subtotal, IGV y total.
// Lo usan el PDF y el Excel para que ambos muestren exactamente lo mismo.

export const num = (v) => Number(v || 0);
export const f2 = (v) => num(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const f4 = (v) => num(v).toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
export const fFecha = (v) => {
  if (!v) return "";
  const d = new Date(v);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

// Orden y título de las secciones de insumos tal como salen en el parte de la planta
export const SECCIONES_INSUMOS = [
  { clave: "MAQUILA", titulo: "SERVICIO DE MAQUILA", cantidad: "CANTIDAD", precio: "P.P. CAJA" },
  { clave: "ENVASE", titulo: "ENVASES", cantidad: "ENV. UTILIZADOS", precio: "P.P. UNIDAD" },
  { clave: "ACEITE", titulo: "ACEITE", cantidad: "TOTAL LT. UTIL.", precio: "P.P. LITRO" },
  { clave: "ETIQUETA", titulo: "ETIQUETAS", cantidad: "TOTAL ETIQ.", precio: "P.P. MILLAR" },
  { clave: "INSUMO", titulo: "INSUMOS DE PRODUCCION", cantidad: "CONS. TOTAL", precio: "P.P. UNIDAD" },
  { clave: "EMPAQUE", titulo: "INSUMOS DE EMPAQUE", cantidad: "CONS. TOTAL", precio: "P.P. UNIDAD" },
];

export const armarParteReporte = (parte) => {
  const detalles = parte.detalles || [];
  const pesca = detalles.filter((d) => d.seccion === "PESCA");
  const secciones = SECCIONES_INSUMOS.map((s) => ({ ...s, lineas: detalles.filter((d) => d.seccion === s.clave) })).filter((s) => s.lineas.length > 0);
  const totalIgv = detalles.reduce((a, d) => a + num(d.igv), 0);
  return {
    titulo: `PARTE DE PRODUCCION - ${parte.numeroParte}`,
    cabecera: [
      ["EMPRESA", parte.empresa],
      ["ETIQUETA", parte.etiqueta || ""],
      ["PLANTA PRODUCCION", parte.almacenProceso],
      ["N°", parte.numeroParte],
      ["FECHA", fFecha(parte.fechaParte)],
    ],
    pesca: pesca.map((d) => ({
      producto: d.producto || d.descripcion,
      proveedor: d.proveedor || "",
      fechaIngreso: fFecha(d.fechaIngresoPlanta),
      guiaIngreso: d.guiaIngresoPlanta || "",
      guiaFactura: d.guiaFactura || "",
      cubetas: d.cubetas === null || d.cubetas === undefined ? "" : f2(d.cubetas),
      kgPorCubeta: d.kgPorCubeta === null || d.kgPorCubeta === undefined ? "" : f2(d.kgPorCubeta),
      pesoKg: f2(d.pesoKg ?? d.cantidad),
      pesoTn: f2(num(d.pesoKg ?? d.cantidad) / 1000),
      precio: f4(d.precioUnitario),
      total: f2(d.subtotal),
    })),
    productos: (parte.productos || []).map((x, i) => ({ nombre: x.producto, almacen: x.almacen, unidad: x.unidad, cantidad: f2(x.cantidad), latas: x.latas === null ? "" : f2(x.latas), porcentaje: f2(x.porcentajeCosto), costo: f2(x.costoTotal), costoUnitario: f4(x.costoUnitario), rendimiento: i === 0 && parte.rendimiento !== null ? f2(parte.rendimiento) : "" })),
    secciones: secciones.map((s) => ({
      titulo: s.titulo,
      cantidad: s.cantidad,
      precio: s.precio,
      lineas: s.lineas.map((d) => ({ producto: d.producto || d.descripcion, proveedor: d.proveedor || "", cantidad: f2(d.cantidad), precio: f4(d.precioUnitario), subtotal: f2(d.subtotal), igv: f2(d.igv), total: f2(d.total) })),
      subtotal: f2(s.lineas.reduce((a, d) => a + num(d.subtotal), 0)),
      igv: f2(s.lineas.reduce((a, d) => a + num(d.igv), 0)),
      total: f2(s.lineas.reduce((a, d) => a + num(d.total), 0)),
    })),
    resumen: [
      ["COSTO TOTAL (SIN IGV)", f2(parte.costoTotal)],
      ["IGV (CREDITO FISCAL, NO ES COSTO)", f2(totalIgv)],
      ["CAJAS PRODUCIDAS", f2(parte.cajas)],
      ["COSTO POR CAJA", f4(parte.costoUnitarioCaja)],
    ],
    observaciones: parte.observaciones || "",
    responsable: parte.responsable || "",
  };
};
