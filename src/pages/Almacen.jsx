import React, { useState, useEffect, useRef } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import EmpresaSelector from "../components/common/EmpresaSelector";
import AlmacenForm from "../components/almacen/AlmacenForm";
import {
  getAlmacenes,
  crearAlmacen,
  actualizarAlmacen,
  eliminarAlmacen,
} from "../api/almacen";
import { getCentrosAlmacen } from "../api/centrosAlmacen";
import { getTiposAlmacenamiento } from "../api/tipoAlmacenamiento";
import { getTiposAlmacen } from "../api/tipoAlmacen";
import { getEmpresas } from "../api/empresa";
import { useAuthStore } from "../shared/stores/useAuthStore";
import { usePermissions } from "../hooks/usePermissions";
import { getResponsiveFontSize } from "../utils/utils";
import { Navigate } from "react-router-dom";
import { mensajeDeError } from "../utils/mensajeError";

// Desplegable de filtro: con buscador y botón de limpiar; sus opciones son las que existen en los datos (con su cantidad de almacenes)
const FiltroDropdown = ({ id, etiqueta, value, onChange, opciones }) => (
  <div style={{ flex: 1, minWidth: 150 }}>
    <label htmlFor={id} style={{ display: "block", marginBottom: "0.5rem", fontWeight: "bold" }}>{etiqueta}</label>
    <Dropdown id={id} value={value} options={opciones} onChange={(e) => onChange(e.value)} optionLabel="label" optionValue="value" placeholder="Todos" filter showClear emptyMessage="Sin datos" style={{ width: "100%" }} />
  </div>
);

const normalizar = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Página CRUD para Almacen
 * Cumple la regla transversal ERP Megui.
 * Documentado en español.
 */
