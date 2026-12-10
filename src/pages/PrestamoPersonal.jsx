// src/pages/PrestamoPersonal.jsx
// Préstamos al personal (sin interés). La jefa de personal solicita, el gerente aprueba y Tesorería desembolsa y cobra las cuotas.
// Layout: patrón de ConceptoPlanilla.jsx (header con filtros, DataTable con expansión, Dialog maximizado).
import React, { useState, useEffect, useRef } from "react";
import { Navigate } from "react-router-dom";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import {
  getPrestamosPersonal,
  getPrestamoPersonalPorId,
  crearPrestamoPersonal,
  actualizarPrestamoPersonal,
  aprobarPrestamoPersonal,
  anularPrestamoPersonal,
  eliminarPrestamoPersonal,
} from "../api/recursosHumanos/prestamoPersonal";
import PrestamoPersonalForm from "../components/prestamoPersonal/PrestamoPersonalForm";
import EmpresaSelector from "../components/common/EmpresaSelector";
import AprobacionGerenteDialog from "../components/common/AprobacionGerenteDialog";
import TemporaryPDFViewer from "../components/reports/TemporaryPDFViewer";
import { generarPDFSolicitudPrestamoPersonal } from "../components/prestamoPersonal/SolicitudPrestamoPersonalPDF";
import { getEmpresaPorId } from "../api/empresa";
import { usePermissions } from "../hooks/usePermissions";
import { getResponsiveFontSize, formatearFecha } from "../utils/utils";
import { mensajeDeError } from "../utils/mensajeError";

