// src/components/preFactura/ProblemasComprobanteDialog.jsx
/**
 * Diálogo que informa, ANTES de emitir, todo lo que falta o está mal en un comprobante electrónico según las reglas de SUNAT (dirección fiscal
 * del cliente, RUC, series, motivo de una nota, cuotas, totales...). El servidor valida todo junto y devuelve la lista completa para que el
 * usuario corrija de una vez; mientras haya problemas, el comprobante no se genera ni se gasta un crédito de Smart PSE.
 */
import React from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";

export default function ProblemasComprobanteDialog({ visible, onHide, problemas = [], titulo = "No se puede generar el comprobante" }) {
  return (
    <Dialog header={titulo} visible={visible} style={{ width: "min(640px, 96vw)" }} onHide={onHide} modal>
      <p style={{ margin: "0 0 12px", padding: "8px 12px", background: "#fef2f2", borderLeft: "3px solid #dc2626", borderRadius: 4, fontSize: 13, color: "#7f1d1d" }}>
        SUNAT exige que estos datos estén completos y correctos. Corríjalos y vuelva a generar el comprobante. No se consumió ningún correlativo ni crédito.
      </p>
      <ol style={{ margin: 0, paddingLeft: 22, maxHeight: "50vh", overflowY: "auto" }}>
        {problemas.map((p, i) => (
          <li key={i} style={{ marginBottom: 8, lineHeight: 1.4 }}>
            {p}
          </li>
        ))}
      </ol>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
        <Button type="button" label="Entendido" icon="pi pi-check" onClick={onHide} />
      </div>
    </Dialog>
  );
}
