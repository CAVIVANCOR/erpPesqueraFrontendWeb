// src/components/planilla/ResolverFaltasDialog.jsx
/**
 * FALTAS POR RESOLVER de un trabajador (jefa de personal).
 *
 * Cada día laborable sin asistencia, vacación ni licencia debe resolverse antes de generar la planilla:
 *   Injustificada       → falta, se descuenta.
 *   Compensada con horas → se paga completo; las horas se recuperan después (se arrastran de mes en mes hasta agotarse). También
 *                          sirve para un permiso por horas en un día asistido (indique las horas).
 *   Vacaciones (COMPENSADA_VACACIONES) → el trabajador tomó ese día de vacaciones: se registra una vacación, se descuenta del saldo
 *   de vacaciones y el día se paga completo en la planilla.
 *   Viaje de comisión   → asistido: cuenta como día laborado (indique destino y motivo).
 * Uso táctil: se tocan los días y luego el botón de la resolución.
 */
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { Tag } from "primereact/tag";
import { resolverAsistencia, quitarResolucion } from "../../api/recursosHumanos/asistencia";
import { mensajeDeError } from "../../utils/mensajeError";

const ETIQUETA = {
  INJUSTIFICADA: ["Injustificada", "danger"],
  COMPENSADA_HORAS: ["Compensada con horas", "warning"],
  COMPENSADA_VACACIONES: ["Con vacaciones", "info"],
  VIAJE_COMISION: ["Viaje de comisión", "success"],
  DESCANSO_SUSTITUTORIO: ["Descanso sustitutorio", "help"],
};
const corto = (dia) => dia.split("-").reverse().join("/");

