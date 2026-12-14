// src/pages/contabilidad/ConciliacionRelacionadas.jsx
// Conciliación entre empresas relacionadas: por cada factura cedida al banco (factoring con facturas emitidas a otra empresa del grupo) muestra lo que ve
// la cedente y lo que ve la deudora, en qué paso está (pendiente, aceptada, pagada al banco, cerrada) y las diferencias. Es el control que usa el auditor
// para eliminar los saldos entre empresas del grupo.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { Dialog } from "primereact/dialog";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import * as XLSX from "xlsx";
import { getConciliacionRelacionadas, revertirAceptacionCesion } from "../../api/tesoreria/cesionFactoring";
import { getAllEmpresas } from "../../api/empresa";
import { usePermissions } from "../../hooks/usePermissions";
import { mensajeDeError } from "../../utils/mensajeError";
import { formatearFecha, formatearNumero, getResponsiveFontSize } from "../../utils/utils";

const ESTADOS = [
  { label: "Pendiente", value: "PENDIENTE" },
  { label: "Aceptada", value: "ACEPTADA" },
  { label: "Rechazada", value: "RECHAZADA" },
  { label: "Anulada", value: "ANULADA" },
];
const SEVERIDAD = { PENDIENTE: "warning", ACEPTADA: "info", RECHAZADA: "danger", ANULADA: "secondary" };

