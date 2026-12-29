// src/pages/OrdenCompra.jsx
import React, { useRef, useState, useEffect, useMemo } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { ConfirmDialog } from "primereact/confirmdialog";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { MultiSelect } from "primereact/multiselect";
import { OverlayPanel } from "primereact/overlaypanel";
import { Calendar } from "primereact/calendar";
import Plame4taDialog from "../components/planilla/Plame4taDialog";
import { Tag } from "primereact/tag";
import { Menu } from 'primereact/menu';
import { InputText } from "primereact/inputtext";
import { confirmDialog } from "primereact/confirmdialog";
import OrdenCompraForm from "../components/ordenCompra/OrdenCompraForm";
import RequerimientoCompraForm from "../components/requerimientoCompra/RequerimientoCompraForm";
import MovimientoAlmacenForm from "../components/movimientoAlmacen/MovimientoAlmacenForm";
import {
  getOrdenesCompra,
  getDetalleExportacionOrdenesCompra,
  getOrdenCompraPorId,
  crearOrdenCompra,
  actualizarOrdenCompra,
  eliminarOrdenCompra,
  aprobarOrdenCompra,
  anularOrdenCompra,
  generarOrdenDesdeRequerimiento,
  generarMovimientoAlmacen,
  regenerarKardexOrdenCompra,
  generarCuentaPorPagar,
  getRecepcionesOrdenCompra,
  eliminarIngresoOrdenCompra,
} from "../api/ordenCompra";
import RecepcionesOrdenCompraDialog from "../components/ordenCompra/RecepcionesOrdenCompraDialog";
import { getEmpresas } from "../api/empresa";
import { mensajeDeError } from "../utils/mensajeError";
import { getEntidadesComerciales } from "../api/entidadComercial";
import { getFormasPago } from "../api/formaPago";
import { getProductos } from "../api/producto";
import { getPersonal } from "../api/personal";
import { getEstadosMultiFuncion } from "../api/estadoMultiFuncion";
import { getRequerimientosCompra } from "../api/requerimientoCompra";
import { getMonedas } from "../api/moneda";
import { getUnidadesNegocio } from "../api/unidadNegocio";
import { getCentrosCosto } from "../api/centroCosto";
import { getPeriodosContables } from "../api/contabilidad/periodoContable";
import { getTiposDocumento } from "../api/tipoDocumento";
import { getSeriesDoc } from "../api/serieDoc";
import { getConceptosMovAlmacen } from "../api/conceptoMovAlmacen";
import { getTiposProducto } from "../api/tipoProducto";
import { getAllTipoEstadoProducto } from "../api/tipoEstadoProducto";
import { getAllDestinoProducto } from "../api/destinoProducto";
import { getAllTipoMovEntregaRendir } from "../api/tipoMovEntregaRendir";
import { useAuthStore } from "../shared/stores/useAuthStore";
import { usePermissions } from "../hooks/usePermissions";
import ReemplazarProductoMasivoButton from "../components/common/ReemplazarProductoMasivoButton";
import { getResponsiveFontSize, formatearFecha, formatearNumero, etiquetaDocumentoIdentidad } from "../utils/utils";
import UnidadNegocioFilter from "../components/common/UnidadNegocioFilter";
import { useUnidadNegocioFilter } from "../hooks/useUnidadNegocioFilter";
import GenerarKardexDialog from "../components/common/kardex/GenerarKardexDialog";
import EmpresaSelector from "../components/common/EmpresaSelector";
import { getMotivoNotaCreditoDebitoActivos } from "../api/ventas/motivoNotaCreditoDebito";
import { getAllUbicacionesFisicas } from "../api/ubicacionFisica";
import ConsultaStockForm from "../components/common/ConsultaStockForm";
import { useActualizarRegistroEnLista } from "../hooks/useActualizarRegistroEnLista";
import { useDashboardStore } from "../shared/stores/useDashboardStore";
import { generarOrdenesCompraExcel } from "../components/ordenCompra/reports/generarOrdenesCompraExcel";
import AsignarCentroCostoMasivo from "../components/common/AsignarCentroCostoMasivo";
import AsignarActivoMasivo from "../components/common/AsignarActivoMasivo"; // ⭐ AGREGADO: Componente de asignación masiva de activos
import ActivoSelector from "../components/common/ActivoSelector"; // ⭐ AGREGADO: Selector de activos para filtro
import { asignarCentroCostoMasivo, asignarActivoMasivo } from "../api/ordenCompra"; // ⭐ AGREGADO: asignarActivoMasivo
import { formatearMontoConSigno } from "../utils/tiposDocumento.constants";
import FiltroTipoLibroButton from "../components/common/FiltroTipoLibroButton";
import { getTiposAfectacionIGVActivos } from "../api/facturacionElectronica/tipoAfectacionIGV"; // AGREGADO
import OrigenAsientoViewer from "../components/common/origenAsiento/OrigenAsientoViewer";
import RegeneracionMasivaCompras from "../components/common/RegeneracionMasivaCompras";
import {
  exportarRegistroComprasSUNAT,
  obtenerElegiblesRegistroCompras,
  declararPeriodoRegistroCompras,
  reabrirPeriodoRegistroCompras,
  getIgvPorVencer,
  establecerCreditoFiscalCompras,
  marcarIgvUsadoHastaPeriodo,
} from '../api/ordenCompra';
import TemporaryPDFViewer from "../components/reports/TemporaryPDFViewer";
import TemporaryExcelViewer from "../components/reports/TemporaryExcelViewer";
import { generarRegistroComprasExcel } from "../components/ordenCompra/reports/generarRegistroComprasExcel";
import { generarRegistroComprasPDF } from "../components/ordenCompra/reports/generarRegistroComprasPDF";
import ImportadorSIRECompras from '../components/sire/ImportadorSIRECompras';
import BotonDescargarPDFsMasivoSunat from '../components/common/BotonDescargarPDFsMasivoSunat';

// Rango de fechas de documento por defecto: últimos N días (el rango es el filtro principal y se consulta en el servidor)
const rangoUltimosDias = (dias) => {
  const hasta = new Date();
  hasta.setHours(0, 0, 0, 0);
  const desde = new Date(hasta);
  desde.setDate(desde.getDate() - dias);
  return [desde, hasta];
};
const rangoFechasPorDefecto = () => rangoUltimosDias(30);

