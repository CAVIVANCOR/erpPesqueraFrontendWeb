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
  const totalPendiente = recepcion.lineas.reduce((a, l) => a + Number(l.pendiente || 0), 0);
  // Con todo lo pedido ya recibido no hay nada que ingresar: una guía más solo generaría exceso, por eso el botón se bloquea
  const nadaPendiente = totalPendiente <= 0;

  // Mensaje guía según el estado de la recepción: qué significa, por qué el botón está como está y qué hacer
  const guia = hayExceso
    ? {
        color: { fondo: "#fff3e0", borde: "#ef6c00", texto: "#e65100" },
        titulo: "Se recibió más de lo pedido",
        texto: "Los ingresos suman más cantidad que la orden. Si el proveedor realmente envió de más, corrija la cantidad de la orden; si un ingreso se registró mal, use Regenerar o Eliminar en su fila.",
      }
    : nadaPendiente
      ? {
          color: { fondo: "#e8f5e9", borde: "#2e7d32", texto: "#1b5e20" },
          titulo: "Recepción completa: ya llegó toda la mercadería pedida",
          texto: "No queda nada pendiente por recibir, por eso el botón Generar ingreso está bloqueado: otra guía duplicaría el stock. Si un ingreso salió mal use Regenerar o Eliminar; al eliminarlo volverá a quedar pendiente y el botón se habilitará.",
        }
      : {
          color: { fondo: "#e3f2fd", borde: "#1565c0", texto: "#0d47a1" },
          titulo: `Recepción parcial: faltan ${numero(totalPendiente)} por recibir`,
          texto: "Cada vez que llegue una guía del proveedor pulse Generar ingreso (nueva guía): se crea un ingreso de almacén con lo que llegó y el stock y el Kardex se actualizan en ese momento.",
        };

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
          <Button
            label="Generar ingreso (nueva guía)"
            icon="pi pi-plus"
            onClick={onGenerarIngreso}
            disabled={loading || nadaPendiente}
            tooltip={nadaPendiente ? "Ya se recibió toda la mercadería pedida: no hay nada pendiente por ingresar" : "Registra una nueva guía del proveedor con lo que acaba de llegar"}
            tooltipOptions={{ position: "top", showOnDisabled: true }}
          />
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

      <div style={{ background: guia.color.fondo, border: `1px solid ${guia.color.borde}`, borderLeft: `6px solid ${guia.color.borde}`, borderRadius: 8, padding: "10px 14px", marginBottom: 12, color: guia.color.texto }}>
        <b>{guia.titulo}</b>
        <div style={{ fontSize: "0.9rem", marginTop: 2 }}>{guia.texto}</div>
      </div>

      <h4 style={{ margin: "8px 0 2px" }}>Pedido, recibido y pendiente</h4>
      <small style={{ color: "#607d8b", display: "block", marginBottom: 6 }}>Por cada producto: lo que se pidió en la orden, lo que ya ingresó con las guías y lo que todavía falta.</small>
      <DataTable value={recepcion.lineas} size="small" stripedRows showGridlines dataKey="detalleId">
        <Column header="Producto" body={(l) => l.descripcion} />
        <Column header="Pedido" body={(l) => numero(l.pedido)} align="right" alignHeader="right" style={{ width: "8rem" }} />
        <Column header="Recibido" body={(l) => numero(l.recibido)} align="right" alignHeader="right" style={{ width: "8rem" }} />
        <Column header="Pendiente" body={(l) => <b style={{ color: Number(l.pendiente) > 0 ? "#c62828" : "#2e7d32" }}>{numero(l.pendiente)}</b>} align="right" alignHeader="right" style={{ width: "8rem" }} />
        <Column header="Exceso" body={(l) => (Number(l.exceso) > 0 ? <Tag severity="danger" value={numero(l.exceso)} /> : "-")} align="right" alignHeader="right" style={{ width: "7rem" }} />
      </DataTable>

      <h4 style={{ margin: "16px 0 2px" }}>Ingresos de almacén de esta orden (uno por guía)</h4>
      <small style={{ color: "#607d8b", display: "block", marginBottom: 6 }}>
        Cada guía del proveedor es un ingreso de almacén. Acciones: <i className="pi pi-eye" /> ver el movimiento, <i className="pi pi-sync" /> regenerarlo (recalcula su Kardex y stock) y <i className="pi pi-trash" /> eliminarlo (revierte el stock).
      </small>
      <DataTable value={recepcion.movimientos} size="small" stripedRows showGridlines dataKey="id" emptyMessage="Aún no hay ingresos de almacén: genere el primero con el botón de abajo.">
        <Column header="Movimiento" body={(m) => m.numeroDocumento || `ID ${m.id}`} />
        <Column header="Fecha" body={(m) => fecha(m.fechaDocumento)} style={{ width: "8rem" }} />
        <Column header="Guía del proveedor" body={(m) => (m.numGuiaSunat ? `${m.numGuiaSunat}${m.fechaGuiaSunat ? ` (${fecha(m.fechaGuiaSunat)})` : ""}` : "-")} />
        <Column header="Cantidad" body={(m) => numero(m.cantidadTotal)} align="right" alignHeader="right" style={{ width: "8rem" }} />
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