export default function ConciliacionRelacionadas({ ruta }) {
  const permisos = usePermissions(ruta);
  const toast = useRef(null);
  const [empresas, setEmpresas] = useState([]);
  const [empresaId, setEmpresaId] = useState(null);
  const [estado, setEstado] = useState(null);
  const [desde, setDesde] = useState(null);
  const [hasta, setHasta] = useState(null);
  const [datos, setDatos] = useState({ filas: [], totales: {} });
  const [cargando, setCargando] = useState(false);
  const [revirtiendo, setRevirtiendo] = useState(null);
  const [motivo, setMotivo] = useState("");

  const error = (resumen, err, accion) => toast.current?.show({ severity: "error", summary: resumen, detail: mensajeDeError(err, accion), life: 12000 });

  const cargar = async () => {
    setCargando(true);
    try {
      setDatos(
        (await getConciliacionRelacionadas({
          empresaId: empresaId || undefined,
          estado: estado || undefined,
          // Las fechas de filtro viajan como ISO (medianoche local), como el resto del ERP
          desde: desde ? desde.toISOString() : undefined,
          hasta: hasta ? hasta.toISOString() : undefined,
        })) || { filas: [], totales: {} },
      );
    } catch (err) {
      error("No se pudo generar la conciliación", err, "Error al generar la conciliación entre empresas relacionadas");
    }
    setCargando(false);
  };

  useEffect(() => {
    getAllEmpresas().then(setEmpresas).catch((err) => error("Error", err, "No se pudieron cargar las empresas"));
  }, []);
  useEffect(() => {
    cargar();
  }, [empresaId, estado, desde, hasta]);

  const t = datos.totales || {};
  const colorFila = (f) => (f.diferencia && Math.abs(f.diferencia) > 0.009 && f.estado === "ACEPTADA" ? { backgroundColor: "#fdecea" } : f.situacion === "Conciliada" ? { backgroundColor: "#eaf7ec" } : undefined);

  const exportarExcel = () => {
    const filas = [
      ["Fecha cesión", "Empresa cedente", "Empresa deudora", "Banco", "Préstamo", "Factura", "Monto cedido", "Por cobrar cedente", "Por pagar al proveedor", "Deuda con el banco", "Estado", "Pagada al banco", "Cerrada en cedente", "Diferencia", "Situación"],
      ...datos.filas.map((f) => [formatearFecha(f.fechaCesion), f.cedente, f.deudora, f.banco, f.numeroPrestamo, f.factura, f.montoCedido, f.porCobrarCedente, f.porPagarProveedor ?? "", f.deudaConBanco ?? "", f.estado, f.pagadaAlBanco ? "Sí" : "No", f.aplicadaEnCedente ? "Sí" : "No", f.diferencia, f.situacion]),
    ];
    const hoja = XLSX.utils.aoa_to_sheet(filas);
    hoja["!cols"] = [12, 30, 30, 16, 12, 18, 14, 16, 18, 16, 12, 12, 14, 12, 60].map((wch) => ({ wch }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Conciliación");
    XLSX.writeFile(libro, "CONCILIACION-EMPRESAS-RELACIONADAS.xlsx");
  };

  const revertir = async () => {
    try {
      await revertirAceptacionCesion(revirtiendo.cesionId, motivo.trim() || undefined);
      toast.current?.show({ severity: "success", summary: "Aceptación revertida", detail: "La cesión volvió a PENDIENTE y se eliminó el factoring creado en la empresa deudora.", life: 8000 });
      setRevirtiendo(null);
      setMotivo("");
      cargar();
    } catch (err) {
      error("No se pudo revertir la aceptación", err, "No se pudo revertir la aceptación de la cesión");
    }
  };

  const tarjeta = (titulo, valor, color) => (
    <div style={{ border: `1px solid ${color}`, borderRadius: 6, padding: "6px 14px", minWidth: 150 }}>
      <div style={{ fontSize: "0.8rem", color: "#555" }}>{titulo}</div>
      <div style={{ fontWeight: "bold", fontSize: "1.1rem", color }}>{formatearNumero(valor || 0, 2)}</div>
    </div>
  );

  return (
    <div className="p-4">
      <Toast ref={toast} />
      <DataTable
        value={datos.filas}
        loading={cargando}
        size="small"
        stripedRows
        showGridlines
        removableSort
        paginator
        rows={25}
        rowsPerPageOptions={[25, 50, 100]}
        rowStyle={colorFila}
        emptyMessage="No hay facturas cedidas entre empresas relacionadas con los filtros aplicados."
        style={{ fontSize: getResponsiveFontSize() }}
        header={
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
              <h2 style={{ margin: 0 }}>Conciliación entre empresas relacionadas (factoring)</h2>
              <div style={{ display: "flex", gap: 8 }}>
                <Button icon="pi pi-refresh" className="p-button-text" onClick={cargar} tooltip="Actualizar" />
                <Button label="Excel" icon="pi pi-file-excel" severity="success" outlined onClick={exportarExcel} disabled={datos.filas.length === 0} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <Dropdown value={empresaId} options={empresas.map((e) => ({ label: e.razonSocial, value: Number(e.id) }))} onChange={(e) => setEmpresaId(e.value)} placeholder="Empresa (cedente o deudora)" showClear filter style={{ minWidth: 260 }} />
              <Dropdown value={estado} options={ESTADOS} onChange={(e) => setEstado(e.value)} placeholder="Estado de la cesión" showClear style={{ minWidth: 180 }} />
              <Calendar value={desde} onChange={(e) => setDesde(e.value)} dateFormat="dd/mm/yy" placeholder="Cesión desde" showIcon showButtonBar />
              <Calendar value={hasta} onChange={(e) => setHasta(e.value)} dateFormat="dd/mm/yy" placeholder="Cesión hasta" showIcon showButtonBar />
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
              {tarjeta("Total cedido", t.cedido, "#1976d2")}
              {tarjeta("Pendiente de aceptar", t.pendiente, "#e65100")}
              {tarjeta("Aceptado", t.aceptado, "#6a1b9a")}
              {tarjeta("Pagado al banco", t.pagado, "#00796b")}
              {tarjeta("Conciliado", t.conciliado, "#2e7d32")}
              {tarjeta("Aceptadas con diferencia", t.conDiferencia, "#c62828")}
            </div>
          </div>
        }
      >
        <Column header="Cesión" body={(f) => formatearFecha(f.fechaCesion)} sortable sortField="fechaCesion" style={{ width: 100 }} />
        <Column field="cedente" header="Cedente" sortable />
        <Column field="deudora" header="Deudora" sortable />
        <Column field="factura" header="Factura" sortable />
        <Column field="banco" header="Banco" />
        <Column header="Cedido" body={(f) => <b>{f.simbolo} {formatearNumero(f.montoCedido)}</b>} style={{ textAlign: "right" }} />
        <Column header="Por cobrar (cedente)" body={(f) => `${f.simbolo} ${formatearNumero(f.porCobrarCedente)}`} style={{ textAlign: "right" }} />
        <Column header="Por pagar al proveedor" body={(f) => (f.porPagarProveedor === null ? "-" : `${f.simbolo} ${formatearNumero(f.porPagarProveedor)}`)} style={{ textAlign: "right" }} />
        <Column header="Deuda con el banco" body={(f) => (f.deudaConBanco === null ? "-" : `${f.simbolo} ${formatearNumero(f.deudaConBanco)}`)} style={{ textAlign: "right" }} />
        <Column header="Estado" body={(f) => <Tag value={f.estado} severity={SEVERIDAD[f.estado]} />} sortable sortField="estado" />
        <Column header="Diferencia" body={(f) => <span style={{ color: Math.abs(f.diferencia) > 0.009 ? "#c62828" : undefined, fontWeight: "bold" }}>{formatearNumero(f.diferencia)}</span>} style={{ textAlign: "right" }} />
        <Column field="situacion" header="Situación" style={{ minWidth: 260 }} />
        <Column
          header=""
          body={(f) =>
            permisos.puedeEliminar && f.estado === "ACEPTADA" && !f.pagadaAlBanco ? (
              <Button type="button" icon="pi pi-undo" label="Revertir aceptación" size="small" severity="danger" outlined onClick={() => { setRevirtiendo(f); setMotivo(""); }} />
            ) : null
          }
          style={{ width: 170 }}
        />
      </DataTable>

      <Dialog header="Revertir la aceptación" visible={Boolean(revirtiendo)} style={{ width: "min(560px, 96vw)" }} onHide={() => setRevirtiendo(null)} modal>
        {revirtiendo && (
          <>
            <p style={{ marginTop: 0 }}>
              Se revertirá la aceptación de <b>{revirtiendo.deudora}</b> sobre las facturas de <b>{revirtiendo.cedente}</b> (préstamo {revirtiendo.numeroPrestamo}). La deuda vuelve al proveedor, la cesión queda
              PENDIENTE y se elimina el factoring que creó la aceptación. Solo es posible si aún no pagó cuotas al banco.
            </p>
            <label style={{ display: "block", fontWeight: "bold", marginBottom: 4 }}>Motivo</label>
            <InputTextarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} style={{ width: "100%" }} />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <Button type="button" label="Cancelar" icon="pi pi-times" severity="secondary" outlined onClick={() => setRevirtiendo(null)} />
              <Button type="button" label="Revertir aceptación" icon="pi pi-undo" severity="danger" onClick={revertir} />
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
