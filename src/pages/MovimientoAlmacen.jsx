// src/pages/MovimientoAlmacen.jsx
// Pantalla CRUD profesional para MovimientoAlmacen. Cumple la regla transversal ERP Megui.
import React, { useRef, useState, useEffect, useMemo } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { ConfirmDialog } from "primereact/confirmdialog";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { Tag } from "primereact/tag";
import MovimientoAlmacenForm from "../components/movimientoAlmacen/MovimientoAlmacenForm";
import OrdenCompraForm from "../components/ordenCompra/OrdenCompraForm";
import PreFacturaForm from "../components/preFactura/PreFacturaForm";
import ConsultaStockForm from "../components/common/ConsultaStockForm";
import {
  getMovimientosAlmacen,
  getMovimientoAlmacenPorId,
  crearMovimientoAlmacen,
  actualizarMovimientoAlmacen,
  eliminarMovimientoAlmacen,
  cerrarMovimientoAlmacen,
  anularMovimientoAlmacen,
  reactivarDocumentoAlmacen,
} from "../api/movimientoAlmacen";
import { generarKardex, regenerarKardexSAP } from "../api/generarKardex";
import RegenerarKardexMasivoDialog from "../components/movimientoAlmacen/RegenerarKardexMasivoDialog";
import { getEmpresas } from "../api/empresa";
import { getTiposDocumento } from "../api/tipoDocumento";
import { getEntidadesComerciales } from "../api/entidadComercial";
import { getConceptosMovAlmacen } from "../api/conceptoMovAlmacen";
import { getProductos } from "../api/producto";
import { getPersonal } from "../api/personal";
import { getEstadosMultiFuncion } from "../api/estadoMultiFuncion";
import { getCentrosCosto } from "../api/centroCosto";
import { getAllTipoMovEntregaRendir } from "../api/tipoMovEntregaRendir";
import { getMonedas } from "../api/moneda";
import { getUnidadesNegocio } from "../api/unidadNegocio";
import { getFormasPago } from "../api/formaPago";
import { getRequerimientosCompra } from "../api/requerimientoCompra";
import { getSeriesDoc } from "../api/serieDoc";
import { useAuthStore } from "../shared/stores/useAuthStore";
import { getResponsiveFontSize, formatearFecha } from "../utils/utils";
import { usePermissions } from "../hooks/usePermissions";
import ReemplazarProductoMasivoButton from "../components/common/ReemplazarProductoMasivoButton";
import UnidadNegocioFilter from "../components/common/UnidadNegocioFilter";
import { useUnidadNegocioFilter } from "../hooks/useUnidadNegocioFilter";
import { Navigate } from "react-router-dom";
import { getUbicacionesFisicas } from "../api/ubicacionFisica";
import EmpresaSelector from "../components/common/EmpresaSelector";

/**
 * Pantalla profesional para gestión de Movimientos de Almacén.
 * Cumple la regla transversal ERP Megui:
 * - Edición profesional por clic en fila (abre modal).
 * - Botón de eliminar solo visible para superusuario o admin (usuario?.esSuperUsuario || usuario?.esAdmin), usando useAuthStore.
 * - Confirmación de borrado con ConfirmDialog visual rojo.
 * - Feedback visual con Toast.
 * - Documentación de la regla en el encabezado.
 */
