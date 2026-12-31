// parteProduccionReporte.js
// Arma el contenido del PARTE DE PRODUCCIÓN con el formato que usa la planta: encabezado, materia prima, producto terminado, servicio de maquila y un cuadro por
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
  { clave: "MAQUILA", titulo: "SERVICIO DE MAQUILA", cantidad: "CANTIDAD", precio: "P.P. UNIDAD" },
  { clave: "INSUMO_STOCK", titulo: "INSUMOS CON STOCK", cantidad: "CONS. TOTAL", precio: "P.P. UNIDAD" },
  { clave: "OTRO_INSUMO", titulo: "OTROS INSUMOS", cantidad: "CONS. TOTAL", precio: "P.P. UNIDAD" },
];

// Control de envases de una línea de insumos con stock: merma por máquina, por cierre, abolladas de fábrica, producción buena y total utilizado (unidades)
const desgloseEnvases = (d) => {
  const valores = [d.mermaMaquina, d.mermaCierre, d.abolladasFabrica, d.produccionBuena];
  const hay = valores.some((v) => v !== null && v !== undefined);
  const texto = (v) => (v === null || v === undefined ? "" : f2(v));
  return { mermaMaquina: texto(d.mermaMaquina), mermaCierre: texto(d.mermaCierre), abolladas: texto(d.abolladasFabrica), buenas: texto(d.produccionBuena), totalUtilizado: hay ? f2(valores.reduce((a, v) => a + num(v), 0)) : "" };
};

export const armarParteReporte = (parte) => {
  const detalles = parte.detalles || [];
  const materiaPrima = detalles.filter((d) => d.seccion === "MATERIA_PRIMA");
  const secciones = SECCIONES_INSUMOS.map((s) => ({ ...s, lineas: detalles.filter((d) => d.seccion === s.clave && d.origen !== "CONSUMO"), consumos: detalles.filter((d) => d.seccion === s.clave && d.origen === "CONSUMO") })).filter((s) => s.lineas.length > 0 || s.consumos.length > 0);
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
    materiaPrima: materiaPrima.map((d) => ({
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
    productos: (parte.productos || []).map((x, i) => ({ nombre: x.producto, almacen: x.almacen, unidad: x.unidad, cantidad: f2(x.cantidad), porcentaje: f2(x.porcentajeCosto), costo: f2(x.costoTotal), costoUnitario: f4(x.costoUnitario), rendimiento: num(parte.pesoMateriaPrimaKg) > 0 ? f2(num(x.cantidad) / (num(parte.pesoMateriaPrimaKg) / 1000)) : "" })),
    secciones: secciones.map((s) => ({
      // Insumos sin stock: producto, unidad, cantidad usada, costo unitario y costo total; el total debe cuadrar con las facturas descontadas de la sección
      consumos: s.consumos.map((d) => ({ producto: d.producto || d.descripcion, unidad: d.unidad || "", cantidad: f2(d.cantidad), precio: f4(d.precioUnitario), subtotal: f2(d.subtotal) })),
      consumoTotal: f2(s.consumos.reduce((a, d) => a + num(d.subtotal), 0)),
      diferenciaConsumo: f2(s.consumos.reduce((a, d) => a + num(d.subtotal), 0) - s.lineas.reduce((a, d) => a + num(d.subtotal), 0)),
      titulo: s.titulo,
      cantidad: s.cantidad,
      precio: s.precio,
      control: s.clave === "INSUMO_STOCK" && s.lineas.some((d) => [d.mermaMaquina, d.mermaCierre, d.abolladasFabrica, d.produccionBuena].some((v) => v !== null && v !== undefined)),
      lineas: s.lineas.map((d) => ({ ...desgloseEnvases(d), producto: d.producto || d.descripcion, proveedor: d.proveedor || "", cantidad: d.origen === "COMPRA" ? "" : f2(d.cantidad), precio: d.origen === "COMPRA" ? "" : f4(d.precioUnitario), subtotal: f2(d.subtotal), igv: f2(d.igv), total: f2(d.total) })),
      subtotal: f2(s.lineas.reduce((a, d) => a + num(d.subtotal), 0)),
      igv: f2(s.lineas.reduce((a, d) => a + num(d.igv), 0)),
      total: f2(s.lineas.reduce((a, d) => a + num(d.total), 0)),
    })),
    resumen: [
      ["COSTO TOTAL (SIN IGV)", f2(parte.costoTotal)],
      ["IGV (CREDITO FISCAL, NO ES COSTO)", f2(totalIgv)],
      ["UNIDADES PRODUCIDAS (TOTAL)", f2(parte.cajas)],
      ["COSTO MEDIO POR UNIDAD", f4(parte.costoUnitarioCaja)],
      ["RENDIMIENTO TOTAL (UNIDADES POR TN)", parte.rendimiento === null ? "" : f2(parte.rendimiento)],
    ],
    observaciones: parte.observaciones || "",
    responsable: parte.responsable || "",
  };
};
