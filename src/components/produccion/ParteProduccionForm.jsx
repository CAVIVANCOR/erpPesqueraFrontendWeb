// src/components/produccion/ParteProduccionForm.jsx
// Ficha del PARTE DE PRODUCCIÓN (borrador). Arma el costo del producto terminado con dos tipos de línea:
//  - STOCK: lotes del kardex (pesca, aceite, envases...) de cualquier almacén o planta, con el costo que el usuario fija para el parte.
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
import ProductoSelector from "../common/ProductoSelector";
import SeleccionarLotesStockDialog from "./SeleccionarLotesStockDialog";
import SeleccionarFacturasCompraDialog from "./SeleccionarFacturasCompraDialog";
import { getAlmacenes } from "../../api/almacen";
import { getPersonalActivoPorEmpresa } from "../../api/personal";
import { getParteProduccion, crearParteProduccion, actualizarParteProduccion } from "../../api/parteProduccion";
import { formatearNumero } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

export const SECCIONES = [
  { label: "Pesca (materia prima)", value: "PESCA" },
  { label: "Envases", value: "ENVASE" },
  { label: "Aceite", value: "ACEITE" },
  { label: "Servicio de maquila", value: "MAQUILA" },
  { label: "Etiquetas", value: "ETIQUETA" },
  { label: "Insumos de producción", value: "INSUMO" },
  { label: "Insumos de empaque", value: "EMPAQUE" },
];

