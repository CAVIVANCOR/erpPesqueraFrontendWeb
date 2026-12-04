/**
 * Pantalla CRUD para gestión de Formas de Pago
 *
 * Características implementadas:
 * - Edición profesional por clic en fila (abre modal de edición)
 * - Botón eliminar visible solo para superusuario/admin (usuario?.esSuperUsuario || usuario?.esAdmin)
 * - Confirmación de borrado con ConfirmDialog visual rojo y mensajes claros
 * - Feedback visual con Toast para éxito/error
 * - Cumple regla transversal ERP Megui completa
 * - REGLA CRÍTICA: Solo el formulario graba, el componente padre solo maneja UI
 *
 * @author ERP Megui
 * @version 1.0.0
 */

import React, { useState, useEffect, useRef } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { ConfirmDialog } from "primereact/confirmdialog";
import { Tag } from "primereact/tag";
import { InputText } from "primereact/inputtext";
import { getFormasPago, eliminarFormaPago } from "../api/formaPago";
import { useAuthStore } from "../shared/stores/useAuthStore";
import { usePermissions } from "../hooks/usePermissions";
import FormaPagoForm from "../components/formaPago/FormaPagoForm";
import { getResponsiveFontSize } from "../utils/utils";

const FILTROS_INICIALES = { esCliente: null, esProveedor: null, esCredito: null, diasCredito: null, esFactoringCompras: null, activo: null };

