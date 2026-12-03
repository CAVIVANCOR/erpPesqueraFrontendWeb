// src/components/planilla/Renta5taDialog.jsx
/**
 * Revisión de la renta de 5.ª categoría de una planilla: lista a todos los trabajadores con retención calculada, muestra lo que
 * calculó el sistema y permite escribir otro monto. Lo que se guarda queda como corrección manual de la boleta (con el motivo, quién y
 * cuándo), igual que "Corregir monto". Solo para planillas PENDIENTES: al regenerar, las boletas se calculan de nuevo.
 */
import React, { useEffect, useMemo, useState } from "react";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { corregirConceptoPlanilla } from "../../api/recursosHumanos/planilla";
import { mensajeDeError } from "../../utils/mensajeError";

const moneda = (valor) => Number(valor || 0).toLocaleString("es-PE", { style: "currency", currency: "PEN" });

export default function Renta5taDialog({ visible, onHide, planilla, toast, usuarioId, puedeEditar, onGuardado }) {
  const [montos, setMontos] = useState({});
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Una fila por boleta que tiene retención de 5.ª
  const filas = useMemo(
    () =>
      (planilla?.trabajadores || [])
        .map((t) => {
          const concepto = (t.conceptos || []).find((c) => c.naturaleza === "DESCUENTO" && String(c.conceptoPlanilla?.codigo || "").toUpperCase() === "RENTA_5TA");
          if (!concepto) return null;
          return {
            conceptoId: concepto.id,
            nombre: `${t.personal?.apellidos || ""} ${t.personal?.nombres || ""}`.trim(),
            documento: t.personal?.numeroDocumento,
            ingresos: Number(t.totalIngresos),
            calculado: Number(concepto.corregidoManual ? concepto.montoCalculado : concepto.monto),
            actual: Number(concepto.monto),
            corregido: Boolean(concepto.corregidoManual),
          };
        })
        .filter(Boolean),
    [planilla],
  );

  useEffect(() => {
    if (!visible) return;
    setMontos(Object.fromEntries(filas.map((f) => [f.conceptoId, f.actual])));
    setMotivo("");
  }, [visible, filas]);

  const cambios = filas.filter((f) => Number(montos[f.conceptoId] ?? f.actual) !== f.actual);
  const mostrarError = (error, accion) => toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 10000 });

  const guardar = async () => {
    if (cambios.length === 0) return toast.current?.show({ severity: "info", summary: "Sin cambios", detail: "No modificó ningún monto.", life: 4000 });
    if (!motivo.trim()) return toast.current?.show({ severity: "warn", summary: "Falta el motivo", detail: "Escriba el motivo de la corrección (por ejemplo: ingresos de otro empleador).", life: 6000 });
    try {
      setGuardando(true);
      for (const f of cambios) {
        await corregirConceptoPlanilla(f.conceptoId, { monto: montos[f.conceptoId], motivoCorreccion: motivo.trim(), usuarioId });
      }
      toast.current?.show({ severity: "success", summary: "Renta de 5.ª corregida", detail: `Se corrigió la retención de ${cambios.length} trabajador(es).`, life: 5000 });
      await onGuardado?.();
      onHide();
    } catch (error) {
      mostrarError(error, "No se pudo guardar la renta de 5ta categoría");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog header={`Renta de 5.ª categoría - ${planilla?.descripcion || ""}`} visible={visible} style={{ width: "min(860px, 96vw)" }} onHide={onHide} modal>
      <p style={{ margin: "0 0 10px", padding: "8px 12px", background: "#f1f5f9", borderLeft: "3px solid #3b82f6", borderRadius: 4, fontSize: 13 }}>
        Retención de 5.ª que calculó el sistema para cada trabajador. Escriba otro monto si debe corregirse y se guardará en su boleta.
      </p>
      <DataTable value={filas} size="small" showGridlines stripedRows dataKey="conceptoId" emptyMessage="Ningún trabajador de esta planilla tiene retención de renta de 5.ª categoría.">
        <Column header="Trabajador" body={(f) => (<div><strong>{f.nombre}</strong><br /><small style={{ color: "#666" }}>{f.documento}</small></div>)} />
        <Column header="Ingresos de la boleta" body={(f) => moneda(f.ingresos)} style={{ textAlign: "right", width: 130 }} />
        <Column header="Calculado por el sistema" body={(f) => moneda(f.calculado)} style={{ textAlign: "right", width: 130 }} />
        <Column
          header="Monto a retener"
          style={{ width: 160 }}
          body={(f) => (
            <InputNumber
              value={montos[f.conceptoId] ?? f.actual} onValueChange={(e) => setMontos((m) => ({ ...m, [f.conceptoId]: e.value ?? 0 }))}
              mode="currency" currency="PEN" locale="es-PE" min={0} disabled={!puedeEditar} inputStyle={{ textAlign: "right", width: "100%" }}
            />
          )}
        />
        <Column header="" style={{ width: 90 }} body={(f) => (f.corregido ? <Tag value="Corregido" severity="warning" /> : Number(montos[f.conceptoId] ?? f.actual) !== f.actual ? <Tag value="Modificado" severity="info" /> : null)} />
      </DataTable>
      <div style={{ marginTop: 12 }}>
        <label style={{ fontWeight: 600, display: "block", marginBottom: 4 }}>Motivo de la corrección *</label>
        <InputTextarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={300} style={{ width: "100%" }} disabled={!puedeEditar} placeholder="Ej.: se consideran ingresos de otro empleador" />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
        <span style={{ fontSize: 13, color: "#555" }}>{cambios.length} monto(s) modificado(s)</span>
        <div style={{ display: "flex", gap: 8 }}>
          <Button label="Cancelar" outlined severity="secondary" onClick={onHide} />
          <Button label="Guardar" icon="pi pi-save" severity="success" onClick={guardar} loading={guardando} disabled={!puedeEditar || cambios.length === 0} />
        </div>
      </div>
    </Dialog>
  );
}
