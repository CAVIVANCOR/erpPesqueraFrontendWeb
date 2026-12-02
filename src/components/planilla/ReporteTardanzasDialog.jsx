// src/components/planilla/ReporteTardanzasDialog.jsx
/**
 * REPORTE DE TARDANZAS (historial de puntualidad).
 *
 * La tardanza solo se muestra, no se descuenta de la planilla. El historial son las marcaciones del reloj: este reporte las evalúa
 * para cualquier rango de fechas. Hora oficial de ingreso 08:30 con 10 minutos de tolerancia; pasada la tolerancia (08:40) se cuentan
 * los minutos desde las 08:30. Solo personal con horario rígido; las jornadas registradas a mano no cuentan.
 *
 * Las fechas "desde" y "hasta" son solo de CONSULTA (aaaa-mm-dd): no se guarda nada.
 */
import React, { useState } from "react";
import * as XLSX from "xlsx";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { TabView, TabPanel } from "primereact/tabview";
import { getReporteTardanzas } from "../../api/recursosHumanos/planilla";
import { mensajeDeError } from "../../utils/mensajeError";

const aDiaConsulta = (fecha) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
const aTextoFecha = (dia) => dia.split("-").reverse().join("/");

export default function ReporteTardanzasDialog({ visible, onHide, empresaId, toast }) {
  const hoy = new Date();
  const [rango, setRango] = useState([new Date(hoy.getFullYear(), hoy.getMonth(), 1), hoy]);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);

  const generar = async () => {
    if (!empresaId) return toast.current?.show({ severity: "warn", summary: "Empresa", detail: "Seleccione una empresa en la lista de planillas.", life: 5000 });
    if (!rango?.[0] || !rango?.[1]) return toast.current?.show({ severity: "warn", summary: "Fechas", detail: "Elija la fecha desde y la fecha hasta.", life: 5000 });
    setCargando(true);
    try {
      setDatos(await getReporteTardanzas({ empresaId, desde: aDiaConsulta(rango[0]), hasta: aDiaConsulta(rango[1]) }));
    } catch (error) {
      setDatos(null);
      toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo generar el reporte de tardanzas"), life: 10000 });
    } finally {
      setCargando(false);
    }
  };

  const exportarExcel = () => {
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      libro,
      XLSX.utils.json_to_sheet(datos.resumen.map((r) => ({ TRABAJADOR: r.trabajador, DOCUMENTO: r.documento, "DIAS CON MARCA": r.diasConMarca, "DIAS TARDE": r.diasTarde, "MINUTOS TARDANZA": r.minutosTardanza, "HORAS TARDANZA": r.horasTardanza }))),
      "Resumen",
    );
    XLSX.utils.book_append_sheet(
      libro,
      XLSX.utils.json_to_sheet(datos.detalle.map((d) => ({ TRABAJADOR: d.trabajador, DOCUMENTO: d.documento, FECHA: aTextoFecha(d.fecha), "HORA DE INGRESO": d.horaIngreso, "MINUTOS TARDANZA": d.minutosTardanza }))),
      "Detalle",
    );
    XLSX.writeFile(libro, `tardanzas_${datos.parametros.desde}_${datos.parametros.hasta}.xlsx`);
  };

  return (
    <Dialog header="Reporte de tardanzas" visible={visible} style={{ width: "950px" }} onHide={onHide} modal>
      <div style={{ display: "flex", gap: 12, alignItems: "end", marginBottom: 12, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 280 }}>
          <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Periodo (desde - hasta)</label>
          <Calendar value={rango} onChange={(e) => setRango(e.value)} selectionMode="range" readOnlyInput dateFormat="dd/mm/yy" showIcon style={{ width: "100%" }} />
        </div>
        <Button label="Generar" icon="pi pi-search" severity="info" onClick={generar} loading={cargando} />
        <Button label="Exportar Excel" icon="pi pi-file-excel" severity="success" outlined onClick={exportarExcel} disabled={!datos || datos.detalle.length === 0} />
      </div>
      <small style={{ color: "#666" }}>Hora oficial de ingreso 08:30, tolerancia de 10 minutos. La tardanza solo se muestra: no se descuenta de la planilla.</small>

      {datos && (
        <TabView style={{ marginTop: 12 }}>
          <TabPanel header={`Resumen por trabajador (${datos.resumen.length})`}>
            <DataTable value={datos.resumen} size="small" stripedRows paginator rows={10} emptyMessage="Nadie llegó tarde en el periodo.">
              <Column field="trabajador" header="Trabajador" sortable />
              <Column field="documento" header="Documento" style={{ width: 110 }} />
              <Column field="diasConMarca" header="Días con marca" sortable style={{ width: 130, textAlign: "right" }} />
              <Column field="diasTarde" header="Días tarde" sortable style={{ width: 110, textAlign: "right" }} />
              <Column field="minutosTardanza" header="Minutos" sortable style={{ width: 100, textAlign: "right" }} />
              <Column field="horasTardanza" header="Horas" sortable style={{ width: 90, textAlign: "right" }} />
            </DataTable>
          </TabPanel>
          <TabPanel header={`Detalle por día (${datos.detalle.length})`}>
            <DataTable value={datos.detalle} size="small" stripedRows paginator rows={12} emptyMessage="Sin tardanzas en el periodo.">
              <Column field="trabajador" header="Trabajador" sortable />
              <Column header="Fecha" body={(d) => aTextoFecha(d.fecha)} sortField="fecha" sortable style={{ width: 120 }} />
              <Column field="horaIngreso" header="Ingreso" style={{ width: 100 }} />
              <Column field="minutosTardanza" header="Minutos" sortable style={{ width: 100, textAlign: "right" }} />
            </DataTable>
          </TabPanel>
        </TabView>
      )}
    </Dialog>
  );
}
