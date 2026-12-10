// src/components/common/EstadoCuentaProveedorDialog.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { SelectButton } from "primereact/selectbutton";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { ProgressBar } from "primereact/progressbar";
import { ProgressSpinner } from "primereact/progressspinner";
import { Toast } from "primereact/toast";
import IrAOrdenCompraEditar from "./IrAOrdenCompraEditar";
import { getEstadoCuentaProveedor } from "../../api/cuentasPorCobrarPagar/cuentaPorPagar";
import { mensajeDeError } from "../../utils/mensajeError";
import { formatearNumero, formatearFecha } from "../../utils/utils";

// Clasificación de una deuda para filtros, colores y totales (un solo lugar para que todo coincida)
const ESTADOS = {
  PENDIENTE: { etiqueta: "PENDIENTE", severity: "info" },
  PARCIAL: { etiqueta: "PAGO PARCIAL", severity: "warning" },
  VENCIDA: { etiqueta: "VENCIDA", severity: "danger" },
  PAGADA: { etiqueta: "PAGADA", severity: "success" },
  ANULADA: { etiqueta: "ANULADA", severity: "secondary" },
  CANJEADA: { etiqueta: "CANJEADA", severity: "secondary" },
};

const FILTROS = [
  { label: "Todos", value: "TODOS" },
  { label: "Pendientes", value: "PENDIENTES" },
  { label: "Vencidos", value: "VENCIDOS" },
  { label: "Pagados", value: "PAGADOS" },
  { label: "Anulados / Canjeados", value: "OTROS" },
];

const TRAMOS = [
  { clave: "porVencer", etiqueta: "Por vencer", color: "#2e7d32" },
  { clave: "d30", etiqueta: "1-30 días", color: "#f9a825" },
  { clave: "d60", etiqueta: "31-60 días", color: "#ef6c00" },
  { clave: "d90", etiqueta: "61-90 días", color: "#d84315" },
  { clave: "mas90", etiqueta: "Más de 90 días", color: "#b71c1c" },
];

const inicioDelDia = (fecha) => {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
};

const DIA_MS = 86400000;

const clasificar = (c, hoy) => {
  const desc = String(c.estado?.descripcion || "").toUpperCase();
  if (desc.includes("ANUL")) return "ANULADA";
  if (desc.includes("CANJ")) return "CANJEADA";
  const saldo = Number(c.saldoPendiente || 0);
  if (saldo <= 0.005) return "PAGADA";
  if (c.fechaVencimiento && inicioDelDia(c.fechaVencimiento) < hoy) return "VENCIDA";
  return Number(c.montoPagado || 0) > 0 ? "PARCIAL" : "PENDIENTE";
};

const diasVencidos = (c, hoy) => (c.fechaVencimiento ? Math.floor((hoy - inicioDelDia(c.fechaVencimiento)) / DIA_MS) : 0);

const tramoDe = (dias) => (dias <= 0 ? "porVencer" : dias <= 30 ? "d30" : dias <= 60 ? "d60" : dias <= 90 ? "d90" : "mas90");

/**
 * Estado de cuenta del proveedor: todas sus cuentas por pagar (pendientes, vencidas, pagadas, anuladas) con filtros,
 * totales por moneda (bimoneda), antigüedad de la deuda y, al hacer clic en una fila, el detalle de esa deuda con sus pagos.
 * Es de solo consulta; para editar el documento de origen usa el botón genérico de Orden de Compra.
 *
 * @param {number|BigInt} props.proveedorId - Proveedor a consultar (obligatorio)
 * @param {number|BigInt} props.empresaId - Empresa que se muestra al abrir (opcional; se puede cambiar a "Todas")
 * @param {number|BigInt} props.resaltarCuentaId - CxP desde la que se abrió, para resaltarla (opcional)
 */
