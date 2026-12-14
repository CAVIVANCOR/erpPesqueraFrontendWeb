// src/components/tesoreria/letras/LetrasPorVencerAlerta.jsx
// Aviso de LETRAS POR VENCER O VENCIDAS al abrir Tesorería Pendientes (mismo criterio que el aviso de autodetracciones): amarillo si hay letras que vencen
// pronto, rojo si alguna ya venció. Muestra qué hacer en cada caso (pagar, renovar el saldo o, si ya está en plazo de protesto, pagar cuanto antes) y permite
// abrir el pago directamente sobre la letra elegida.
import React, { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { getAlertasLetras } from "../../../api/tesoreria/letrasOperaciones";
import { formatearFecha, formatearNumero } from "../../../utils/utils";
import { mensajeDeError } from "../../../utils/mensajeError";

const etiquetaDias = (l) => {
  if (l.dias < 0) return `VENCIDA hace ${-l.dias} d`;
  if (l.dias === 0) return "VENCE HOY";
  return `VENCE EN ${l.dias} d`;
};

export default function LetrasPorVencerAlerta({ empresaId, toast, onPagar, tipoLetra = "PAGAR" }) {
  const [alertas, setAlertas] = useState([]);
  const [listaVisible, setListaVisible] = useState(false);

  useEffect(() => {
    if (!empresaId) {
      setAlertas([]);
      return;
    }
    getAlertasLetras({ empresaId, tipoLetra })
      .then(setAlertas)
      .catch((error) => toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron consultar las letras por vencer"), life: 9000 }));
  }, [empresaId, tipoLetra]);

  if (alertas.length === 0) return null;
  const vencidas = alertas.filter((l) => l.vencida);
  const enProtesto = vencidas.filter((l) => l.diasProtesto !== null && l.diasProtesto <= 0);
  const pagar = tipoLetra === "PAGAR";

  return (
    <>
      <Message
        severity={vencidas.length > 0 ? "error" : "warn"}
        style={{ width: "100%", justifyContent: "space-between", margin: "8px 0" }}
        content={
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: 12, flexWrap: "wrap" }}>
            <span>
              <i className="pi pi-clock" style={{ marginRight: 8 }} />
              <strong>{alertas.length} letra(s) {pagar ? "por pagar" : "por cobrar"} por vencer o vencidas</strong>
              {vencidas.length > 0 ? ` (${vencidas.length} ya vencida(s)${enProtesto.length > 0 ? `, ${enProtesto.length} en plazo de protesto` : ""})` : ""}: páguelas o renueve su saldo antes de que se protesten.
            </span>
            <Button type="button" label="Ver y pagar" icon="pi pi-list" size="small" severity={vencidas.length > 0 ? "danger" : "warning"} onClick={() => setListaVisible(true)} />
          </div>
        }
      />
      <Dialog header="Letras por vencer o vencidas" visible={listaVisible} style={{ width: "min(1100px, 97vw)" }} onHide={() => setListaVisible(false)} modal>
        <DataTable value={alertas} size="small" stripedRows showGridlines removableSort dataKey="id">
          <Column field="numeroDocumento" header="Letra" sortable />
          <Column header={pagar ? "Beneficiario" : "Girado"} body={(l) => (pagar ? l.beneficiario?.razonSocial : l.girado?.razonSocial)} />
          <Column header="Vence" field="fechaVencimiento" sortable body={(l) => formatearFecha(l.fechaVencimiento)} style={{ width: 110 }} />
          <Column header="Saldo de capital" body={(l) => <b>{l.moneda?.simbolo} {formatearNumero(l.saldoCapital)}</b>} style={{ textAlign: "right", width: 140 }} />
          <Column
            header="Aviso"
            field="dias"
            sortable
            body={(l) => (
              <span>
                <Tag value={etiquetaDias(l)} severity={l.vencida ? "danger" : "warning"} />
                {l.vencida && l.diasProtesto !== null && (
                  <div style={{ fontSize: "0.8rem", marginTop: 2 }}>
                    {l.diasProtesto > 0 ? `Se puede protestar desde ${formatearFecha(l.fechaLimiteProtesto)}` : "Ya puede ser protestada: pague cuanto antes"}
                  </div>
                )}
              </span>
            )}
            style={{ width: 230 }}
          />
          <Column
            header=""
            body={(l) => (
              <Button
                type="button"
                label={pagar ? "Pagar / renovar" : "Cobrar"}
                icon="pi pi-wallet"
                size="small"
                severity="success"
                onClick={() => {
                  setListaVisible(false);
                  onPagar?.(l);
                }}
              />
            )}
            style={{ width: 150 }}
          />
        </DataTable>
      </Dialog>
    </>
  );
}