const num = (v) => Number(v || 0);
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
  const [personal, setPersonal] = useState([]);
  const [fechaParte, setFechaParte] = useState(new Date());
  const [etiqueta, setEtiqueta] = useState("");
  const [almacenProcesoId, setAlmacenProcesoId] = useState(null);
  const [almacenPtId, setAlmacenPtId] = useState(null);
  const [productoTerminadoId, setProductoTerminadoId] = useState(null);
  const [cajas, setCajas] = useState(null);
  const [latas, setLatas] = useState(null);
  const [responsableId, setResponsableId] = useState(null);
  const [observaciones, setObservaciones] = useState("");
  const [lineas, setLineas] = useState([]);
  const [numeroParte, setNumeroParte] = useState(null);
  const [estado, setEstado] = useState("BORRADOR");
  const [seccionNueva, setSeccionNueva] = useState("PESCA");
  const [verLotes, setVerLotes] = useState(false);
  const [verFacturas, setVerFacturas] = useState(false);
  const [expandidas, setExpandidas] = useState({});
  const [guardando, setGuardando] = useState(false);

  const soloLectura = estado !== "BORRADOR";
  const mostrar = (severity, summary, detail) => toast?.current?.show({ severity, summary, detail, life: severity === "error" ? 9000 : 6000 });

  useEffect(() => {
    if (!visible) return;
    getAlmacenes().then((a) => setAlmacenes(a.filter((x) => x.activo !== false))).catch(() => {});
    getPersonalActivoPorEmpresa(empresaId).then(setPersonal).catch(() => setPersonal([]));
    setExpandidas({});
    if (!parteId) {
      setFechaParte(new Date()); setEtiqueta(""); setAlmacenProcesoId(null); setAlmacenPtId(null); setProductoTerminadoId(null); setCajas(null); setLatas(null);
      setResponsableId(null); setObservaciones(""); setLineas([]); setNumeroParte(null); setEstado("BORRADOR"); setSeccionNueva("PESCA");
      return;
    }
    getParteProduccion(parteId)
      .then((p) => {
        setFechaParte(new Date(p.fechaParte)); setEtiqueta(p.etiqueta || ""); setAlmacenProcesoId(p.almacenProcesoId); setAlmacenPtId(p.almacenProductoTerminadoId);
        setProductoTerminadoId(p.productoTerminadoId); setCajas(p.cajas); setLatas(p.latas); setResponsableId(p.responsableId); setObservaciones(p.observaciones || "");
        setNumeroParte(p.numeroParte); setEstado(p.estado);
        setLineas(p.detalles.map((d) => ({
          clave: nuevaClave(), seccion: d.seccion, origen: d.origen, saldoDetProductoClienteId: d.saldoDetProductoClienteId, detalleOrdenCompraId: d.detalleOrdenCompraId,
          producto: d.producto, proveedor: d.proveedor, proveedorId: d.proveedorId, almacenOrigen: d.almacenOrigen, factura: d.factura, unidad: d.unidad,
          cantidad: d.cantidad, precioUnitario: d.precioUnitario, costoKardexReferencia: d.costoKardexReferencia, razonIgv: d.subtotal > 0 ? d.igv / d.subtotal : 0,
          pesoKg: d.pesoKg, guiaIngresoPlanta: d.guiaIngresoPlanta, guiaFactura: d.guiaFactura, fechaIngresoPlanta: d.fechaIngresoPlanta ? new Date(d.fechaIngresoPlanta) : null, cubetas: d.cubetas, kgPorCubeta: d.kgPorCubeta,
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
        clave: nuevaClave(), seccion: seccionNueva, origen: "STOCK", saldoDetProductoClienteId: lote.saldoId, producto: lote.producto, proveedor: lote.proveedor, proveedorId: lote.proveedorId, almacenOrigen: lote.almacen, factura: lote.compra, unidad: lote.unidad,
        cantidad, precioUnitario: costo, costoKardexReferencia: lote.costoPromedio, razonIgv: 0, pesoKg: seccionNueva === "PESCA" ? cantidad : null, guiaIngresoPlanta: lote.guia || "", guiaFactura: "", fechaIngresoPlanta: lote.fechaIngreso ? new Date(lote.fechaIngreso) : null,
      })),
    ]);
    setVerLotes(false);
  };
  const agregarFacturas = (items) => {
    setLineas((prev) => [
      ...prev,
      ...items.map(({ linea, cantidad, precio }) => ({
        clave: nuevaClave(), seccion: seccionNueva, origen: "COMPRA", detalleOrdenCompraId: linea.detalleOrdenCompraId, producto: linea.producto, proveedor: linea.proveedor, proveedorId: linea.proveedorId, factura: linea.factura, unidad: linea.unidad,
        cantidad, precioUnitario: precio, razonIgv: linea.razonIgv, pesoKg: null,
      })),
    ]);
    setVerFacturas(false);
  };

  // Importes en vivo: el IGV solo existe en líneas de compra y NO es costo
  const calculo = useMemo(() => {
    const filas = lineas.map((l) => { const subtotal = r2(num(l.cantidad) * num(l.precioUnitario)); const igv = l.origen === "COMPRA" ? r2(subtotal * num(l.razonIgv)) : 0; return { ...l, subtotal, igv, total: r2(subtotal + igv) }; });
    const costoTotal = r2(filas.reduce((a, l) => a + l.subtotal, 0));
    const igvTotal = r2(filas.reduce((a, l) => a + l.igv, 0));
    const pesoKg = filas.filter((l) => l.seccion === "PESCA").reduce((a, l) => a + num(l.pesoKg ?? l.cantidad), 0);
    return { filas, costoTotal, igvTotal, pesoKg, costoCaja: num(cajas) > 0 ? costoTotal / num(cajas) : 0, rendimiento: pesoKg > 0 && num(cajas) > 0 ? num(cajas) / (pesoKg / 1000) : null };
  }, [lineas, cajas]);

  const guardar = async () => {
    const falta = !fechaParte ? "la fecha del parte" : !almacenProcesoId ? "el almacén de proceso de la planta" : !almacenPtId ? "el almacén del producto terminado" : !productoTerminadoId ? "el producto terminado" : !(num(cajas) > 0) ? "las cajas producidas" : lineas.length === 0 ? "al menos una línea (lote del stock o factura de compra)" : null;
    if (falta) return mostrar("warn", "Falta un dato obligatorio", `Indique ${falta}.`);
    setGuardando(true);
    try {
      // Las fechas del parte y de ingreso a planta se guardan: ISO (medianoche local), nunca texto YYYY-MM-DD
      const datos = {
        empresaId, fechaParte: fechaParte.toISOString(), etiqueta, almacenProcesoId, almacenProductoTerminadoId: almacenPtId, productoTerminadoId, cajas, latas, responsableId, observaciones,
        detalles: lineas.map((l) => ({
          seccion: l.seccion, origen: l.origen, saldoDetProductoClienteId: l.saldoDetProductoClienteId, detalleOrdenCompraId: l.detalleOrdenCompraId, cantidad: l.cantidad, precioUnitario: l.precioUnitario,
          pesoKg: l.pesoKg, proveedorId: l.proveedorId, costoKardexReferencia: l.costoKardexReferencia, guiaIngresoPlanta: l.guiaIngresoPlanta, guiaFactura: l.guiaFactura,
          fechaIngresoPlanta: l.fechaIngresoPlanta ? l.fechaIngresoPlanta.toISOString() : null, cubetas: l.cubetas, kgPorCubeta: l.kgPorCubeta,
        })),
      };
      const r = parteId ? await actualizarParteProduccion(parteId, datos) : await crearParteProduccion(datos);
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
          <b>1)</b> Datos de la producción. <b>2)</b> Agregue los <b>lotes del stock</b> que consume (pesca, envases, aceite): de cualquier almacén o planta, de una o varias compras, escribiendo el <b>costo con el que se trabaja</b>.
          <b> 3)</b> Agregue las <b>facturas de compra</b> de maquila y gastos. <b>4)</b> Guarde y, ya revisado, pulse <b>Procesar</b> en la lista: se generan la transferencia a proceso, la salida por consumo y el ingreso del producto terminado.
        </Caja>
        {soloLectura && <Caja color="naranja" titulo="Parte procesado">Está en modo consulta. Para corregirlo, use "Revertir" en la lista: elimina sus movimientos de almacén y lo devuelve a borrador.</Caja>}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        <div className="campo-ayuda" data-pr-tooltip="Fecha en que se produjo el lote. Es también la fecha de los movimientos de almacén que se generan al procesar (transferencia, consumo e ingreso del producto terminado)." style={{ flex: "1 1 150px" }}><label style={{ fontWeight: 600 }}>Fecha *</label><Calendar value={fechaParte} onChange={(e) => setFechaParte(e.value)} dateFormat="dd/mm/yy" showIcon disabled={soloLectura} style={{ width: "100%" }} /></div>
        <div className="campo-ayuda" data-pr-tooltip="Marca o etiqueta con la que se envasa este lote (por ejemplo COSTABELLA). Es solo informativa: sale en el encabezado del parte impreso y no mueve stock ni costos." style={{ flex: "1 1 180px" }}><label style={{ fontWeight: 600 }}>Etiqueta (marca)</label><InputText value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} disabled={soloLectura} style={{ width: "100%" }} maxLength={100} /></div>
        <div className="campo-ayuda" data-pr-tooltip="Almacén de la planta donde se transforma la mercadería. A él viajan los lotes que consume el parte y de él sale el consumo." style={{ flex: "2 1 300px" }}><label style={{ fontWeight: 600 }}>Almacén de proceso (planta) *</label><Dropdown value={almacenProcesoId} options={opcionesAlmacen} onChange={(e) => setAlmacenProcesoId(e.value)} filter disabled={soloLectura} placeholder="Almacén donde se produce" style={{ width: "100%" }} /></div>
        <div className="campo-ayuda" data-pr-tooltip="Almacén donde ingresa el producto terminado cuando se procesa el parte." style={{ flex: "2 1 300px" }}><label style={{ fontWeight: 600 }}>Almacén del producto terminado *</label><Dropdown value={almacenPtId} options={opcionesAlmacen} onChange={(e) => setAlmacenPtId(e.value)} filter disabled={soloLectura} placeholder="Donde ingresa el producto" style={{ width: "100%" }} /></div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        <div className="campo-ayuda" data-pr-tooltip="Producto que se obtiene (por ejemplo FILETE DE BONITO EN ACEITE VEGETAL). Ingresa al kardex por el número de cajas, al costo por caja que calcula el parte." style={{ flex: "3 1 340px" }}><ProductoSelector value={productoTerminadoId} onChange={setProductoTerminadoId} label="Producto terminado *" disabled={soloLectura} placeholder="Seleccione el producto terminado" /></div>
        <div className="campo-ayuda" data-pr-tooltip="Cajas producidas. El costo total del parte se divide entre estas cajas para obtener el costo del producto terminado, y con ellas se calcula el rendimiento (cajas por tonelada de pesca)." style={{ flex: "1 1 130px" }}><label style={{ fontWeight: 600 }}>Cajas *</label><InputNumber value={cajas} onValueChange={(e) => setCajas(e.value)} min={0} minFractionDigits={0} maxFractionDigits={3} disabled={soloLectura} inputStyle={{ width: "100%", textAlign: "right" }} /></div>
        <div className="campo-ayuda" data-pr-tooltip="Total de latas producidas. Es informativo: sale en el reporte del parte." style={{ flex: "1 1 130px" }}><label style={{ fontWeight: 600 }}>Latas</label><InputNumber value={latas} onValueChange={(e) => setLatas(e.value)} min={0} minFractionDigits={0} maxFractionDigits={3} disabled={soloLectura} inputStyle={{ width: "100%", textAlign: "right" }} /></div>
        <div className="campo-ayuda" data-pr-tooltip="Persona responsable de la producción. Sale al pie del parte impreso." style={{ flex: "2 1 260px" }}><label style={{ fontWeight: 600 }}>Responsable de producción</label><Dropdown value={responsableId} options={personal.map((p) => ({ label: `${p.apellidos} ${p.nombres}`, value: Number(p.id) }))} onChange={(e) => setResponsableId(e.value)} filter showClear disabled={soloLectura} style={{ width: "100%" }} /></div>
      </div>

      {!soloLectura && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "end", marginBottom: 8 }}>
          <div className="campo-ayuda" data-pr-tooltip="Sección del reporte donde se ubicarán las líneas que agregue a continuación (pesca, envases, aceite, maquila...). Solo agrupa el reporte; también puede cambiarla en cada línea." style={{ minWidth: 230 }}>
            <label style={{ display: "block", fontWeight: 600, fontSize: "0.85rem" }}>Sección de las líneas que agregue</label>
            <Dropdown value={seccionNueva} options={SECCIONES} onChange={(e) => setSeccionNueva(e.value)} style={{ width: "100%" }} />
          </div>
          <Button type="button" label="Agregar lotes del stock" icon="pi pi-box" outlined onClick={() => setVerLotes(true)} className="campo-ayuda" data-pr-tooltip="Consume mercadería del kardex (pesca, envases, aceite...) de cualquier almacén o planta. Usted escribe la cantidad y el costo con el que se trabaja en el parte." />
          <Button type="button" label="Agregar facturas de compra" icon="pi pi-file" outlined severity="help" onClick={() => setVerFacturas(true)} className="campo-ayuda" data-pr-tooltip="Carga al costo del parte los servicios y gastos facturados (maquila, ayudín, sal, gasa, etiquetas...) que no pasan por el almacén. Usted elige la cantidad a consumir de cada factura." />
        </div>
      )}

      <DataTable value={calculo.filas} size="small" stripedRows showGridlines dataKey="clave" emptyMessage="Aún no agregó líneas: use los botones de arriba"
        expandedRows={expandidas} onRowToggle={(e) => setExpandidas(e.data)}
        rowExpansionTemplate={(l) => (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <div className="campo-ayuda" data-pr-tooltip="Fecha en que la pesca llegó a la planta."><label style={{ display: "block", fontSize: "0.8rem" }}>Fecha ingreso a planta</label><Calendar value={l.fechaIngresoPlanta} onChange={(e) => cambiarLinea(l.clave, "fechaIngresoPlanta", e.value)} dateFormat="dd/mm/yy" showIcon disabled={soloLectura} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Número de la guía con la que la pesca ingresó a la planta."><label style={{ display: "block", fontSize: "0.8rem" }}>Guía ingreso a planta</label><InputText value={l.guiaIngresoPlanta || ""} onChange={(e) => cambiarLinea(l.clave, "guiaIngresoPlanta", e.target.value)} disabled={soloLectura} maxLength={40} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Número de la guía que figura en la factura del proveedor."><label style={{ display: "block", fontSize: "0.8rem" }}>N° guía factura</label><InputText value={l.guiaFactura || ""} onChange={(e) => cambiarLinea(l.clave, "guiaFactura", e.target.value)} disabled={soloLectura} maxLength={40} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Cantidad de cubetas (cubos) de pesca recibidas."><label style={{ display: "block", fontSize: "0.8rem" }}>N° cubetas</label><InputNumber value={l.cubetas} onValueChange={(e) => cambiarLinea(l.clave, "cubetas", e.value)} min={0} disabled={soloLectura} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Kilos que contiene cada cubeta."><label style={{ display: "block", fontSize: "0.8rem" }}>Kg por cubeta</label><InputNumber value={l.kgPorCubeta} onValueChange={(e) => cambiarLinea(l.clave, "kgPorCubeta", e.value)} min={0} minFractionDigits={2} disabled={soloLectura} /></div>
            <div className="campo-ayuda" data-pr-tooltip="Kilos totales de pesca de esta línea. Con la suma de la sección Pesca se calcula el rendimiento. Si lo deja vacío se usa la cantidad."><label style={{ display: "block", fontSize: "0.8rem" }}>Peso total (kg)</label><InputNumber value={l.pesoKg} onValueChange={(e) => cambiarLinea(l.clave, "pesoKg", e.value)} min={0} minFractionDigits={2} disabled={soloLectura} /></div>
          </div>
        )}>
        <Column expander={(l) => l.seccion === "PESCA"} style={{ width: 40 }} />
        <Column header="Sección" style={{ width: 190 }} body={(l) => <Dropdown value={l.seccion} options={SECCIONES} onChange={(e) => cambiarLinea(l.clave, "seccion", e.value)} disabled={soloLectura} style={{ width: "100%" }} />} />
        <Column header="Origen" style={{ width: 90 }} body={(l) => <Tag severity={l.origen === "STOCK" ? "info" : "help"} value={l.origen === "STOCK" ? "STOCK" : "FACTURA"} />} />
        <Column header="Producto / servicio" style={{ minWidth: 220 }} body={(l) => <span>{l.producto}<br /><small>{l.origen === "STOCK" ? `${l.almacenOrigen}${l.factura ? ` · ${l.factura}` : ""}` : `Factura ${l.factura}`}</small></span>} />
        <Column header="Proveedor" field="proveedor" style={{ minWidth: 170 }} />
        <Column header="Cantidad" style={{ width: 130 }} body={celdaNumero((l) => l.clave, "cantidad")} />
        <Column header="Costo unitario S/" style={{ width: 150 }} body={(l) => (
          <div>
            <InputNumber value={l.precioUnitario} onValueChange={(e) => cambiarLinea(l.clave, "precioUnitario", e.value)} min={0} minFractionDigits={2} maxFractionDigits={6} disabled={soloLectura} inputStyle={{ width: "100%", textAlign: "right" }} />
            {l.origen === "STOCK" && l.costoKardexReferencia !== null && l.costoKardexReferencia !== undefined && Math.abs(num(l.precioUnitario) - num(l.costoKardexReferencia)) > 0.00005 && (
              <small style={{ color: "#e65100" }}>Kardex prom.: {formatearNumero(l.costoKardexReferencia, 4)}</small>
            )}
          </div>
        )} />
        <Column header="Subtotal" body={(l) => formatearNumero(l.subtotal, 2)} align="right" alignHeader="right" style={{ width: 110 }} />
        <Column header="IGV" body={(l) => formatearNumero(l.igv, 2)} align="right" alignHeader="right" style={{ width: 90 }} />
        <Column header="Total" body={(l) => formatearNumero(l.total, 2)} align="right" alignHeader="right" style={{ width: 110 }} />
        {!soloLectura && <Column header="" style={{ width: 50 }} body={(l) => <Button type="button" icon="pi pi-trash" text severity="danger" onClick={() => quitarLinea(l.clave)} />} />}
      </DataTable>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
        <Caja color="verde" titulo="Costo del producto terminado">
          Costo total (sin IGV): <b>S/ {formatearNumero(calculo.costoTotal, 2)}</b> · Costo por caja: <b>S/ {formatearNumero(calculo.costoCaja, 4)}</b><br />
          Pesca: <b>{formatearNumero(calculo.pesoKg, 2)} kg</b> ({formatearNumero(calculo.pesoKg / 1000, 2)} TN) · Rendimiento: <b>{calculo.rendimiento === null ? "-" : `${formatearNumero(calculo.rendimiento, 2)} cajas por TN`}</b><br />
          IGV de las facturas (crédito fiscal, no es costo): S/ {formatearNumero(calculo.igvTotal, 2)}
        </Caja>
        <div className="campo-ayuda" data-pr-tooltip="Notas del parte. Salen en el reporte impreso." style={{ flex: "2 1 320px" }}>
          <label style={{ fontWeight: 600 }}>Observaciones</label>
          <InputTextarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} rows={3} disabled={soloLectura} style={{ width: "100%" }} />
        </div>
      </div>

      <SeleccionarLotesStockDialog visible={verLotes} onHide={() => setVerLotes(false)} empresaId={empresaId} toast={toast} onConfirmar={agregarLotes} pedirCosto almacenInicialId={almacenProcesoId} excluirSaldoIds={lineas.map((l) => l.saldoDetProductoClienteId).filter(Boolean)} titulo="Lotes del stock que consume el parte" />
      <SeleccionarFacturasCompraDialog visible={verFacturas} onHide={() => setVerFacturas(false)} empresaId={empresaId} parteId={parteId} toast={toast} onConfirmar={agregarFacturas} excluirDetalleIds={lineas.map((l) => l.detalleOrdenCompraId).filter(Boolean)} />
    </Dialog>
  );
}
