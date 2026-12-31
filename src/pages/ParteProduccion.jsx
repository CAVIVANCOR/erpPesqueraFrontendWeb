// src/pages/ParteProduccion.jsx
// Lista de Partes de Producción de conservas: crear y editar borradores, PROCESAR (genera los movimientos de almacén), revertir, eliminar, imprimir (PDF y
// Excel con el formato de la planta) y transferir insumos entre almacenes/plantas.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { Tag } from "primereact/tag";
import { Calendar } from "primereact/calendar";
import EmpresaSelector from "../components/common/EmpresaSelector";
import ParteProduccionForm from "../components/produccion/ParteProduccionForm";
import TransferirStockDialog from "../components/produccion/TransferirStockDialog";
import TemporaryPDFViewer from "../components/reports/TemporaryPDFViewer";
import TemporaryExcelViewer from "../components/reports/TemporaryExcelViewer";
import { generarPartePDF } from "../components/produccion/reports/generarPartePDF";
import { generarParteExcel } from "../components/produccion/reports/generarParteExcel";
import { getPartesProduccion, getParteProduccion, getVistaPreviaProcesoParte, procesarParteProduccion, revertirParteProduccion, eliminarParteProduccion } from "../api/parteProduccion";
import { usePermissions } from "../hooks/usePermissions";
import { useAuthStore } from "../shared/stores/useAuthStore";
import { formatearNumero, formatearFecha } from "../utils/utils";
import { mensajeDeError } from "../utils/mensajeError";

