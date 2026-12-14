// src/components/tesoreria/InteresesFactoringPendientesAlerta.jsx
// Aviso de INTERESES DE FACTORING POR CARGAR: factorings de interés diferido (Continental) en los que el banco aún no cargó el interés de alguna factura.
// El interés del cronograma es solo aproximado; el real se registra con "Solo interés" cuando el banco lo carga (un solo importe por varias facturas).
// Amarillo mientras no hay cuotas vencidas, rojo si alguna ya venció sin cargo registrado. Mismo criterio que los avisos de autodetracciones y de letras.
import React, { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { getInteresesFactoringPendientes } from "../../api/tesoreria/operacionPrestamo";
import ProvisionarInteresFactoringDialog from "./ProvisionarInteresFactoringDialog";
import { formatearFecha, formatearNumero } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

export default function InteresesFactoringPendientesAlerta({ empresaId, toast, onVerCuotas }) {
  const [pendientes, setPendientes] = useState([]);
  const [listaVisible, setListaVisible] = useState(false);
  const [provisionando, setProvisionando] = useState(null);

  const cargar = () => {
    if (!empresaId) {
      setPendientes([]);
      return;
    }
    getInteresesFactoringPendientes(empresaId)
      .then(setPendientes)
      .catch((error) => toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron consultar los intereses de factoring por cargar"), life: 9000 }));
  };
  useEffect(() => {
    cargar();
  }, [empresaId]);

  if (pendientes.length === 0) return null;
  const conVencidas = pendientes.filter((p) => p.vencidas > 0).length;

  return (
    <>
      <Message
        severity={conVencidas > 0 ? "error" : "warn"}
        style={{ width: "100%", justifyContent: "space-between", margin: "8px 0" }}
        content={
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: 12, flexWrap: "wrap" }}>
            <span>
              <i className="pi pi-percentage" style={{ marginRight: 8 }} />
              <strong>{pendientes.length} factoring(s) con intereses por cargar</strong>
              {conVencidas > 0 ? ` (${conVencidas} con cuotas ya vencidas)` : ""}: el banco carga el interés días después del desembolso; regístrelo cuando lo cargue (un solo importe, repartido entre las facturas).
            </span>
            <Button type="button" label="Ver detalle" icon="pi pi-list" size="small" severity={conVencidas > 0 ? "danger" : "warning"} onClick={() => setListaVisible(true)} />
          </div>
        }
      />
      <Dialog header="Factorings con intereses por cargar" visible={listaVisible} style={{ width: "min(1000px, 97vw)" }} onHide={() => setListaVisible(false)} modal>
        <DataTable value={pendientes} size="small" stripedRows showGridlines removableSort dataKey="prestamoId">
          <Column field="numeroPrestamo" header="Préstamo" sortable />
          <Column field="banco" header="Banco" sortable />
          <Column header="Desembolso" body={(p) => formatearFecha(p.fechaDesembolso)} style={{ width: 110 }} />
          <Column field="cuotas" header="Facturas sin cargo" sortable style={{ width: 130, textAlign: "center" }} />
          <Column header="Interés aproximado" body={(p) => `${p.simbolo} ${formatearNumero(p.interesAproximado)}`} style={{ textAlign: "right", width: 160 }} />
          <Column header="Provisionado" body={(p) => (p.provisionado > 0 ? <Tag value={`${p.simbolo} ${formatearNumero(p.provisionado)}`} severity="info" /> : <span style={{ color: "#90a4ae" }}>—</span>)} style={{ textAlign: "right", width: 140 }} />
          <Column header="Estado" body={(p) => (p.vencidas > 0 ? <Tag value={`${p.vencidas} VENCIDA(S)`} severity="danger" /> : <Tag value="EN PLAZO" severity="warning" />)} style={{ width: 130 }} />
          <Column
            header=""
            body={(p) => (
              <Button type="button" label="Provisionar" icon="pi pi-calendar" size="small" severity="warning" outlined onClick={() => setProvisionando(p)} />
            )}
            style={{ width: 130 }}
          />
          <Column
            header=""
            body={(p) => (
              <Button
                type="button"
                label="Registrar cargo"
                icon="pi pi-check"
                size="small"
                severity="success"
                onClick={() => {
                  setListaVisible(false);
                  onVerCuotas?.(p.prestamoId);
                }}
              />
            )}
            style={{ width: 150 }}
          />
        </DataTable>
      </Dialog>
      <ProvisionarInteresFactoringDialog visible={Boolean(provisionando)} onHide={() => setProvisionando(null)} prestamo={provisionando} toast={toast} onCambio={cargar} />
    </>
  );
}
