// src/components/planilla/HorariosTrabajoDialog.jsx
/**
 * HORARIOS DE TRABAJO y su asignación a los trabajadores.
 *
 * Un horario define, para cada día de la semana, si se trabaja, la hora de ingreso, las horas de jornada y la tolerancia de tardanza,
 * y si el horario trabaja los feriados. Un día sin hora de ingreso (horario flexible) no genera tardanza. La asignación al trabajador
 * tiene vigencia: al asignar un horario nuevo se cierra el anterior el día previo (queda el historial).
 * Con el calendario laboral, el horario dice qué se esperaba de cada trabajador cada día.
 */
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { InputSwitch } from "primereact/inputswitch";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { TabView, TabPanel } from "primereact/tabview";
import { Tag } from "primereact/tag";
import { confirmDialog } from "primereact/confirmdialog";
import { getHorarios, guardarHorario, eliminarHorario, getAsignacionesHorario, asignarHorario } from "../../api/recursosHumanos/asistencia";
import { mensajeDeError } from "../../utils/mensajeError";

// Lunes a sábado y domingo al final; el número es el día de la semana del servidor (0 = domingo)
const DIAS = [[1, "Lunes"], [2, "Martes"], [3, "Miércoles"], [4, "Jueves"], [5, "Viernes"], [6, "Sábado"], [0, "Domingo"]];
/** Horas de ingreso elegibles: de 05:00 a 22:00 cada 15 minutos, más "Flexible" (sin hora, valor vacío) */
const HORAS_INGRESO = [
  { label: "Flexible (sin hora)", value: "" },
  ...Array.from({ length: 69 }, (_, i) => {
    const minutos = 5 * 60 + i * 15;
    const hora = `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
    return { label: hora, value: hora };
  }),
];
const horarioNuevo = (empresaId) => ({
  empresaId, nombre: "", descripcion: "", laboraEnFeriados: false, activo: true,
  dias: DIAS.map(([diaSemana]) => ({ diaSemana, laborable: diaSemana !== 0, horaEntrada: diaSemana !== 0 ? "08:30" : "", horasJornada: diaSemana === 0 ? 0 : diaSemana === 6 ? 4 : 8, toleranciaMinutos: 10 })),
});

export default function HorariosTrabajoDialog({ visible, onHide, empresaId, toast, permisos = {} }) {
  const [horarios, setHorarios] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [editando, setEditando] = useState(null);
  const [seleccion, setSeleccion] = useState([]);
  const [horarioElegido, setHorarioElegido] = useState(null);
  const [vigenteDesde, setVigenteDesde] = useState(new Date());
  const editable = permisos.puedeCrear;

  const mostrarError = (error, accion) => toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 10000 });

  const cargar = async () => {
    if (!empresaId) return;
    setCargando(true);
    try {
      const [h, a] = await Promise.all([getHorarios({ empresaId }), getAsignacionesHorario({ empresaId })]);
      setHorarios(h);
      setAsignaciones(a);
    } catch (error) {
      mostrarError(error, "No se pudieron cargar los horarios");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (visible) cargar();
  }, [visible, empresaId]);

  const editar = (h) =>
    setEditando({
      id: Number(h.id), empresaId, nombre: h.nombre, descripcion: h.descripcion || "", laboraEnFeriados: h.laboraEnFeriados, activo: h.activo,
      dias: DIAS.map(([diaSemana]) => {
        const d = h.dias.find((x) => x.diaSemana === diaSemana);
        return { diaSemana, laborable: d.laborable, horaEntrada: d.horaEntrada || "", horasJornada: Number(d.horasJornada), toleranciaMinutos: d.toleranciaMinutos };
      }),
    });

  const cambiarDia = (diaSemana, campos) => setEditando((e) => ({ ...e, dias: e.dias.map((d) => (d.diaSemana === diaSemana ? { ...d, ...campos } : d)) }));

  const guardar = async () => {
    setCargando(true);
    try {
      await guardarHorario({ ...editando, dias: editando.dias.map((d) => ({ ...d, horaEntrada: d.horaEntrada || null })) });
      toast.current?.show({ severity: "success", summary: "Horario guardado", detail: editando.nombre, life: 4000 });
      setEditando(null);
      await cargar();
    } catch (error) {
      mostrarError(error, "No se pudo guardar el horario");
    } finally {
      setCargando(false);
    }
  };

  const eliminar = (h) =>
    confirmDialog({
      header: "Eliminar horario", icon: "pi pi-exclamation-triangle", message: `¿Eliminar el horario "${h.nombre}"?`, acceptLabel: "Eliminar", acceptClassName: "p-button-danger", rejectLabel: "Cancelar",
      accept: async () => {
        try {
          await eliminarHorario(h.id);
          await cargar();
        } catch (error) {
          mostrarError(error, "No se pudo eliminar el horario");
        }
      },
    });

  const asignar = async () => {
    setCargando(true);
    try {
      // La vigencia se envía como instante (medianoche local, toISOString) y el servidor toma su día calendario
      const { asignados } = await asignarHorario({ horarioId: horarioElegido, personalIds: seleccion.map((s) => s.personalId), vigenteDesde: vigenteDesde.toISOString() });
      toast.current?.show({ severity: "success", summary: "Horario asignado", detail: `${asignados} trabajador(es).`, life: 5000 });
      setSeleccion([]);
      await cargar();
    } catch (error) {
      mostrarError(error, "No se pudo asignar el horario");
    } finally {
      setCargando(false);
    }
  };

  return (
    <Dialog header="Horarios de trabajo" visible={visible} style={{ width: "min(1000px, 97vw)" }} onHide={onHide} modal>
      <TabView>
        <TabPanel header="Horarios">
          <div style={{ marginBottom: 8 }}>
            <Button label="Nuevo horario" icon="pi pi-plus" size="small" disabled={!editable} onClick={() => setEditando(horarioNuevo(empresaId))} />
          </div>
          <DataTable value={horarios} size="small" stripedRows loading={cargando} emptyMessage="No hay horarios. Cree uno o ejecute el script de horarios iniciales.">
            <Column field="nombre" header="Horario" />
            <Column field="descripcion" header="Descripción" />
            <Column header="Feriados" body={(h) => (h.laboraEnFeriados ? <Tag value="Los trabaja" severity="warning" /> : <Tag value="Descansa" severity="info" />)} style={{ width: 110 }} />
            <Column header="Asignado a" body={(h) => `${h._count.asignaciones} registro(s)`} style={{ width: 130 }} />
            <Column header="" style={{ width: 110 }} body={(h) => (
              <>
                <Button icon="pi pi-pencil" rounded text onClick={() => editar(h)} tooltip="Editar" disabled={!editable} />
                <Button icon="pi pi-trash" rounded text severity="danger" onClick={() => eliminar(h)} tooltip="Eliminar" disabled={!editable} />
              </>
            )} />
          </DataTable>
        </TabPanel>
        <TabPanel header="Asignación a trabajadores">
          <div style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap", marginBottom: 10 }}>
            <div style={{ minWidth: 240 }}>
              <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Horario</label>
              <Dropdown value={horarioElegido} options={horarios.filter((h) => h.activo)} optionLabel="nombre" optionValue="id" onChange={(e) => setHorarioElegido(e.value)} placeholder="Elija el horario" style={{ width: "100%" }} />
            </div>
            <div>
              <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Rige desde</label>
              <Calendar value={vigenteDesde} onChange={(e) => e.value && setVigenteDesde(e.value)} dateFormat="dd/mm/yy" showIcon />
            </div>
            <Button label={`Asignar a ${seleccion.length} trabajador(es)`} icon="pi pi-check" severity="success" onClick={asignar} loading={cargando} disabled={!editable || !horarioElegido || seleccion.length === 0} />
          </div>
          <DataTable value={asignaciones} size="small" stripedRows loading={cargando} dataKey="personalId" selection={seleccion} onSelectionChange={(e) => setSeleccion(e.value)} paginator rows={12}
            emptyMessage="No hay trabajadores con Marca asistencia activo.">
            <Column selectionMode="multiple" style={{ width: 50 }} />
            <Column field="nombre" header="Trabajador" />
            <Column field="numeroDocumento" header="Documento" style={{ width: 110 }} />
            <Column header="Horario vigente" body={(a) => (a.horario ? <Tag value={a.horario} severity="success" /> : <Tag value="SIN HORARIO" severity="danger" />)} style={{ width: 170 }} />
            <Column header="Desde" body={(a) => (a.vigenteDesde ? new Date(a.vigenteDesde).toISOString().slice(0, 10).split("-").reverse().join("/") : "")} style={{ width: 110 }} />
          </DataTable>
        </TabPanel>
      </TabView>

      <Dialog header={editando?.id ? "Editar horario" : "Nuevo horario"} visible={!!editando} style={{ width: "min(820px, 97vw)" }} onHide={() => setEditando(null)} modal>
        {editando && (
          <>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Nombre</label>
                <InputText value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value.toUpperCase() })} style={{ width: "100%" }} />
              </div>
              <div style={{ flex: 2, minWidth: 260 }}>
                <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Descripción</label>
                <InputText value={editando.descripcion} onChange={(e) => setEditando({ ...editando, descripcion: e.target.value.toUpperCase() })} style={{ width: "100%" }} />
              </div>
              <div>
                <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Trabaja los feriados</label>
                <InputSwitch checked={editando.laboraEnFeriados} onChange={(e) => setEditando({ ...editando, laboraEnFeriados: e.value })} />
              </div>
              <div>
                <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Activo</label>
                <InputSwitch checked={editando.activo} onChange={(e) => setEditando({ ...editando, activo: e.value })} />
              </div>
            </div>
            {/* Las filas llevan los valores actuales de cada día: la tabla solo vuelve a pintar una fila cuando sus datos cambian, así que sin esto un cambio no se reflejaba */}
            <DataTable value={DIAS.map(([n, nombre]) => ({ n, nombre, ...editando.dias.find((d) => d.diaSemana === n) }))} size="small" showGridlines>
              <Column field="nombre" header="Día" style={{ width: 110 }} />
              <Column header="Laborable" style={{ width: 90 }} body={({ n }) => <InputSwitch checked={editando.dias.find((d) => d.diaSemana === n).laborable} onChange={(e) => cambiarDia(n, { laborable: e.value })} />} />
              <Column header="Hora de ingreso (vacío = flexible)" body={({ n }) => {
                const d = editando.dias.find((x) => x.diaSemana === n);
                // Lista de horas cada 15 minutos: se elige con un clic. "Flexible" = sin hora de ingreso (no hay tardanza).
                return (
                  <Dropdown
                    value={d.horaEntrada} options={HORAS_INGRESO} onChange={(e) => cambiarDia(n, { horaEntrada: e.value })}
                    disabled={!d.laborable} appendTo={document.body} style={{ width: 150 }}
                  />
                );
              }} />
              <Column header="Horas de jornada" body={({ n }) => {
                const d = editando.dias.find((x) => x.diaSemana === n);
                return <InputNumber value={d.horasJornada} disabled={!d.laborable} min={0} max={24} minFractionDigits={0} maxFractionDigits={2} onValueChange={(e) => cambiarDia(n, { horasJornada: e.value ?? 0 })} inputStyle={{ width: 80 }} />;
              }} />
              <Column header="Tolerancia (min)" body={({ n }) => {
                const d = editando.dias.find((x) => x.diaSemana === n);
                return <InputNumber value={d.toleranciaMinutos} disabled={!d.laborable} min={0} max={120} onValueChange={(e) => cambiarDia(n, { toleranciaMinutos: e.value ?? 0 })} inputStyle={{ width: 80 }} />;
              }} />
            </DataTable>
            <small style={{ color: "#666", display: "block", marginTop: 6 }}>
              La tardanza se cuenta pasada la tolerancia, desde la hora de ingreso; solo se muestra (no se descuenta). Las horas extra se compensan y hoy no se pagan.
            </small>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <Button label="Cancelar" icon="pi pi-times" text onClick={() => setEditando(null)} />
              <Button label="Guardar horario" icon="pi pi-save" severity="success" onClick={guardar} loading={cargando} />
            </div>
          </>
        )}
      </Dialog>
    </Dialog>
  );
}
