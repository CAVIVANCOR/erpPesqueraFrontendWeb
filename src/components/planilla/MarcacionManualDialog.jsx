// src/components/planilla/MarcacionManualDialog.jsx
// Registro táctil de los días laborados de un trabajador: se tocan los días del periodo para agregarlos o quitarlos.
// Los días con marcas del reloj no se pueden tocar; solo se quitan los registrados a mano.
import React, { useEffect, useMemo, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Tag } from "primereact/tag";
import { guardarDiasLaborados } from "../../api/recursosHumanos/planilla";
import { mensajeDeError } from "../../utils/mensajeError";

const SEMANA = ["L", "M", "M", "J", "V", "S", "D"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const horaPorDefecto = (h, m) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};
const aHHmm = (fecha) => `${String(fecha.getHours()).padStart(2, "0")}:${String(fecha.getMinutes()).padStart(2, "0")}`;
// Día (yyyy-MM-dd) -> medianoche local, que es lo que se envía al servidor (regla de fechas del proyecto)
const medianocheLocal = (dia) => {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(a, m - 1, d);
};
// Lunes = 0 ... domingo = 6, sin depender de la zona horaria del navegador
const indiceSemana = (dia) => (new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7;
const hoyPeru = () => new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);

export default function MarcacionManualDialog({ visible, trabajador, periodo, diasPeriodo, usuarioId, onGuardado, onHide, toast }) {
  const [agregar, setAgregar] = useState(new Set());
  const [quitar, setQuitar] = useState(new Set());
  const [horaEntrada, setHoraEntrada] = useState(horaPorDefecto(8, 0));
  const [horaSalida, setHoraSalida] = useState(horaPorDefecto(17, 0));
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (visible) {
      setAgregar(new Set());
      setQuitar(new Set());
    }
  }, [visible, trabajador?.personalId]);

  const porDia = useMemo(() => new Map((trabajador?.dias || []).map((d) => [d.dia, d])), [trabajador]);
  const hoy = hoyPeru();

  // Estado de cada día: habilitado o no, y si ya tiene jornada del reloj o manual
  const estadoDia = (dia) => {
    const existente = porDia.get(dia);
    const fueraDeContrato = dia < trabajador.habilDesde || dia > trabajador.habilHasta;
    if (existente) return { tipo: existente.origen, abierta: existente.estado === "ABIERTA", tocable: existente.origen === "MANUAL" };
    return { tipo: "VACIO", tocable: !fueraDeContrato && dia <= hoy };
  };

  const alternar = (dia) => {
    const e = estadoDia(dia);
    if (!e.tocable) return;
    const copiar = (set) => new Set(set);
    if (e.tipo === "MANUAL") {
      const q = copiar(quitar);
      q.has(dia) ? q.delete(dia) : q.add(dia);
      setQuitar(q);
    } else {
      const a = copiar(agregar);
      a.has(dia) ? a.delete(dia) : a.add(dia);
      setAgregar(a);
    }
  };

  // Atajos: agregan todos los días libres y habilitados que cumplan el criterio
  const marcarDias = (criterio) => {
    const nuevo = new Set(agregar);
    diasPeriodo.forEach((dia) => {
      if (estadoDia(dia).tipo === "VACIO" && estadoDia(dia).tocable && criterio(indiceSemana(dia))) nuevo.add(dia);
    });
    setAgregar(nuevo);
  };

  const guardar = async () => {
    setGuardando(true);
    try {
      const r = await guardarDiasLaborados({
        personalId: trabajador.personalId,
        fechaInicio: periodo.fechaInicio.toISOString(),
        fechaFin: periodo.fechaFin.toISOString(),
        agregar: [...agregar].map((d) => medianocheLocal(d).toISOString()),
        quitar: [...quitar].map((d) => medianocheLocal(d).toISOString()),
        horaEntrada: aHHmm(horaEntrada),
        horaSalida: aHHmm(horaSalida),
        usuarioId,
      });
      const omitidos = r.omitidos?.length ? ` Omitidos: ${r.omitidos.map((o) => `${o.dia.split("-").reverse().slice(0, 2).join("/")} (${o.motivo})`).join("; ")}` : "";
      toast?.current?.show({
        severity: r.omitidos?.length ? "warn" : "success",
        summary: "Días laborados",
        detail: `${r.agregados} día(s) agregados, ${r.quitados} quitados.${omitidos}`,
        life: r.omitidos?.length ? 12000 : 5000,
      });
      onGuardado();
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron guardar los días laborados"), life: 10000 });
    } finally {
      setGuardando(false);
    }
  };

  if (!trabajador) return null;

  // Cuadrícula semanal que empieza en lunes; los días de relleno antes del primero quedan en blanco
  const relleno = diasPeriodo.length ? indiceSemana(diasPeriodo[0]) : 0;
  const celdaEstilo = (dia) => {
    const e = estadoDia(dia);
    const agregado = agregar.has(dia);
    const aQuitar = quitar.has(dia);
    let fondo = "#f1f3f5";
    let color = "#495057";
    let borde = "2px solid transparent";
    if (e.tipo === "RELOJ") { fondo = e.abierta ? "#ffe8cc" : "#d0ebff"; color = e.abierta ? "#d9480f" : "#1864ab"; }
    if (e.tipo === "MANUAL") { fondo = "#d3f9d8"; color = "#2b8a3e"; }
    if (agregado) { fondo = "#2f9e44"; color = "#fff"; }
    if (aQuitar) { fondo = "#ffe3e3"; color = "#c92a2a"; borde = "2px dashed #c92a2a"; }
    return {
      minHeight: "3.6rem", borderRadius: 10, border: borde, background: fondo, color, fontWeight: 700, fontSize: "1.05rem",
      opacity: e.tocable || e.tipo === "RELOJ" ? 1 : 0.35, cursor: e.tocable ? "pointer" : "not-allowed",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", userSelect: "none", touchAction: "manipulation",
    };
  };

  return (
    <Dialog
      header={`Días laborados - ${trabajador.nombre}`}
      visible={visible}
      style={{ width: "min(640px, 96vw)" }}
      modal
      onHide={onHide}
      footer={
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <small>
            Agregar <b>{agregar.size}</b> · Quitar <b>{quitar.size}</b>
          </small>
          <div>
            <Button label="Cancelar" icon="pi pi-times" className="p-button-text" type="button" onClick={onHide} disabled={guardando} />
            <Button label="Guardar días" icon="pi pi-check" className="p-button-success" type="button" onClick={guardar} loading={guardando} disabled={agregar.size + quitar.size === 0} />
          </div>
        </div>
      }
    >
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <Button label="Lun - Sáb" icon="pi pi-calendar-plus" size="small" type="button" outlined onClick={() => marcarDias((i) => i <= 5)} />
        <Button label="Lun - Vie" icon="pi pi-calendar-plus" size="small" type="button" outlined onClick={() => marcarDias((i) => i <= 4)} />
        <Button label="Todos" icon="pi pi-calendar" size="small" type="button" outlined onClick={() => marcarDias(() => true)} />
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
          return (
            <div key={dia} role="button" onClick={() => alternar(dia)} style={celdaEstilo(dia)} title={e.tipo === "RELOJ" ? "Jornada del reloj (se corrige en Accesos a Instalaciones)" : undefined}>
              {numero}
              {(numero === 1 || dia === diasPeriodo[0]) && <small style={{ fontSize: "0.65rem", fontWeight: 600 }}>{MESES[Number(dia.slice(5, 7)) - 1]}</small>}
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
        <Tag value="Reloj" style={{ background: "#d0ebff", color: "#1864ab" }} />
        <Tag value="Reloj abierta" style={{ background: "#ffe8cc", color: "#d9480f" }} />
        <Tag value="Manual" style={{ background: "#d3f9d8", color: "#2b8a3e" }} />
        <Tag value="Por agregar" style={{ background: "#2f9e44" }} />
        <Tag value="Por quitar" style={{ background: "#ffe3e3", color: "#c92a2a" }} />
      </div>

      <div style={{ display: "flex", gap: 16, marginTop: 14, flexWrap: "wrap", alignItems: "end" }}>
        <div>
          <label className="font-semibold">Hora de ingreso</label>
          <Calendar value={horaEntrada} onChange={(e) => e.value && setHoraEntrada(e.value)} timeOnly hourFormat="24" style={{ width: "9rem" }} />
        </div>
        <div>
          <label className="font-semibold">Hora de salida</label>
          <Calendar value={horaSalida} onChange={(e) => e.value && setHoraSalida(e.value)} timeOnly hourFormat="24" style={{ width: "9rem" }} />
        </div>
        <small style={{ color: "#666", flex: 1, minWidth: 200 }}>
          Las horas solo se muestran en la jornada registrada: la planilla cuenta días. Toque un día verde para quitarlo; los días del reloj se corrigen en Accesos a Instalaciones.
        </small>
      </div>
    </Dialog>
  );
}
