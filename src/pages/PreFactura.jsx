// src/pages/PreFactura.jsx
// Pantalla CRUD profesional para PreFactura. Cumple regla transversal ERP Megui:
// - Edición por clic en fila, borrado seguro con roles, ConfirmDialog, Toast
// - Autenticación JWT desde Zustand, normalización de IDs, documentación en espanol
// ════════════════════════════════════════════════════════════
// CONSTANTES DE MÓDULOS DEL SISTEMA
// Usadas para obtener ParametroAprobador por módulo
// ════════════════════════════════════════════════════════════
const MODULO_VENTAS = 5; // Módulo de Ventas - usado para obtener respVentasId desde ParametroAprobador

// Rango de fechas por defecto de la lista: los últimos 30 días (el servidor filtra por este rango)
const rangoUltimosDias = (dias) => {
  const hasta = new Date();
  hasta.setHours(0, 0, 0, 0);
  const desde = new Date(hasta);
  desde.setDate(desde.getDate() - dias);
  return [desde, hasta];
};
const rangoFechasPorDefecto = () => rangoUltimosDias(30);
import React, { useRef, useState, useEffect, useMemo } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { Tag } from "primereact/tag";
import { useAuthStore } from "../shared/stores/useAuthStore";
import { Badge } from "primereact/badge";
import { Menu } from "primereact/menu";
import {
  getPreFacturas,
  getDetalleExportacionPreFacturas,
  getPreFacturaPorId,
  eliminarPreFactura,
  crearPreFactura,
  actualizarPreFactura,
  actualizarTipoOperacionSunatMasivo,
  actualizarTipoAfectacionIGVMasivo,
  actualizarUnidadNegocioMasivo,
  facturarPreFacturaNegra,
  facturarPreFacturaBlanca,
  aprobarPreFactura,
  exportarRegistroVentasSUNAT,
} from "../api/preFactura";
import { getMotivoNotaCreditoDebitoActivos } from "../api/ventas/motivoNotaCreditoDebito";
import PreFacturaForm from "../components/preFactura/PreFacturaForm";
import BoleteoAutomatico from "../components/common/boleteoAutomatico";
import BotonDescargarPDFsMasivoSunat from "../components/common/BotonDescargarPDFsMasivoSunat";
import CotizacionVentasForm from "../components/cotizacionVentas/CotizacionVentasForm"; // ⬅️ AGREGAR
import MovimientoAlmacenForm from "../components/movimientoAlmacen/MovimientoAlmacenForm"; // ⬅️ AGREGAR
import ContratoServicioForm from "../components/contratoServicio/ContratoServicioForm"; // ⬅️ AGREGAR
import ConsultaStockForm from "../components/common/ConsultaStockForm";
import {
  getResponsiveFontSize,
  formatearFecha,
  formatearNumero,
  getSeverityColors,
} from "../utils/utils";
import { getEmpresas } from "../api/empresa";
import { mensajeDeError } from "../utils/mensajeError";
import { crearDetallePreFactura } from "../api/detallePreFactura";
import { ligarDescargasPreFactura } from "../api/descargaFaenaPesca";
import DescargasPendientesFacturarDialog from "../components/temporadaPesca/DescargasPendientesFacturarDialog";
import { getTiposDocumento } from "../api/tipoDocumento";
import { getEntidadesComerciales } from "../api/entidadComercial";
import { getFormasPago } from "../api/formaPago";
import { getProductos } from "../api/producto";
import { getEstadosMultiFuncion } from "../api/estadoMultiFuncion";
import { getCentrosCosto } from "../api/centroCosto";
import { getMonedas } from "../api/moneda";
import { getUnidadesNegocio } from "../api/unidadNegocio";
import { getIncoterms } from "../api/incoterm";
import { getTiposContenedor } from "../api/tipoContenedor";
import { getTiposProducto } from "../api/tipoProducto";
import { getPersonal } from "../api/personal";
import { getBancos } from "../api/banco";
import { getPeriodosContables } from "../api/contabilidad/periodoContable";
import { usePermissions } from "../hooks/usePermissions";
import ReemplazarProductoMasivoButton from "../components/common/ReemplazarProductoMasivoButton";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import EmpresaSelector from "../components/common/EmpresaSelector";
import { InputText } from "primereact/inputtext";
import ColorTag from "../components/shared/ColorTag";
import UnidadNegocioFilter from "../components/common/UnidadNegocioFilter";
import { useUnidadNegocioFilter } from "../hooks/useUnidadNegocioFilter";
import GenerarKardexDialog from "../components/common/kardex/GenerarKardexDialog";
import { generarMovimientoAlmacenPreFactura, regenerarKardexPreFactura } from "../api/preFactura";
import { useDashboardStore } from "../shared/stores/useDashboardStore";
import AuditoriaDialog from "../components/common/AuditoriaDialog";
import AsignarTipoOperacionSunatDialog from "../components/common/AsignarTipoOperacionSunatDialog";
import AsignarTipoAfectacionIGVDialog from "../components/common/AsignarTipoAfectacionIGVDialog";
import AsignarUnidadNegocioDialog from "../components/common/AsignarUnidadNegocioDialog";
import { generarPreFacturasExcel } from "../components/preFactura/reports/generarPreFacturasExcel";
import FiltroTipoLibroButton from "../components/common/FiltroTipoLibroButton";
import { formatearMontoConSigno, TIPO_DOC_ID } from "../utils/tiposDocumento.constants";
import { MultiSelect } from "primereact/multiselect";
import { OverlayPanel } from "primereact/overlaypanel";
import RegeneracionMasicaVentas from "../components/common/RegeneracionMasicaVentas";
import TemporaryPDFViewer from "../components/reports/TemporaryPDFViewer";
import TemporaryExcelViewer from "../components/reports/TemporaryExcelViewer";
import { generarRegistroVentasExcel } from "../components/preFactura/reports/generarRegistroVentasExcel";
import { generarRegistroVentasPDF } from "../components/preFactura/reports/generarRegistroVentasPDF";

/**
 * Componente PreFactura
 * Gestión CRUD de pre-facturas con patrón profesional ERP Megui
 */
