import React, { useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import { importarMarcacionesRelojcontrol } from "../../api/accesoInstalacion";
import { mensajeDeError } from "../../utils/mensajeError";

// El día en curso no se importa (aún no tiene todas sus marcas): el rango llega hasta ayer.
const ayer = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  d.setHours(0, 0, 0, 0);
  return d;
};
const rangoInicial = () => {
  const fin = ayer();
  return [new Date(fin.getFullYear(), fin.getMonth(), 1), fin];
};

/**
 * Importa las marcaciones de Relojcontrol del rango elegido como accesos del personal.
 * Flujo: primero SIMULAR (no guarda nada y muestra el resumen) y recién después IMPORTAR.
 * Relojcontrol permite hasta 31 días por consulta y una consulta cada 30 segundos.
 */
export default function ImportarMarcacionesRelojcontrolDialog({ visible, onHide, toast, onImportado }) {
  const [rango, setRango] = useState(rangoInicial);
  const [resultado, setResultado] = useState(null);
  const [cargando, setCargando] = useState(false);

  const rangoCompleto = Array.isArray(rango) && rango[0] && rango[1];

  const ejecutar = async (simular) => {
    if (!rangoCompleto) {
      toast?.current?.show({ severity: "warn", summary: "Rango incompleto", detail: "Elija la fecha desde y la fecha hasta.", life: 5000 });
      return;
    }
    setCargando(true);
    try {
      // Las fechas se envían con toISOString (medianoche local) según la regla del proyecto.
      const r = await importarMarcacionesRelojcontrol({ desde: rango[0].toISOString(), hasta: rango[1].toISOString(), simular });
      setResultado(r);
      if (!simular) {
        toast?.current?.show({
          severity: r.abiertos ? "warn" : "success",
          summary: "Marcaciones importadas",
          detail: `${r.accesosCreados} jornada(s) importadas (${r.completos} completas, ${r.abiertos} abiertas para revisión).`,
          life: 10000,
        });
        onImportado?.();
      }
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron importar las marcaciones"), life: 12000 });
    } finally {
      setCargando(false);
    }
  };

  const cerrar = () => {
    setResultado(null);
    onHide();
  };

  const tabla = (titulo, filas, columnas, severidad = "warning") =>
    filas?.length ? (
      <div style={{ marginTop: "1rem" }}>
        <Tag value={`${titulo}: ${filas.length}`} severity={severidad} style={{ marginBottom: "0.5rem" }} />
        <DataTable value={filas} size="small" scrollable scrollHeight="14rem" stripedRows>
          {columnas.map((c) => (
            <Column key={c.field} field={c.field} header={c.header} body={c.body} />
          ))}
        </DataTable>
      </div>
    ) : null;

  const fechaCorta = (iso) => new Date(iso).toLocaleDateString("es-PE");

  return (
    <Dialog header="Importar marcaciones de Relojcontrol" visible={visible} style={{ width: "min(900px, 95vw)" }} modal onHide={cerrar}>
      <p style={{ marginTop: 0 }}>
        Trae las marcas del reloj y las guarda como accesos del personal (ingreso inicial, salidas y reingresos temporales, salida definitiva). Cada marca
        se interpreta por su orden en el día. Las jornadas con número impar de marcas quedan <b>abiertas y marcadas para revisión</b>: no se inventa la hora de
        salida. Puede leer las marcaciones las veces que quiera: lo ya importado <b>no se vuelve a traer ni se modifica</b> (tampoco lo que corrija en
        Accesos a Instalaciones). Solo se importan días ya terminados; hoy no. Solo entran los trabajadores con "Marca asistencia" activo.
      </p>
      <div className="flex align-items-center gap-3" style={{ flexWrap: "wrap" }}>
        <label className="font-bold">Rango (máx. 31 días)</label>
        <Calendar
          value={rango}
          onChange={(e) => {
            setRango(e.value);
            setResultado(null);
          }}
          selectionMode="range"
          readOnlyInput
          dateFormat="dd/mm/yy"
          maxDate={ayer()}
          showIcon
        />
        <Button label="Simular" icon="pi pi-search" className="p-button-outlined" loading={cargando} onClick={() => ejecutar(true)} disabled={!rangoCompleto} />
        <Button
          label={resultado?.simulacion ? `Importar ${resultado.accesosCreados} jornada(s)` : "Importar"}
          icon="pi pi-download"
          className="p-button-success"
          loading={cargando}
          onClick={() => ejecutar(false)}
          disabled={!resultado?.simulacion || resultado.accesosCreados === 0}
          tooltip={resultado?.simulacion ? undefined : "Primero simule para ver el resumen"}
          tooltipOptions={{ position: "top" }}
        />
      </div>

      {resultado && (
        <div style={{ marginTop: "1rem" }}>
          <div className="flex gap-2" style={{ flexWrap: "wrap" }}>
            <Tag value={resultado.simulacion ? "SIMULACIÓN (no se guardó nada)" : "IMPORTADO"} severity={resultado.simulacion ? "info" : "success"} />
            <Tag value={`Marcas recibidas: ${resultado.marcasRecibidas}`} severity="secondary" />
            <Tag value={`Trabajadores: ${resultado.trabajadoresReloj}`} severity="secondary" />
            <Tag value={`Jornadas: ${resultado.accesosCreados}`} severity="success" />
            <Tag value={`Completas: ${resultado.completos}`} severity="success" />
            <Tag value={`Abiertas: ${resultado.abiertos}`} severity={resultado.abiertos ? "warning" : "success"} />
            <Tag value={`Ya importadas antes: ${resultado.yaImportadas}`} severity="secondary" />
            <Tag value={`Hoy (en curso, no se importa): ${resultado.jornadasEnCurso}`} severity="secondary" />
          </div>
          {tabla("Marcas que no se importan (sin ficha que marque asistencia)", resultado.sinFicha, [
            { field: "dni", header: "DNI" },
            { field: "nombre", header: "Nombre en el reloj" },
            { field: "marcas", header: "Marcas" },
            { field: "motivo", header: "Motivo" },
          ], "danger")}
          {tabla("Trabajadores con DNI repetido en Personal", resultado.dniRepetidos, [
            { field: "dni", header: "DNI" },
            { field: "nombre", header: "Nombre" },
            { field: "fichas", header: "Fichas" },
          ])}
          {tabla("Trabajadores sin sede asignada (no se importan)", resultado.sinSede, [
            { field: "dni", header: "DNI" },
            { field: "nombre", header: "Nombre" },
          ], "danger")}
          {tabla("Jornadas con registro manual de portería (no se importan)", resultado.conRegistroManual, [
            { field: "dni", header: "DNI" },
            { field: "nombre", header: "Nombre" },
            { field: "dia", header: "Día" },
          ])}
          {tabla("Jornadas ya importadas con marcas nuevas en el reloj (no se modifican: revíselas en Accesos a Instalaciones)", resultado.conMarcasNuevas, [
            { field: "dni", header: "DNI" },
            { field: "nombre", header: "Nombre" },
            { field: "dia", header: "Día" },
            { field: "nuevas", header: "Marcas nuevas" },
          ])}
          {tabla("Jornadas abiertas para revisión de RRHH (corríjalas en Accesos a Instalaciones)", resultado.detalleAbiertos, [
            { field: "dni", header: "DNI" },
            { field: "nombre", header: "Nombre" },
            { field: "dia", header: "Día" },
            { field: "marcas", header: "Marcas" },
            { field: "ultimaMarca", header: "Última marca", body: (f) => new Date(f.ultimaMarca).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }) },
          ])}
        </div>
      )}
    </Dialog>
  );
}
