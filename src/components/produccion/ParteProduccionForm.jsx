// src/components/produccion/ParteProduccionForm.jsx
// Ficha del PARTE DE PRODUCCIÓN (borrador). Arma el costo del producto terminado con dos tipos de línea:
//  - STOCK: lotes del kardex (materia prima, insumos con stock como envases o aceite...) de cualquier almacén o planta, con el costo que el usuario fija para el parte.
//  - COMPRA: líneas de facturas de compra (maquila, ayudín, sal, gasa...) que no pasan por el almacén.
// Los importes, el costo por caja y el rendimiento se calculan en vivo (el servidor los vuelve a calcular al guardar). Un parte procesado solo se consulta.
import React, { useEffect, useMemo, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { InputNumber } from "primereact/inputnumber";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import { Tooltip } from "primereact/tooltip";
import { Checkbox } from "primereact/checkbox";
import { ColumnGroup } from "primereact/columngroup";
import { Row } from "primereact/row";
import ProductoSelector from "../common/ProductoSelector";
import SeleccionarLotesStockDialog from "./SeleccionarLotesStockDialog";
import SeleccionarFacturasCompraDialog from "./SeleccionarFacturasCompraDialog";
import { getAlmacenes } from "../../api/almacen";
import { getTiposAlmacen } from "../../api/tipoAlmacen";
import { getPersonalActivoPorEmpresa } from "../../api/personal";
import { getParteProduccion, crearParteProduccion, actualizarParteProduccion, getProductoInfoParte } from "../../api/parteProduccion";
import { formatearNumero } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

export const SECCIONES = [
  { label: "Materia prima", value: "MATERIA_PRIMA" },
  { label: "Insumos con stock", value: "INSUMO_STOCK" },
  { label: "Otros insumos", value: "OTRO_INSUMO" },
  { label: "Servicio de maquila", value: "MAQUILA" },
];

const num = (v) => Number(v || 0);
// Control de envases (insumos con stock): el total utilizado es la suma de estos cuatro conceptos, en unidades (latas)
const CAMPOS_CONTROL = ["mermaMaquina", "mermaCierre", "abolladasFabrica", "produccionBuena"];
const conControl = (l) => CAMPOS_CONTROL.some((c) => l[c] !== null && l[c] !== undefined && l[c] !== "");
const totalControl = (l) => CAMPOS_CONTROL.reduce((a, c) => a + num(l[c]), 0);

// Reparto automático del costo entre productos terminados: proporcional a la cantidad en la unidad de medida de cada producto; si las unidades difieren,
// por su peso equivalente (cantidad x factor de conversión). Debe coincidir con el cálculo del servidor, que es el que vale al guardar.
const repartoAutomatico = (productos, info) => {
  const filas = productos.filter((p) => p.productoId && num(p.cantidad) > 0);
  if (filas.length !== productos.length || filas.some((p) => !info[p.productoId])) return null;
  const mismas = new Set(filas.map((p) => info[p.productoId].unidadMedidaId)).size === 1;
  const bases = filas.map((p) => (mismas ? num(p.cantidad) : num(p.cantidad) * num(info[p.productoId].factorConversion)));
  const total = bases.reduce((a, b) => a + b, 0);
  return total > 0 ? bases.map((b) => (b / total) * 100) : null;
};
const r2 = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;
let contador = 0;
const nuevaClave = () => `l${(contador += 1)}`;

const Caja = ({ color, titulo, children }) => {
  const c = { azul: ["#e3f2fd", "#1e88e5", "#0d47a1"], naranja: ["#fff3e0", "#fb8c00", "#e65100"], verde: ["#e8f5e9", "#43a047", "#1b5e20"] }[color];
  return (
    <div style={{ background: c[0], border: `1px solid ${c[1]}`, borderLeft: `6px solid ${c[1]}`, borderRadius: 8, padding: "8px 14px", color: c[2], flex: "1 1 320px", fontSize: "0.88rem" }}>
      {titulo && <div style={{ fontWeight: 800, marginBottom: 2 }}>{titulo}</div>}
      {children}
    </div>
  );
};

export default function ParteProduccionForm({ visible, onHide, empresaId, parteId, toast, onGuardado }) {
  const [almacenes, setAlmacenes] = useState([]);
  const [tiposAlmacen, setTiposAlmacen] = useState([]);
  const [personal, setPersonal] = useState([]);
  const [fechaParte, setFechaParte] = useState(new Date());
  const [etiqueta, setEtiqueta] = useState("");
  const [almacenProcesoId, setAlmacenProcesoId] = useState(null);
  // Productos terminados (uno o varios): cada uno con su almacén de destino y su cantidad en su unidad de medida
  const [productos, setProductos] = useState([]);
  const [repartoManual, setRepartoManual] = useState(false);
  const [infoProd, setInfoProd] = useState({}); // productoId -> { unidad, unidadMedidaId, factorConversion }
  const [responsableId, setResponsableId] = useState(null);
  const [observaciones, setObservaciones] = useState("");
  const [lineas, setLineas] = useState([]);
  const [numeroParte, setNumeroParte] = useState(null);
  const [estado, setEstado] = useState("BORRADOR");
  const [seccionNueva, setSeccionNueva] = useState("MATERIA_PRIMA");
  const [verLotes, setVerLotes] = useState(false);
  const [verFacturas, setVerFacturas] = useState(false);
  const [expandidas, setExpandidas] = useState({});
  const [guardando, setGuardando] = useState(false);

  const soloLectura = estado !== "BORRADOR";
  const mostrar = (severity, summary, detail) => toast?.current?.show({ severity, summary, detail, life: severity === "error" ? 9000 : 6000 });

  useEffect(() => {
    if (!visible) return;
    getAlmacenes().then((a) => setAlmacenes(a.filter((x) => x.activo !== false))).catch(() => {});
    getTiposAlmacen().then(setTiposAlmacen).catch(() => {});
    getPersonalActivoPorEmpresa(empresaId).then(setPersonal).catch(() => setPersonal([]));
    setExpandidas({});
    if (!parteId) {
      setFechaParte(new Date()); setEtiqueta(""); setAlmacenProcesoId(null); setProductos([{ clave: nuevaClave(), productoId: null, almacenId: null, cantidad: null, porcentajeCosto: null }]); setRepartoManual(false);
      setResponsableId(null); setObservaciones(""); setLineas([]); setNumeroParte(null); setEstado("BORRADOR"); setSeccionNueva("MATERIA_PRIMA");
      return;
    }
    getParteProduccion(parteId)
      .then((p) => {
        setFechaParte(new Date(p.fechaParte)); setEtiqueta(p.etiqueta || ""); setAlmacenProcesoId(p.almacenProcesoId);
        setResponsableId(p.responsableId); setObservaciones(p.observaciones || "");
        setNumeroParte(p.numeroParte); setEstado(p.estado);
        setProductos(p.productos.map((x) => ({ clave: nuevaClave(), productoId: x.productoId, almacenId: x.almacenId, cantidad: x.cantidad, porcentajeCosto: x.porcentajeCosto })));
        // Si los porcentajes guardados no son los del reparto automático, el parte se había repartido a mano: se conserva
        Promise.all(p.productos.map((x) => getProductoInfoParte(x.productoId))).then((infos) => {
          const mapa = Object.fromEntries(infos.map((i) => [i.id, i]));
          setInfoProd((prev) => ({ ...prev, ...mapa }));
          const auto = repartoAutomatico(p.productos.map((x) => ({ productoId: x.productoId, cantidad: x.cantidad })), mapa);
          setRepartoManual(p.productos.length > 1 && auto !== null && p.productos.some((x, i) => Math.abs(num(x.porcentajeCosto) - auto[i]) > 0.01));
        }).catch(() => {});
        setLineas(p.detalles.map((d) => ({
          clave: nuevaClave(), productoId: d.productoId, seccion: d.seccion, origen: d.origen, saldoDetProductoClienteId: d.saldoDetProductoClienteId, detalleOrdenCompraId: d.detalleOrdenCompraId,
          producto: d.producto, proveedor: d.proveedor, proveedorId: d.proveedorId, almacenOrigen: d.almacenOrigen, factura: d.factura, unidad: d.unidad,
          cantidad: d.origen === "COMPRA" ? 1 : d.cantidad, precioUnitario: d.origen === "COMPRA" ? d.subtotal : d.precioUnitario, costoKardexReferencia: d.costoKardexReferencia, razonIgv: d.subtotal > 0 ? d.igv / d.subtotal : 0,
          pesoKg: d.pesoKg, mermaMaquina: d.mermaMaquina, mermaCierre: d.mermaCierre, abolladasFabrica: d.abolladasFabrica, produccionBuena: d.produccionBuena, unidadesPorEmpaque: d.unidadesPorEmpaque, guiaIngresoPlanta: d.guiaIngresoPlanta, guiaFactura: d.guiaFactura, fechaIngresoPlanta: d.fechaIngresoPlanta ? new Date(d.fechaIngresoPlanta) : null, cubetas: d.cubetas, kgPorCubeta: d.kgPorCubeta,
        })));
      })
      .catch((e) => mostrar("error", "No se pudo abrir el parte", mensajeDeError(e, "No se pudo cargar el parte de producción")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, parteId, empresaId]);

  const cambiarLinea = (clave, campo, valor) => setLineas((prev) => prev.map((l) => (l.clave === clave ? { ...l, [campo]: valor } : l)));
  const quitarLinea = (clave) => setLineas((prev) => prev.filter((l) => l.clave !== clave));

  const agregarLotes = (items) => {
    setLineas((prev) => [
      ...prev,
      ...items.map(({ lote, cantidad, costo }) => ({
        clave: nuevaClave(), seccion: ["MAQUILA", "OTRO_INSUMO"].includes(seccionNueva) ? "INSUMO_STOCK" : seccionNueva, origen: "STOCK", saldoDetProductoClienteId: lote.saldoId, producto: lote.producto, proveedor: lote.proveedor, proveedorId: lote.proveedorId, almacenOrigen: lote.almacen, factura: lote.compra, unidad: lote.unidad,
        cantidad, precioUnitario: costo, costoKardexReferencia: lote.costoPromedio, razonIgv: 0, pesoKg: seccionNueva === "MATERIA_PRIMA" ? cantidad : null, guiaIngresoPlanta: lote.guia || "", guiaFactura: "", fechaIngresoPlanta: lote.fechaIngreso ? new Date(lote.fechaIngreso) : null,
      })),
    ]);
    setVerLotes(false);
  };
  const agregarFacturas = (items) => {
    setLineas((prev) => [
      ...prev,
      ...items.map(({ linea, monto }) => ({
        clave: nuevaClave(), seccion: ["MAQUILA", "OTRO_INSUMO"].includes(seccionNueva) ? seccionNueva : "OTRO_INSUMO", origen: "COMPRA", detalleOrdenCompraId: linea.detalleOrdenCompraId, producto: linea.producto, proveedor: linea.proveedor, proveedorId: linea.proveedorId, factura: linea.factura, unidad: linea.unidad,
        cantidad: 1, precioUnitario: monto, razonIgv: linea.razonIgv, pesoKg: null,
      })),
    ]);
    setVerFacturas(false);
  };

  // Importes en vivo: el IGV solo existe en líneas de compra y NO es costo
  const calculo = useMemo(() => {
    const filas = lineas.map((l) => { const subtotal = r2(num(l.cantidad) * num(l.precioUnitario)); const igv = l.origen === "COMPRA" ? r2(subtotal * num(l.razonIgv)) : 0; return { ...l, subtotal, igv, total: r2(subtotal + igv) }; });
    // El consumo de insumos sin stock (origen CONSUMO) es un control: no suma al costo, que son los consumos de stock y las facturas descontadas
    const costeables = filas.filter((l) => l.origen !== "CONSUMO");
    const costoTotal = r2(costeables.reduce((a, l) => a + l.subtotal, 0));
    const igvTotal = r2(costeables.reduce((a, l) => a + l.igv, 0));
    const consumoOtros = r2(filas.filter((l) => l.origen === "CONSUMO").reduce((a, l) => a + l.subtotal, 0));
    const facturasOtros = r2(costeables.filter((l) => l.origen === "COMPRA" && l.seccion === "OTRO_INSUMO").reduce((a, l) => a + l.subtotal, 0));
    const controlInsumos = { hay: filas.some((l) => l.origen === "CONSUMO"), consumo: consumoOtros, facturas: facturasOtros, diferencia: r2(consumoOtros - facturasOtros), cuadra: Math.abs(consumoOtros - facturasOtros) <= 0.05 };
    const pesoKg = filas.filter((l) => l.seccion === "MATERIA_PRIMA").reduce((a, l) => a + num(l.pesoKg ?? l.cantidad), 0);
    // Reparto del costo entre los productos terminados (el último absorbe el redondeo, igual que el servidor)
    const auto = repartoAutomatico(productos, infoProd);
    const pct = productos.map((p, i) => (repartoManual ? num(p.porcentajeCosto) : auto ? auto[i] : 0));
    let acumulado = 0;
    const filasProducto = productos.map((p, i) => {
      const costo = i === productos.length - 1 ? r2(costoTotal - acumulado) : r2((costoTotal * pct[i]) / 100);
      acumulado = r2(acumulado + costo);
      // Rendimiento de cada producto: sus unidades por tonelada de materia prima
      return { ...p, porcentaje: pct[i], costo, costoUnitario: num(p.cantidad) > 0 ? costo / num(p.cantidad) : 0, rendimiento: pesoKg > 0 ? num(p.cantidad) / (pesoKg / 1000) : null };
    });
    const totalCantidad = productos.reduce((a, p) => a + num(p.cantidad), 0);
    // Subtotales por sección (en el orden del parte) para el pie del detalle de líneas
    const subtotales = SECCIONES.map((sec) => {
      const delaSeccion = costeables.filter((l) => l.seccion === sec.value);
      const suma = (campo) => delaSeccion.reduce((a, l) => a + num(l[campo]), 0);
      const control = delaSeccion.some((l) => conControl(l));
      return { ...sec, control, mermaMaquina: suma("mermaMaquina"), mermaCierre: suma("mermaCierre"), abolladasFabrica: suma("abolladasFabrica"), produccionBuena: suma("produccionBuena"), hay: delaSeccion.length > 0, subtotal: r2(delaSeccion.reduce((a, l) => a + l.subtotal, 0)), igv: r2(delaSeccion.reduce((a, l) => a + l.igv, 0)), total: r2(delaSeccion.reduce((a, l) => a + l.total, 0)) };
    }).filter((x) => x.hay);
    return { controlInsumos, subtotales, filas, filasProducto, sumaPorcentajes: pct.reduce((a, b) => a + b, 0), totalCantidad, costoTotal, igvTotal, pesoKg, costoCaja: totalCantidad > 0 ? costoTotal / totalCantidad : 0, rendimiento: pesoKg > 0 && totalCantidad > 0 ? totalCantidad / (pesoKg / 1000) : null };
  }, [lineas, productos, infoProd, repartoManual]);

  // Al elegir un producto terminado se consulta su unidad de medida (base del reparto del costo)
  const cambiarProducto = async (clave, productoId) => {
    setProductos((prev) => prev.map((p) => (p.clave === clave ? { ...p, productoId } : p)));
    if (productoId && !infoProd[productoId]) {
      try {
        const i = await getProductoInfoParte(productoId);
        setInfoProd((prev) => ({ ...prev, [i.id]: i }));
      } catch (e) {
        mostrar("error", "No se pudo leer el producto", mensajeDeError(e, "No se pudo leer la unidad de medida del producto"));
      }
    }
  };
  const cambiarProd = (clave, campo, valor) => setProductos((prev) => prev.map((p) => (p.clave === clave ? { ...p, [campo]: valor } : p)));
  const agregarProducto = () => setProductos((prev) => [...prev, { clave: nuevaClave(), productoId: null, almacenId: prev[prev.length - 1]?.almacenId || (destinoPT.opciones.length === 1 ? destinoPT.opciones[0].value : null), cantidad: null, porcentajeCosto: null }]);
  // Al pasar a reparto manual se parte de los porcentajes automáticos para que el usuario solo los ajuste
  const alternarReparto = (manual) => {
    if (manual) setProductos((prev) => prev.map((p, i) => ({ ...p, porcentajeCosto: Math.round(num(calculo.filasProducto[i]?.porcentaje) * 10000) / 10000 })));
    setRepartoManual(manual);
  };
  const quitarProducto = (clave) => setProductos((prev) => prev.filter((p) => p.clave !== clave));

  const guardar = async () => {
    const sinCompletar = productos.findIndex((p) => !p.productoId || !p.almacenId || !(num(p.cantidad) > 0));
    const falta = !fechaParte ? "la fecha del parte" : !almacenProcesoId ? "el almacén de proceso de la planta" : productos.length === 0 ? "al menos un producto terminado" : sinCompletar >= 0 ? `el producto, el almacén de destino y la cantidad del producto terminado ${sinCompletar + 1}` : lineas.length === 0 ? "al menos una línea (lote del stock o factura de compra)" : null;
    if (falta) return mostrar("warn", "Falta un dato obligatorio", `Indique ${falta}.`);
    if (repartoManual && Math.abs(calculo.sumaPorcentajes - 100) > 0.01) return mostrar("warn", "El reparto del costo no suma 100 %", `Los porcentajes de los productos terminados suman ${formatearNumero(calculo.sumaPorcentajes, 2)} %: corríjalos o desmarque el reparto manual.`);
    setGuardando(true);
    try {
      // Las fechas del parte y de ingreso a planta se guardan: ISO (medianoche local), nunca texto YYYY-MM-DD
      const datos = {
        empresaId, fechaParte: fechaParte.toISOString(), etiqueta, almacenProcesoId, responsableId, observaciones,
        productos: productos.map((p) => ({ productoId: p.productoId, almacenId: p.almacenId, cantidad: p.cantidad, porcentajeCosto: repartoManual ? p.porcentajeCosto : null })),
        detalles: lineas.map((l) => ({
          seccion: l.seccion, origen: l.origen, productoId: l.origen === "CONSUMO" ? l.productoId : undefined, saldoDetProductoClienteId: l.saldoDetProductoClienteId, detalleOrdenCompraId: l.detalleOrdenCompraId, cantidad: l.cantidad, precioUnitario: l.precioUnitario, monto: l.origen === "COMPRA" ? l.precioUnitario : undefined,
          pesoKg: l.pesoKg, mermaMaquina: l.mermaMaquina, mermaCierre: l.mermaCierre, abolladasFabrica: l.abolladasFabrica, produccionBuena: l.produccionBuena, unidadesPorEmpaque: l.unidadesPorEmpaque, proveedorId: l.proveedorId, costoKardexReferencia: l.costoKardexReferencia, guiaIngresoPlanta: l.guiaIngresoPlanta, guiaFactura: l.guiaFactura,
          fechaIngresoPlanta: l.fechaIngresoPlanta ? l.fechaIngresoPlanta.toISOString() : null, cubetas: l.cubetas, kgPorCubeta: l.kgPorCubeta,
        })),
      };
      const r = parteId ? await actualizarParteProduccion(parteId, datos) : await crearParteProduccion(datos);
      (r.avisos || []).forEach((a) => mostrar("warn", "Insumos sin stock", a));
      mostrar("success", "Parte guardado", `Parte ${r.numeroParte || numeroParte} guardado en BORRADOR. Revíselo y use "Procesar" en la lista para generar los movimientos de almacén.`);
      onGuardado?.();
      onHide();
    } catch (error) {
      mostrar("error", "No se pudo guardar el parte", mensajeDeError(error, "No se pudo guardar el parte de producción"));
    } finally {
      setGuardando(false);
    }
  };

  const opcionesAlmacen = almacenes.map((a) => ({ label: a.nombre, value: Number(a.id) }));
  // El producto terminado ingresa a un almacén de PRODUCTO FINAL del mismo centro de almacén (planta) que el almacén de proceso. Si el centro no tiene
  // almacenes de ese tipo se ofrecen todos los de la planta (el usuario decide) y se le avisa.
  const almacenesProductoTerminado = (procesoId) => {
    const proceso = almacenes.find((a) => Number(a.id) === Number(procesoId));
    if (!proceso) return { opciones: [], sinTipo: false };
    const tipoFinal = tiposAlmacen.find((t) => String(t.nombre).trim().toUpperCase() === "PRODUCTO FINAL");
    const delCentro = almacenes.filter((a) => Number(a.centroAlmacenId) === Number(proceso.centroAlmacenId));
    const finales = tipoFinal ? delCentro.filter((a) => Number(a.tipoAlmacenId) === Number(tipoFinal.id)) : [];
    const lista = finales.length ? finales : delCentro;
    return { opciones: lista.map((a) => ({ label: a.nombre, value: Number(a.id) })), sinTipo: finales.length === 0 };
  };
  const destinoPT = almacenesProductoTerminado(almacenProcesoId);

  // Insumos SIN stock: se agrega una fila para elegir el producto y escribir cantidad usada y costo unitario
  const agregarConsumo = () => setLineas((prev) => [...prev, { clave: nuevaClave(), seccion: "OTRO_INSUMO", origen: "CONSUMO", productoId: null, producto: "", unidad: "", cantidad: null, precioUnitario: null, razonIgv: 0 }]);
  const cambiarProductoConsumo = async (clave, productoId) => {
    setLineas((prev) => prev.map((l) => (l.clave === clave ? { ...l, productoId } : l)));
    if (!productoId) return;
    try {
      const i = await getProductoInfoParte(productoId);
      setLineas((prev) => prev.map((l) => (l.clave === clave ? { ...l, producto: i.descripcion, unidad: i.unidad } : l)));
    } catch (e) {
      mostrar("error", "No se pudo leer el insumo", mensajeDeError(e, "No se pudo leer la unidad de medida del insumo"));
    }
  };

  // Al escribir el control de envases la cantidad del kardex se recalcula sola: total utilizado entre las unidades por caja
  const cambiarControlEnvase = (clave, campo, valor) =>
    setLineas((prev) => prev.map((l) => {
      if (l.clave !== clave) return l;
      const n = { ...l, [campo]: valor };
      if (conControl(n) && num(n.unidadesPorEmpaque) > 0) n.cantidad = Math.round((totalControl(n) / num(n.unidadesPorEmpaque)) * 1000) / 1000;
      return n;
    }));
  const plantillaControlEnvases = (l) => {
    const campo = (clave, etiqueta, ayuda) => (
      <div className="campo-ayuda" data-pr-tooltip={ayuda} key={clave}>
        <label style={{ display: "block", fontSize: "0.8rem" }}>{etiqueta}</label>
        <InputNumber value={l[clave]} onValueChange={(e) => cambiarControlEnvase(l.clave, clave, e.value)} min={0} minFractionDigits={0} maxFractionDigits={3} disabled={soloLectura} inputStyle={{ width: 130, textAlign: "right" }} />
      </div>
    );
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "end" }}>
        {campo("mermaMaquina", "Merma por máquina", "Envases (latas) que se perdieron por la máquina durante la producción.")}
        {campo("mermaCierre", "Merma por cierre", "Envases (latas) que se perdieron en el cierre (cerradora).")}
        {campo("abolladasFabrica", "Abolladas de fábrica", "Envases (latas) que llegaron abollados de fábrica.")}
        {campo("produccionBuena", "Producción (buenas)", "Envases (latas) que salieron como producto bueno.")}
        <div className="campo-ayuda" data-pr-tooltip="Latas por caja del stock (por ejemplo 48). Convierte el total utilizado en la cantidad del kardex.">
          <label style={{ display: "block", fontSize: "0.8rem" }}>Unidades por caja</label>
          <InputNumber value={l.unidadesPorEmpaque} onValueChange={(e) => cambiarControlEnvase(l.clave, "unidadesPorEmpaque", e.value)} min={0} minFractionDigits={0} maxFractionDigits={3} disabled={soloLectura} inputStyle={{ width: 110, textAlign: "right" }} />
        </div>
        <div className="campo-ayuda" data-pr-tooltip="Suma de merma por máquina, merma por cierre, abolladas de fábrica y producción buena. Todo el total utilizado es costo del producto.">
          <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700 }}>Total utilizado (unidades)</label>
          <b style={{ fontSize: "1.1rem" }}>{formatearNumero(totalControl(l), 0)}</b>
          {num(l.unidadesPorEmpaque) > 0 && conControl(l) && <small style={{ marginLeft: 8, color: "#607d8b" }}>= {formatearNumero(totalControl(l) / num(l.unidadesPorEmpaque), 3)} cajas en el kardex</small>}
        </div>
      </div>
    );
  };

  // El almacén de proceso (que identifica la planta) se elige entre los almacenes de MATERIA PRIMA. Si el parte ya guardado tiene otro tipo de almacén, se conserva
  // en la lista para no perder su valor. Si no hay tipo "MATERIA PRIMA" en el catálogo se ofrecen todos.
  const tipoMateriaPrima = tiposAlmacen.find((t) => String(t.nombre).trim().toUpperCase() === "MATERIA PRIMA");
  const almacenesProceso = tipoMateriaPrima ? almacenes.filter((a) => Number(a.tipoAlmacenId) === Number(tipoMateriaPrima.id) || Number(a.id) === Number(almacenProcesoId)) : almacenes;
  const opcionesProceso = almacenesProceso.map((a) => ({ label: a.nombre, value: Number(a.id) }));

  // Pie de las líneas: un subtotal por sección y el total del costo. El IGV de las facturas es crédito fiscal, no costo.
  const celdaPie = (texto, extra = {}) => <Column footer={texto} footerStyle={{ textAlign: "right", fontWeight: 700, ...extra }} />;
  const relleno = soloLectura ? null : <Column footer="" />;
  const pieLineas = (
    <ColumnGroup>
      {calculo.subtotales.map((sec) => (
        <Row key={sec.value}>
          <Column footer={`Subtotal ${sec.label}${sec.value === "MATERIA_PRIMA" ? ` (${formatearNumero(calculo.pesoKg, 2)} kg · ${formatearNumero(calculo.pesoKg / 1000, 2)} TN)` : ""}${sec.control ? ` (Merma máquina ${formatearNumero(sec.mermaMaquina, 0)} · Merma cierre ${formatearNumero(sec.mermaCierre, 0)} · Abolladas ${formatearNumero(sec.abolladasFabrica, 0)} · Producción buena ${formatearNumero(sec.produccionBuena, 0)} · Total utilizado ${formatearNumero(sec.mermaMaquina + sec.mermaCierre + sec.abolladasFabrica + sec.produccionBuena, 0)} unid.)` : ""}`} colSpan={7} footerStyle={{ textAlign: "right" }} />
          {celdaPie(formatearNumero(sec.subtotal, 2), { fontWeight: 400 })}
          {celdaPie(formatearNumero(sec.igv, 2), { fontWeight: 400 })}
          {celdaPie(formatearNumero(sec.total, 2), { fontWeight: 400 })}
          {relleno}
        </Row>
      ))}
      {calculo.controlInsumos.hay && (
        <Row>
          <Column
            footer={`Control de insumos sin stock: consumo S/ ${formatearNumero(calculo.controlInsumos.consumo, 2)} · facturas descontadas en Otros insumos S/ ${formatearNumero(calculo.controlInsumos.facturas, 2)} · ${calculo.controlInsumos.cuadra ? "CUADRA" : `NO CUADRA: diferencia S/ ${formatearNumero(Math.abs(calculo.controlInsumos.diferencia), 2)}`}`}
            colSpan={soloLectura ? 10 : 11}
            footerStyle={{ textAlign: "right", fontWeight: 700, background: calculo.controlInsumos.cuadra ? "#e8f5e9" : "#fdecea", color: calculo.controlInsumos.cuadra ? "#1b5e20" : "#b71c1c" }}
          />
        </Row>
      )}
      <Row>
        <Column footer="TOTAL COSTO (sin IGV: el IGV es crédito fiscal, no es costo)" colSpan={7} footerStyle={{ textAlign: "right", fontWeight: 700, background: "#e8f5e9" }} />
        {celdaPie(formatearNumero(calculo.costoTotal, 2), { background: "#e8f5e9" })}
        {celdaPie(formatearNumero(calculo.igvTotal, 2), { background: "#e8f5e9" })}
        {celdaPie(formatearNumero(calculo.costoTotal + calculo.igvTotal, 2), { background: "#e8f5e9" })}
        {soloLectura ? null : <Column footer="" footerStyle={{ background: "#e8f5e9" }} />}
      </Row>
    </ColumnGroup>
  );
  // Pie de los productos terminados: unidades totales, rendimiento total, costo total y costo medio por unidad
  const pieProductos = (
    <ColumnGroup>
      <Row>
        <Column footer="TOTAL" colSpan={2} footerStyle={{ textAlign: "right", fontWeight: 700, background: "#e8f5e9" }} />
        {celdaPie(formatearNumero(calculo.totalCantidad, 2), { background: "#e8f5e9" })}
        {celdaPie(`${formatearNumero(calculo.sumaPorcentajes, 2)} %`, { background: "#e8f5e9" })}
        {celdaPie(calculo.rendimiento === null ? "-" : formatearNumero(calculo.rendimiento, 2), { background: "#e8f5e9" })}
        {celdaPie(formatearNumero(calculo.costoTotal, 2), { background: "#e8f5e9" })}
        {celdaPie(formatearNumero(calculo.costoCaja, 4), { background: "#e8f5e9" })}
        {soloLectura ? null : <Column footer="" footerStyle={{ background: "#e8f5e9" }} />}
      </Row>
    </ColumnGroup>
  );
  // Al cambiar el almacén de proceso se quitan los destinos que ya no pertenecen a su planta
  const cambiarAlmacenProceso = (id) => {
    setAlmacenProcesoId(id);
    const opciones = almacenesProductoTerminado(id).opciones;
    const validos = new Set(opciones.map((o) => o.value));
    // Si la planta tiene un solo almacén de producto terminado, se asigna solo a los productos que aún no tienen destino
    const unico = opciones.length === 1 ? opciones[0].value : null;
    const quitados = productos.some((p) => p.almacenId && !validos.has(Number(p.almacenId)));
    setProductos((prev) => prev.map((p) => {
      const invalido = p.almacenId && !validos.has(Number(p.almacenId));
      return !p.almacenId || invalido ? { ...p, almacenId: unico } : p;
    }));
    if (quitados && !unico) mostrar("info", "Almacenes de destino", "Se quitaron los almacenes de destino que no pertenecen a la planta del nuevo almacén de proceso: elíjalos de nuevo.");
    if (unico) mostrar("info", "Almacén de destino", `La planta tiene un solo almacén de producto terminado: se seleccionó ${opciones[0].label}.`);
  };
  const celdaNumero = (clave, campo, dec = 4) => (l) => (
    <InputNumber value={l[campo]} onValueChange={(e) => cambiarLinea(clave(l), campo, e.value)} min={0} minFractionDigits={2} maxFractionDigits={dec} disabled={soloLectura} inputStyle={{ width: "100%", textAlign: "right" }} />
  );

  return (
    <Dialog header={`Parte de Producción${numeroParte ? ` ${numeroParte}` : ""}${soloLectura ? ` - ${estado}` : ""}`} visible={visible} onHide={() => !guardando && onHide()} style={{ width: "98vw", maxWidth: 1700 }} modal
      footer={
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Button type="button" label={soloLectura ? "Cerrar" : "Cancelar"} icon="pi pi-times" severity="secondary" outlined disabled={guardando} onClick={onHide} />
          {!soloLectura && <Button type="button" label="Guardar borrador" icon="pi pi-save" loading={guardando} onClick={guardar} />}
        </div>
      }>
      <Tooltip target=".campo-ayuda" position="top" showDelay={250} style={{ maxWidth: 380 }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        <Caja color="azul" titulo="Cómo se arma el parte">
          <b>1)</b> Datos de la producción. <b>2)</b> Agregue los <b>lotes del stock</b> que consume (materia prima, envases, aceite): de cualquier almacén o planta, de una o varias compras, escribiendo el <b>costo con el que se trabaja</b>.
          <b> 3)</b> Agregue las <b>facturas de compra</b> de maquila y gastos. <b>4)</b> Guarde y, ya revisado, pulse <b>Procesar</b> en la lista: se generan la salida por consumo desde el almacén de cada lote y el ingreso de los productos terminados.
        </Caja>
        {soloLectura && <Caja color="naranja" titulo="Parte procesado">Está en modo consulta. Para corregirlo, use "Revertir" en la lista: elimina sus movimientos de almacén y lo devuelve a borrador.</Caja>}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        <div className="campo-ayuda" data-pr-tooltip="Fecha en que se produjo el lote. Es también la fecha de los movimientos de almacén que se generan al procesar (transferencia, consumo e ingreso del producto terminado)." style={{ flex: "1 1 150px" }}><label style={{ fontWeight: 600 }}>Fecha *</label><Calendar value={fechaParte} onChange={(e) => setFechaParte(e.value)} dateFormat="dd/mm/yy" showIcon disabled={soloLectura} style={{ width: "100%" }} /></div>
        <div className="campo-ayuda" data-pr-tooltip="Marca o etiqueta con la que se envasa este lote (por ejemplo COSTABELLA). Es solo informativa: sale en el encabezado del parte impreso y no mueve stock ni costos." style={{ flex: "1 1 180px" }}><label style={{ fontWeight: 600 }}>Etiqueta (marca)</label><InputText value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} disabled={soloLectura} style={{ width: "100%" }} maxLength={100} /></div>
        <div className="campo-ayuda" data-pr-tooltip="Solo se ofrecen los almacenes de MATERIA PRIMA. Identifica la planta: el producto terminado ingresa a un almacén de producto final de su mismo centro de almacén. Cada lote se consume desde su propio almacén (la materia prima del de materia prima, los insumos del de insumos)." style={{ flex: "2 1 300px" }}><label style={{ fontWeight: 600 }}>Almacén de proceso (planta) *</label><Dropdown value={almacenProcesoId} options={opcionesProceso} onChange={(e) => cambiarAlmacenProceso(e.value)} filter disabled={soloLectura} placeholder="Almacén de materia prima de la planta" style={{ width: "100%" }} /></div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        <div className="campo-ayuda" data-pr-tooltip="Persona responsable de la producción. Sale al pie del parte impreso." style={{ flex: "1 1 320px" }}><label style={{ fontWeight: 600 }}>Responsable de producción</label><Dropdown value={responsableId} options={personal.map((p) => ({ label: `${p.apellidos} ${p.nombres}`, value: Number(p.id) }))} onChange={(e) => setResponsableId(e.value)} filter showClear disabled={soloLectura} style={{ width: "100%" }} /></div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 4 }}>
        <h4 style={{ margin: 0 }}>Productos terminados</h4>
        {!soloLectura && <Button type="button" label="Agregar producto terminado" icon="pi pi-plus" size="small" outlined onClick={agregarProducto} className="campo-ayuda" data-pr-tooltip="Una misma producción puede dar más de un producto (por ejemplo dos presentaciones). Cada uno ingresa a su almacén, con su cantidad y su parte del costo." style={{ width: "auto" }} />}
        {productos.length > 1 && (
          <div className="campo-ayuda" data-pr-tooltip="Por defecto el costo se reparte en proporción a la cantidad de cada producto en su unidad de medida (si las unidades difieren, por su peso equivalente). Márquelo para escribir usted el porcentaje de cada producto; deben sumar 100." style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Checkbox inputId="chkRepartoManual" checked={repartoManual} onChange={(e) => alternarReparto(e.checked)} disabled={soloLectura} />
            <label htmlFor="chkRepartoManual">Repartir el costo manualmente por porcentaje</label>
          </div>
        )}
      </div>
      <DataTable value={calculo.filasProducto} footerColumnGroup={pieProductos} size="small" stripedRows showGridlines dataKey="clave" style={{ marginBottom: 10 }} emptyMessage="Agregue al menos un producto terminado">
        <Column header="Producto terminado *" style={{ minWidth: 300 }} body={(p) => <ProductoSelector value={p.productoId} onChange={(id) => cambiarProducto(p.clave, id)} label="" disabled={soloLectura} placeholder="Seleccione el producto terminado" />} />
        <Column header="Almacén donde ingresa *" style={{ minWidth: 260 }} body={(p) => (
          <div className="campo-ayuda" data-pr-tooltip="Solo se ofrecen los almacenes de producto terminado del mismo centro de almacén (planta) que el almacén de proceso. Elija primero el almacén de proceso.">
            <Dropdown value={p.almacenId} options={destinoPT.opciones} onChange={(e) => cambiarProd(p.clave, "almacenId", e.value)} filter disabled={soloLectura || !almacenProcesoId} placeholder={almacenProcesoId ? "Almacén de destino" : "Elija primero el almacén de proceso"} emptyMessage="No hay almacenes en esa planta" style={{ width: "100%" }} />
            {destinoPT.sinTipo && almacenProcesoId && <small style={{ color: "#e65100" }}>La planta no tiene almacén de producto final: se muestran todos sus almacenes.</small>}
          </div>
        )} />
        <Column header="Cantidad *" style={{ width: 170 }} body={(p) => (
          <div className="campo-ayuda" data-pr-tooltip="Cantidad producida en la unidad de medida del producto (por ejemplo cajas). Con ella se reparte el costo y se calcula el costo unitario.">
            <InputNumber value={p.cantidad} onValueChange={(e) => cambiarProd(p.clave, "cantidad", e.value)} min={0} minFractionDigits={0} maxFractionDigits={3} disabled={soloLectura} inputStyle={{ width: "100%", textAlign: "right" }} />
            <small style={{ color: "#607d8b" }}>{infoProd[p.productoId]?.unidad || ""}</small>
          </div>
        )} />
        <Column header="% del costo" style={{ width: 120 }} body={(p) => (repartoManual
          ? <InputNumber value={p.porcentajeCosto ?? p.porcentaje} onValueChange={(e) => cambiarProd(p.clave, "porcentajeCosto", e.value)} min={0} max={100} minFractionDigits={2} maxFractionDigits={4} disabled={soloLectura} inputStyle={{ width: "100%", textAlign: "right" }} />
          : <span style={{ display: "block", textAlign: "right" }}>{formatearNumero(p.porcentaje, 2)} %</span>)} />
        <Column header="Rendimiento" align="right" alignHeader="right" style={{ width: 125 }} body={(p) => (
          <span className="campo-ayuda" data-pr-tooltip="Unidades de este producto por tonelada de materia prima: su cantidad entre las toneladas de la sección Materia prima. El rendimiento total del parte es la suma de todos los productos.">
            {p.rendimiento === null ? "-" : formatearNumero(p.rendimiento, 2)}
          </span>
        )} />
        <Column header="Costo S/" body={(p) => formatearNumero(p.costo, 2)} align="right" alignHeader="right" style={{ width: 120 }} />
        <Column header="Costo unitario S/" body={(p) => formatearNumero(p.costoUnitario, 4)} align="right" alignHeader="right" style={{ width: 130 }} />
        {!soloLectura && <Column header="" style={{ width: 50 }} body={(p) => <Button type="button" icon="pi pi-trash" text severity="danger" disabled={productos.length === 1} onClick={() => quitarProducto(p.clave)} />} />}
      </DataTable>
      {repartoManual && Math.abs(calculo.sumaPorcentajes - 100) > 0.01 && <small style={{ color: "#c62828", display: "block", marginBottom: 8 }}>Los porcentajes suman {formatearNumero(calculo.sumaPorcentajes, 2)} %: deben sumar 100.</small>}

      {!soloLectura && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "end", marginBottom: 8 }}>
          <div className="campo-ayuda" data-pr-tooltip="Sección en la que se ubicarán las líneas que agregue: Materia prima (define el rendimiento), Insumos con stock (envases, aceite... del kardex), Otros insumos (ayudín, sal, gasa, etiquetas... facturados) o Servicio de maquila. Los lotes del stock van a Materia prima o Insumos con stock; las facturas, a Otros insumos o Servicio de maquila. También puede cambiarla en cada línea." style={{ minWidth: 230 }}>
            <label style={{ display: "block", fontWeight: 600, fontSize: "0.85rem" }}>Sección de las líneas que agregue</label>
            <Dropdown value={seccionNueva} options={SECCIONES} onChange={(e) => setSeccionNueva(e.value)} style={{ width: "100%" }} />
          </div>
          <Button type="button" label="Agregar lotes del stock" icon="pi pi-box" outlined onClick={() => setVerLotes(true)} className="campo-ayuda" data-pr-tooltip="Consume mercadería del kardex (pesca, envases, aceite...) de cualquier almacén o planta. Usted escribe la cantidad y el costo con el que se trabaja en el parte." />
          <Button type="button" label="Agregar consumo de insumos" icon="pi pi-list" outlined severity="secondary" onClick={agregarConsumo} className="campo-ayuda" data-pr-tooltip="Detalle de los insumos que NO controla en stock (etiquetas, sal, ayudín, gasa, alcohol, sacagrasa, cola sintética...): producto, cantidad usada y costo unitario. Su costo total debe cuadrar con el monto descontado de las facturas de gasto en Otros insumos." style={{ width: "auto" }} />
          <Button type="button" label="Agregar facturas de compra" icon="pi pi-file" outlined severity="help" onClick={() => setVerFacturas(true)} className="campo-ayuda" data-pr-tooltip="Carga al costo del parte los servicios y gastos facturados (maquila, ayudín, sal, gasa, etiquetas...) que no pasan por el almacén. Usted elige la cantidad a consumir de cada factura." />
        </div>
      )}

      <DataTable value={calculo.filas} footerColumnGroup={pieLineas} size="small" stripedRows showGridlines dataKey="clave" emptyMessage="Aún no agregó líneas: use los botones de arriba"
        expandedRows={expandidas} onRowToggle={(e) => setExpandidas(e.data)}
        rowExpansionTemplate={(l) => l.seccion === "INSUMO_STOCK" ? plantillaControlEnvases(l) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <div className="campo-ayuda" data-pr-tooltip="Fecha en que la materia prima llegó a la planta."><label style={{ display: "block", fontSize: "0.8rem" }}>Fecha ingreso a planta</label><Calendar value={l.fechaIngresoPlanta} onChange={(e) => cambiarLinea(l.clave, "fechaIngresoPlanta", e.value)} dateFormat="dd/mm/yy" showIcon disabled={soloLectura} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Número de la guía con la que la materia prima ingresó a la planta."><label style={{ display: "block", fontSize: "0.8rem" }}>Guía ingreso a planta</label><InputText value={l.guiaIngresoPlanta || ""} onChange={(e) => cambiarLinea(l.clave, "guiaIngresoPlanta", e.target.value)} disabled={soloLectura} maxLength={40} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Número de la guía que figura en la factura del proveedor."><label style={{ display: "block", fontSize: "0.8rem" }}>N° guía factura</label><InputText value={l.guiaFactura || ""} onChange={(e) => cambiarLinea(l.clave, "guiaFactura", e.target.value)} disabled={soloLectura} maxLength={40} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Cantidad de cubetas o envases de materia prima recibidos."><label style={{ display: "block", fontSize: "0.8rem" }}>N° cubetas</label><InputNumber value={l.cubetas} onValueChange={(e) => cambiarLinea(l.clave, "cubetas", e.value)} min={0} disabled={soloLectura} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Kilos que contiene cada cubeta."><label style={{ display: "block", fontSize: "0.8rem" }}>Kg por cubeta</label><InputNumber value={l.kgPorCubeta} onValueChange={(e) => cambiarLinea(l.clave, "kgPorCubeta", e.value)} min={0} minFractionDigits={2} disabled={soloLectura} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Kilos totales de materia prima de esta línea. Con la suma de la sección Pesca se calcula el rendimiento. Si lo deja vacío se usa la cantidad."><label style={{ display: "block", fontSize: "0.8rem" }}>Peso total (kg)</label><InputNumber value={l.pesoKg} onValueChange={(e) => cambiarLinea(l.clave, "pesoKg", e.value)} min={0} minFractionDigits={2} disabled={soloLectura} /></div>
          </div>
        )}>
        <Column expander={(l) => l.seccion === "MATERIA_PRIMA" || (l.seccion === "INSUMO_STOCK" && l.origen === "STOCK")} style={{ width: 40 }} />
        <Column header="Sección" style={{ width: 190 }} body={(l) => <Dropdown value={l.seccion} options={SECCIONES} onChange={(e) => cambiarLinea(l.clave, "seccion", e.value)} disabled={soloLectura} style={{ width: "100%" }} />} />
        <Column header="Origen" style={{ width: 90 }} body={(l) => <Tag severity={l.origen === "STOCK" ? "info" : l.origen === "CONSUMO" ? "warning" : "help"} value={l.origen === "STOCK" ? "STOCK" : l.origen === "CONSUMO" ? "CONSUMO" : "FACTURA"} />} />
        <Column header="Producto / servicio" style={{ minWidth: 220 }} body={(l) => l.origen === "CONSUMO" ? <ProductoSelector value={l.productoId} onChange={(id) => cambiarProductoConsumo(l.clave, id)} label="" disabled={soloLectura} placeholder="Seleccione el insumo" /> : <span>{l.producto}<br /><small>{l.origen === "STOCK" ? `${l.almacenOrigen}${l.factura ? ` · ${l.factura}` : ""}` : `Factura ${l.factura}`}</small></span>} />
        <Column header="Proveedor" field="proveedor" style={{ minWidth: 170 }} />
        <Column header="Cantidad" style={{ width: 130 }} body={(l) => (l.origen === "COMPRA" ? <small className="campo-ayuda" data-pr-tooltip="Las facturas de gasto se descuentan por monto global: no llevan cantidad.">Monto global</small> : conControl(l) ? <span className="campo-ayuda" data-pr-tooltip="Cantidad del kardex = total utilizado entre las unidades por caja (ver el control de envases en la fila desplegable).">{formatearNumero(l.cantidad, 3)}</span> : <div>{celdaNumero((x) => x.clave, "cantidad")(l)}{l.origen === "CONSUMO" && l.unidad ? <small style={{ color: "#607d8b" }}>{l.unidad}</small> : null}</div>)} />
        <Column header="Costo unitario / monto S/" style={{ width: 170 }} body={(l) => (
          <div>
            <InputNumber value={l.precioUnitario} onValueChange={(e) => cambiarLinea(l.clave, "precioUnitario", e.value)} min={0} minFractionDigits={2} maxFractionDigits={6} disabled={soloLectura} inputStyle={{ width: "100%", textAlign: "right" }} />
            {l.origen === "STOCK" && l.costoKardexReferencia !== null && l.costoKardexReferencia !== undefined && Math.abs(num(l.precioUnitario) - num(l.costoKardexReferencia)) > 0.00005 && (
              <small style={{ color: "#e65100" }}>Kardex prom.: {formatearNumero(l.costoKardexReferencia, 4)}</small>
            )}
          </div>
        )} />
        <Column header="Subtotal" body={(l) => (l.origen === "CONSUMO" ? <span className="campo-ayuda" style={{ color: "#6a1b9a" }} data-pr-tooltip="Costo total del consumo de este insumo (cantidad por costo unitario). Es un control: no suma al costo del parte y debe cuadrar con el monto descontado de las facturas de gasto en Otros insumos.">{formatearNumero(l.subtotal, 2)}</span> : formatearNumero(l.subtotal, 2))} align="right" alignHeader="right" style={{ width: 110 }} />
        <Column header="IGV" body={(l) => formatearNumero(l.igv, 2)} align="right" alignHeader="right" style={{ width: 90 }} />
        <Column header="Total" body={(l) => formatearNumero(l.total, 2)} align="right" alignHeader="right" style={{ width: 110 }} />
        {!soloLectura && <Column header="" style={{ width: 50 }} body={(l) => <Button type="button" icon="pi pi-trash" text severity="danger" onClick={() => quitarLinea(l.clave)} />} />}
      </DataTable>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
        <div className="campo-ayuda" data-pr-tooltip="Notas del parte. Salen en el reporte impreso." style={{ flex: "1 1 100%" }}>
          <label style={{ fontWeight: 600 }}>Observaciones</label>
          <InputTextarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} rows={3} disabled={soloLectura} style={{ width: "100%" }} />
        </div>
      </div>

      <SeleccionarLotesStockDialog visible={verLotes} onHide={() => setVerLotes(false)} empresaId={empresaId} toast={toast} onConfirmar={agregarLotes} pedirCosto almacenInicialId={almacenProcesoId} excluirSaldoIds={lineas.map((l) => l.saldoDetProductoClienteId).filter(Boolean)} titulo="Lotes del stock que consume el parte" />
      <SeleccionarFacturasCompraDialog visible={verFacturas} onHide={() => setVerFacturas(false)} empresaId={empresaId} parteId={parteId} toast={toast} onConfirmar={agregarFacturas} excluirDetalleIds={lineas.map((l) => l.detalleOrdenCompraId).filter(Boolean)} />
    </Dialog>
  );
}