const OPCIONES_ESTADO = ["BORRADOR", "APROBADO", "DESEMBOLSADO", "CANCELADO", "ANULADO"].map((e) => ({ label: e, value: e }));
const dinero = (valor) => Number(valor || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const OPCIONES_TIPO = [
  { label: "Personal en planilla", value: "PLANILLA" },
  { label: "Locadores de servicios", value: "LOCADOR" },
];
const nombreEstado = (estado) => estado?.descripcion?.replace("PRESTAMO PERSONAL: ", "") || "";

const PrestamoPersonal = ({ ruta }) => {
  const permisos = usePermissions(ruta);
  if (!permisos.tieneAcceso || !permisos.puedeVer) return <Navigate to="/sin-acceso" replace />;

  const toast = useRef(null);
  const [prestamos, setPrestamos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [empresaId, setEmpresaId] = useState(null);
  const [estadoFiltro, setEstadoFiltro] = useState(null);
  // Tipo de beneficiario: personal en planilla o locador de servicios (recibos por honorarios, cuenta 169901)
  const [tipoFiltro, setTipoFiltro] = useState(null);
  const [globalFilter, setGlobalFilter] = useState("");
  const [visible, setVisible] = useState(false);
  const [seleccionado, setSeleccionado] = useState(null);
  const [expandedRows, setExpandedRows] = useState({});
  const [prestamoPorAprobar, setPrestamoPorAprobar] = useState(null);
  // Datos de la solicitud que se está imprimiendo ({ prestamo, empresa }); null = visor cerrado
  const [impresion, setImpresion] = useState(null);

  useEffect(() => {
    cargarDatos();
  }, [empresaId, estadoFiltro, tipoFiltro]);

  const mostrarError = (error, accion) => toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 8000 });
  const denegar = (accion) => toast.current?.show({ severity: "warn", summary: "Acceso Denegado", detail: `No tiene permisos para ${accion}`, life: 3000 });

  const cargarDatos = async () => {
    if (!empresaId) {
      setPrestamos([]);
      return;
    }
    try {
      setLoading(true);
      setPrestamos((await getPrestamosPersonal({ empresaId, ...(estadoFiltro ? { estado: estadoFiltro } : {}), ...(tipoFiltro ? { esLocador: tipoFiltro === "LOCADOR" } : {}) })) || []);
    } catch (error) {
      mostrarError(error, "No se pudieron cargar los préstamos al personal");
    } finally {
      setLoading(false);
    }
  };

  const filtrados = prestamos.filter((p) => {
    const texto = globalFilter.trim().toLowerCase();
    if (!texto) return true;
    return [p.numeroPrestamo, p.personal?.nombres, p.personal?.apellidos, p.personal?.numeroDocumento].filter(Boolean).join(" ").toLowerCase().includes(texto);
  });

  const abrir = async (prestamo) => {
    try {
      setLoading(true);
      setSeleccionado(prestamo ? await getPrestamoPersonalPorId(prestamo.id) : null);
      setVisible(true);
    } catch (error) {
      mostrarError(error, "No se pudo cargar el préstamo");
    } finally {
      setLoading(false);
    }
  };

  const cerrar = () => {
    setVisible(false);
    // La solicitud firmada se adjunta dentro del diálogo: al cerrarlo se recarga la lista para que muestre si ya está firmada
    if (seleccionado) cargarDatos();
    setSeleccionado(null);
  };

  // Impresión de la solicitud con el formato de la hoja y el logo de la empresa (visor genérico de PDF temporal)
  const imprimirSolicitud = async (p) => {
    try {
      setLoading(true);
      const [prestamo, empresa] = await Promise.all([getPrestamoPersonalPorId(p.id), getEmpresaPorId(p.empresaId)]);
      setImpresion({ prestamo, empresa });
    } catch (error) {
      mostrarError(error, "No se pudo preparar la solicitud para imprimir");
    } finally {
      setLoading(false);
    }
  };

  const guardar = async (datos) => {
    const esEdicion = Boolean(seleccionado);
    if (esEdicion && !permisos.puedeEditar) return denegar("editar");
    if (!esEdicion && !permisos.puedeCrear) return denegar("crear");
    try {
      setGuardando(true);
      if (esEdicion) await actualizarPrestamoPersonal(seleccionado.id, datos);
      else await crearPrestamoPersonal(datos);
      toast.current?.show({ severity: "success", summary: "Éxito", detail: esEdicion ? "Solicitud actualizada" : "Solicitud registrada: queda pendiente de aprobación del gerente", life: 4000 });
      cerrar();
      cargarDatos();
    } catch (error) {
      mostrarError(error, "No se pudo guardar el préstamo");
    } finally {
      setGuardando(false);
    }
  };

  const confirmarAccion = (prestamo, { header, mensaje, aceptar, accion, exito, peligro = false }) => {
    if (!permisos.puedeEditar) return denegar("realizar esta acción");
    confirmDialog({
      header,
      message: mensaje,
      icon: "pi pi-exclamation-triangle",
      acceptLabel: aceptar,
      rejectLabel: "Cancelar",
      acceptClassName: peligro ? "p-button-danger" : undefined,
      accept: async () => {
        try {
          setLoading(true);
          await accion(prestamo.id);
          toast.current?.show({ severity: "success", summary: "Éxito", detail: exito, life: 5000 });
          cargarDatos();
        } catch (error) {
          mostrarError(error, header);
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // La aprobación se firma con la clave del Gerente General de la empresa (diálogo genérico con su foto y nombre)
  const aprobar = (p) => {
    if (!permisos.puedeEditar) return denegar("aprobar préstamos");
    setPrestamoPorAprobar(p);
  };
  const confirmarAprobacion = async (clave) => {
    await aprobarPrestamoPersonal(prestamoPorAprobar.id, clave);
    toast.current?.show({ severity: "success", summary: "Éxito", detail: prestamoPorAprobar.esSaldoInicial ? "Préstamo de saldo inicial aprobado: quedó vigente con sus cuotas por cobrar en Tesorería" : "Préstamo aprobado: ya aparece en Tesorería para desembolsar", life: 5000 });
    setPrestamoPorAprobar(null);
    cargarDatos();
  };
  const anular = (p) =>
    confirmarAccion(p, {
      header: "Anular préstamo",
      mensaje: `¿Anular el préstamo ${p.numeroPrestamo}? No podrá desembolsarse.`,
      aceptar: "Sí, anular",
      accion: anularPrestamoPersonal,
      exito: "Préstamo anulado",
      peligro: true,
    });

  // Elimina el préstamo con todas sus cuotas; el servidor lo rechaza (con el motivo) si tiene desembolso en Tesorería o cobros
  const eliminar = (p) => {
    if (!permisos.puedeEliminar) return denegar("eliminar préstamos");
    confirmDialog({
      header: "Eliminar préstamo",
      message: `¿Eliminar el préstamo ${p.numeroPrestamo} de ${p.personal?.apellidos} ${p.personal?.nombres} con todas sus ${p.cuotas?.length || ""} cuotas? Esta acción no se puede deshacer.`,
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Sí, eliminar",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-danger",
      accept: async () => {
        try {
          setLoading(true);
          await eliminarPrestamoPersonal(p.id);
          toast.current?.show({ severity: "success", summary: "Éxito", detail: `Préstamo ${p.numeroPrestamo} eliminado con todas sus cuotas`, life: 5000 });
          cargarDatos();
        } catch (error) {
          mostrarError(error, "No se pudo eliminar el préstamo");
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const estadoTemplate = (p) => <Tag value={nombreEstado(p.estado)} severity={p.estado?.severityColor || "secondary"} />;
  const accionesTemplate = (p) => {
    const estado = nombreEstado(p.estado);
    return (
      <div className="flex gap-2">
        <Button icon="pi pi-print" rounded outlined severity="info" onClick={() => imprimirSolicitud(p)} tooltip="Imprimir solicitud" tooltipOptions={{ position: "top" }} />
        <Button icon={estado === "BORRADOR" && permisos.puedeEditar ? "pi pi-pencil" : "pi pi-eye"} rounded outlined className="p-button-warning" onClick={() => abrir(p)} tooltip={estado === "BORRADOR" ? "Editar solicitud" : "Ver cronograma"} tooltipOptions={{ position: "top" }} />
        {estado === "BORRADOR" && <Button icon="pi pi-verified" rounded outlined severity="success" onClick={() => aprobar(p)} disabled={!permisos.puedeEditar} tooltip="Aprobar (gerente)" tooltipOptions={{ position: "top" }} />}
        <Button icon="pi pi-trash" rounded outlined severity="danger" onClick={() => eliminar(p)} disabled={!permisos.puedeEliminar} tooltip="Eliminar préstamo y sus cuotas" tooltipOptions={{ position: "top" }} />
        {["BORRADOR", "APROBADO"].includes(estado) && <Button icon="pi pi-ban" rounded outlined severity="danger" onClick={() => anular(p)} disabled={!permisos.puedeEditar} tooltip="Anular" tooltipOptions={{ position: "top" }} />}
      </div>
    );
  };

  const expansion = (p) => (
    <div style={{ padding: "0.5rem 1rem" }}>
      <h5 style={{ marginTop: 0 }}>Cronograma</h5>
      <DataTable value={p.cuotas || []} size="small" showGridlines emptyMessage="Abra el préstamo para ver su cronograma">
        <Column field="numeroCuota" header="Cuota" style={{ width: 80 }} />
        <Column header="Vencimiento" body={(c) => formatearFecha(c.fechaVencimiento)} />
        <Column header="Monto" body={(c) => dinero(c.montoCuota)} style={{ textAlign: "right" }} />
        <Column header="Cobrado" body={(c) => dinero(c.montoCobrado)} style={{ textAlign: "right" }} />
        <Column header="Saldo" body={(c) => dinero(c.saldoPendiente)} style={{ textAlign: "right" }} />
      </DataTable>
    </div>
  );

  const header = (
    <div style={{ alignItems: "end", display: "flex", gap: 10, flexDirection: window.innerWidth < 768 ? "column" : "row", marginBottom: 15 }}>
      <div style={{ flex: 2 }}>
        <h3 style={{ margin: 0 }}>Préstamos al Personal</h3>
        <small style={{ color: "#666", fontWeight: "normal" }}>Total de registros: {filtrados.length}</small>
      </div>
      <div style={{ flex: 2 }}>
        <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Empresa</label>
        <EmpresaSelector onEmpresaChange={(id) => setEmpresaId(id)} />
      </div>
      <div style={{ flex: 1.5 }}>
        <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Estado</label>
        <Dropdown value={estadoFiltro} options={OPCIONES_ESTADO} onChange={(e) => setEstadoFiltro(e.value)} placeholder="Todos" showClear style={{ width: "100%" }} />
      </div>
      <div style={{ flex: 1.5 }}>
        <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Tipo</label>
        <Dropdown value={tipoFiltro} options={OPCIONES_TIPO} onChange={(e) => setTipoFiltro(e.value)} placeholder="Todos" showClear style={{ width: "100%" }} />
      </div>
      <div style={{ flex: 2 }}>
        <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Buscar</label>
        <span className="p-input-icon-left" style={{ width: "100%" }}>
          <i className="pi pi-search" />
          <InputText value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} placeholder="Número o trabajador" style={{ width: "100%" }} />
        </span>
      </div>
      <div style={{ flex: 1 }}>
        <Button label="Nuevo" icon="pi pi-plus" severity="success" raised onClick={() => abrir(null)} disabled={!permisos.puedeCrear || loading || !empresaId} tooltip={!empresaId ? "Seleccione una empresa" : !permisos.puedeCrear ? "No tiene permisos para crear" : "Nueva solicitud de préstamo"} style={{ width: "100%" }} size="small" />
      </div>
      <div style={{ flex: 0.6 }}>
        <Button icon="pi pi-refresh" className="p-button-outlined p-button-info" onClick={cargarDatos} loading={loading} tooltip="Actualizar" tooltipOptions={{ position: "top" }} style={{ width: "100%" }} size="small" />
      </div>
    </div>
  );

  return (
    <div className="card">
      <Toast ref={toast} />
      <ConfirmDialog />
      <AprobacionGerenteDialog
        visible={Boolean(prestamoPorAprobar)}
        empresaId={prestamoPorAprobar?.empresaId}
        titulo="Aprobar préstamo al personal"
        mensaje={prestamoPorAprobar ? `Préstamo ${prestamoPorAprobar.numeroPrestamo} de ${prestamoPorAprobar.moneda?.simbolo} ${dinero(prestamoPorAprobar.montoPrestamo)} a ${prestamoPorAprobar.personal?.apellidos} ${prestamoPorAprobar.personal?.nombres}. ${prestamoPorAprobar.esSaldoInicial ? "Es un préstamo de saldo inicial: ya se desembolsó antes, queda vigente con su saldo pendiente y sus cuotas por cobrar, sin desembolso ni asiento." : "Quedará listo para que Tesorería lo desembolse."}${prestamoPorAprobar.urlSolicitudFirmadaPdf ? "" : " ATENCIÓN: aún no tiene adjunta la solicitud firmada por el trabajador."}` : ""}
        onConfirmar={confirmarAprobacion}
        onHide={() => setPrestamoPorAprobar(null)}
      />
      <DataTable
        value={filtrados}
        loading={loading}
        header={header}
        emptyMessage={empresaId ? "No se encontraron préstamos" : "Seleccione una empresa"}
        showGridlines
        stripedRows
        paginator
        rows={15}
        rowsPerPageOptions={[10, 15, 25, 50]}
        dataKey="id"
        expandedRows={expandedRows}
        onRowToggle={(e) => setExpandedRows(e.data)}
        rowExpansionTemplate={expansion}
        style={{ fontSize: getResponsiveFontSize() }}
      >
        <Column expander style={{ width: "3rem" }} />
        <Column field="numeroPrestamo" header="Número" sortable body={(p) => (
            <span>
              <strong>{p.numeroPrestamo}</strong>
              {p.esSaldoInicial && <Tag value="SALDO INICIAL" severity="warning" style={{ marginLeft: 6 }} />}
              {p.esLocador && <Tag value="LOCADOR" severity="help" style={{ marginLeft: 6 }} />}
              {p.esGerencial && <Tag value="GERENCIAL" severity="danger" style={{ marginLeft: 6 }} />}
            </span>
          )} style={{ width: 360 }} />
        <Column header="Trabajador" body={(p) => `${p.personal?.apellidos || ""} ${p.personal?.nombres || ""}`.trim()} sortable sortField="personal.apellidos" />
        <Column header="Monto" body={(p) => `${p.moneda?.simbolo || ""} ${dinero(p.montoPrestamo)}`} style={{ textAlign: "right", width: 140 }} />
        <Column header="Cuotas" body={(p) => `${p.numeroCuotas} · ${p.periodicidadDias === 30 ? "mensual" : p.periodicidadDias === 15 ? "quincenal" : "semanal"}`} style={{ width: 140 }} />
        <Column header="Desembolso" body={(p) => (p.fechaDesembolso ? formatearFecha(p.fechaDesembolso) : "-")} style={{ width: 120 }} />
        <Column header="Saldo pendiente" body={(p) => `${p.moneda?.simbolo || ""} ${dinero(p.saldoPendiente)}`} style={{ textAlign: "right", width: 150 }} />
        <Column header="Estado" body={estadoTemplate} style={{ width: 140 }} />
        <Column header="Solicitud firmada" body={(p) => <Tag value={p.urlSolicitudFirmadaPdf ? "ADJUNTA" : "PENDIENTE"} severity={p.urlSolicitudFirmadaPdf ? "success" : "warning"} />} style={{ width: 130, textAlign: "center" }} />
        <Column header="Acciones" body={accionesTemplate} exportable={false} style={{ width: 210 }} />
      </DataTable>

      <TemporaryPDFViewer
        visible={Boolean(impresion)}
        onHide={() => setImpresion(null)}
        generatePDF={generarPDFSolicitudPrestamoPersonal}
        data={impresion}
        fileName={`solicitud_prestamo_${impresion?.prestamo?.numeroPrestamo || "personal"}.pdf`}
        title="Solicitud de Préstamo al Personal"
      />

      <Dialog
        header={seleccionado ? (nombreEstado(seleccionado.estado) === "BORRADOR" && permisos.puedeEditar ? "Editar Solicitud de Préstamo" : "Préstamo al Personal") : "Nueva Solicitud de Préstamo al Personal"}
        visible={visible}
        style={{ width: "1000px" }}
        maximizable
        onHide={cerrar}
        modal
        key={`prestamo-${seleccionado?.id || "nuevo"}`}
      >
        <PrestamoPersonalForm
          prestamo={seleccionado}
          empresaId={empresaId}
          onSave={guardar}
          onCancel={cerrar}
          loading={guardando}
          readOnly={Boolean(seleccionado) && (nombreEstado(seleccionado.estado) !== "BORRADOR" || !permisos.puedeEditar)}
          puedeAdjuntarFirmada={Boolean(seleccionado) && permisos.puedeEditar && !["ANULADO", "CANCELADO"].includes(nombreEstado(seleccionado.estado))}
        />
      </Dialog>
    </div>
  );
};

export default PrestamoPersonal;
