// src/components/retencion/AsientosRetencionDialog.jsx
// Asiento(s) de una retención de saldo inicial (DEBE 591101 / HABER 401141) con el visor genérico en forma de T. Si el asiento no existe (p. ej. se eliminó) permite regenerarlo.
import React, { useEffect, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { Toast } from "primereact/toast";
import { confirmDialog } from "primereact/confirmdialog";
import AsientoContableViewer from "../common/AsientoContableViewer";
import { getAsientosRetencion, regenerarAsientoSaldoInicialRetencion } from "../../api/tesoreria/declaracionRetencion";
import { mensajeDeError } from "../../utils/mensajeError";

export default function AsientosRetencionDialog({ visible, onHide, retencion, puedeRegenerar = false }) {
  const toast = useRef(null);
  const [asientos, setAsientos] = useState([]);
  const [cargando, setCargando] = useState(false);

  const cargar = async () => {
    if (!retencion?.id) return;
    try {
      setCargando(true);
      setAsientos(await getAsientosRetencion(retencion.id));
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "No se pudo cargar el asiento", detail: mensajeDeError(error, "No se pudo consultar el asiento de la retención"), life: 12000 });
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (visible) cargar();
  }, [visible, retencion?.id]);

  const regenerar = () =>
    confirmDialog({
      header: "Regenerar asiento del saldo inicial",
      icon: "pi pi-exclamation-triangle",
      message: "Se reemplazará el asiento pendiente por uno nuevo DEBE 591101 / HABER 401141 con el importe de la retención. Solo es posible si el asiento no está aprobado. ¿Desea continuar?",
      acceptLabel: "Sí, regenerar",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-warning",
      accept: async () => {
        try {
          setCargando(true);
          await regenerarAsientoSaldoInicialRetencion(retencion.id);
          toast.current?.show({ severity: "success", summary: "Asiento regenerado", detail: "Se generó el asiento de apertura de la retención.", life: 7000 });
          await cargar();
        } catch (error) {
          toast.current?.show({ severity: "error", summary: "No se pudo regenerar el asiento", detail: mensajeDeError(error, "No se pudo regenerar el asiento del saldo inicial"), life: 12000 });
        } finally {
          setCargando(false);
        }
      },
    });

  return (
    <Dialog header={`Asiento contable de la retención ${retencion?.numeroDocumentoOrigen || retencion?.id || ""}`} visible={visible} onHide={onHide} style={{ width: "85vw", maxWidth: 1000 }} modal maximizable>
      <Toast ref={toast} />
      {asientos.length === 0 && !cargando && (
        <div style={{ background: "#fff3e0", border: "1px solid #ef6c00", borderRadius: 6, padding: "8px 12px", marginBottom: 10 }}>
          Esta retención no tiene asiento contable.
          {puedeRegenerar && retencion?.esSaldoInicial ? " Puede generarlo con el botón de abajo." : ""}
        </div>
      )}
      {asientos.map((a) => (
        <div key={a.id} style={{ marginBottom: 14 }}>
          <div style={{ marginBottom: 6 }}>
            <Tag value={a.estado?.descripcion || "-"} severity={Number(a.estado?.id) === 77 ? "success" : "warning"} />
          </div>
          <AsientoContableViewer asientoContableId={a.id} showHeader />
        </div>
      ))}
      {puedeRegenerar && retencion?.esSaldoInicial && (
        <div style={{ textAlign: "right" }}>
          <Button label={asientos.length ? "Regenerar asiento" : "Generar asiento"} icon="pi pi-sync" className="p-button-warning" outlined onClick={regenerar} disabled={cargando} />
        </div>
      )}
    </Dialog>
  );
}
