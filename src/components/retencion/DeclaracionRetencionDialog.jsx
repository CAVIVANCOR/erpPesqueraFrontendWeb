// src/components/retencion/DeclaracionRetencionDialog.jsx
// Declaración mensual de retenciones del IGV (PDT 626): se elige el mes de las COMPRAS, se revisan (y marcan) sus retenciones pendientes y se genera UNA deuda
// por el total, que aparece en Tesorería Pendientes. El comprobante de retención y su PDF se registran al pagar esa deuda.
import React, { useEffect, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import { Toast } from "primereact/toast";
import { confirmDialog } from "primereact/confirmdialog";
import { mensajeDeError } from "../../utils/mensajeError";
import {
  previsualizarDeclaracionRetencion,
  getDeclaracionesRetencion,
  crearDeclaracionRetencion,
  anularDeclaracionRetencion,
} from "../../api/tesoreria/declaracionRetencion";

const ESTADOS_DEUDA = { 120: ["PENDIENTE", "warning"], 121: ["PAGO PARCIAL", "info"], 122: ["PAGADA", "success"], 123: ["VENCIDA", "danger"] };
const dinero = (n) => Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fecha = (f) => (f ? new Date(f).toLocaleDateString("es-PE", { timeZone: "UTC" }) : "-");
const clavePeriodo = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
// Una fecha de solo día (viene a medianoche UTC) se muestra y se edita como fecha local del mismo día
const fechaLocalDeDia = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

export default function DeclaracionRetencionDialog({ visible, onHide, empresaId }) {
  const toast = useRef(null);
  const [periodo, setPeriodo] = useState(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1); // por defecto el mes anterior, que es el que se declara
  });
  const [vista, setVista] = useState(null);
  const [elegidas, setElegidas] = useState([]);
  const [declaraciones, setDeclaraciones] = useState([]);
  const [numeroDeclaracion, setNumeroDeclaracion] = useState("");
  const [montoPdt, setMontoPdt] = useState(null);
  const [vencimiento, setVencimiento] = useState(null);
  const [cargando, setCargando] = useState(false);

  const mostrarError = (error, accion) =>
    toast.current?.show({ severity: "error", summary: accion, detail: mensajeDeError(error, accion), life: 12000 });

  const cargarDeclaraciones = async () => {
    try {
      setDeclaraciones(await getDeclaracionesRetencion(empresaId));
    } catch (error) {
      mostrarError(error, "No se pudieron cargar las declaraciones de retenciones");
    }
  };

  const cargarPeriodo = async () => {
    if (!empresaId || !periodo) return;
    try {
      setCargando(true);
      const datos = await previsualizarDeclaracionRetencion(empresaId, clavePeriodo(periodo));
      setVista(datos);
      setElegidas(datos.retenciones);
      setVencimiento(fechaLocalDeDia(datos.fechaVencimientoCronograma));
      setMontoPdt(null);
    } catch (error) {
      setVista(null);
      setElegidas([]);
      mostrarError(error, "No se pudieron consultar las retenciones del periodo");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (visible) cargarDeclaraciones();
  }, [visible, empresaId]);

  useEffect(() => {
    if (visible) cargarPeriodo();
  }, [visible, empresaId, periodo]);

  const declarar = async () => {
    try {
      setCargando(true);
      await crearDeclaracionRetencion({
        empresaId,
        periodo: clavePeriodo(periodo),
        numeroDeclaracion,
        montoDeclarado: montoPdt,
        retencionIds: elegidas.map((r) => Number(r.id)),
        // Fecha de vencimiento: medianoche local (nunca texto AAAA-MM-DD, el servidor la correría un día)
        fechaVencimiento: vencimiento ? vencimiento.toISOString() : undefined,
      });
      toast.current?.show({
        severity: "success",
        summary: "Declaración registrada",
        detail: `Se generó la deuda de retenciones de ${clavePeriodo(periodo)}. Ya figura en Tesorería Pendientes: al pagarla registre el N° y la fecha del comprobante de retención y adjunte el PDF de SUNAT.`,
        life: 9000,
      });
      setNumeroDeclaracion("");
      await Promise.all([cargarPeriodo(), cargarDeclaraciones()]);
    } catch (error) {
      mostrarError(error, "No se pudo registrar la declaración de retenciones");
    } finally {
      setCargando(false);
    }
  };

  const anular = (declaracion) => {
    let motivo = "";
    confirmDialog({
      header: "Anular declaración de retenciones",
      icon: "pi pi-exclamation-triangle",
      message: (
        <div>
          <p>
            Se anulará la declaración de <b>{declaracion.periodo}</b> (N° {declaracion.numeroDeclaracion}) por S/ {dinero(declaracion.montoOriginal)}. Sus retenciones
            volverán a quedar sin declarar. Solo es posible si la deuda no tiene pagos.
          </p>
          <InputText placeholder="Motivo de la anulación *" onChange={(e) => (motivo = e.target.value)} style={{ width: "100%" }} />
        </div>
      ),
      acceptLabel: "Sí, anular",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-danger",
      style: { width: "520px" },
      accept: async () => {
        try {
          setCargando(true);
          await anularDeclaracionRetencion(declaracion.id, motivo);
          toast.current?.show({ severity: "success", summary: "Declaración anulada", detail: `Se anuló la declaración de ${declaracion.periodo}.`, life: 7000 });
          await Promise.all([cargarPeriodo(), cargarDeclaraciones()]);
        } catch (error) {
          mostrarError(error, "No se pudo anular la declaración de retenciones");
        } finally {
          setCargando(false);
        }
      },
    });
  };

  const sinRetenciones = !vista || vista.retenciones.length === 0;
  const totalElegido = elegidas.reduce((a, r) => a + Number(r.importe), 0);

  return (
    <Dialog header="Declaración de retenciones del IGV (PDT 626)" visible={visible} onHide={onHide} style={{ width: "95vw", maxWidth: 1100 }} modal>
      <Toast ref={toast} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginBottom: 10 }}>
        <div style={{ minWidth: 180 }}>
          <label style={{ fontWeight: "bold", display: "block" }}>Mes de las compras *</label>
          <Calendar value={periodo} onChange={(e) => e.value && setPeriodo(e.value)} view="month" dateFormat="mm/yy" showIcon style={{ width: "100%" }} />
        </div>
        <small style={{ color: "#607d8b", flex: 1, minWidth: 260 }}>
          Se listan las retenciones pendientes de las compras de ese mes. Desmarque las que no deba incluir. El comprobante de retención (N°, fecha y PDF) se registra al pagar la deuda en Tesorería.
        </small>
      </div>

      <DataTable
        value={vista?.retenciones || []}
        selection={elegidas}
        onSelectionChange={(e) => setElegidas(e.value)}
        size="small"
        stripedRows
        showGridlines
        dataKey="id"
        loading={cargando}
        emptyMessage="No hay retenciones pendientes de declarar en las compras de este mes."
      >
        <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} />
        <Column header="Compra" body={(r) => fecha(r.fechaCompra)} style={{ width: "7rem" }} />
        <Column header="Documento de compra" field="documentoCompra" style={{ width: "10rem" }} />
        <Column header="Proveedor" body={(r) => `${r.proveedor || "-"}${r.rucProveedor ? ` (${r.rucProveedor})` : ""}`} />
        <Column
          header="Pago al proveedor"
          style={{ width: "9rem" }}
          body={(r) => <Tag value={r.pagoProveedor} severity={r.pagoProveedor === "PAGADA" ? "success" : r.pagoProveedor === "PARCIAL" ? "warning" : "danger"} />}
        />
        <Column header="Retención S/" body={(r) => dinero(r.importe)} style={{ textAlign: "right", width: "9rem" }} />
      </DataTable>

      {vista && !sinRetenciones && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginTop: 12 }}>
          <div style={{ flex: 1, minWidth: 150 }}>
            <label style={{ fontWeight: "bold", display: "block" }}>Total a declarar ({elegidas.length} retención(es))</label>
            <div style={{ fontSize: "1.3rem", fontWeight: "bold", color: "#c62828" }}>S/ {dinero(totalElegido)}</div>
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <label htmlFor="numeroDeclaracion" style={{ fontWeight: "bold", display: "block" }}>N° de orden del PDT 626 *</label>
            <InputText id="numeroDeclaracion" value={numeroDeclaracion} onChange={(e) => setNumeroDeclaracion(e.target.value.toUpperCase())} maxLength={40} style={{ width: "100%" }} />
          </div>
          <div style={{ flex: 1, minWidth: 170 }}>
            <label htmlFor="montoPdt" style={{ fontWeight: "bold", display: "block" }}>Importe del PDT (opcional)</label>
            <InputNumber id="montoPdt" value={montoPdt} onValueChange={(e) => setMontoPdt(e.value)} mode="decimal" minFractionDigits={2} maxFractionDigits={2} placeholder={dinero(totalElegido)} style={{ width: "100%" }} />
          </div>
          <div style={{ flex: 1, minWidth: 170 }}>
            <label htmlFor="vencimiento" style={{ fontWeight: "bold", display: "block" }}>Vencimiento (cronograma)</label>
            <Calendar id="vencimiento" value={vencimiento} onChange={(e) => setVencimiento(e.value)} dateFormat="dd/mm/yy" showIcon style={{ width: "100%" }} />
          </div>
          <Button label="Generar deuda para pago" icon="pi pi-check" onClick={declarar} disabled={cargando || !numeroDeclaracion.trim() || elegidas.length === 0} />
        </div>
      )}

      <h4 style={{ margin: "16px 0 8px" }}>Declaraciones registradas</h4>
      <DataTable value={declaraciones} size="small" stripedRows showGridlines dataKey="id" emptyMessage="Aún no hay declaraciones de retenciones.">
        <Column header="Periodo" field="periodo" style={{ width: "6rem" }} />
        <Column header="N° PDT 626" field="numeroDeclaracion" />
        <Column header="Retenciones" field="cantidadRetenciones" style={{ textAlign: "right", width: "8rem" }} />
        <Column header="Vencimiento" body={(d) => fecha(d.fechaVencimiento)} style={{ width: "8rem" }} />
        <Column header="Importe S/" body={(d) => dinero(d.montoOriginal)} style={{ textAlign: "right", width: "8rem" }} />
        <Column header="Saldo S/" body={(d) => dinero(d.saldoPendiente)} style={{ textAlign: "right", width: "8rem" }} />
        <Column
          header="Estado"
          style={{ width: "9rem" }}
          body={(d) => {
            const estado = ESTADOS_DEUDA[Number(d.estadoId)] || ["-", "info"];
            return <Tag value={estado[0]} severity={estado[1]} />;
          }}
        />
        <Column
          header="Acciones"
          style={{ width: "6rem" }}
          body={(d) => <Button icon="pi pi-times" className="p-button-text p-button-danger" tooltip="Anular (solo sin pagos)" onClick={() => anular(d)} disabled={cargando} />}
        />
      </DataTable>
    </Dialog>
  );
}