const ParteProduccion = ({ ruta }) => {
  const toast = useRef(null);
  const permisos = usePermissions(ruta);
  const usuario = useAuthStore((s) => s.usuario);
  const hoy = new Date();
  const [empresaId, setEmpresaId] = useState(usuario?.empresaId || null);
  const [desde, setDesde] = useState(new Date(hoy.getFullYear(), 0, 1));
  const [hasta, setHasta] = useState(hoy);
  const [partes, setPartes] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [procesandoId, setProcesandoId] = useState(null);
  const [formVisible, setFormVisible] = useState(false);
  const [parteEditando, setParteEditando] = useState(null);
  const [verTransferir, setVerTransferir] = useState(false);
  const [reporte, setReporte] = useState(null);
  const [verPDF, setVerPDF] = useState(false);
  const [verExcel, setVerExcel] = useState(false);

  const mostrar = (severity, summary, detail) => toast.current?.show({ severity, summary, detail, life: severity === "error" ? 9000 : 8000 });

  const cargar = useCallback(async () => {
    if (!empresaId) return setPartes([]);
    setCargando(true);
    try {
      // Las fechas solo filtran la consulta: ISO (medianoche local)
      setPartes(await getPartesProduccion({ empresaId, desde: desde?.toISOString(), hasta: hasta?.toISOString() }));
    } catch (error) {
      mostrar("error", "No se pudo cargar los partes", mensajeDeError(error, "No se pudo cargar los partes de producción"));
    } finally {
      setCargando(false);
    }
  }, [empresaId, desde, hasta]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (!permisos.tieneAcceso || !permisos.puedeVer) return <Navigate to="/" replace />;

  const ejecutar = async (id, accion, textoExito) => {
    setProcesandoId(id);
    try {
      const r = await accion(id);
      mostrar("success", textoExito, r.mensaje || "Operación realizada");
      (r.avisos || []).forEach((a) => mostrar("warn", "Aviso", a));
      await cargar();
    } catch (error) {
      mostrar("error", "No se pudo completar la operación", mensajeDeError(error, "No se pudo completar la operación del parte de producción"));
    } finally {
      setProcesandoId(null);
    }
  };

  const confirmar = (p, mensaje, accion, textoExito, acceptClassName) =>
    confirmDialog({ header: `Parte ${p.numeroParte}`, message: mensaje, icon: "pi pi-exclamation-triangle", acceptLabel: "Sí, continuar", rejectLabel: "Cancelar", acceptClassName, accept: () => ejecutar(p.id, accion, textoExito) });

  // Antes de procesar se informa qué conceptos de movimiento se usarán y cuáles se crearán
  const confirmarProcesar = async (p) => {
    try {
      const v = await getVistaPreviaProcesoParte(p.id);
      confirmDialog({
        header: `Procesar el parte ${p.numeroParte}`,
        icon: "pi pi-exclamation-triangle",
        acceptLabel: "Sí, procesar",
        rejectLabel: "Cancelar",
        acceptClassName: "p-button-success",
        style: { width: "46rem" },
        message: (
          <div style={{ fontSize: "0.9rem" }}>
            <p style={{ marginTop: 0 }}>Se generarán una salida por consumo desde el almacén de cada lote y el ingreso de los productos terminados, con los costos escritos en el parte. Se puede revertir.</p>
            <b>Conceptos de movimiento que se usarán:</b>
            <ul style={{ margin: "4px 0 8px 18px", padding: 0 }}>
              {v.conceptos.map((c) => (
                <li key={`${c.uso}|${c.descripcion}`}>{c.uso}: <b>{c.descripcion}</b> {c.creado ? <span style={{ color: "#e65100", fontWeight: 700 }}>(NUEVO: se creará)</span> : <span style={{ color: "#2e7d32" }}>(ya existe)</span>}</li>
              ))}
            </ul>
            {v.nuevos > 0 && <p style={{ color: "#e65100", margin: 0 }}>Se crearán {v.nuevos} concepto(s) de movimiento porque aún no existen para estos almacenes.</p>}
          </div>
        ),
        accept: () => ejecutar(p.id, procesarParteProduccion, "Parte procesado"),
      });
    } catch (error) {
      mostrar("error", "No se pudo preparar el procesamiento", mensajeDeError(error, "No se pudo calcular los conceptos del parte"));
    }
  };

  const imprimir = async (p, tipo) => {
    try {
      setReporte(await getParteProduccion(p.id));
      tipo === "pdf" ? setVerPDF(true) : setVerExcel(true);
    } catch (error) {
      mostrar("error", "No se pudo preparar el reporte", mensajeDeError(error, "No se pudo cargar el parte para imprimirlo"));
    }
  };

  const acciones = (p) => {
    const borrador = p.estado === "BORRADOR";
    const ocupado = procesandoId === p.id;
    return (
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
        <Button type="button" icon={borrador ? "pi pi-pencil" : "pi pi-eye"} text tooltip={borrador ? "Editar" : "Consultar"} onClick={() => { setParteEditando(p.id); setFormVisible(true); }} disabled={borrador && !permisos.puedeEditar} />
        {borrador && (
          <Button type="button" icon="pi pi-cog" text severity="success" tooltip="Procesar: genera los movimientos de almacén" loading={ocupado} disabled={!permisos.puedeCrear}
            onClick={() => confirmarProcesar(p)} />
        )}
        {p.estado === "PROCESADO" && (
          <Button type="button" icon="pi pi-undo" text severity="warning" tooltip="Revertir: elimina los movimientos de almacén" loading={ocupado} disabled={!permisos.puedeEliminar}
            onClick={() => confirmar(p, "Se eliminarán los movimientos de almacén del parte (salidas por consumo e ingreso de los productos terminados), se recalcularán el kardex y los saldos, y el parte volverá a BORRADOR. ¿Revertir?", revertirParteProduccion, "Parte revertido", "p-button-warning")} />
        )}
        {borrador && (
          <Button type="button" icon="pi pi-trash" text severity="danger" tooltip="Eliminar el borrador" disabled={!permisos.puedeEliminar || ocupado}
            onClick={() => confirmar(p, "Se eliminará el borrador del parte. ¿Continuar?", eliminarParteProduccion, "Parte eliminado", "p-button-danger")} />
        )}
        <Button type="button" icon="pi pi-file-pdf" text severity="danger" tooltip="Parte en PDF" onClick={() => imprimir(p, "pdf")} />
        <Button type="button" icon="pi pi-file-excel" text severity="success" tooltip="Parte en Excel" onClick={() => imprimir(p, "excel")} />
      </div>
    );
  };

  return (
    <div className="p-fluid" style={{ padding: 10 }}>
      <Toast ref={toast} />
      <ConfirmDialog />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "end", marginBottom: 10 }}>
        <div style={{ flex: "1 1 220px" }}>
          <h2 style={{ margin: 0 }}>Parte de Producción</h2>
          <small style={{ color: "#666" }}>{partes.length} parte(s)</small>
        </div>
        <div style={{ flex: "1 1 260px" }}>
          <EmpresaSelector empresaId={empresaId} onEmpresaChange={setEmpresaId} />
        </div>
        <div><label style={{ display: "block", fontWeight: 600, fontSize: "0.85rem" }}>Desde</label><Calendar value={desde} onChange={(e) => setDesde(e.value)} dateFormat="dd/mm/yy" showIcon /></div>
        <div><label style={{ display: "block", fontWeight: 600, fontSize: "0.85rem" }}>Hasta</label><Calendar value={hasta} onChange={(e) => setHasta(e.value)} dateFormat="dd/mm/yy" showIcon /></div>
        <Button type="button" label="Nuevo parte" icon="pi pi-plus" severity="success" raised disabled={!empresaId || !permisos.puedeCrear} onClick={() => { setParteEditando(null); setFormVisible(true); }} style={{ width: "auto" }} />
        <Button type="button" label="Transferir insumos" icon="pi pi-send" severity="warning" outlined disabled={!empresaId || !permisos.puedeCrear} tooltip="Mover insumos entre almacenes o plantas" onClick={() => setVerTransferir(true)} style={{ width: "auto" }} />
        <Button type="button" icon="pi pi-refresh" outlined severity="info" loading={cargando} onClick={cargar} tooltip="Actualizar" style={{ width: "auto" }} />
      </div>

      <DataTable value={partes} size="small" stripedRows showGridlines paginator rows={20} loading={cargando} emptyMessage={empresaId ? "No hay partes de producción en ese rango de fechas" : "Seleccione una empresa"} sortField="fechaParte" sortOrder={-1}>
        <Column field="numeroParte" header="N°" sortable style={{ width: 100 }} />
        <Column header="Fecha" sortable field="fechaParte" body={(p) => formatearFecha(p.fechaParte)} style={{ width: 105 }} />
        <Column field="etiqueta" header="Etiqueta" style={{ width: 130 }} />
        <Column field="almacenProceso" header="Planta (almacén de proceso)" style={{ minWidth: 220 }} />
        <Column field="productoTerminado" header="Producto terminado" style={{ minWidth: 230 }} />
        <Column header="Cajas" body={(p) => formatearNumero(p.cajas, 0)} align="right" alignHeader="right" style={{ width: 90 }} />
        <Column header="Rend." body={(p) => (p.rendimiento === null ? "-" : formatearNumero(p.rendimiento, 2))} align="right" alignHeader="right" style={{ width: 80 }} />
        <Column header="Costo total S/" body={(p) => formatearNumero(p.costoTotal, 2)} align="right" alignHeader="right" style={{ width: 130 }} />
        <Column header="Costo/caja S/" body={(p) => formatearNumero(p.costoUnitarioCaja, 4)} align="right" alignHeader="right" style={{ width: 120 }} />
        <Column header="Estado" body={(p) => <Tag severity={p.severidad} value={p.estado} />} style={{ width: 110 }} />
        <Column header="Acciones" body={acciones} style={{ width: 230 }} />
      </DataTable>

      <ParteProduccionForm visible={formVisible} onHide={() => setFormVisible(false)} empresaId={empresaId} parteId={parteEditando} toast={toast} onGuardado={cargar} />
      <TransferirStockDialog visible={verTransferir} onHide={() => setVerTransferir(false)} empresaId={empresaId} toast={toast} />
      <TemporaryPDFViewer visible={verPDF} onHide={() => setVerPDF(false)} generatePDF={generarPartePDF} data={reporte} fileName={`ParteProduccion_${reporte?.numeroParte?.replace("/", "-")}.pdf`} title="Parte de Producción" />
      <TemporaryExcelViewer visible={verExcel} onHide={() => setVerExcel(false)} generateExcel={generarParteExcel} data={reporte} fileName={`ParteProduccion_${reporte?.numeroParte?.replace("/", "-")}.xlsx`} title="Parte de Producción" />
    </div>
  );
};

export default ParteProduccion;
