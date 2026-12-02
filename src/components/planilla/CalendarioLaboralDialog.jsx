// src/components/planilla/CalendarioLaboralDialog.jsx
/**
 * CALENDARIO LABORAL del mes (gráfico y táctil).
 *
 * Se configura una vez al mes, se aplica a todos los trabajadores y se puede editar antes de generar la planilla. Sobre él, la planilla
 * suma el horario de cada trabajador y su asistencia. Un mes sin configurar no se puede liquidar.
 *
 * Uso: se elige un tipo en la paleta y se toca cada día para pintarlo con ese tipo (o se usan los atajos). Un día con descripción
 * (p. ej. "Día del Trabajo") la muestra en el recuadro. Los días se envían como texto aaaa-mm-dd.
 */
import React, { useEffect, useMemo, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { getCalendarioMes, guardarCalendarioMes } from "../../api/recursosHumanos/asistencia";
import { mensajeDeError } from "../../utils/mensajeError";

const TIPOS = {
  LABORABLE: { etiqueta: "Laborable", fondo: "#e3f2fd", borde: "#1976d2" },
  SABADO: { etiqueta: "Sábado", fondo: "#fff3e0", borde: "#f57c00" },
  DOMINGO: { etiqueta: "Domingo", fondo: "#eeeeee", borde: "#757575" },
  FERIADO: { etiqueta: "Feriado", fondo: "#ffebee", borde: "#d32f2f" },
  NO_LABORABLE: { etiqueta: "No laborable pagado", fondo: "#f3e5f5", borde: "#7b1fa2" },
};
const SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default function CalendarioLaboralDialog({ visible, onHide, empresaId, toast, permisos = {} }) {
  const [mes, setMes] = useState(new Date());
  const [dias, setDias] = useState([]);
  const [info, setInfo] = useState(null);
  const [pincel, setPincel] = useState("FERIADO");
  const [cargando, setCargando] = useState(false);
  const [seleccion, setSeleccion] = useState(null);

  const mostrarError = (error, accion) => toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 10000 });

  const cargar = async () => {
    if (!empresaId || !mes) return;
    setCargando(true);
    try {
      const datos = await getCalendarioMes({ empresaId, anio: mes.getFullYear(), mes: mes.getMonth() + 1 });
      setInfo(datos);
      setDias(datos.dias);
      setSeleccion(null);
    } catch (error) {
      mostrarError(error, "No se pudo cargar el calendario laboral");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (visible) cargar();
  }, [visible, empresaId, mes]);

  const editable = permisos.puedeCrear && !info?.bloqueado;
  const pintar = (fecha) => setDias((actuales) => actuales.map((d) => (d.fecha === fecha ? { ...d, tipoDia: pincel } : d)));
  const aplicarAtajo = (regla) => setDias((actuales) => actuales.map((d) => regla(d, new Date(`${d.fecha}T00:00:00Z`).getUTCDay()) || d));

  const guardar = async () => {
    setCargando(true);
    try {
      const { planillasPorRegenerar } = await guardarCalendarioMes({ empresaId, anio: mes.getFullYear(), mes: mes.getMonth() + 1, dias });
      toast.current?.show({
        severity: "success", summary: "Calendario guardado", life: 8000,
        detail: planillasPorRegenerar.length ? `Regenere las planillas del mes: ${planillasPorRegenerar.join("; ")}.` : "El calendario del mes quedó configurado.",
      });
      await cargar();
    } catch (error) {
      mostrarError(error, "No se pudo guardar el calendario laboral");
    } finally {
      setCargando(false);
    }
  };

  // Cuadrícula: semanas de lunes a domingo con huecos al inicio
  const celdas = useMemo(() => {
    if (dias.length === 0) return [];
    const primero = (new Date(`${dias[0].fecha}T00:00:00Z`).getUTCDay() + 6) % 7;
    return [...Array(primero).fill(null), ...dias];
  }, [dias]);
  const conteo = Object.keys(TIPOS).map((t) => [t, dias.filter((d) => d.tipoDia === t).length]);
  const diaSeleccionado = dias.find((d) => d.fecha === seleccion);

  return (
    <Dialog header="Calendario laboral" visible={visible} style={{ width: "min(900px, 97vw)" }} onHide={onHide} modal>
      <div style={{ display: "flex", gap: 12, alignItems: "end", marginBottom: 12, flexWrap: "wrap" }}>
        <div>
          <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Mes</label>
          <Calendar value={mes} onChange={(e) => e.value && setMes(e.value)} view="month" dateFormat="mm/yy" showIcon />
        </div>
        {info && <Message severity={info.configurado ? "success" : "warn"} text={info.configurado ? "Mes configurado" : "Mes SIN configurar: es una propuesta, revísela y guárdela"} />}
        {info?.bloqueado && <Message severity="error" text="Hay una planilla del mes aprobada por gerencia: no se puede editar" />}
      </div>

      {!empresaId && <Message severity="warn" text="Seleccione una empresa en la lista de planillas." style={{ width: "100%" }} />}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        {Object.entries(TIPOS).map(([tipo, t]) => (
          <Button key={tipo} type="button" label={`${t.etiqueta} (${conteo.find((c) => c[0] === tipo)[1]})`} size="small" outlined={pincel !== tipo} onClick={() => setPincel(tipo)}
            style={{ borderColor: t.borde, color: pincel === tipo ? "#fff" : t.borde, background: pincel === tipo ? t.borde : "transparent" }} disabled={!editable} />
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <small style={{ alignSelf: "center" }}>Atajos:</small>
        <Button type="button" size="small" text label="Lunes a viernes laborables" disabled={!editable} onClick={() => aplicarAtajo((d, dow) => dow >= 1 && dow <= 5 && d.tipoDia !== "FERIADO" && { ...d, tipoDia: "LABORABLE" })} />
        <Button type="button" size="small" text label="Todos los sábados" disabled={!editable} onClick={() => aplicarAtajo((d, dow) => dow === 6 && d.tipoDia !== "FERIADO" && { ...d, tipoDia: "SABADO" })} />
        <Button type="button" size="small" text label="Todos los domingos" disabled={!editable} onClick={() => aplicarAtajo((d, dow) => dow === 0 && d.tipoDia !== "FERIADO" && { ...d, tipoDia: "DOMINGO" })} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
        {SEMANA.map((s) => <div key={s} style={{ textAlign: "center", fontWeight: "bold", color: "#555" }}>{s}</div>)}
        {celdas.map((d, i) =>
          d ? (
            <button
              key={d.fecha} type="button" disabled={!editable}
              onClick={() => { pintar(d.fecha); setSeleccion(d.fecha); }}
              title={d.descripcion || TIPOS[d.tipoDia].etiqueta}
              style={{ minHeight: "3.8rem", borderRadius: 8, border: `2px solid ${TIPOS[d.tipoDia].borde}`, background: TIPOS[d.tipoDia].fondo, cursor: editable ? "pointer" : "default", textAlign: "left", padding: 6, outline: seleccion === d.fecha ? "3px solid #000" : "none" }}
            >
              <strong style={{ fontSize: "1.1rem" }}>{Number(d.fecha.slice(8))}</strong>
              <div style={{ fontSize: "0.65rem", color: "#444", lineHeight: 1.1 }}>{d.descripcion || TIPOS[d.tipoDia].etiqueta}</div>
            </button>
          ) : <div key={`h${i}`} />,
        )}
      </div>

      {diaSeleccionado && editable && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12 }}>
          <strong>{diaSeleccionado.fecha.split("-").reverse().join("/")}</strong>
          <InputText value={diaSeleccionado.descripcion || ""} placeholder="Descripción (ej. Día del Trabajo, puente decretado)" style={{ flex: 1 }}
            onChange={(e) => setDias((actuales) => actuales.map((d) => (d.fecha === seleccion ? { ...d, descripcion: e.target.value.toUpperCase() } : d)))} />
        </div>
      )}
      <small style={{ color: "#666", display: "block", marginTop: 8 }}>
        Laborable y sábado: se trabaja según el horario de cada trabajador. Domingo: descanso pagado. Feriado y no laborable: se pagan; solo se trabajan si el horario del trabajador "labora en feriados".
      </small>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <Button label="Cerrar" icon="pi pi-times" text onClick={onHide} />
        <Button label="Guardar calendario" icon="pi pi-save" severity="success" onClick={guardar} loading={cargando} disabled={!editable || dias.length === 0} />
      </div>
    </Dialog>
  );
}
