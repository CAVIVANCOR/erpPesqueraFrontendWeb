// src/components/planilla/TurnosAdicionalesDialog.jsx
// Registro táctil de los TURNOS ADICIONALES (doble turno de vigilancia) de un trabajador: se tocan los días del periodo en que cubrió un segundo turno.
// El día sigue contando UNA vez como laborado; el turno extra se paga aparte (1 jornal, 2 si el día es feriado, más su movilidad) y no es remuneración computable.
import React, { useEffect, useMemo, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import { guardarTurnosAdicionales } from "../../api/recursosHumanos/planilla";
import { mensajeDeError } from "../../utils/mensajeError";

const SEMANA = ["L", "M", "M", "J", "V", "S", "D"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// Día (yyyy-MM-dd) -> medianoche local, que es lo que se envía al servidor (regla de fechas del proyecto)
const medianocheLocal = (dia) => {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(a, m - 1, d);
};
// Lunes = 0 ... domingo = 6, sin depender de la zona horaria del navegador
const indiceSemana = (dia) => (new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7;
const hoyPeru = () => new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);

export default function TurnosAdicionalesDialog({ visible, trabajador, periodo, diasPeriodo, feriados = [], usuarioId, onGuardado, onHide, toast }) {
  const [agregar, setAgregar] = useState(new Set());
  const [quitar, setQuitar] = useState(new Set());
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (visible) {
      setAgregar(new Set());
      setQuitar(new Set());
      setObservaciones("");
    }
  }, [visible, trabajador?.personalId]);

  const feriadoPorDia = useMemo(() => new Map(feriados.map((f) => [f.dia, f.descripcion || "Feriado"])), [feriados]);
  const asistidos = useMemo(() => new Set((trabajador?.dias || []).map((d) => d.dia)), [trabajador]);
  const registrados = useMemo(() => new Set((trabajador?.turnosAdicionales || []).map((t) => t.dia)), [trabajador]);
  const bloqueados = useMemo(() => new Map((trabajador?.diasBloqueados || []).map((b) => [b.dia, b.planilla])), [trabajador]);
  const hoy = hoyPeru();

  // Estado de cada día: solo se toca un día asistido, no futuro y que no pertenezca a una planilla ya aprobada
  const estadoDia = (dia) => {
    if (bloqueados.has(dia)) return { tipo: "BLOQUEADO", tocable: false, ayuda: `Cerrado: la planilla "${bloqueados.get(dia)}" ya está aprobada. Reábrala para cambiar este día.` };
    if (!asistidos.has(dia)) return { tipo: "SIN_ASISTENCIA", tocable: false, ayuda: "Sin asistencia: un turno adicional solo se registra en un día que el trabajador asistió." };
    if (dia > hoy) return { tipo: "FUTURO", tocable: false, ayuda: "No se puede registrar un turno adicional en una fecha futura." };
    const registrado = registrados.has(dia);
    return { tipo: registrado ? "REGISTRADO" : "LIBRE", tocable: true, ayuda: registrado ? "Turno adicional registrado: toque para quitarlo." : "Toque para registrar un turno adicional este día." };
  };

  const alternar = (dia) => {
    const e = estadoDia(dia);
    if (!e.tocable) return;
    const registrado = e.tipo === "REGISTRADO";
    const conjunto = new Set(registrado ? quitar : agregar);
    conjunto.has(dia) ? conjunto.delete(dia) : conjunto.add(dia);
    registrado ? setQuitar(conjunto) : setAgregar(conjunto);
  };

  // Atajo: todos los feriados que el trabajador asistió y aún no tienen turno adicional
  const marcarFeriados = () => {
    const nuevo = new Set(agregar);
    diasPeriodo.forEach((dia) => {
      if (feriadoPorDia.has(dia) && estadoDia(dia).tipo === "LIBRE") nuevo.add(dia);
    });
    setAgregar(nuevo);
  };

  // Resumen en vivo: turnos que quedarán registrados y los jornales adicionales que representan (feriado = 2 jornales por turno)
  const quedan = diasPeriodo.filter((dia) => (registrados.has(dia) && !quitar.has(dia)) || agregar.has(dia));
  const enFeriado = quedan.filter((dia) => feriadoPorDia.has(dia)).length;
  const comunes = quedan.length - enFeriado;
  const jornalesAdicionales = comunes + enFeriado * 2;

  const guardar = async () => {
    setGuardando(true);
    try {
      const r = await guardarTurnosAdicionales({
        personalId: trabajador.personalId,
        fechaInicio: periodo.fechaInicio.toISOString(),
        fechaFin: periodo.fechaFin.toISOString(),
        agregar: [...agregar].map((d) => medianocheLocal(d).toISOString()),
        quitar: [...quitar].map((d) => medianocheLocal(d).toISOString()),
        observaciones: observaciones || null,
        usuarioId,
      });
      const regenerar = r.regenerar?.length ? ` Regenere la planilla ${r.regenerar.map((x) => `"${x}"`).join(", ")} para que los turnos entren en la boleta.` : "";
      toast?.current?.show({
        severity: r.regenerar?.length ? "warn" : "success",
        summary: "Turnos adicionales guardados",
        detail: `${r.agregados} agregado(s), ${r.quitados} quitado(s).${regenerar}`,
        life: r.regenerar?.length ? 14000 : 6000,
      });
      onGuardado();
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron guardar los turnos adicionales"), life: 12000 });
    } finally {
      setGuardando(false);
    }
  };

  if (!trabajador) return null;

  // Cuadrícula semanal que empieza en lunes; los días de relleno antes del primero quedan en blanco
  const relleno = diasPeriodo.length ? indiceSemana(diasPeriodo[0]) : 0;
  const celdaEstilo = (dia) => {
    const e = estadoDia(dia);
    let fondo = "#f1f3f5";
    let color = "#adb5bd";
    let borde = feriadoPorDia.has(dia) ? "2px solid #ff8787" : "2px solid transparent";
    if (e.tipo === "LIBRE") { fondo = "#d0ebff"; color = "#1864ab"; }
    if (e.tipo === "REGISTRADO") { fondo = "#e5dbff"; color = "#5f3dc4"; }
    if (e.tipo === "BLOQUEADO") { fondo = "#dee2e6"; color = "#868e96"; }
    if (agregar.has(dia)) { fondo = "#7048e8"; color = "#fff"; }
    if (quitar.has(dia)) { fondo = "#ffe3e3"; color = "#c92a2a"; borde = "2px dashed #c92a2a"; }
    return {
      minHeight: "3.8rem", borderRadius: 10, border: borde, background: fondo, color, fontWeight: 700, fontSize: "1.05rem", position: "relative",
      opacity: e.tipo === "SIN_ASISTENCIA" || e.tipo === "FUTURO" ? 0.45 : 1, cursor: e.tocable ? "pointer" : "not-allowed",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", userSelect: "none", touchAction: "manipulation",
    };
  };
  const marca = (dia) => {
    if (quitar.has(dia)) return "quitar";
    if (agregar.has(dia) || estadoDia(dia).tipo === "REGISTRADO") return feriadoPorDia.has(dia) ? "x2" : "+1";
    return null;
  };

  return (
    <Dialog
      header={`Turnos adicionales - ${trabajador.nombre}`}
      visible={visible}
      style={{ width: "min(680px, 96vw)" }}
      modal
      onHide={onHide}
      footer={
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <small>
            Agregar <b>{agregar.size}</b> · Quitar <b>{quitar.size}</b>
          </small>
          <div>
            <Button label="Cancelar" icon="pi pi-times" className="p-button-text" type="button" onClick={onHide} disabled={guardando} />
            <Button label="Guardar turnos" icon="pi pi-check" severity="help" type="button" onClick={guardar} loading={guardando} disabled={agregar.size + quitar.size === 0} />
          </div>
        </div>
      }
    >
      <div style={{ background: "#edf2ff", border: "1px solid #bac8ff", borderRadius: 8, padding: "10px 14px", marginBottom: 12, color: "#364fc7", fontSize: 13 }}>
        <strong>¿Cómo funciona?</strong> Use esta pantalla cuando el trabajador (por ejemplo un vigilante) cubra un <b>segundo turno el mismo día</b>. Toque los días en que lo hizo.
        <ul style={{ margin: "6px 0 0", paddingLeft: 18, lineHeight: 1.5 }}>
          <li>El día sigue contando <b>una sola vez</b> como laborado: la asistencia no cambia.</li>
          <li>El turno adicional se paga con <b>1 jornal</b> y, si el día es <b>feriado</b>, con <b>2 jornales</b>; la movilidad se paga igual.</li>
          <li>Solo se marcan <b>días con asistencia</b> (reloj o manual).</li>
          <li>No es remuneración computable: no afecta AFP/ONP, EsSalud, 5.ª categoría, gratificación, CTS ni vacaciones.</li>
          <li>Después de guardar, <b>regenere la planilla</b> si ya estaba generada para que el turno entre en la boleta.</li>
        </ul>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <Button
          label="Marcar feriados trabajados"
          icon="pi pi-star"
          size="small"
          type="button"
          outlined
          severity="danger"
          onClick={marcarFeriados}
          disabled={feriados.length === 0}
          tooltip={feriados.length === 0 ? "El periodo no tiene feriados en el calendario laboral" : "Agrega un turno adicional en cada feriado asistido"}
          tooltipOptions={{ position: "top", showOnDisabled: true }}
        />
        <Button label="Limpiar" icon="pi pi-eraser" size="small" type="button" severity="secondary" outlined onClick={() => { setAgregar(new Set()); setQuitar(new Set()); }} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
        {SEMANA.map((s, i) => (
          <div key={i} style={{ textAlign: "center", fontWeight: 700, color: "#868e96" }}>{s}</div>
        ))}
        {Array.from({ length: relleno }).map((_, i) => <div key={`r${i}`} />)}
        {diasPeriodo.map((dia) => {
          const numero = Number(dia.slice(8));
          const e = estadoDia(dia);
          const etiqueta = marca(dia);
          const feriado = feriadoPorDia.get(dia);
          return (
            <div key={dia} role="button" onClick={() => alternar(dia)} style={celdaEstilo(dia)} title={`${feriado ? `FERIADO: ${feriado}. ` : ""}${e.ayuda}`}>
              {numero}
              {(numero === 1 || dia === diasPeriodo[0]) && <small style={{ fontSize: "0.65rem", fontWeight: 600 }}>{MESES[Number(dia.slice(5, 7)) - 1]}</small>}
              {etiqueta && <small style={{ fontSize: "0.7rem", fontWeight: 800 }}>{etiqueta}</small>}
              {e.tipo === "BLOQUEADO" && <i className="pi pi-lock" style={{ fontSize: "0.7rem" }} />}
              {feriado && <span style={{ position: "absolute", top: 2, right: 4, fontSize: "0.6rem", color: "#e03131", fontWeight: 800 }}>FER</span>}
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
        <Tag value="Asistió (libre)" style={{ background: "#d0ebff", color: "#1864ab" }} />
        <Tag value="Turno registrado" style={{ background: "#e5dbff", color: "#5f3dc4" }} />
        <Tag value="Por agregar" style={{ background: "#7048e8" }} />
        <Tag value="Por quitar" style={{ background: "#ffe3e3", color: "#c92a2a" }} />
        <Tag value="FER = feriado (paga doble)" style={{ background: "#fff5f5", color: "#e03131", border: "1px solid #ff8787" }} />
        <Tag value="Planilla aprobada" icon="pi pi-lock" style={{ background: "#dee2e6", color: "#495057" }} />
        <Tag value="Sin asistencia" style={{ background: "#f1f3f5", color: "#adb5bd" }} />
      </div>

      <div style={{ background: "#f3f0ff", border: "1px solid #d0bfff", borderRadius: 8, padding: "10px 14px", marginTop: 12, color: "#5f3dc4" }}>
        <strong>Resumen del periodo:</strong> {comunes} turno(s) en día común + {enFeriado} en feriado ({enFeriado} x 2) = <b>{jornalesAdicionales} jornal(es) adicionales</b> a pagar, más su movilidad.
      </div>

      <div style={{ marginTop: 12 }}>
        <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Observaciones (opcional)</label>
        <InputText value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Ej: cubrió el turno noche de su compañero" maxLength={250} style={{ width: "100%" }} />
        <small style={{ color: "#666" }}>Se guarda en los días que agregue ahora. Si necesita corregir un día, quítelo y vuelva a agregarlo.</small>
      </div>
    </Dialog>
  );
}
