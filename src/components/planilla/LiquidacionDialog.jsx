// src/components/planilla/LiquidacionDialog.jsx
/**
 * Planilla de liquidación de un trabajador cesado: su sueldo hasta la fecha de cese y los beneficios truncos (vacaciones, gratificación con su
 * bonificación y CTS). Lo ya provisionado se netea en el cierre mensual. Requiere el cese registrado en la ficha de Personal.
 */
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { Button } from "primereact/button";
import { getPersonal } from "../../api/personal";
import { generarLiquidacionPlanilla } from "../../api/recursosHumanos/planilla";
import { mensajeDeError } from "../../utils/mensajeError";

export default function LiquidacionDialog({ visible, onHide, empresaId, toast, onGenerada }) {
  const [cesados, setCesados] = useState([]);
  const [personalId, setPersonalId] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const mostrarError = (error, accion) => toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 10000 });

  useEffect(() => {
    if (!visible || !empresaId) return;
    setPersonalId(null);
    getPersonal(empresaId)
      .then((lista) => setCesados((lista || []).filter((p) => p.cesado && p.fechaCese)))
      .catch((error) => mostrarError(error, "No se pudo cargar el personal cesado"));
  }, [visible, empresaId]);

  const generar = async () => {
    if (!personalId) return toast.current?.show({ severity: "warn", summary: "Falta el trabajador", detail: "Elija el trabajador que se va a liquidar.", life: 6000 });
    try {
      setGuardando(true);
      await generarLiquidacionPlanilla({ empresaId, personalId });
      toast.current?.show({ severity: "success", summary: "Liquidación generada", detail: "Revise la planilla de liquidación y apruébela como cualquier otra.", life: 6000 });
      await onGenerada?.();
      onHide();
    } catch (error) {
      mostrarError(error, "No se pudo generar la planilla de liquidación");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog header="Planilla de liquidación" visible={visible} style={{ width: "min(520px, 96vw)" }} onHide={onHide} modal>
      <p style={{ margin: "0 0 12px", padding: "8px 12px", background: "#f1f5f9", borderLeft: "3px solid #3b82f6", borderRadius: 4, fontSize: 13 }}>
        Liquida a un trabajador cesado: sueldo hasta su fecha de cese y beneficios truncos. El cese debe estar registrado en su ficha de Personal.
      </p>
      <label style={{ fontWeight: 600, display: "block", marginBottom: 4 }}>Trabajador cesado</label>
      <Dropdown
        value={personalId} onChange={(e) => setPersonalId(e.value)} filter placeholder="Seleccione" style={{ width: "100%" }}
        options={cesados.map((p) => ({ label: `${p.apellidos} ${p.nombres}`, value: Number(p.id) }))}
        emptyMessage="No hay trabajadores cesados con fecha de cese: regístrela en su ficha de Personal"
      />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
        <Button label="Cancelar" outlined severity="secondary" onClick={onHide} />
        <Button label="Generar liquidación" icon="pi pi-check" severity="success" onClick={generar} loading={guardando} disabled={!personalId} />
      </div>
    </Dialog>
  );
}