export default function Almacen({ ruta }) {
  const { usuario } = useAuthStore();
  const permisos = usePermissions(ruta);
  const toast = useRef(null);

  if (!permisos.tieneAcceso || !permisos.puedeVer) {
    return <Navigate to="/sin-acceso" replace />;
  }

  const readOnly = !permisos.puedeEditar && !permisos.puedeCrear;
  const [items, setItems] = useState([]);
  const [centrosAlmacen, setCentrosAlmacen] = useState([]);
  const [tiposAlmacenamiento, setTiposAlmacenamiento] = useState([]);
  const [tiposAlmacen, setTiposAlmacen] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  // Almacén tomado como base al clonar: el formulario se abre como "nuevo" con sus datos, y al guardar se crea otro registro
  const [clonBase, setClonBase] = useState(null);
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(null);
  const [centroAlmacenSeleccionado, setCentroAlmacenSeleccionado] =
    useState(null);
  const [tipoAlmacenamientoSeleccionado, setTipoAlmacenamientoSeleccionado] =
    useState(null);
  const [tipoAlmacenSeleccionado, setTipoAlmacenSeleccionado] = useState(null);
  const [filtroKardex, setFiltroKardex] = useState("todos"); // 'todos', 'si', 'no'
  const [filtroActivo, setFiltroActivo] = useState("todos"); // 'todos', 'si', 'no'
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [
        almacenesData,
        centrosData,
        tiposAlmacenamientoData,
        tiposAlmacenData,
        empresasData,
      ] = await Promise.all([
        getAlmacenes(),
        getCentrosAlmacen(),
        getTiposAlmacenamiento(),
        getTiposAlmacen(),
        getEmpresas(),
      ]);
      setItems(almacenesData);
      setCentrosAlmacen(centrosData);
      setTiposAlmacenamiento(tiposAlmacenamientoData);
      setTiposAlmacen(tiposAlmacenData);
      setEmpresas(empresasData);
    } catch (err) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudo cargar los datos.",
      });
    }
    setLoading(false);
  };

  const handleNew = () => {
    if (!empresaSeleccionada) {
      toast.current.show({
        severity: "warn",
        summary: "Advertencia",
        detail: "Debe seleccionar una empresa primero.",
      });
      return;
    }
    setEditing(null);
    setClonBase(null);
    setShowDialog(true);
  };

  const handleClonar = (rowData) => {
    // Se copian solo los atributos del almacén; el id y las ubicaciones físicas no se heredan (el clon nace sin ubicaciones)
    const { nombre, descripcion, centroAlmacenId, tipoAlmacenamientoId, tipoAlmacenId, seLlevaKardex, esAlmacenExterno, esAlmacenPropioSede, esAlmacenProduccion, activo } = rowData;
    setEditing(null);
    setClonBase({
      nombre: `${nombre} (COPIA)`,
      descripcion,
      centroAlmacenId,
      tipoAlmacenamientoId,
      tipoAlmacenId,
      seLlevaKardex,
      esAlmacenExterno,
      esAlmacenPropioSede,
      esAlmacenProduccion,
      activo,
      empresaOrigenId: rowData.centroAlmacen?.empresaId,
      nombreOrigen: nombre,
    });
    setShowDialog(true);
  };

  // Filtros en cascada: cada desplegable ofrece SOLO los valores que existen en los almacenes que cumplen los demás filtros (con su cantidad), de modo que
  // ninguna combinación devuelve una lista vacía. El valor ya elegido se conserva siempre en su lista.
  const { almacenesFiltrados, opciones } = React.useMemo(() => {
    const texto = normalizar(busqueda).trim();
    const aplicar = (omitir) =>
      items.filter((a) => {
        if (omitir !== "empresa" && empresaSeleccionada && Number(a.centroAlmacen?.empresaId) !== Number(empresaSeleccionada)) return false;
        if (omitir !== "centro" && centroAlmacenSeleccionado && Number(a.centroAlmacenId) !== Number(centroAlmacenSeleccionado)) return false;
        if (omitir !== "tipoAlmacenamiento" && tipoAlmacenamientoSeleccionado && Number(a.tipoAlmacenamientoId) !== Number(tipoAlmacenamientoSeleccionado)) return false;
        if (omitir !== "tipoAlmacen" && tipoAlmacenSeleccionado && Number(a.tipoAlmacenId) !== Number(tipoAlmacenSeleccionado)) return false;
        if (filtroKardex !== "todos" && (filtroKardex === "si") !== (a.seLlevaKardex === true)) return false;
        if (filtroActivo !== "todos" && (filtroActivo === "si") !== (a.activo === true)) return false;
        if (texto && !normalizar(`${a.nombre || ""} ${a.descripcion || ""}`).includes(texto)) return false;
        return true;
      });
    const opcionesDe = (omitir, clave, nombreDe, seleccionado) => {
      const conteo = new Map();
      aplicar(omitir).forEach((a) => {
        const k = clave(a);
        if (k) conteo.set(Number(k), (conteo.get(Number(k)) || 0) + 1);
      });
      if (seleccionado && !conteo.has(Number(seleccionado))) conteo.set(Number(seleccionado), 0);
      return [...conteo.entries()].map(([id, n]) => ({ value: id, label: `${nombreDe(id)} (${n})` })).sort((x, y) => x.label.localeCompare(y.label));
    };
    const nombreTipo = (lista) => (id) => lista.find((t) => Number(t.id) === Number(id))?.nombre || `#${id}`;
    const nombreCentro = (id) => centrosAlmacen.find((c) => Number(c.id) === Number(id))?.nombre || items.find((a) => Number(a.centroAlmacenId) === Number(id))?.centroAlmacen?.nombre || `#${id}`;
    return {
      almacenesFiltrados: aplicar(null),
      opciones: {
        centro: opcionesDe("centro", (a) => a.centroAlmacenId, nombreCentro, centroAlmacenSeleccionado),
        tipoAlmacenamiento: opcionesDe("tipoAlmacenamiento", (a) => a.tipoAlmacenamientoId, nombreTipo(tiposAlmacenamiento), tipoAlmacenamientoSeleccionado),
        tipoAlmacen: opcionesDe("tipoAlmacen", (a) => a.tipoAlmacenId, nombreTipo(tiposAlmacen), tipoAlmacenSeleccionado),
      },
    };
  }, [items, centrosAlmacen, tiposAlmacenamiento, tiposAlmacen, empresaSeleccionada, centroAlmacenSeleccionado, tipoAlmacenamientoSeleccionado, tipoAlmacenSeleccionado, filtroKardex, filtroActivo, busqueda]);

  const limpiarFiltros = () => {
    setEmpresaSeleccionada(null);
    setCentroAlmacenSeleccionado(null);
    setTipoAlmacenamientoSeleccionado(null);
    setTipoAlmacenSeleccionado(null);
    setFiltroKardex("todos");
    setFiltroActivo("todos");
    setBusqueda("");
  };

  const handleEdit = (rowData) => {
    // Establecer automáticamente la empresa del centro de almacén
    if (rowData.centroAlmacen && rowData.centroAlmacen.empresaId) {
      setEmpresaSeleccionada(rowData.centroAlmacen.empresaId);
    }
    setEditing(rowData);
    setShowDialog(true);
  };

  const handleFormSubmit = async (data) => {
    setLoading(true);
    try {
      if (editing) {
        await actualizarAlmacen(editing.id, data);
        toast.current.show({
          severity: "success",
          summary: "Éxito",
          detail: "Almacén actualizado correctamente.",
        });
      } else {
        await crearAlmacen(data);
        toast.current.show({
          severity: "success",
          summary: "Éxito",
          detail: "Almacén creado correctamente.",
        });
      }
      setShowDialog(false);
      setClonBase(null);
      cargarDatos();
    } catch (err) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: mensajeDeError(err, "No se pudo guardar el almacén"),
        life: 9000,
      });
    }
    setLoading(false);
  };

  const handleDelete = (rowData) => {
    // Validar permisos
    const canDelete = usuario?.esSuperUsuario || usuario?.esAdmin;

    if (!canDelete) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail:
          "No tiene permisos para eliminar registros. Solo superusuarios y administradores pueden realizar esta acción.",
      });
      return;
    }

    confirmDialog({
      message: `¿Está seguro de eliminar el almacén "${rowData.nombre}"?`,
      header: "Confirmar Eliminación",
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Sí",
      rejectLabel: "No",
      accept: async () => {
        try {
          await eliminarAlmacen(rowData.id);
          toast.current.show({
            severity: "success",
            summary: "Éxito",
            detail: "Almacén eliminado correctamente.",
          });
          cargarDatos();
        } catch (err) {
          toast.current.show({
            severity: "error",
            summary: "Error",
            detail: mensajeDeError(err, "No se pudo eliminar el almacén"),
            life: 30000,
          });
        }
      },
    });
  };

  const booleanTemplate = (rowData, field) => {
    return rowData[field] ? (
      <i className="pi pi-check" style={{ color: "green" }} />
    ) : (
      <i className="pi pi-times" style={{ color: "red" }} />
    );
  };

  const centroNombre = (rowData) => rowData.centroAlmacen?.nombre || "-";
  const tipoAlmacenamientoNombre = (rowData) =>
    rowData.tipoAlmacenamiento?.nombre || "-";
  const tipoAlmacenNombre = (rowData) => rowData.tipoAlmacen?.nombre || "-";
  const empresaTemplate = (rowData) => {
    if (!rowData.centroAlmacen?.empresaId) return "-";
    const empresa = empresas.find(
      (e) => Number(e.id) === Number(rowData.centroAlmacen.empresaId),
    );
    return empresa ? empresa.razonSocial : "-";
  };

  const actionBody = (rowData) => {
    return (
      <div style={{ display: "flex", gap: "0.5rem", justifyContent: "center" }}>
        <Button
          icon="pi pi-pencil"
          className="p-button-rounded p-button-text"
          onClick={(e) => {
            e.stopPropagation();
            handleEdit(rowData);
          }}
        />
        <Button
          icon="pi pi-clone"
          tooltip="Clonar almacén"
          tooltipOptions={{ position: "top" }}
          className="p-button-rounded p-button-text p-button-secondary"
          disabled={!permisos.puedeCrear}
          onClick={(e) => {
            e.stopPropagation();
            handleClonar(rowData);
          }}
        />
        <Button
          icon="pi pi-trash"
          className="p-button-rounded p-button-danger p-button-text"
          onClick={(e) => {
            e.stopPropagation();
            handleDelete(rowData);
          }}
        />
      </div>
    );
  };

  return (
    <div className="p-4">
      <Toast ref={toast} />
      <ConfirmDialog />
      <DataTable
        value={almacenesFiltrados}
        loading={loading}
        dataKey="id"
        paginator
        size="small"
        showGridlines
        stripedRows
        rows={20}
        rowsPerPageOptions={[20, 40, 80, 160]}
        paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
        currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} almacenes"
        emptyMessage="No hay almacenes registrados"
        sortField="id"
        sortOrder={-1}
        onRowClick={(e) => handleEdit(e.data)}
        style={{ cursor: "pointer", fontSize: getResponsiveFontSize() }}
        header={
          <div>
            <div
              style={{
                display: "flex",
                gap: 10,
                alignItems: "end",
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <div style={{ flex: 2 }}>
                <h1>Almacenes</h1>
              </div>
              <div style={{ flex: 3 }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "bold" }}>Empresa:</label>
                <EmpresaSelector empresaId={empresaSeleccionada} onEmpresaChange={setEmpresaSeleccionada} permitirLimpiar />
              </div>
              <div style={{ flex: 3 }}>
                <label htmlFor="busquedaAlmacen" style={{ display: "block", marginBottom: "0.5rem", fontWeight: "bold" }}>Buscar por nombre o descripción:</label>
                <InputText id="busquedaAlmacen" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Ej.: materia prima, insumos, producto terminado..." style={{ width: "100%" }} />
              </div>
              <div style={{ flex: 1 }}>
                <Button
                  label="Nuevo"
                  icon="pi pi-plus"
                  onClick={handleNew}
                  disabled={!empresaSeleccionada || !permisos.puedeCrear}
                  style={{ marginTop: "1.8rem" }}
                />
              </div>
              <div style={{ flex: 2 }}>
                <Button
                  label="Limpiar Filtros"
                  icon="pi pi-filter-slash"
                  className="p-button-outlined p-button-secondary"
                  onClick={limpiarFiltros}
                  style={{ width: "100%" }}
                />
              </div>
            </div>
            <div
              style={{
                display: "flex",
                gap: 10,
                alignItems: "end",
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <FiltroDropdown id="centroFilter" etiqueta="Centro de Almacén:" value={centroAlmacenSeleccionado} onChange={setCentroAlmacenSeleccionado} opciones={opciones.centro} />
              <FiltroDropdown id="tipoAlmacenamientoFilter" etiqueta="Tipo Almacenamiento:" value={tipoAlmacenamientoSeleccionado} onChange={setTipoAlmacenamientoSeleccionado} opciones={opciones.tipoAlmacenamiento} />
              <FiltroDropdown id="tipoAlmacenFilter" etiqueta="Tipo Almacén:" value={tipoAlmacenSeleccionado} onChange={setTipoAlmacenSeleccionado} opciones={opciones.tipoAlmacen} />
              <div style={{ flex: 1 }}>
                <label
                  style={{
                    display: "block",
                    marginBottom: "0.5rem",
                    fontWeight: "bold",
                  }}
                >
                  Kardex:
                </label>
                <Button
                  label={
                    filtroKardex === "todos"
                      ? "Todos"
                      : filtroKardex === "si"
                        ? "Lleva Kardex"
                        : "No lleva Kardex"
                  }
                  icon={
                    filtroKardex === "todos"
                      ? "pi pi-list"
                      : filtroKardex === "si"
                        ? "pi pi-check"
                        : "pi pi-times"
                  }
                  className={
                    filtroKardex === "todos"
                      ? "p-button-secondary"
                      : filtroKardex === "si"
                        ? "p-button-success"
                        : "p-button-danger"
                  }
                  onClick={() => {
                    if (filtroKardex === "todos") setFiltroKardex("si");
                    else if (filtroKardex === "si") setFiltroKardex("no");
                    else setFiltroKardex("todos");
                  }}
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label
                  style={{
                    display: "block",
                    marginBottom: "0.5rem",
                    fontWeight: "bold",
                  }}
                >
                  Activo:
                </label>
                <Button
                  label={
                    filtroActivo === "todos"
                      ? "Todos"
                      : filtroActivo === "si"
                        ? "Activos"
                        : "Inactivos"
                  }
                  icon={
                    filtroActivo === "todos"
                      ? "pi pi-list"
                      : filtroActivo === "si"
                        ? "pi pi-check"
                        : "pi pi-times"
                  }
                  className={
                    filtroActivo === "todos"
                      ? "p-button-secondary"
                      : filtroActivo === "si"
                        ? "p-button-success"
                        : "p-button-danger"
                  }
                  onClick={() => {
                    if (filtroActivo === "todos") setFiltroActivo("si");
                    else if (filtroActivo === "si") setFiltroActivo("no");
                    else setFiltroActivo("todos");
                  }}
                  style={{ width: "100%" }}
                />
              </div>
            </div>
          </div>
        }
      >
        <Column field="id" header="ID" style={{ width: 80 }} sortable />
        <Column body={empresaTemplate} header="Empresa" sortable />
        <Column
          field="centroAlmacenId"
          header="Centro Almacén"
          body={centroNombre}
          sortable
        />
        <Column
          field="nombre"
          header="Almacen Nombre"
          sortable
          style={{ fontWeight: "bold" }}
        />
        <Column
          field="tipoAlmacenamientoId"
          header="Tipo Almacenamiento"
          body={tipoAlmacenamientoNombre}
          sortable
        />
        <Column
          field="tipoAlmacenId"
          header="Tipo Almacén"
          body={tipoAlmacenNombre}
          sortable
        />
        <Column
          field="seLlevaKardex"
          header="Lleva Kardex"
          body={(rowData) => booleanTemplate(rowData, "seLlevaKardex")}
          sortable
        />
        <Column
          field="activo"
          header="Activo"
          body={(rowData) => booleanTemplate(rowData, "activo")}
          sortable
        />
        <Column
          body={actionBody}
          header="Acciones"
          style={{ width: 170, textAlign: "center" }}
        />
      </DataTable>
      <Dialog
        header={editing ? "Editar Almacén" : clonBase ? `Clonar Almacén: ${clonBase.nombreOrigen}` : "Nuevo Almacén"}
        visible={showDialog}
        style={{ width: 700 }}
        onHide={() => {
          setShowDialog(false);
          setClonBase(null);
        }}
        modal
      >
        <AlmacenForm
          isEdit={!!editing}
          defaultValues={editing || clonBase || {}}
          centrosAlmacen={centrosAlmacen}
          tiposAlmacenamiento={tiposAlmacenamiento}
          tiposAlmacen={tiposAlmacen}
          empresaId={empresaSeleccionada || clonBase?.empresaOrigenId}
          onSubmit={handleFormSubmit}
          onCancel={() => {
            setShowDialog(false);
            setClonBase(null);
          }}
          loading={loading}
          readOnly={readOnly}
        />
      </Dialog>
    </div>
  );
}
