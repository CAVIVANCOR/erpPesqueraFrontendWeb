// src/pages/ConceptoMovAlmacen.jsx
// Pantalla CRUD profesional para ConceptoMovAlmacen. Cumple la regla transversal ERP Megui.
import React, { useRef, useState, useEffect } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { ConfirmDialog } from "primereact/confirmdialog";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import EmpresaSelector from "../components/common/EmpresaSelector";
import ConceptoMovAlmacenForm from "../components/conceptoMovAlmacen/ConceptoMovAlmacenForm";
import {
  getConceptosMovAlmacen,
  crearConceptoMovAlmacen,
  actualizarConceptoMovAlmacen,
  eliminarConceptoMovAlmacen,
} from "../api/conceptoMovAlmacen";
import { getTiposConcepto } from "../api/tipoConcepto";
import { getTiposMovimientoAlmacen } from "../api/tipoMovimientoAlmacen";
import { getTiposAlmacen } from "../api/tipoAlmacen";
import { getAlmacenes } from "../api/almacen";
import { getEmpresas } from "../api/empresa";
import { getEntidadesComerciales } from "../api/entidadComercial";
import { useAuthStore } from "../shared/stores/useAuthStore";
import { usePermissions } from "../hooks/usePermissions";
import { getResponsiveFontSize } from "../utils/utils";

// Desplegable de filtro: con buscador y botón de limpiar; sus opciones son las que existen en los datos (con su cantidad de conceptos)
const FiltroDropdown = ({ id, etiqueta, value, onChange, opciones }) => (
  <div style={{ flex: 1, minWidth: 150 }}>
    <label htmlFor={id} style={{ display: "block", marginBottom: "0.5rem", fontWeight: "bold" }}>{etiqueta}</label>
    <Dropdown id={id} value={value} options={opciones} onChange={(e) => onChange(e.value)} optionLabel="label" optionValue="value" placeholder="Todos" filter showClear emptyMessage="Sin datos" style={{ width: "100%" }} />
  </div>
);

const normalizar = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Pantalla profesional para gestión de Conceptos de Movimiento de Almacén.
 * Cumple la regla transversal ERP Megui:
 * - Edición profesional por clic en fila (abre modal).
 * - Botón de eliminar solo visible para superusuario o admin (usuario?.esSuperUsuario || usuario?.esAdmin), usando useAuthStore.
 * - Confirmación de borrado con ConfirmDialog visual rojo.
 * - Feedback visual con Toast.
 * - Documentación de la regla en el encabezado.
 */
