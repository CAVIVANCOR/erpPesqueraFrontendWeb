// src/components/planilla/DiasLaboradosDialog.jsx
// Días laborados por trabajador al armar una planilla: todos los trabajadores hábiles del periodo y sus jornadas (reloj + manuales),
// con acceso al registro táctil de días manuales.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import { Toast } from "primereact/toast";
import { getDiasLaborados } from "../../api/recursosHumanos/planilla";
import { mensajeDeError } from "../../utils/mensajeError";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import MarcacionManualDialog from "./MarcacionManualDialog";

export default function DiasLaboradosDialog({ visible, onHide, periodo }) {
  const toast = useRef(null);
  const usuario = useAuthStore((state) => state.usuario);
  const usuarioId = usuario?.personalId ? Number(usuario.personalId) : null;
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [filtro, setFiltro] = useState("");
  const [seleccionado, setSeleccionado] = useState(null);

  // El padre crea un objeto `periodo` nuevo en cada render: se recarga solo cuando cambian sus valores (clave), no por cada render
  const periodoRef = useRef(periodo);
  periodoRef.current = periodo;
  const clave = periodo ? `${periodo.empresaId}|${periodo.fechaInicio.getTime()}|${periodo.fechaFin.getTime()}|${periodo.periodicidadDias}` : "";

  const cargar = useCallback(async () => {
    const p = periodoRef.current;
    if (!p) return;
    setCargando(true);
    try {
      setDatos(
        await getDiasLaborados({
          empresaId: p.empresaId,
          fechaInicio: p.fechaInicio.toISOString(),
          fechaFin: p.fechaFin.toISOString(),
          ...(p.periodicidadDias ? { periodicidadDias: p.periodicidadDias } : {}),
        }),
      );
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron cargar los días laborados"), life: 8000 });
    } finally {
      setCargando(false);
    }
  }, [clave]);

  useEffect(() => {
    if (visible) cargar();
  }, [visible, cargar]);

  const trabajadores = (datos?.trabajadores || []).filter((t) => `${t.nombre} ${t.numeroDocumento}`.toLowerCase().includes(filtro.toLowerCase()));
  const refrescarTrabajador = datos && seleccionado ? datos.trabajadores.find((t) => t.personalId === seleccionado.personalId) : null;

  return (
    <Dialog header="Días laborados por trabajador" visible={visible} style={{ width: "min(1100px, 97vw)" }} modal onHide={onHide}>
      <Toast ref={toast} />
      <p style={{ marginTop: 0 }}>
        Trabajadores hábiles del periodo y los días que cuentan como laborados. Para quien <b>no marca en el reloj</b> (campo, horario flexible), agregue sus
        días con <b>Marcaciones manuales</b>. Solo se pueden registrar días de trabajadores con <b>"Marca asistencia"</b> activo; los demás se pagan por
        calendario menos las suspensiones.
      </p>
      <div style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
        <InputText value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar trabajador..." style={{ flex: 1 }} />
        <Button icon="pi pi-refresh" type="button" onClick={cargar} loading={cargando} tooltip="Actualizar" />
      </div>
      <DataTable value={trabajadores} size="small" showGridlines stripedRows loading={cargando} dataKey="personalId" paginator rows={15} emptyMessage="No hay trabajadores hábiles con contrato vigente en este periodo">
        <Column header="Trabajador" body={(t) => (<div><strong>{t.nombre}</strong><br /><small style={{ color: "#666" }}>{t.numeroDocumento}</small></div>)} />
        <Column field="cargo" header="Cargo" />
        <Column header="Control" body={(t) => <Tag value={t.marcaAsistencia ? "Marcaciones" : "Calendario"} severity={t.marcaAsistencia ? "success" : "secondary"} />} style={{ width: 120 }} />
        <Column header="Reloj" body={(t) => t.totales.reloj} style={{ width: 70, textAlign: "center" }} />
        <Column header="Manuales" body={(t) => t.totales.manuales} style={{ width: 90, textAlign: "center" }} />
        <Column header="Días laborados" body={(t) => <strong>{t.totales.reloj + t.totales.manuales}</strong>} style={{ width: 120, textAlign: "center" }} />
        <Column header="Abiertas" body={(t) => (t.totales.abiertas ? <Tag value={t.totales.abiertas} severity="warning" /> : "")} style={{ width: 90, textAlign: "center" }} />
        <Column
          header=""
          body={(t) => (
            <Button
              label="Marcaciones manuales"
              icon="pi pi-calendar-plus"
              size="small"
              type="button"
              outlined
              disabled={!t.marcaAsistencia || !t.tieneSede}
              tooltip={!t.marcaAsistencia ? 'Active "Marca asistencia" en su ficha de Personal' : !t.tieneSede ? "Asigne una sede en su ficha de Personal" : undefined}
              tooltipOptions={{ position: "left", showOnDisabled: true }}
              onClick={() => setSeleccionado(t)}
            />
          )}
          style={{ width: 200 }}
        />
      </DataTable>
      {datos && (
        <small style={{ color: "#666" }}>
          {datos.trabajadores.length} trabajador(es) hábiles · periodo {datos.desde.split("-").reverse().join("/")} al {datos.hasta.split("-").reverse().join("/")}. Las jornadas abiertas del
          reloj bloquean la planilla hasta completarlas en Accesos a Instalaciones.
        </small>
      )}
      <MarcacionManualDialog
        visible={!!seleccionado}
        trabajador={refrescarTrabajador || seleccionado}
        periodo={periodo}
        diasPeriodo={datos?.diasPeriodo || []}
        usuarioId={usuarioId}
        toast={toast}
        onHide={() => setSeleccionado(null)}
        onGuardado={async () => {
          await cargar();
          setSeleccionado(null);
        }}
      />
    </Dialog>
  );
}
