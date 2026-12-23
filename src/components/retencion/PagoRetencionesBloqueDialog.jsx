// src/components/retencion/PagoRetencionesBloqueDialog.jsx
// Pago a SUNAT de las retenciones del IGV en bloque. Antes de pagar, la empresa genera el PDT 626 y obtiene su N° de orden, su vencimiento y su constancia:
// aquí se eligen los comprobantes de retención (ya registrados) que cubre y se genera UNA deuda por el total, que aparece en Tesorería Pendientes.
// La constancia del PDT se adjunta al pagar la deuda; el PDF de cada comprobante de retención ya está en sus retenciones.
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
  getComprobantesRetencionPendientes,
  getPagosEnBloqueRetenciones,
  crearPagoEnBloqueRetenciones,
  anularPagoEnBloqueRetenciones,
} from "../../api/tesoreria/declaracionRetencion";

const ESTADOS_DEUDA = { 120: ["PENDIENTE", "warning"], 121: ["PAGO PARCIAL", "info"], 122: ["PAGADA", "success"], 123: ["VENCIDA", "danger"] };
const dinero = (n) => Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fecha = (f) => (f ? new Date(f).toLocaleDateString("es-PE", { timeZone: "UTC" }) : "-");
const claveMes = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

export default function PagoRetencionesBloqueDialog({ visible, onHide, empresaId, onGenerado }) {
  const toast = useRef(null);
  const [comprobantes, setComprobantes] = useState([]);
  const [elegidos, setElegidos] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [periodo, setPeriodo] = useState(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1); // el PDT que se paga es normalmente el del mes anterior
  });
  const [numeroPdt, setNumeroPdt] = useState("");
  const [vencimiento, setVencimiento] = useState(null);
  const [montoPdt, setMontoPdt] = useState(null);
  const [cargando, setCargando] = useState(false);

  const mostrarError = (error, accion) => toast.current?.show({ severity: "error", summary: accion, detail: mensajeDeError(error, accion), life: 12000 });

  const cargar = async () => {
    if (!empresaId) return;
    try {
      setCargando(true);
      const [pendientes, generados] = await Promise.all([getComprobantesRetencionPendientes(empresaId), getPagosEnBloqueRetenciones(empresaId)]);
      setComprobantes(pendientes);
      setElegidos([]);
      setPagos(generados);
    } catch (error) {
      mostrarError(error, "No se pudieron cargar los comprobantes de retención");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (visible) cargar();
  }, [visible, empresaId]);

  const cantidadRetenciones = elegidos.reduce((a, c) => a + c.cantidad, 0);
  const totalElegido = elegidos.reduce((a, c) => a + Number(c.importe), 0);

  const generar = async () => {
    try {
      setCargando(true);
      await crearPagoEnBloqueRetenciones({
        empresaId,
        periodo: claveMes(periodo),
        numeroDeclaracion: numeroPdt,
        // Vencimiento del PDT: medianoche local (nunca texto AAAA-MM-DD, el servidor la correría un día)
        fechaVencimiento: vencimiento ? vencimiento.toISOString() : undefined,
        montoDeclarado: montoPdt,
        retencionIds: elegidos.flatMap((c) => c.retencionIds.map(Number)),
      });
      toast.current?.show({
        severity: "success",
        summary: "Deuda generada",
        detail: `Se generó la deuda del PDT ${numeroPdt} por S/ ${dinero(totalElegido)}. Ya figura en Pendientes: páguela y adjunte la constancia del PDT 626.`,
        life: 10000,
      });
      setNumeroPdt("");
      setMontoPdt(null);
      setVencimiento(null);
      await cargar();
      onGenerado?.();
    } catch (error) {
      mostrarError(error, "No se pudo generar el pago en bloque de retenciones");
    } finally {
      setCargando(false);
    }
  };

  const anular = (pago) => {
    let motivo = "";
    confirmDialog({
      header: "Anular deuda del PDT 626",
      icon: "pi pi-exclamation-triangle",
      message: (
        <div>
          <p>
            Se anulará la deuda del PDT <b>{pago.numeroDeclaracion}</b> ({pago.periodo}) por S/ {dinero(pago.montoOriginal)}. Sus comprobantes volverán a quedar pendientes de pago y conservan
            su N°, fecha y PDF. Solo es posible si la deuda no tiene pagos.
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
          await anularPagoEnBloqueRetenciones(pago.id, motivo);
          toast.current?.show({ severity: "success", summary: "Deuda anulada", detail: `Se anuló la deuda del PDT ${pago.numeroDeclaracion}.`, life: 7000 });
          await cargar();
          onGenerado?.();
        } catch (error) {
          mostrarError(error, "No se pudo anular la deuda del PDT 626");
        } finally {
          setCargando(false);
        }
      },
    });
  };

  return (
    <Dialog header="Pagar retenciones del IGV en bloque (PDT 626)" visible={visible} onHide={onHide} style={{ width: "95vw", maxWidth: 1100 }} modal>
      <Toast ref={toast} />
      <small style={{ color: "#607d8b", display: "block", marginBottom: 8 }}>
        Elija los comprobantes de retención que cubre el PDT 626 que generó en SUNAT. Se pagan completos: cada comprobante entra con todas sus retenciones.
      </small>

      <DataTable
        value={comprobantes}
        selection={elegidos}
        onSelectionChange={(e) => setElegidos(e.value)}
        size="small"
        stripedRows
        showGridlines
        dataKey="clave"
        loading={cargando}
        emptyMessage="No hay comprobantes de retención pendientes de pago. Asígnelos en Retención, marcando las retenciones de cada proveedor."
      >
        <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} />
        <Column header="Comprobante" field="numeroDocumento" style={{ width: "9rem" }} />
        <Column header="Emisión" body={(c) => fecha(c.fechaEmision)} style={{ width: "7rem" }} />
        <Column header="Proveedor" body={(c) => `${c.proveedor || "-"}${c.rucProveedor ? ` (${c.rucProveedor})` : ""}`} />
        <Column header="Retenciones" field="cantidad" style={{ textAlign: "right", width: "7rem" }} />
        <Column header="PDF" body={(c) => <Tag value={c.conPdf ? "CON PDF" : "SIN PDF"} severity={c.conPdf ? "success" : "warning"} />} style={{ width: "7rem" }} />
        <Column header="Importe S/" body={(c) => dinero(c.importe)} style={{ textAlign: "right", width: "9rem" }} />
      </DataTable>

      {elegidos.length > 0 && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginTop: 12 }}>
          <div style={{ flex: 1, minWidth: 170 }}>
            <label style={{ fontWeight: "bold", display: "block" }}>
              Total ({elegidos.length} comprobante(s), {cantidadRetenciones} retención(es))
            </label>
            <div style={{ fontSize: "1.3rem", fontWeight: "bold", color: "#c62828" }}>S/ {dinero(totalElegido)}</div>
          </div>
          <div style={{ minWidth: 150 }}>
            <label style={{ fontWeight: "bold", display: "block" }}>Periodo del PDT *</label>
            <Calendar value={periodo} onChange={(e) => e.value && setPeriodo(e.value)} view="month" dateFormat="mm/yy" showIcon style={{ width: "100%" }} />
          </div>
          <div style={{ flex: 1, minWidth: 170 }}>
            <label htmlFor="numeroPdt" style={{ fontWeight: "bold", display: "block" }}>N° de orden del PDT 626 *</label>
            <InputText id="numeroPdt" value={numeroPdt} onChange={(e) => setNumeroPdt(e.target.value.toUpperCase())} maxLength={40} style={{ width: "100%" }} />
          </div>
          <div style={{ minWidth: 160 }}>
            <label htmlFor="vencimientoPdt" style={{ fontWeight: "bold", display: "block" }}>Vencimiento *</label>
            <Calendar id="vencimientoPdt" value={vencimiento} onChange={(e) => setVencimiento(e.value)} dateFormat="dd/mm/yy" showIcon style={{ width: "100%" }} />
          </div>
          <div style={{ minWidth: 160 }}>
            <label htmlFor="montoPdt" style={{ fontWeight: "bold", display: "block" }}>Importe del PDT (opcional)</label>
            <InputNumber id="montoPdt" value={montoPdt} onValueChange={(e) => setMontoPdt(e.value)} mode="decimal" minFractionDigits={2} maxFractionDigits={2} placeholder={dinero(totalElegido)} style={{ width: "100%" }} />
          </div>
          <Button label="Generar deuda para pago" icon="pi pi-check" onClick={generar} disabled={cargando || !numeroPdt.trim() || !vencimiento} />
        </div>
      )}

      <h4 style={{ margin: "16px 0 8px" }}>Deudas del PDT 626 generadas</h4>
      <DataTable value={pagos} size="small" stripedRows showGridlines dataKey="id" emptyMessage="Aún no hay deudas de retenciones generadas.">
        <Column header="Periodo" field="periodo" style={{ width: "6rem" }} />
        <Column header="N° PDT 626" field="numeroDeclaracion" />
        <Column header="Retenciones" field="cantidadRetenciones" style={{ textAlign: "right", width: "7rem" }} />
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