export default function ConceptoMovAlmacen({ ruta }) {
  const { usuario } = useAuthStore();
  const permisos = usePermissions(ruta);

  if (!permisos.tieneAcceso || !permisos.puedeVer) {
    return <div className="p-4"><h2>Sin Acceso</h2><p>No tiene permisos para acceder a este módulo.</p></div>;
  }
  const toast = useRef(null);
  const readOnly = !permisos.puedeEditar && !permisos.puedeCrear;
  const [items, setItems] = useState([]);
  const [tiposConcepto, setTiposConcepto] = useState([]);
  const [tiposMovimiento, setTiposMovimiento] = useState([]);
  const [tiposAlmacen, setTiposAlmacen] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [entidadesComerciales, setEntidadesComerciales] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(null);
  const [empresaAutoDetectada, setEmpresaAutoDetectada] = useState(false); // Rastrear si empresa fue auto-detectada
  const [tipoConceptoSeleccionado, setTipoConceptoSeleccionado] = useState(null);
  const [tipoMovimientoSeleccionado, setTipoMovimientoSeleccionado] = useState(null);
  const [tipoAlmacenSeleccionado, setTipoAlmacenSeleccionado] = useState(null);
  const [almacenOrigenSeleccionado, setAlmacenOrigenSeleccionado] = useState(null);
  const [almacenDestinoSeleccionado, setAlmacenDestinoSeleccionado] = useState(null);
  const [filtroCustodia, setFiltroCustodia] = useState('todos'); // 'todos', 'si', 'no'
  const [filtroActivo, setFiltroActivo] = useState('todos'); // 'todos', 'si', 'no'
  const [centroSeleccionado, setCentroSeleccionado] = useState(null);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [
        conceptosData,
        tiposConceptoData,
        tiposMovimientoData,
        tiposAlmacenData,
        almacenesData,
        empresasData,
        entidadesData,
      ] = await Promise.all([
        getConceptosMovAlmacen(),
        getTiposConcepto(),
        getTiposMovimientoAlmacen(),
        getTiposAlmacen(),
        getAlmacenes(),
        getEmpresas(),
        getEntidadesComerciales(),
      ]);
      setItems(conceptosData);
      setTiposConcepto(tiposConceptoData);
      setTiposMovimiento(tiposMovimientoData);
      setTiposAlmacen(tiposAlmacenData);
      setAlmacenes(almacenesData);
      setEmpresas(empresasData);
      setEntidadesComerciales(entidadesData);
    } catch (err) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudo cargar los datos.",
      });
    }
    setLoading(false);
  };

  // Filtrar almacenes por empresa seleccionada
  const almacenesFiltrados = React.useMemo(() => {
    if (!empresaSeleccionada) return almacenes;
    return almacenes.filter(almacen => {
      return almacen.centroAlmacen && Number(almacen.centroAlmacen.empresaId) === Number(empresaSeleccionada);
    });
  }, [almacenes, empresaSeleccionada]);

  // Filtros en cascada: cada desplegable ofrece SOLO los valores que existen en los conceptos que cumplen los demás filtros (con su cantidad), de modo que
  // ninguna combinación devuelve una lista vacía. El valor ya elegido se conserva siempre en su lista.
  const { conceptosFiltrados, opciones } = React.useMemo(() => {
    const almacenPorId = new Map(almacenes.map((a) => [Number(a.id), a]));
    const extremos = (c) => [c.almacenOrigenId, c.almacenDestinoId].filter(Boolean).map(Number);
    const empresasDe = (c) => extremos(c).map((id) => Number(almacenPorId.get(id)?.centroAlmacen?.empresaId)).filter(Boolean);
    const centrosDe = (c) => [...new Set(extremos(c).map((id) => Number(almacenPorId.get(id)?.centroAlmacenId)).filter(Boolean))];
    const texto = normalizar(busqueda).trim();
    const aplicar = (omitir) =>
      items.filter((c) => {
        if (omitir !== "empresa" && empresaSeleccionada && !empresasDe(c).includes(Number(empresaSeleccionada))) return false;
        if (omitir !== "centro" && centroSeleccionado && !centrosDe(c).includes(Number(centroSeleccionado))) return false;
        if (omitir !== "tipoConcepto" && tipoConceptoSeleccionado && Number(c.tipoConceptoId) !== Number(tipoConceptoSeleccionado)) return false;
        if (omitir !== "tipoMovimiento" && tipoMovimientoSeleccionado && Number(c.tipoMovimientoId) !== Number(tipoMovimientoSeleccionado)) return false;
        if (omitir !== "tipoAlmacen" && tipoAlmacenSeleccionado && Number(c.tipoAlmacenId) !== Number(tipoAlmacenSeleccionado)) return false;
        if (omitir !== "origen" && almacenOrigenSeleccionado && Number(c.almacenOrigenId) !== Number(almacenOrigenSeleccionado)) return false;
        if (omitir !== "destino" && almacenDestinoSeleccionado && Number(c.almacenDestinoId) !== Number(almacenDestinoSeleccionado)) return false;
        if (filtroCustodia !== "todos" && (filtroCustodia === "si") !== (c.esCustodia === true)) return false;
        if (filtroActivo !== "todos" && (filtroActivo === "si") !== (c.activo === true)) return false;
        if (texto && !normalizar(`${c.descripcion || ""} ${c.descripcionArmada || ""}`).includes(texto)) return false;
        return true;
      });
    const opcionesDe = (omitir, claves, nombreDe, seleccionado) => {
      const conteo = new Map();
      aplicar(omitir).forEach((c) => claves(c).forEach((k) => conteo.set(Number(k), (conteo.get(Number(k)) || 0) + 1)));
      if (seleccionado && !conteo.has(Number(seleccionado))) conteo.set(Number(seleccionado), 0);
      return [...conteo.entries()].map(([id, n]) => ({ value: id, label: `${nombreDe(id)} (${n})` })).sort((a, b) => a.label.localeCompare(b.label));
    };
    const nombreTipo = (lista) => (id) => lista.find((t) => Number(t.id) === Number(id))?.nombre || `#${id}`;
    const nombreAlmacen = (id) => almacenPorId.get(Number(id))?.nombre || `#${id}`;
    const nombreCentro = (id) => [...almacenPorId.values()].find((a) => Number(a.centroAlmacenId) === Number(id))?.centroAlmacen?.nombre || `#${id}`;
    const unico = (valor) => (valor ? [valor] : []);
    return {
      conceptosFiltrados: aplicar(null),
      opciones: {
        centro: opcionesDe("centro", centrosDe, nombreCentro, centroSeleccionado),
        tipoConcepto: opcionesDe("tipoConcepto", (c) => unico(c.tipoConceptoId), nombreTipo(tiposConcepto), tipoConceptoSeleccionado),
        tipoMovimiento: opcionesDe("tipoMovimiento", (c) => unico(c.tipoMovimientoId), nombreTipo(tiposMovimiento), tipoMovimientoSeleccionado),
        tipoAlmacen: opcionesDe("tipoAlmacen", (c) => unico(c.tipoAlmacenId), nombreTipo(tiposAlmacen), tipoAlmacenSeleccionado),
        origen: opcionesDe("origen", (c) => unico(c.almacenOrigenId), nombreAlmacen, almacenOrigenSeleccionado),
        destino: opcionesDe("destino", (c) => unico(c.almacenDestinoId), nombreAlmacen, almacenDestinoSeleccionado),
      },
    };
  }, [items, almacenes, tiposConcepto, tiposMovimiento, tiposAlmacen, empresaSeleccionada, centroSeleccionado, tipoConceptoSeleccionado, tipoMovimientoSeleccionado, tipoAlmacenSeleccionado, almacenOrigenSeleccionado, almacenDestinoSeleccionado, filtroCustodia, filtroActivo, busqueda]);

  const limpiarFiltros = () => {
    setEmpresaSeleccionada(null);
    setTipoConceptoSeleccionado(null);
    setTipoMovimientoSeleccionado(null);
    setTipoAlmacenSeleccionado(null);
    setAlmacenOrigenSeleccionado(null);
    setAlmacenDestinoSeleccionado(null);
    setFiltroCustodia('todos');
    setFiltroActivo('todos');
    setCentroSeleccionado(null);
    setBusqueda('');
  };

  const handleEdit = (rowData) => {
    // Detectar automáticamente la empresa del almacén origen o destino SOLO si no hay empresa seleccionada
    if (!empresaSeleccionada) {
      let empresaId = null;
      if (rowData.almacenOrigenId) {
        const almacen = almacenes.find(a => Number(a.id) === Number(rowData.almacenOrigenId));
        if (almacen && almacen.centroAlmacen) {
          empresaId = almacen.centroAlmacen.empresaId;
        }
      }
      if (!empresaId && rowData.almacenDestinoId) {
        const almacen = almacenes.find(a => Number(a.id) === Number(rowData.almacenDestinoId));
        if (almacen && almacen.centroAlmacen) {
          empresaId = almacen.centroAlmacen.empresaId;
        }
      }
      if (empresaId) {
        setEmpresaSeleccionada(empresaId);
        setEmpresaAutoDetectada(true); // Marcar como auto-detectada
      }
    }
    setEditing(rowData);
    setShowDialog(true);
  };

  const handleDelete = async (rowData) => {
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

    // Usar confirmDialog de PrimeReact
    const { confirmDialog } = await import("primereact/confirmdialog");
    confirmDialog({
      message: `¿Está seguro de eliminar el concepto "${rowData.descripcion}"?`,
      header: "Confirmar Eliminación",
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Sí",
      rejectLabel: "No",
      accept: async () => {
        setLoading(true);
        try {
          await eliminarConceptoMovAlmacen(rowData.id);
          toast.current.show({
            severity: "success",
            summary: "Éxito",
            detail: "Concepto de movimiento eliminado correctamente.",
          });
          cargarDatos();
        } catch (err) {
          toast.current.show({
            severity: "error",
            summary: "Error",
            detail:
              err.response?.data?.mensaje ||
              err.response?.data?.message ||
              "Error al eliminar.",
          });
        }
        setLoading(false);
      },
    });
  };

  const handleFormSubmit = async (data) => {
    setLoading(true);
    try {
      if (editing && editing.id) {
        await actualizarConceptoMovAlmacen(editing.id, data);
        toast.current.show({
          severity: "success",
          summary: "Actualizado",
          detail: "Concepto de movimiento actualizado.",
        });
      } else {
        await crearConceptoMovAlmacen(data);
        toast.current.show({
          severity: "success",
          summary: "Creado",
          detail: "Concepto de movimiento creado.",
        });
      }
      setShowDialog(false);
      setEditing(null);
      // Solo limpiar empresa si fue auto-detectada, no si el usuario la seleccionó manualmente
      if (empresaAutoDetectada) {
        setEmpresaSeleccionada(null);
        setEmpresaAutoDetectada(false);
      }
      cargarDatos();
    } catch (err) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail:
          err.response?.data?.mensaje ||
          err.response?.data?.message ||
          "No se pudo guardar.",
      });
    }
    setLoading(false);
  };

  const handleAdd = () => {
    if (!empresaSeleccionada) {
      toast.current.show({
        severity: "warn",
        summary: "Advertencia",
        detail: "Debe seleccionar una empresa primero.",
      });
      return;
    }
    setEditing(null);
    setShowDialog(true);
  };

  const tipoConceptoNombre = (rowData) => {
    const tipo = tiposConcepto.find(
      (t) => Number(t.id) === Number(rowData.tipoConceptoId)
    );
    return tipo ? tipo.nombre : "-";
  };

  const tipoMovimientoNombre = (rowData) => {
    const tipo = tiposMovimiento.find(
      (t) => Number(t.id) === Number(rowData.tipoMovimientoId)
    );
    return tipo ? tipo.nombre : "-";
  };

  const tipoAlmacenNombre = (rowData) => {
    const tipo = tiposAlmacen.find(
      (t) => Number(t.id) === Number(rowData.tipoAlmacenId)
    );
    return tipo ? tipo.nombre : "-";
  };

  const almacenOrigenNombre = (rowData) => {
    if (!rowData.almacenOrigenId) return "-";
    const almacen = almacenes.find(
      (a) => Number(a.id) === Number(rowData.almacenOrigenId)
    );
    return almacen ? almacen.nombre : "-";
  };

  const almacenDestinoNombre = (rowData) => {
    if (!rowData.almacenDestinoId) return "-";
    const almacen = almacenes.find(
      (a) => Number(a.id) === Number(rowData.almacenDestinoId)
    );
    return almacen ? almacen.nombre : "-";
  };

  const booleanTemplate = (rowData, field) => {
    return rowData[field] ? (
      <i className="pi pi-check" style={{ color: "green" }} />
    ) : (
      <i className="pi pi-times" style={{ color: "red" }} />
    );
  };

  const actionBody = (rowData) => {
    return (
      <div style={{ display: "flex", gap: "0.1rem", justifyContent: "center" }}>
        <Button
          icon="pi pi-pencil"
          className="p-button-rounded p-button-text"
          onClick={(e) => {
            e.stopPropagation();
            handleEdit(rowData);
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
        value={conceptosFiltrados}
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
        onRowClick={(e) => handleEdit(e.data)}
        style={{ cursor: "pointer", fontSize: getResponsiveFontSize() }}
        sortField="id"
        sortOrder={-1}
        header={
          <div>
            <div
              style={{
                alignItems: "center",
                display: "flex",
                gap: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <div style={{ flex: 2 }}>
                <h1>Conceptos de Movimiento de Almacén</h1>
              </div>
              <div style={{ flex: 3 }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "bold" }}>Empresa:</label>
                <EmpresaSelector empresaId={empresaSeleccionada} onEmpresaChange={setEmpresaSeleccionada} permitirLimpiar />
              </div>
              <div style={{ flex: 3 }}>
                <label htmlFor="busquedaDescripcion" style={{ display: "block", marginBottom: "0.5rem", fontWeight: "bold" }}>Buscar por descripción:</label>
                <InputText id="busquedaDescripcion" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Ej.: compra, producción, devolución..." style={{ width: "100%" }} />
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                <Button
                  label="Nuevo"
                  icon="pi pi-plus"
                  onClick={handleAdd}
                  disabled={!empresaSeleccionada || !permisos.puedeCrear}
                  style={{ marginTop: "1.8rem" }}
                />
              </div>
            </div>
            <div
              style={{
                alignItems: "end",
                display: "flex",
                gap: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <FiltroDropdown id="centroFilter" etiqueta="Centro de Almacén:" value={centroSeleccionado} onChange={setCentroSeleccionado} opciones={opciones.centro} />
              <FiltroDropdown id="tipoConceptoFilter" etiqueta="Tipo Concepto:" value={tipoConceptoSeleccionado} onChange={setTipoConceptoSeleccionado} opciones={opciones.tipoConcepto} />
              <FiltroDropdown id="tipoMovimientoFilter" etiqueta="Tipo Movimiento:" value={tipoMovimientoSeleccionado} onChange={setTipoMovimientoSeleccionado} opciones={opciones.tipoMovimiento} />
              <FiltroDropdown id="tipoAlmacenFilter" etiqueta="Tipo Almacén:" value={tipoAlmacenSeleccionado} onChange={setTipoAlmacenSeleccionado} opciones={opciones.tipoAlmacen} />
              <FiltroDropdown id="almacenOrigenFilter" etiqueta="Almacén Origen:" value={almacenOrigenSeleccionado} onChange={setAlmacenOrigenSeleccionado} opciones={opciones.origen} />
              <FiltroDropdown id="almacenDestinoFilter" etiqueta="Almacén Destino:" value={almacenDestinoSeleccionado} onChange={setAlmacenDestinoSeleccionado} opciones={opciones.destino} />
              <div style={{ flex: 1 }}>
                <label
                  style={{
                    display: "block",
                    marginBottom: "0.5rem",
                    fontWeight: "bold",
                  }}
                >
                  Custodia:
                </label>
                <Button
                  label={
                    filtroCustodia === 'todos' ? 'Todos' :
                    filtroCustodia === 'si' ? 'Sí' :
                    'No'
                  }
                  icon={
                    filtroCustodia === 'todos' ? 'pi pi-list' :
                    filtroCustodia === 'si' ? 'pi pi-check' :
                    'pi pi-times'
                  }
                  className={
                    filtroCustodia === 'todos' ? 'p-button-secondary' :
                    filtroCustodia === 'si' ? 'p-button-success' :
                    'p-button-danger'
                  }
                  onClick={() => {
                    if (filtroCustodia === 'todos') setFiltroCustodia('si');
                    else if (filtroCustodia === 'si') setFiltroCustodia('no');
                    else setFiltroCustodia('todos');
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
                    filtroActivo === 'todos' ? 'Todos' :
                    filtroActivo === 'si' ? 'Activos' :
                    'Inactivos'
                  }
                  icon={
                    filtroActivo === 'todos' ? 'pi pi-list' :
                    filtroActivo === 'si' ? 'pi pi-check' :
                    'pi pi-times'
                  }
                  className={
                    filtroActivo === 'todos' ? 'p-button-secondary' :
                    filtroActivo === 'si' ? 'p-button-success' :
                    'p-button-danger'
                  }
                  onClick={() => {
                    if (filtroActivo === 'todos') setFiltroActivo('si');
                    else if (filtroActivo === 'si') setFiltroActivo('no');
                    else setFiltroActivo('todos');
                  }}
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                <Button
                  label="Limpiar Filtros"
                  icon="pi pi-filter-slash"
                  className="p-button-outlined p-button-secondary"
                  onClick={limpiarFiltros}
                  style={{ width: "100%" }}
                />
              </div>
            </div>
          </div>
        }
      >
        <Column field="id" header="ID" style={{ width: 80 }} sortable />
        <Column
          field="descripcionArmada"
          header="Descripción Armada"
          style={{ minWidth: "200px" }}
          sortable
        />
        <Column
          field="tipoConceptoId"
          header="Tipo Concepto"
          body={tipoConceptoNombre}
          sortable
        />
        <Column
          field="tipoMovimientoId"
          header="Tipo Movimiento"
          body={tipoMovimientoNombre}
          sortable
        />
        <Column
          field="tipoAlmacenId"
          header="Tipo Almacén"
          body={tipoAlmacenNombre}
          sortable
        />
        <Column
          field="almacenOrigenId"
          header="Almacén Origen"
          body={almacenOrigenNombre}
          sortable
        />
        <Column
          field="llevaKardexOrigen"
          header="Kardex Origen"
          body={(rowData) => booleanTemplate(rowData, "llevaKardexOrigen")}
          style={{ width: 80, textAlign: "center" }}
          sortable
        />
        <Column
          field="almacenDestinoId"
          header="Almacén Destino"
          body={almacenDestinoNombre}
          sortable
        />
        <Column
          field="llevaKardexDestino"
          header="Kardex Destino"
          body={(rowData) => booleanTemplate(rowData, "llevaKardexDestino")}
          style={{ width: 80, textAlign: "center" }}
          sortable
        />
        <Column
          field="esCustodia"
          header="Custodia"
          body={(rowData) => booleanTemplate(rowData, "esCustodia")}
          style={{ width: 80, textAlign: "center" }}
          sortable
        />
        <Column
          body={actionBody}
          header="Acciones"
          style={{ width: 100, textAlign: "center" }}
        />
      </DataTable>
      <Dialog
        header={
          editing
            ? "Editar Concepto de Movimiento"
            : "Nuevo Concepto de Movimiento"
        }
        visible={showDialog}
        style={{ width: 700 }}
        onHide={() => setShowDialog(false)}
        modal
      >
        <ConceptoMovAlmacenForm
          isEdit={!!editing}
          defaultValues={editing || {}}
          tiposConcepto={tiposConcepto}
          tiposMovimiento={tiposMovimiento}
          tiposAlmacen={tiposAlmacen}
          almacenes={almacenes}
          empresaId={empresaSeleccionada}
          onSubmit={handleFormSubmit}
          onCancel={() => setShowDialog(false)}
          loading={loading}
          readOnly={readOnly}
        />
      </Dialog>
    </div>
  );
}