export default function OrdenCompra({ ruta }) {
  const navigate = useNavigate();
  const usuario = useAuthStore((state) => state.usuario);
  const permisos = usePermissions(ruta);
  if (!permisos.tieneAcceso || !permisos.puedeVer) {
    return <Navigate to="/sin-acceso" replace />;
  }
  const toast = useRef(null);
  const menuExport = useRef(null);
  const opFiltrosAvanzados = useRef(null);
  const menuAtajosFecha = useRef(null);
  const catalogosListos = useRef(false);
  const solicitudLista = useRef(0);

  const [items, setItems] = useState([]);

  // ✅ DECLARAR itemsFiltrados ANTES de usarlo
  const [itemsFiltrados, setItemsFiltrados] = useState([]);

  // ✅ Hook para actualizar registros sin recargar
  const { actualizarRegistro, agregarRegistro, eliminarRegistro } =
    useActualizarRegistroEnLista(items, setItems);


  // Filtrado automático por Unidad de Negocio
  const { datosFiltrados: ordenesFiltradas, unidadActiva } = useUnidadNegocioFilter(itemsFiltrados);

  const [empresas, setEmpresas] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [formasPago, setFormasPago] = useState([]);
  const [productos, setProductos] = useState([]);
  const [personalOptions, setPersonalOptions] = useState([]);
  const [estadosDoc, setEstadosDoc] = useState([]);
  const [requerimientos, setRequerimientos] = useState([]);
  const [monedas, setMonedas] = useState([]);
  const [centrosCosto, setCentrosCosto] = useState([]);
  const [tiposDocumento, setTiposDocumento] = useState([]);
  const [seriesDoc, setSeriesDoc] = useState([]);
  const [tiposProducto, setTiposProducto] = useState([]);
  const [tiposEstadoProducto, setTiposEstadoProducto] = useState([]);
  const [destinosProducto, setDestinosProducto] = useState([]);
  const [tiposMovimiento, setTiposMovimiento] = useState([]);
  const [conceptosMovAlmacen, setConceptosMovAlmacen] = useState([]);
  const [estadosMercaderia, setEstadosMercaderia] = useState([]);
  const [estadosCalidad, setEstadosCalidad] = useState([]);
  const [ubicacionesFisicas, setUbicacionesFisicas] = useState([]);
  const [unidadesNegocio, setUnidadesNegocio] = useState([]);
  const [periodosContables, setPeriodosContables] = useState([]);
  const [motivosNCND, setMotivosNCND] = useState([]);
  const [tiposAfectacionIGVCatalogo, setTiposAfectacionIGVCatalogo] = useState([]); // AGREGADO
  const [tiposAfectacionIGVUnicos, setTiposAfectacionIGVUnicos] = useState([]); // AGREGADO
  const [tipoAfectacionIGVSeleccionado, setTipoAfectacionIGVSeleccionado] = useState(null); // AGREGADO
  const [loading, setLoading] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showRequerimientoDialog, setShowRequerimientoDialog] = useState(false);
  const [requerimientoOrigen, setRequerimientoOrigen] = useState(null);
  const [showMovimientoAlmacenDialog, setShowMovimientoAlmacenDialog] =
    useState(false);
  const [movimientoAlmacenOrigen, setMovimientoAlmacenOrigen] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(null);
  const [empresaIdSelector, setEmpresaIdSelector] = useState(null);
  const [estadoSeleccionado, setEstadoSeleccionado] = useState(null);
  // Recepción de mercadería: null = todas (el filtro de pendientes se pide a propósito) | "PENDIENTE" | "SIN_RECIBIR" | "PARCIAL" | "COMPLETA" | "EXCESO"
  const [recepcionFiltro, setRecepcionFiltro] = useState(null);
  const [centroCostoSeleccionado, setCentroCostoSeleccionado] = useState(null);
  const [activoSeleccionado, setActivoSeleccionado] = useState(null); // ⭐ AGREGADO: Filtro por activo afecto
  const [periodoSeleccionado, setPeriodoSeleccionado] = useState(null);
  // PLAME renta 4ta categoría: mes en que se PAGARON los recibos por honorarios (no el mes de la compra) y ventana con la lista de recibos
  const [plame4taMesVisible, setPlame4taMesVisible] = useState(false);
  const [plame4taVisible, setPlame4taVisible] = useState(false);
  const [plame4taMes, setPlame4taMes] = useState(new Date());
  const [showKardexDialog, setShowKardexDialog] = useState(false);
  // Al regenerar: lo elegido al generar el movimiento actual (almacén, direcciones, concepto, guía...) para que el diálogo lo muestre ya lleno
  const [kardexDatosIniciales, setKardexDatosIniciales] = useState(null);
  // Entregas parciales: líneas pedido/recibido/pendiente para el diálogo, ingreso que se regenera (null = ingreso nuevo) y recepción de la orden
  const [kardexLineas, setKardexLineas] = useState(null);
  const [kardexMovimientoId, setKardexMovimientoId] = useState(null);
  const [recepcionDialog, setRecepcionDialog] = useState(null);
  const [kardexDocumentoActual, setKardexDocumentoActual] = useState(null);
  const [showConsultaStock, setShowConsultaStock] = useState(false);
  const [showPDFViewer, setShowPDFViewer] = useState(false);
  const [dialogExcluidasRegistro, setDialogExcluidasRegistro] = useState(null);
  // IGV por vencer: compras con detracción cuyo IGV aún no se usó, con su fecha límite (emisión + 12 meses)
  const [dialogIgvPorVencer, setDialogIgvPorVencer] = useState(null);
  // Marcar en bloque como "IGV usado" todo lo anterior a un periodo (lo declarado con otro sistema)
  const [dialogMarcarHasta, setDialogMarcarHasta] = useState(null);
  const [showExcelViewer, setShowExcelViewer] = useState(false);
  const [reportData, setReportData] = useState(null);

  // Estados para filtros de rango de fechas
  const [rangoFechaDocumento, setRangoFechaDocumento] = useState(rangoFechasPorDefecto);
  const [tipoDocumentoFinalIdSeleccionado, setTipoDocumentoFinalIdSeleccionado] = useState(null);

  // Estados para filtros avanzados de tipo documento
  const [tiposDocInternoAplicados, setTiposDocInternoAplicados] = useState([]);
  const [tiposDocFinalAplicados, setTiposDocFinalAplicados] = useState([]);
  const [proveedoresAplicados, setProveedoresAplicados] = useState([]);
  const [productosAplicados, setProductosAplicados] = useState([]);
  const [tiposDocInternoTemp, setTiposDocInternoTemp] = useState([]);
  const [tiposDocFinalTemp, setTiposDocFinalTemp] = useState([]);
  const [proveedoresTemp, setProveedoresTemp] = useState([]);
  const [productosTemp, setProductosTemp] = useState([]);
  const [panelFiltrosAbierto, setPanelFiltrosAbierto] = useState(false);

  // Estados para opciones de dropdowns
  const [tiposDocumentoFinal, setTiposDocumentoFinal] = useState([]);
  const [estadosUnicos, setEstadosUnicos] = useState([]);
  const [ordenesSeleccionadas, setOrdenesSeleccionadas] = useState([]);
  
  // Estados para diálogos de asignación masiva
  const [showAsignarCentroCostoDialog, setShowAsignarCentroCostoDialog] = useState(false);
  const [showAsignarActivoDialog, setShowAsignarActivoDialog] = useState(false); // ⭐ AGREGADO: Dialog asignación masiva activos
  
  const [filtroTipoLibro, setFiltroTipoLibro] = useState("FISCAL_SSI");
  const [busquedaDocumento, setBusquedaDocumento] = useState("");
  const [showOrigenViewer, setShowOrigenViewer] = useState(false);
  const [origenData, setOrigenData] = useState(null);
  const [submoduloOrigenSeleccionado, setSubmoduloOrigenSeleccionado] = useState(null);
  const [submodulosOrigenUnicos, setSubmodulosOrigenUnicos] = useState([]);
  const [showRegeneracionMasiva, setShowRegeneracionMasiva] = useState(false);

  // ========================================
  // 🆕 CARGAR DATOS AL MONTAR EL COMPONENTE
  // ========================================
  useEffect(() => {
    cargarDatos();
  }, []);

  // Valor de UI (no de BD) para la opción "Todos los periodos" del filtro.
  // periodoContableId es numérico, por lo que un string no colisiona con ningún id real.
  const PERIODO_TODOS = "TODOS";

  // Periodos de la empresa seleccionada que aparecen en las órdenes del rango cargado (lista dinámica), más recientes primero.
  // La primera opción es "Todos los periodos" = todos los del rango consultado.
  const periodosFiltrados = useMemo(() => {
    if (!empresaIdSelector) {
      return [];
    }

    const periodosEnLista = new Set(items.map((i) => Number(i.periodoContableId)).filter(Boolean));
    const delaEmpresa = periodosContables
      .filter(p => Number(p.empresaId) === Number(empresaIdSelector) && periodosEnLista.has(Number(p.id)))
      .sort((a, b) => (Number(b.anio) - Number(a.anio)) || (Number(b.mes) - Number(a.mes)));

    return [
      { id: PERIODO_TODOS, nombrePeriodo: "TODOS LOS PERIODOS", anio: null, mes: null },
      ...delaEmpresa,
    ];
  }, [periodosContables, empresaIdSelector, items]);


  // Inicializa el periodo contable por defecto (mes/año actual) SOLO cuando:
  //   a) aún no hay periodo seleccionado, o
  //   b) el periodo seleccionado ya no pertenece a la lista (ej. cambio de empresa).
  // No se sobreescribe la selección del usuario (incluida "Todos los periodos") cuando
  // cargarDatos() recarga periodosContables tras guardar/aprobar/regenerar (eso generaba
  // una nueva referencia del array y reseteaba el filtro al mes en curso).
  useEffect(() => {
    // Solo la opción "Todos" → no hay periodos reales para la empresa
    if (periodosFiltrados.length <= 1) {
      if (periodoSeleccionado !== null) setPeriodoSeleccionado(null);
      return;
    }

    const seleccionVigente =
      periodoSeleccionado === PERIODO_TODOS ||
      periodosFiltrados.some((p) => p.id !== PERIODO_TODOS && Number(p.id) === Number(periodoSeleccionado));
    if (seleccionVigente) return;

    // Por defecto manda el rango de fechas: se muestran todos los periodos del rango
    setPeriodoSeleccionado(PERIODO_TODOS);
  }, [periodosFiltrados, periodoSeleccionado]);



  // Opciones de cada filtro avanzado: se calculan sobre las órdenes que cumplen
  // TODOS los demás filtros (cada filtro se excluye a sí mismo), para que sean dinámicas y cruzadas.
  const opcionesFacetas = (facets) => {
    const porUnidad = (lista) =>
      unidadActiva
        ? lista.filter((o) => o.unidadNegocioId && Number(o.unidadNegocioId) === Number(unidadActiva.id))
        : lista;
    const ordenarPorDescripcion = (a, b) =>
      (a.descripcion || a.nombre || "").localeCompare(b.descripcion || b.nombre || "");

    const proveedores = [...new Map(
      porUnidad(filtrarItems(facets, ["proveedor"]))
        .filter((o) => o.proveedorId && o.proveedor)
        .map((o) => [o.proveedorId, o.proveedor])
    ).values()].sort((a, b) => (a.razonSocial || "").localeCompare(b.razonSocial || ""));

    const tiposInterno = [...new Map(
      porUnidad(filtrarItems(facets, ["tipoInterno"]))
        .filter((o) => o.tipoDocumento)
        .map((o) => [o.tipoDocumento.id, o.tipoDocumento])
    ).values()].sort(ordenarPorDescripcion);

    const tiposFinal = [...new Map(
      porUnidad(filtrarItems(facets, ["tipoFinal"]))
        .filter((o) => o.tipoDocumentoFinal)
        .map((o) => [o.tipoDocumentoFinal.id, o.tipoDocumentoFinal])
    ).values()].sort(ordenarPorDescripcion);

    const productosMap = new Map();
    porUnidad(filtrarItems(facets, ["producto"])).forEach((orden) => {
      if (orden.detalles && Array.isArray(orden.detalles)) {
        orden.detalles.forEach((detalle) => {
          if (detalle.producto && detalle.producto.id) {
            productosMap.set(detalle.producto.id, {
              id: detalle.producto.id,
              descripcionArmada: detalle.producto.descripcionArmada || "Sin descripción",
            });
          }
        });
      }
    });
    const productos = Array.from(productosMap.values()).sort((a, b) =>
      a.descripcionArmada.localeCompare(b.descripcionArmada)
    );

    return { proveedores, productos, tiposInterno, tiposFinal };
  };

  const facetsAplicados = {
    proveedores: proveedoresAplicados,
    productos: productosAplicados,
    tiposInterno: tiposDocInternoAplicados,
    tiposFinal: tiposDocFinalAplicados,
  };

  // Depurar filtros avanzados aplicados que dejan de existir al cambiar otros filtros
  useEffect(() => {
    if (items.length === 0) return;
    const opciones = opcionesFacetas(facetsAplicados);
    const depurar = (aplicados, disponibles, setter) => {
      const validos = aplicados.filter((id) => disponibles.some((d) => Number(d.id) === Number(id)));
      if (validos.length !== aplicados.length) setter(validos);
    };
    depurar(proveedoresAplicados, opciones.proveedores, setProveedoresAplicados);
    depurar(productosAplicados, opciones.productos, setProductosAplicados);
    depurar(tiposDocInternoAplicados, opciones.tiposInterno, setTiposDocInternoAplicados);
    depurar(tiposDocFinalAplicados, opciones.tiposFinal, setTiposDocFinalAplicados);
  }, [itemsFiltrados, unidadActiva]);

  // ✅ Extraer tipos de afectación IGV únicos de los detalles
  useEffect(() => {
    const tiposMap = new Map();
    ordenesFiltradas.forEach((orden) => {
      if (orden.detalles && Array.isArray(orden.detalles)) {
        orden.detalles.forEach((detalle) => {
          if (detalle.tipoAfectacionIGVId && detalle.tipoAfectacionIGV) {
            tiposMap.set(detalle.tipoAfectacionIGVId, detalle.tipoAfectacionIGV);
          }
        });
      }
    });
    const tiposArray = Array.from(tiposMap.values()).sort((a, b) =>
      (a.nombre || "").localeCompare(b.nombre || "")
    );
    setTiposAfectacionIGVUnicos(tiposArray);

    // Limpiar selección si el tipo ya no existe
    if (tipoAfectacionIGVSeleccionado && !tiposArray.find(t => Number(t.id) === Number(tipoAfectacionIGVSeleccionado))) {
      setTipoAfectacionIGVSeleccionado(null);
    }
  }, [ordenesFiltradas, tipoAfectacionIGVSeleccionado]);

  // ✅ Extraer submódulos origen únicos
  useEffect(() => {
    const submodulosMap = new Map();
    ordenesFiltradas.forEach((orden) => {
      if (orden.submoduloOrigen) {
        submodulosMap.set(orden.submoduloOrigen.id, orden.submoduloOrigen);
      }
    });
    const submodulosArray = Array.from(submodulosMap.values()).sort((a, b) =>
      (a.nombre || "").localeCompare(b.nombre || "")
    );
    setSubmodulosOrigenUnicos(submodulosArray);

    if (submoduloOrigenSeleccionado && !submodulosArray.find(s => Number(s.id) === Number(submoduloOrigenSeleccionado))) {
      setSubmoduloOrigenSeleccionado(null);
    }
  }, [ordenesFiltradas, submoduloOrigenSeleccionado]);

  // ✅ Filtrado completo de órdenes. `excluir` omite un filtro avanzado
  // ("proveedor" | "producto" | "tipoInterno" | "tipoFinal") para calcular sus propias opciones.
  function filtrarItems(facets = facetsAplicados, excluir = []) {
    // Filtro por empresa: siempre se respeta la empresa elegida; sin empresa no se muestra nada (nunca se mezclan empresas)
    let filtered = empresaSeleccionada
      ? items.filter((orden) => Number(orden.empresaId) === Number(empresaSeleccionada))
      : [];

    // Filtro por estado
    if (estadoSeleccionado) {
      filtered = filtered.filter(
        (orden) => Number(orden.estadoId) === Number(estadoSeleccionado),
      );
    }

    // Filtro por recepción de mercadería ("PENDIENTE" = sin recibir o recibida en parte)
    if (recepcionFiltro) {
      filtered = filtered.filter((orden) =>
        recepcionFiltro === "PENDIENTE"
          ? ["SIN_RECIBIR", "PARCIAL"].includes(orden.recepcion?.estado)
          : orden.recepcion?.estado === recepcionFiltro,
      );
    }

    // Filtro por proveedores (múltiple)
    if (facets.proveedores.length > 0 && !excluir.includes("proveedor")) {
      filtered = filtered.filter((orden) =>
        facets.proveedores.some(id => Number(orden.proveedorId) === Number(id))
      );
    }


    // ✅ Filtro por rango de fecha documento
    if (rangoFechaDocumento && rangoFechaDocumento[0]) {
      const fechaInicio = new Date(rangoFechaDocumento[0]);
      fechaInicio.setHours(0, 0, 0, 0);

      filtered = filtered.filter((orden) => {
        const fechaDoc = new Date(orden.fechaDocumento);

        if (rangoFechaDocumento[1]) {
          const fechaFin = new Date(rangoFechaDocumento[1]);
          fechaFin.setHours(23, 59, 59, 999);
          return fechaDoc >= fechaInicio && fechaDoc <= fechaFin;
        }
        return fechaDoc >= fechaInicio;
      });
    }


    // ✅ Filtro por tipo documento final (antiguo - mantener por compatibilidad)
    if (tipoDocumentoFinalIdSeleccionado) {
      filtered = filtered.filter(
        (orden) => Number(orden.tipoDocumentoFinalId) === Number(tipoDocumentoFinalIdSeleccionado),
      );
    }

    // ✅ Filtros avanzados por tipos de documento interno (múltiple)
    if (facets.tiposInterno.length > 0 && !excluir.includes("tipoInterno")) {
      filtered = filtered.filter((orden) =>
        facets.tiposInterno.some(id => Number(orden.tipoDocumentoId) === Number(id))
      );
    }

    // ✅ Filtros avanzados por tipos de documento final (múltiple)
    if (facets.tiposFinal.length > 0 && !excluir.includes("tipoFinal")) {
      filtered = filtered.filter((orden) =>
        facets.tiposFinal.some(id => Number(orden.tipoDocumentoFinalId) === Number(id))
      );
    }

    // ✅ Filtro por centro de costo
    if (centroCostoSeleccionado) {
      filtered = filtered.filter(
        (orden) => Number(orden.centroCostoId) === Number(centroCostoSeleccionado),
      );
    }

    // ⭐ AGREGADO: Filtro por activo afecto
    if (activoSeleccionado) {
      filtered = filtered.filter(
        (orden) => Number(orden.activoAfectoId) === Number(activoSeleccionado),
      );
    }

    // ✅ Filtro por productos del detalle (múltiple): contiene al menos uno
    if (facets.productos.length > 0 && !excluir.includes("producto")) {
      filtered = filtered.filter((orden) =>
        Array.isArray(orden.detalles) &&
        orden.detalles.some((detalle) =>
          facets.productos.some(id => Number(detalle.producto?.id) === Number(id))
        )
      );
    }

    // ✅ Filtro por tipo de afectación IGV (en detalles)
    if (tipoAfectacionIGVSeleccionado) {
      filtered = filtered.filter((orden) => {
        if (orden.detalles && Array.isArray(orden.detalles)) {
          return orden.detalles.some((detalle) => {
            return Number(detalle.tipoAfectacionIGVId) === Number(tipoAfectacionIGVSeleccionado);
          });
        }
        return false;
      });
    }

    // ✅ Filtro por submódulo origen
    if (submoduloOrigenSeleccionado) {
      filtered = filtered.filter((orden) => {
        return Number(orden.submoduloOrigenId) === Number(submoduloOrigenSeleccionado);
      });
    }

    // Filtro por ID (#) o número de documento final
    if (busquedaDocumento && busquedaDocumento.trim() !== "") {
      const busqueda = busquedaDocumento.trim();

      // Si empieza con #, buscar por ID
      if (busqueda.startsWith("#")) {
        const idBuscado = busqueda.substring(1).trim();
        if (idBuscado && !isNaN(idBuscado)) {
          filtered = filtered.filter((orden) => {
            return String(orden.id) === idBuscado;
          });
        }
      } else {
        // Búsqueda normal en número de documento final
        const busquedaLower = busqueda.toLowerCase();
        filtered = filtered.filter((orden) => {
          const numeroDocFinal = orden.numeroDocumentoFinal || "";
          return numeroDocFinal.toLowerCase().includes(busquedaLower);
        });
      }
    }

    // Filtro por periodo contable ("Todos" no filtra: histórico completo de la empresa)
    if (periodoSeleccionado && periodoSeleccionado !== PERIODO_TODOS) {
      filtered = filtered.filter((orden) => {
        return Number(orden.periodoContableId) === Number(periodoSeleccionado);
      });
    }

    // Filtro por tipo de libro (usando OrdenCompra.esGerencial)
    if (filtroTipoLibro === "FISCAL_SSI") {
      // Fiscal sin saldos iniciales: Compras BLANCAS (esGerencial=false) sin SI-*
      filtered = filtered.filter((orden) => {
        if (orden.esGerencial !== false) return false;

        const codigoTipo = orden.tipoDocumento?.codigo || "";
        const descripcionTipo = orden.tipoDocumento?.descripcion || "";

        // Excluir si el código o descripción contiene "SI" o "SALDO INICIAL"
        const esSaldoInicial = codigoTipo.startsWith("SI") ||
          codigoTipo.includes("SI-") ||
          descripcionTipo.toUpperCase().includes("SALDO INICIAL");

        return !esSaldoInicial;
      });
    } else if (filtroTipoLibro === "FISCAL_CSI") {
      // Fiscal con saldos iniciales: Compras BLANCAS (esGerencial=false) con todo
      filtered = filtered.filter((orden) => {
        return orden.esGerencial === false;
      });
    } else if (filtroTipoLibro === "GERENCIAL") {
      // Solo gerenciales: Compras NEGRAS (esGerencial=true)
      filtered = filtered.filter((orden) => {
        return orden.esGerencial === true;
      });
    }
    // Si es "TODOS", no se filtra

    return filtered;
  }

  useEffect(() => {
    setItemsFiltrados(filtrarItems());
  }, [
    items,
    empresaSeleccionada,
    periodoSeleccionado,
    estadoSeleccionado,
    recepcionFiltro,
    rangoFechaDocumento,
    tipoDocumentoFinalIdSeleccionado,
    tiposDocInternoAplicados,
    tiposDocFinalAplicados,
    proveedoresAplicados,
    productosAplicados,
    centroCostoSeleccionado,
    tipoAfectacionIGVSeleccionado,
    submoduloOrigenSeleccionado,
    filtroTipoLibro,
    busquedaDocumento,
  ]);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [
        ordenesData,
        empresasData,
        proveedoresData,
        tiposAfectacionIGVData, // AGREGADO
        formasPagoData,
        productosData,
        personalData,
        estadosData,
        requerimientosData,
        monedasData,
        centrosCostoData,
        tiposDocumentoData,
        seriesDocData,
        tiposProductoData,
        tiposEstadoProductoData,
        destinosProductoData,
        tiposMovimientoData,
        conceptosMovAlmacenData,
        unidadesNegocioData,
        periodosContablesData,
        motivosNCNDData,
        ubicacionesData,
      ] = await Promise.all([
        getOrdenesCompra(construirFiltrosServidor()),
        getEmpresas(),
        getEntidadesComerciales(),
        getTiposAfectacionIGVActivos(), // AGREGADO
        getFormasPago(),
        getProductos(),
        getPersonal(),
        getEstadosMultiFuncion(),
        getRequerimientosCompra(),
        getMonedas(),
        getCentrosCosto(),
        getTiposDocumento(),
        getSeriesDoc(),
        getTiposProducto(),
        getAllTipoEstadoProducto(),
        getAllDestinoProducto(),
        getAllTipoMovEntregaRendir(),
        getConceptosMovAlmacen(),
        getUnidadesNegocio({ activo: true }),
        getPeriodosContables(), // ✅ AGREGADO
        getMotivoNotaCreditoDebitoActivos(),
        getAllUbicacionesFisicas(),
      ]);
      setEmpresas(empresasData);
      setProveedores(proveedoresData);
      setFormasPago(formasPagoData);
      setTiposAfectacionIGVCatalogo(tiposAfectacionIGVData); // AGREGADO
      setProductos(productosData);
      setMonedas(monedasData);
      setCentrosCosto(centrosCostoData);
      setTiposDocumento(tiposDocumentoData);
      setSeriesDoc(seriesDocData);
      setTiposProducto(tiposProductoData);
      setTiposEstadoProducto(tiposEstadoProductoData);
      setDestinosProducto(destinosProductoData);
      setTiposMovimiento(tiposMovimientoData);
      setConceptosMovAlmacen(conceptosMovAlmacenData);

      const personalConNombres = personalData.map((p) => ({
        ...p,
        nombreCompleto: `${p.nombres || ""} ${p.apellidos || ""}`.trim(),
      }));
      setPersonalOptions(personalConNombres);

      const estadosDocFiltrados = estadosData.filter(
        (e) => Number(e.tipoProvieneDeId) === 12 && !e.cesado,
      );
      setEstadosDoc(estadosDocFiltrados);

      const estadosMercaderiaFiltrados = estadosData.filter(
        (e) => Number(e.tipoProvieneDeId) === 2 && !e.cesado,
      );
      setEstadosMercaderia(estadosMercaderiaFiltrados);

      const estadosCalidadFiltrados = estadosData.filter(
        (e) => Number(e.tipoProvieneDeId) === 10 && !e.cesado,
      );
      setEstadosCalidad(estadosCalidadFiltrados);
      setUbicacionesFisicas(ubicacionesData || []);

      const ordenesNormalizadas = ordenesData.map((orden) => ({
        ...orden,
        estadoDoc: estadosDocFiltrados.find(
          (e) => Number(e.id) === Number(orden.estadoId),
        ),
      }));
      setItems(ordenesNormalizadas);
      catalogosListos.current = true;

      const requerimientosAprobados = requerimientosData.filter(
        (r) => r.estadoDocId === 33,
      );
      setRequerimientos(requerimientosAprobados);
      setPeriodosContables(periodosContablesData || []);
      setMotivosNCND(motivosNCNDData || []);
      if (unidadesNegocioData && Array.isArray(unidadesNegocioData)) {
        setUnidadesNegocio(
          unidadesNegocioData.map((un) => ({ ...un, id: Number(un.id) })),
        );
      }
    } catch (err) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: mensajeDeError(err, "No se pudo cargar los datos"),
        life: 8000,
      });
    }
    setLoading(false);
  };


  // Filtros que viajan al servidor: empresa, rango de fechas de documento y tipo de libro.
  // El resto de filtros (estado, proveedor, producto, tipos de documento, búsqueda) se aplican en pantalla.
  const construirFiltrosServidor = () => {
    const filtros = { tipoLibro: filtroTipoLibro };
    if (empresaSeleccionada) filtros.empresaId = empresaSeleccionada;
    if (rangoFechaDocumento && rangoFechaDocumento[0]) {
      const desde = new Date(rangoFechaDocumento[0]);
      desde.setHours(0, 0, 0, 0);
      filtros.desde = desde.toISOString();
      if (rangoFechaDocumento[1]) {
        const hasta = new Date(rangoFechaDocumento[1]);
        hasta.setHours(23, 59, 59, 999);
        filtros.hasta = hasta.toISOString();
      }
    }
    return filtros;
  };

  // Recarga solo la lista de órdenes cuando cambia empresa, rango de fechas o tipo de libro
  const cargarOrdenes = async () => {
    const solicitud = ++solicitudLista.current;
    setLoading(true);
    try {
      const data = await getOrdenesCompra(construirFiltrosServidor());
      // Una consulta más nueva ya salió: esta respuesta quedó obsoleta
      if (solicitud !== solicitudLista.current) return;
      setItems(
        data.map((orden) => ({
          ...orden,
          estadoDoc: estadosDoc.find((e) => Number(e.id) === Number(orden.estadoId)),
        })),
      );
    } catch (err) {
      if (solicitud !== solicitudLista.current) return;
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: mensajeDeError(err, "No se pudo cargar la lista de órdenes de compra"),
        life: 8000,
      });
    } finally {
      if (solicitud === solicitudLista.current) setLoading(false);
    }
  };

  useEffect(() => {
    // La carga inicial (con catálogos) la hace cargarDatos; aquí solo los cambios posteriores de filtros
    if (!catalogosListos.current) return;
    // Rango a medias (solo fecha inicial): se espera a que el usuario elija la fecha final
    if (rangoFechaDocumento && rangoFechaDocumento[0] && !rangoFechaDocumento[1]) return;
    cargarOrdenes();
  }, [empresaSeleccionada, rangoFechaDocumento, filtroTipoLibro]);

  // ✅ Cargar tipos de documento DINÁMICAMENTE desde órdenes filtradas
  useEffect(() => {
    if (items.length > 0) {  // ✅ Usar items (todos los datos)
      // Tipos de documento final (únicos)
      const tiposFinal = items
        .filter(o => o.tipoDocumentoFinal)
        .map(o => ({
          label: `${o.tipoDocumentoFinal.codigo} - ${o.tipoDocumentoFinal.descripcion}`,
          value: o.tipoDocumentoFinalId,
        }))
        .filter((item, index, self) =>
          index === self.findIndex(t => t.value === item.value)
        );
      setTiposDocumentoFinal(tiposFinal);
    } else {
      setTiposDocumentoFinal([]);
    }
  }, [items]);  // ✅ Dependencia correcta

  // ✅ Cargar estados únicos desde items filtrados
  useEffect(() => {
    if (itemsFiltrados.length > 0) {
      const estadosMap = new Map();
      itemsFiltrados.forEach((orden) => {
        if (orden.estado) {
          estadosMap.set(Number(orden.estadoId), {
            label: orden.estado.descripcion,
            value: Number(orden.estadoId),
          });
        }
      });
      const estadosArray = Array.from(estadosMap.values());
      setEstadosUnicos(estadosArray);
    } else {
      setEstadosUnicos([]);
    }
  }, [itemsFiltrados]);

  // Función para recargar solo proveedores
  const recargarProveedores = async () => {
    try {
      const proveedoresData = await getEntidadesComerciales();
      setProveedores(proveedoresData);
    } catch (err) {
      console.error(
        "🔴 [OrdenCompra] Error al recargar proveedores:",
        err,
      );
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudo recargar el listado de proveedores",
        life: 3000,
      });
    }
  };

  const handleEdit = async (rowData) => {
    try {
      const { getOrdenCompraPorId } = await import("../api/ordenCompra");
      const ordenCompleta = await getOrdenCompraPorId(rowData.id);

      setEditing(ordenCompleta);
      setShowDialog(true);
    } catch (error) {
      console.error("Error al cargar orden:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudo cargar la orden para edición",
      });
    }
  };

  const recargarOrdenActual = async () => {
    if (!editing?.id) return;

    try {
      const { getOrdenCompraPorId } = await import("../api/ordenCompra");
      const ordenActualizada = await getOrdenCompraPorId(editing.id);
      setEditing(ordenActualizada);
    } catch (error) {
      console.error("❌ [OrdenCompra] Error al recargar orden:", error);
    }
  };

  const handleDelete = (rowData) => {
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

  const handleDeleteConfirm = async (confirmarMovimientos = false) => {
    setShowConfirm(false);
    if (!toDelete) return;
    setLoading(true);

    try {
      const resultado = await eliminarOrdenCompra(toDelete.id, { confirmarMovimientos });

      const { resultados } = resultado;

      const totalEliminados =
        resultados.ordenesCompra +
        resultados.detallesOrdenCompra +
        resultados.cuentasPorPagar +
        resultados.pagos +
        resultados.movimientosAlmacen +
        resultados.detallesMovAlmacen +
        resultados.kardexEliminados +
        resultados.asientosContables +
        (resultados.detracciones || 0) +
        (resultados.retenciones || 0) +
        resultados.percepciones +
        resultados.datosAdicionales +
        resultados.ordenesCompraHijas;

      const registrosEliminados = [];
      const saldosRegenerados = [];
      const otrosRegistros = [];

      if (resultados.ordenesCompra > 0) {
        registrosEliminados.push(`✅ Orden de Compra: ${resultados.ordenesCompra} eliminada`);
      }
      if (resultados.detallesOrdenCompra > 0) {
        registrosEliminados.push(`📋 Detalles Orden Compra: ${resultados.detallesOrdenCompra} eliminados`);
      }
      if (resultados.cuentasPorPagar > 0) {
        registrosEliminados.push(`🏦 Cuenta por Pagar: ${resultados.cuentasPorPagar} eliminada`);
      }
      if (resultados.pagos > 0) {
        registrosEliminados.push(`💰 Pagos: ${resultados.pagos} eliminados`);
      }
      if (resultados.asientosContables > 0) {
        registrosEliminados.push(`📒 Asientos Contables: ${resultados.asientosContables} eliminados`);
      }
      if (resultados.detracciones > 0) {
        registrosEliminados.push(`🏛️ Detracciones: ${resultados.detracciones} eliminadas`);
      }
      if (resultados.retenciones > 0) {
        registrosEliminados.push(`🏛️ Retenciones: ${resultados.retenciones} eliminadas`);
      }
      if (resultados.percepciones > 0) {
        registrosEliminados.push(`📊 Percepciones: ${resultados.percepciones} eliminadas`);
      }
      if (resultados.movimientosAlmacen > 0) {
        registrosEliminados.push(`📦 Movimiento Almacén: ${resultados.movimientosAlmacen} eliminado`);
      }
      if (resultados.detallesMovAlmacen > 0) {
        registrosEliminados.push(`📝 Detalles Mov. Almacén: ${resultados.detallesMovAlmacen} eliminados`);
      }
      if (resultados.kardexEliminados > 0) {
        registrosEliminados.push(`📊 Kardex: ${resultados.kardexEliminados} eliminados`);
      }
      if (resultados.datosAdicionales > 0) {
        registrosEliminados.push(`📄 Datos Adicionales: ${resultados.datosAdicionales} eliminados`);
      }
      if (resultados.ordenesCompraHijas > 0) {
        registrosEliminados.push(`🔗 Órdenes Compra Hijas: ${resultados.ordenesCompraHijas} eliminadas`);
      }

      if (resultados.repuestosContratistas > 0) {
        otrosRegistros.push(`🔧 Repuestos Contratistas: ${resultados.repuestosContratistas} desvinculados`);
      }

      if (resultados.saldosDetRegenerados > 0) {
        saldosRegenerados.push(`🔄 Saldos detallados: ${resultados.saldosDetRegenerados} recalculados`);
      }
      if (resultados.saldosGenRegenerados > 0) {
        saldosRegenerados.push(`🔄 Saldos generales: ${resultados.saldosGenRegenerados} recalculados`);
      }

      let mensajeCompleto = `${resultado.mensaje}\n\n`;
      mensajeCompleto += `📊 REGISTROS ELIMINADOS (${totalEliminados} total):\n`;
      mensajeCompleto += registrosEliminados.join('\n');

      if (otrosRegistros.length > 0) {
        mensajeCompleto += `\n\n🔗 REGISTROS DESVINCULADOS:\n`;
        mensajeCompleto += otrosRegistros.join('\n');
      }

      if (saldosRegenerados.length > 0) {
        mensajeCompleto += `\n\n🔄 INVENTARIO ACTUALIZADO:\n`;
        mensajeCompleto += saldosRegenerados.join('\n');
      }

      toast.current.show({
        severity: "success",
        summary: "✅ Eliminación Completa Exitosa",
        detail: mensajeCompleto,
        life: 12000,
      });

      cargarOrdenes();
    } catch (error) {
      // La orden tiene ingresos de almacén: se avisa cuáles son y se pide confirmar para eliminarlos junto con la orden
      if (error?.response?.data?.codigo === "OC_CON_MOVIMIENTOS") {
        const problemas = error.response.data.problemas || [];
        confirmDialog({
          header: "La orden tiene movimientos de almacén",
          icon: "pi pi-exclamation-triangle",
          message: [error.response.data.mensaje, ...problemas].join("\n\n"),
          acceptLabel: "Sí, eliminar la orden y sus movimientos",
          rejectLabel: "Cancelar",
          acceptClassName: "p-button-danger",
          style: { width: "600px", whiteSpace: "pre-line" },
          accept: () => handleDeleteConfirm(true),
          reject: () => setToDelete(null),
        });
        setLoading(false);
        return;
      }
      toast.current.show({
        severity: "error",
        summary: "No se pudo eliminar la Orden de Compra",
        detail: `${mensajeDeError(error, "Error al eliminar la orden de compra")}\n\nNo se eliminó nada: todos los cambios fueron revertidos.`,
        life: 12000,
      });
    }
    setLoading(false);
    setToDelete(null);
  };

  // Al salir de la edición se refresca la fila de la lista con el documento completo desde el servidor: dentro del formulario
  // hay acciones que cambian la compra sin pasar por "Guardar" (agregar/editar detalles, aprobar, generar CxP o Kardex, tipo de
  // documento final, etc.) y la lista quedaba mostrando los valores anteriores hasta recargar la página.
  const cerrarDialogoOrden = async () => {
    const ordenId = editing?.id;
    setShowDialog(false);
    if (!ordenId) return;
    try {
      const { getOrdenCompraPorId } = await import("../api/ordenCompra");
      actualizarRegistro(ordenId, await getOrdenCompraPorId(ordenId));
    } catch {
      cargarOrdenes();
    }
  };

  const handleFormSubmit = async (data) => {
    const esEdicion = editing && editing.id;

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
      const { getOrdenCompraPorId } = await import("../api/ordenCompra");
      let ordenResultado;

      if (esEdicion) {
        await actualizarOrdenCompra(editing.id, data);
        ordenResultado = await getOrdenCompraPorId(editing.id);
        setEditing(ordenResultado);

        toast.current.show({
          severity: "success",
          summary: "Actualizado",
          detail: "Orden actualizada. Puedes seguir agregando detalles.",
        });

        actualizarRegistro(editing.id, ordenResultado);
      } else {
        const resultado = await crearOrdenCompra(data);
        ordenResultado = await getOrdenCompraPorId(resultado.id);
        setEditing(ordenResultado);

        toast.current.show({
          severity: "success",
          summary: "Creado",
          detail: `Orden creada exitosamente. Ahora puedes agregar detalles.`,
          life: 5000,
        });

        agregarRegistro(ordenResultado);
      }

    } catch (err) {
      toast.current.show({
        severity: "error",
        summary: "No se pudo guardar la orden",
        detail: mensajeDeError(err, "No se pudo guardar la orden de compra"),
        life: 12000,
      });
    }
    setLoading(false);
  };

  const handleAdd = () => {
    const { unidadSeleccionada } = useDashboardStore.getState();
    const unidadNegocioId = unidadSeleccionada?.id ? Number(unidadSeleccionada.id) : null;
    const objetoEditing = {
      empresaId: empresaSeleccionada,
      unidadNegocioId
    };
    setEditing(objetoEditing);
    setShowDialog(true);
  };

  const limpiarFiltros = () => {
    // La empresa NO se limpia: siempre hay una empresa elegida y nunca se mezclan registros de empresas distintas
    setEstadoSeleccionado(null);
    setRecepcionFiltro(null);
    setTipoAfectacionIGVSeleccionado(null);
    setSubmoduloOrigenSeleccionado(null);
    setRangoFechaDocumento(rangoFechasPorDefecto());
    setPeriodoSeleccionado(null);
    setTipoDocumentoFinalIdSeleccionado(null);
    setTiposDocInternoAplicados([]);
    setTiposDocFinalAplicados([]);
    setTiposDocInternoTemp([]);
    setTiposDocFinalTemp([]);
    setProveedoresAplicados([]);
    setProductosAplicados([]);
    setProveedoresTemp([]);
    setProductosTemp([]);
    setCentroCostoSeleccionado(null);
    setActivoSeleccionado(null); // ⭐ AGREGADO: Limpiar filtro de activo
  };



  // ✅ Abrir OverlayPanel de filtros avanzados
  const abrirFiltrosAvanzados = (event) => {
    setTiposDocInternoTemp([...tiposDocInternoAplicados]);
    setTiposDocFinalTemp([...tiposDocFinalAplicados]);
    setProveedoresTemp([...proveedoresAplicados]);
    setProductosTemp([...productosAplicados]);
    setPanelFiltrosAbierto(true);
    opFiltrosAvanzados.current.toggle(event);
  };

  // ✅ Aplicar filtros avanzados
  const aplicarFiltrosAvanzados = () => {
    setTiposDocInternoAplicados([...tiposDocInternoTemp]);
    setTiposDocFinalAplicados([...tiposDocFinalTemp]);
    setProveedoresAplicados([...proveedoresTemp]);
    setProductosAplicados([...productosTemp]);
    opFiltrosAvanzados.current.hide();

    toast.current?.show({
      severity: "success",
      summary: "Filtros Aplicados",
      detail: "Los filtros se han aplicado correctamente",
      life: 2000,
    });
  };

  // ✅ Limpiar filtros avanzados (solo temporales)
  const limpiarFiltrosAvanzados = () => {
    setTiposDocInternoTemp([]);
    setTiposDocFinalTemp([]);
    setProveedoresTemp([]);
    setProductosTemp([]);
  };

  // ✅ Cancelar y cerrar sin aplicar
  const cancelarFiltrosAvanzados = () => {
    setTiposDocInternoTemp([...tiposDocInternoAplicados]);
    setTiposDocFinalTemp([...tiposDocFinalAplicados]);
    setProveedoresTemp([...proveedoresAplicados]);
    setProductosTemp([...productosAplicados]);
    opFiltrosAvanzados.current.hide();
  };

  // Cambio de un filtro temporal: recalcula opciones cruzadas y depura los demás temporales
  const cambiarFacetaTemp = (clave, valor) => {
    let facets = {
      proveedores: proveedoresTemp,
      productos: productosTemp,
      tiposInterno: tiposDocInternoTemp,
      tiposFinal: tiposDocFinalTemp,
      [clave]: valor,
    };
    for (let i = 0; i < 4; i++) {
      const opciones = opcionesFacetas(facets);
      const depurado = {
        proveedores: facets.proveedores.filter(id => opciones.proveedores.some(o => Number(o.id) === Number(id))),
        productos: facets.productos.filter(id => opciones.productos.some(o => Number(o.id) === Number(id))),
        tiposInterno: facets.tiposInterno.filter(id => opciones.tiposInterno.some(o => Number(o.id) === Number(id))),
        tiposFinal: facets.tiposFinal.filter(id => opciones.tiposFinal.some(o => Number(o.id) === Number(id))),
      };
      const estable = Object.keys(depurado).every(k => depurado[k].length === facets[k].length);
      // El filtro que el usuario acaba de modificar no se depura a sí mismo
      depurado[clave] = valor;
      facets = depurado;
      if (estable) break;
    }
    setProveedoresTemp(facets.proveedores);
    setProductosTemp(facets.productos);
    setTiposDocInternoTemp(facets.tiposInterno);
    setTiposDocFinalTemp(facets.tiposFinal);
  };

  // Opciones del panel: se calculan en vivo con los valores temporales solo mientras está abierto
  const opcionesPanel = panelFiltrosAbierto
    ? opcionesFacetas({
        proveedores: proveedoresTemp,
        productos: productosTemp,
        tiposInterno: tiposDocInternoTemp,
        tiposFinal: tiposDocFinalTemp,
      })
    : { proveedores: [], productos: [], tiposInterno: [], tiposFinal: [] };

  const totalFiltrosAvanzados =
    tiposDocInternoAplicados.length +
    tiposDocFinalAplicados.length +
    proveedoresAplicados.length +
    productosAplicados.length;


  /**
   * Asigna un centro de costo a múltiples órdenes de compra seleccionadas
   * @param {number} centroCostoId - ID del centro de costo a asignar
   * @param {Array<number>} ordenesIds - Array de IDs de órdenes de compra
   */
  const handleAsignarCentroCosto = async (centroCostoId, ordenesIds) => {
    try {
      const resultado = await asignarCentroCostoMasivo(centroCostoId, ordenesIds);

      toast.current?.show({
        severity: "success",
        summary: "Centro de Costo Asignado",
        detail: resultado.message || `${resultado.count} orden(es) actualizada(s)`,
        life: 3000,
      });

      await cargarOrdenes();
      setOrdenesSeleccionadas([]);
    } catch (error) {
      console.error("Error al asignar centro de costo:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: error.response?.data?.message || "Error al asignar centro de costo",
        life: 3000,
      });
    }
  };

  /**
   * Asigna un activo a múltiples órdenes de compra seleccionadas
   * Actualiza el campo activoAfectoId en todos los registros
   * 
   * PROPÓSITO: Permite identificar a qué activo pertenece el gasto de cada orden de compra,
   * facilitando la trazabilidad de gastos que afectan activos específicos de la empresa.
   * 
   * @param {number} activoId - ID del activo a asignar
   * @param {Array<number>} ordenesIds - Array de IDs de órdenes de compra
   */
  const handleAsignarActivo = async (activoId, ordenesIds) => {
    try {
      const resultado = await asignarActivoMasivo(activoId, ordenesIds);

      toast.current?.show({
        severity: "success",
        summary: "Activo Asignado",
        detail: resultado.message || `${resultado.count} orden(es) actualizada(s) con activo correctamente`,
        life: 3000,
      });

      // Recargar datos y limpiar selección
      await cargarOrdenes();
      setOrdenesSeleccionadas([]);
    } catch (error) {
      console.error("Error al asignar activo:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: error.response?.data?.message || "Error al asignar activo",
        life: 3000,
      });
    }
  };

  const handleAprobar = async (id) => {
    setLoading(true);
    try {
      const ordenAprobada = await aprobarOrdenCompra(id);

      actualizarRegistro(id, ordenAprobada);

      toast.current.show({
        severity: "success",
        summary: "Orden Aprobada",
        detail: "La orden se aprobó exitosamente.",
        life: 3000,
      });

      setEditing(ordenAprobada);
    } catch (err) {
      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "No se pudo aprobar la orden.";
      toast.current.show({
        severity: "error",
        summary: "Error al Aprobar",
        detail: errorMsg,
        life: 5000,
      });
    }
    setLoading(false);
  };


  const handleAnular = async (id) => {
    setLoading(true);
    try {
      await anularOrdenCompra(id);

      const { getOrdenCompraPorId } = await import("../api/ordenCompra");
      const ordenActualizada = await getOrdenCompraPorId(id);

      actualizarRegistro(id, ordenActualizada);

      toast.current.show({
        severity: "success",
        summary: "Orden Anulada",
        detail: "La orden se anuló exitosamente.",
        life: 3000,
      });

      setShowDialog(false);
    } catch (err) {
      const errorMsg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        "No se pudo anular.";
      toast.current.show({
        severity: "error",
        summary: "Error al Anular",
        detail: errorMsg,
        life: 5000,
      });
    }
    setLoading(false);
  };


  const handleReactivar = async (ordenCompraId) => {
    if (!permisos.puedeEditar) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail: "No tiene permisos para reactivar órdenes de compra.",
        life: 3000,
      });
      return;
    }

    confirmDialog({
      message:
        "¿Está seguro de reactivar esta orden de compra?\n\n" +
        "• Si tiene movimiento de almacén, será ELIMINADO completamente y los saldos recalculados.\n" +
        "• Si tiene Cuenta por Pagar sin pagos, será ELIMINADA.\n" +
        "• Si tiene Asientos Contables, serán ELIMINADOS.\n\n" +
        "Esta operación NO se puede deshacer.",
      header: "Confirmar Reactivación",
      icon: "pi pi-exclamation-triangle",
      acceptClassName: "p-button-warning",
      acceptLabel: "Sí, reactivar",
      rejectLabel: "Cancelar",
      accept: async () => {
        setLoading(true);
        try {
          const { reactivarDocumentoOrdenCompra } = await import("../api/ordenCompra");
          const resultado = await reactivarDocumentoOrdenCompra(ordenCompraId);

          // Construir mensaje detallado
          let mensajeDetalle = "Orden de Compra reactivada exitosamente:\n\n";

          // Movimientos de Almacén
          if (resultado.movimientosAlmacen?.eliminados > 0) {
            mensajeDetalle += `✅ Movimientos de Almacén ELIMINADOS: ${resultado.movimientosAlmacen.eliminados}\n`;
            resultado.movimientosAlmacen.movimientos.forEach((mov, index) => {
              mensajeDetalle += `   ${index + 1}. ID: ${mov.id} - Doc: ${mov.numeroDocumento}\n`;
            });
            mensajeDetalle += `   • Total Kardex eliminados: ${resultado.movimientosAlmacen.kardexEliminados}\n`;
            mensajeDetalle += `   • Total Detalles eliminados: ${resultado.movimientosAlmacen.detallesEliminados}\n\n`;
          }

          // Saldos
          if (resultado.saldos?.productosAfectados > 0) {
            mensajeDetalle += `✅ Saldos Recalculados:\n`;
            mensajeDetalle += `   • Productos afectados: ${resultado.saldos.productosAfectados}\n`;
            mensajeDetalle += `   • Saldos detallados: ${resultado.saldos.saldosDetActualizados}\n`;
            mensajeDetalle += `   • Saldos generales: ${resultado.saldos.saldosGenActualizados}\n\n`;
          }

          // Cuenta por Pagar
          if (resultado.cuentaPorPagar?.eliminada) {
            mensajeDetalle += `✅ Cuenta por Pagar ELIMINADA:\n`;
            mensajeDetalle += `   • ID: ${resultado.cuentaPorPagar.cxpId}\n`;
            mensajeDetalle += `   • Monto: S/ ${Number(resultado.cuentaPorPagar.montoTotal).toFixed(2)}\n\n`;
          }

          // Asientos Contables
          if (resultado.asientosContables?.eliminados > 0) {
            mensajeDetalle += `✅ Asientos Contables ELIMINADOS: ${resultado.asientosContables.eliminados}\n\n`;
          }

          mensajeDetalle += "La orden volvió a estado PENDIENTE y puede ser editada.";

          toast.current.show({
            severity: "success",
            summary: "Orden de Compra Reactivada",
            detail: mensajeDetalle,
            life: 8000,
          });

          actualizarRegistro(ordenCompraId, resultado.ordenCompra);

          setShowDialog(false);
          setEditing(null);
        } catch (err) {
          console.error("Error al reactivar orden de compra:", err);
          const errorMsg =
            err.response?.data?.mensaje ||
            err.response?.data?.message ||
            err.response?.data?.error ||
            err.message ||
            "No se pudo reactivar la orden de compra.";
          toast.current.show({
            severity: "error",
            summary: "Error al Reactivar",
            detail: errorMsg,
            life: 5000,
          });
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const handleIrAlOrigen = async (requerimientoId) => {
    try {
      const { getRequerimientoCompraPorId } =
        await import("../api/requerimientoCompra");
      const requerimientoCompleto =
        await getRequerimientoCompraPorId(requerimientoId);

      setRequerimientoOrigen(requerimientoCompleto);
      setShowRequerimientoDialog(true);
    } catch (error) {
      console.error("Error al cargar requerimiento origen:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al cargar el requerimiento origen",
        life: 3000,
      });
    }
  };

  // Semáforo de recepción de la mercadería de cada compra (solo órdenes con productos que llevan kardex)
  const recepcionTemplate = (rowData) => {
    const r = rowData.recepcion;
    if (!r) return <span style={{ color: "#9e9e9e" }}>-</span>;
    const etiquetas = {
      SIN_RECIBIR: { texto: "SIN RECIBIR", severidad: "danger" },
      PARCIAL: { texto: `PARCIAL ${r.porcentaje}%`, severidad: "warning" },
      COMPLETA: { texto: "COMPLETA", severidad: "success" },
      EXCESO: { texto: "CON EXCESO", severidad: "info" },
    };
    const e = etiquetas[r.estado];
    const incompleta = r.estado === "SIN_RECIBIR" || r.estado === "PARCIAL";
    const faltan = incompleta
      ? `Faltan: ${r.faltantes.map((f) => `${f.descripcion} ${Number(f.pendiente).toLocaleString("es-PE")}`).join("; ")}${r.totalFaltantes > r.faltantes.length ? "…" : ""}`
      : r.estado === "EXCESO"
        ? `Recibido de más: ${Number(r.exceso).toLocaleString("es-PE")}`
        : `${r.ingresos} ingreso(s) de almacén`;
    // Una compra ya facturada con mercadería sin llegar completa es lo más delicado: se marca con el ícono de alerta
    const facturadaIncompleta = incompleta && Number(rowData.estadoId) === 113;
    return (
      <div title={faltan}>
        <Tag value={e.texto} severity={e.severidad} icon={facturadaIncompleta ? "pi pi-exclamation-triangle" : undefined} />
        <div style={{ fontSize: "0.72rem", color: "#607d8b", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 180 }}>{faltan}</div>
      </div>
    );
  };

  const handleIrAMovimientoAlmacen = async (movimientoId) => {
    try {
      const { getMovimientoAlmacenPorId } =
        await import("../api/movimientoAlmacen");
      const movimientoCompleto = await getMovimientoAlmacenPorId(movimientoId);

      setMovimientoAlmacenOrigen(movimientoCompleto);
      setShowMovimientoAlmacenDialog(true);
    } catch (error) {
      console.error("Error al cargar movimiento de almacén:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al cargar el movimiento de almacén",
        life: 3000,
      });
    }
  };

  const handleGenerarDesdeRequerimiento = async (requerimientoId) => {
    setLoading(true);
    try {
      const resultado = await generarOrdenDesdeRequerimiento(requerimientoId);
      toast.current.show({
        severity: "success",
        summary: "Orden Generada",
        detail: `Orden generada exitosamente desde requerimiento.`,
        life: 5000,
      });
      cargarOrdenes();

      const { getOrdenCompraPorId } = await import("../api/ordenCompra");
      const ordenCompleta = await getOrdenCompraPorId(resultado.id);
      setEditing(ordenCompleta);
      setShowDialog(true);
    } catch (err) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: err.response?.data?.error || "No se pudo generar la orden.",
      });
    }
    setLoading(false);
  };

  const handleGenerarKardex = async (id) => {
    try {
      const ordenActual = items.find((item) => Number(item.id) === Number(id));

      if (!ordenActual) {
        toast.current.show({
          severity: "error",
          summary: "Error",
          detail: "No se encontró la orden de compra",
        });
        return;
      }

      // ✅ VALIDAR ESTADOS PERMITIDOS
      const estadoId = Number(ordenActual.estadoId);
      const estadosPermitidos = [39, 112, 113]; // APROBADO, PARTICIONADA, FACTURADA

      if (!estadosPermitidos.includes(estadoId)) {
        const mensajes = {
          38: "La orden debe estar APROBADA para generar kardex",
          40: "No se puede generar kardex de una orden ANULADA",
        };

        toast.current.show({
          severity: "warn",
          summary: "Acción no permitida",
          detail: mensajes[estadoId] || "Estado no válido para generar kardex",
          life: 5000,
        });
        return;
      }

      // Guardar orden actual para el diálogo
      setKardexDocumentoActual(ordenActual);

      // Una orden puede recibirse en varias entregas (una guía cada una): con ingresos previos se muestra su recepción;
      // sin ellos se abre directamente el diálogo del primer ingreso
      if (ordenActual.movIngresoAlmacenId) {
        await abrirRecepciones(ordenActual);
      } else {
        await iniciarIngreso(ordenActual);
      }
    } catch (error) {
      console.error("Error en handleGenerarKardex:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al procesar la solicitud",
      });
    }
  };

  const handleGenerarCxP = async (id) => {
    try {
      const ordenActual = items.find((item) => Number(item.id) === Number(id));

      if (!ordenActual) {
        toast.current.show({
          severity: "error",
          summary: "Error",
          detail: "No se encontró la orden de compra",
        });
        return;
      }

      // ✅ VALIDAR ESTADOS PERMITIDOS (>= APROBADA)
      const estadoId = Number(ordenActual.estadoId);

      if (estadoId < 39) {
        toast.current.show({
          severity: "warn",
          summary: "Acción no permitida",
          detail: "La orden debe estar APROBADA para generar la Cuenta por Pagar",
          life: 5000,
        });
        return;
      }

      if (estadoId === 40) {
        toast.current.show({
          severity: "warn",
          summary: "Acción no permitida",
          detail: "No se puede generar CxP de una orden ANULADA",
          life: 5000,
        });
        return;
      }

      // ✅ VALIDAR QUE NO ESTÉ YA FACTURADA
      if (ordenActual.facturado) {
        toast.current.show({
          severity: "warn",
          summary: "Acción no permitida",
          detail: "Esta orden ya tiene una Cuenta por Pagar generada",
          life: 5000,
        });
        return;
      }


      // Mostrar confirmación
      confirmDialog({
        message: "¿Está seguro de generar la Cuenta por Pagar?\n\nEsto creará la deuda con el proveedor y cambiará el estado de la orden a FACTURADA.",
        header: "Confirmar Generación de CxP",
        icon: "pi pi-exclamation-triangle",
        acceptLabel: "Sí, generar",
        rejectLabel: "Cancelar",
        acceptClassName: "p-button-success",
        accept: async () => {
          setLoading(true);
          try {
            const resultado = await generarCuentaPorPagar(id);

            // Validar que la respuesta tenga la estructura esperada
            if (!resultado || !resultado.cuentaPorPagar) {
              console.error("Estructura de resultado:", resultado);
              throw new Error("Respuesta inválida del servidor al generar CxP");
            }

            toast.current.show({
              severity: "success",
              summary: "Cuenta por Pagar Generada",
              detail: resultado.mensaje || `CxP generada exitosamente. Monto: ${Number(resultado.cuentaPorPagar.montoTotal).toFixed(2)}`,
              life: 5000,
            });

            // Se actualiza solo esta orden en la lista (conserva filtros, página, orden y scroll) y el formulario
            // sigue abierto con el estado nuevo, igual que al aprobar. Recargar toda la lista reordenaba la tabla.
            const { getOrdenCompraPorId } = await import("../api/ordenCompra");
            const ordenActualizada = await getOrdenCompraPorId(id);
            actualizarRegistro(id, {
              ...ordenActualizada,
              estadoDoc: estadosDoc.find((e) => Number(e.id) === Number(ordenActualizada.estadoId)),
            });
            setEditing(ordenActualizada);
          } catch (err) {
            console.error("Error al generar CxP:", err);
            console.error("Error completo:", err.response?.data); // ⭐ LOG ADICIONAL
            const errorMsg =
              err.response?.data?.mensaje ||
              err.response?.data?.message ||
              err.response?.data?.error ||
              err.message ||
              "No se pudo generar la Cuenta por Pagar.";
            toast.current.show({
              severity: "error",
              summary: "Error al Generar CxP",
              detail: errorMsg,
              life: 5000,
            });
          } finally {
            setLoading(false);
          }
        },
      });
    } catch (error) {
      console.error("Error en handleGenerarCxP:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al procesar la solicitud",
      });
    }
  };

  // Recepción de la orden (pedido, recibido, pendiente y sus ingresos por guía)
  const abrirRecepciones = async (orden) => {
    try {
      setLoading(true);
      setKardexDocumentoActual(orden);
      const recepcion = await getRecepcionesOrdenCompra(orden.id);
      setRecepcionDialog({ orden, recepcion });
    } catch (error) {
      setKardexDocumentoActual(null);
      toast.current.show({
        severity: "error",
        summary: "No se pudo abrir la recepción de la orden",
        detail: mensajeDeError(error, "No se pudo consultar los ingresos de almacén de la orden"),
        life: 9000,
      });
    } finally {
      setLoading(false);
    }
  };

  // Ingreso nuevo (una nueva guía del proveedor): el diálogo propone lo pendiente de cada línea
  const iniciarIngreso = async (orden) => {
    try {
      setLoading(true);
      setKardexDocumentoActual(orden);
      const recepcion = await getRecepcionesOrdenCompra(orden.id);
      setKardexLineas(recepcion.lineas);
      setKardexMovimientoId(null);
      setKardexDatosIniciales(null);
      setRecepcionDialog(null);
      setShowKardexDialog(true);
    } catch (error) {
      setKardexDocumentoActual(null);
      toast.current.show({
        severity: "error",
        summary: "No se pudo abrir la generación del ingreso",
        detail: mensajeDeError(error, "No se pudo consultar la recepción de la orden"),
        life: 9000,
      });
    } finally {
      setLoading(false);
    }
  };

  // Regenerar UN ingreso: el diálogo muestra lo elegido antes y sus cantidades; el ingreso actual solo se elimina al confirmar el diálogo
  const abrirRegeneracionIngreso = async (orden, ingreso) => {
    try {
      setLoading(true);
      setKardexDocumentoActual(orden);
      const { getMovimientoAlmacenPorId } = await import("../api/movimientoAlmacen");
      // Lo pendiente se calcula SIN este ingreso: sus cantidades vuelven a estar disponibles
      const [movimiento, recepcion] = await Promise.all([
        getMovimientoAlmacenPorId(ingreso.id),
        getRecepcionesOrdenCompra(orden.id, { excluirMovimientoId: ingreso.id }),
      ]);
      const detalle = movimiento?.detalles?.[0];
      // Cantidades del ingreso por línea: por producto, hasta lo pendiente de cada línea (el exceso queda en la última)
      const porProducto = {};
      (movimiento?.detalles || []).forEach((d) => {
        porProducto[String(d.productoId)] = (porProducto[String(d.productoId)] || 0) + Number(d.cantidad || 0);
      });
      const ultimaDe = {};
      recepcion.lineas.forEach((l) => (ultimaDe[String(l.productoId)] = String(l.detalleId)));
      const cantidades = {};
      recepcion.lineas.forEach((l) => {
        const clave = String(l.productoId);
        const disponible = porProducto[clave] || 0;
        const asignada = ultimaDe[clave] === String(l.detalleId) ? disponible : Math.min(disponible, Number(l.pendiente));
        porProducto[clave] = disponible - asignada;
        cantidades[String(l.detalleId)] = asignada;
      });
      setKardexLineas(recepcion.lineas);
      setKardexMovimientoId(ingreso.id);
      setKardexDatosIniciales({
        cantidades,
        almacenId: detalle?.ubicacionFisicaDestino?.almacenId ?? null,
        ubicacionFisicaId: detalle?.ubicacionFisicaDestinoId ?? null,
        conceptoMovAlmacenId: movimiento?.conceptoMovAlmacenId ?? null,
        dirOrigenId: movimiento?.dirOrigenId ?? null,
        dirDestinoId: movimiento?.dirDestinoId ?? orden.direccionRecepcionAlmacenId ?? null,
        fechaDocumento: movimiento?.fechaDocumento ?? null,
        fechaIngreso: detalle?.fechaIngreso ?? null,
        fechaVencimiento: detalle?.fechaVencimiento ?? null,
        lote: detalle?.lote || "",
        numGuiaSunat: movimiento?.numGuiaSunat || "",
        fechaGuiaSunat: movimiento?.fechaGuiaSunat ?? null,
        observaciones: movimiento?.observaciones || "",
      });
      setRecepcionDialog(null);
      setShowKardexDialog(true);
    } catch (error) {
      setKardexDocumentoActual(null);
      toast.current.show({
        severity: "error",
        summary: "No se pudo abrir la regeneración del ingreso",
        detail: mensajeDeError(error, "No se pudo leer el movimiento de almacén de la orden"),
        life: 9000,
      });
    } finally {
      setLoading(false);
    }
  };

  const confirmarRegeneracionIngreso = (orden, ingreso) =>
    confirmDialog({
      header: "Regenerar ingreso",
      icon: "pi pi-exclamation-triangle",
      message: `Se eliminará el ingreso ${ingreso.numeroDocumento || ingreso.id} (con su kardex y saldos) y se generará uno nuevo con los datos y cantidades que elija a continuación. ¿Desea continuar?`,
      acceptLabel: "Sí, regenerar",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-warning",
      style: { width: "450px" },
      accept: () => abrirRegeneracionIngreso(orden, ingreso),
    });

  const confirmarEliminarIngreso = (orden, ingreso) =>
    confirmDialog({
      header: "Eliminar ingreso de almacén",
      icon: "pi pi-exclamation-triangle",
      message: `Se eliminará el ingreso ${ingreso.numeroDocumento || ingreso.id}${ingreso.numGuiaSunat ? ` (guía ${ingreso.numGuiaSunat})` : ""} con su kardex, y se recalcularán los saldos de stock. Esas cantidades volverán a figurar como pendientes de recibir. ¿Desea continuar?`,
      acceptLabel: "Sí, eliminar",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-danger",
      style: { width: "480px" },
      accept: async () => {
        try {
          setLoading(true);
          await eliminarIngresoOrdenCompra(orden.id, ingreso.id);
          toast.current.show({ severity: "success", summary: "Ingreso eliminado", detail: `Se eliminó el ingreso ${ingreso.numeroDocumento || ingreso.id}.`, life: 6000 });
          const ordenActualizada = await getOrdenCompraPorId(orden.id);
          setEditing((actual) => (actual && Number(actual.id) === Number(orden.id) ? ordenActualizada : actual));
          cargarOrdenes();
          if (ordenActualizada.movIngresoAlmacenId) await abrirRecepciones(ordenActualizada);
          else {
            setRecepcionDialog(null);
            setKardexDocumentoActual(null);
          }
        } catch (error) {
          toast.current.show({ severity: "error", summary: "No se pudo eliminar el ingreso", detail: mensajeDeError(error, "No se pudo eliminar el ingreso de almacén"), life: 12000 });
        } finally {
          setLoading(false);
        }
      },
    });

  const handleProcesarRegeneracionKardex = async (ordenId) => {
    try {
      setLoading(true);
      // Regenerar kardex (backend usa datos actuales de la OrdenCompra)
      const resultado = await regenerarKardexOrdenCompra(ordenId);
      const movimientoId = resultado?.movimientoId;
      toast.current.show({
        severity: "success",
        summary: "Kardex Regenerado Exitosamente",
        detail: `Movimiento de almacén actualizado correctamente.`,
        life: 5000,
      });
      // Limpiar estado
      setKardexDocumentoActual(null);
      // Recargar datos de la OrdenCompra actual en el formulario
      if (ordenId) {
        const ordenActualizada = await getOrdenCompraPorId(ordenId);
        setEditing(ordenActualizada);
      }
      // Recargar lista en segundo plano
      await cargarOrdenes();
    } catch (error) {
      console.error("Error al regenerar kardex:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: mensajeDeError(error, "No se pudo regenerar el kardex"),
        life: 9000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleProcesarGeneracionKardex = async (datosKardex) => {
    try {
      setLoading(true);

      const ordenId = kardexDocumentoActual.id;
      const esRegeneracion = Boolean(kardexMovimientoId);

      let movimientoId = null;
      let avisosIngreso = [];

      if (esRegeneracion) {
        // Elimina ese ingreso y crea el nuevo con lo elegido en el diálogo (todo o nada)
        const resultado = await regenerarKardexOrdenCompra(ordenId, { ...datosKardex, movimientoId: kardexMovimientoId });
        movimientoId = resultado?.movimientoId || kardexMovimientoId;
        avisosIngreso = resultado?.avisos || [];
      } else {
        // Ingreso nuevo (primera guía o una guía posterior)
        const resultado = await generarMovimientoAlmacen(ordenId, datosKardex);
        movimientoId = resultado?.movimientoId;
        avisosIngreso = resultado?.avisos || [];
      }
      // Recibir más de lo pedido se acepta, pero se avisa
      if (avisosIngreso.length > 0) {
        toast.current.show({ severity: "warn", summary: "Se recibió más de lo pedido", detail: avisosIngreso.join(" "), life: 15000 });
      }

      toast.current.show({
        severity: "success",
        summary: esRegeneracion ? "Ingreso Regenerado" : "Ingreso Generado",
        detail: esRegeneracion
          ? "Se eliminó el ingreso anterior y se generó uno nuevo con los datos elegidos; la dirección de recepción de la compra quedó actualizada"
          : `Movimiento de almacén creado correctamente. ID: ${movimientoId}`,
        life: 5000,
      });

      // Cerrar diálogo de kardex
      setShowKardexDialog(false);
      setKardexDatosIniciales(null);
      setKardexLineas(null);
      setKardexMovimientoId(null);

      // Recargar datos de la OrdenCompra actual en el formulario
      let ordenActualizada = null;
      if (ordenId) {
        ordenActualizada = await getOrdenCompraPorId(ordenId);
        setEditing(ordenActualizada);
      }

      // Recargar lista en segundo plano
      cargarOrdenes();

      // Se muestra la recepción actualizada (lo recibido, lo pendiente y la guía recién registrada)
      if (ordenActualizada) await abrirRecepciones(ordenActualizada);
      else setKardexDocumentoActual(null);
    } catch (error) {
      console.error("Error al generar movimiento:", error);

      const mensajeError = mensajeDeError(error, "No se pudo generar el movimiento de almacén");

      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: mensajeError,
        life: 7000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleExportar = async (tipo, confirmado = false) => {
    // El Registro de Compras SUNAT es por periodo: no se exporta con "Todos" seleccionado
    if (!empresaIdSelector || !periodoSeleccionado || periodoSeleccionado === PERIODO_TODOS) {
      toast.current?.show({
        severity: "warn",
        summary: "Advertencia",
        detail: "Debe seleccionar Empresa y Periodo",
        life: 3000,
      });
      return;
    }

    try {
      const params = {
        empresaId: empresaIdSelector,
        periodoContableId: periodoSeleccionado,
      };

      let blob;
      let filename;

      // Regla del Registro de Compras: solo fiscales con la detracción pagada hasta el quinto día hábil del mes siguiente
      const { idsElegibles, excluidas, plazoDetraccion, idsCreditoPosterior = [] } = await obtenerElegiblesRegistroCompras(params);
      const elegibles = new Set(idsElegibles.map(Number));

      // Antes de imprimir se informa qué documentos con detracción no cancelada quedarán fuera, para que el usuario
      // pueda corregirlos (pagar la detracción en Tesorería) o continuar sabiendo que no saldrán.
      if (excluidas.length > 0 && !confirmado) {
        setDialogExcluidasRegistro({ tipo, excluidas, plazo: plazoDetraccion });
        return;
      }

      if (tipo === 'sunat') {
        blob = await exportarRegistroComprasSUNAT(params);
        const empresaData = empresas.find(e => Number(e.id) === Number(empresaIdSelector));
        const periodoData = periodosContables.find(p => Number(p.id) === Number(periodoSeleccionado));
        const ruc = empresaData?.ruc || "00000000000";
        const anio = periodoData?.anio || new Date().getFullYear();
        const mes = String(periodoData?.mes || 1).padStart(2, '0');
        filename = `LE_${ruc}_${anio}${mes}00_080100_00_1_1_1.txt`;
      } else if (tipo === 'excel' || tipo === 'pdf') {
        // Usar ordenesFiltradas que ya tiene TODOS los filtros aplicados
        let ordenesParaExportar = ordenesFiltradas.filter(oc =>
          oc.comprobanteRecibido === true &&
          oc.esGerencial === false &&
          ![38, 40].includes(Number(oc.estadoId)) &&
          elegibles.has(Number(oc.id))
        );

        // Compras de meses anteriores cuya detracción se terminó de pagar en este mes: entran en este registro solo por su IGV
        // (fecha de emisión original). No están en la lista del periodo, así que se piden por id.
        const idsEnLista = new Set(ordenesParaExportar.map((oc) => Number(oc.id)));
        const idsAnteriores = idsCreditoPosterior.map(Number).filter((id) => !idsEnLista.has(id));

        if (ordenesParaExportar.length === 0 && idsAnteriores.length === 0) {
          toast.current?.show({
            severity: "warn",
            summary: "Sin datos",
            detail: "No hay órdenes de compra fiscales facturadas, con detracción pagada a tiempo, en los filtros aplicados",
            life: 3000,
          });
          return;
        }

        // La lista es liviana: el detalle completo (relaciones y montos en PEN) se pide solo de las órdenes a exportar
        const completas = await getDetalleExportacionOrdenesCompra([...ordenesParaExportar.map((oc) => oc.id), ...idsAnteriores]);
        const completaPorId = new Map(completas.map((c) => [Number(c.id), c]));
        ordenesParaExportar = [
          ...ordenesParaExportar.map((oc) => ({
            ...completaPorId.get(Number(oc.id)),
            estadoDoc: oc.estadoDoc,
          })),
          ...idsAnteriores
            .filter((id) => completaPorId.has(id))
            .map((id) => ({
              ...completaPorId.get(id),
              estadoDoc: estadosDoc.find((e) => Number(e.id) === Number(completaPorId.get(id).estadoId)),
            })),
        ];

        // Ordenar por fecha de emisión del comprobante (fechaFacturacion) ASC, igual que el TXT SUNAT
        ordenesParaExportar = ordenesParaExportar.sort((a, b) => {
          const fechaA = a.fechaFacturacion ? new Date(a.fechaFacturacion).getTime() : 0;
          const fechaB = b.fechaFacturacion ? new Date(b.fechaFacturacion).getTime() : 0;
          return fechaA - fechaB;
        });

        const empresaData = empresas.find(e => Number(e.id) === Number(empresaIdSelector));
        const periodoData = periodosContables.find(p => Number(p.id) === Number(periodoSeleccionado));
        const monedaData = monedas.find(m => m.id === "1" || Number(m.id) === 1) || { id: "1", nombreLargo: "SOLES" };

        if (!empresaData || !periodoData) {
          toast.current?.show({
            severity: "error",
            summary: "Error",
            detail: "No se encontraron datos de empresa o periodo",
            life: 3000,
          });
          return;
        }

        const reportDataPrepared = {
          empresa: {
            ruc: empresaData?.ruc || "",
            razonSocial: empresaData?.razonSocial || ""
          },
          periodo: {
            nombrePeriodo: periodoData?.nombrePeriodo || "",
            mes: periodoData?.mes,
            anio: periodoData?.anio
          },
          moneda: monedaData,
          ordenesCompra: ordenesParaExportar
        };

        setReportData(reportDataPrepared);

        if (tipo === 'excel') {
          setShowExcelViewer(true);
        } else {
          setShowPDFViewer(true);
        }
        return;
      }

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      window.URL.revokeObjectURL(url);

      toast.current?.show({
        severity: "success",
        summary: "Exportado",
        detail: "Archivo generado correctamente",
        life: 3000,
      });
    } catch (error) {
      console.error('❌ ERROR AL EXPORTAR:', error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: error.response?.data?.message || error.message || "Error al exportar",
        life: 3000,
      });
    }
  };


  const nombrePeriodoSeleccionado = () => {
    const p = periodosContables.find((x) => Number(x.id) === Number(periodoSeleccionado));
    return p?.nombrePeriodo || (p ? `${p.mes}/${p.anio}` : "el periodo");
  };

  // Declarar el periodo marca el IGV de las compras del Registro como USADO en este periodo, para que no vuelva a salir en otro
  const handleDeclararPeriodo = () => {
    confirmDialog({
      header: "Declarar periodo",
      icon: "pi pi-exclamation-triangle",
      message: `Se marcará como USADO en ${nombrePeriodoSeleccionado()} el IGV de las compras que salen en su Registro de Compras (las del periodo y las de meses anteriores con la detracción pagada y dentro de los 12 meses). Ya no podrán usarse en otro periodo. Puede deshacerlo con "Reabrir periodo declarado". ¿Continuar?`,
      acceptLabel: "Sí, declarar",
      rejectLabel: "Cancelar",
      accept: async () => {
        try {
          const r = await declararPeriodoRegistroCompras({ empresaId: empresaIdSelector, periodoContableId: periodoSeleccionado });
          toast.current?.show({
            severity: "success",
            summary: "Periodo declarado",
            detail: `${r.comprasMarcadas} compra(s) marcadas con su IGV usado en ${r.periodo} (${r.deMesesAnteriores} de meses anteriores).`,
            life: 8000,
          });
        } catch (error) {
          toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo declarar el periodo"), life: 8000 });
        }
      },
    });
  };

  const handleReabrirPeriodo = () => {
    confirmDialog({
      header: "Reabrir periodo declarado",
      icon: "pi pi-exclamation-triangle",
      message: `El IGV de las compras declaradas en ${nombrePeriodoSeleccionado()} volverá a quedar SIN USAR y podrá declararse en este u otro periodo. ¿Continuar?`,
      acceptLabel: "Sí, reabrir",
      rejectLabel: "Cancelar",
      accept: async () => {
        try {
          const r = await reabrirPeriodoRegistroCompras({ empresaId: empresaIdSelector, periodoContableId: periodoSeleccionado });
          toast.current?.show({ severity: "success", summary: "Periodo reabierto", detail: `${r.comprasLiberadas} compra(s) con el IGV otra vez sin usar.`, life: 6000 });
        } catch (error) {
          toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo reabrir el periodo"), life: 8000 });
        }
      },
    });
  };

  const abrirIgvPorVencer = async (incluirVencidas = false) => {
    try {
      const filas = await getIgvPorVencer({ empresaId: empresaIdSelector, incluirVencidas });
      setDialogIgvPorVencer({ filas, incluirVencidas });
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo consultar el IGV por vencer"), life: 8000 });
    }
  };

  const nombrePeriodoPorId = (id) => periodosContables.find((p) => Number(p.id) === Number(id))?.nombrePeriodo || "";

  // El usuario conoce qué IGV ya usó (p. ej. con el sistema anterior): aquí lo registra por documento o en bloque
  const marcarIgvSeleccionadas = async (modo) => {
    if (!ordenesSeleccionadas.length) {
      toast.current?.show({ severity: "warn", summary: "Seleccione compras", detail: "Marque en la lista las compras a las que desea cambiar el estado del IGV.", life: 5000 });
      return;
    }
    if (modo === "periodo" && (!periodoSeleccionado || periodoSeleccionado === PERIODO_TODOS)) {
      toast.current?.show({ severity: "warn", summary: "Seleccione un periodo", detail: "Elija un periodo específico en el filtro para marcar el IGV como usado en él.", life: 5000 });
      return;
    }
    try {
      const r = await establecerCreditoFiscalCompras({
        empresaId: empresaIdSelector,
        ordenesIds: ordenesSeleccionadas.map((o) => Number(o.id)),
        ...(modo === "propio" ? { usarPeriodoPropio: true } : {}),
        ...(modo === "periodo" ? { periodoContableId: periodoSeleccionado } : {}),
        ...(modo === "desmarcar" ? { desmarcar: true } : {}),
      });
      const omitidas = r.omitidas?.length ? ` No se cambiaron ${r.omitidas.length}: ${r.omitidas.map((o) => `${o.numero} (${o.motivo})`).join("; ")}` : "";
      toast.current?.show({
        severity: r.omitidas?.length ? "warn" : "success",
        summary: "IGV de compras",
        detail: `${r.actualizadas} compra(s) actualizadas.${omitidas}`,
        life: r.omitidas?.length ? 12000 : 5000,
      });
      setOrdenesSeleccionadas([]);
      cargarDatos();
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo actualizar el IGV de las compras"), life: 8000 });
    }
  };

  const abrirMarcarHasta = () => {
    const delaEmpresa = periodosContables
      .filter((p) => Number(p.empresaId) === Number(empresaIdSelector))
      .sort((a, b) => Number(b.anio) - Number(a.anio) || Number(b.mes) - Number(a.mes));
    setDialogMarcarHasta({ periodos: delaEmpresa, hastaId: null, resumen: null });
  };

  const calcularMarcarHasta = async (hastaId) => {
    try {
      const resumen = await marcarIgvUsadoHastaPeriodo({
        empresaId: empresaIdSelector,
        hastaPeriodoContableId: hastaId,
        excluirIds: ordenesSeleccionadas.map((o) => Number(o.id)),
        simular: true,
      });
      setDialogMarcarHasta((d) => ({ ...d, hastaId, resumen }));
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo calcular el marcado"), life: 8000 });
    }
  };

  const ejecutarMarcarHasta = async () => {
    try {
      const r = await marcarIgvUsadoHastaPeriodo({
        empresaId: empresaIdSelector,
        hastaPeriodoContableId: dialogMarcarHasta.hastaId,
        excluirIds: ordenesSeleccionadas.map((o) => Number(o.id)),
      });
      toast.current?.show({ severity: "success", summary: "IGV marcado como usado", detail: `${r.compras} compra(s) de ${r.periodos} periodo(s) hasta ${r.hasta}. ${r.excluidas} quedaron con el IGV por usar.`, life: 10000 });
      setDialogMarcarHasta(null);
      setOrdenesSeleccionadas([]);
      cargarDatos();
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo marcar el IGV como usado"), life: 8000 });
    }
  };

  const igvUsadoTemplate = (rowData) => {
    if (rowData.esGerencial) return "";
    return rowData.periodoCreditoFiscalId ? (
      <Tag value={`Usado ${nombrePeriodoPorId(rowData.periodoCreditoFiscalId)}`} severity="success" />
    ) : (
      <Tag value="Sin usar" severity="secondary" />
    );
  };

  // El archivo de PLAME 4ta se arma por el mes en que se pagaron los recibos: se propone el mes del periodo elegido y se puede cambiar
  const abrirPlame4ta = () => {
    const periodo = periodosContables.find((p) => Number(p.id) === Number(periodoSeleccionado));
    setPlame4taMes(periodo?.anio && periodo?.mes ? new Date(Number(periodo.anio), Number(periodo.mes) - 1, 1) : new Date());
    setPlame4taMesVisible(true);
  };

  const menuExportItems = [
    {
      label: 'Formato SUNAT 8.1 (TXT)',
      icon: 'pi pi-file',
      command: () => handleExportar('sunat')
    },
    {
      label: 'Excel Registro Compras',
      icon: 'pi pi-file-excel',
      command: () => handleExportar('excel')
    },
    {
      label: 'PDF Registro Compras',
      icon: 'pi pi-file-pdf',
      command: () => handleExportar('pdf')
    },
    { separator: true },
    {
      label: 'PLAME 4ta: recibos por honorarios (.ps4 y .4ta)',
      icon: 'pi pi-list-check',
      command: abrirPlame4ta
    },
    { separator: true },
    {
      label: 'IGV por vencer',
      icon: 'pi pi-clock',
      command: () => abrirIgvPorVencer(false)
    },
    {
      label: 'Declarar periodo (marcar IGV usado)',
      icon: 'pi pi-check-circle',
      disabled: !permisos.puedeEditar,
      command: handleDeclararPeriodo
    },
    {
      label: 'Reabrir periodo declarado',
      icon: 'pi pi-replay',
      disabled: !permisos.puedeEditar,
      command: handleReabrirPeriodo
    },
    { separator: true },
    {
      label: 'IGV usado: seleccionadas, en su propio periodo',
      icon: 'pi pi-check',
      disabled: !permisos.puedeEditar,
      command: () => marcarIgvSeleccionadas('propio')
    },
    {
      label: 'IGV usado: seleccionadas, en el periodo elegido',
      icon: 'pi pi-calendar-plus',
      disabled: !permisos.puedeEditar,
      command: () => marcarIgvSeleccionadas('periodo')
    },
    {
      label: 'IGV sin usar: seleccionadas',
      icon: 'pi pi-times',
      disabled: !permisos.puedeEditar,
      command: () => marcarIgvSeleccionadas('desmarcar')
    },
    {
      label: 'Marcar IGV usado hasta un periodo...',
      icon: 'pi pi-history',
      disabled: !permisos.puedeEditar,
      command: abrirMarcarHasta
    }
  ];


  // Nombre y, debajo, el documento con su tipo (RUC: ... / DNI: ...): los recibos por honorarios pueden registrarse con cualquiera de los dos
  const proveedorNombre = (rowData) => {
    const documento = etiquetaDocumentoIdentidad(rowData.proveedor?.numeroDocumento);
    return (
      <div>
        <div>{rowData.proveedor?.razonSocial || ""}</div>
        {documento && <div style={{ fontSize: "0.75rem", color: "#607d8b", fontWeight: 600 }}>{documento}</div>}
      </div>
    );
  };

  const requerimientoTemplate = (rowData) => {
    return (
      rowData.requerimientoCompra?.numeroDocumento ||
      rowData.requerimientoCompra?.nroDocumento ||
      ""
    );
  };

  // Template para Centro de Costo con tags profesionales
  const centroCostoTemplate = (rowData) => {
    const centroCosto = rowData.centroCosto;

    if (!centroCosto) {
      return <span style={{ color: "#999" }}>-</span>;
    }

    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
        {/* Categoría */}
        {centroCosto.categoria && (
          <Tag
            value={centroCosto.categoria.nombre}
            severity="info"
            style={{
              fontWeight: "bold",
              fontSize: "0.7rem",
              backgroundColor: "#2196F3",
              color: "#FFFFFF"
            }}
          />
        )}
        {/* ParentCentroID (Subcategoría) */}
        {centroCosto.ParentCentroID && (
          <Tag
            value={centroCosto.ParentCentroID}
            severity="warning"
            style={{
              fontWeight: "500",
              fontSize: "0.7rem",
              backgroundColor: "#FF9800",
              color: "#FFFFFF"
            }}
          />
        )}
        {/* Descripción */}
        <Tag
          value={centroCosto.Descripcion || centroCosto.Nombre}
          severity="success"
          style={{
            fontSize: "0.7rem",
            backgroundColor: "#4CAF50",
            color: "#FFFFFF"
          }}
        />
      </div>
    );
  };

  // ⭐ AGREGADO: Template para Activo Afecto con tags profesionales
  const activoAfectoTemplate = (rowData) => {
    const activo = rowData.activoAfecto;

    if (!activo) {
      return <span style={{ color: "#999" }}>-</span>;
    }

    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
        {/* Tipo de Activo */}
        {activo.tipo && (
          <Tag
            value={activo.tipo.nombre}
            severity="info"
            style={{
              fontWeight: "bold",
              fontSize: "0.7rem",
              backgroundColor: "#673AB7",
              color: "#FFFFFF"
            }}
          />
        )}
        {/* Nombre del Activo */}
        <Tag
          value={activo.nombre}
          severity="success"
          style={{
            fontSize: "0.7rem",
            backgroundColor: "#00BCD4",
            color: "#FFFFFF",
            fontWeight: "500"
          }}
        />
      </div>
    );
  };

  // Template para Submódulo Origen con color dinámico
  const submoduloOrigenTemplate = (rowData) => {
    if (!rowData.submoduloOrigen) {
      return <span style={{ color: "#999" }}>-</span>;
    }

    // Mapeo de colores por submódulo
    const coloresSubmodulo = {
      "Rendición de Gastos": "#9333EA", // Morado
      "CXP": "#EF4444", // Rojo
      "RRHH": "#3B82F6", // Azul
      "Inventario": "#10B981", // Verde
      "Producción": "#F59E0B", // Naranja
      "Compras": "#EAB308", // Amarillo
    };

    const nombreSubmodulo = rowData.submoduloOrigen.nombre || "";
    const colorFondo = coloresSubmodulo[nombreSubmodulo] || "#6B7280"; // Gris por defecto

    return (
      <Tag
        value={nombreSubmodulo}
        style={{
          backgroundColor: colorFondo,
          color: "#FFFFFF",
          fontWeight: "600",
          fontSize: "0.7rem",
          padding: "0.25rem 0.5rem",
        }}
      />
    );
  };

  // Template para Proceso Origen ID (compacto)
  const procesoOrigenIdTemplate = (rowData) => {
    if (!rowData.procesoOrigenId) {
      return <span style={{ color: "#999" }}>-</span>;
    }
    return (
      <span style={{ fontSize: "0.75rem", color: "#374151" }}>
        {rowData.procesoOrigenId}
      </span>
    );
  };

  // Handler para ver origen de la orden
  const handleVerOrigen = (rowData) => {
    if (!rowData.submoduloOrigen?.nombreModeloOrigen || !rowData.procesoOrigenId) {
      toast.current?.show({
        severity: "warn",
        summary: "Sin Origen",
        detail: "Esta orden no tiene un origen asociado",
        life: 3000,
      });
      return;
    }

    setOrigenData({
      nombreModeloOrigen: rowData.submoduloOrigen.nombreModeloOrigen,
      procesoOrigenId: rowData.procesoOrigenId,
    });
    setShowOrigenViewer(true);
  };

  // Template para Tipo Documento Interno
  const tipoDocumentoInternoTemplate = (rowData) => {
    return rowData.tipoDocumento?.codigo || "-";
  };

  // Template para Tipo Documento Final
  const tipoDocumentoFinalTemplate = (rowData) => {
    return rowData.tipoDocumentoFinal?.codigo || "-";
  };

  // Template para Número Documento Final
  const numeroDocumentoFinalTemplate = (rowData) => {
    return rowData.numeroDocumentoFinal || "-";
  };

  // Template para Fecha Facturación
  const fechaFacturacionTemplate = (rowData) => {
    return formatearFecha(rowData.fechaFacturacion, "-");
  };

  // Template para Total con color de fondo de moneda
  const totalTemplate = (rowData) => {
    const simbolo = rowData.moneda?.simbolo || "";
    const total = formatearNumero(rowData.total || 0, 2);
    const colorFondo = rowData.moneda?.colorFondo || "#ffffff";

    return (
      <div
        style={{
          backgroundColor: colorFondo,
          padding: "4px 8px",
          borderRadius: "4px",
          fontWeight: "bold",
          textAlign: "right",
        }}
      >
        {simbolo} {total}
      </div>
    );
  };

  const estadoTemplate = (rowData) => {
    const estado = rowData.estado?.descripcion || "";
    let severity = "info";

    if (estado.includes("PENDIENTE")) severity = "warning";
    if (estado.includes("APROBAD")) severity = "success";
    if (estado.includes("ANULAD")) severity = "danger";

    return <Tag value={estado} severity={severity} />;
  };

  const fechaTemplate = (rowData, field) => {
    return formatearFecha(rowData[field], "");
  };

  const monedaTemplate = (rowData) => {
    return rowData.moneda?.codigoSunat || "";
  };

  const tipoCambioTemplate = (rowData) => {
    return rowData.tipoCambio
      ? Number(rowData.tipoCambio).toLocaleString("es-PE", {
        minimumFractionDigits: 4,
        maximumFractionDigits: 4,
      })
      : "";
  };

  const igvTemplate = (rowData) => {
    return rowData.esExoneradoAlIGV ? (
      <Tag value="EXONERADO" severity="danger" />
    ) : (
      <Tag value="AFECTO" severity="success" />
    );
  };

  // ========================================
  // TEMPLATE: Impuestos Tributarios Unificado
  // ========================================
  // Muestra en una sola columna: Detracción, Retención o Percepción
  // REGLA CONTABLE: Solo uno aplica por documento (nunca se mezclan)
  // Prioridad: Detracción > Retención > Percepción
  // ========================================
  const impuestoTributarioTemplate = (rowData) => {
    // Retención de renta de 4ta categoría (recibos por honorarios): es independiente de detracción, retención de IGV y percepción, por eso va aparte
    const renta4ta =
      rowData.aplicaImpuestoRenta && Number(rowData.montoImpuestoRenta) > 0 ? (
        <Tag
          value={`🧾 Renta 4ta ${Number(rowData.porcentajeImpuestoRenta || 0).toFixed(2)}% · ${rowData.moneda?.simbolo || ""} ${formatearNumero(rowData.montoImpuestoRenta, 2)}`}
          severity="danger"
          style={{ fontSize: "0.75rem" }}
        />
      ) : null;
    if (renta4ta && !rowData.aplicaDetraccion && !rowData.aplicaRetencion && !rowData.aplicaPercepcion) {
      return <div style={{ textAlign: "center" }}>{renta4ta}</div>;
    }
    // Detracción (prioridad 1)
    if (rowData.aplicaDetraccion) {
      return (
        <div style={{ textAlign: "center" }}>
          <Tag
            value={`📊 Detrac ${Number(rowData.porcentajeDetraccion || 0).toFixed(2)}%`}
            severity="warning"
            style={{ fontSize: "0.75rem" }}
          />
        </div>
      );
    }

    // Retención (prioridad 2 - solo si NO hay detracción)
    if (rowData.aplicaRetencion) {
      return (
        <div style={{ textAlign: "center" }}>
          <Tag
            value={`💰 Reten ${Number(rowData.porcentajeRetencion || 0).toFixed(2)}%`}
            severity="help"
            style={{ fontSize: "0.75rem" }}
          />
        </div>
      );
    }

    // Percepción (prioridad 3 - solo si NO hay detracción ni retención)
    if (rowData.aplicaPercepcion) {
      return (
        <div style={{ textAlign: "center" }}>
          <Tag
            value={`📈 Percep ${Number(rowData.porcentajePercepcion || 0).toFixed(2)}%`}
            severity="info"
            style={{ fontSize: "0.75rem" }}
          />
        </div>
      );
    }

    // Sin impuestos tributarios
    return <span style={{ color: "#999" }}>-</span>;
  };

  // ✅ Calcular totales por tipo de documento y moneda
  const calcularTotalesPorTipoYMoneda = () => {
    const totalesPorTipo = {};
    let totalGeneralSoles = 0;
    let totalGeneralDolares = 0;
    let simboloSoles = "S/";
    let simboloDolares = "$";
    let colorFondoSoles = "#FFE5B4";
    let colorFondoDolares = "#C8E6C9";

    ordenesFiltradas.forEach((orden) => {
      const total = Number(orden.total) || 0;
      const codigo = orden.tipoDocumentoFinal?.codigo || orden.tipoDocumento?.codigo || "OTROS";
      const monedaId = Number(orden.monedaId);

      // Inicializar tipo si no existe
      if (!totalesPorTipo[codigo]) {
        totalesPorTipo[codigo] = { soles: 0, dolares: 0 };
      }

      // Acumular por tipo y moneda
      if (monedaId === 1) {
        totalesPorTipo[codigo].soles += total;
        totalGeneralSoles += total;
        if (orden.moneda?.simbolo) simboloSoles = orden.moneda.simbolo;
        if (orden.moneda?.colorFondo) colorFondoSoles = orden.moneda.colorFondo;
      } else if (monedaId === 2) {
        totalesPorTipo[codigo].dolares += total;
        totalGeneralDolares += total;
        if (orden.moneda?.simbolo) simboloDolares = orden.moneda.simbolo;
        if (orden.moneda?.colorFondo) colorFondoDolares = orden.moneda.colorFondo;
      }
    });

    return {
      totalesPorTipo,
      totalGeneralSoles,
      totalGeneralDolares,
      simboloSoles,
      simboloDolares,
      colorFondoSoles,
      colorFondoDolares,
    };
  };

  // ✅ Template para footer con totales en UNA LÍNEA
  const footerTemplate = () => {
    const {
      totalesPorTipo,
      totalGeneralSoles,
      totalGeneralDolares,
      simboloSoles,
      simboloDolares,
      colorFondoSoles,
      colorFondoDolares,
    } = calcularTotalesPorTipoYMoneda();

    return (
      <div
        style={{
          padding: "8px 10px",
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          alignItems: "center",
          borderTop: "2px solid #dee2e6",
        }}
      >
        {/* INICIO: alcance de la consulta (empresa, fechas, tipo de libro y cantidad). Una sola línea; si no cabe, baja a la siguiente */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
          <span style={{ fontSize: "0.75rem", fontWeight: "bold", color: "#495057" }}>Mostrando:</span>
          <Tag
            icon="pi pi-building"
            severity="info"
            style={{ fontSize: "0.75rem" }}
            value={`Empresa: ${empresas.find((e) => Number(e.id) === Number(empresaSeleccionada))?.razonSocial || "Todas las empresas"}`}
          />
          <Tag
            icon="pi pi-calendar"
            severity="info"
            style={{ fontSize: "0.75rem" }}
            value={
              rangoFechaDocumento && rangoFechaDocumento[0]
                ? rangoFechaDocumento[1]
                  ? `Del ${formatearFecha(rangoFechaDocumento[0], "")} al ${formatearFecha(rangoFechaDocumento[1], "")}`
                  : `Desde el ${formatearFecha(rangoFechaDocumento[0], "")}`
                : "Todo el historial"
            }
          />
          <Tag
            icon="pi pi-book"
            severity="info"
            style={{ fontSize: "0.75rem" }}
            value={
              {
                FISCAL_SSI: "Documentos fiscales, sin saldos iniciales",
                FISCAL_CSI: "Documentos fiscales, con saldos iniciales",
                GERENCIAL: "Documentos gerenciales",
                TODOS: "Todos los documentos",
              }[filtroTipoLibro] || "Todos los documentos"
            }
          />
          <Tag
            icon="pi pi-list"
            severity="success"
            style={{ fontSize: "0.75rem" }}
            value={`${ordenesFiltradas.length} documentos`}
          />
        </div>

        {/* Totales por tipo documento */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            alignItems: "center",
          }}
        >
          {Object.entries(totalesPorTipo)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([codigo, montos]) => {
              // Solo mostrar si hay montos
              if (montos.soles === 0 && montos.dolares === 0) return null;

              return (
                <div
                  key={codigo}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  {/* Label del tipo */}
                  <span style={{ fontSize: "0.75rem", fontWeight: "bold", color: "#495057" }}>
                    {codigo}:
                  </span>

                  {/* Soles */}
                  {montos.soles !== 0 && (
                    <span
                      style={{
                        backgroundColor: colorFondoSoles,
                        padding: "2px 6px",
                        borderRadius: "3px",
                        fontSize: "0.75rem",
                        fontWeight: "bold",
                        color: montos.soles < 0 ? "#c0392b" : "#000",
                      }}
                    >
                      {simboloSoles} {formatearNumero(montos.soles, 2)}
                    </span>
                  )}

                  {/* Dólares */}
                  {montos.dolares !== 0 && (
                    <span
                      style={{
                        backgroundColor: colorFondoDolares,
                        padding: "2px 6px",
                        borderRadius: "3px",
                        fontSize: "0.75rem",
                        fontWeight: "bold",
                        color: montos.dolares < 0 ? "#c0392b" : "#000",
                      }}
                    >
                      {simboloDolares} {formatearNumero(montos.dolares, 2)}
                    </span>
                  )}

                  {/* Separador visual */}
                  <span style={{ color: "#dee2e6", fontWeight: "bold" }}>|</span>
                </div>
              );
            })}
        </div>

        {/* DERECHA: Total general (marginLeft auto lo empuja al extremo derecho de la línea) */}
        <div
          style={{
            marginLeft: "auto",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            border: "2px solid #3498db",
            borderRadius: "4px",
            padding: "4px 10px",
            backgroundColor: "#f8f9fa",
          }}
        >
          <span style={{ fontSize: "0.9rem", fontWeight: "bold", color: "#2c3e50" }}>
            TOTAL:
          </span>

          {totalGeneralSoles !== 0 && (
            <span
              style={{
                backgroundColor: colorFondoSoles,
                padding: "3px 8px",
                borderRadius: "3px",
                fontSize: "0.95rem",
                fontWeight: "bold",
                color: totalGeneralSoles < 0 ? "#c0392b" : "#000",
              }}
            >
              {simboloSoles} {formatearNumero(totalGeneralSoles, 2)}
            </span>
          )}

          {totalGeneralDolares !== 0 && (
            <span
              style={{
                backgroundColor: colorFondoDolares,
                padding: "3px 8px",
                borderRadius: "3px",
                fontSize: "0.95rem",
                fontWeight: "bold",
                color: totalGeneralDolares < 0 ? "#c0392b" : "#000",
              }}
            >
              {simboloDolares} {formatearNumero(totalGeneralDolares, 2)}
            </span>
          )}
        </div>
      </div>
    );
  };
  const accionesTemplate = (rowData) => {
    const tieneOrigen = rowData.submoduloOrigen?.nombreModeloOrigen && rowData.procesoOrigenId;
    const tooltipOrigen = tieneOrigen
      ? `Ver ${rowData.submoduloOrigen.nombre} #${rowData.procesoOrigenId}`
      : "Esta orden no tiene origen";

    return (
      <div style={{ display: "flex", gap: "0.25rem", justifyContent: "center" }}>
        <Button
          icon="pi pi-link"
          rounded
          text
          severity="info"
          onClick={() => handleVerOrigen(rowData)}
          disabled={!tieneOrigen}
          tooltip={tooltipOrigen}
          tooltipOptions={{ position: "top" }}
          style={{
            opacity: tieneOrigen ? 1 : 0.3,
            cursor: tieneOrigen ? "pointer" : "not-allowed",
          }}
        />
        <Button
          icon="pi pi-pencil"
          rounded
          text
          severity="warning"
          onClick={() => handleEdit(rowData)}
          tooltip="Editar"
          tooltipOptions={{ position: "top" }}
        />
        <Button
          icon="pi pi-trash"
          rounded
          text
          severity="danger"
          onClick={() => handleDelete(rowData)}
          tooltip="Eliminar"
          tooltipOptions={{ position: "top" }}
        />
      </div>
    );
  };

  return (
    <div className="p-fluid">
      <Toast ref={toast} />
      <Menu model={menuExportItems} popup ref={menuExport} />

      <Dialog
        header="PLAME renta de 4ta categoría - recibos por honorarios"
        visible={plame4taMesVisible}
        style={{ width: "min(560px, 96vw)" }}
        modal
        onHide={() => setPlame4taMesVisible(false)}
      >
        <div style={{ background: "#edf2ff", border: "1px solid #bac8ff", borderRadius: 8, padding: "10px 14px", marginBottom: 14, color: "#364fc7", fontSize: 13 }}>
          <strong>¿Qué se genera?</strong> Los archivos de importación del PDT PLAME (formulario 0601) con los <b>recibos por honorarios</b> registrados en Compras:
          <ul style={{ margin: "6px 0 0", paddingLeft: 18, lineHeight: 1.5 }}>
            <li><b>.ps4</b>: los datos de cada prestador (tipo y número de documento, apellidos y nombres).</li>
            <li><b>.4ta</b>: el detalle de cada comprobante (serie, número, monto, fecha de emisión y de pago, y si tuvo retención de 4ta categoría).</li>
            <li>PLAME declara el recibo en el mes en que se <b>paga</b>, no en el mes de la compra: elija el <b>mes de pago</b>.</li>
            <li>En la siguiente ventana marque los recibos que desea incluir.</li>
          </ul>
        </div>
        <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Mes de pago de los recibos (periodo del PLAME)</label>
        <Calendar value={plame4taMes} onChange={(e) => e.value && setPlame4taMes(e.value)} view="month" dateFormat="mm/yy" showIcon style={{ width: "100%" }} />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
          <Button type="button" label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={() => setPlame4taMesVisible(false)} />
          <Button
            type="button"
            label="Ver recibos y generar archivos"
            icon="pi pi-list-check"
            severity="info"
            disabled={!plame4taMes}
            onClick={() => { setPlame4taMesVisible(false); setPlame4taVisible(true); }}
          />
        </div>
      </Dialog>
      <Plame4taDialog visible={plame4taVisible} onHide={() => setPlame4taVisible(false)} empresaId={empresaIdSelector} mes={plame4taMes || new Date()} toast={toast} />

      <Dialog
        header="Documentos que no saldrán en el Registro de Compras"
        visible={!!dialogExcluidasRegistro}
        style={{ width: "70vw" }}
        modal
        onHide={() => setDialogExcluidasRegistro(null)}
        footer={
          <div>
            <Button label="Cancelar y corregir" icon="pi pi-times" className="p-button-text" onClick={() => setDialogExcluidasRegistro(null)} />
            <Button
              label="Continuar sin estos documentos"
              icon="pi pi-print"
              onClick={() => {
                const { tipo } = dialogExcluidasRegistro;
                setDialogExcluidasRegistro(null);
                handleExportar(tipo, true);
              }}
            />
          </div>
        }
      >
        {dialogExcluidasRegistro && (
          <>
            <p style={{ marginTop: 0 }}>
              Los siguientes <b>{dialogExcluidasRegistro.excluidas.length}</b> documento(s) fiscales tienen detracción y no se incluirán en el registro
              porque la detracción no está cancelada
              {dialogExcluidasRegistro.plazo ? ` hasta el ${new Date(dialogExcluidasRegistro.plazo).toLocaleDateString("es-PE")} (fin del periodo)` : ""}. Su IGV saldrá en el Registro de Compras del mes en que se pague la detracción.
              Para incluirlos, registre el pago de la detracción en Tesorería y vuelva a exportar.
            </p>
            <DataTable value={dialogExcluidasRegistro.excluidas} size="small" scrollable scrollHeight="45vh" stripedRows>
              <Column field="numeroDocumento" header="Documento" style={{ width: "12rem" }} />
              <Column field="proveedor" header="Proveedor" />
              <Column field="total" header="Total" style={{ width: "8rem" }} body={(r) => Number(r.total || 0).toFixed(2)} />
              <Column field="motivo" header="Motivo" />
            </DataTable>
          </>
        )}
      </Dialog>
      <Dialog
        header="Marcar IGV usado hasta un periodo"
        visible={!!dialogMarcarHasta}
        style={{ width: "36rem" }}
        modal
        onHide={() => setDialogMarcarHasta(null)}
        footer={
          <div>
            <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={() => setDialogMarcarHasta(null)} />
            <Button
              label="Marcar como usado"
              icon="pi pi-check"
              disabled={!dialogMarcarHasta?.resumen || dialogMarcarHasta.resumen.compras === 0}
              onClick={ejecutarMarcarHasta}
            />
          </div>
        }
      >
        {dialogMarcarHasta && (
          <>
            <p style={{ marginTop: 0 }}>
              Use esto cuando los periodos anteriores ya se declararon con otro sistema. Todas las compras fiscales de los periodos hasta el elegido
              quedarán con el IGV <b>usado en su propio periodo</b>. Las compras que <b>seleccione en la lista</b> antes de abrir esta ventana NO se
              marcan: son las que conservan el IGV por usar. Se puede deshacer con "IGV sin usar".
            </p>
            <label>Último periodo ya declarado</label>
            <Dropdown
              value={dialogMarcarHasta.hastaId}
              options={dialogMarcarHasta.periodos}
              optionLabel="nombrePeriodo"
              optionValue="id"
              placeholder="Seleccione el periodo"
              onChange={(e) => calcularMarcarHasta(e.value)}
              style={{ width: "100%" }}
            />
            {dialogMarcarHasta.resumen && (
              <p style={{ marginBottom: 0 }}>
                Se marcarán <b>{dialogMarcarHasta.resumen.compras}</b> compra(s) de <b>{dialogMarcarHasta.resumen.periodos}</b> periodo(s) hasta{" "}
                {dialogMarcarHasta.resumen.hasta}. Quedan fuera por su selección: <b>{dialogMarcarHasta.resumen.excluidas}</b>.
              </p>
            )}
          </>
        )}
      </Dialog>
      <Dialog
        header="IGV por vencer"
        visible={!!dialogIgvPorVencer}
        style={{ width: "85vw" }}
        modal
        onHide={() => setDialogIgvPorVencer(null)}
        footer={
          <div>
            <Button
              label={dialogIgvPorVencer?.incluirVencidas ? "Ocultar vencidas" : "Ver también las vencidas"}
              icon="pi pi-eye"
              className="p-button-text"
              onClick={() => abrirIgvPorVencer(!dialogIgvPorVencer?.incluirVencidas)}
            />
            <Button label="Cerrar" icon="pi pi-times" onClick={() => setDialogIgvPorVencer(null)} />
          </div>
        }
      >
        {dialogIgvPorVencer && (
          <>
            <p style={{ marginTop: 0 }}>
              Compras con detracción cuyo IGV <b>aún no se usó</b>. El IGV puede usarse hasta el último día del mes de emisión más 12 meses; pasado ese plazo
              el crédito se pierde. Si la detracción está pendiente, hay que pagarla antes del límite; si ya está pagada, incluya la compra en el Registro de
              Compras y declare el periodo. Total en soles: <b>S/ {dialogIgvPorVencer.filas.reduce((t, f) => t + Number(f.igvPEN || 0), 0).toFixed(2)}</b>
            </p>
            <DataTable value={dialogIgvPorVencer.filas} size="small" scrollable scrollHeight="55vh" stripedRows emptyMessage="No hay compras con IGV por usar">
              <Column field="numeroDocumento" header="Documento" style={{ width: "10rem" }} />
              <Column field="proveedor" header="Proveedor" />
              <Column header="Emisión" style={{ width: "7rem" }} body={(f) => new Date(f.fechaEmision).toLocaleDateString("es-PE")} />
              <Column header="IGV" style={{ width: "8rem" }} body={(f) => `${f.moneda} ${Number(f.igv).toFixed(2)}`} />
              <Column header="Detracción" style={{ width: "10rem" }} body={(f) => (f.detraccionPendiente ? `Pendiente S/ ${Number(f.saldoDetraccion).toFixed(2)}` : `Pagada ${f.fechaPagoDetraccion ? new Date(f.fechaPagoDetraccion).toLocaleDateString("es-PE") : ""}`)} />
              <Column header="Límite" style={{ width: "7rem" }} body={(f) => new Date(f.fechaLimite).toLocaleDateString("es-PE")} />
              <Column header="Días" style={{ width: "5rem" }} body={(f) => f.diasRestantes} />
              <Column
                header="Estado"
                style={{ width: "8rem" }}
                body={(f) => <Tag value={f.estado === "POR_VENCER" ? "Por vencer" : f.estado === "VENCIDO" ? "Vencido" : "Vigente"} severity={f.estado === "VENCIDO" ? "danger" : f.estado === "POR_VENCER" ? "warning" : "success"} />}
              />
              <Column field="accion" header="Qué hacer" />
            </DataTable>
          </>
        )}
      </Dialog>
      <ConfirmDialog
        visible={showConfirm}
        onHide={() => setShowConfirm(false)}
        message="¿Está seguro que desea eliminar esta orden de compra?"
        header="Confirmar eliminación"
        icon="pi pi-exclamation-triangle"
        acceptClassName="p-button-danger"
        accept={() => handleDeleteConfirm(false)}
        reject={() => setShowConfirm(false)}
      />
      <DataTable
        value={ordenesFiltradas}
        selection={ordenesSeleccionadas}
        onSelectionChange={(e) => setOrdenesSeleccionadas(e.value)}
        loading={loading}
        dataKey="id"
        paginator
        rows={25}
        rowsPerPageOptions={[25, 50, 100, 150]}
        paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
        currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} órdenes"
        size="small"
        showGridlines
        stripedRows
        sortField="id"
        sortOrder={-1}
        footer={footerTemplate}  // ✅ AGREGAR FOOTER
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
            <div
              style={{
                alignItems: "end",
                display: "flex",
                gap: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <div style={{ flex: 2 }}>
                <h3>Compras y Gastos</h3>
              </div>
              <div style={{ flex: 2.5 }}>
                <label style={{ fontWeight: "bold" }}>
                  Empresa*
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
                  onClick={handleAdd}
                  disabled={!permisos.puedeCrear || !empresaIdSelector}
                  tooltip={
                    !empresaIdSelector
                      ? "Seleccione una empresa primero"
                      : !permisos.puedeCrear
                        ? "No tiene permisos para crear"
                        : "Nueva Orden de Compra"
                  }
                  tooltipOptions={{ position: "top" }}
                  style={{ fontWeight: "bold" }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontWeight: "bold" }}>
                  Periodo Contable*
                </label>
                <Dropdown
                  value={periodoSeleccionado}
                  options={periodosFiltrados}
                  onChange={(e) => setPeriodoSeleccionado(e.value)}
                  optionLabel="nombrePeriodo"
                  optionValue="id"
                  placeholder="Seleccione Periodo"
                  filter
                  showClear
                  className="w-full"
                  disabled={!empresaIdSelector}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontWeight: "bold" }}>
                  Conciliar
                </label>
                <ImportadorSIRECompras
                  empresas={empresas}
                  empresaIdPadre={empresaIdSelector}
                  periodoIdPadre={periodoSeleccionado}
                  periodosContables={periodosContables}
                  onImportComplete={cargarOrdenes}
                  toast={toast}
                />
              </div>
              <div style={{ flex: 1.5 }}>
                <label style={{ fontWeight: "bold" }}>
                  Obtener
                </label>
                <BotonDescargarPDFsMasivoSunat
                  documentosSeleccionados={ordenesSeleccionadas.map(orden => ({
                    id: orden.id,
                    empresaId: orden.empresaId,
                    rucEmisorReceptor: orden.proveedor?.numeroDocumento,
                    tipoDocCodigo: orden.tipoDocumentoFinal?.codigoSunat,
                    serie: orden.numSerieDocFinal,
                    numero: orden.numCorreDocFinal,
                    fechaEmision: orden.fechaDocumento,
                    moduloDestino: "orden-compra"
                  }))}
                  onComplete={(resultados) => {
                    cargarOrdenes();
                  }}
                  disabled={!empresaIdSelector || !periodoSeleccionado || ordenesSeleccionadas.length === 0}
                  tooltip={
                    !empresaIdSelector
                      ? "Seleccione una empresa primero"
                      : !periodoSeleccionado
                        ? "Seleccione un periodo primero"
                        : ordenesSeleccionadas.length === 0
                          ? "Seleccione al menos una orden de compra"
                          : `Generar PDFs de ${ordenesSeleccionadas.length} documentos seleccionados`
                  }
                  toast={toast}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontWeight: "bold" }}>
                  Regeneración
                </label>
                <Button
                  label="Masiva"
                  icon="pi pi-refresh"
                  className="p-button-warning"
                  onClick={() => setShowRegeneracionMasiva(true)}
                  tooltip="Regenerar CxP y Asientos de todas las órdenes filtradas"
                  style={{ width: "100%" }}
                />
              </div>

              <div style={{ flex: 1 }}>
                <label style={{ fontWeight: "bold" }}>
                  Consultar
                </label>
                <Button
                  icon="pi pi-search"
                  label="Stock"
                  onClick={() => setShowConsultaStock(true)}
                  className="p-button-info"
                  tooltip="Consultar stock de productos"
                  tooltipOptions={{ position: "bottom" }}
                />
              </div>
              {/* Filtro Tipo Libro */}
              <div style={{ flex: 1.5 }}>
                <label style={{ fontWeight: "bold" }}>
                  Tipo Libro
                </label>
                <FiltroTipoLibroButton
                  value={filtroTipoLibro}
                  onChange={setFiltroTipoLibro}
                  style={{ width: "100%" }}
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
              <div style={{ flex: 1, minWidth: "200px" }}>
                <label style={{ fontWeight: "bold" }}>
                  Filtros Avanzados:
                </label>
                <Button
                  label="Dcmto, Proveedor, Producto"
                  icon="pi pi-filter"
                  onClick={abrirFiltrosAvanzados}
                  className="p-button-outlined"
                  badge={totalFiltrosAvanzados > 0 ? String(totalFiltrosAvanzados) : null}
                  badgeClassName="p-badge-info"
                  style={{
                    width: "100%",
                    fontWeight: "bold",
                    justifyContent: "flex-start",
                  }}
                  disabled={loading}
                  tooltip={
                    totalFiltrosAvanzados > 0
                      ? `${totalFiltrosAvanzados} filtros activos`
                      : "Filtrar por tipos de documento, proveedores y productos"
                  }
                  tooltipOptions={{ position: "top" }}
                />
                {/* OverlayPanel de Filtros Avanzados */}
                <OverlayPanel
                  ref={opFiltrosAvanzados}
                  style={{ width: "450px" }}
                  onShow={() => setPanelFiltrosAbierto(true)}
                  onHide={() => setPanelFiltrosAbierto(false)}
                >
                  <div style={{ padding: "10px" }}>
                    <h3 style={{ marginTop: 0, marginBottom: "15px", color: "#2c3e50" }}>
                      <i className="pi pi-filter" style={{ marginRight: "8px" }}></i>
                      Filtros Avanzados
                    </h3>

                    {/* Tipo Documento Interno */}
                    <div style={{ marginBottom: "20px" }}>
                      <label htmlFor="tipoDocInternoTemp" style={{ fontWeight: "bold", display: "block", marginBottom: "8px" }}>
                        Tipo Documento Interno
                      </label>
                      <MultiSelect
                        id="tipoDocInternoTemp"
                        value={tiposDocInternoTemp}
                        options={opcionesPanel.tiposInterno.map((t) => ({
                          label: `${t.codigo || ""} - ${t.descripcion || t.nombre || ""}`,
                          value: Number(t.id),
                        }))}
                        onChange={(e) => cambiarFacetaTemp("tiposInterno", e.value)}
                        placeholder="Seleccionar tipos"
                        optionLabel="label"
                        optionValue="value"
                        display="chip"
                        filter
                        showSelectAll={true}
                        selectAllLabel="Seleccionar Todos"
                        style={{ width: "100%" }}
                        maxSelectedLabels={3}
                        emptyMessage="No hay tipos disponibles con los filtros actuales"
                      />
                      <small style={{ color: "#6c757d", display: "block", marginTop: "5px" }}>
                        {opcionesPanel.tiposInterno.length} tipo(s) disponible(s)
                      </small>
                    </div>

                    {/* Tipo Documento Final */}
                    <div style={{ marginBottom: "20px" }}>
                      <label htmlFor="tipoDocFinalTemp" style={{ fontWeight: "bold", display: "block", marginBottom: "8px" }}>
                        Comprobante Final
                      </label>
                      <MultiSelect
                        id="tipoDocFinalTemp"
                        value={tiposDocFinalTemp}
                        options={opcionesPanel.tiposFinal.map((t) => ({
                          label: `${t.codigo || ""} - ${t.descripcion || t.nombre || ""}`,
                          value: Number(t.id),
                        }))}
                        onChange={(e) => cambiarFacetaTemp("tiposFinal", e.value)}
                        placeholder="Seleccionar comprobantes"
                        optionLabel="label"
                        optionValue="value"
                        display="chip"
                        filter
                        showSelectAll={true}
                        selectAllLabel="Seleccionar Todos"
                        style={{ width: "100%" }}
                        maxSelectedLabels={3}
                        emptyMessage="No hay comprobantes disponibles con los filtros actuales"
                      />
                      <small style={{ color: "#6c757d", display: "block", marginTop: "5px" }}>
                        {opcionesPanel.tiposFinal.length} comprobante(s) disponible(s)
                      </small>
                    </div>

                    {/* Proveedores (múltiple) */}
                    <div style={{ marginBottom: "20px" }}>
                      <label htmlFor="proveedoresTemp" style={{ fontWeight: "bold", display: "block", marginBottom: "8px" }}>
                        Proveedores
                      </label>
                      <MultiSelect
                        id="proveedoresTemp"
                        value={proveedoresTemp}
                        options={opcionesPanel.proveedores.map((p) => ({
                          label: p.razonSocial,
                          value: Number(p.id),
                        }))}
                        onChange={(e) => cambiarFacetaTemp("proveedores", e.value)}
                        placeholder="Seleccionar proveedores"
                        optionLabel="label"
                        optionValue="value"
                        display="chip"
                        filter
                        showSelectAll={true}
                        selectAllLabel="Seleccionar Todos"
                        style={{ width: "100%" }}
                        maxSelectedLabels={3}
                        emptyMessage="No hay proveedores disponibles con los filtros actuales"
                      />
                      <small style={{ color: "#6c757d", display: "block", marginTop: "5px" }}>
                        {opcionesPanel.proveedores.length} proveedor(es) disponible(s)
                      </small>
                    </div>

                    {/* Productos del detalle (múltiple) */}
                    <div style={{ marginBottom: "20px" }}>
                      <label htmlFor="productosTemp" style={{ fontWeight: "bold", display: "block", marginBottom: "8px" }}>
                        Productos del detalle
                      </label>
                      <MultiSelect
                        id="productosTemp"
                        value={productosTemp}
                        options={opcionesPanel.productos.map((p) => ({
                          label: p.descripcionArmada,
                          value: Number(p.id),
                        }))}
                        onChange={(e) => cambiarFacetaTemp("productos", e.value)}
                        placeholder="Seleccionar productos"
                        optionLabel="label"
                        optionValue="value"
                        display="chip"
                        filter
                        showSelectAll={true}
                        selectAllLabel="Seleccionar Todos"
                        style={{ width: "100%" }}
                        maxSelectedLabels={3}
                        emptyMessage="No hay productos disponibles con los filtros actuales"
                      />
                      <small style={{ color: "#6c757d", display: "block", marginTop: "5px" }}>
                        {opcionesPanel.productos.length} producto(s) disponible(s) · Muestra órdenes que contengan al menos uno
                      </small>
                    </div>

                    {/* Botones de acción */}
                    <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", borderTop: "1px solid #dee2e6", paddingTop: "15px" }}>
                      <Button
                        label="Limpiar"
                        icon="pi pi-times"
                        onClick={limpiarFiltrosAvanzados}
                        className="p-button-text p-button-secondary"
                      />
                      <Button
                        label="Cancelar"
                        icon="pi pi-ban"
                        onClick={cancelarFiltrosAvanzados}
                        className="p-button-text"
                      />
                      <Button
                        label="Aplicar"
                        icon="pi pi-check"
                        onClick={aplicarFiltrosAvanzados}
                        className="p-button-success"
                      />
                    </div>
                  </div>
                </OverlayPanel>
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="busquedaDocumento" style={{ fontWeight: "bold" }}>
                  N° Dcmto / #ID
                </label>
                <InputText
                  id="busquedaDocumento"
                  value={busquedaDocumento}
                  onChange={(e) => setBusquedaDocumento(e.target.value)}
                  placeholder="N°Doc (#ID buscar)"
                  style={{ width: "100%" }}
                  disabled={loading}
                />
              </div>
              <div style={{ flex: 1, minWidth: "200px" }}>
                <label style={{ fontWeight: "bold" }}>
                  Rango Fecha Documento:
                </label>
                {/* Calendario y atajos en UNA sola línea: los atajos van en un menú emergente para no agregar alto al filtro */}
                <div style={{ display: "flex", gap: 4, alignItems: "stretch" }}>
                  <Calendar
                    value={rangoFechaDocumento}
                    onChange={(e) => setRangoFechaDocumento(e.value)}
                    selectionMode="range"
                    dateFormat="dd/mm/yy"
                    placeholder="Seleccione rango"
                    showIcon
                    style={{ flex: 1 }}
                    disabled={loading}
                    readOnlyInput
                  />
                  <Button
                    type="button"
                    icon="pi pi-clock"
                    className="p-button-outlined"
                    onClick={(e) => menuAtajosFecha.current.toggle(e)}
                    disabled={loading}
                    tooltip="Atajos de rango: 30 días, 3 meses, año o todo el historial"
                    tooltipOptions={{ position: "top" }}
                    style={{ width: "auto" }}
                  />
                  <Menu
                    popup
                    ref={menuAtajosFecha}
                    model={[
                      { label: "Últimos 30 días", command: () => setRangoFechaDocumento(rangoUltimosDias(30)) },
                      { label: "Últimos 3 meses", command: () => setRangoFechaDocumento(rangoUltimosDias(90)) },
                      { label: "Último año", command: () => setRangoFechaDocumento(rangoUltimosDias(365)) },
                      { label: "Todo el historial", command: () => setRangoFechaDocumento(null) },
                    ]}
                  />
                </div>
              </div>
              {/* Botón: Asignar Centro de Costo Masivo */}
              <div style={{ flex: 1 }}>
                <Button
                  label="Asignar C.Costo"
                  icon="pi pi-tag"
                  className="p-button-help"
                  onClick={() => setShowAsignarCentroCostoDialog(true)}
                  disabled={loading || ordenesSeleccionadas.length === 0}
                  tooltip={
                    ordenesSeleccionadas.length === 0
                      ? "Seleccione órdenes primero"
                      : `Asignar centro de costo a ${ordenesSeleccionadas.length} orden(es)`
                  }
                  tooltipOptions={{ position: "bottom" }}
                />
              </div>

              {/* ⭐ AGREGADO: Botón Asignar Activo Masivo */}
              <div style={{ flex: 1 }}>
                <Button
                  label="Asignar Activo"
                  icon="pi pi-briefcase"
                  className="p-button-info"
                  onClick={() => setShowAsignarActivoDialog(true)}
                  disabled={loading || ordenesSeleccionadas.length === 0}
                  tooltip={
                    ordenesSeleccionadas.length === 0
                      ? "Seleccione órdenes para asignar activo"
                      : `Asignar activo a ${ordenesSeleccionadas.length} orden(es)`
                  }
                  tooltipOptions={{ position: "bottom" }}
                />
              </div>

              <div style={{ flex: 1 }}>
                <ReemplazarProductoMasivoButton
                  modo="DOCUMENTOS"
                  alcanceDocumentos={{ ordenCompraIds: (ordenesSeleccionadas || []).map((o) => Number(o.id)) }}
                  disabled={!permisos.puedeEditar}
                  onExito={cargarOrdenes}
                  label="Reemplazar prod."
                />
              </div>

              <div style={{ flex: 1.5 }}>
                <Button
                  label="Exportar XLS PDF TXT SUNAT"
                  icon="pi pi-download"
                  className="p-button-secondary"
                  onClick={(e) => menuExport.current.toggle(e)}
                  disabled={!empresaIdSelector || !periodoSeleccionado || periodoSeleccionado === PERIODO_TODOS}
                  tooltip={periodoSeleccionado === PERIODO_TODOS ? "Seleccione un periodo específico para exportar" : undefined}
                  tooltipOptions={{ position: "top" }}
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 0.25 }}>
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
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 0.25 }}>
                <Button
                  icon="pi pi-filter-slash"
                  className="p-button-secondary"
                  outlined
                  onClick={limpiarFiltros}
                  disabled={loading}
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontWeight: "bold" }}>
                  Unidad Negocio
                </label>
                {/* Filtro de Unidad de Negocio - Compacto */}
                <UnidadNegocioFilter />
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
              <div style={{ flex: 1 }}>
                <label htmlFor="estadoFiltro" style={{ fontWeight: "bold" }}>
                  Estado
                </label>
                <Dropdown
                  id="estadoFiltro"
                  value={estadoSeleccionado}
                  options={estadosUnicos}
                  onChange={(e) => setEstadoSeleccionado(e.value)}
                  placeholder="Todos"
                  optionLabel="label"
                  optionValue="value"
                  showClear
                  disabled={loading}
                  filter
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="recepcionFiltro" style={{ fontWeight: "bold" }}>
                  Recepción de mercadería
                </label>
                <Dropdown
                  id="recepcionFiltro"
                  value={recepcionFiltro}
                  options={[
                    { label: "Pendientes de recepción (sin recibir o parcial)", value: "PENDIENTE" },
                    { label: "Sin recibir", value: "SIN_RECIBIR" },
                    { label: "Recepción parcial", value: "PARCIAL" },
                    { label: "Recepción completa", value: "COMPLETA" },
                    { label: "Con exceso", value: "EXCESO" },
                  ]}
                  onChange={(e) => setRecepcionFiltro(e.value)}
                  placeholder="Todas"
                  optionLabel="label"
                  optionValue="value"
                  showClear
                  disabled={loading}
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="centroCostoFiltro" style={{ fontWeight: "bold" }}>
                  Centro de Costo
                </label>
                <Dropdown
                  id="centroCostoFiltro"
                  value={centroCostoSeleccionado}
                  options={centrosCosto.map((c) => ({
                    label: `${c.categoria?.nombre || ''} - ${c.ParentCentroID || ''} - ${c.Descripcion || c.Nombre}`.trim(),
                    value: Number(c.id),
                  }))}
                  onChange={(e) => setCentroCostoSeleccionado(e.value)}
                  placeholder="Todos"
                  optionLabel="label"
                  optionValue="value"
                  showClear
                  filter
                  disabled={loading}
                  style={{ width: "100%" }}

                />
              </div>

              {/* ⭐ AGREGADO: Filtro por Activo Afecto */}
              <div style={{ flex: 1 }}>
                <ActivoSelector
                  value={activoSeleccionado}
                  onChange={(value) => setActivoSeleccionado(value)}
                  placeholder="Todos los activos"
                  showClear={true}
                  disabled={loading}
                />
              </div>

              <div style={{ flex: 1 }}>
                <label htmlFor="tipoAfectacionIGVFiltro" style={{ fontWeight: "bold" }}>
                  Tipo Afectación IGV
                </label>
                <Dropdown
                  id="tipoAfectacionIGVFiltro"
                  value={tipoAfectacionIGVSeleccionado}
                  options={tiposAfectacionIGVUnicos.map((t) => ({
                    label: t.nombre,
                    value: Number(t.id),
                  }))}
                  onChange={(e) => setTipoAfectacionIGVSeleccionado(e.value)}
                  placeholder="Todos"
                  optionLabel="label"
                  optionValue="value"
                  showClear
                  filter
                  disabled={loading}
                  style={{ width: "100%" }}
                />
              </div>
              {/* Filtro por Submódulo Origen */}
              <div style={{ flex: 1 }}>
                <label
                  htmlFor="filtroSubmoduloOrigen"
                  style={{
                    display: "block",
                    marginBottom: "0.5rem",
                    fontWeight: "500",
                    fontSize: "0.875rem",
                  }}
                >
                  Origen
                </label>
                <Dropdown
                  id="filtroSubmoduloOrigen"
                  value={submoduloOrigenSeleccionado}
                  options={submodulosOrigenUnicos}
                  onChange={(e) => setSubmoduloOrigenSeleccionado(e.value)}
                  optionLabel="nombre"
                  optionValue="id"
                  placeholder="Todos los orígenes"
                  showClear
                  filter
                  itemTemplate={(option) => {
                    const coloresSubmodulo = {
                      "Rendición de Gastos": "#9333EA",
                      "CXP": "#EF4444",
                      "RRHH": "#3B82F6",
                      "Inventario": "#10B981",
                      "Producción": "#F59E0B",
                      "Compras": "#EAB308",
                    };
                    const colorFondo = coloresSubmodulo[option.nombre] || "#6B7280";
                    return (
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <div
                          style={{
                            width: "12px",
                            height: "12px",
                            borderRadius: "50%",
                            backgroundColor: colorFondo,
                          }}
                        />
                        <span>{option.nombre}</span>
                      </div>
                    );
                  }}
                  style={{ width: "100%" }}
                />
              </div>
            </div>


          </div>
        }
      >
        <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} />
        <Column field="id" header="ID" style={{ width: 80 }} sortable />
        {/* Tipo Documento Interno */}
        <Column
          field="tipoDocumento.codigo"
          header="Tipo Doc Interno"
          body={tipoDocumentoInternoTemplate}
          style={{ width: 110, textAlign: "center" }}
          sortable
        />

        <Column
          field="proveedorId"
          header="Proveedor"
          body={proveedorNombre}
          sortable
        />

        {/* Tipo Documento Final */}
        <Column
          field="tipoDocumentoFinal.codigo"
          header="Tipo Doc Final"
          body={tipoDocumentoFinalTemplate}
          style={{ width: 100, textAlign: "center" }}
          sortable
        />

        {/* Número Documento Final */}
        <Column
          field="numeroDocumentoFinal"
          header="N° Doc Final"
          body={numeroDocumentoFinalTemplate}
          style={{ width: 140, textAlign: "center" }}
          sortable
        />

        {/* Fecha Facturación */}
        <Column
          field="fechaFacturacion"
          header="Fecha Fact."
          body={fechaFacturacionTemplate}
          style={{ width: 110, textAlign: "center" }}
          sortable
        />

        {/* Total con color de fondo */}
        <Column
          field="total"
          header="Total"
          body={totalTemplate}
          style={{ width: 160 }}
          sortable
        />

        <Column
          field="monedaId"
          header="Moneda"
          body={monedaTemplate}
          style={{ width: 80, textAlign: "center" }}
          sortable
        />

        <Column
          field="tipoCambio"
          header="T/C"
          body={tipoCambioTemplate}
          style={{ width: 90, textAlign: "right" }}
          bodyStyle={{ textAlign: "right" }}
          sortable
        />

        <Column
          field="estadoId"
          header="Estado"
          body={estadoTemplate}
          style={{ width: 150, textAlign: "center" }}
          sortable
        />
        <Column
          header="Recepción"
          body={recepcionTemplate}
          style={{ width: 190 }}
          sortable
          sortField="recepcion.porcentaje"
        />

        <Column
          field="periodoCreditoFiscalId"
          header="IGV"
          body={igvUsadoTemplate}
          style={{ width: 140, textAlign: "center" }}
          sortable
        />

        {/* ⭐ AGREGADO: Columna Activo Afecto */}
        <Column
          field="activoAfectoId"
          header="Activo Afecto"
          body={activoAfectoTemplate}
          style={{ width: 200 }}
          sortable
        />

        <Column
          field="esExoneradoAlIGV"
          header="IGV"
          body={igvTemplate}
          style={{ width: 110, textAlign: "center" }}
          sortable
        />
        {/* ========================================
            COLUMNA UNIFICADA: Impuestos Tributarios
            Reemplaza 3 columnas (Detrac/Reten/Percep) por 1
            Ahorra espacio y mejora legibilidad
            ======================================== */}
        <Column
          header="Imp. Trib."
          body={impuestoTributarioTemplate}
          style={{ width: 120, textAlign: "center" }}
          bodyStyle={{ textAlign: "center" }}
          tooltip="Impuestos Tributarios: Detracción, Retención, Percepción o Renta de 4ta categoría"
        />
        {/* Centro de Costo */}
        <Column
          field="centroCostoId"
          header="Centro de Costo"
          body={centroCostoTemplate}
          sortable
          style={{ minWidth: "150px" }}
        />
        {/* Submódulo Origen */}
        <Column
          field="submoduloOrigen.nombre"
          header="Origen"
          body={submoduloOrigenTemplate}
          style={{ width: 100, textAlign: "center" }}
          sortable
        />

        {/* Proceso Origen ID */}
        <Column
          field="procesoOrigenId"
          header="Proc.ID"
          body={procesoOrigenIdTemplate}
          style={{ width: 70, textAlign: "center" }}
          sortable
        />
        <Column
          header="Acciones"
          body={accionesTemplate}
          style={{ width: 150, textAlign: "center" }}
          frozen
          alignFrozen="right"
        />
      </DataTable>
      <Dialog
        header={
          editing?.id ? "Editar Orden de Compra" : "Nueva Orden de Compra"
        }
        visible={showDialog}
        style={{ width: "1300px" }}
        onHide={cerrarDialogoOrden}
        modal
        maximizable
        maximized={true}
      >
        <OrdenCompraForm
          isEdit={!!editing}
          defaultValues={editing || {}}
          empresas={empresas}
          proveedores={proveedores}
          formasPago={formasPago}
          productos={productos}
          personalOptions={personalOptions}
          tiposDocumento={tiposDocumento}
          seriesDoc={seriesDoc}
          estadosOrden={estadosDoc}
          onProveedorCreado={recargarProveedores}
          requerimientos={requerimientos}
          monedas={monedas}
          centrosCosto={centrosCosto}
          unidadesNegocio={unidadesNegocio}
          periodosContables={periodosContables}
          motivosNCND={motivosNCND}
          empresaFija={empresaSeleccionada}
          onSubmit={handleFormSubmit}
          onCancel={cerrarDialogoOrden}
          onAprobar={handleAprobar}
          onAnular={handleAnular}
          onReactivar={handleReactivar}
          onGenerarKardex={handleGenerarKardex}
          onGenerarCxP={handleGenerarCxP}
          onGenerarDesdeRequerimiento={handleGenerarDesdeRequerimiento}
          onIrAlOrigen={handleIrAlOrigen}
          onIrAMovimientoAlmacen={handleIrAMovimientoAlmacen}
          onVerRecepcion={() => editing && abrirRecepciones(editing)}
          loading={loading}
          toast={toast}
          permisos={permisos}
          readOnly={!!editing && !!editing.id && !permisos.puedeEditar}
          onRecargarRegistro={recargarOrdenActual}
        />
      </Dialog>

      <Dialog
        header="Requerimiento de Compra Origen"
        visible={showRequerimientoDialog}
        style={{ width: "1300px" }}
        onHide={() => setShowRequerimientoDialog(false)}
        modal
        maximizable
        maximized={true}
      >
        <RequerimientoCompraForm
          isEdit={true}
          defaultValues={requerimientoOrigen || {}}
          empresas={empresas}
          tiposDocumento={tiposDocumento}
          proveedores={proveedores}
          tiposProducto={tiposProducto}
          tiposEstadoProducto={tiposEstadoProducto}
          destinosProducto={destinosProducto}
          formasPago={formasPago}
          productos={productos}
          personalOptions={personalOptions}
          centrosCosto={centrosCosto}
          tiposMovimiento={tiposMovimiento}
          monedas={monedas}
          onSubmit={() => { }}
          onCancel={() => setShowRequerimientoDialog(false)}
          onAprobar={() => { }}
          onAnular={() => { }}
          onAutorizarCompra={() => { }}
          loading={false}
          toast={toast}
          permisos={{ puedeVer: true, puedeEditar: false }}
          readOnly={true}
        />
      </Dialog>

      <Dialog
        header="Movimiento de Almacén (Kardex)"
        visible={showMovimientoAlmacenDialog}
        style={{ width: "1300px" }}
        onHide={() => setShowMovimientoAlmacenDialog(false)}
        modal
        maximizable
        maximized={true}
      >
        <MovimientoAlmacenForm
          isEdit={true}
          defaultValues={movimientoAlmacenOrigen || {}}
          empresas={empresas}
          tiposDocumento={tiposDocumento}
          entidadesComerciales={proveedores}
          unidadesNegocio={unidadesNegocio}
          conceptosMovAlmacen={conceptosMovAlmacen}
          productos={productos}
          personalOptions={personalOptions}
          estadosMercaderia={estadosMercaderia}
          estadosCalidad={estadosCalidad}
          ubicacionesFisicas={ubicacionesFisicas}
          empresaFija={empresaSeleccionada}
          centrosCosto={centrosCosto}
          tiposMovimiento={tiposMovimiento}
          monedas={monedas}
          onSubmit={() => { }}
          onCancel={() => setShowMovimientoAlmacenDialog(false)}
          onCerrar={() => { }}
          onAnular={() => { }}
          onGenerarKardex={() => { }}
          loading={false}
          toast={toast}
          permisos={{ puedeVer: true, puedeEditar: false }}
          readOnly={true}
        />
      </Dialog>

      {/* Recepción de la orden: ingresos por guía y pendiente por línea */}
      <RecepcionesOrdenCompraDialog
        visible={!!recepcionDialog}
        onHide={() => {
          setRecepcionDialog(null);
          setKardexDocumentoActual(null);
        }}
        orden={recepcionDialog?.orden}
        recepcion={recepcionDialog?.recepcion}
        loading={loading}
        onGenerarIngreso={() => iniciarIngreso(recepcionDialog.orden)}
        onVerIngreso={(ingreso) => handleIrAMovimientoAlmacen(ingreso.id)}
        onRegenerarIngreso={(ingreso) => confirmarRegeneracionIngreso(recepcionDialog.orden, ingreso)}
        onEliminarIngreso={(ingreso) => confirmarEliminarIngreso(recepcionDialog.orden, ingreso)}
      />

      {/* Diálogo de generación de Kardex */}
      {kardexDocumentoActual && (
        <GenerarKardexDialog
          visible={showKardexDialog}
          onHide={() => {
            setShowKardexDialog(false);
            setKardexDocumentoActual(null);
            setKardexDatosIniciales(null);
            setKardexLineas(null);
            setKardexMovimientoId(null);
          }}
          regeneracion={Boolean(kardexMovimientoId)}
          datosIniciales={kardexDatosIniciales}
          lineasRecepcion={kardexLineas}
          tipoDocumento="ordenCompra"
          documentoId={kardexDocumentoActual.id}
          numeroDocumento={kardexDocumentoActual.numeroDocumento}
          serieDocumento={kardexDocumentoActual.serieDoc?.serie}
          entidadComercial={kardexDocumentoActual.proveedor?.razonSocial}
          entidadComercialId={kardexDocumentoActual.proveedorId}
          tipoAlmacenId={kardexDocumentoActual.serieDoc?.tipoAlmacenId}
          totalItems={kardexDocumentoActual.detalles?.length || 0}
          empresaId={kardexDocumentoActual.empresaId}
          empresaEntidadComercialId={kardexDocumentoActual.empresa?.entidadComercialId}
          fechaDocumento={kardexDocumentoActual.fechaDocumento}
          onGenerar={handleProcesarGeneracionKardex}
          loading={loading}
        />
      )}

      {/* Diálogo de Consulta de Stock */}
      <ConsultaStockForm
        visible={showConsultaStock}
        onHide={() => setShowConsultaStock(false)}
        empresaIdInicial={empresaSeleccionada}
      />

      {/* Diálogo: Asignar Centro de Costo Masivo */}
      <AsignarCentroCostoMasivo
        visible={showAsignarCentroCostoDialog}
        onHide={() => setShowAsignarCentroCostoDialog(false)}
        registrosSeleccionados={ordenesSeleccionadas.map(o => o.id)}
        onAsignar={handleAsignarCentroCosto}
        nombreModulo="órdenes de compra"
      />

      {/* ⭐ AGREGADO: Diálogo Asignar Activo Masivo */}
      <AsignarActivoMasivo
        visible={showAsignarActivoDialog}
        onHide={() => setShowAsignarActivoDialog(false)}
        registrosSeleccionados={ordenesSeleccionadas.map(o => o.id)}
        onAsignar={handleAsignarActivo}
        nombreModulo="órdenes de compra"
      />

      {/* Viewer de Origen de la Orden */}
      <OrigenAsientoViewer
        nombreModeloOrigen={origenData?.nombreModeloOrigen}
        procesoOrigenId={origenData?.procesoOrigenId}
        visible={showOrigenViewer}
        onHide={() => setShowOrigenViewer(false)}
      />

      <RegeneracionMasivaCompras
        visible={showRegeneracionMasiva}
        onHide={() => setShowRegeneracionMasiva(false)}
        registros={ordenesFiltradas
          .filter(oc => {
            if (oc.estadoId === 41) return false;
            if (oc.estadoId === 38 && (!oc.detalles || oc.detalles.length === 0)) return false;
            return true;
          })
          .map(oc => ({
            id: oc.id,
            numeroDocumento: oc.numeroDocumento,
            estadoId: oc.estadoId,
            esGerencial: oc.esGerencial,
            detalles: oc.detalles ? [{ id: 1 }] : [],
            total: oc.total,
            monedaId: oc.monedaId,
            // Datos para FASE 0 (corrección de TC con SUNAT)
            monedaCodigoSunat: oc.moneda?.codigoSunat || null,
            fechaFacturacion: oc.fechaFacturacion || null,
            tipoCambio: oc.tipoCambio,
            // Datos para NC/ND: tipo de documento y fecha del documento afectado
            tipoDocumentoCodigoSunat: oc.tipoDocumentoFinal?.codigoSunat || null,
            fechaDcmtoAfectoNCND: oc.fechaDcmtoAfectoNCND || null
          }))
        }
        onComplete={(resultados) => {
          const exitosos = resultados.filter(r => r.estado === "EXITOSO").length;
          const errores = resultados.filter(r => r.estado === "ERROR").length;

          toast.current?.show({
            severity: exitosos > 0 ? "success" : "error",
            summary: "Regeneración Completada",
            detail: `${exitosos} exitosos, ${errores} errores`,
            life: 5000
          });

          cargarOrdenes();
        }}
        toast={toast}
        aprobarOrdenCompra={aprobarOrdenCompra}
        generarCuentaPorPagar={generarCuentaPorPagar}
      />

      {/* Viewers de Reportes */}
      {showPDFViewer && (
        <TemporaryPDFViewer
          visible={showPDFViewer}
          onHide={() => setShowPDFViewer(false)}
          data={reportData}
          generatePDF={generarRegistroComprasPDF}
        />
      )}

      {showExcelViewer && (
        <TemporaryExcelViewer
          visible={showExcelViewer}
          onHide={() => setShowExcelViewer(false)}
          data={reportData}
          generateExcel={generarRegistroComprasExcel}
        />
      )}

    </div>
  );
}
