// src/components/planilla/CronogramaVencimientoDialog.jsx
/**
 * CRONOGRAMA DE VENCIMIENTOS TRIBUTARIOS.
 *
 * Al inicio de cada año se carga el cronograma publicado (SUNAT por último dígito del RUC; AFP, EsSalud, ONP...) desde un Excel.
 * El cierre mensual de planillas usa estas fechas como vencimiento de las deudas tributarias de AFP, ONP, EsSalud y renta de 5ta.
 *
 * Formato del Excel (primera fila = encabezados):
 *   ENTIDAD      RUC o razón social de la entidad recaudadora (debe existir en Entidades Comerciales)
 *   MES          período tributario (mes que se declara), 1 a 12
 *   DIGITO       último dígito del RUC de la empresa (0 a 9); vacío = aplica a cualquier RUC (p. ej. las AFP)
 *   VENCIMIENTO  fecha de vencimiento (dd/mm/aaaa)
 * La carga es de todo o nada: si una fila es inválida no se guarda ninguna y se indica cuál es. Las filas existentes se actualizan.
 */
import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { confirmDialog } from "primereact/confirmdialog";
import { getCronogramaVencimientos, importarCronogramaVencimientos, eliminarVencimiento } from "../../api/recursosHumanos/cierrePlanilla";
import { getEntidadesComerciales } from "../../api/entidadComercial";
import { formatearFecha } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

const normalizar = (texto) => String(texto ?? "").trim().toUpperCase();

