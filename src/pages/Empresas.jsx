// src/pages/Empresas.jsx
// Pantalla profesional de gestión de empresas para el ERP Megui.
// Utiliza PrimeReact para tabla, diálogos y UX. Integración con API REST y JWT.
// Documentado en español técnico.

import React, { useState, useEffect, useRef } from "react";
import { Navigate } from "react-router-dom";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { ConfirmDialog } from "primereact/confirmdialog";
import { useAuthStore } from "../shared/stores/useAuthStore";
import { usePermissions } from "../hooks/usePermissions";
import { InputText } from "primereact/inputtext";
import {
  getEmpresas,
  crearEmpresa,
  actualizarEmpresa,
  eliminarEmpresa,
} from "../api/empresa";
import EmpresaForm from "../components/empresas/EmpresaForm";
import { getResponsiveFontSize } from "../utils/utils";
import { mensajeDeError } from "../utils/mensajeError";

/**
 * Página de gestión de empresas.
 * - CRUD completo con integración API REST.
 * - Tabla con filtros, búsqueda y paginación avanzada.
 * - Formularios desacoplados con validación profesional.
 * - Feedback visual con Toast y loaders.
 * Documentado en español técnico.
 */
/**
 * REGLA TRANSVERSAL ERP MEGUI:
 * - Edición profesional con un solo clic en la fila.
 * - Botón de eliminar solo visible para superusuario o admin (usuario?.esSuperUsuario || usuario?.esAdmin).
 * - Confirmación de borrado con modal visual (ConfirmDialog) en color rojo.
 * - El usuario autenticado se obtiene siempre desde useAuthStore.
 */