export default function MovimientoAlmacen({ ruta }) {
  const permisos = usePermissions(ruta);

  if (!permisos.tieneAcceso || !permisos.puedeVer) {
    return <Navigate to="/sin-acceso" replace />;
  }

  const toast = useRef(null);
  const [items, setItems] = useState([]);
  const [movimientosSeleccionados, setMovimientosSeleccionados] = useState([]);

  // Filtrado automático por Unidad de Negocio
  const { datosFiltrados: movimientosFiltrados } =
    useUnidadNegocioFilter(items);

  const [empresas, setEmpresas] = useState([]);
  const [tiposDocumento, setTiposDocumento] = useState([]);
  const [entidadesComerciales, setEntidadesComerciales] = useState([]);
  const [conceptosMovAlmacen, setConceptosMovAlmacen] = useState([]);
  const [productos, setProductos] = useState([]);
  const [personalOptions, setPersonalOptions] = useState([]);
  const [estadosMercaderia, setEstadosMercaderia] = useState([]);
  const [estadosCalidad, setEstadosCalidad] = useState([]);
  const [ubicacionesFisicas, setUbicacionesFisicas] = useState([]); // ← AGREGAR AQUÍ
  const [centrosCosto, setCentrosCosto] = useState([]);
  const [tiposMovimiento, setTiposMovimiento] = useState([]);
  const [monedas, setMonedas] = useState([]);
  const [unidadesNegocio, setUnidadesNegocio] = useState([]);
  const [formasPago, setFormasPago] = useState([]);
  const [requerimientos, setRequerimientos] = useState([]);
  const [seriesDoc, setSeriesDoc] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(null);
  const [showRegenerarKardex, setShowRegenerarKardex] = useState(false);
  const [empresaIdSelector, setEmpresaIdSelector] = useState(null);
  const [entidadComercialSeleccionada, setEntidadComercialSeleccionada] =
    useState(null);
  const [tipoDocumentoSeleccionado, setTipoDocumentoSeleccionado] =
    useState(null);
  const [fechaInicio, setFechaInicio] = useState(null);
  const [fechaFin, setFechaFin] = useState(null);
  const [esCustodiaSeleccionado, setEsCustodiaSeleccionado] = useState(null);
  const [conceptoMovAlmacenSeleccionado, setConceptoMovAlmacenSeleccionado] =
    useState(null);
  const [almacenOrigenSeleccionado, setAlmacenOrigenSeleccionado] =
    useState(null);
  const [almacenDestinoSeleccionado, setAlmacenDestinoSeleccionado] =
    useState(null);
  const [itemsFiltrados, setItemsFiltrados] = useState([]);
  const [showConsultaStock, setShowConsultaStock] = useState(false);
  const [showOrdenCompraDialog, setShowOrdenCompraDialog] = useState(false);
  const [ordenCompraOrigen, setOrdenCompraOrigen] = useState(null);
  const [showPreFacturaDialog, setShowPreFacturaDialog] = useState(false);
  const [preFacturaDestino, setPreFacturaDestino] = useState(null);
  const usuario = useAuthStore((state) => state.usuario);

  useEffect(() => {
    cargarDatos();
  }, []);

  // Aplica los filtros a una lista. `omitir` deja sin aplicar uno de ellos: así las opciones de cada desplegable salen de los movimientos
  // que cumplen TODOS LOS DEMÁS filtros (opciones dinámicas) y siempre se puede cambiar o quitar la selección actual.
  const aplicarFiltros = (lista, omitir = null) => {
    let filtrados = lista;
    if (empresaSeleccionada && omitir !== "empresa") {
      filtrados = filtrados.filter((item) => String(item.empresaId) === String(empresaSeleccionada));
    }
    if (entidadComercialSeleccionada && omitir !== "entidad") {
      filtrados = filtrados.filter((item) => String(item.entidadComercialId) === String(entidadComercialSeleccionada));
    }
    if (tipoDocumentoSeleccionado && omitir !== "tipoDocumento") {
      filtrados = filtrados.filter((item) => String(item.tipoDocumentoId) === String(tipoDocumentoSeleccionado));
    }
    if (fechaInicio) {
      const fechaIni = new Date(fechaInicio);
      fechaIni.setHours(0, 0, 0, 0);
      filtrados = filtrados.filter((item) => new Date(item.fechaDocumento) >= fechaIni);
    }
    if (fechaFin) {
      const fechaFinDia = new Date(fechaFin);
      fechaFinDia.setHours(23, 59, 59, 999);
      filtrados = filtrados.filter((item) => new Date(item.fechaDocumento) <= fechaFinDia);
    }
    if (esCustodiaSeleccionado !== null && omitir !== "custodia") {
      filtrados = filtrados.filter((item) => item.esCustodia === esCustodiaSeleccionado);
    }
    if (conceptoMovAlmacenSeleccionado && omitir !== "concepto") {
      filtrados = filtrados.filter((item) => String(item.conceptoMovAlmacenId) === String(conceptoMovAlmacenSeleccionado));
    }
    // Almacén origen / destino: el movimiento no guarda su almacén; el servidor lo deduce del kardex y de las ubicaciones de sus líneas
    if (almacenOrigenSeleccionado && omitir !== "almacenOrigen") {
      filtrados = filtrados.filter((item) => (item.almacenesOrigen || []).some((a) => String(a.id) === String(almacenOrigenSeleccionado)));
    }
    if (almacenDestinoSeleccionado && omitir !== "almacenDestino") {
      filtrados = filtrados.filter((item) => (item.almacenesDestino || []).some((a) => String(a.id) === String(almacenDestinoSeleccionado)));
    }
    return filtrados;
  };

  const dependenciasFiltros = [
    movimientosFiltrados,
    empresaSeleccionada,
    entidadComercialSeleccionada,
    tipoDocumentoSeleccionado,
    fechaInicio,
    fechaFin,
    esCustodiaSeleccionado,
    conceptoMovAlmacenSeleccionado,
    almacenOrigenSeleccionado,
    almacenDestinoSeleccionado,
  ];

  useEffect(() => {
    setItemsFiltrados(aplicarFiltros(movimientosFiltrados));
  }, dependenciasFiltros);

  // Opciones dinámicas de cada filtro, a partir de los movimientos que cumplen los demás filtros
  const unicos = (lista, extraer) => {
    const mapa = new Map();
    lista.forEach((item) => extraer(item).forEach((x) => x && mapa.set(String(x.id), x)));
    return [...mapa.values()];
  };
  const opciones = useMemo(
    () => ({
      entidades: unicos(aplicarFiltros(movimientosFiltrados, "entidad"), (i) => [i.entidadComercial]).sort((a, b) => String(a.razonSocial).localeCompare(String(b.razonSocial))),
      tiposDocumento: unicos(aplicarFiltros(movimientosFiltrados, "tipoDocumento"), (i) => [i.tipoDocumento]),
      conceptos: unicos(aplicarFiltros(movimientosFiltrados, "concepto"), (i) => [i.conceptoMovAlmacen]),
      almacenesOrigen: unicos(aplicarFiltros(movimientosFiltrados, "almacenOrigen"), (i) => i.almacenesOrigen || []),
      almacenesDestino: unicos(aplicarFiltros(movimientosFiltrados, "almacenDestino"), (i) => i.almacenesDestino || []),
    }),
    dependenciasFiltros,
  );
  const entidadesComercialesUnicas = opciones.entidades;
  const tiposDocumentoUnicos = opciones.tiposDocumento;
  const almacenesOrigen = opciones.almacenesOrigen;
  const almacenesDestino = opciones.almacenesDestino;

  // Una selección que ya no tiene movimientos (por cambiar otro filtro) se limpia sola
  useEffect(() => {
    const falta = (seleccion, lista) => seleccion && !lista.some((x) => String(x.id) === String(seleccion));
    if (falta(entidadComercialSeleccionada, opciones.entidades)) setEntidadComercialSeleccionada(null);
    if (falta(tipoDocumentoSeleccionado, opciones.tiposDocumento)) setTipoDocumentoSeleccionado(null);
    if (falta(conceptoMovAlmacenSeleccionado, opciones.conceptos)) setConceptoMovAlmacenSeleccionado(null);
    if (falta(almacenOrigenSeleccionado, opciones.almacenesOrigen)) setAlmacenOrigenSeleccionado(null);
    if (falta(almacenDestinoSeleccionado, opciones.almacenesDestino)) setAlmacenDestinoSeleccionado(null);
  }, [opciones]);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [
        movimientosData,
        empresasData,
        tiposData,
        entidadesData,
        conceptosData,
        productosData,
        personalData,
        estadosData,
        ubicacionesData,
        centrosCostoData,
        tiposMovimientoData,
        monedasData,
        unidadesNegocioData,
        formasPagoData,
        requerimientosData,
        seriesDocData,
      ] = await Promise.all([
        getMovimientosAlmacen(),
        getEmpresas(),
        getTiposDocumento(),
        getEntidadesComerciales(),
        getConceptosMovAlmacen(),
        getProductos(),
        getPersonal(),
        getEstadosMultiFuncion(),
        getUbicacionesFisicas(), // ← AGREGAR AQUÍ
        getCentrosCosto(),
        getAllTipoMovEntregaRendir(),
        getMonedas(),
        getUnidadesNegocio({ activo: true }),
        getFormasPago(),
        getRequerimientosCompra(),
        getSeriesDoc(),
      ]);
      setItems(movimientosData);
      setEmpresas(empresasData);
      setTiposDocumento(tiposData);
      setEntidadesComerciales(entidadesData);
      setConceptosMovAlmacen(conceptosData);
      setProductos(productosData);

      // Mapear personal con nombreCompleto
      const personalConNombres = personalData.map((p) => ({
        ...p,
        nombreCompleto: `${p.nombres || ""} ${p.apellidos || ""}`.trim(),
      }));
      setPersonalOptions(personalConNombres);

      // Filtrar estados de mercadería (tipoProvieneDeId = 2 para PRODUCTOS)
      const estadosMercaderiaFiltrados = estadosData.filter(
        (e) => Number(e.tipoProvieneDeId) === 2 && !e.cesado,
      );
      setEstadosMercaderia(estadosMercaderiaFiltrados);

      // Filtrar estados de calidad (tipoProvieneDeId = 10 para PRODUCTOS CALIDAD)
      const estadosCalidadFiltrados = estadosData.filter(
        (e) => Number(e.tipoProvieneDeId) === 10 && !e.cesado,
      );
      setEstadosCalidad(estadosCalidadFiltrados);

      setUbicacionesFisicas(ubicacionesData); // ← AGREGAR AQUÍ

      // Establecer datos para entregas a rendir
      setCentrosCosto(centrosCostoData);
      setTiposMovimiento(tiposMovimientoData);
      setMonedas(monedasData);
      if (unidadesNegocioData && Array.isArray(unidadesNegocioData)) {
        setUnidadesNegocio(
          unidadesNegocioData.map((un) => ({ ...un, id: Number(un.id) })),
        );
      }
      // Establecer datos para OrdenCompraForm
      setFormasPago(formasPagoData);
      setRequerimientos(requerimientosData);
      setSeriesDoc(seriesDocData);
    } catch (err) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudo cargar los datos.",
      });
    }
    setLoading(false);
  };

  const handleEdit = (rowData) => {
    setEditing(rowData);
    setShowDialog(true);
  };

  const handleDelete = (rowData) => {
    // Validar permisos de eliminación
    if (!permisos.puedeEliminar) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail: "No tiene permisos para eliminar registros.",
        life: 3000,
      });
      return;
    }
    setToDelete(rowData);
    setShowConfirm(true);
  };

  const handleDeleteConfirm = async () => {
    setShowConfirm(false);
    if (!toDelete) return;
    setLoading(true);
    try {
      const resultado = await eliminarMovimientoAlmacen(toDelete.id);

      // Mostrar resumen detallado de la eliminación con regeneración SAP
      const mensajeDetalle = `
      Movimiento eliminado exitosamente:
      - Kardex eliminados: ${resultado.resultados?.kardexEliminados || 0}
      - Detalles eliminados: ${resultado.resultados?.detallesEliminados || 0}
      - Productos afectados: ${resultado.resultados?.productosAfectados?.length || 0}
      - Saldos detallados regenerados: ${resultado.resultados?.saldosDetRegenerados || 0}
      - Saldos generales regenerados: ${resultado.resultados?.saldosGenRegenerados || 0}
      
      ✅ Kardex y saldos regenerados correctamente (Sistema SAP)
    `;

      toast.current.show({
        severity: "success",
        summary: "Movimiento Eliminado",
        detail: mensajeDetalle,
        life: 6000,
      });

      // Avisos del servidor (p. ej. la venta de origen aún tiene movimientos de otros almacenes)
      (resultado.resultados?.advertencias || []).forEach((advertencia) =>
        toast.current.show({
          severity: "warn",
          summary: "Atención",
          detail: advertencia,
          life: 12000,
        })
      );

      cargarDatos();
    } catch (err) {
      const errorMsg =
        err.response?.data?.mensaje ||
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "No se pudo eliminar el movimiento.";
      toast.current.show({
        severity: "error",
        summary: "Error al Eliminar",
        detail: errorMsg,
        life: 5000,
      });
    }
    setLoading(false);
    setToDelete(null);
  };

  const handleFormSubmit = async (data) => {
    // Verificar si es edición: editing tiene numeroDocumento (viene del backend)
    // Si editing solo tiene { empresaId }, entonces es creación
    const esEdicion = editing && editing.id && editing.numeroDocumento;

    // Validar permisos antes de guardar
    if (esEdicion && !permisos.puedeEditar) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail: "No tiene permisos para editar registros.",
        life: 3000,
      });
      return;
    }
    if (!esEdicion && !permisos.puedeCrear) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail: "No tiene permisos para crear registros.",
        life: 3000,
      });
      return;
    }

    setLoading(true);
    try {
      if (esEdicion) {
        const resultado = await actualizarMovimientoAlmacen(editing.id, data);
        toast.current.show({
          severity: "success",
          summary: "Actualizado",
          detail:
            "Movimiento de almacén actualizado. Puedes seguir agregando detalles.",
        });
        // NO cerrar el diálogo - permitir seguir agregando detalles
        // El usuario cerrará manualmente cuando termine
      } else {
        const resultado = await crearMovimientoAlmacen(data);
        toast.current.show({
          severity: "success",
          summary: "Creado",
          detail: `Movimiento creado con número: ${resultado.numeroDocumento}. Ahora puedes agregar detalles.`,
          life: 5000,
        });

        // Cargar el movimiento recién creado para permitir agregar detalles
        try {
          const movimientoCompleto = await getMovimientoAlmacenPorId(
            resultado.id,
          );
          setEditing(movimientoCompleto);
        } catch (reloadErr) {
          console.error("Error al recargar movimiento:", reloadErr);
          // Si falla la recarga, usar el resultado directo
          setEditing(resultado);
        }
        // NO cerrar el diálogo - mantenerlo abierto para agregar detalles
      }

      // Refresca la lista para mostrar el nuevo movimiento
      cargarDatos();
    } catch (err) {
      console.error("Error en handleFormSubmit:", err);
      const errorMsg =
        err.response?.data?.mensaje ||
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "No se pudo guardar el movimiento.";
      toast.current.show({
        severity: "error",
        summary: "Error al Guardar",
        detail: errorMsg,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditing({ empresaId: empresaSeleccionada });
    setShowDialog(true);
  };

  const limpiarFiltros = () => {
    setEmpresaSeleccionada(null);
    setEntidadComercialSeleccionada(null);
    setTipoDocumentoSeleccionado(null);
    setFechaInicio(null);
    setFechaFin(null);
    setEsCustodiaSeleccionado(null);
    setConceptoMovAlmacenSeleccionado(null);
    setAlmacenOrigenSeleccionado(null);
    setAlmacenDestinoSeleccionado(null);
  };

  const handleCerrar = async (id) => {
    setLoading(true);
    try {
      // Cerrar movimiento (cambiar estado a CERRADO id=31)
      await cerrarMovimientoAlmacen(id);

      toast.current.show({
        severity: "success",
        summary: "Documento Cerrado",
        detail: "El documento se cerró exitosamente (Estado: CERRADO).",
        life: 3000,
      });

      // Recargar el documento actual para actualizar el estado en el formulario
      const movimientoActualizado = await getMovimientoAlmacenPorId(id);
      setEditing(movimientoActualizado);

      // Recargar la lista
      cargarDatos();
    } catch (err) {
      const errorMsg =
        err.response?.data?.mensaje ||
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "No se pudo cerrar el movimiento.";
      toast.current.show({
        severity: "error",
        summary: "Error al Cerrar Documento",
        detail: errorMsg,
        life: 5000,
      });
    }
    setLoading(false);
  };

  const handleGenerarKardex = async (id) => {
    setLoading(true);
    try {
      const resultado = await regenerarKardexSAP(id);

      // Mostrar resumen detallado de la regeneración SAP
      const mensajeDetalle = `
        Kardex regenerado exitosamente (Sistema SAP):
        - Kardex anteriores eliminados: ${resultado.kardexEliminados || 0}
        - Kardex nuevos creados: ${resultado.kardexCreados || 0}
        - Saldos detallados actualizados: ${resultado.saldosDetActualizados || 0}
        - Saldos generales actualizados: ${resultado.saldosGenActualizados || 0}
        - Productos afectados: ${resultado.productosAfectados || 0}
        
        ✅ Saldos recalculados correctamente desde cero
      `;

      toast.current.show({
        severity: "success",
        summary: "Kardex Regenerado (SAP)",
        detail: mensajeDetalle,
        life: 6000,
      });

      cargarDatos();
    } catch (err) {
      const errorMsg =
        err.response?.data?.mensaje ||
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "No se pudo regenerar el kardex.";
      toast.current.show({
        severity: "error",
        summary: "Error al Regenerar Kardex",
        detail: errorMsg,
        life: 5000,
      });
    }
    setLoading(false);
  };

  const handleAnular = async (id, empresaId) => {
    setLoading(true);
    try {
      const resultado = await anularMovimientoAlmacen(id, empresaId);

      // Mostrar resumen detallado de la anulación
      const mensajeDetalle = `
        Movimiento anulado exitosamente:
        - Kardex eliminados: ${resultado.kardexEliminados || 0}
        - Productos afectados: ${resultado.productosAfectados || 0}
        - SaldoAlmacenDetallado: ${resultado.saldosDetActualizados || 0}
        - SaldoAlmacenGeneral: ${resultado.saldosGenActualizados || 0}
        - SaldosDetProductoCliente: ${resultado.saldosDetProductoClienteActualizados || 0}
        - SaldosProductoCliente: ${resultado.saldosProductoClienteActualizados || 0}
      `;

      toast.current.show({
        severity: "success",
        summary: "Movimiento Anulado",
        detail: mensajeDetalle,
        life: 5000,
      });
      // No cerrar el diálogo para permitir seguir trabajando
      cargarDatos();
    } catch (err) {
      const errorMsg =
        err.response?.data?.mensaje ||
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "No se pudo anular el movimiento.";
      toast.current.show({
        severity: "error",
        summary: "Error al Anular Documento",
        detail: errorMsg,
        life: 5000,
      });
    }
    setLoading(false);
  };

  const handleReactivar = async (id) => {
    setLoading(true);
    try {
      const resultado = await reactivarDocumentoAlmacen(id);

      // Mostrar resumen detallado de la reactivación (siguiendo patrón de anularMovimiento)
      const mensajeDetalle = `
        Documento reactivado exitosamente:
        - Kardex eliminados: ${resultado.kardexEliminados || 0}
        - Productos afectados: ${resultado.productosAfectados || 0}
        - Saldos detallados actualizados: ${resultado.saldosDetActualizados || 0}
        - Saldos generales actualizados: ${resultado.saldosGenActualizados || 0}
        
        Ahora puede editar el documento.
      `;

      toast.current.show({
        severity: "success",
        summary: "Documento Reactivado",
        detail: mensajeDetalle,
        life: 5000,
      });

      // Recargar el documento actual para actualizar el estado en el formulario
      const movimientoActualizado = await getMovimientoAlmacenPorId(id);
      setEditing(movimientoActualizado);

      // Recargar la lista
      cargarDatos();
    } catch (err) {
      const errorMsg =
        err.response?.data?.mensaje ||
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "No se pudo reactivar el documento.";
      toast.current.show({
        severity: "error",
        summary: "Error al Reactivar Documento",
        detail: errorMsg,
        life: 5000,
      });
    }
    setLoading(false);
  };

  
  const handleIrAOrdenCompra = async (ordenCompraId) => {
    try {
      const { getOrdenCompraPorId } = await import("../api/ordenCompra");
      const ordenCompraCompleta = await getOrdenCompraPorId(ordenCompraId);

      setOrdenCompraOrigen(ordenCompraCompleta);
      setShowOrdenCompraDialog(true);
    } catch (error) {
      console.error("Error al cargar orden de compra:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al cargar la orden de compra",
        life: 3000,
      });
    }
  };

  const handleIrAPreFactura = async (pedidoVentaId) => {
    try {
      const { getPreFacturaPorId } = await import("../api/preFactura");
      const preFacturaCompleta = await getPreFacturaPorId(pedidoVentaId);

      setPreFacturaDestino(preFacturaCompleta);
      setShowPreFacturaDialog(true);
    } catch (error) {
      console.error("Error al cargar pre-factura:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al cargar la pre-factura",
        life: 3000,
      });
    }
  };

  const empresaNombre = (rowData) => {
    // Usar la relación incluida del backend
    return rowData.empresa?.razonSocial || "";
  };

  const tipoDocumentoNombre = (rowData) => {
    // Usar la relación incluida del backend
    return rowData.tipoDocumento?.descripcion || "";
  };

  const conceptoNombre = (rowData) => {
    // Usar la relación incluida del backend
    return rowData.conceptoMovAlmacen?.descripcionArmada || "";
  };

  const entidadNombre = (rowData) => {
    // Usar la relación incluida del backend
    return rowData.entidadComercial?.razonSocial || "";
  };

  const fechaTemplate = (rowData, field) => {
    return formatearFecha(rowData[field], "");
  };

  const booleanTemplate = (rowData, field) => (
    <span className={rowData[field] ? "text-blue-600" : "text-gray-600"}>
      {rowData[field] ? "Sí" : "No"}
    </span>
  );

  const mercaderiaTemplate = (rowData) => {
    const esCustodia = rowData.esCustodia;
    return (
      <Tag
        value={esCustodia ? "CUSTODIA" : "PROPIA"}
        severity={esCustodia ? "danger" : "success"}
        style={{ fontWeight: "bold" }}
      />
    );
  };

  const actionBody = (rowData) => (
    <>
      <Button
        icon="pi pi-pencil"
        className="p-button-text p-button-sm"
        onClick={() => handleEdit(rowData)}
        disabled={!permisos.puedeVer && !permisos.puedeEditar}
        tooltip={permisos.puedeEditar ? "Editar" : "Ver"}
        aria-label={permisos.puedeEditar ? "Editar" : "Ver"}
      />
      {permisos.puedeEliminar && (
        <Button
          icon="pi pi-trash"
          className="p-button-text p-button-danger p-button-sm"
          onClick={() => handleDelete(rowData)}
          aria-label="Eliminar"
          tooltip="Eliminar"
        />
      )}
    </>
  );

  return (
    <div className="p-fluid">
      <Toast ref={toast} />
      <RegenerarKardexMasivoDialog visible={showRegenerarKardex} onHide={() => setShowRegenerarKardex(false)} empresaId={empresaIdSelector} toast={toast} onGuardado={cargarDatos} />
      <ConfirmDialog
        visible={showConfirm}
        onHide={() => setShowConfirm(false)}
        message="¿Está seguro que desea eliminar este movimiento de almacén?"
        header="Confirmar eliminación"
        icon="pi pi-exclamation-triangle"
        acceptClassName="p-button-danger"
        accept={handleDeleteConfirm}
        reject={() => setShowConfirm(false)}
      />
      <DataTable
        value={itemsFiltrados}
        selection={movimientosSeleccionados}
        onSelectionChange={(e) => setMovimientosSeleccionados(e.value)}
        loading={loading}
        dataKey="id"
        paginator
        rows={10}
        rowsPerPageOptions={[10, 20, 40, 80]}
        paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
        currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} movimientos"
        size="small"
        showGridlines
        stripedRows
        sortField="id"
        sortOrder={-1}
        onRowClick={
          permisos.puedeVer || permisos.puedeEditar
            ? (e) => handleEdit(e.data)
            : undefined
        }
        style={{
          cursor:
            permisos.puedeVer || permisos.puedeEditar ? "pointer" : "default",
          fontSize: getResponsiveFontSize(),
        }}
        header={
          <div>
            {/* Primera fila */}
            <div
              style={{
                alignItems: "end",
                display: "flex",
                gap: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <div style={{ flex: 1 }}>
                <h2>Movimientos de Almacén</h2>
              </div>
              <div style={{ flex: 1.5 }}>
                <label style={{ fontWeight: "bold" }}>
                  Empresa
                </label>
                <EmpresaSelector
                  empresaId={usuario?.empresaId}
                  onEmpresaChange={(id) => {
                    setEmpresaIdSelector(id);
                    setEmpresaSeleccionada(id);
                  }}
                />
              </div>
              <div style={{ flex: 0.5 }}>
                <Button
                  label="Nuevo"
                  icon="pi pi-plus"
                  className="p-button-success"
                  severity="success"
                  raised
                  onClick={handleAdd}
                  disabled={
                    loading || !empresaIdSelector || !permisos.puedeCrear
                  }
                  tooltip={
                    !empresaIdSelector
                      ? "Seleccione una empresa primero"
                      : !permisos.puedeCrear
                        ? "No tiene permisos para crear"
                        : "Nuevo Movimiento"
                  }
                />
              </div>
              <div style={{ flex: 1 }}>
                <ReemplazarProductoMasivoButton
                  modo="DOCUMENTOS"
                  alcanceDocumentos={{ movimientoAlmacenIds: (movimientosSeleccionados || []).map((m) => Number(m.id)) }}
                  disabled={!permisos.puedeEditar || loading}
                  onExito={cargarDatos}
                  label="Reemplazar prod."
                />
              </div>
              <div style={{ flex: 1 }}>
                <Button
                  label="Regenerar Kardex"
                  icon="pi pi-sync"
                  className="p-button-danger"
                  severity="danger"
                  outlined
                  onClick={() => setShowRegenerarKardex(true)}
                  disabled={loading || !empresaIdSelector || !permisos.puedeEditar}
                  tooltip="Regenera todo el kardex y los saldos de la empresa a partir de los movimientos de almacén (primero una prueba que no guarda nada)"
                  tooltipOptions={{ position: "bottom" }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <Button
                  label="Consulta Stock"
                  icon="pi pi-chart-bar"
                  className="p-button-warning"
                  severity="warning"
                  raised
                  onClick={() => setShowConsultaStock(true)}
                  disabled={loading || !empresaIdSelector}
                />
              </div>

              <div style={{ flex: 1 }}>
                <Button
                  icon="pi pi-refresh"
                  className="p-button-outlined p-button-info"
                  onClick={async () => {
                    await cargarDatos();
                    toast.current?.show({
                      severity: "success",
                      summary: "Actualizado",
                      detail:
                        "Datos actualizados correctamente desde el servidor",
                      life: 3000,
                    });
                  }}
                  loading={loading}
                  tooltip="Actualizar todos los datos desde el servidor"
                  tooltipOptions={{ position: "bottom" }}
                />
              </div>

              <div style={{ flex: 1 }}>
                <Button
                  label="Limpiar Filtros"
                  icon="pi pi-filter-slash"
                  className="p-button-secondary"
                  outlined
                  onClick={limpiarFiltros}
                  disabled={loading}
                />
              </div>
              <div style={{ flex: 1 }}>
                {/* Filtro de Unidad de Negocio - Compacto */}
                <UnidadNegocioFilter />
              </div>
            </div>
            {/* Segunda fila */}
            <div
              style={{
                alignItems: "end",
                display: "flex",
                gap: 10,
                marginTop: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <div style={{ flex: 2 }}>
                <label htmlFor="entidadFiltro" style={{ fontWeight: "bold" }}>
                  Entidad Comercial
                </label>
                <Dropdown
                  id="entidadFiltro"
                  value={entidadComercialSeleccionada}
                  options={entidadesComercialesUnicas.map((e) => ({
                    label: e.razonSocial,
                    value: Number(e.id),
                  }))}
                  onChange={(e) => setEntidadComercialSeleccionada(e.value)}
                  placeholder="Todas"
                  optionLabel="label"
                  optionValue="value"
                  showClear
                  filter
                  disabled={loading}
                />
              </div>
              <div style={{ flex: 1.5 }}>
                <label htmlFor="tipoDocFiltro" style={{ fontWeight: "bold" }}>
                  Tipo Documento
                </label>
                <Dropdown
                  id="tipoDocFiltro"
                  value={tipoDocumentoSeleccionado}
                  options={tiposDocumentoUnicos.map((t) => ({
                    label: t.descripcion || t.nombre,
                    value: Number(t.id),
                  }))}
                  onChange={(e) => setTipoDocumentoSeleccionado(e.value)}
                  placeholder="Todos"
                  optionLabel="label"
                  optionValue="value"
                  showClear
                  filter
                  disabled={loading}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="fechaInicio" style={{ fontWeight: "bold" }}>
                  Desde
                </label>
                <Calendar
                  id="fechaInicio"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.value)}
                  placeholder="Fecha inicio"
                  dateFormat="dd/mm/yy"
                  showIcon
                  showButtonBar
                  disabled={loading}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="fechaFin" style={{ fontWeight: "bold" }}>
                  Hasta
                </label>
                <Calendar
                  id="fechaFin"
                  value={fechaFin}
                  onChange={(e) => setFechaFin(e.value)}
                  placeholder="Fecha fin"
                  dateFormat="dd/mm/yy"
                  showIcon
                  showButtonBar
                  disabled={loading}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label
                  style={{
                    fontWeight: "bold",
                    display: "block",
                    marginBottom: "0.5rem",
                  }}
                >
                  Tipo Mercadería
                </label>
                <Button
                  label={
                    esCustodiaSeleccionado === null
                      ? "TODAS"
                      : esCustodiaSeleccionado
                        ? "CUSTODIA"
                        : "PROPIA"
                  }
                  icon={
                    esCustodiaSeleccionado === null
                      ? "pi pi-filter"
                      : esCustodiaSeleccionado
                        ? "pi pi-exclamation-circle"
                        : "pi pi-check-circle"
                  }
                  severity={
                    esCustodiaSeleccionado === null
                      ? "secondary"
                      : esCustodiaSeleccionado
                        ? "danger"
                        : "success"
                  }
                  onClick={() => {
                    if (esCustodiaSeleccionado === null) {
                      setEsCustodiaSeleccionado(false); // TODAS -> PROPIA
                    } else if (esCustodiaSeleccionado === false) {
                      setEsCustodiaSeleccionado(true); // PROPIA -> CUSTODIA
                    } else {
                      setEsCustodiaSeleccionado(null); // CUSTODIA -> TODAS
                    }
                  }}
                  disabled={loading}
                  style={{ width: "100%", fontWeight: "bold" }}
                />
              </div>
            </div>
            {/* Tercera fila */}
            <div
              style={{
                alignItems: "end",
                display: "flex",
                gap: 10,
                marginTop: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <div style={{ flex: 2 }}>
                <label htmlFor="conceptoFiltro" style={{ fontWeight: "bold" }}>
                  Concepto Movimiento
                </label>
                <Dropdown
                  id="conceptoFiltro"
                  value={conceptoMovAlmacenSeleccionado}
                  options={opciones.conceptos.map((c) => ({
                    label: c.descripcionArmada || c.descripcion || `Concepto ${c.id}`,
                    value: Number(c.id),
                  }))}
                  onChange={(e) => setConceptoMovAlmacenSeleccionado(e.value)}
                  placeholder="Todos"
                  optionLabel="label"
                  optionValue="value"
                  showClear
                  disabled={loading}
                  filter
                />
              </div>
              <div style={{ flex: 2 }}>
                <label
                  htmlFor="almacenOrigenFiltro"
                  style={{ fontWeight: "bold" }}
                >
                  Almacén Origen
                </label>
                <Dropdown
                  id="almacenOrigenFiltro"
                  value={almacenOrigenSeleccionado}
                  options={almacenesOrigen.map((a) => ({
                    label: a.nombre || a.descripcion,
                    value: Number(a.id),
                  }))}
                  onChange={(e) => setAlmacenOrigenSeleccionado(e.value)}
                  placeholder="Todos"
                  optionLabel="label"
                  optionValue="value"
                  showClear
                  disabled={loading}
                  filter
                />
              </div>
              <div style={{ flex: 2 }}>
                <label
                  htmlFor="almacenDestinoFiltro"
                  style={{ fontWeight: "bold" }}
                >
                  Almacén Destino
                </label>
                <Dropdown
                  id="almacenDestinoFiltro"
                  value={almacenDestinoSeleccionado}
                  options={almacenesDestino.map((a) => ({
                    label: a.nombre || a.descripcion,
                    value: Number(a.id),
                  }))}
                  onChange={(e) => setAlmacenDestinoSeleccionado(e.value)}
                  placeholder="Todos"
                  optionLabel="label"
                  optionValue="value"
                  showClear
                  disabled={loading}
                  filter
                />
              </div>
            </div>
          </div>
        }
      >
        <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} />
        <Column field="id" header="ID" style={{ width: 80 }} sortable />
        <Column field="numeroDocumento" header="Nº Documento" sortable />
        <Column
          field="empresaId"
          header="Empresa"
          body={empresaNombre}
          sortable
        />
        <Column
          field="tipoDocumentoId"
          header="Tipo Doc."
          body={tipoDocumentoNombre}
          sortable
        />
        <Column
          field="conceptoMovAlmacenId"
          header="Concepto"
          body={conceptoNombre}
          sortable
        />
        <Column
          field="fechaDocumento"
          header="Fecha"
          body={(rowData) => fechaTemplate(rowData, "fechaDocumento")}
          sortable
        />
        <Column
          field="entidadComercialId"
          header="Entidad"
          body={entidadNombre}
          sortable
        />
        <Column
          field="esCustodia"
          header="Tipo Mercadería"
          body={mercaderiaTemplate}
          style={{ width: 80, textAlign: "center" }}
          sortable
        />
        <Column
          body={actionBody}
          header="Acciones"
          style={{ width: 130, textAlign: "center" }}
          sortable
        />
      </DataTable>
      <Dialog
        header={
          editing
            ? "Editar Movimiento de Almacén"
            : "Nuevo Movimiento de Almacén"
        }
        visible={showDialog}
        style={{ width: "1300px" }}
        onHide={() => setShowDialog(false)}
        modal
        maximizable
        maximized={true}
      >
        <MovimientoAlmacenForm
          isEdit={!!editing}
          defaultValues={editing || {}}
          empresas={empresas}
          tiposDocumento={tiposDocumento}
          entidadesComerciales={entidadesComerciales}
          conceptosMovAlmacen={conceptosMovAlmacen}
          productos={productos}
          personalOptions={personalOptions}
          estadosMercaderia={estadosMercaderia}
          estadosCalidad={estadosCalidad}
          ubicacionesFisicas={ubicacionesFisicas}  // ← AGREGAR AQUÍ
          empresaFija={empresaSeleccionada}
          centrosCosto={centrosCosto}
          tiposMovimiento={tiposMovimiento}
          monedas={monedas}
          unidadesNegocio={unidadesNegocio}
          onSubmit={handleFormSubmit}
          onCancel={() => setShowDialog(false)}
          onCerrar={handleCerrar}
          onAnular={handleAnular}
          onReactivar={handleReactivar}
          onGenerarKardex={handleGenerarKardex}
          onIrAOrdenCompra={handleIrAOrdenCompra}
          onIrAPreFactura={handleIrAPreFactura}
          loading={loading}
          toast={toast}
          permisos={permisos}
          readOnly={
            !!editing && !!editing.numeroDocumento && !permisos.puedeEditar
          }
        />
      </Dialog>

      {/* Diálogo de Consulta de Stock */}
      <ConsultaStockForm
        visible={showConsultaStock}
        onHide={() => setShowConsultaStock(false)}
        empresaIdInicial={empresaSeleccionada}
      />

      {/* Diálogo de Orden de Compra (Origen) */}
      <Dialog
        header="Orden de Compra (Origen)"
        visible={showOrdenCompraDialog}
        style={{ width: "1300px" }}
        onHide={() => setShowOrdenCompraDialog(false)}
        modal
        maximizable
        maximized={true}
      >
        <OrdenCompraForm
          isEdit={true}
          defaultValues={ordenCompraOrigen || {}}
          empresas={empresas}
          tiposDocumento={tiposDocumento}
          proveedores={entidadesComerciales}
          formasPago={formasPago}
          productos={productos}
          personalOptions={personalOptions}
          centrosCosto={centrosCosto}
          tiposMovimiento={tiposMovimiento}
          monedas={monedas}
          requerimientos={requerimientos}
          seriesDoc={seriesDoc}
          onSubmit={() => { }}
          onCancel={() => setShowOrdenCompraDialog(false)}
          onAprobar={() => { }}
          onAnular={() => { }}
          onGenerarKardex={() => { }}
          loading={false}
          toast={toast}
          permisos={{ puedeVer: true, puedeEditar: false }}
          readOnly={true}
        />
      </Dialog>

      {/* Diálogo de PreFactura (Destino) */}
      <Dialog
        header="PreFactura (Destino)"
        visible={showPreFacturaDialog}
        style={{ width: "1300px" }}
        onHide={() => setShowPreFacturaDialog(false)}
        modal
        maximizable
        maximized={true}
      >
        <PreFacturaForm
          isEdit={true}
          defaultValues={preFacturaDestino || {}}
          empresas={empresas}
          tiposDocumento={tiposDocumento}
          clientes={entidadesComerciales}
          formasPago={formasPago}
          productos={productos}
          personalOptions={personalOptions}
          centrosCosto={centrosCosto}
          tiposMovimiento={tiposMovimiento}
          monedas={monedas}
          seriesDoc={seriesDoc}
          onSubmit={() => { }}
          onCancel={() => setShowPreFacturaDialog(false)}
          onAprobar={() => { }}
          onAnular={() => { }}
          onGenerarKardex={() => { }}
          loading={false}
          toast={toast}
          permisos={{ puedeVer: true, puedeEditar: false }}
          readOnly={true}
        />
      </Dialog>
    </div>
  );
}