/** Convierte "dd/mm/aaaa" o "aaaa-mm-dd" en una fecha local a medianoche (se envía con toISOString(), nunca como texto) */
const aFechaLocal = (texto) => {
  const t = String(texto ?? "").trim();
  let m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

export default function CronogramaVencimientoDialog({ visible, onHide, toast, permisos = {} }) {
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(false);

  const mostrarError = (error, accion) =>
    toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 12000 });

  const cargar = async () => {
    setCargando(true);
    try {
      setFilas(await getCronogramaVencimientos({ anio }));
    } catch (error) {
      mostrarError(error, "No se pudo cargar el cronograma de vencimientos");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (visible) cargar();
  }, [visible, anio]);

  /** Lee el Excel, resuelve cada entidad (RUC o razón social) y envía las filas al servidor */
  const importarExcel = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    setCargando(true);
    try {
      const libro = XLSX.read(await archivo.arrayBuffer(), { type: "array" });
      const hoja = libro.Sheets[libro.SheetNames[0]];
      const datos = XLSX.utils.sheet_to_json(hoja, { raw: false, dateNF: "dd/mm/yyyy", defval: "" });
      if (datos.length === 0) throw new Error("El archivo no tiene filas.");

      const entidades = await getEntidadesComerciales();
      const porDocumento = new Map(entidades.filter((e) => e.numeroDocumento).map((e) => [normalizar(e.numeroDocumento), e]));
      const porNombre = new Map(entidades.map((e) => [normalizar(e.razonSocial), e]));

      const errores = [];
      const filasEnvio = datos.map((fila, i) => {
        // Los encabezados se leen sin distinguir mayúsculas
        const celda = (nombre) => fila[Object.keys(fila).find((k) => normalizar(k) === nombre)] ?? "";
        const entidad = porDocumento.get(normalizar(celda("ENTIDAD"))) || porNombre.get(normalizar(celda("ENTIDAD")));
        const fecha = aFechaLocal(celda("VENCIMIENTO"));
        if (!entidad) errores.push(`Fila ${i + 2}: no existe la entidad "${celda("ENTIDAD")}" (use el RUC o la razón social exacta).`);
        if (!fecha) errores.push(`Fila ${i + 2}: la fecha de vencimiento "${celda("VENCIMIENTO")}" no es válida (use dd/mm/aaaa).`);
        return { entidadRecaudadoraId: entidad ? Number(entidad.id) : null, mes: celda("MES"), ultimoDigitoRuc: celda("DIGITO"), fechaVencimiento: fecha ? fecha.toISOString() : null };
      });
      if (errores.length > 0) throw new Error(`No se importó nada. ${errores.slice(0, 6).join(" ")}${errores.length > 6 ? ` (y ${errores.length - 6} más)` : ""}`);

      const { creadas, actualizadas } = await importarCronogramaVencimientos({ anio, filas: filasEnvio });
      toast.current?.show({ severity: "success", summary: "Cronograma importado", detail: `${creadas} fila(s) creada(s) y ${actualizadas} actualizada(s).`, life: 6000 });
      await cargar();
    } catch (error) {
      mostrarError(error, "No se pudo importar el cronograma");
    } finally {
      setCargando(false);
    }
  };

  const descargarPlantilla = () => {
    const hoja = XLSX.utils.aoa_to_sheet([
      ["ENTIDAD", "MES", "DIGITO", "VENCIMIENTO"],
      ["20131312955", 1, 0, "17/02/2026"],
      ["20131312955", 1, 1, "18/02/2026"],
      ["AFP INTEGRA S A", 1, "", "05/02/2026"],
    ]);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Cronograma");
    XLSX.writeFile(libro, `plantilla_cronograma_vencimientos_${anio}.xlsx`);
  };

  const eliminar = (fila) =>
    confirmDialog({
      header: "Eliminar vencimiento",
      icon: "pi pi-exclamation-triangle",
      message: `¿Eliminar el vencimiento de ${fila.entidadRecaudadora?.razonSocial} del mes ${fila.mes}?`,
      acceptLabel: "Eliminar",
      acceptClassName: "p-button-danger",
      rejectLabel: "Cancelar",
      accept: async () => {
        try {
          await eliminarVencimiento(fila.id);
          await cargar();
        } catch (error) {
          mostrarError(error, "No se pudo eliminar el vencimiento");
        }
      },
    });

  return (
    <Dialog header="Cronograma de vencimientos tributarios" visible={visible} style={{ width: "900px" }} onHide={onHide} modal>
      <div style={{ display: "flex", gap: 12, alignItems: "end", marginBottom: 12, flexWrap: "wrap" }}>
        <div>
          <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Año</label>
          <InputNumber value={anio} onValueChange={(e) => e.value && setAnio(e.value)} useGrouping={false} min={2000} max={2100} />
        </div>
        <Button label="Importar Excel" icon="pi pi-upload" severity="success" onClick={() => document.getElementById("archivo-cronograma").click()} loading={cargando} disabled={!permisos.puedeCrear} tooltip={!permisos.puedeCrear ? "No tiene permiso para cargar el cronograma" : undefined} />
        <input id="archivo-cronograma" type="file" accept=".xlsx,.xls" style={{ display: "none" }} onChange={importarExcel} />
        <Button label="Descargar plantilla" icon="pi pi-download" outlined onClick={descargarPlantilla} />
      </div>

      <DataTable value={filas} size="small" stripedRows paginator rows={12} loading={cargando} emptyMessage={`No hay vencimientos cargados para ${anio}. Importe el cronograma del año.`}>
        <Column field="entidadRecaudadora.razonSocial" header="Entidad recaudadora" sortable />
        <Column field="mes" header="Mes" sortable style={{ width: 80 }} />
        <Column header="Último dígito RUC" body={(f) => (f.ultimoDigitoRuc === null ? "Todos" : f.ultimoDigitoRuc)} style={{ width: 150 }} />
        <Column header="Vencimiento" body={(f) => formatearFecha(f.fechaVencimiento)} style={{ width: 140 }} />
        <Column body={(f) => <Button icon="pi pi-trash" rounded text severity="danger" onClick={() => eliminar(f)} tooltip="Eliminar" disabled={!permisos.puedeEliminar} />} style={{ width: 70 }} />
      </DataTable>
    </Dialog>
  );
}