export default function ResolverFaltasDialog({ visible, onHide, empresaId, trabajador, toast, onCambio, puedeEditar }) {
  const [dias, setDias] = useState([]);
  const [horas, setHoras] = useState(8);
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (visible) {
      setDias([]);
      setHoras(8);
      setObservaciones("");
    }
  }, [visible, trabajador?.personalId]);

  if (!trabajador) return null;
  const alternar = (dia) => setDias((d) => (d.includes(dia) ? d.filter((x) => x !== dia) : [...d, dia]));
  const error = (e, accion) => toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(e, accion), life: 10000 });

  const resolver = async (resolucion) => {
    setGuardando(true);
    try {
      await resolverAsistencia({ empresaId, personalId: trabajador.personalId, fechas: dias, resolucion, horasPorCompensar: resolucion === "COMPENSADA_HORAS" ? horas : undefined, observaciones });
      toast.current?.show({ severity: "success", summary: "Resuelto", detail: `${dias.length} día(s): ${ETIQUETA[resolucion][0]}`, life: 4000 });
      setDias([]);
      await onCambio();
    } catch (e) {
      error(e, "No se pudo registrar la resolución");
    } finally {
      setGuardando(false);
    }
  };

  // Quita de una vez todas las resoluciones del periodo (p. ej. a quien en realidad no marca asistencia); cada una se deshace por separado
  const quitarTodos = async () => {
    if (!window.confirm(`¿Quitar las ${trabajador.resueltas.length} resoluciones de ${trabajador.nombre}? Los días volverán a quedar por resolver.`)) return;
    try {
      setGuardando(true);
      for (const r of trabajador.resueltas) await quitarResolucion({ personalId: trabajador.personalId, fecha: r.fecha });
      await onCambio();
    } catch (e) {
      error(e, "No se pudieron quitar todas las resoluciones");
    } finally {
      setGuardando(false);
    }
  };

  const quitar = async (fecha) => {
    try {
      await quitarResolucion({ personalId: trabajador.personalId, fecha });
      await onCambio();
    } catch (e) {
      error(e, "No se pudo quitar la resolución");
    }
  };

  const fichas = (lista, sinResolver) =>
    lista.map((d) => {
      const dia = sinResolver ? d : d.fecha;
      const marcada = dias.includes(dia);
      return (
        <button key={dia} type="button" disabled={!puedeEditar} onClick={() => alternar(dia)}
          style={{ minWidth: 92, minHeight: "3rem", borderRadius: 8, border: `2px solid ${marcada ? "#000" : "#bbb"}`, background: marcada ? "#fff59d" : "#fafafa", cursor: "pointer", fontWeight: "bold" }}>
          {corto(dia).slice(0, 5)}
          {!sinResolver && <div><Tag value={ETIQUETA[d.resolucion][0]} severity={ETIQUETA[d.resolucion][1]} style={{ fontSize: "0.6rem" }} /></div>}
        </button>
      );
    });

  return (
    <Dialog header={`Faltas por resolver - ${trabajador.nombre}`} visible={visible} style={{ width: "min(780px, 97vw)" }} onHide={onHide} modal>
      {trabajador.sinHorario && <Tag severity="danger" value="Este trabajador no tiene horario asignado: asígnelo en Asistencia → Horarios de trabajo." style={{ marginBottom: 8 }} />}
      <h4 style={{ margin: "4px 0" }}>Días sin asistencia ({trabajador.sinResolver.length})</h4>
      {trabajador.sinResolver.length === 0 ? <small style={{ color: "#2e7d32" }}>No hay días por resolver.</small> : <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{fichas(trabajador.sinResolver, true)}</div>}

      {puedeEditar && (
        <div style={{ marginTop: 12, padding: 10, background: "#f5f5f5", borderRadius: 8 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 8, alignItems: "end" }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <label style={{ fontWeight: "bold", display: "block", marginBottom: 4 }}>Observación (destino y motivo, acuerdo...)</label>
              <InputText value={observaciones} onChange={(e) => setObservaciones(e.target.value.toUpperCase())} style={{ width: "100%" }} />
            </div>
            <div>
              <label style={{ fontWeight: "bold", display: "block", marginBottom: 4 }}>Horas por compensar</label>
              <InputNumber value={horas} min={0.5} max={24} minFractionDigits={0} maxFractionDigits={2} onValueChange={(e) => setHoras(e.value ?? 0)} inputStyle={{ width: 90 }} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button type="button" label="Injustificada" icon="pi pi-times-circle" severity="danger" disabled={dias.length === 0} loading={guardando} onClick={() => resolver("INJUSTIFICADA")} />
            <Button type="button" label="Compensada con horas" icon="pi pi-clock" severity="warning" disabled={dias.length === 0} loading={guardando} onClick={() => resolver("COMPENSADA_HORAS")} />
            <Button type="button" label="Vacaciones" icon="pi pi-sun" severity="info" disabled={dias.length === 0} loading={guardando} onClick={() => resolver("COMPENSADA_VACACIONES")} />
            <Button type="button" label="Viaje de comisión" icon="pi pi-send" severity="success" disabled={dias.length === 0} loading={guardando} onClick={() => resolver("VIAJE_COMISION")} />
            <Button type="button" label="Descanso sustitutorio" icon="pi pi-calendar-minus" severity="help" disabled={dias.length === 0} loading={guardando} tooltip="Día libre pagado que compensa un feriado trabajado en este periodo: ese feriado ya no se paga doble" onClick={() => resolver("DESCANSO_SUSTITUTORIO")} />
          </div>
          <small style={{ color: "#666", display: "block", marginTop: 6 }}>Toque los días y luego la resolución. Las horas por compensar aplican a "Compensada con horas" (un día completo suele ser 8).</small>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 0 4px" }}>
        <h4 style={{ margin: 0 }}>Ya resueltos ({trabajador.resueltas.length})</h4>
        {puedeEditar && trabajador.resueltas.length > 1 && (
          <Button type="button" label="Quitar todos" icon="pi pi-undo" size="small" outlined severity="danger" loading={guardando} onClick={quitarTodos} style={{ width: "auto" }} />
        )}
      </div>
      {trabajador.resueltas.length === 0 ? <small style={{ color: "#666" }}>Ninguno en este periodo.</small> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {trabajador.resueltas.map((r) => (
            <div key={r.fecha} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <strong>{corto(r.fecha)}</strong>
              <Tag value={ETIQUETA[r.resolucion][0]} severity={ETIQUETA[r.resolucion][1]} />
              {r.horasPorCompensar ? <small>{r.horasPorCompensar} h</small> : null}
              <small style={{ color: "#666", flex: 1 }}>{r.observaciones}</small>
              {puedeEditar && <Button icon="pi pi-undo" rounded text size="small" tooltip="Quitar y volver a resolver" onClick={() => quitar(r.fecha)} />}
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}