export default function Empresas({ ruta }) {
  const usuario = useAuthStore((state) => state.usuario);
  const permisos = usePermissions(ruta);

  // Verificar acceso al módulo
  if (!permisos.tieneAcceso || !permisos.puedeVer) {
    return <Navigate to="/sin-acceso" replace />;
  }

  const [confirmState, setConfirmState] = useState({
    visible: false,
    row: null,
  });
  // Referencia para Toast de notificaciones
  const toast = useRef(null);

  // Estado para la lista de empresas
  const [empresas, setEmpresas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [mostrarDialogo, setMostrarDialogo] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [empresaEdit, setEmpresaEdit] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [globalFilter, setGlobalFilter] = useState("");

  // Carga inicial de empresas
  useEffect(() => {
    cargarEmpresas();
  }, []);

  // Función para cargar empresas del backend
  async function cargarEmpresas() {
    setLoading(true);
    try {
      const data = await getEmpresas();
      setEmpresas(Array.isArray(data) ? data : data.empresas || []);
    } catch (err) {
      mostrarToast("error", "Error", mensajeDeError(err, "No se pudieron cargar las empresas"));
    } finally {
      setLoading(false);
    }
  }

  // Muestra notificación Toast
  function mostrarToast(severity, summary, detail) {
    // Los errores duran más: el usuario necesita leer qué dato debe corregir
    toast.current?.show({ severity, summary, detail, life: severity === "error" ? 8000 : 3500 });
  }

  // Maneja el submit del formulario (alta o edición)
  async function onSubmitForm(data) {
    // Validar permisos antes de guardar
    if (modoEdicion && !permisos.puedeEditar) {
      return;
    }
    if (!modoEdicion && !permisos.puedeCrear) {
      return;
    }

    setFormLoading(true);
    try {
      // Filtrado profesional del payload: solo los campos válidos para el modelo Prisma
      const payload = {
        razonSocial: data.razonSocial,
        nombreComercial: data.nombreComercial,
        ruc: data.ruc,
        direccion: data.direccion,
        telefono: data.telefono,
        email: data.email,
        cesado: !!data.cesado,
        cuentaDetraccion: data.cuentaDetraccion,
        rutaArchivosAdjuntos: data.rutaArchivosAdjuntos,
        rutaReportesGenerados: data.rutaReportesGenerados,
        soyAgenteRetencion: !!data.soyAgenteRetencion,
        soyAgentePercepcion: !!data.soyAgentePercepcion,
        porcentajeIgv: data.porcentajeIgv,
        porcentajeRetencion: data.porcentajeRetencion,
        montoMinimoRetencion: data.montoMinimoRetencion,
        montoMinimoDetraccion: data.montoMinimoDetraccion,
        representantelegalId: data.representantelegalId,
        entidadComercialId: data.entidadComercialId,
        logo: data.logo,
        // Márgenes de utilidad
        margenMinimoPermitido: data.margenMinimoPermitido,
        margenUtilidadObjetivo: data.margenUtilidadObjetivo,
        // Campos de liquidación
        porcentajeBaseLiqPesca: data.porcentajeBaseLiqPesca,
        porcentajeComisionPatron: data.porcentajeComisionPatron,
        cantPersonalCalcComisionMotorista:
          data.cantPersonalCalcComisionMotorista,
        cantDivisoriaCalcComisionMotorista:
          data.cantDivisoriaCalcComisionMotorista,
        porcentajeCalcComisionPanguero: data.porcentajeCalcComisionPanguero,
        monedaCalculosLiqId: data.monedaCalculosLiqId,
        // Credenciales de facturación electrónica
        facturacionElectronicaUrl: data.facturacionElectronicaUrl,
        facturacionElectronicaToken: data.facturacionElectronicaToken,
        facturacionElectronicaUsuario: data.facturacionElectronicaUsuario,
        facturacionElectronicaEntorno: data.facturacionElectronicaEntorno,
        facturacionElectronicaBoletaModo: data.facturacionElectronicaBoletaModo,
        // Guías de remisión electrónicas (API SUNAT)
        greSolUsuario: data.greSolUsuario,
        greSolClave: data.greSolClave,
        greClientId: data.greClientId,
        greClientSecret: data.greClientSecret,
        // Campos SUNAT SIRE
        sunatUsuarioSol: data.sunatUsuarioSol,
        sunatClaveSol: data.sunatClaveSol,
        sunatClientId: data.sunatClientId,
        sunatClientSecret: data.sunatClientSecret,
        // Configuración de planilla (RRHH Fase 1)
        procesaPlanilla: !!data.procesaPlanilla,
        regimenLaboralId: data.regimenLaboralId ? Number(data.regimenLaboralId) : null,
        inscritoRemype: !!data.inscritoRemype,
        numeroRemype: data.numeroRemype || null,
        usaSis: !!data.usaSis,
        tieneEps: !!data.tieneEps,
        relojcontrolApiKey: data.relojcontrolApiKey || null,
        relojcontrolActivo: !!data.relojcontrolActivo,
      };

      if (modoEdicion && empresaEdit) {
        await actualizarEmpresa(empresaEdit.id, payload);
        mostrarToast(
          "success",
          "Empresa actualizada",
          `La empresa fue actualizada correctamente.`,
        );
      } else {
        await crearEmpresa(payload);
        mostrarToast(
          "success",
          "Empresa creada",
          `La empresa fue registrada correctamente.`,
        );
      }
      setMostrarDialogo(false);
      cargarEmpresas();
    } catch (err) {
      mostrarToast("error", "Error", mensajeDeError(err, "No se pudo guardar la empresa"));
    } finally {
      setFormLoading(false);
    }
  }

  // Maneja la edición
  function handleEditar(empresa) {
    setEmpresaEdit(empresa);
    setModoEdicion(true);
    setMostrarDialogo(true);
  }

  // Edición con un solo clic en la fila
  const onRowClick = (e) => {
    handleEditar(e.data);
  };

  // Maneja la eliminación
  function handleEliminar(empresa) {
    setConfirmState({ visible: true, row: empresa });
  }

  const handleConfirmDelete = async () => {
    const empresa = confirmState.row;
    if (!empresa) return;
    setConfirmState({ visible: false, row: null });
    setLoading(true);
    try {
      await eliminarEmpresa(empresa.id);
      mostrarToast(
        "success",
        "Empresa eliminada",
        `La empresa fue eliminada correctamente.`,
      );
      cargarEmpresas();
    } catch (err) {
      mostrarToast("error", "Error", mensajeDeError(err, "No se pudo eliminar la empresa"));
    } finally {
      setLoading(false);
    }
  };

  // Renderiza los botones de acción en cada fila
  const accionesTemplate = (rowData) => (
    <div onClick={(e) => e.stopPropagation()}>
      <Button
        icon="pi pi-pencil"
        className="p-button-rounded p-button-text p-button-info"
        style={{ marginRight: 8 }}
        disabled={!permisos.puedeVer && !permisos.puedeEditar}
        onClick={(e) => {
          if (permisos.puedeVer || permisos.puedeEditar) {
            handleEditar(rowData);
          }
        }}
        tooltip={permisos.puedeEditar ? "Editar" : "Ver"}
      />
      <Button
        icon="pi pi-trash"
        className="p-button-rounded p-button-text p-button-danger"
        disabled={!permisos.puedeEliminar}
        onClick={(e) => {
          if (permisos.puedeEliminar) {
            handleEliminar(rowData);
          }
        }}
        tooltip="Eliminar"
      />
    </div>
  );

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "2rem 0" }}>
      <Toast ref={toast} position="top-right" />
      <ConfirmDialog
        visible={confirmState.visible}
        onHide={() => setConfirmState({ visible: false, row: null })}
        message={
          <span style={{ color: "#b71c1c", fontWeight: 600 }}>
            ¿Está seguro que desea{" "}
            <span style={{ color: "#b71c1c" }}>eliminar</span> la empresa{" "}
            <b>{confirmState.row ? confirmState.row.razonSocial : ""}</b>?<br />
            <span style={{ fontWeight: 400, color: "#b71c1c" }}>
              Esta acción no se puede deshacer.
            </span>
          </span>
        }
        header={<span style={{ color: "#b71c1c" }}>Confirmar eliminación</span>}
        icon="pi pi-exclamation-triangle"
        acceptClassName="p-button-danger"
        acceptLabel="Eliminar"
        rejectLabel="Cancelar"
        accept={handleConfirmDelete}
        reject={() => setConfirmState({ visible: false, row: null })}
        style={{ minWidth: 400 }}
      />
      <DataTable
        value={empresas}
        loading={loading}
        paginator
        rows={20}
        rowsPerPageOptions={[20, 40, 80, 100]}
        paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
        currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} empresas"
        size="small"
        showGridlines
        stripedRows
        globalFilter={globalFilter}
        emptyMessage="No hay empresas registradas."
        style={{
          cursor:
            permisos.puedeVer || permisos.puedeEditar ? "pointer" : "default",
          fontSize: getResponsiveFontSize(),
        }}
        header={
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 8,
              marginTop: 18,
            }}
          >
            <div style={{ flex: 2 }}>
              <h2>Empresas</h2>
            </div>
            <div style={{ flex: 1 }}>
              <Button
                label="Nueva Empresa"
                icon="pi pi-plus"
                className="p-button-success"
                size="small"
                raised
                disabled={!permisos.puedeCrear}
                onClick={() => {
                  setEmpresaEdit(null);
                  setModoEdicion(false);
                  setMostrarDialogo(true);
                }}
              />
            </div>
            <div style={{ flex: 3 }}>
              <span className="p-input-icon-left">
                <InputText
                  type="search"
                  onInput={(e) => setGlobalFilter(e.target.value)}
                  placeholder="Buscar Razon Social, Nombre Comercial, RUC..."
                  style={{ width: 300 }}
                />
              </span>
            </div>
          </div>
        }
        onRowClick={
          permisos.puedeVer || permisos.puedeEditar ? onRowClick : undefined
        }
        globalFilterFields={[
          "razonSocial",
          "nombreComercial",
          "ruc",
          "direccion",
          "telefono",
          "email",
          "cuentaDetraccion",
        ]}
      >
        <Column field="id" header="ID" sortable />
        <Column field="razonSocial" header="Razón Social" sortable />
        <Column field="nombreComercial" header="Nombre Comercial" sortable />
        <Column field="ruc" header="RUC" sortable />
        <Column field="telefono" header="Teléfono" sortable />
        <Column field="email" header="Email" sortable />
        <Column
          field="cesado"
          header="¿Cesada?"
          body={(rowData) => (rowData.cesado ? "Sí" : "No")}
          sortable
        />
        <Column
          header="Acciones"
          body={accionesTemplate}
          style={{ minWidth: 150, textAlign: "center" }}
        />
      </DataTable>
      <Dialog
        header={
          modoEdicion
            ? permisos.puedeEditar
              ? "Editar Empresa"
              : "Ver Empresa"
            : "Nueva Empresa"
        }
        visible={mostrarDialogo}
        style={{ width: 1300 }}
        modal
        onHide={() => setMostrarDialogo(false)}
        maximizable
        maximized={true}
      >
        {/*
          Se asegura que defaultValues siempre tenga empresaId, ya que el combo de personal lo requiere.
          En edición, mapea empresaEdit.id a empresaId. En alta, se puede definir empresaId si hay contexto padre.
        */}
        <EmpresaForm
          isEdit={modoEdicion}
          defaultValues={
            empresaEdit ? { ...empresaEdit, empresaId: empresaEdit.id } : {}
          }
          onSubmit={onSubmitForm}
          onCancel={() => setMostrarDialogo(false)}
          loading={formLoading}
          readOnly={modoEdicion && !permisos.puedeEditar}
        />
      </Dialog>
    </div>
  );
}
