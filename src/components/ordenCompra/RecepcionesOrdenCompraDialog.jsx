// src/components/ordenCompra/RecepcionesOrdenCompraDialog.jsx
// Recepción de mercadería de una orden de compra: cuánto se pidió, cuánto ha llegado y cuánto falta por línea, y los ingresos de almacén
// (uno por cada guía del proveedor) con sus acciones. La factura se registra al final; los ingresos parciales siguen colgando de la misma orden.
import React from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import { ProgressBar } from "primereact/progressbar";

const numero = (n) => Number(n || 0).toLocaleString("es-PE", { maximumFractionDigits: 4 });
const fecha = (f) => (f ? new Date(f).toLocaleDateString("es-PE", { timeZone: "UTC" }) : "-");

export default function RecepcionesOrdenCompraDialog({ visible, onHide, orden, recepcion, onGenerarIngreso, onVerIngreso, onRegenerarIngreso, onEliminarIngreso, loading = false }) {
  if (!orden || !recepcion) return null;
  const totalPedido = recepcion.lineas.reduce((a, l) => a + Number(l.pedido), 0);
  const totalRecibido = recepcion.lineas.reduce((a, l) => a + Math.min(Number(l.recibido), Number(l.pedido)), 0);
  const porcentaje = totalPedido > 0 ? Math.min(100, Math.round((totalRecibido / totalPedido) * 100)) : 0;
  const hayExceso = recepcion.lineas.some((l) => Number(l.exceso) > 0);

  return (
    <Dialog
      header={`Recepción de mercadería - Orden ${orden.numeroDocumento || orden.id}`}
      visible={visible}
      onHide={onHide}
      style={{ width: "92vw", maxWidth: 1100 }}
      modal
      footer={
        <div>
          <Button label="Cerrar" icon="pi pi-times" className="p-button-text" onClick={onHide} />
          <Button label="Generar ingreso (nueva guía)" icon="pi pi-plus" onClick={onGenerarIngreso} disabled={loading} />
        </div>
      }
    >
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
        <Tag severity={recepcion.completa ? "success" : "warning"} value={recepcion.completa ? "RECEPCIÓN COMPLETA" : "RECEPCIÓN PARCIAL"} />
        {hayExceso && <Tag severity="danger" value="Se recibió más de lo pedido" />}
        <div style={{ flex: 1, minWidth: 220 }}>
          <ProgressBar value={porcentaje} showValue style={{ height: 18 }} />
        </div>
      </div>

      <h4 style={{ margin: "8px 0" }}>Pedido, recibido y pendiente</h4>
      <DataTable value={recepcion.lineas} size="small" stripedRows showGridlines dataKey="detalleId">
        <Column header="Producto" body={(l) => l.descripcion} />
        <Column header="Pedido" body={(l) => numero(l.pedido)} style={{ textAlign: "right", width: "8rem" }} />
        <Column header="Recibido" body={(l) => numero(l.recibido)} style={{ textAlign: "right", width: "8rem" }} />
        <Column header="Pendiente" body={(l) => <b style={{ color: Number(l.pendiente) > 0 ? "#c62828" : "#2e7d32" }}>{numero(l.pendiente)}</b>} style={{ textAlign: "right", width: "8rem" }} />
        <Column header="Exceso" body={(l) => (Number(l.exceso) > 0 ? <Tag severity="danger" value={numero(l.exceso)} /> : "-")} style={{ textAlign: "right", width: "7rem" }} />
      </DataTable>

      <h4 style={{ margin: "16px 0 8px" }}>Ingresos de almacén de esta orden (uno por guía)</h4>
      <DataTable value={recepcion.movimientos} size="small" stripedRows showGridlines dataKey="id" emptyMessage="Aún no hay ingresos de almacén: genere el primero con el botón de abajo.">
        <Column header="Movimiento" body={(m) => m.numeroDocumento || `ID ${m.id}`} />
        <Column header="Fecha" body={(m) => fecha(m.fechaDocumento)} style={{ width: "8rem" }} />
        <Column header="Guía del proveedor" body={(m) => (m.numGuiaSunat ? `${m.numGuiaSunat}${m.fechaGuiaSunat ? ` (${fecha(m.fechaGuiaSunat)})` : ""}` : "-")} />
        <Column header="Cantidad" body={(m) => numero(m.cantidadTotal)} style={{ textAlign: "right", width: "8rem" }} />
        <Column header="Estado" body={(m) => (m.estado ? <Tag value={m.estado} severity="info" /> : "-")} style={{ width: "9rem" }} />
        <Column
          header="Acciones"
          style={{ width: "11rem" }}
          body={(m) => (
            <div style={{ display: "flex", gap: 4 }}>
              <Button icon="pi pi-eye" className="p-button-text" tooltip="Ver movimiento" onClick={() => onVerIngreso(m)} disabled={loading} />
              <Button icon="pi pi-sync" className="p-button-text p-button-warning" tooltip="Regenerar este ingreso" onClick={() => onRegenerarIngreso(m)} disabled={loading} />
              <Button icon="pi pi-trash" className="p-button-text p-button-danger" tooltip="Eliminar este ingreso" onClick={() => onEliminarIngreso(m)} disabled={loading} />
            </div>
          )}
        />
      </DataTable>
      <small style={{ color: "#607d8b", display: "block", marginTop: 8 }}>
        La orden sigue siendo un solo documento: cuando llegue la factura final se registra el comprobante en la misma orden y nace la cuenta por pagar.
      </small>
    </Dialog>
  );
}