const FormaPago = ({ ruta }) => {
  const [formasPago, setFormasPago] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [formaPagoSeleccionada, setFormaPagoSeleccionada] = useState(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [formaPagoAEliminar, setFormaPagoAEliminar] = useState(null);
  const toast = useRef(null);
  const { usuario } = useAuthStore();
  const permisos = usePermissions(ruta);
  const [globalFilter, setGlobalFilter] = useState("");
  const [filtrosColumna, setFiltrosColumna] = useState(FILTROS_INICIALES);

  // Verificar acceso al módulo
  if (!permisos.tieneAcceso || !permisos.puedeVer) {
    return (
      <div className="p-4">
        <h2>Sin Acceso</h2>
        <p>No tiene permisos para acceder a este módulo.</p>
      </div>
    );
  }

  const readOnly = !permisos.puedeEditar && !permisos.puedeCrear;

  useEffect(() => {
    cargarFormasPago();
  }, []);

  const cargarFormasPago = async () => {
    try {
      setLoading(true);
      const data = await getFormasPago();
      setFormasPago(data);
    } catch (error) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al cargar las formas de pago",
        life: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const abrirDialogoNuevo = () => {
    setFormaPagoSeleccionada(null);
    setDialogVisible(true);
  };

  const abrirDialogoEdicion = (formaPago) => {
    setFormaPagoSeleccionada(formaPago);
    setDialogVisible(true);
  };

  const cerrarDialogo = () => {
    setDialogVisible(false);
    setFormaPagoSeleccionada(null);
  };

  const onGuardarExitoso = () => {
    toast.current.show({
      severity: "success",
      summary: "Éxito",
      detail: formaPagoSeleccionada
        ? "Forma de pago actualizada correctamente"
        : "Forma de pago creada correctamente",
      life: 3000,
    });

    cargarFormasPago();
    cerrarDialogo();
  };

  const confirmarEliminacion = (formaPago) => {
    setFormaPagoAEliminar(formaPago);
    setConfirmVisible(true);
  };

  const eliminarFormaPagoConfirmado = async () => {
    try {
      setLoading(true);
      await eliminarFormaPago(formaPagoAEliminar.id);
      toast.current.show({
        severity: "success",
        summary: "Éxito",
        detail: "Forma de pago eliminada correctamente",
        life: 3000,
      });
      cargarFormasPago();
    } catch (error) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al eliminar la forma de pago",
        life: 3000,
      });
    } finally {
      setLoading(false);
      setConfirmVisible(false);
      setFormaPagoAEliminar(null);
    }
  };

  // Template para mostrar estado activo/inactivo
  const estadoTemplate = (rowData) => {
    return (
      <Tag
        value={rowData.activo ? "Activo" : "Inactivo"}
        severity={rowData.activo ? "success" : "danger"}
      />
    );
  };

  // Template para mostrar si aplica para clientes
  const clienteTemplate = (rowData) => {
    return (
      <Tag
        value={rowData.esCliente ? "Sí" : "No"}
        severity={rowData.esCliente ? "info" : "secondary"}
      />
    );
  };


  // Template para mostrar si aplica para proveedores
  const proveedorTemplate = (rowData) => {
    return (
      <Tag
        value={rowData.esProveedor ? "Sí" : "No"}
        severity={rowData.esProveedor ? "warning" : "secondary"}
      />
    );
  };

  // Condición de pago: contado o crédito, y si la compra fue cedida a una entidad financiera (factoring)
  const condicionTemplate = (rowData) => (
    <Tag value={rowData.esCredito ? "CRÉDITO" : "CONTADO"} severity={rowData.esCredito ? "warning" : "success"} />
  );
  const diasCreditoTemplate = (rowData) => (rowData.esCredito && rowData.diasCredito ? `${rowData.diasCredito} días` : "-");
  const factoringTemplate = (rowData) => (
    <Tag value={rowData.esFactoringCompras ? "Sí" : "No"} severity={rowData.esFactoringCompras ? "info" : "secondary"} />
  );

  // Template para acciones (editar/eliminar)
  const accionesTemplate = (rowData) => {
    return (
      <div className="flex gap-2">
        <Button
          icon="pi pi-pencil"
          className="p-button-text p-button-info"
          onClick={(e) => {
            e.stopPropagation();
            abrirDialogoEdicion(rowData);
          }}
          tooltip="Editar"
          tooltipOptions={{ position: "top" }}
        />
        {(usuario?.esSuperUsuario || usuario?.esAdmin) && (
          <Button
            icon="pi pi-trash"
            className="p-button-text p-button-danger"
            onClick={(e) => {
              e.stopPropagation();
              confirmarEliminacion(rowData);
            }}
            tooltip="Eliminar"
          />
        )}
      </div>
    );
  };

  // Filtros de la lista: cada uno aplica sobre la columna del mismo nombre (null = Todos)
  // Valor de una fila para un filtro: booleano para los indicadores, número (o null) para los días de crédito
  const valorDeFila = (fila, campo) => (campo === "diasCredito" ? (fila.diasCredito ?? null) : Boolean(fila[campo]));
  const cumpleFiltros = (fila, excluirCampo = null) =>
    Object.entries(filtrosColumna).every(([campo, valor]) => campo === excluirCampo || valor === null || valorDeFila(fila, campo) === valor);
  const formasPagoFiltradas = formasPago.filter((f) => cumpleFiltros(f));
  const cambiarFiltro = (campo, valor) => setFiltrosColumna((previo) => ({ ...previo, [campo]: valor }));

  // Filtros DINÁMICOS: las opciones de cada botón salen de los datos que se están mostrando (aplicando los demás filtros) y no de una lista fija,
  // así nunca ofrecen un valor que dejaría la tabla vacía. Cada opción muestra cuántas filas tiene.
  const filtroDinamico = (campo, icono, etiquetas) => {
    const filasBase = formasPago.filter((f) => cumpleFiltros(f, campo));
    const conteos = new Map();
    filasBase.forEach((f) => {
      const v = valorDeFila(f, campo);
      if (v !== null) conteos.set(v, (conteos.get(v) || 0) + 1);
    });
    const valores = [...conteos.keys()].sort((a, b) => (typeof a === "boolean" ? Number(a) - Number(b) : a - b));
    const actual = filtrosColumna[campo];
    // Ciclo: Todos -> cada valor presente -> Todos (si el valor actual ya no existe en los datos, vuelve a Todos)
    const opciones = [null, ...valores];
    const siguiente = opciones[(opciones.indexOf(actual) + 1) % opciones.length];
    const etiqueta = actual === null ? etiquetas.todos : etiquetas.valor(actual);
    const total = actual === null ? filasBase.length : conteos.get(actual) || 0;
    return (
      <Button
        label={`${etiqueta} (${total})`}
        icon={icono}
        size="small"
        severity={actual === null ? "secondary" : etiquetas.severidad(actual)}
        onClick={() => cambiarFiltro(campo, siguiente)}
        disabled={valores.length === 0 && actual === null}
        tooltip="Click para cambiar el filtro"
      />
    );
  };
  const etiquetasBooleanas = (todos, no, si) => ({
    todos,
    valor: (v) => (v ? si : no),
    severidad: (v) => (v ? "success" : "warning"),
  });

  return (
    <div className="p-4">
      <Toast ref={toast} />
      <DataTable
        value={formasPagoFiltradas}
        loading={loading}
        paginator
        rows={10}
        rowsPerPageOptions={[5, 10, 25, 50]}
        onRowClick={(e) => abrirDialogoEdicion(e.data)}
        selectionMode="single"
        className="p-datatable-hover cursor-pointer"
        emptyMessage="No se encontraron formas de pago"
        globalFilter={globalFilter}
        header={
          <div className="flex align-items-end gap-2 flex-wrap">
            <h2>Gestión de Formas de Pago</h2>
            <Button
              label="Nuevo"
              icon="pi pi-plus"
              size="small"
              raised
              tooltip="Nueva Forma de Pago"
              outlined
              className="p-button-success"
              onClick={abrirDialogoNuevo}
              disabled={!permisos.puedeCrear}
            />
            <span className="p-input-icon-left">
              <InputText
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder="Buscar formas de pago..."
                style={{ width: "300px" }}
              />
            </span>
            {filtroDinamico("esCliente", "pi pi-user", etiquetasBooleanas("Clientes: todos", "No es para clientes", "Para clientes"))}
            {filtroDinamico("esProveedor", "pi pi-truck", etiquetasBooleanas("Proveedores: todos", "No es para proveedores", "Para proveedores"))}
            {filtroDinamico("esCredito", "pi pi-wallet", etiquetasBooleanas("Condición: todas", "Contado", "Crédito"))}
            {filtroDinamico("diasCredito", "pi pi-calendar", { todos: "Todos los días", valor: (v) => `${v} días`, severidad: () => "info" })}
            {filtroDinamico("esFactoringCompras", "pi pi-building-columns", etiquetasBooleanas("Factoring: todos", "Sin factoring", "Con factoring"))}
            {filtroDinamico("activo", "pi pi-check-circle", etiquetasBooleanas("Estado: todos", "Inactivas", "Activas"))}
            <Button
              icon="pi pi-filter-slash"
              className="p-button-text"
              tooltip="Limpiar filtros"
              onClick={() => {
                setFiltrosColumna(FILTROS_INICIALES);
                setGlobalFilter("");
              }}
            />
          </div>
        }
        scrollable
        scrollHeight="600px"
        style={{ cursor: "pointer", fontSize: getResponsiveFontSize() }}
      >
        <Column field="id" header="ID" sortable />
        <Column field="nombre" header="Nombre" sortable />
        <Column field="descripcion" header="Descripción" sortable />
        <Column
          field="descripcionIngles"
          header="Descripcion (En Ingles)"
          sortable
          body={(rowData) => (
            <span style={{ fontWeight: 'bold', fontStyle: 'italic', color: '#1e4902' }}>
              {rowData.descripcionIngles}
            </span>
          )}
        />
        <Column field="esCliente" header="Para Clientes" body={clienteTemplate} sortable />
        <Column field="esProveedor" header="Para Proveedores" body={proveedorTemplate} sortable />
        <Column field="esCredito" header="Condición" body={condicionTemplate} sortable />
        <Column field="diasCredito" header="Días de crédito" body={diasCreditoTemplate} sortable />
        <Column field="esFactoringCompras" header="Factoring compras" body={factoringTemplate} sortable />
        <Column field="activo" header="Estado" body={estadoTemplate} sortable />
        <Column
          body={accionesTemplate}
          header="Acciones"
          style={{ width: "8rem" }}
        />
      </DataTable>

      {/* Dialog para crear/editar forma de pago */}
      <Dialog
        visible={dialogVisible}
        style={{ width: "600px" }}
        header={formaPagoSeleccionada ? "Editar Forma de Pago" : "Nueva Forma de Pago"}
        modal
        className="p-fluid"
        onHide={cerrarDialogo}
      >
        <FormaPagoForm
          formaPago={formaPagoSeleccionada}
          onGuardar={onGuardarExitoso}
          onCancelar={cerrarDialogo}
          readOnly={readOnly}
        />
      </Dialog>

      {/* ConfirmDialog para eliminación */}
      <ConfirmDialog
        visible={confirmVisible}
        onHide={() => setConfirmVisible(false)}
        message={`¿Está seguro de eliminar la forma de pago "${formaPagoAEliminar?.nombre}"?`}
        header="Confirmar Eliminación"
        icon="pi pi-exclamation-triangle"
        acceptClassName="p-button-danger"
        accept={eliminarFormaPagoConfirmado}
        reject={() => {
          setConfirmVisible(false);
          setFormaPagoAEliminar(null);
        }}
      />
    </div>
  );
};

export default FormaPago;