const PreFactura = ({ ruta }) => {
  const navigate = useNavigate();
  const usuario = useAuthStore((state) => state.usuario);
  const permisos = usePermissions(ruta);
  // Verificar acceso al módulo
  if (!permisos.tieneAcceso || !permisos.puedeVer) {
    return <Navigate to="/sin-acceso" replace />;
  }
  const [showAsignarTipoAfectacionDialog, setShowAsignarTipoAfectacionDialog] = useState(false);
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [showAsignarTipoOpDialog, setShowAsignarTipoOpDialog] = useState(false);
  const [showAsignarUnidadNegocioDialog, setShowAsignarUnidadNegocioDialog] = useState(false);
  const [items, setItems] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [tiposDocumento, setTiposDocumento] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [formasPago, setFormasPago] = useState([]);
  const [productos, setProductos] = useState([]);
  const [estadosDoc, setEstadosDoc] = useState([]);
  const [centrosCosto, setCentrosCosto] = useState([]);
  const [monedas, setMonedas] = useState([]);
  const [unidadesNegocio, setUnidadesNegocio] = useState([]);
  const [incoterms, setIncoterms] = useState([]);
  const [tiposContenedor, setTiposContenedor] = useState([]);
  const [tiposProducto, setTiposProducto] = useState([]);
  const [personalOptions, setPersonalOptions] = useState([]);
  const [bancos, setBancos] = useState([]);
  const [periodosContables, setPeriodosContables] = useState([]);
  const [motivosNCND, setMotivosNCND] = useState([]);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(null);
  const [empresaIdSelector, setEmpresaIdSelector] = useState(null);
  const [periodoSeleccionado, setPeriodoSeleccionado] = useState(null);
  const [rangoFechas, setRangoFechas] = useState(rangoFechasPorDefecto);
  const [estadoSeleccionado, setEstadoSeleccionado] = useState(null);
  const [filtroParticionadas, setFiltroParticionadas] = useState(null);
  // Documentos con líneas sin tipo de afectación al IGV cuyo producto tiene una afectación distinta a la del documento
  // (el IGV se calculó con la afectación del documento): se corrigen uno por uno abriendo y guardando el documento.
  const [filtroProblemaIgv, setFiltroProblemaIgv] = useState(false);
  const tieneProblemaIgv = (pf) =>
    Array.isArray(pf.detalles) &&
    pf.detalles.some(
      (d) =>
        !d.tipoAfectacionIGVId &&
        d.producto?.tipoAfectacionIGVId &&
        Number(d.producto.tipoAfectacionIGVId) !== Number(pf.tipoAfectacionIGVId),
    );
  // Documentos con la detracción sin cancelar. El servidor calcula el control: AUTODETRACCION_PENDIENTE (el cliente ya pagó el
  // total y falta depositar la detracción; tiene plazo de 5 días hábiles) o DETRACCION_PENDIENTE (se espera el depósito del cliente).
  const [filtroDetraccionPendiente, setFiltroDetraccionPendiente] = useState(false);
  const tieneDetraccionPendiente = (pf) => Boolean(pf.detraccionControl);
  const tieneAutodetraccionVencida = (pf) => Boolean(pf.detraccionControl?.vencida);
  const [productosUnicos, setProductosUnicos] = useState([]);
  const [tiposDocInternoAplicados, setTiposDocInternoAplicados] = useState([]);
  const [tiposDocFinalAplicados, setTiposDocFinalAplicados] = useState([]);
  const [tiposDocInternoDisponibles, setTiposDocInternoDisponibles] = useState([]);
  const [tiposDocFinalDisponibles, setTiposDocFinalDisponibles] = useState([]);
  const [nroLiquidacionBusqueda, setNroLiquidacionBusqueda] = useState("");
  const [itemsFiltrados, setItemsFiltrados] = useState([]);
  const [clientesUnicos, setClientesUnicos] = useState([]);
  const [estadosUnicos, setEstadosUnicos] = useState([]);
  const [preFacturas, setPreFacturas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [selectedPreFactura, setSelectedPreFactura] = useState(null);
  const [showKardexDialog, setShowKardexDialog] = useState(false);
  const [kardexDocumentoActual, setKardexDocumentoActual] = useState(null);
  // Filtrado automático por Unidad de Negocio
  const { datosFiltrados: preFacturasFiltradas } = useUnidadNegocioFilter(itemsFiltrados);
  const [isEditing, setIsEditing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showCotizacionDialog, setShowCotizacionDialog] = useState(false); // ⬅️ AGREGAR
  const [cotizacionOrigen, setCotizacionOrigen] = useState(null); // ⬅️ AGREGAR
  const [showMovimientoAlmacenDialog, setShowMovimientoAlmacenDialog] =
    useState(false); // ⬅️ AGREGAR
  const [movimientoAlmacenOrigen, setMovimientoAlmacenOrigen] = useState(null); // ⬅️ AGREGAR
  const [showContratoServicioDialog, setShowContratoServicioDialog] =
    useState(false); // ⬅️ AGREGAR
  const [contratoServicioOrigen, setContratoServicioOrigen] = useState(null); // ⬅️ AGREGAR
  const [navigationStack, setNavigationStack] = useState([]); // Stack para navegación de PreFacturas
  const [filtroTipoLibro, setFiltroTipoLibro] = useState("FISCAL_SSI");
  const [showConsultaStock, setShowConsultaStock] = useState(false);
  // Pesca Industrial: descargas elegidas para facturar con una orden de servicio (selector y líneas que se cargarán al crear la venta)
  const [showDescargasPesca, setShowDescargasPesca] = useState(false);
  const [descargasPorFacturar, setDescargasPorFacturar] = useState(null);
  const [showRegenerarMasivoDialog, setShowRegenerarMasivoDialog] = useState(false);
  const [showPDFViewer, setShowPDFViewer] = useState(false);
  const [showExcelViewer, setShowExcelViewer] = useState(false);
  const [reportData, setReportData] = useState(null);
  // Estados temporales para filtros avanzados (no aplicados aún)
  const [tiposDocInternoTemp, setTiposDocInternoTemp] = useState([]);
  const [tiposDocFinalTemp, setTiposDocFinalTemp] = useState([]);
  const [clientesAplicados, setClientesAplicados] = useState([]);
  const [productosAplicados, setProductosAplicados] = useState([]);
  const [clientesTemp, setClientesTemp] = useState([]);
  const [productosTemp, setProductosTemp] = useState([]);
  const [panelFiltrosAbierto, setPanelFiltrosAbierto] = useState(false);

  const toast = useRef(null);
  const catalogosListos = useRef(false);
  const solicitudLista = useRef(0);
  const menuExport = useRef(null);
  const menuAtajosFecha = useRef(null);
  const opFiltrosAvanzados = useRef(null);

  // Valor de UI (no de BD) para la opción "Todos los periodos" del filtro.
  // periodoContableId es numérico, por lo que un string no colisiona con ningún id real.
  const PERIODO_TODOS = "TODOS";

  // Periodos de la empresa seleccionada, de TODOS los años, más recientes primero.
  // La primera opción es "Todos los periodos" para consultar el histórico completo
  // de un cliente sin cambiar de periodo uno a uno. (Mismo criterio que Compras)
  const periodosFiltrados = useMemo(() => {
    if (!empresaIdSelector) {
      return [];
    }

    // Solo los periodos que aparecen en las ventas del rango cargado (lista dinámica)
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
  // cargarDatos() recarga periodosContables tras guardar/facturar/regenerar (eso generaba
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

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [
        preFacturasData,
        empresasData,
        tiposDocData,
        clientesData,
        formasPagoData,
        productosData,
        estadosData,
        centrosCostoData,
        monedasData,
        unidadesNegocioData,
        incotermsData,
        tiposContenedorData,
        tiposProductoData,
        personalData,
        bancosData,
        periodosContablesData, // ✅ AGREGADO
        motivosNCNDData,
      ] = await Promise.all([
        getPreFacturas(construirFiltrosServidor()),
        getEmpresas(),
        getTiposDocumento(),
        getEntidadesComerciales(),
        getFormasPago(),
        getProductos(),
        getEstadosMultiFuncion(),
        getCentrosCosto(),
        getMonedas(),
        getUnidadesNegocio({ activo: true }),
        getIncoterms(),
        getTiposContenedor(),
        getTiposProducto(),
        getPersonal(),
        getBancos(),
        getPeriodosContables(), // ✅ AGREGADO
        getMotivoNotaCreditoDebitoActivos(),
      ]);

      setEmpresas(empresasData);
      setTiposDocumento(tiposDocData);
      setClientes(clientesData);
      setFormasPago(formasPagoData);
      setProductos(productosData);

      // Filtrar estados de documentos (tipoProvieneDeId = 14 para PRE FACTURA)
      const estadosDocFiltrados = estadosData.filter(
        (e) => Number(e.tipoProvieneDeId) === 14 && !e.cesado,
      );
      setEstadosDoc(estadosDocFiltrados);

      // Normalizar IDs a números en unidadesNegocioData y tiposDocData
      const unidadesNegocioNormalizadas = unidadesNegocioData.map((un) => ({
        ...un,
        id: Number(un.id),
      }));

      const tiposDocNormalizados = tiposDocData.map((td) => ({
        ...td,
        id: Number(td.id),
      }));

      const preFacturasNormalizadas = normalizarPreFacturas(preFacturasData, unidadesNegocioNormalizadas, tiposDocNormalizados, estadosDocFiltrados);


      setItems(preFacturasNormalizadas);
      setPreFacturas(preFacturasNormalizadas);
      setCentrosCosto(centrosCostoData);
      setMonedas(monedasData);
      if (unidadesNegocioData && Array.isArray(unidadesNegocioData)) {
        setUnidadesNegocio(
          unidadesNegocioData.map((un) => ({ ...un, id: Number(un.id) })),
        );
      }
      setIncoterms(incotermsData);
      setTiposContenedor(tiposContenedorData);
      setTiposProducto(tiposProductoData);
      setPersonalOptions(personalData);
      setBancos(bancosData);
      setPeriodosContables(periodosContablesData || []);
      setMotivosNCND(motivosNCNDData || []);
      catalogosListos.current = true;
    } catch (err) {
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: mensajeDeError(err, "No se pudo cargar los datos"),
        life: 8000,
      });
    }
    setLoading(false);
  };

  // Filtros que viajan al servidor: empresa, rango de fechas de documento y tipo de libro.
  // El resto de filtros (estado, cliente, producto, tipos de documento, búsqueda) se aplican en pantalla.
  const construirFiltrosServidor = () => {
    const filtros = { tipoLibro: filtroTipoLibro };
    if (empresaSeleccionada) filtros.empresaId = empresaSeleccionada;
    if (rangoFechas && rangoFechas[0]) {
      const desde = new Date(rangoFechas[0]);
      desde.setHours(0, 0, 0, 0);
      filtros.desde = desde.toISOString();
      if (rangoFechas[1]) {
        const hasta = new Date(rangoFechas[1]);
        hasta.setHours(23, 59, 59, 999);
        filtros.hasta = hasta.toISOString();
      }
    }
    return filtros;
  };

  // Completa cada venta con los datos que salen de los catálogos de la pantalla (estado, unidad de negocio, tipo de documento)
  const normalizarPreFacturas = (lista, unidades, tiposDoc, estados) =>
    lista.map((pf) => ({
      ...pf,
      estadoDoc: estados.find((e) => Number(e.id) === Number(pf.estadoId)),
      unidadNegocio: unidades.find((un) => Number(un.id) === Number(pf.unidadNegocioId)),
      tipoDocumento: tiposDoc.find((td) => Number(td.id) === Number(pf.tipoDocumentoId)),
    }));

  // Recarga solo la lista de ventas cuando cambia empresa, rango de fechas o tipo de libro
  const cargarPreFacturas = async () => {
    const solicitud = ++solicitudLista.current;
    setLoading(true);
    try {
      const data = await getPreFacturas(construirFiltrosServidor());
      // Una consulta más nueva ya salió: esta respuesta quedó obsoleta
      if (solicitud !== solicitudLista.current) return;
      const normalizadas = normalizarPreFacturas(data, unidadesNegocio, tiposDocumento, estadosDoc);
      setItems(normalizadas);
      setPreFacturas(normalizadas);
    } catch (err) {
      if (solicitud !== solicitudLista.current) return;
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: err.response?.data?.mensaje || err.response?.data?.message || "No se pudo cargar la lista de ventas.",
        life: 6000,
      });
    } finally {
      if (solicitud === solicitudLista.current) setLoading(false);
    }
  };

  // Actualiza solo la fila de esta venta en la lista (conserva filtros, página, orden y scroll) en lugar de recargar toda la
  // pantalla tras una operación sobre un solo documento. Si la venta no estaba en la lista (recién creada) se agrega al inicio.
  // Se conservan los datos que solo trae la lista (por ejemplo los movimientos de salida) cuando el registro completo no los tiene.
  const refrescarFilaEnLista = (preFactura) => {
    if (!preFactura?.id) return;
    const [fila] = normalizarPreFacturas([preFactura], unidadesNegocio, tiposDocumento, estadosDoc);
    const reemplazar = (lista) =>
      lista.some((i) => Number(i.id) === Number(fila.id))
        ? lista.map((i) => (Number(i.id) === Number(fila.id) ? { ...i, ...fila } : i))
        : [fila, ...lista];
    setItems(reemplazar);
    setPreFacturas(reemplazar);
  };
  useEffect(() => {
    // La carga inicial (con catálogos) la hace cargarDatos; aquí solo los cambios posteriores de filtros
    if (!catalogosListos.current) return;
    // Rango a medias (solo fecha inicial): se espera a que el usuario elija la fecha final
    if (rangoFechas && rangoFechas[0] && !rangoFechas[1]) return;
    cargarPreFacturas();
  }, [empresaSeleccionada, rangoFechas, filtroTipoLibro]);

  const handleExportar = async (tipo) => {
    // El Registro de Ventas SUNAT es por periodo: no se exporta con "Todos" seleccionado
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

      if (tipo === 'sunat') {
        blob = await exportarRegistroVentasSUNAT(params);
        const empresaData = empresas.find(e => Number(e.id) === Number(empresaIdSelector));
        const periodoData = periodosContables.find(p => Number(p.id) === Number(periodoSeleccionado));
        const ruc = empresaData?.ruc || "00000000000";
        const anio = periodoData?.anio || new Date().getFullYear();
        const mes = String(periodoData?.mes || 1).padStart(2, '0');
        filename = `LE_${ruc}_${anio}${mes}00_140100_00_1_1_1.txt`;
      } else if (tipo === 'excel' || tipo === 'pdf') {
        // Usar preFacturasFiltradas que ya tiene TODOS los filtros aplicados
        // (empresa, periodo, unidad negocio, cliente, fechas, estados, etc.)
        let preFacturasParaExportar = preFacturasFiltradas.filter(pf =>
          pf.facturado === true &&
          [95, 96, 97, 98].includes(Number(pf.estadoId))
        );

        if (preFacturasParaExportar.length === 0) {
          toast.current?.show({
            severity: "warn",
            summary: "Sin datos",
            detail: "No hay pre-facturas facturadas en los filtros aplicados",
            life: 3000,
          });
          return;
        }

        // La lista es liviana: el detalle completo (relaciones y montos en PEN) se pide solo de los documentos a exportar
        const completos = await getDetalleExportacionPreFacturas(preFacturasParaExportar.map((pf) => pf.id));
        const completoPorId = new Map(completos.map((c) => [Number(c.id), c]));
        preFacturasParaExportar = preFacturasParaExportar.map((pf) => ({
          ...completoPorId.get(Number(pf.id)),
          estadoDoc: pf.estadoDoc,
          unidadNegocio: pf.unidadNegocio,
          tipoDocumento: pf.tipoDocumento,
        }));

        // Ordenar por fecha de emisión del comprobante (fechaFacturacion) ASC, igual que el TXT SUNAT
        preFacturasParaExportar = preFacturasParaExportar.sort((a, b) => {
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
          preFacturas: preFacturasParaExportar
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

  const menuExportItems = [
    {
      label: 'Formato SUNAT 14.1 (TXT)',
      icon: 'pi pi-file',
      command: () => handleExportar('sunat')
    },
    {
      label: 'Excel Registro Ventas',
      icon: 'pi pi-file-excel',
      command: () => handleExportar('excel')
    },
    {
      label: 'PDF Registro Ventas',
      icon: 'pi pi-file-pdf',
      command: () => handleExportar('pdf')
    }
  ];

  // Opciones de cada filtro avanzado: se calculan sobre las ventas que cumplen
  // TODOS los demás filtros (cada filtro se excluye a sí mismo), para que sean dinámicos y cruzados.
  const opcionesFacetas = (facets) => {
    const ordenarPorDescripcion = (a, b) =>
      (a.descripcion || a.nombre || "").localeCompare(b.descripcion || b.nombre || "");

    const clientes = [...new Map(
      filtrarItems(facets, ["cliente"])
        .filter(pf => pf.cliente)
        .map(pf => [pf.cliente.id, pf.cliente])
    ).values()];

    const tiposInterno = [...new Map(
      filtrarItems(facets, ["tipoInterno"])
        .filter(pf => pf.tipoDocumento)
        .map(pf => [pf.tipoDocumento.id, pf.tipoDocumento])
    ).values()].sort(ordenarPorDescripcion);

    const tiposFinal = [...new Map(
      filtrarItems(facets, ["tipoFinal"])
        .filter(pf => pf.tipoDocumentoFinal)
        .map(pf => [pf.tipoDocumentoFinal.id, pf.tipoDocumentoFinal])
    ).values()].sort(ordenarPorDescripcion);

    const productosMap = new Map();
    filtrarItems(facets, ["producto"]).forEach((pf) => {
      if (pf.detalles && Array.isArray(pf.detalles)) {
        pf.detalles.forEach((detalle) => {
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

    return { clientes, productos, tiposInterno, tiposFinal };
  };

  const facetsAplicados = {
    clientes: clientesAplicados,
    productos: productosAplicados,
    tiposInterno: tiposDocInternoAplicados,
    tiposFinal: tiposDocFinalAplicados,
  };

  // Obtener opciones únicas de los datos filtrados
  const obtenerOpcionesDinamicas = () => {
    const datosParaOpciones = itemsFiltrados.length > 0 ? itemsFiltrados : preFacturasFiltradas;
    // Estados únicos
    const estadosUnicos = [...new Map(
      datosParaOpciones
        .filter(pf => pf.estadoDoc)
        .map(pf => [pf.estadoDoc.id, pf.estadoDoc])
    ).values()];
    const {
      clientes: clientesUnicos,
      productos: productosUnicos,
      tiposInterno: tiposDocInternoDisponibles,
      tiposFinal: tiposDocFinalDisponibles,
    } = opcionesFacetas(facetsAplicados);

    return {
      clientesUnicos,
      estadosUnicos,
      productosUnicos,
      tiposDocInternoDisponibles,
      tiposDocFinalDisponibles
    };
  };


  // Actualizar opciones de filtros basadas en datos visibles
  useEffect(() => {
    const opciones = obtenerOpcionesDinamicas();

    setClientesUnicos(opciones.clientesUnicos);
    setEstadosUnicos(opciones.estadosUnicos);
    setProductosUnicos(opciones.productosUnicos);
    setTiposDocInternoDisponibles(opciones.tiposDocInternoDisponibles);
    setTiposDocFinalDisponibles(opciones.tiposDocFinalDisponibles);

    // Limpiar selecciones que ya no existen
    if (estadoSeleccionado && !opciones.estadosUnicos.find(e => Number(e.id) === Number(estadoSeleccionado))) {
      setEstadoSeleccionado(null);
    }

    // Depurar filtros avanzados aplicados que ya no existen por otros filtros
    if (items.length > 0) {
      const depurar = (aplicados, disponibles, setter) => {
        const validos = aplicados.filter(id => disponibles.some(d => Number(d.id) === Number(id)));
        if (validos.length !== aplicados.length) setter(validos);
      };
      depurar(clientesAplicados, opciones.clientesUnicos, setClientesAplicados);
      depurar(productosAplicados, opciones.productosUnicos, setProductosAplicados);
      depurar(tiposDocInternoAplicados, opciones.tiposDocInternoDisponibles, setTiposDocInternoAplicados);
      depurar(tiposDocFinalAplicados, opciones.tiposDocFinalDisponibles, setTiposDocFinalAplicados);
    }
  }, [itemsFiltrados, preFacturasFiltradas, empresaSeleccionada]);

  // Aplica todos los filtros sobre items. `excluir` permite omitir un filtro
  // ("cliente" | "producto" | "tipoInterno" | "tipoFinal") para calcular sus propias opciones.
  function filtrarItems(facets = facetsAplicados, excluir = []) {
    // Filtro por empresa: siempre se respeta la empresa elegida; sin empresa no se muestra nada (nunca se mezclan empresas)
    let filtrados = empresaSeleccionada
      ? items.filter((item) => Number(item.empresaId) === Number(empresaSeleccionada))
      : [];

    // Filtro por rango de fechas
    if (rangoFechas && rangoFechas[0]) {
      filtrados = filtrados.filter((item) => {
        const fechaDoc = new Date(item.fechaDocumento);
        const fechaIni = new Date(rangoFechas[0]);
        fechaIni.setHours(0, 0, 0, 0);

        // Si hay fecha fin
        if (rangoFechas[1]) {
          const fechaFinDia = new Date(rangoFechas[1]);
          fechaFinDia.setHours(23, 59, 59, 999);
          return fechaDoc >= fechaIni && fechaDoc <= fechaFinDia;
        }

        // Si solo hay fecha inicio
        return fechaDoc >= fechaIni;
      });
    }

    // Filtro por estado
    if (estadoSeleccionado) {
      filtrados = filtrados.filter(
        (item) => Number(item.estadoId) === Number(estadoSeleccionado),
      );
    }

    // Filtro por tipos de documento interno (múltiple)
    if (facets.tiposInterno.length > 0 && !excluir.includes("tipoInterno")) {
      filtrados = filtrados.filter((item) =>
        facets.tiposInterno.some(id => Number(item.tipoDocumentoId) === Number(id))
      );
    }

    // Filtro por tipos de documento final (múltiple)
    if (facets.tiposFinal.length > 0 && !excluir.includes("tipoFinal")) {
      filtrados = filtrados.filter((item) =>
        facets.tiposFinal.some(id => Number(item.tipoDocumentoFinalId) === Number(id))
      );
    }

    // Filtro por clientes (múltiple)
    if (facets.clientes.length > 0 && !excluir.includes("cliente")) {
      filtrados = filtrados.filter((item) =>
        facets.clientes.some(id => Number(item.clienteId) === Number(id))
      );
    }

    // Filtro por productos del detalle (múltiple): contiene al menos uno
    if (facets.productos.length > 0 && !excluir.includes("producto")) {
      filtrados = filtrados.filter((item) =>
        Array.isArray(item.detalles) &&
        item.detalles.some((detalle) =>
          facets.productos.some(id => Number(detalle.producto?.id) === Number(id))
        )
      );
    }

    // Filtro por tipo de particionadas
    if (filtroParticionadas === "originales") {
      filtrados = filtrados.filter((item) => item.esParticionada === true);
    } else if (filtroParticionadas === "copias") {
      filtrados = filtrados.filter(
        (item) =>
          item.preFacturaOrigenId !== null &&
          item.preFacturaOrigenId !== undefined,
      );
    }

    if (filtroProblemaIgv) {
      filtrados = filtrados.filter(tieneProblemaIgv);
    }

    if (filtroDetraccionPendiente) {
      filtrados = filtrados.filter(tieneDetraccionPendiente);
    }

    // Filtro por ID (#), número de liquidación o número de documento final
    if (nroLiquidacionBusqueda && nroLiquidacionBusqueda.trim() !== "") {
      const busqueda = nroLiquidacionBusqueda.trim();

      // Si empieza con #, buscar por ID
      if (busqueda.startsWith("#")) {
        const idBuscado = busqueda.substring(1).trim();
        if (idBuscado && !isNaN(idBuscado)) {
          filtrados = filtrados.filter((item) => {
            return String(item.id) === idBuscado;
          });
        }
      } else {
        // Búsqueda normal en campos de texto
        const busquedaLower = busqueda.toLowerCase();
        filtrados = filtrados.filter((item) => {
          const nroLiquidacion = item.nroLiquidacionFacturacion || "";
          const numeroDocFinal = item.numeroDocumentoFinal || "";
          return (
            nroLiquidacion.toLowerCase().includes(busquedaLower) ||
            numeroDocFinal.toLowerCase().includes(busquedaLower)
          );
        });
      }
    }

    // Filtro por tipo de libro (usando PreFactura.esGerencial)
    if (filtroTipoLibro === "FISCAL_SSI") {
      // Fiscal sin saldos iniciales: Ventas BLANCAS (esGerencial=false) sin SI-*
      filtrados = filtrados.filter((item) => {
        if (item.esGerencial !== false) return false;

        const codigoTipo = item.tipoDocumento?.codigo || "";
        const descripcionTipo = item.tipoDocumento?.descripcion || "";

        // Excluir si el código o descripción contiene "SI" o "SALDO INICIAL"
        const esSaldoInicial = codigoTipo.startsWith("SI") ||
          codigoTipo.includes("SI-") ||
          descripcionTipo.toUpperCase().includes("SALDO INICIAL");

        return !esSaldoInicial;
      });
    } else if (filtroTipoLibro === "FISCAL_CSI") {
      // Fiscal con saldos iniciales: Ventas BLANCAS (esGerencial=false) con todo
      filtrados = filtrados.filter((item) => {
        return item.esGerencial === false;
      });
    } else if (filtroTipoLibro === "GERENCIAL") {
      // Solo gerenciales: Ventas NEGRAS (esGerencial=true)
      filtrados = filtrados.filter((item) => {
        return item.esGerencial === true;
      });
    }
    // Si es "TODOS", no se filtra
    // Filtrar por periodo contable ("Todos" no filtra: histórico completo de la empresa)
    if (periodoSeleccionado && periodoSeleccionado !== PERIODO_TODOS) {
      filtrados = filtrados.filter((item) => {
        return Number(item.periodoContableId) === Number(periodoSeleccionado);
      });
    }

    return filtrados;
  }

  // Filtrar items cuando cambien los filtros
  useEffect(() => {
    setItemsFiltrados(filtrarItems());
  }, [
    empresaSeleccionada,
    rangoFechas,
    estadoSeleccionado,
    tiposDocInternoAplicados,
    tiposDocFinalAplicados,
    clientesAplicados,
    productosAplicados,
    filtroParticionadas,
    filtroProblemaIgv,
    filtroDetraccionPendiente,
    nroLiquidacionBusqueda,
    filtroTipoLibro,
    periodoSeleccionado,
    items,
  ]);

  // PDFs masivos desde SUNAT (json.pe), FLUJO A (históricos emitidos por el portal de SUNAT con Clave SOL): solo ventas fiscales
  // seleccionadas que ya tienen su documento final (tipo, serie y correlativo) y todavía no tienen PDF. Las que ya lo tienen
  // (subido a mano o descargado de SUNAT) no se tocan: el servicio de PDF sobrescribiría el archivo.
  const documentosParaPdfMasivo = (selectedRecords || [])
    .filter(
      (pf) =>
        !pf.esGerencial &&
        pf.numSerieDocFinal &&
        pf.numCorreDocFinal &&
        pf.tipoDocumentoFinal?.codigoSunat &&
        !pf.urlPreFacturaPdf,
    )
    .map((pf) => ({
      id: pf.id,
      empresaId: pf.empresaId,
      tipoDocCodigo: pf.tipoDocumentoFinal.codigoSunat,
      serie: pf.numSerieDocFinal,
      numero: pf.numCorreDocFinal,
      moduloDestino: "pre-factura",
    }));

  const handleRegenerarMasivoClick = () => {
    const registrosValidos = preFacturasFiltradas.filter(pf => {
      if (pf.estadoId === 47) return false;
      if (pf.estadoId === 45 && (!pf.detalles || pf.detalles.length === 0)) return false;
      return true;
    });

    if (registrosValidos.length === 0) {
      toast.current?.show({
        severity: "warn",
        summary: "Sin registros válidos",
        detail: "No hay registros válidos para regenerar. Verifique que las PreFacturas PENDIENTES tengan items.",
        life: 5000
      });
      return;
    }

    setShowRegenerarMasivoDialog(true);
  };

  const handleRegeneracionComplete = (resultados) => {
    const exitosos = resultados.filter(r => r.estado === "EXITOSO").length;
    const errores = resultados.filter(r => r.estado === "ERROR").length;

    toast.current?.show({
      severity: exitosos > 0 ? "success" : "error",
      summary: "Regeneración Completada",
      detail: `${exitosos} exitosos, ${errores} errores`,
      life: 5000
    });

    cargarPreFacturas();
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

    preFacturasFiltradas.forEach((pf) => {
      const total = Number(pf.total) || 0;
      const codigo = pf.tipoDocumentoFinal?.codigo || pf.tipoDocumento?.codigo || "OTROS";
      const monedaId = Number(pf.monedaId);

      // Inicializar tipo si no existe
      if (!totalesPorTipo[codigo]) {
        totalesPorTipo[codigo] = { soles: 0, dolares: 0 };
      }

      // Acumular por tipo y moneda
      if (monedaId === 1) {
        totalesPorTipo[codigo].soles += total;
        totalGeneralSoles += total;
        if (pf.moneda?.simbolo) simboloSoles = pf.moneda.simbolo;
        if (pf.moneda?.colorFondo) colorFondoSoles = pf.moneda.colorFondo;
      } else if (monedaId === 2) {
        totalesPorTipo[codigo].dolares += total;
        totalGeneralDolares += total;
        if (pf.moneda?.simbolo) simboloDolares = pf.moneda.simbolo;
        if (pf.moneda?.colorFondo) colorFondoDolares = pf.moneda.colorFondo;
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
              rangoFechas && rangoFechas[0]
                ? rangoFechas[1]
                  ? `Del ${formatearFecha(rangoFechas[0], "")} al ${formatearFecha(rangoFechas[1], "")}`
                  : `Desde el ${formatearFecha(rangoFechas[0], "")}`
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
            value={`${preFacturasFiltradas.length} documentos`}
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

  const handleIrAPreFacturaOrigen = async (preFacturaOrigenId) => {
    // Guardar la PreFactura actual en el stack antes de navegar
    if (selectedPreFactura) {
      setNavigationStack((prev) => [...prev, selectedPreFactura]);
    }

    // La lista es liviana (y la venta origen puede estar fuera del rango mostrado): siempre se carga completa
    let preFacturaOrigen = null;
    {
      try {
        preFacturaOrigen = await getPreFacturaPorId(preFacturaOrigenId);
      } catch (error) {
        console.error("Error al buscar Venta Origen:", error);
        toast.current.show({
          severity: "error",
          summary: "Error",
          detail: "No se pudo cargar la Venta Origen",
          life: 3000,
        });
        return;
      }
    }

    if (preFacturaOrigen) {
      setSelectedPreFactura(preFacturaOrigen);
      setDialogVisible(true);
      setIsEditing(true);
    } else {
      toast.current.show({
        severity: "warn",
        summary: "Advertencia",
        detail: "No se encontró la Venta Origen",
        life: 3000,
      });
    }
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

  const handleIrACotizacionVenta = async (cotizacionVentaId) => {
    try {
      const { getCotizacionVentasPorId } =
        await import("../api/cotizacionVentas");
      const cotizacionCompleta =
        await getCotizacionVentasPorId(cotizacionVentaId);

      setCotizacionOrigen(cotizacionCompleta);
      setShowCotizacionDialog(true);
    } catch (error) {
      console.error("Error al cargar cotización origen:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al cargar la cotización origen",
        life: 3000,
      });
    }
  };

  const handleIrAContratoServicio = async (contratoServicioId) => {
    try {
      const { getContratoServicioPorId } =
        await import("../api/contratoServicio");
      const contratoCompleto =
        await getContratoServicioPorId(contratoServicioId);

      setContratoServicioOrigen(contratoCompleto);
      setShowContratoServicioDialog(true);
    } catch (error) {
      console.error("Error al cargar contrato de servicio:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error al cargar el contrato de servicio",
        life: 3000,
      });
    }
  };
  const handleClienteCreado = async (cliente) => {
    try {
      // Recargar la lista completa de clientes
      const { getEntidadesComerciales } = await import("../api/entidadComercial");
      const clientesData = await getEntidadesComerciales();
      setClientes(clientesData);
    } catch (error) {
      console.error("Error al recargar clientes:", error);
    }
  };

  // extra: datos iniciales opcionales (p. ej. cliente y empresa al facturar descargas de pesca). El onClick del botón envía un evento, que se ignora.
  const abrirDialogoNuevo = async (extra = null) => {
    try {
      // ════════════════════════════════════════════════════════════
      // PRESELECCIÓN AUTOMÁTICA DE RESPONSABLE DE VENTAS
      // Busca en ParametroAprobador el responsable vigente del módulo VENTAS
      // para la empresa seleccionada
      // ════════════════════════════════════════════════════════════
      let respVentasId = null;

      if (empresaIdSelector) {
        const { getParametrosAprobadorPorModulo } = await import("../api/parametroAprobador");

        try {
          const parametros = await getParametrosAprobadorPorModulo(
            empresaIdSelector,
            MODULO_VENTAS
          );

          // Filtrar por activo (cesado=false) y vigencia
          const hoy = new Date();
          const parametroVigente = parametros.find((p) => {
            // Debe estar activo (no cesado)
            if (p.cesado !== false) return false;

            // Debe estar vigente
            const vigenteDesde = new Date(p.vigenteDesde);
            const vigenteHasta = p.vigenteHasta ? new Date(p.vigenteHasta) : null;

            const estaVigente = hoy >= vigenteDesde && (!vigenteHasta || hoy <= vigenteHasta);

            return estaVigente;
          });

          if (parametroVigente) {
            respVentasId = parametroVigente.personalRespId;
          } else {
            console.warn(
              `[PreFactura] No se encontró ParametroAprobador vigente para empresa ${empresaIdSelector}, módulo VENTAS (${MODULO_VENTAS})`
            );
          }
        } catch (error) {
          console.error("[PreFactura] Error al obtener ParametroAprobador:", error);
          // Continuar sin respVentasId si hay error
        }
      }

      // ════════════════════════════════════════════════════════════
      // PRESELECCIÓN AUTOMÁTICA DE UNIDAD DE NEGOCIO
      // Si viene desde Dashboard Unidades, preseleccionar la unidad activa
      // ════════════════════════════════════════════════════════════
      const { unidadSeleccionada } = useDashboardStore.getState();
      const unidadNegocioId = unidadSeleccionada?.id ? Number(unidadSeleccionada.id) : null;

      // Crear objeto inicial con campos preseleccionados
      const preFacturaInicial = {
        respVentasId,
        unidadNegocioId,
        ...(extra?.clienteId ? extra : {}),
      };

      setSelectedPreFactura(preFacturaInicial);
      setIsEditing(false);
      setDialogVisible(true);
    } catch (error) {
      console.error("Error al abrir diálogo:", error);
      setSelectedPreFactura(null);
      setIsEditing(false);
      setDialogVisible(true);
    }
  };
  // La lista es liviana: al abrir un documento se carga completo por id
  const abrirDialogoEdicion = async (preFactura) => {
    setNavigationStack([]); // Limpiar el stack al abrir desde la lista
    try {
      setLoading(true);
      const completa = await getPreFacturaPorId(preFactura.id);
      setSelectedPreFactura(completa);
      setIsEditing(true);
      setDialogVisible(true);
    } catch (error) {
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: error.response?.data?.mensaje || error.response?.data?.message || "No se pudo cargar la venta.",
        life: 6000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGuardarPreFactura = async (datos) => {
    const esEdicion =
      selectedPreFactura &&
      selectedPreFactura.id &&
      selectedPreFactura.numeroDocumento;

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
        await actualizarPreFactura(selectedPreFactura.id, datos);
        toast.current.show({
          severity: "success",
          summary: "Actualizado",
          detail: "Pre-factura actualizada. Puedes seguir agregando detalles.",
        });

        // Recargar la pre-factura actualizada
        const { getPreFacturaPorId } = await import("../api/preFactura");
        const preFacturaActualizada = await getPreFacturaPorId(
          selectedPreFactura.id,
        );
        setSelectedPreFactura(preFacturaActualizada);
        setRefreshKey((prev) => prev + 1);
        refrescarFilaEnLista(preFacturaActualizada);
      } else {
        const resultado = await crearPreFactura(datos);

        // Descargas de pesca: se ligan a la venta (valida un solo cliente y que sigan libres) y cada una entra como línea de detalle
        if (descargasPorFacturar?.lineas?.length) {
          await ligarDescargasPreFactura(resultado.id, descargasPorFacturar.lineas.map((l) => l.descargaId));
          for (const l of descargasPorFacturar.lineas) {
            await crearDetallePreFactura({
              preFacturaId: resultado.id,
              productoId: Number(l.productoId),
              cantidad: l.toneladas,
              precioUnitario: l.precio,
              observaciones: l.observaciones,
            });
          }
          // Recalcula subtotal, IGV y total en el servidor con las líneas ya cargadas
          await actualizarPreFactura(resultado.id, datos);
          setDescargasPorFacturar(null);
        }
        toast.current.show({
          severity: "success",
          summary: "Creado",
          detail: `Pre-factura creada con número: ${resultado.numeroDocumento}. Ahora puedes agregar detalles.`,
          life: 5000,
        });

        // Cargar la pre-factura recién creada
        const { getPreFacturaPorId } = await import("../api/preFactura");
        const preFacturaCompleta = await getPreFacturaPorId(resultado.id);
        setSelectedPreFactura(preFacturaCompleta);
        // La venta ya existe: pasa a modo edición para que se muestren Aprobar, Anular y demás acciones sin cerrar y reabrir
        setIsEditing(true);
        // ❌ NO incrementar refreshKey aquí - causa reset del formulario
        // setRefreshKey((prev) => prev + 1);
        refrescarFilaEnLista(preFacturaCompleta);
      }
    } catch (err) {
      // Si el backend devuelve campos faltantes, mostrar lista
      if (
        err.response?.data?.camposFaltantes &&
        Array.isArray(err.response.data.camposFaltantes)
      ) {
        toast.current.show({
          severity: "warn",
          summary: "Campos Obligatorios Faltantes",
          detail: (
            <div>
              <p style={{ marginBottom: "8px", fontWeight: "bold" }}>
                Los siguientes campos son obligatorios:
              </p>
              <ul style={{ margin: 0, paddingLeft: "20px" }}>
                {err.response.data.camposFaltantes.map((campo, index) => (
                  <li key={index}>{campo}</li>
                ))}
              </ul>
            </div>
          ),
          life: 6000,
        });
      } else {
        // Error genérico
        const errorMsg =
          err.response?.data?.mensaje ||
          err.response?.data?.error ||
          err.response?.data?.message ||
          "No se pudo guardar.";
        toast.current.show({
          severity: "error",
          summary: "Error",
          detail: errorMsg,
          life: 5000,
        });
      }
    }
    setLoading(false);
  };


  const handleAsignarTipoOperacion = async (ids, tipoOperacionSunatId) => {
    try {
      const resultado = await actualizarTipoOperacionSunatMasivo(ids, tipoOperacionSunatId);

      toast.current?.show({
        severity: "success",
        summary: "Éxito",
        detail: resultado.mensaje || `${resultado.actualizados} registro(s) actualizado(s)`,
        life: 3000,
      });

      setSelectedRecords([]);
      cargarPreFacturas();
    } catch (error) {
      console.error("Error actualizando tipo de operación:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: error.response?.data?.message || "Error al actualizar registros",
        life: 3000,
      });
      throw error;
    }
  };

  const handleAsignarTipoAfectacion = async (ids, tipoAfectacionIGVId) => {
    try {
      const resultado = await actualizarTipoAfectacionIGVMasivo(ids, tipoAfectacionIGVId);

      toast.current?.show({
        severity: "success",
        summary: "Éxito",
        detail: resultado.mensaje || `${resultado.actualizados} registro(s) actualizado(s)`,
        life: 3000,
      });

      setSelectedRecords([]);
      cargarPreFacturas();
    } catch (error) {
      console.error("Error actualizando tipo de afectación IGV:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: error.response?.data?.message || "Error al actualizar registros",
        life: 3000,
      });
      throw error;
    }
  };

  const handleAsignarUnidadNegocio = async (ids, unidadNegocioId) => {
    try {
      const resultado = await actualizarUnidadNegocioMasivo(ids, unidadNegocioId);

      toast.current?.show({
        severity: "success",
        summary: "Éxito",
        detail: resultado.mensaje || `${resultado.actualizados} registro(s) actualizado(s)`,
        life: 3000,
      });

      setSelectedRecords([]);
      cargarPreFacturas();
    } catch (error) {
      console.error("Error actualizando unidad de negocio:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: error.response?.data?.message || "Error al actualizar registros",
        life: 3000,
      });
      throw error;
    }
  };

  const cerrarDialogo = () => {
    // Si hay una PreFactura en el stack de navegación, volver a ella
    if (navigationStack.length > 0) {
      const previousPreFactura = navigationStack[navigationStack.length - 1];
      setNavigationStack((prev) => prev.slice(0, -1)); // Remover del stack
      setSelectedPreFactura(previousPreFactura);
      setDialogVisible(true);
      setIsEditing(true);
    } else {
      // Si no hay stack, cerrar el diálogo normalmente
      setDescargasPorFacturar(null);
      setDialogVisible(false);
      setSelectedPreFactura(null);
      setIsEditing(false);
      cargarPreFacturas(); // Recargar la lista para reflejar cambios
    }
  };
  // ⭐ FUNCIÓN AUXILIAR: Recalcular totales de una PreFactura
  const recalcularTotalesPreFactura = async (preFacturaId) => {
    try {
      const { getDetallesPreFactura } = await import("../api/detallePreFactura");
      const { getPreFacturaPorId, actualizarPreFactura } = await import("../api/preFactura");

      const preFactura = await getPreFacturaPorId(preFacturaId);
      const detalles = await getDetallesPreFactura(preFacturaId);

      const subtotalCalc = detalles.reduce(
        (sum, det) =>
          sum + (Number(det.cantidad) * Number(det.precioUnitario) || 0),
        0,
      );
      const igvCalc = preFactura.esExoneradoAlIGV
        ? 0
        : subtotalCalc * (Number(preFactura.porcentajeIgv) / 100);
      const totalCalc = subtotalCalc + igvCalc;

      // Actualizar en BD
      await actualizarPreFactura(preFacturaId, {
        subtotal: subtotalCalc,
        totalIGV: igvCalc,
        total: totalCalc,
      });

      // Mostrar mensaje de éxito
      const monedaSimbolo = preFactura.moneda?.simbolo || "";
      toast.current?.show({
        severity: "success",
        summary: "Totales Actualizados",
        detail: `Subtotal: ${monedaSimbolo} ${subtotalCalc.toFixed(2)} | IGV: ${monedaSimbolo} ${igvCalc.toFixed(2)} | Total: ${monedaSimbolo} ${totalCalc.toFixed(2)}`,
        life: 4000,
      });

      return { subtotal: subtotalCalc, igv: igvCalc, total: totalCalc };
    } catch (err) {
      console.error("Error al recalcular totales:", err);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudieron actualizar los totales en la base de datos",
        life: 5000,
      });
      throw err;
    }
  };
  const handleAprobarPreFactura = async (preFacturaId) => {
    if (!permisos.puedeEditar) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail: "No tiene permisos para aprobar pre-facturas.",
        life: 3000,
      });
      return;
    }

    setLoading(true);
    try {
      // ⭐ RECALCULAR Y GUARDAR TOTALES ANTES DE APROBAR
      await recalcularTotalesPreFactura(preFacturaId);
      const { aprobarPreFactura } = await import("../api/preFactura");
      const preFacturaAprobada = await aprobarPreFactura(preFacturaId);
      toast.current.show({
        severity: "success",
        summary: "Aprobado",
        detail: "Pre-factura aprobada exitosamente.",
        life: 3000,
      });

      // Actualizar el formulario con los datos aprobados
      setSelectedPreFactura(preFacturaAprobada);
      setRefreshKey((prev) => prev + 1);

      // Se actualiza solo la fila de esta venta en la lista (no se recarga toda la pantalla)
      refrescarFilaEnLista(preFacturaAprobada);
    } catch (err) {
      console.error("Error al aprobar pre-factura:", err);
      const errorMsg =
        err.response?.data?.mensaje ||
        err.response?.data?.error ||
        err.response?.data?.message ||
        "No se pudo aprobar la pre-factura.";
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: errorMsg,
        life: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAnularPreFactura = async (preFacturaId) => {
    if (!permisos.puedeEliminar) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail: "No tiene permisos para anular pre-facturas.",
        life: 3000,
      });
      return;
    }

    confirmDialog({
      message:
        "¿Está seguro de anular esta pre-factura? Si tiene movimiento de almacén asociado, también será eliminado.",
      header: "Confirmar Anulación",
      icon: "pi pi-exclamation-triangle",
      acceptClassName: "p-button-danger",
      acceptLabel: "Sí, anular",
      rejectLabel: "Cancelar",
      accept: async () => {
        setLoading(true);
        try {
          await axios.put(
            `${API_BASE_URL}/api/ventas/prefacturas/${preFacturaId}/anular`,
          );

          toast.current.show({
            severity: "success",
            summary: "Éxito",
            detail: "Pre-factura anulada correctamente.",
            life: 3000,
          });
          cargarPreFacturas();
          cerrarDialogo();
        } catch (err) {
          console.error("Error al anular pre-factura:", err);
          toast.current.show({
            severity: "error",
            summary: "Error",
            detail:
              err.response?.data?.message ||
              "No se pudo anular la pre-factura.",
            life: 3000,
          });
        } finally {
          setLoading(false);
        }
      },
    });
  };


  const handleReactivarPreFactura = async (preFacturaId) => {
    if (!permisos.puedeEditar) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail: "No tiene permisos para reactivar pre-facturas.",
        life: 3000,
      });
      return;
    }

    confirmDialog({
      message:
        "¿Está seguro de reactivar esta pre-factura? " +
        "Si tiene movimiento de almacén, el kardex será eliminado y los saldos recalculados. " +
        "Si tiene Cuenta por Cobrar sin pagos, será eliminada.",
      header: "Confirmar Reactivación",
      icon: "pi pi-exclamation-triangle",
      acceptClassName: "p-button-warning",
      acceptLabel: "Sí, reactivar",
      rejectLabel: "Cancelar",
      accept: async () => {
        setLoading(true);
        try {
          const { reactivarDocumentoPreFactura } = await import("../api/preFactura");
          const resultado = await reactivarDocumentoPreFactura(preFacturaId);

          // Construir mensaje detallado
          let mensajeDetalle = "PreFactura reactivada exitosamente:\n\n";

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

          // Cuenta por Cobrar
          if (resultado.cuentaPorCobrar?.eliminada) {
            mensajeDetalle += `✅ Cuenta por Cobrar ELIMINADA:\n`;
            mensajeDetalle += `   • ID: ${resultado.cuentaPorCobrar.cxcId}\n`;
            mensajeDetalle += `   • Monto: S/ ${Number(resultado.cuentaPorCobrar.montoTotal).toFixed(2)}\n\n`;
          }

          // Comprobantes Electrónicos
          if (resultado.comprobantesElectronicos?.eliminados > 0) {
            mensajeDetalle += `✅ Comprobantes Electrónicos ELIMINADOS: ${resultado.comprobantesElectronicos.eliminados}\n\n`;
          }

          // Asientos Contables
          if (resultado.asientosContables?.eliminados > 0) {
            mensajeDetalle += `✅ Asientos Contables ELIMINADOS: ${resultado.asientosContables.eliminados}\n\n`;
          }

          mensajeDetalle += "La pre-factura volvió a estado PENDIENTE y puede ser editada.";

          toast.current.show({
            severity: "success",
            summary: "PreFactura Reactivada",
            detail: mensajeDetalle,
            life: 5000,
          });

          cargarPreFacturas();
          cerrarDialogo();
        } catch (err) {
          console.error("Error al reactivar pre-factura:", err);
          const errorMsg =
            err.response?.data?.mensaje ||
            err.response?.data?.message ||
            err.response?.data?.error ||
            err.message ||
            "No se pudo reactivar la pre-factura.";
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


  /**
   * Recargar datos de la PreFactura actual sin cerrar el diálogo
   */
  const handleActualizarPreFactura = async () => {
    if (!selectedPreFactura?.id) return;

    try {
      setLoading(true);
      const preFacturaActualizada = await getPreFacturaPorId(selectedPreFactura.id);
      setSelectedPreFactura(preFacturaActualizada);
      setRefreshKey((prev) => prev + 1); // Forzar re-render del formulario
    } catch (err) {
      console.error("Error al actualizar pre-factura:", err);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudo actualizar la pre-factura",
        life: 3000,
      });
    } finally {
      setLoading(false);
    }
  };


  const confirmarEliminacion = (preFactura) => {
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
    confirmDialog({
      message: `¿Está seguro de eliminar la pre-factura ${preFactura.id}?`,
      header: "Confirmar Eliminación",
      icon: "pi pi-exclamation-triangle",
      acceptClassName: "p-button-danger",
      acceptLabel: "Eliminar",
      rejectLabel: "Cancelar",
      accept: () => {
        handleEliminarPreFactura(preFactura.id);
      },
    });
  };

  const handleEliminarPreFactura = async (id) => {

    try {
      const resultado = await eliminarPreFactura(id);

      // Construir mensaje detallado con DATOS REALES del backend
      const { resultados } = resultado;

      // Calcular total de registros ELIMINADOS (no regenerados)
      const totalEliminados =
        resultados.preFacturas +
        resultados.detallesPreFactura +
        resultados.cuentasPorCobrar +
        resultados.pagos +
        resultados.movimientosAlmacen +
        resultados.detallesMovAlmacen +
        resultados.kardexEliminados +
        resultados.comprobantesElectronicos +
        resultados.preFacturasHijas;

      // Construir mensaje con información REAL de la base de datos
      const registrosEliminados = [];
      const saldosRegenerados = [];
      const otrosRegistros = [];

      // REGISTROS PRINCIPALES ELIMINADOS
      if (resultados.preFacturas > 0) {
        registrosEliminados.push(`✅ Pre-Factura: ${resultados.preFacturas} eliminada`);
      }
      if (resultados.detallesPreFactura > 0) {
        registrosEliminados.push(`📋 Detalles Pre-Factura: ${resultados.detallesPreFactura} eliminados`);
      }

      // REGISTROS FINANCIEROS
      if (resultados.cuentasPorCobrar > 0) {
        registrosEliminados.push(`🏦 Cuenta por Cobrar: ${resultados.cuentasPorCobrar} eliminada`);
      }
      if (resultados.pagos > 0) {
        registrosEliminados.push(`💰 Pagos: ${resultados.pagos} eliminados`);
      }

      // COMPROBANTES ELECTRÓNICOS (SUNAT)
      if (resultados.comprobantesElectronicos > 0) {
        registrosEliminados.push(`📄 Comprobantes Electrónicos: ${resultados.comprobantesElectronicos} eliminados`);
      }

      // REGISTROS DE INVENTARIO
      if (resultados.movimientosAlmacen > 0) {
        registrosEliminados.push(`📦 Movimiento Almacén: ${resultados.movimientosAlmacen} eliminado`);
      }
      if (resultados.detallesMovAlmacen > 0) {
        registrosEliminados.push(`📝 Detalles Mov. Almacén: ${resultados.detallesMovAlmacen} eliminados`);
      }
      if (resultados.kardexEliminados > 0) {
        registrosEliminados.push(`📊 Kardex: ${resultados.kardexEliminados} eliminados`);
      }

      // PREFACTURAS HIJAS (PARTICIONADAS)
      if (resultados.preFacturasHijas > 0) {
        registrosEliminados.push(`🔗 Pre-Facturas Hijas: ${resultados.preFacturasHijas} eliminadas`);
      }

      // OTROS REGISTROS DESVINCULADOS (NO ELIMINADOS)
      if (resultados.contratistasOT > 0) {
        otrosRegistros.push(`🔧 Contratistas OT: ${resultados.contratistasOT} desvinculados`);
      }

      // SALDOS REGENERADOS (información crítica de inventario)
      if (resultados.saldosDetRegenerados > 0) {
        saldosRegenerados.push(`🔄 Saldos detallados: ${resultados.saldosDetRegenerados} recalculados`);
      }
      if (resultados.saldosGenRegenerados > 0) {
        saldosRegenerados.push(`🔄 Saldos generales: ${resultados.saldosGenRegenerados} recalculados`);
      }

      // Construir mensaje final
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

      toast.current?.show({
        severity: "success",
        summary: "✅ Eliminación Completa Exitosa",
        detail: mensajeCompleto,
        life: 12000, // 12 segundos para leer toda la información
      });

      cargarPreFacturas();
    } catch (error) {

      // El servidor explica la causa exacta (permiso, nota de crédito aplicada, cobros, etc.): se muestra tal cual y no el texto genérico de axios
      toast.current?.show({
        severity: "error",
        summary: "No se pudo eliminar la Pre-Factura",
        detail: `${mensajeDeError(error, "No se pudo eliminar la Pre-Factura")}\n\nNo se modificó ningún dato: la eliminación es atómica, se hace completa o no se hace.`,
        life: 12000,
      });
    }
  };

  const handleGenerarKardex = async (id) => {
    try {
      const preFacturaActual = items.find((item) => Number(item.id) === Number(id));

      if (!preFacturaActual) {
        toast.current.show({
          severity: "error",
          summary: "Error",
          detail: "No se encontró la pre-factura",
        });
        return;
      }

      // ✅ VALIDAR ESTADOS PERMITIDOS (todos excepto 45 PENDIENTE y 47 ANULADA)
      const estadoId = Number(preFacturaActual.estadoId);
      const estadosPermitidos = [46, 48, 95, 96, 97, 98, 99]; // APROBADA, PARTICIONADA, FACTURADA, EMITIDA, CE GENERADO, VALIDADO SUNAT, NO VALIDADO SUNAT

      if (!estadosPermitidos.includes(estadoId)) {
        const mensajes = {
          45: "La pre-factura debe estar APROBADA para generar kardex",
          47: "No se puede generar kardex de una pre-factura ANULADA",
        };

        toast.current.show({
          severity: "warn",
          summary: "Acción no permitida",
          detail: mensajes[estadoId] || "Estado no válido para generar kardex",
          life: 5000,
        });
        return;
      }

      // Guardar pre-factura actual para el diálogo (completa: el diálogo necesita los detalles)
      const preFacturaCompleta = await getPreFacturaPorId(id);
      setKardexDocumentoActual(preFacturaCompleta);

      if (preFacturaActual.movSalidaAlmacenId) {
        // Ya tiene kardex - Mostrar confirmación nativa
        confirmDialog({
          message: '¿Desea regenerar el kardex con los datos actuales de la pre-factura?\n\nEsto actualizará el movimiento de almacén y recalculará los saldos.',
          header: 'Regenerar Kardex',
          icon: 'pi pi-exclamation-triangle',
          acceptLabel: 'Sí, regenerar',
          rejectLabel: 'Cancelar',
          acceptClassName: 'p-button-warning',
          style: { width: '450px' },
          accept: async () => {
            await handleProcesarRegeneracionKardex(preFacturaActual.id);
          },
          reject: () => {
            toast.current.show({
              severity: 'info',
              summary: 'Cancelado',
              detail: 'Regeneración de kardex cancelada',
              life: 2000
            });
          }
        });
      } else {
        // No tiene kardex - Abrir diálogo directamente
        setShowKardexDialog(true);
      }
    } catch (error) {
      console.error("Error en handleGenerarKardex:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: mensajeDeError(error, "Error al procesar la solicitud"),
        life: 8000,
      });
    }
  };

  const handleProcesarGeneracionKardex = async (datosKardex) => {
    try {
      setLoading(true);

      const preFacturaId = kardexDocumentoActual.id;
      const esRegeneracion = Boolean(kardexDocumentoActual.movSalidaAlmacenId);

      let movimientoId = null;

      if (esRegeneracion) {
        // Regenerar kardex
        const resultado = await regenerarKardexPreFactura(preFacturaId);
        movimientoId = resultado?.movimientoId || kardexDocumentoActual.movSalidaAlmacenId;
      } else {
        // Generar movimiento por primera vez
        const resultado = await generarMovimientoAlmacenPreFactura(preFacturaId, datosKardex);
        movimientoId = resultado?.movimientoId;
      }

      toast.current.show({
        severity: "success",
        summary: esRegeneracion ? "Kardex Regenerado" : "Kardex Generado",
        detail: esRegeneracion
          ? "Movimiento actualizado correctamente con los datos actuales de la pre-factura"
          : `Movimiento de almacén creado correctamente. ID: ${movimientoId}`,
        life: 5000,
      });

      // Cerrar diálogo de kardex
      setShowKardexDialog(false);
      setKardexDocumentoActual(null);

      // Recargar datos de la PreFactura actual en el formulario
      if (preFacturaId) {
        const preFacturaActualizada = await getPreFacturaPorId(preFacturaId);
        setSelectedPreFactura(preFacturaActualizada);
      }

      // Recargar lista en segundo plano
      cargarPreFacturas();
    } catch (error) {
      console.error("Error al generar movimiento:", error);

      const mensajeError =
        error.response?.data?.mensaje ||
        error.response?.data?.message ||
        error.message ||
        "Error al generar el movimiento de almacén";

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

  // Tras despachar el stock (movimientos de salida, kardex y saldos) se recarga el documento y la lista
  const handleStockDespachado = async () => {
    try {
      if (selectedPreFactura?.id) {
        const preFacturaActualizada = await getPreFacturaPorId(selectedPreFactura.id);
        setSelectedPreFactura(preFacturaActualizada);
      }
      await cargarPreFacturas();
    } catch (error) {
      console.error("Error al recargar la pre-factura tras el despacho de stock:", error);
    }
  };

  const handleProcesarRegeneracionKardex = async (preFacturaId) => {
    try {
      setLoading(true);
      // Regenerar kardex (backend usa datos actuales de la PreFactura)
      const resultado = await regenerarKardexPreFactura(preFacturaId);
      const movimientoId = resultado?.movimientoId;
      toast.current.show({
        severity: "success",
        summary: "Kardex Regenerado Exitosamente",
        detail: `Movimiento de almacén actualizado correctamente.`,
        life: 5000,
      });

      // Limpiar estado
      setKardexDocumentoActual(null);

      // Recargar datos de la PreFactura actual en el formulario
      if (preFacturaId) {
        const preFacturaActualizada = await getPreFacturaPorId(preFacturaId);
        setSelectedPreFactura(preFacturaActualizada);
      }

      // Recargar lista en segundo plano
      await cargarPreFacturas();
    } catch (error) {
      console.error("Error al regenerar kardex:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: error.message || "Error al regenerar el kardex",
        life: 5000,
      });
    } finally {
      setLoading(false);
    }
  };


  const onRowClick = (event) => {
    if (permisos.puedeVer || permisos.puedeEditar) {
      abrirDialogoEdicion(event.data);
    }
  };


  const actionBodyTemplate = (rowData) => {
    return (
      <div style={{ display: "flex", gap: "0.25rem", alignItems: "center", justifyContent: "center" }}>
        <Button
          icon="pi pi-pencil"
          className="p-button-text p-button-sm"
          onClick={() => abrirDialogoEdicion(rowData)}
          disabled={!permisos.puedeVer && !permisos.puedeEditar}
          tooltip="Editar"
          tooltipOptions={{ position: "top" }}
          style={{ padding: "0.25rem", minWidth: "auto" }}
        />
        <Button
          icon="pi pi-trash"
          className="p-button-text p-button-danger p-button-sm"
          onClick={() => confirmarEliminacion(rowData)}
          disabled={!permisos.puedeEliminar}
          tooltip="Eliminar"
          tooltipOptions={{ position: "top" }}
          style={{ padding: "0.25rem", minWidth: "auto" }}
        />
        <AuditoriaDialog
          data={rowData}
          fieldMapping={{
            fechaCreacion: "fechaCreacion",
            creadoPor: "creadoPor",
            fechaActualizacion: "fechaActualizacion",
            actualizadoPor: "actualizadoPor",
          }}
          usuarios={personalOptions}
        />
      </div>
    );
  };

  const clienteTemplate = (rowData) => {
    if (!rowData.cliente) return "N/A";

    return (
      <div>
        <div className="font-medium">
          {rowData.cliente.razonSocial || "Sin nombre"}
        </div>
      </div>
    );
  };

  const estadoTemplate = (rowData) => {
    if (!rowData.estadoDoc) return "N/A";

    // Usar el severityColor del estado o 'secondary' por defecto
    const severity = rowData.estadoDoc.severityColor || "secondary";
    return (
      <Badge
        value={rowData.estadoDoc.descripcion}
        severity={severity}
        size="small"
      />
    );
  };

  const fechaDocumentoTemplate = (rowData) => {
    return formatearFecha(rowData.fechaDocumento, "");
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
  const tipoDocumentoTemplate = (rowData) => {
    return rowData.tipoDocumentoFinal?.codigo || "N/A";
  };

  const fechaContableTemplate = (rowData) => {
    return formatearFecha(rowData.fechaContable, "");
  };

  const unidadNegocioTemplate = (rowData) => {
    return rowData.unidadNegocio?.nombre || "N/A";
  };
  const igvTemplate = (rowData) => {
    return rowData.exoneradoIgv ? (
      <Tag value="EXONERADO" severity="danger" />
    ) : (
      <Tag value="AFECTO" severity="success" />
    );
  };

  const montosTemplate = (rowData) => {
    const formato = formatearMontoConSigno(rowData.total || 0);
    const simboloMoneda = rowData.moneda?.simbolo || "";
    const colorFondoMoneda = rowData.moneda?.colorFondo || "#FFFF";

    return (
      <div style={{ textAlign: "right" }}>
        <Tag
          value={`${simboloMoneda} ${formato.valor}`}
          severity={formato.esNegativo ? "danger" : "info"}
          style={{
            fontSize: "0.9rem",
            fontWeight: "bold",
            color: formato.color,
            backgroundColor: colorFondoMoneda
          }}
        />
      </div>
    );
  };


  const limpiarFiltros = () => {
    // La empresa NO se limpia: siempre hay una empresa elegida y nunca se mezclan registros de empresas distintas
    setRangoFechas(rangoFechasPorDefecto());
    setEstadoSeleccionado(null);
    setTiposDocInternoAplicados([]);
    setTiposDocFinalAplicados([]);
    setTiposDocInternoTemp([]);
    setTiposDocFinalTemp([]);
    setClientesAplicados([]);
    setProductosAplicados([]);
    setClientesTemp([]);
    setProductosTemp([]);
    setFiltroParticionadas(null);
    setNroLiquidacionBusqueda("");
    setPeriodoSeleccionado(null);
  };


  // Abrir OverlayPanel de filtros avanzados
  const abrirFiltrosAvanzados = (event) => {
    // Sincronizar temporales con aplicados al abrir
    setTiposDocInternoTemp([...tiposDocInternoAplicados]);
    setTiposDocFinalTemp([...tiposDocFinalAplicados]);
    setClientesTemp([...clientesAplicados]);
    setProductosTemp([...productosAplicados]);
    opFiltrosAvanzados.current.toggle(event);
  };

  // Aplicar filtros avanzados
  const aplicarFiltrosAvanzados = () => {
    setTiposDocInternoAplicados([...tiposDocInternoTemp]);
    setTiposDocFinalAplicados([...tiposDocFinalTemp]);
    setClientesAplicados([...clientesTemp]);
    setProductosAplicados([...productosTemp]);
    opFiltrosAvanzados.current.hide();

    toast.current?.show({
      severity: "success",
      summary: "Filtros Aplicados",
      detail: "Los filtros se han aplicado correctamente",
      life: 2000,
    });
  };

  // Limpiar filtros avanzados (solo temporales)
  const limpiarFiltrosAvanzados = () => {
    setTiposDocInternoTemp([]);
    setTiposDocFinalTemp([]);
    setClientesTemp([]);
    setProductosTemp([]);
  };

  // Cancelar y cerrar sin aplicar
  const cancelarFiltrosAvanzados = () => {
    // Restaurar temporales a los aplicados
    setTiposDocInternoTemp([...tiposDocInternoAplicados]);
    setTiposDocFinalTemp([...tiposDocFinalAplicados]);
    setClientesTemp([...clientesAplicados]);
    setProductosTemp([...productosAplicados]);
    opFiltrosAvanzados.current.hide();
  };

  // Cambio de un filtro temporal: recalcula opciones cruzadas y depura los demás temporales
  const cambiarFacetaTemp = (clave, valor) => {
    let facets = {
      clientes: clientesTemp,
      productos: productosTemp,
      tiposInterno: tiposDocInternoTemp,
      tiposFinal: tiposDocFinalTemp,
      [clave]: valor,
    };
    for (let i = 0; i < 4; i++) {
      const opciones = opcionesFacetas(facets);
      const depurado = {
        clientes: facets.clientes.filter(id => opciones.clientes.some(o => Number(o.id) === Number(id))),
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
    setClientesTemp(facets.clientes);
    setProductosTemp(facets.productos);
    setTiposDocInternoTemp(facets.tiposInterno);
    setTiposDocFinalTemp(facets.tiposFinal);
  };

  // Opciones del panel: se recalculan en vivo con los valores temporales mientras está abierto
  const opcionesPanel = panelFiltrosAbierto
    ? opcionesFacetas({
        clientes: clientesTemp,
        productos: productosTemp,
        tiposInterno: tiposDocInternoTemp,
        tiposFinal: tiposDocFinalTemp,
      })
    : {
        clientes: clientesUnicos,
        productos: productosUnicos,
        tiposInterno: tiposDocInternoDisponibles,
        tiposFinal: tiposDocFinalDisponibles,
      };

  const totalFiltrosAvanzados =
    tiposDocInternoAplicados.length +
    tiposDocFinalAplicados.length +
    clientesAplicados.length +
    productosAplicados.length;


  return (
    <div className="p-fluid">
      <Toast ref={toast} />
      <Menu model={menuExportItems} popup ref={menuExport} />
      <div className="card">
        <DataTable
          value={preFacturasFiltradas}
          selection={selectedRecords}
          onSelectionChange={(e) => setSelectedRecords(e.value)}
          loading={loading}
          dataKey="id"
          paginator
          size="small"
          showGridlines
          stripedRows
          footer={footerTemplate}  // ✅ AGREGAR ESTA LÍNEA
          rows={25}
          rowsPerPageOptions={[25, 50, 100, 150]}
          paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
          currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} Ventas"
          sortField="id"
          sortOrder={-1}
          style={{
            cursor:
              permisos.puedeVer || permisos.puedeEditar ? "pointer" : "default",
            fontSize: getResponsiveFontSize(),
          }}
          onRowClick={
            permisos.puedeVer || permisos.puedeEditar ? onRowClick : undefined
          }
          emptyMessage={
            <div style={{ textAlign: "center", padding: "1rem" }}>
              <b>No hay ventas con los filtros actuales.</b>
              <div style={{ marginTop: 6 }}>
                Se muestra solo lo que está dentro del rango de fechas elegido. Amplíe el rango (por ejemplo "Año" o "Todo") para ver periodos anteriores.
              </div>
            </div>
          }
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
                <div style={{ flex: 0.25 }}>
                  <h2>VENTAS</h2>
                </div>
                <div style={{ flex: 1 }}>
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
                <div style={{ flex: 1 }}>
                  <label style={{ fontWeight: "bold" }}>Periodo Contable</label>
                  <Dropdown
                    value={periodoSeleccionado}
                    options={periodosFiltrados}
                    onChange={(e) => setPeriodoSeleccionado(e.value)}
                    optionLabel="nombrePeriodo"
                    optionValue="id"
                    placeholder="Seleccione periodo"
                    style={{ width: "100%" }}
                    filter
                    showClear
                  />
                </div>
                <div style={{ flex: 0.25 }}>
                  <Button
                    label="Nuevo"
                    icon="pi pi-plus"
                    onClick={abrirDialogoNuevo}
                    className="p-button-primary"
                    style={{ width: "100%" }}
                    disabled={
                      !permisos.puedeCrear || loading || !empresaIdSelector
                    }
                    tooltip={
                      !permisos.puedeCrear
                        ? "No tiene permisos para crear"
                        : !empresaIdSelector
                          ? "Seleccione una empresa primero"
                          : "Nueva Pre-Factura"
                    }
                  />
                </div>
                <div style={{ flex: 0.25 }}>
                  <Button
                    icon="pi pi-list"
                    label="Descargas pesca"
                    onClick={() => setShowDescargasPesca(true)}
                    className="p-button-success"
                    style={{ width: "100%" }}
                    disabled={!permisos.puedeCrear || loading || !empresaIdSelector}
                    tooltip="Facturar descargas pendientes de Pesca Industrial con la orden de servicio del cliente"
                  />
                </div>
                <div style={{ flex: 0.25 }}>
                  <Button
                    icon="pi pi-search"
                    label="Stock"
                    onClick={() => setShowConsultaStock(true)}
                    className="p-button-info"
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
                  {/* Filtro de Unidad de Negocio - Compacto */}
                  <UnidadNegocioFilter />
                </div>
                {/* Filtro Tipo Libro */}
                <div style={{ flex: 1, minWidth: "150px" }}>
                  <label style={{ fontWeight: "bold", fontSize: getResponsiveFontSize() }}>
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
                  marginTop: 10,
                  display: "flex",
                  gap: 10,
                  flexDirection: window.innerWidth < 768 ? "column" : "row",
                }}
              >
                <div style={{ flex: 1 }}>
                  <BoleteoAutomatico
                    style={{ width: "100%" }}
                    disabled={!permisos.puedeCrear || loading}
                    toast={toast}
                    onFinalizado={cargarPreFacturas}
                  />
                </div>

                <div style={{ flex: 1 }}>
                  <ReemplazarProductoMasivoButton
                    modo="DOCUMENTOS"
                    alcanceDocumentos={{ preFacturaIds: (selectedRecords || []).map((r) => Number(r.id)) }}
                    disabled={!permisos.puedeEditar || loading}
                    onExito={cargarPreFacturas}
                    label="Reemplazar prod."
                  />
                </div>

                <div style={{ flex: 1 }}>
                  <Button
                    label="Exportar"
                    icon="pi pi-download"
                    className="p-button-success"
                    onClick={(e) => menuExport.current.toggle(e)}
                    disabled={!empresaIdSelector || !periodoSeleccionado || periodoSeleccionado === PERIODO_TODOS}
                    tooltip={periodoSeleccionado === PERIODO_TODOS ? "Seleccione un periodo específico para exportar" : undefined}
                    tooltipOptions={{ position: "top" }}
                    style={{ width: "100%" }}
                  />
                </div>
                <div style={{ flex: 1.5 }}>
                  <BotonDescargarPDFsMasivoSunat
                    documentosSeleccionados={documentosParaPdfMasivo}
                    label="PDFs SUNAT Masivo"
                    className="p-button-info"
                    onComplete={cargarPreFacturas}
                    disabled={loading || documentosParaPdfMasivo.length === 0}
                    tooltip={
                      (selectedRecords || []).length === 0
                        ? "Seleccione las ventas fiscales de las que necesita el PDF"
                        : documentosParaPdfMasivo.length === 0
                          ? "Ninguna de las ventas seleccionadas necesita PDF: son gerenciales, ya tienen PDF o les falta serie y correlativo"
                          : `Descargar de SUNAT el PDF de ${documentosParaPdfMasivo.length} de las ${selectedRecords.length} ventas seleccionadas`
                    }
                    toast={toast}
                  />
                </div>
                {permisos.puedeReactivarDocs && (
                  <div style={{ flex: 2 }}>
                    <Button
                      label="Regenerar CxC y Asientos Masivo"
                      icon="pi pi-refresh"
                      className="p-button-warning p-button-outlined"
                      onClick={handleRegenerarMasivoClick}
                      disabled={loading || preFacturasFiltradas.filter(pf => {
                        if (pf.estadoId === 47) return false;
                        if (pf.estadoId === 45 && (!pf.detalles || pf.detalles.length === 0)) return false;
                        return true;
                      }).length === 0}
                      tooltip={`Regenerar CxC y Asientos de ${preFacturasFiltradas.filter(pf => {
                        if (pf.estadoId === 47) return false;
                        if (pf.estadoId === 45 && (!pf.detalles || pf.detalles.length === 0)) return false;
                        return true;
                      }).length} registros válidos`}
                      badge={preFacturasFiltradas.filter(pf => {
                        if (pf.estadoId === 47) return false;
                        if (pf.estadoId === 45 && (!pf.detalles || pf.detalles.length === 0)) return false;
                        return true;
                      }).length.toString()}
                      badgeClassName="p-badge-warning"
                    />
                  </div>
                )}
                <div style={{ flex: 2 }}>
                  <Button
                    label="Asignar Tipo Operación SUNAT"
                    icon="pi pi-tag"
                    onClick={() => setShowAsignarTipoOpDialog(true)}
                    disabled={!selectedRecords || selectedRecords.length === 0}
                    className="p-button-info"
                    tooltip="Asignar tipo de operación SUNAT a registros seleccionados"
                    tooltipOptions={{ position: "top" }}
                    style={{ width: "100%" }}
                  />
                </div>
                <div style={{ flex: 2 }}>
                  <Button
                    label="Asignar Tipo Afectación IGV"
                    icon="pi pi-percentage"
                    onClick={() => setShowAsignarTipoAfectacionDialog(true)}
                    disabled={!selectedRecords || selectedRecords.length === 0}
                    className="p-button-warning"
                    tooltip="Asignar tipo de afectación IGV a registros seleccionados"
                    tooltipOptions={{ position: "top" }}
                    style={{ width: "100%" }}
                  />
                </div>
                <div style={{ flex: 2 }}>
                  <Button
                    label="Asignar Unidad de Negocio"
                    icon="pi pi-sitemap"
                    onClick={() => setShowAsignarUnidadNegocioDialog(true)}
                    disabled={!selectedRecords || selectedRecords.length === 0}
                    className="p-button-help"
                    tooltip="Asignar unidad de negocio a registros seleccionados"
                    tooltipOptions={{ position: "top" }}
                    style={{ width: "100%" }}
                  />
                </div>
              </div>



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
                  <label htmlFor="rangoFechas" style={{ fontWeight: "bold" }}>
                    Rango de Fechas
                  </label>
                  {/* Calendario y atajos en UNA sola línea: los atajos van en un menú emergente para no agregar alto al filtro */}
                  <div style={{ display: "flex", gap: 4, alignItems: "stretch" }}>
                    <Calendar
                      id="rangoFechas"
                      value={rangoFechas}
                      onChange={(e) => setRangoFechas(e.value)}
                      selectionMode="range"
                      dateFormat="dd/mm/yy"
                      showIcon
                      placeholder="Seleccionar rango..."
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
                        { label: "Últimos 30 días", command: () => setRangoFechas(rangoUltimosDias(30)) },
                        { label: "Últimos 3 meses", command: () => setRangoFechas(rangoUltimosDias(90)) },
                        { label: "Último año", command: () => setRangoFechas(rangoUltimosDias(365)) },
                        { label: "Todo el historial", command: () => setRangoFechas(null) },
                      ]}
                    />
                  </div>
                </div>
                <div style={{ flex: 2 }}>
                  <label htmlFor="estadoFiltro" style={{ fontWeight: "bold" }}>
                    Estado
                  </label>
                  <Dropdown
                    id="estadoFiltro"
                    value={estadoSeleccionado}
                    options={estadosUnicos.map((e) => ({
                      label: e.descripcion,
                      value: Number(e.id),
                    }))}
                    onChange={(e) => setEstadoSeleccionado(e.value)}
                    placeholder="Todos"
                    optionLabel="label"
                    optionValue="value"
                    showClear
                    filter
                    disabled={loading}
                  />
                </div>
                {/* Filtros Avanzados de Tipo de Documento */}
                <div style={{ flex: 2 }}>
                  <label style={{ fontWeight: "bold", fontSize: getResponsiveFontSize() }}>
                    Filtros Avanzados
                  </label>
                  <Button
                    label="Doc., Clientes, Productos"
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
                        : "Filtrar por tipos de documento, clientes y productos"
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

                      {/* Clientes (múltiple) */}
                      <div style={{ marginBottom: "20px" }}>
                        <label htmlFor="clientesTemp" style={{ fontWeight: "bold", display: "block", marginBottom: "8px" }}>
                          Clientes
                        </label>
                        <MultiSelect
                          id="clientesTemp"
                          value={clientesTemp}
                          options={opcionesPanel.clientes.map((c) => ({
                            label: c.razonSocial,
                            value: Number(c.id),
                          }))}
                          onChange={(e) => cambiarFacetaTemp("clientes", e.value)}
                          placeholder="Seleccionar clientes"
                          optionLabel="label"
                          optionValue="value"
                          display="chip"
                          filter
                          showSelectAll={true}
                          selectAllLabel="Seleccionar Todos"
                          style={{ width: "100%" }}
                          maxSelectedLabels={3}
                          emptyMessage="No hay clientes disponibles con los filtros actuales"
                        />
                        <small style={{ color: "#6c757d", display: "block", marginTop: "5px" }}>
                          {opcionesPanel.clientes.length} cliente(s) disponible(s)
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
                          {opcionesPanel.productos.length} producto(s) disponible(s) · Muestra ventas que contengan al menos uno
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
                {/* Filtro por Número de Liquidación */}
                <div style={{ flex: 2 }}>
                  <label htmlFor="nroLiquidacionInput" style={{ fontWeight: "bold" }}>
                    N° Ref./Dcmto/#ID
                  </label>
                  <InputText
                    id="nroLiquidacionInput"
                    value={nroLiquidacionBusqueda}
                    onChange={(e) => setNroLiquidacionBusqueda(e.target.value)}
                    placeholder="Buscar x N° Referencia/Doc (#ID para buscar por ID)..."
                    style={{ width: "100%" }}
                    disabled={loading}
                  />
                </div>
                {/* Filtro de Particionadas - Botón único que cicla */}
                <div style={{ flex: 1 }}>
                  <Button
                    label={
                      filtroParticionadas === null
                        ? "Todas"
                        : filtroParticionadas === "originales"
                          ? "Particionadas Originales"
                          : "Particionadas Copias"
                    }
                    icon={
                      filtroParticionadas === null
                        ? "pi pi-list"
                        : filtroParticionadas === "originales"
                          ? "pi pi-clone"
                          : "pi pi-copy"
                    }
                    severity={
                      filtroParticionadas === null
                        ? "info"
                        : filtroParticionadas === "originales"
                          ? "warning"
                          : "success"
                    }
                    onClick={() => {
                      if (filtroParticionadas === null) {
                        setFiltroParticionadas("originales");
                      } else if (filtroParticionadas === "originales") {
                        setFiltroParticionadas("copias");
                      } else {
                        setFiltroParticionadas(null);
                      }
                    }}
                    badge={
                      filtroParticionadas === "originales"
                        ? items
                          .filter((i) => i.esParticionada === true)
                          .length.toString()
                        : filtroParticionadas === "copias"
                          ? items
                            .filter(
                              (i) =>
                                i.preFacturaOrigenId !== null &&
                                i.preFacturaOrigenId !== undefined,
                            )
                            .length.toString()
                          : undefined
                    }
                    disabled={loading}
                    tooltip="Click para cambiar filtro: Todas → Originales → Copias → Todas"
                    tooltipOptions={{ position: "top" }}
                  />
                </div>
                {/* Filtro de documentos con IGV mal calculado por líneas sin afectación */}
                <div style={{ flex: 1 }}>
                  <Button
                    label={filtroProblemaIgv ? "Con problema de IGV" : "Revisar IGV"}
                    icon="pi pi-exclamation-triangle"
                    severity={filtroProblemaIgv ? "danger" : "secondary"}
                    outlined={!filtroProblemaIgv}
                    onClick={() => setFiltroProblemaIgv(!filtroProblemaIgv)}
                    badge={filtroProblemaIgv ? undefined : items.filter(tieneProblemaIgv).length.toString()}
                    disabled={loading}
                    tooltip="Documentos con líneas sin tipo de afectación al IGV cuyo producto es exonerado/inafecto: abra cada uno, guárdelo y regenere CxC y asientos"
                    tooltipOptions={{ position: "top" }}
                  />
                </div>
                {/* Filtro de documentos con la detracción sin cancelar (autodetracción por registrar o depósito del cliente pendiente) */}
                <div style={{ flex: 1 }}>
                  <Button
                    label={filtroDetraccionPendiente ? "Detracción pendiente" : "Detracción sin cancelar"}
                    icon="pi pi-clock"
                    severity={filtroDetraccionPendiente || items.some(tieneAutodetraccionVencida) ? "danger" : "warning"}
                    outlined={!filtroDetraccionPendiente}
                    onClick={() => setFiltroDetraccionPendiente(!filtroDetraccionPendiente)}
                    badge={filtroDetraccionPendiente ? undefined : items.filter(tieneDetraccionPendiente).length.toString()}
                    disabled={loading}
                    tooltip="Documentos cuya detracción no está cancelada. En rojo: hay autodetracciones con el plazo vencido (5 días hábiles desde el cobro)"
                    tooltipOptions={{ position: "top" }}
                  />
                </div>
              </div>
            </div>
          }
        >
          <Column
            selectionMode="multiple"
            headerStyle={{ width: "3rem" }}
            exportable={false}
          />
          <Column
            field="id"
            header="ID"
            style={{ width: 80, verticalAlign: "top" }}
            sortable
          />
          <Column
            field="tipoDocumento.codigo"
            header="Tipo Dcmto Interno"
            body={(rowData) => rowData.tipoDocumento?.codigo || "N/A"}
            style={{ width: 150, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            field="unidadNegocioId"
            header="Unidad Negocio"
            body={unidadNegocioTemplate}
            style={{ width: 150, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            field="tipoDocumentoId"
            header="Tipo Dcmto Final"
            body={(rowData) => rowData.tipoDocumentoFinal?.codigo || "N/A"}
            style={{ width: 150, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            field="numeroDocumentoFinal"
            header="N° Docmto Final"
            body={(rowData) => rowData.numeroDocumentoFinal || rowData.numeroDocumento || "N/A"}
            style={{ width: 140, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            field="fechaDocumento"
            header="Fecha Documento"
            body={fechaDocumentoTemplate}
            style={{ width: 120, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            field="clienteId"
            header="Cliente"
            body={clienteTemplate}
            style={{ verticalAlign: "top" }}
            sortable
          />
          <Column
            field="nroLiquidacionFacturacion"
            header="N° Referencia"
            style={{ width: 140, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            field="monedaId"
            header="Moneda"
            body={monedaTemplate}
            style={{ width: 80, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            header="Monto"
            body={montosTemplate}
            style={{ width: 180, textAlign: "right", verticalAlign: "top" }}
            bodyStyle={{ textAlign: "right" }}
          />
          <Column
            field="tipoCambio"
            header="T/C"
            body={tipoCambioTemplate}
            style={{ width: 90, textAlign: "right", verticalAlign: "top" }}
            bodyStyle={{ textAlign: "right" }}
            sortable
          />
          <Column
            field="estadoId"
            header="Estado"
            body={estadoTemplate}
            style={{ width: 150, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            header="Origen"
            body={(rowData) => {
              if (rowData.preFacturaOrigenId) {
                return (
                  <Tag
                    severity="info"
                    value="COPIA"
                    icon="pi pi-copy"
                    style={{ cursor: "pointer" }}
                    onClick={() =>
                      handleIrAPreFacturaOrigen(rowData.preFacturaOrigenId)
                    }
                  />
                );
              } else if (rowData.esParticionada) {
                return (
                  <Tag severity="warning" value="ORIGINAL" icon="pi pi-clone" />
                );
              }
              return null;
            }}
            style={{ width: 120, textAlign: "center", verticalAlign: "top" }}
          />
          <Column
            field="esExoneradoAlIGV"
            header="IGV"
            body={igvTemplate}
            style={{ width: 110, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            field="fechaContable"
            header="Fecha Contable"
            body={fechaContableTemplate}
            style={{ width: 120, textAlign: "center", verticalAlign: "top" }}
            sortable
          />
          <Column
            field="tipoOperacionSunat.descripcion"
            header="Tipo Operación SUNAT"
            body={(rowData) =>
              rowData.tipoOperacionSunat?.descripcion
            }
            sortable
            filter
            filterPlaceholder="Buscar por tipo operación"
            style={{ minWidth: "100px" }}
          />
          <Column
            field="tipoAfectacionIGV.nombre"
            header="Tipo Afectación IGV"
            body={(rowData) =>
              rowData.tipoAfectacionIGV?.nombre
            }
            sortable
            filter
            filterPlaceholder="Buscar por tipo afectación"
            style={{ minWidth: "100px" }}
          />
          <Column
            header="Detrac."
            body={(rowData) => {
              if (!rowData.aplicaDetraccion) return "-";
              const control = rowData.detraccionControl;
              const esAuto = control?.tipo === "AUTODETRACCION_PENDIENTE";
              return (
                <div style={{ textAlign: "center" }}>
                  <Tag
                    value={`${Number(rowData.porcentajeDetraccion || 0).toFixed(2)}%`}
                    severity="warning"
                    icon="pi pi-percentage"
                    style={{ fontSize: "0.75rem" }}
                  />
                  {control && (
                    <div style={{ marginTop: 4 }}>
                      <Tag
                        value={
                          esAuto
                            ? control.vencida
                              ? "AUTODETR. VENCIDA"
                              : `AUTODETR. ${control.diasHabilesRestantes} d`
                            : "DETR. PENDIENTE"
                        }
                        severity={control.vencida ? "danger" : "warning"}
                        icon="pi pi-exclamation-triangle"
                        style={{ fontSize: "0.7rem" }}
                        title={
                          esAuto
                            ? `El cliente ya pagó el total: falta depositar la detracción (S/ ${Number(control.saldoPendiente).toFixed(2)}) al Banco de la Nación. Registre la autodetracción en Tesorería.`
                            : `Detracción sin cancelar: saldo S/ ${Number(control.saldoPendiente).toFixed(2)}`
                        }
                      />
                    </div>
                  )}
                </div>
              );
            }}
            style={{ width: 130, textAlign: "center", verticalAlign: "top" }}
            bodyStyle={{ textAlign: "center" }}
          />
          <Column
            header="Reten."
            body={(rowData) => {
              if (!rowData.aplicaRetencion) return "-";
              return (
                <div style={{ textAlign: "center" }}>
                  <Tag
                    value={`${Number(rowData.porcentajeRetencion || 0).toFixed(2)}%`}
                    severity="help"
                    icon="pi pi-percentage"
                    style={{ fontSize: "0.75rem" }}
                  />
                </div>
              );
            }}
            style={{ width: 90, textAlign: "center", verticalAlign: "top" }}
            bodyStyle={{ textAlign: "center" }}
          />
          <Column
            header="Percep."
            body={(rowData) => {
              if (!rowData.aplicaPercepcion) return "-";
              return (
                <div style={{ textAlign: "center" }}>
                  <Tag
                    value={`${Number(rowData.porcentajePercepcion || 0).toFixed(2)}%`}
                    severity="info"
                    icon="pi pi-percentage"
                    style={{ fontSize: "0.75rem" }}
                  />
                </div>
              );
            }}
            style={{ width: 90, textAlign: "center", verticalAlign: "top" }}
            bodyStyle={{ textAlign: "center" }}
          />
          <Column
            body={actionBodyTemplate}
            exportable={false}
            style={{ width: "110px", textAlign: "center", verticalAlign: "top" }}
            header="Acciones"
          />

        </DataTable>
      </div>

      <DescargasPendientesFacturarDialog
        visible={showDescargasPesca}
        onHide={() => setShowDescargasPesca(false)}
        empresaId={empresaIdSelector}
        onContinuar={({ clienteId, empresaId, unidadNegocioId, resolucion, descargasIds, numeroOrden, lineas }) => {
          setShowDescargasPesca(false);
          setDescargasPorFacturar({ lineas });
          // Preselección desde los catálogos (por código SUNAT o nombre, sin ids fijos): todo sigue editable en el formulario
          const factura = tiposDocumento.find((t) => String(t.codigoSunat) === "01" && t.esParaVentas !== false && t.activo !== false);
          const contado = formasPago.find((f) => String(f.nombre || "").trim().toUpperCase() === "CONTADO");
          // La orden de servicio de Pesca Industrial (Hayduk) se emite en dólares; el tipo de cambio lo carga el formulario por la fecha
          const dolares = monedas.find((m) => m.codigoSunat === "USD");
          abrirDialogoNuevo({
            clienteId: Number(clienteId),
            empresaId: Number(empresaId),
            unidadNegocioId: unidadNegocioId ? Number(unidadNegocioId) : null,
            tipoDocumentoId: factura ? Number(factura.id) : null,
            tipoDocumentoFinalId: factura ? Number(factura.id) : null,
            formaPagoId: contado ? Number(contado.id) : null,
            monedaId: dolares ? Number(dolares.id) : null,
            fechaDocumento: new Date(),
            fechaVencimiento: new Date(),
            nroLiquidacionFacturacion: numeroOrden,
            observaciones: `Orden de servicio ${numeroOrden} - Temporada: ${resolucion || "N/A"} - Descargas: ${descargasIds.join(", ")}`,
            autoSeleccionarSerie: true,
          });
        }}
      />

      <Dialog
        visible={dialogVisible}
        header={
          isEditing
            ? `Editar Pre-Factura: ${selectedPreFactura?.codigo || ""}`
            : "Nueva Pre-Factura"
        }
        style={{ width: "1300px" }}
        modal
        maximizable
        maximized={true}
        onHide={cerrarDialogo}
      >
        <PreFacturaForm
          key={`${selectedPreFactura?.id || "new"}-${refreshKey}`}
          isEdit={isEditing}
          defaultValues={selectedPreFactura}
          onSubmit={handleGuardarPreFactura}
          onCancel={cerrarDialogo}
          onAprobar={handleAprobarPreFactura}
          onAnular={handleAnularPreFactura}
          onReactivar={handleReactivarPreFactura}
          onActualizar={handleActualizarPreFactura}
          onClienteCreado={handleClienteCreado}
          onIrAPreFacturaOrigen={handleIrAPreFacturaOrigen}
          loading={loading}
          toast={toast}
          permisos={permisos}
          readOnly={
            !!selectedPreFactura &&
            !!selectedPreFactura.numeroDocumento &&
            !permisos.puedeEditar
          }
          empresas={empresas}
          tiposDocumento={tiposDocumento}
          clientes={clientes}
          tiposProducto={tiposProducto}
          formasPago={formasPago}
          productos={productos}
          personalOptions={personalOptions}
          estadosDoc={estadosDoc}
          centrosCosto={centrosCosto}
          monedas={monedas}
          unidadesNegocio={unidadesNegocio}
          bancos={bancos}
          periodosContables={periodosContables}
          motivosNCND={motivosNCND}
          incoterms={incoterms}
          tiposContenedor={tiposContenedor}
          empresaFija={empresaSeleccionada}
          onIrAMovimientoAlmacen={handleIrAMovimientoAlmacen}
          onIrACotizacionVenta={handleIrACotizacionVenta}
          onIrAContratoServicio={handleIrAContratoServicio}
          onStockDespachado={handleStockDespachado}
        />
      </Dialog>

      {/* DIALOG PARA MOSTRAR COTIZACIÓN ORIGEN */}
      <Dialog
        header="Cotización de Venta Origen"
        visible={showCotizacionDialog}
        style={{ width: "1300px" }}
        onHide={() => setShowCotizacionDialog(false)}
        modal
        maximizable
        maximized={true}
      >
        <CotizacionVentasForm
          isEdit={true}
          defaultValues={cotizacionOrigen || {}}
          empresas={empresas}
          tiposDocumento={tiposDocumento}
          clientes={clientes}
          tiposProducto={tiposProducto}
          formasPago={formasPago}
          productos={productos}
          personalOptions={personalOptions}
          estadosDoc={estadosDoc}
          centrosCosto={centrosCosto}
          monedas={monedas}
          unidadesNegocio={unidadesNegocio}
          incoterms={incoterms}
          tiposContenedor={tiposContenedor}
          onSubmit={() => { }}
          onCancel={() => setShowCotizacionDialog(false)}
          onAprobar={() => { }}
          onAnular={() => { }}
          loading={false}
          readOnly={true}
          toast={toast}
          permisos={{ puedeEditar: false, puedeEliminar: false }}
        />
      </Dialog>

      {/* DIALOG PARA MOSTRAR MOVIMIENTO DE ALMACÉN */}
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
          entidadesComerciales={clientes}
          unidadesNegocio={unidadesNegocio}
          productos={productos}
          personalOptions={personalOptions}
          empresaFija={empresaSeleccionada}
          centrosCosto={centrosCosto}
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

      {/* DIALOG PARA MOSTRAR CONTRATO DE SERVICIO */}
      <Dialog
        header="Contrato de Servicio Origen"
        visible={showContratoServicioDialog}
        style={{ width: "1300px" }}
        onHide={() => setShowContratoServicioDialog(false)}
        modal
        maximizable
        maximized={true}
      >
        <ContratoServicioForm
          isEdit={true}
          defaultValues={contratoServicioOrigen || {}}
          empresas={empresas}
          tiposDocumento={tiposDocumento}
          clientes={clientes}
          tiposProducto={tiposProducto}
          formasPago={formasPago}
          productos={productos}
          personalOptions={personalOptions}
          estadosDoc={estadosDoc}
          centrosCosto={centrosCosto}
          monedas={monedas}
          unidadesNegocio={unidadesNegocio}
          incoterms={incoterms}
          tiposContenedor={tiposContenedor}
          onSubmit={() => { }}
          onCancel={() => setShowContratoServicioDialog(false)}
          onAprobar={() => { }}
          onAnular={() => { }}
          loading={false}
          readOnly={true}
          toast={toast}
          permisos={{ puedeEditar: false, puedeEliminar: false }}
        />
      </Dialog>

      {/* Diálogo de generación de Kardex */}
      {kardexDocumentoActual && (
        <GenerarKardexDialog
          visible={showKardexDialog}
          onHide={() => {
            setShowKardexDialog(false);
            setKardexDocumentoActual(null);
          }}
          tipoDocumento="preFactura"
          documentoId={kardexDocumentoActual?.id}
          numeroDocumento={kardexDocumentoActual?.numeroDocumento}
          serieDocumento={kardexDocumentoActual?.serieDocumento}
          entidadComercial={kardexDocumentoActual?.cliente?.razonSocial}
          entidadComercialId={kardexDocumentoActual?.clienteId}
          totalItems={kardexDocumentoActual?.detalles?.length || 0}
          empresaId={kardexDocumentoActual?.empresaId}
          empresaEntidadComercialId={kardexDocumentoActual?.empresa?.entidadComercialId}
          fechaDocumento={kardexDocumentoActual?.fechaDocumento}
          detallesDocumento={kardexDocumentoActual?.detalles || []}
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

      <AsignarTipoOperacionSunatDialog
        visible={showAsignarTipoOpDialog}
        onHide={() => setShowAsignarTipoOpDialog(false)}
        selectedIds={selectedRecords.map(r => r.id)}
        onAplicar={handleAsignarTipoOperacion}
        toast={toast}
        entidadNombre="PreFacturas"
      />
      <AsignarUnidadNegocioDialog
        visible={showAsignarUnidadNegocioDialog}
        onHide={() => setShowAsignarUnidadNegocioDialog(false)}
        selectedIds={selectedRecords.map(r => r.id)}
        onAplicar={handleAsignarUnidadNegocio}
        toast={toast}
        entidadNombre="PreFacturas"
      />
      <AsignarTipoAfectacionIGVDialog
        visible={showAsignarTipoAfectacionDialog}
        onHide={() => setShowAsignarTipoAfectacionDialog(false)}
        selectedIds={selectedRecords.map(r => r.id)}
        onAplicar={handleAsignarTipoAfectacion}
        toast={toast}
        entidadNombre="PreFacturas"
      />
      <ConfirmDialog />

      <RegeneracionMasicaVentas
        visible={showRegenerarMasivoDialog}
        onHide={() => setShowRegenerarMasivoDialog(false)}
        registros={preFacturasFiltradas.filter(pf => {
          if (pf.estadoId === 47) return false;
          if (pf.estadoId === 45 && (!pf.detalles || pf.detalles.length === 0)) return false;
          return true;
        })}
        onComplete={handleRegeneracionComplete}
        toast={toast}
        facturarNegra={facturarPreFacturaNegra}
        facturarBlanca={facturarPreFacturaBlanca}
        aprobarPreFactura={aprobarPreFactura}
      />


      {showExcelViewer && (
        <TemporaryExcelViewer
          visible={showExcelViewer}
          onHide={() => setShowExcelViewer(false)}
          data={reportData}
          generateExcel={generarRegistroVentasExcel}
        />
      )}

      {showPDFViewer && (
        <TemporaryPDFViewer
          visible={showPDFViewer}
          onHide={() => setShowPDFViewer(false)}
          data={reportData}
          generatePDF={generarRegistroVentasPDF}
        />
      )}

    </div>
  );
};

export default PreFactura;
