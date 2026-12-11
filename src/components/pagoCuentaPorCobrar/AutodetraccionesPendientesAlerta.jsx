// src/components/pagoCuentaPorCobrar/AutodetraccionesPendientesAlerta.jsx
// Aviso de AUTODETRACCIONES POR REGISTRAR: cobros en que el cliente pagó el total y la empresa aún no depositó la detracción
// al Banco de la Nación. Plazo de referencia: 5 días hábiles desde el cobro (amarillo dentro del plazo, rojo vencido).
// Se muestra al abrir Tesorería Pendientes y permite registrar cada autodetracción con su fecha y número de operación reales.
import React, { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { listarAutodetraccionesPendientes } from "../../api/tesoreria/pagoEspecializadoCuentaPorCobrar";
import { formatearFecha, formatearNumero } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";
import RegistrarAutodetraccionDialog from "./RegistrarAutodetraccionDialog";

export default function AutodetraccionesPendientesAlerta({ empresaId, toast, onRegistrado }) {
  const [pendientes, setPendientes] = useState([]);
  const [listaVisible, setListaVisible] = useState(false);
  const [seleccionada, setSeleccionada] = useState(null);

  const cargar = async () => {
    if (!empresaId) {
      setPendientes([]);
      return;
    }
    try {
      setPendientes(await listarAutodetraccionesPendientes(empresaId));
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron consultar las autodetracciones pendientes"), life: 9000 });
    }
  };
  useEffect(() => {
    cargar();
  }, [empresaId]);

  if (pendientes.length === 0) return null;
  const vencidas = pendientes.filter((p) => p.vencida).length;

  return (
    <>
      <Message
        severity={vencidas > 0 ? "error" : "warn"}
        style={{ width: "100%", justifyContent: "space-between", margin: "8px 0" }}
        content={
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: 12, flexWrap: "wrap" }}>
            <span>
              <i className="pi pi-exclamation-triangle" style={{ marginRight: 8 }} />
              <strong>{pendientes.length} autodetracción(es) por registrar</strong>
              {vencidas > 0 ? ` (${vencidas} con el plazo vencido)` : ""}: el cliente ya pagó el total y falta depositar la detracción al Banco de la Nación.
            </span>
            <Button type="button" label="Ver y registrar" icon="pi pi-list" size="small" severity={vencidas > 0 ? "danger" : "warning"} onClick={() => setListaVisible(true)} />
          </div>
        }
      />
      <Dialog header="Autodetracciones por registrar" visible={listaVisible} style={{ width: "min(1000px, 97vw)" }} onHide={() => setListaVisible(false)} modal>
        <DataTable value={pendientes} size="small" showGridlines dataKey="detraccionId">
          <Column field="documento" header="Documento" />
          <Column field="cliente" header="Cliente" />
          <Column header="Detracción (S/)" body={(p) => formatearNumero(p.saldoPendiente)} style={{ textAlign: "right", width: 130 }} />
          <Column header="Cobro" body={(p) => formatearFecha(p.fechaCobro)} style={{ width: 100 }} />
          <Column header="Plazo hasta" body={(p) => formatearFecha(p.fechaLimite)} style={{ width: 110 }} />
          <Column
            header="Estado"
            body={(p) => (
              <Tag
                value={p.vencida ? `VENCIDA (${Math.abs(p.diasHabilesRestantes)} d. háb.)` : `${p.diasHabilesRestantes} d. háb. restantes`}
                severity={p.vencida ? "danger" : "warning"}
              />
            )}
            style={{ width: 170 }}
          />
          <Column
            header=""
            body={(p) => <Button type="button" label="Registrar" icon="pi pi-check" size="small" severity="success" onClick={() => setSeleccionada(p)} />}
            style={{ width: 120 }}
          />
        </DataTable>
      </Dialog>
      <RegistrarAutodetraccionDialog
        visible={Boolean(seleccionada)}
        onHide={() => setSeleccionada(null)}
        item={seleccionada}
        toast={toast}
        onRegistrado={() => {
          cargar();
          onRegistrado?.();
        }}
      />
    </>
  );
}
