// src/components/planilla/CompensacionesDialog.jsx
/**
 * COMPENSACIÓN DE HORAS pendientes (jefa de personal).
 *
 * Un día o permiso compensado con horas se paga completo; el trabajador recupera las horas con horas extra después de la falta. El saldo
 * se arrastra de mes en mes hasta agotarse. Al cierre de cada mes la jefa decide, por trabajador, EXTENDER (sigue pendiente el mes
 * siguiente) o PERDONAR (se da por cumplido, con motivo). Nunca se descuenta nada. La planilla que cierra el mes no se genera mientras
 * haya horas vencidas sin decidir.
 */
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { Calendar } from "primereact/calendar";
import { Tag } from "primereact/tag";
import { getCompensacionesPendientes, decidirCompensacion } from "../../api/recursosHumanos/asistencia";
import { mensajeDeError } from "../../utils/mensajeError";

const corto = (dia) => dia.split("-").reverse().join("/");
const aDiaConsulta = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;

export default function CompensacionesDialog({ visible, onHide, empresaId, toast, permisos = {} }) {
  const [corte, setCorte] = useState(new Date());
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [decision, setDecision] = useState(null); // { trabajador, accion }
  const [motivo, setMotivo] = useState("");
  const [expandidos, setExpandidos] = useState(null);

  const mostrarError = (error, accion) => toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 10000 });

  const cargar = async () => {
    if (!empresaId) return;
    setCargando(true);
    try {
      setDatos(await getCompensacionesPendientes({ empresaId, hasta: aDiaConsulta(corte) }));
    } catch (error) {
      mostrarError(error, "No se pudieron cargar las compensaciones de horas");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (visible) cargar();
  }, [visible, empresaId, corte]);

  const confirmar = async () => {
    setCargando(true);
    try {
      await decidirCompensacion({ resolucionIds: decision.trabajador.items.map((i) => i.resolucionId), decision: decision.accion, observacion: motivo });
      toast.current?.show({ severity: "success", summary: decision.accion === "EXTENDER" ? "Plazo extendido" : "Horas perdonadas", detail: decision.trabajador.nombre, life: 5000 });
      setDecision(null);
      setMotivo("");
      await cargar();
    } catch (error) {
      mostrarError(error, "No se pudo registrar la decisión");
    } finally {
      setCargando(false);
    }
  };

  const detalle = (t) => (
    <DataTable value={t.items} size="small" showGridlines>
      <Column header="Falta o permiso" body={(i) => corto(i.fecha)} style={{ width: 130 }} />
      <Column field="horas" header="Horas por compensar" style={{ width: 150 }} />
      <Column field="compensadas" header="Recuperadas" style={{ width: 120 }} />
      <Column field="pendientes" header="Pendientes" style={{ width: 110 }} />
      <Column header="Plazo" body={(i) => <span>{i.fechaLimite ? corto(i.fechaLimite) : ""} {i.vencida && <Tag value="VENCIDO" severity="danger" />}</span>} />
      <Column field="observaciones" header="Observación" />
    </DataTable>
  );

  return (
    <Dialog header="Compensación de horas" visible={visible} style={{ width: "min(1000px, 97vw)" }} onHide={onHide} modal>
      <div style={{ display: "flex", gap: 12, alignItems: "end", marginBottom: 10 }}>
        <div>
          <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Al corte</label>
          <Calendar value={corte} onChange={(e) => e.value && setCorte(e.value)} dateFormat="dd/mm/yy" showIcon />
        </div>
        <Button icon="pi pi-refresh" outlined onClick={cargar} loading={cargando} />
      </div>
      <small style={{ color: "#666", display: "block", marginBottom: 8 }}>
        Las horas se recuperan con las horas extra del reloj posteriores a la falta, de la más antigua a la más reciente. Al cierre del mes, extienda el plazo (se arrastra hasta agotarse) o perdone las horas con su motivo. No se descuenta nada.
      </small>
      <DataTable value={datos?.trabajadores || []} size="small" stripedRows dataKey="personalId" loading={cargando} expandedRows={expandidos} onRowToggle={(e) => setExpandidos(e.data)} rowExpansionTemplate={detalle}
        emptyMessage="No hay horas por compensar pendientes.">
        <Column expander style={{ width: 50 }} />
        <Column field="nombre" header="Trabajador" />
        <Column field="numeroDocumento" header="Documento" style={{ width: 110 }} />
        <Column header="Horas pendientes" body={(t) => <strong>{t.pendientes}</strong>} style={{ width: 140 }} />
        <Column header="" style={{ width: 260 }} body={(t) => (
          <>
            <Button label="Extender" icon="pi pi-calendar-plus" size="small" outlined disabled={!permisos.puedeCrear} onClick={() => { setMotivo(""); setDecision({ trabajador: t, accion: "EXTENDER" }); }} />{" "}
            <Button label="Perdonar" icon="pi pi-check-circle" size="small" severity="success" outlined disabled={!permisos.puedeCrear} onClick={() => { setMotivo(""); setDecision({ trabajador: t, accion: "PERDONAR" }); }} />
          </>
        )} />
      </DataTable>

      <Dialog header={decision?.accion === "EXTENDER" ? "Extender el plazo" : "Perdonar las horas"} visible={!!decision} style={{ width: "min(520px, 97vw)" }} onHide={() => setDecision(null)} modal>
        {decision && (
          <>
            <p style={{ marginTop: 0 }}>
              {decision.accion === "EXTENDER"
                ? `Las ${decision.trabajador.pendientes} h pendientes de ${decision.trabajador.nombre} pasan al fin del mes siguiente y se siguen compensando hasta agotarse.`
                : `Se darán por cumplidas las ${decision.trabajador.pendientes} h pendientes de ${decision.trabajador.nombre}. Quedará anotado el motivo.`}
            </p>
            <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>{decision.accion === "PERDONAR" ? "Motivo (obligatorio)" : "Observación (opcional)"}</label>
            <InputText value={motivo} onChange={(e) => setMotivo(e.target.value.toUpperCase())} placeholder={decision.accion === "PERDONAR" ? "Ej. AUTORIZADO POR GERENCIA" : ""} style={{ width: "100%" }} />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <Button label="Cancelar" text onClick={() => setDecision(null)} />
              <Button label="Confirmar" icon="pi pi-check" severity="success" onClick={confirmar} loading={cargando} disabled={decision.accion === "PERDONAR" && !motivo.trim()} />
            </div>
          </>
        )}
      </Dialog>
    </Dialog>
  );
}