export default function EstadoCuentaProveedorDialog({ visible, onHide, proveedorId, empresaId = null, resaltarCuentaId = null }) {
  const toast = useRef(null);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [filtro, setFiltro] = useState("TODOS");
  const [empresaFiltro, setEmpresaFiltro] = useState(null);
  const [monedaFiltro, setMonedaFiltro] = useState(null);
  const [rango, setRango] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [detalleId, setDetalleId] = useState(null);

  const hoy = useMemo(() => inicioDelDia(new Date()), []);

  const cargar = useCallback(async () => {
    if (!proveedorId) return;
    setCargando(true);
    try {
      // Se trae todo el proveedor (todas las empresas) y la empresa de origen solo se preselecciona en el filtro
      setDatos(await getEstadoCuentaProveedor(proveedorId));
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo cargar el estado de cuenta del proveedor"), life: 10000 });
    } finally {
      setCargando(false);
    }
  }, [proveedorId]);

  useEffect(() => {
    if (!visible) return;
    setFiltro("TODOS");
    setEmpresaFiltro(empresaId ? Number(empresaId) : null);
    setMonedaFiltro(null);
    setRango(null);
    setBusqueda("");
    setDetalleId(null);
    cargar();
  }, [visible, cargar, empresaId]);

  const cuentas = useMemo(
    () => (datos?.cuentas || []).map((c) => ({ ...c, categoria: clasificar(c, hoy), diasVenc: diasVencidos(c, hoy) })),
    [datos, hoy],
  );

  // El detalle se deriva del id para que se refresque si se recarga el estado de cuenta (p. ej. tras editar la orden)
  const detalle = useMemo(() => cuentas.find((c) => c.id === detalleId) || null, [cuentas, detalleId]);

  const empresas = useMemo(() => [...new Map(cuentas.map((c) => [Number(c.empresaId), c.empresa?.razonSocial || `Empresa ${c.empresaId}`])).entries()].map(([value, label]) => ({ value, label })), [cuentas]);
  const monedas = useMemo(() => [...new Map(cuentas.filter((c) => c.moneda).map((c) => [Number(c.monedaId), c.moneda.codigoSunat])).entries()].map(([value, label]) => ({ value, label })), [cuentas]);

  // Filtros de pantalla: empresa, moneda, rango de emisión, texto y estado
  const filtradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return cuentas.filter((c) => {
      if (empresaFiltro && Number(c.empresaId) !== empresaFiltro) return false;
      if (monedaFiltro && Number(c.monedaId) !== monedaFiltro) return false;
      if (rango?.[0]) {
        const emision = inicioDelDia(c.fechaEmision);
        if (emision < inicioDelDia(rango[0])) return false;
        if (rango[1] && emision > inicioDelDia(rango[1])) return false;
      }
      if (texto && !String(c.documento || "").toLowerCase().includes(texto)) return false;
      const k = c.categoria;
      if (filtro === "PENDIENTES") return k === "PENDIENTE" || k === "PARCIAL";
      if (filtro === "VENCIDOS") return k === "VENCIDA";
      if (filtro === "PAGADOS") return k === "PAGADA";
      if (filtro === "OTROS") return k === "ANULADA" || k === "CANJEADA";
      return true;
    });
  }, [cuentas, empresaFiltro, monedaFiltro, rango, busqueda, filtro]);

  // Totales por moneda de lo que se ve; las anuladas y canjeadas no son deuda ni se suman
  const totales = useMemo(() => {
    const porMoneda = new Map();
    filtradas.forEach((c) => {
      if (c.categoria === "ANULADA" || c.categoria === "CANJEADA") return;
      const clave = c.moneda?.codigoSunat || `M${c.monedaId}`;
      if (!porMoneda.has(clave)) {
        porMoneda.set(clave, {
          clave, simbolo: c.moneda?.simbolo || clave, color: c.moneda?.colorFondo, docs: 0,
          total: 0, pagado: 0, saldo: 0, vencido: 0, tramos: { porVencer: 0, d30: 0, d60: 0, d90: 0, mas90: 0 },
        });
      }
      const t = porMoneda.get(clave);
      const saldo = Number(c.saldoPendiente || 0);
      t.docs += 1;
      t.total += Number(c.montoTotal || 0);
      t.pagado += Number(c.montoPagado || 0);
      t.saldo += saldo;
      if (saldo > 0.005) {
        t.tramos[tramoDe(c.diasVenc)] += saldo;
        if (c.categoria === "VENCIDA") t.vencido += saldo;
      }
    });
    return [...porMoneda.values()].sort((a, b) => a.clave.localeCompare(b.clave));
  }, [filtradas]);

  const contar = (valor) => cuentas.filter((c) => {
    if (valor === "TODOS") return true;
    if (valor === "PENDIENTES") return c.categoria === "PENDIENTE" || c.categoria === "PARCIAL";
    if (valor === "VENCIDOS") return c.categoria === "VENCIDA";
    if (valor === "PAGADOS") return c.categoria === "PAGADA";
    return c.categoria === "ANULADA" || c.categoria === "CANJEADA";
  }).length;

  const opcionesFiltro = FILTROS.map((f) => ({ ...f, label: `${f.label} (${contar(f.value)})` }));

  const tarjetaMoneda = (t) => {
    const pct = t.total > 0 ? Math.min(100, (t.pagado / t.total) * 100) : 0;
    const totalTramos = Object.values(t.tramos).reduce((s, v) => s + v, 0);
    return (
      <div key={t.clave} style={{ flex: 1, minWidth: 330, border: "1px solid #dcdcdc", borderRadius: 10, padding: 12, background: "#fff" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <span style={{ fontWeight: "bold", fontSize: 15 }}>{t.clave === "PEN" ? "SOLES" : t.clave === "USD" ? "DÓLARES" : t.clave}</span>
          <span style={{ fontSize: 12, color: "#666" }}>{t.docs} documento{t.docs !== 1 ? "s" : ""}</span>
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <div style={{ flex: 1, background: "#e3f2fd", borderRadius: 6, padding: 6, textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "#555" }}>Facturado</div>
            <b>{t.simbolo} {formatearNumero(t.total)}</b>
          </div>
          <div style={{ flex: 1, background: "#e8f5e9", borderRadius: 6, padding: 6, textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "#555" }}>Pagado</div>
            <b>{t.simbolo} {formatearNumero(t.pagado)}</b>
          </div>
          <div style={{ flex: 1, background: t.color || "#fff3cd", borderRadius: 6, padding: 6, textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "#555" }}>Saldo</div>
            <b>{t.simbolo} {formatearNumero(t.saldo)}</b>
          </div>
        </div>
        <ProgressBar value={Math.round(pct)} showValue={false} style={{ height: 8, marginBottom: 4 }} />
        <div style={{ fontSize: 11, color: "#666", marginBottom: 8 }}>{pct.toFixed(1)} % pagado{t.vencido > 0 ? ` · Vencido: ${t.simbolo} ${formatearNumero(t.vencido)}` : ""}</div>
        <div style={{ fontSize: 11, color: "#555", marginBottom: 3 }}>Antigüedad del saldo</div>
        <div style={{ display: "flex", height: 14, borderRadius: 7, overflow: "hidden", background: "#eee" }}>
          {TRAMOS.map((tr) => (t.tramos[tr.clave] > 0 && totalTramos > 0 ? (
            <div key={tr.clave} title={`${tr.etiqueta}: ${t.simbolo} ${formatearNumero(t.tramos[tr.clave])}`} style={{ width: `${(t.tramos[tr.clave] / totalTramos) * 100}%`, background: tr.color }} />
          ) : null))}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 10px", marginTop: 4, fontSize: 10.5 }}>
          {TRAMOS.map((tr) => (t.tramos[tr.clave] > 0 ? (
            <span key={tr.clave}><span style={{ display: "inline-block", width: 8, height: 8, background: tr.color, borderRadius: 2, marginRight: 3 }} />{tr.etiqueta}: {t.simbolo} {formatearNumero(t.tramos[tr.clave])}</span>
          ) : null))}
        </div>
      </div>
    );
  };

  const estadoBody = (c) => <Tag value={ESTADOS[c.categoria].etiqueta} severity={ESTADOS[c.categoria].severity} />;
  const montoBody = (c, campo) => <span>{c.moneda?.simbolo || ""} {formatearNumero(c[campo])}</span>;
  const vencBody = (c) => (
    <div>
      {formatearFecha(c.fechaVencimiento)}
      {c.categoria === "VENCIDA" && <div style={{ fontSize: 11, color: "#c0392b", fontWeight: "bold" }}>{c.diasVenc} día{c.diasVenc !== 1 ? "s" : ""} vencida</div>}
    </div>
  );
  const avanceBody = (c) => {
    const pct = Number(c.montoTotal) > 0 ? Math.min(100, (Number(c.montoPagado || 0) / Number(c.montoTotal)) * 100) : 0;
    return <ProgressBar value={Math.round(pct)} style={{ height: 14 }} />;
  };

  const kpi = (titulo, valor, fondo) => (
    <div style={{ flex: 1, minWidth: 130, background: fondo, borderRadius: 6, padding: 8, textAlign: "center" }}>
      <div style={{ fontSize: 11, color: "#555" }}>{titulo}</div>
      <b>{valor}</b>
    </div>
  );

  const renderDetalle = () => {
    const c = detalle;
    if (!c) return null;
    const s = c.moneda?.simbolo || "";
    return (
      <div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          {kpi("Estado", <Tag value={ESTADOS[c.categoria].etiqueta} severity={ESTADOS[c.categoria].severity} />, "#f5f5f5")}
          {kpi("Emisión", formatearFecha(c.fechaEmision), "#d1ecf1")}
          {kpi("Vencimiento", formatearFecha(c.fechaVencimiento), "#fff3cd")}
          {kpi("Total", `${s} ${formatearNumero(c.montoTotal)}`, "#e7d6f5")}
          {kpi("Pagado", `${s} ${formatearNumero(c.montoPagado)}`, "#d1e7dd")}
          {kpi("Saldo", `${s} ${formatearNumero(c.saldoPendiente)}`, "#f8d7da")}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          {c.tieneDetraccion && kpi(`Detracción${c.porcentajeDetraccion ? ` ${Number(c.porcentajeDetraccion)}%` : ""}`, `S/ ${formatearNumero(c.montoDetraccionTotal)}`, "#ede7f6")}
          {c.tieneRetencion && kpi(`Retención${c.porcentajeRetencion ? ` ${Number(c.porcentajeRetencion)}%` : ""}`, `${s} ${formatearNumero(c.montoRetencionTotal)}`, "#ede7f6")}
          {c.tienePercepcion && kpi(`Percepción${c.porcentajePercepcion ? ` ${Number(c.porcentajePercepcion)}%` : ""}`, `${s} ${formatearNumero(c.montoPercepcionTotal)}`, "#ede7f6")}
          {kpi("Empresa", c.empresa?.razonSocial || "-", "#f5f5f5")}
          {c.ordenCompraId && (
            <div style={{ display: "flex", alignItems: "center" }}>
              <IrAOrdenCompraEditar ordenCompraId={c.ordenCompraId} label="Ir a Orden de Compra" onActualizada={cargar} />
            </div>
          )}
        </div>
        <DataTable value={c.pagos || []} size="small" stripedRows emptyMessage="Esta deuda aún no tiene pagos registrados." header={`Pagos aplicados (${(c.pagos || []).length})`}>
          <Column header="Fecha" body={(p) => formatearFecha(p.fechaPago)} />
          <Column header="Medio de pago" body={(p) => p.medioPago?.nombre || "-"} />
          <Column header="N° operación" body={(p) => p.numeroOperacion || "-"} />
          <Column header="Banco / cuenta" body={(p) => p.banco?.nombre || p.cuentaBancaria?.banco?.nombre || "-"} />
          <Column header="Monto pagado" style={{ textAlign: "right" }} body={(p) => `${p.monedaPago?.simbolo || ""} ${formatearNumero(p.montoPagado)}`} />
          <Column header="T/C" style={{ textAlign: "right" }} body={(p) => Number(p.tipoCambio || 0).toFixed(3)} />
          <Column header="Aplicado a la deuda" style={{ textAlign: "right" }} body={(p) => `${s} ${formatearNumero(p.montoAplicadoDeuda)}`} />
          <Column
            header="Impuestos"
            body={(p) => (
              <span style={{ fontSize: 12 }}>
                {p.tieneDetraccion ? `Detr. S/ ${formatearNumero(p.montoDetraccion)}${p.numeroConstanciaDetraccion ? ` (${p.numeroConstanciaDetraccion})` : ""} ` : ""}
                {p.tieneRetencion ? `Ret. ${formatearNumero(p.montoRetencion)} ` : ""}
                {p.tienePercepcion ? `Perc. ${formatearNumero(p.montoPercepcion)}` : ""}
                {!p.tieneDetraccion && !p.tieneRetencion && !p.tienePercepcion ? "-" : ""}
              </span>
            )}
          />
        </DataTable>
      </div>
    );
  };

  return (
    <>
      <Toast ref={toast} />
      <Dialog
        visible={visible}
        onHide={onHide}
        header={
          <div>
            <i className="pi pi-list" style={{ marginRight: 8 }} />
            Estado de Cuenta del Proveedor{datos?.proveedor ? `: ${datos.proveedor.razonSocial} (${datos.proveedor.numeroDocumento || "s/doc"})` : ""}
          </div>
        }
        style={{ width: "96vw", maxWidth: 1500 }}
        modal
        maximizable
        blockScroll
      >
        {cargando && (
          <div style={{ textAlign: "center", padding: "2rem" }}>
            <ProgressSpinner />
            <p>Cargando estado de cuenta...</p>
          </div>
        )}
        {datos && !cargando && (
          <>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
              {totales.length > 0 ? totales.map(tarjetaMoneda) : <div style={{ color: "#777", padding: 12 }}>Sin deudas en el filtro seleccionado.</div>}
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
              <SelectButton value={filtro} options={opcionesFiltro} onChange={(e) => e.value && setFiltro(e.value)} />
              <Dropdown value={empresaFiltro} options={empresas} onChange={(e) => setEmpresaFiltro(e.value)} placeholder="Todas las empresas" showClear style={{ minWidth: 220 }} />
              <Dropdown value={monedaFiltro} options={monedas} onChange={(e) => setMonedaFiltro(e.value)} placeholder="Moneda" showClear style={{ minWidth: 110 }} />
              <Calendar value={rango} onChange={(e) => setRango(e.value)} selectionMode="range" readOnlyInput dateFormat="dd/mm/yy" placeholder="Rango de emisión" showButtonBar showIcon />
              <span className="p-input-icon-left">
                <i className="pi pi-search" />
                <InputText value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar N° documento" />
              </span>
              <Button icon="pi pi-refresh" className="p-button-outlined" onClick={cargar} tooltip="Actualizar" tooltipOptions={{ position: "top" }} />
            </div>

            <DataTable
              value={filtradas}
              dataKey="id"
              size="small"
              stripedRows
              scrollable
              scrollHeight="380px"
              emptyMessage="No hay documentos con los filtros seleccionados."
              selectionMode="single"
              onRowClick={(e) => setDetalleId(e.data.id)}
              rowClassName={(c) => (resaltarCuentaId && Number(c.id) === Number(resaltarCuentaId) ? "p-highlight" : "")}
              header={`${filtradas.length} documento${filtradas.length !== 1 ? "s" : ""} · haga clic en una fila para ver el detalle de la deuda y sus pagos`}
            >
              <Column header="Estado" body={estadoBody} style={{ minWidth: 120 }} />
              <Column field="documento" header="Documento" sortable style={{ minWidth: 150 }} />
              {empresas.length > 1 && <Column header="Empresa" body={(c) => c.empresa?.razonSocial || "-"} style={{ minWidth: 160 }} />}
              <Column field="fechaEmision" header="Emisión" body={(c) => formatearFecha(c.fechaEmision)} sortable style={{ minWidth: 100 }} />
              <Column field="fechaVencimiento" header="Vencimiento" body={vencBody} sortable style={{ minWidth: 120 }} />
              <Column header="Moneda" body={(c) => c.moneda?.codigoSunat || "-"} style={{ minWidth: 80 }} />
              <Column header="Total" body={(c) => montoBody(c, "montoTotal")} style={{ textAlign: "right", minWidth: 120 }} />
              <Column header="Pagado" body={(c) => montoBody(c, "montoPagado")} style={{ textAlign: "right", minWidth: 120 }} />
              <Column header="Saldo" body={(c) => <b>{montoBody(c, "saldoPendiente")}</b>} style={{ textAlign: "right", minWidth: 120 }} />
              <Column header="Avance" body={avanceBody} style={{ minWidth: 110 }} />
              <Column header="" body={(c) => <Button icon="pi pi-eye" className="p-button-rounded p-button-text p-button-sm" onClick={(e) => { e.stopPropagation(); setDetalleId(c.id); }} tooltip="Ver detalle de la deuda" tooltipOptions={{ position: "left" }} />} style={{ width: 50 }} />
            </DataTable>
          </>
        )}
      </Dialog>

      <Dialog
        visible={!!detalle}
        onHide={() => setDetalleId(null)}
        header={detalle ? `Detalle de la deuda: ${detalle.documento}` : ""}
        style={{ width: "92vw", maxWidth: 1300 }}
        modal
        maximizable
      >
        {renderDetalle()}
      </Dialog>
    </>
  );
}
