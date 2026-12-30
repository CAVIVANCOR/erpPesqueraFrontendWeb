// src/components/layout/BaseLayout.jsx
import React, { useState, useRef } from "react";
import { useNavigate, Outlet } from "react-router-dom";
import { Toast } from "primereact/toast";
import { useAuthRefresh } from "../../shared/hooks/useAuthRefresh";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import { ModuloContext } from "../../context/ModuloContext";
import AppHeader from "./AppHeader";
import logoCerebro13 from "../../assets/LogoCerebro13.png";
// Importar componentes de módulos
import Producto from "../../pages/Producto";
import Empresas from "../../pages/Empresas";
import KatanaTripulacion from "../../pages/KatanaTripulacion";
import AreasFisicasSede from "../../pages/AreasFisicasSede";
import Usuarios from "../../pages/Usuarios";
import Personal from "../../pages/Personal";
import TipoDocumento from "../../pages/TipoDocumento";
import TipoContrato from "../../pages/TipoContrato";
import CargosPersonal from "../../pages/CargosPersonal";
import ModulosSistema from "../../pages/ModulosSistema";
import SubmodulosSistema from "../../pages/SubmodulosSistema";
import DocumentacionPersonal from "../../pages/DocumentacionPersonal";
import TipoMovEntregaRendir from "../../pages/TipoMovEntregaRendir";
import CategoriaTipoMovEntregaRendir from "../../pages/CategoriaTipoMovEntregaRendir";
import CuentaCorriente from "../../pages/CuentaCorriente";
import Activo from "../../pages/Activo";
import DetallePermisoActivo from "../../pages/DetallePermisoActivo";
import Especie from "../../pages/Especie";
import DetCuotaPesca from "../../pages/DetCuotaPesca";
import EstadoMultiFuncion from "../../pages/EstadoMultiFuncion";
import PermisoAutorizacion from "../../pages/PermisoAutorizacion";
import TipoActivo from "../../pages/TipoActivo";
import TipoProvieneDe from "../../pages/TipoProvieneDe";
import Moneda from "../../pages/Moneda";
import ParametroAprobador from "../../pages/ParametroAprobador";
import PuertoPesca from "../../pages/PuertoPesca";
import TipoMantenimiento from "../../pages/TipoMantenimiento";
import MotivoOriginoOT from "../../pages/MotivoOriginoOT";
import Banco from "../../pages/Banco";
import Incoterm from "../../pages/Incoterm";
import MovimientoCaja from "../../pages/MovimientoCaja";
import TesoreriaPendientes from "../../pages/TesoreriaPendientes";
import TipoCuentaCorriente from "../../pages/TipoCuentaCorriente";
import CentroCosto from "../../pages/CentroCosto";
import CategoriaCCosto from "../../pages/CategoriaCCosto";
import EmpresaCentroCosto from "../../pages/EmpresaCentroCosto";
import AsientoContableInterfaz from "../../pages/AsientoContableInterfaz";
import SaldoCuentaCorriente from "../../pages/SaldoCuentaCorriente";
import ConfiguracionCuentaContable from "../../pages/ConfiguracionCuentaContable";
import AccesosUsuario from "../../pages/AccesosUsuario";
import TiposDocIdentidad from "../../pages/TiposDocIdentidad";
import EntidadComercial from "../../pages/EntidadComercial";
import TipoEntidad from "../../pages/TipoEntidad";
import AgrupacionEntidad from "../../pages/AgrupacionEntidad";
import FamiliaProducto from "../../pages/FamiliaProducto";
import SubfamiliaProducto from "../../pages/SubfamiliaProducto";
import TipoAlmacenamiento from "../../pages/TipoAlmacenamiento";
import Marca from "../../pages/Marca";
import UnidadMedida from "../../pages/UnidadMedida";
import TipoMaterial from "../../pages/TipoMaterial";
import Color from "../../pages/Color";
import TipoVehiculo from "../../pages/TipoVehiculo";
import Pais from "../../pages/Pais";
import Departamento from "../../pages/Departamento";
import Provincia from "../../pages/Provincia";
import Ubigeo from "../../pages/Ubigeo";
import SedesEmpresa from "../../pages/SedesEmpresa";
import AccesoInstalacion from "../../pages/AccesoInstalacion";
import TipoMovimientoAcceso from "../../pages/TipoMovimientoAcceso";
import TipoEquipo from "../../pages/TipoEquipo";
import TipoPersona from "../../pages/TipoPersona";
import MotivoAcceso from "../../pages/MotivoAcceso";
import TipoAccesoInstalacion from "../../pages/TipoAccesoInstalacion";
import TemporadaPesca from "../../pages/TemporadaPesca";
import NovedadPescaConsumo from "../../pages/NovedadPescaConsumo";
import AccionesPreviasFaena from "../../pages/AccionesPreviasFaena";
import Embarcacion from "../../pages/Embarcacion";
import TipoEmbarcacion from "../../pages/TipoEmbarcacion";
import BolicheRed from "../../pages/BolicheRed";
import DocumentoPesca from "../../pages/DocumentoPesca";
import DocumentacionEmbarcacion from "../../pages/DocumentacionEmbarcacion";
import RequerimientoCompra from "../../pages/RequerimientoCompra";
import OrdenCompra from "../../pages/OrdenCompra";
import CuentaPorPagar from "../../pages/CuentaPorPagar";
import CuentaPorCobrar from "../../pages/CuentaPorCobrar";
import PagoCuentaPorCobrar from "../../pages/PagoCuentaPorCobrar";
import PagoCuentaPorPagar from "../../pages/PagoCuentaPorPagar";
import TipoProducto from "../../pages/TipoProducto";
import TipoDeudaPersonal from "../../pages/TipoDeudaPersonal";
import TipoAfectacionIGVList from "../../pages/TipoAfectacionIGVList";
import TipoOperacionSunatList from "../../pages/TipoOperacionSunatList";
import TipoDetraccion from "../../pages/TipoDetraccion";
import TipoRetencionPercepcion from "../../pages/TipoRetencionPercepcion";
import DeudaConPersonal from "../../pages/DeudaConPersonal";
import PagoDeudaPersonal from "../../pages/PagoDeudaPersonal";
import PagoCuotaPrestamo from "../../pages/PagoCuotaPrestamo";
import TipoDeudaTributaria from "../../pages/TipoDeudaTributaria";
import DeudaTributaria from "../../pages/DeudaTributaria";
import PagoDeudaTributaria from "../../pages/PagoDeudaTributaria";
import CategoriaTipoDeudaPersonal from "../../pages/CategoriaTipoDeudaPersonal";
import RegimenLaboral from "../../pages/RegimenLaboral";
import EntidadPension from "../../pages/EntidadPension";
import ParametroLegal from "../../pages/ParametroLegal";
import ContratoPersonal from "../../pages/ContratoPersonal";
import Vacaciones from "../../pages/Vacaciones";
import ConceptoPlanilla from "../../pages/ConceptoPlanilla";
import Planilla from "../../pages/Planilla";
import PrestamoPersonal from "../../pages/PrestamoPersonal";
import CategoriaTipoDeudaTributaria from "../../pages/CategoriaTipoDeudaTributaria";
import TipoEstadoProducto from "../../pages/TipoEstadoProducto";
import DestinoProducto from "../../pages/DestinoProducto";
import FormaPago from "../../pages/FormaPago";
import MedioPago from "../../pages/MedioPago";
import ModoDespachoRecepcion from "../../pages/ModoDespachoRecepcion";
import CotizacionVentas from "../../pages/CotizacionVentas";
import PreFactura from "../../pages/PreFactura";
import MotivoNotaCreditoDebito from "../../pages/ventas/MotivoNotaCreditoDebito";
import ContratoServicio from "../../pages/ContratoServicio";
import DocRequeridaVentas from "../../pages/DocRequeridaVentas";
import RequisitoDocPorPais from "../../pages/RequisitoDocPorPais";
import TipoContenedor from "../../pages/TipoContenedor";
import FormaTransaccion from "../../pages/FormaTransaccion";
import MovimientoAlmacen from "../../pages/MovimientoAlmacen";
import KardexAlmacen from "../../pages/KardexAlmacen";
import SaldosProductoCliente from "../../pages/SaldosProductoCliente";
import SaldosDetProductoCliente from "../../pages/SaldosDetProductoCliente";
import ConceptoMovAlmacen from "../../pages/ConceptoMovAlmacen";
import TipoConcepto from "../../pages/TipoConcepto";
import TipoMovimientoAlmacen from "../../pages/TipoMovimientoAlmacen";
import TipoAlmacen from "../../pages/TipoAlmacen";
import CentrosAlmacen from "../../pages/CentrosAlmacen";
import Almacen from "../../pages/Almacen";
import UbicacionFisica from "../../pages/UbicacionFisica";
import SerieDoc from "../../pages/SerieDoc";
import OTMantenimiento from "../../pages/OTMantenimiento";
import Videoconferencia from "../../pages/Videoconferencia";
import PlanCuentasContable from "../../pages/contabilidad/PlanCuentasContable";
import PeriodoContable from "../../pages/contabilidad/PeriodoContable";
import AsientoContable from "../../pages/contabilidad/AsientoContable";
import ConciliacionRelacionadas from "../../pages/contabilidad/ConciliacionRelacionadas";
import LiquidacionImpuestos from "../../pages/contabilidad/LiquidacionImpuestos";
import ParteProduccion from "../../pages/ParteProduccion";
import DiarioContable from "../../pages/contabilidad/DiarioContable";
import MayorContable from "../../pages/contabilidad/MayorContable";
import BalanceComprobacion from "../../pages/contabilidad/BalanceComprobacion";
import BalanceGeneral from "../../pages/contabilidad/BalanceGeneral";
import EstadoGananciasYPerdidas from "../../pages/contabilidad/EstadoGananciasYPerdidas";
import PrestamoBancario from "../../pages/tesoreria/PrestamoBancario";
import TipoPrestamo from "../../pages/tesoreria/TipoPrestamo";
import PrestamoRelacionado from "../../pages/tesoreria/PrestamoRelacionado";
import PrestamoEntidad from "../../pages/tesoreria/PrestamoEntidad";
import LineaCredito from "../../pages/tesoreria/LineaCredito";
import InversionFinanciera from "../../pages/tesoreria/InversionFinanciera";
import ReporteLineasDisponibles from "../../pages/tesoreria/ReporteLineasDisponibles";
import ComprobanteElectronico from "../../pages/ComprobanteElectronico";
import ResumenSunat from "../../pages/ResumenSunat";
import UnidadesNegocio from "../../pages/UnidadesNegocio";
import LetraCambioOperaciones from "../../pages/tesoreria/LetraCambioOperaciones";
import UbicacionLetra from "../../pages/UbicacionLetra";
import FlujoCajaProyectado from "../../pages/FlujoCajaProyectado";
import PresupuestoAnual from "../../pages/PresupuestoAnual";
import EjecucionPresupuestal from "../../pages/EjecucionPresupuestal";
import MotivoSinFaena from "../../pages/MotivoSinFaena";
import TipoMovimientoActivoFijo from "../../pages/TipoMovimientoActivoFijo";
import MovimientoActivoFijo from "../../pages/MovimientoActivoFijo";
import RendicionGastos from "../../pages/RendicionGastos/RendicionGastosList";
import TipoLibroContableSunatList from "../../pages/TipoLibroContableSunatList";
import Detraccion from "../../pages/Detraccion";
import Retencion from "../../pages/Retencion";
import Percepcion from "../../pages/Percepcion";
/**
 * BaseLayout - Layout principal con gestión de módulos
 *
 * Responsabilidades:
 * - Proveer el contexto de módulos a toda la aplicación
 * - Gestionar el estado de pestañas abiertas
 * - Renderizar el header y el contenido principal
 */
export default function BaseLayout({ children, onLogout }) {
  const toast = useRef(null);
  const navigate = useNavigate();
  const isAuth = useAuthStore((state) => state.isAuth);

  // Estado de pestañas (gestionado aquí para compartir entre AppHeader y MultiCrud)
  const [tabs, setTabs] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1); // -1 significa Dashboard activo

  // Catálogo de módulos disponibles
  const modulos = {
    accesoInstalacion: {
      label: "Movimientos Acceso Instalaciones",
      componente: <AccesoInstalacion ruta="accesoInstalacion" />,
    },
    tipoMovimientoAcceso: {
      label: "Tipos de Movimiento de Acceso",
      componente: <TipoMovimientoAcceso ruta="tipoMovimientoAcceso" />,
    },
    tipoEquipo: {
      label: "Tipo Equipos",
      componente: <TipoEquipo ruta="tipoEquipo" />,
    },
    tipoPersona: {
      label: "Tipos de Persona",
      componente: <TipoPersona ruta="tipoPersona" />,
    },
    motivoAcceso: {
      label: "Motivos de Acceso",
      componente: <MotivoAcceso ruta="motivoAcceso" />,
    },
    tipoAccesoInstalacion: {
      label: "Tipos de Acceso a Instalaciones",
      componente: <TipoAccesoInstalacion ruta="tipoAccesoInstalacion" />,
    },
    temporadaPesca: {
      label: "Pesca Industrial",
      componente: <TemporadaPesca ruta="temporadaPesca" />,
    },
    novedadPescaConsumo: {
      label: "Pesca de Consumo",
      componente: <NovedadPescaConsumo ruta="novedadPescaConsumo" />,
    },
    especie: { label: "Especies", componente: <Especie ruta="especie" /> },
    detCuotaPesca: {
      label: "Detalle Cuotas Pesca",
      componente: <DetCuotaPesca ruta="detCuotaPesca" />,
    },
    accionesPreviasFaena: {
      label: "Acciones previas Faena",
      componente: <AccionesPreviasFaena ruta="accionesPreviasFaena" />,
    },
    embarcacion: {
      label: "Embarcaciones",
      componente: <Embarcacion ruta="embarcacion" />,
    },
    tipoEmbarcacion: {
      label: "Tipo Embarcación",
      componente: <TipoEmbarcacion ruta="tipoEmbarcacion" />,
    },
    bolicheRed: {
      label: "Boliche de Red",
      componente: <BolicheRed ruta="bolicheRed" />,
    },
    documentoPesca: {
      label: "Documentación Pesca",
      componente: <DocumentoPesca ruta="documentoPesca" />,
    },
    documentacionEmbarcacion: {
      label: "Detalle Documentación Embarcación",
      componente: <DocumentacionEmbarcacion ruta="documentacionEmbarcacion" />,
    },
    documentacionPersonal: {
      label: "Documentación Personal",
      componente: <DocumentacionPersonal ruta="documentacionPersonal" />,
    },
    puertoPesca: {
      label: "Puerto de Pesca",
      componente: <PuertoPesca ruta="puertoPesca" />,
    },
    requerimientoCompra: {
      label: "Requerimiento Compra",
      componente: <RequerimientoCompra ruta="requerimientoCompra" />,
    },
    ordenCompra: {
      label: "Orden de Compra",
      componente: <OrdenCompra ruta="ordenCompra" />,
    },
    rendicionGastos: {
      label: "Rendición de Gastos",
      componente: <RendicionGastos ruta="rendicionGastos" />,
    },
    cuentaPorPagar: {
      label: "Cuenta Por Pagar",
      componente: <CuentaPorPagar ruta="cuentaPorPagar" />,
    },
    cuentaPorCobrar: {
      label: "Cuenta Por Cobrar",
      componente: <CuentaPorCobrar ruta="cuentaPorCobrar" />,
    },
    pagoCuentaPorCobrar: {
      label: "Conbranzas Realizadas",
      componente: <PagoCuentaPorCobrar ruta="pagoCuentaPorCobrar" />,
    },
    pagoCuentaPorPagar: {
      label: "Pagos Realizados",
      componente: <PagoCuentaPorPagar ruta="pagoCuentaPorPagar" />,
    },
    pagoCuotaPrestamo: {
      label: "Pagos Cuotas Prestamos",
      componente: <PagoCuotaPrestamo ruta="pagoCuotaPrestamo" />,
    },
    tipoDeudaPersonal: {
      label: "Tipos Deuda de Personal",
      componente: <TipoDeudaPersonal ruta="tipoDeudaPersonal" />,
    },
    tipoAfectacionIGV: {
      label: "Tipos Afectación IGV",
      componente: <TipoAfectacionIGVList ruta="tipoAfectacionIGV" />,
    },
    tipoOperacionSunat: {
      label: "Tipos Operación SUNAT",
      componente: <TipoOperacionSunatList ruta="tipoOperacionSunat" />,
    },
    tipoLibroContableSunat: {
      label: "Tipos Libro Contable SUNAT",
      componente: <TipoLibroContableSunatList ruta="tipoLibroContableSunat" />,
    },
    tipoDetraccion: {
      label: "Tipos de Detracción",
      componente: <TipoDetraccion ruta="tipoDetraccion" />,
    },
    "tipo-retencion-percepcion": {
      label: "Tipo Retención/Percepción",
      componente: <TipoRetencionPercepcion ruta="tipo-retencion-percepcion" />,
    },
    deudaConPersonal: {
      label: "Deudas con el Personal",
      componente: <DeudaConPersonal ruta="deudaConPersonal" />,
    },
    pagoDeudaPersonal: {
      label: "Pagos Deuda al Personal",
      componente: <PagoDeudaPersonal ruta="pagoDeudaPersonal" />,
    },
    tipoDeudaTributaria: {
      label: "Tipos de Deuda Tributaria",
      componente: <TipoDeudaTributaria ruta="tipoDeudaTributaria" />,
    },
    deudaTributaria: {
      label: "Deudas Tributarias",
      componente: <DeudaTributaria ruta="deudaTributaria" />,
    },
    pagoDeudaTributaria: {
      label: "Pagos Deuda Tributaria",
      componente: <PagoDeudaTributaria ruta="pagoDeudaTributaria" />,
    },
    categoriaTipoDeudaPersonal: {
      label: "Categorias Tipos Deuda con el Personal",
      componente: <CategoriaTipoDeudaPersonal ruta="categoriaTipoDeudaPersonal" />,
    },
    regimenLaboral: {
      label: "Regímenes Laborales",
      componente: <RegimenLaboral ruta="regimenLaboral" />,
    },
    entidadPension: {
      label: "Entidades de Pensión (AFP/ONP)",
      componente: <EntidadPension ruta="entidadPension" />,
    },
    parametroLegal: {
      label: "Parámetros Legales de Planilla",
      componente: <ParametroLegal ruta="parametroLegal" />,
    },
    contratoPersonal: {
      label: "Contratos de Personal",
      componente: <ContratoPersonal ruta="contratoPersonal" />,
    },
    vacaciones: {
      label: "Vacaciones y Suspensiones",
      componente: <Vacaciones ruta="vacaciones" />,
    },
    conceptoPlanilla: {
      label: "Conceptos de Planilla",
      componente: <ConceptoPlanilla ruta="conceptoPlanilla" />,
    },
    planilla: {
      label: "Planillas",
      componente: <Planilla ruta="planilla" />,
    },
    prestamoPersonal: {
      label: "Préstamos al Personal",
      componente: <PrestamoPersonal ruta="prestamoPersonal" />,
    },
    categoriaTipoDeudaTributaria: {
      label: "Categorias Tipos Deudas Tributarias",
      componente: <CategoriaTipoDeudaTributaria ruta="categoriaTipoDeudaTributaria" />,
    },
    detraccion: {
      label: "Detracciones",
      componente: <Detraccion ruta="detraccion" />,
    },
    retencion: {
      label: "Retenciones",
      componente: <Retencion ruta="retencion" />,
    },
    percepcion: {
      label: "Percepciones",
      componente: <Percepcion ruta="percepcion" />,
    },
    tipoProducto: {
      label: "Tipo Producto",
      componente: <TipoProducto ruta="tipoProducto" />,
    },
    tipoEstadoProducto: {
      label: "Tipo Estado Producto",
      componente: <TipoEstadoProducto ruta="tipoEstadoProducto" />,
    },
    destinoProducto: {
      label: "Destino Producto",
      componente: <DestinoProducto ruta="destinoProducto" />,
    },
    formaPago: {
      label: "Forma de Pago",
      componente: <FormaPago ruta="formaPago" />,
    },
    medioPago: {
      label: "Medios de Pago",
      componente: <MedioPago ruta="medioPago" />,
    },
    modoDespachoRecepcion: {
      label: "Modo Despacho/Recepción",
      componente: <ModoDespachoRecepcion ruta="modoDespachoRecepcion" />,
    },
    cotizacionVentas: {
      label: "Cotización Ventas",
      componente: <CotizacionVentas ruta="cotizacionVentas" />,
    },
    preFactura: {
      label: "Pre-Factura",
      componente: <PreFactura ruta="preFactura" />,
    },
    motivoNotaCreditoDebito: {
      label: "Motivos para NC y ND",
      componente: <MotivoNotaCreditoDebito ruta="motivoNotaCreditoDebito" />,
    },
    comprobanteElectronico: {
      label: "Comprobante Electronico SUNAT",
      componente: <ComprobanteElectronico ruta="comprobanteElectronico" />,
    },
    resumenSunat: {
      label: "Resúmenes y Bajas SUNAT",
      componente: <ResumenSunat ruta="resumenSunat" />,
    },
    contratoServicio: {
      label: "Contratos de Servicios",
      componente: <ContratoServicio ruta="ContratoServicio" />,
    },
    incoterm: { label: "Incoterms", componente: <Incoterm ruta="incoterm" /> },
    docRequeridaVentas: {
      label: "Documentos Requeridos Ventas",
      componente: <DocRequeridaVentas ruta="docRequeridaVentas" />,
    },
    requisitoDocPorPais: {
      label: "Requisitos Documentales por País",
      componente: <RequisitoDocPorPais ruta="requisitoDocPorPais" />,
    },
    categoriaTipoMovimientoCaja: {
      label: "Categoría Tipo Movimiento Caja",
      componente: (
        <CategoriaTipoMovEntregaRendir ruta="categoriaTipoMovimientoCaja" />
      ),
    },
    tipoContenedor: {
      label: "Tipo Contenedor",
      componente: <TipoContenedor ruta="tipoContenedor" />,
    },
    formaTransaccion: {
      label: "Formas Transacción",
      componente: <FormaTransaccion ruta="formaTransaccion" />,
    },
    movimientoAlmacen: {
      label: "Movimientos Almacén",
      componente: <MovimientoAlmacen ruta="movimientoAlmacen" />,
    },
    "parte-produccion": {
      label: "Parte de Producción",
      componente: <ParteProduccion ruta="parte-produccion" />,
    },
    kardexAlmacen: {
      label: "Kardex Almacén",
      componente: <KardexAlmacen ruta="kardexAlmacen" />,
    },
    saldosProductoCliente: {
      label: "Saldos Productos-Cliente",
      componente: <SaldosProductoCliente ruta="saldosProductoCliente" />,
    },
    saldosDetProductoCliente: {
      label: "Saldos Productos-Cliente Variables Control Stock",
      componente: <SaldosDetProductoCliente ruta="saldosDetProductoCliente" />,
    },
    conceptoMovAlmacen: {
      label: "Conceptos Movimientos Almacén",
      componente: <ConceptoMovAlmacen ruta="conceptoMovAlmacen" />,
    },
    tipoDocumento: {
      label: "Tipos de Documento",
      componente: <TipoDocumento ruta="tipoDocumento" />,
    },
    tipoConcepto: {
      label: "Tipos de Concepto Movimientos Almacén",
      componente: <TipoConcepto ruta="tipoConcepto" />,
    },
    tipoMovimientoAlmacen: {
      label: "Tipos de Movimiento Almacén",
      componente: <TipoMovimientoAlmacen ruta="tipoMovimientoAlmacen" />,
    },
    tipoAlmacen: {
      label: "Tipos de Almacén",
      componente: <TipoAlmacen ruta="tipoAlmacen" />,
    },
    centrosAlmacen: {
      label: "Centros de Almacén",
      componente: <CentrosAlmacen ruta="centrosAlmacen" />,
    },
    almacen: { label: "Almacenes", componente: <Almacen ruta="almacen" /> },
    ubicacionFisica: {
      label: "Ubicaciones Físicas",
      componente: <UbicacionFisica ruta="ubicacionFisica" />,
    },
    serieDoc: {
      label: "Series de Documento",
      componente: <SerieDoc ruta="serieDoc" />,
    },
    oTMantenimiento: {
      label: "Órdenes de Trabajo",
      componente: <OTMantenimiento ruta="oTMantenimiento" />,
    },
    tipoMantenimiento: {
      label: "Tipo de Mantenimiento",
      componente: <TipoMantenimiento ruta="tipoMantenimiento" />,
    },
    motivoOriginoOT: {
      label: "Motivo Origino OT",
      componente: <MotivoOriginoOT ruta="motivoOriginoOT" />,
    },
    movimientoCaja: {
      label: "Movimientos de Caja",
      componente: <MovimientoCaja ruta="movimientoCaja" />,
    },
    tesoreriaPendientes: {
      label: "Tesorería Pendientes",
      componente: <TesoreriaPendientes ruta="tesoreriaPendientes" />,
    },
    cuentaCorriente: {
      label: "Cuenta Corriente",
      componente: <CuentaCorriente ruta="cuentaCorriente" />,
    },
    saldoCuentaCorriente: {
      label: "Saldos Cuenta Corriente",
      componente: <SaldoCuentaCorriente ruta="saldoCuentaCorriente" />,
    },
    configuracionCuentaContable: {
      label: "Configuración Cuenta Contable",
      componente: (
        <ConfiguracionCuentaContable ruta="configuracionCuentaContable" />
      ),
    },
    tipoMovEntregaRendir: {
      label: "Tipos Movimiento Entrega a Rendir",
      componente: <TipoMovEntregaRendir ruta="tipoMovEntregaRendir" />,
    },
    asientoContableInterfaz: {
      label: "Asientos Contables Generados",
      componente: <AsientoContableInterfaz ruta="asientoContableInterfaz" />,
    },
    centroCosto: {
      label: "Centros de Costo",
      componente: <CentroCosto ruta="centroCosto" />,
    },
    categoriaCCosto: {
      label: "Categorías de Centros de Costo",
      componente: <CategoriaCCosto ruta="categoriaCCosto" />,
    },
    empresaCentroCosto: {
      label: "Empresa por Centro Costo",
      componente: <EmpresaCentroCosto ruta="empresaCentroCosto" />,
    },
    tipoCuentaCorriente: {
      label: "Tipo Cuenta Corriente",
      componente: <TipoCuentaCorriente ruta="tipoCuentaCorriente" />,
    },
    banco: { label: "Bancos", componente: <Banco ruta="banco" /> },
    usuarios: {
      label: "Usuarios del Sistema",
      componente: <Usuarios ruta="usuarios" />,
    },
    "letra-cambio": {
      label: "Letras de Cambio",
      componente: <LetraCambioOperaciones ruta="letra-cambio" />,
    },
    "ubicacion-letra": {
      label: "Ubicación de Letra",
      componente: <UbicacionLetra ruta="ubicacion-letra" />,
    },

    "flujo-caja-proyectado": {
      label: "Flujo de Caja Proyectado",
      componente: <FlujoCajaProyectado ruta="flujo-caja-proyectado" />,
    },
    "presupuesto-anual": {
      label: "Presupuesto Anual",
      componente: <PresupuestoAnual ruta="presupuesto-anual" />,
    },
    "ejecucion-presupuestal": {
      label: "Ejecución Presupuestal",
      componente: <EjecucionPresupuestal ruta="ejecucion-presupuestal" />,
    },
    accesosUsuario: {
      label: "Accesos Usuario",
      componente: <AccesosUsuario ruta="accesosUsuario" />,
    },
    modulosSistema: {
      label: "Módulos Sistema",
      componente: <ModulosSistema ruta="modulosSistema" />,
    },
    SubmodulosSistema: {
      label: "Submódulos Sistema",
      componente: <SubmodulosSistema ruta="SubmodulosSistema" />,
    },
    empresas: { label: "Empresas", componente: <Empresas ruta="empresas" /> },
    katanaTripulacion: {
      label: "Katana Tripulación",
      componente: <KatanaTripulacion ruta="katanaTripulacion" />,
    },
    sedesEmpresa: {
      label: "Sedes Empresa",
      componente: <SedesEmpresa ruta="sedesEmpresa" />,
    },
    areasFisicasSede: {
      label: "Áreas Físicas Sede",
      componente: <AreasFisicasSede ruta="areasFisicasSede" />,
    },
    estadoMultiFuncion: {
      label: "Estado Multi Función",
      componente: <EstadoMultiFuncion ruta="estadoMultiFuncion" />,
    },
    motivoSinFaena: {
      label: "Motivos sin Faena",
      componente: <MotivoSinFaena ruta="MotivoSinFaena" />,
    },
    tipoProvieneDe: {
      label: "Tipo Proviene De",
      componente: <TipoProvieneDe ruta="tipoProvieneDe" />,
    },
    monedas: { label: "Monedas", componente: <Moneda ruta="monedas" /> },
    personal: { label: "Personal", componente: <Personal ruta="personal" /> },
    cargosPersonal: {
      label: "Cargos del Personal",
      componente: <CargosPersonal ruta="cargosPersonal" />,
    },
    unidadesNegocio: {
      label: "Unidades de Negocio",
      componente: <UnidadesNegocio ruta="unidadesNegocio" />,
    },
    tipoContrato: {
      label: "Tipo Contrato",
      componente: <TipoContrato ruta="tipoContrato" />,
    },
    parametroAprobador: {
      label: "Aprobadores",
      componente: <ParametroAprobador ruta="parametroAprobador" />,
    },
    tiposDocIdentidad: {
      label: "Tipos Documento Identidad",
      componente: <TiposDocIdentidad ruta="tiposDocIdentidad" />,
    },
    entidadComercial: {
      label: "Entidad Comercial",
      componente: <EntidadComercial ruta="entidadComercial" />,
    },
    tipoEntidad: {
      label: "Tipo Entidad",
      componente: <TipoEntidad ruta="tipoEntidad" />,
    },
    agrupacionEntidad: {
      label: "Agrupaciones Entidad",
      componente: <AgrupacionEntidad ruta="agrupacionEntidad" />,
    },
    producto: {
      label: "Productos y Servicios",
      componente: <Producto ruta="producto" />,
    },
    familiaProducto: {
      label: "Familia Producto",
      componente: <FamiliaProducto ruta="familiaProducto" />,
    },
    subfamiliaProducto: {
      label: "Subfamilia Producto",
      componente: <SubfamiliaProducto ruta="subfamiliaProducto" />,
    },
    tipoAlmacenamiento: {
      label: "Tipo Almacenamiento",
      componente: <TipoAlmacenamiento ruta="tipoAlmacenamiento" />,
    },
    marca: { label: "Marca", componente: <Marca ruta="marca" /> },
    unidadMedida: {
      label: "Unidad Medida",
      componente: <UnidadMedida ruta="unidadMedida" />,
    },
    tipoMaterial: {
      label: "Tipo Material",
      componente: <TipoMaterial ruta="tipoMaterial" />,
    },
    color: { label: "Color", componente: <Color ruta="color" /> },
    tipoVehiculo: {
      label: "Tipo Vehículos",
      componente: <TipoVehiculo ruta="tipoVehiculo" />,
    },
    pais: { label: "País", componente: <Pais ruta="pais" /> },
    departamento: {
      label: "Departamento",
      componente: <Departamento ruta="departamento" />,
    },
    provincia: {
      label: "Provincia",
      componente: <Provincia ruta="provincia" />,
    },
    ubigeo: { label: "Ubigeo", componente: <Ubigeo ruta="ubigeo" /> },
    activo: { label: "Activos", componente: <Activo ruta="activo" /> },
    tipoActivo: {
      label: "Tipo Activo",
      componente: <TipoActivo ruta="tipoActivo" />,
    },
    tipoMovActivo: {
      label: "Tipos de Movimiento Activo Fijo",
      componente: <TipoMovimientoActivoFijo ruta="tipoMovActivo" />,
    },
    movActivoFijo: {
      label: "Movimientos Activo Fijo",
      componente: <MovimientoActivoFijo ruta="movActivoFijo" />,
    },
    detallePermisoActivo: {
      label: "Detalle Permiso Activo",
      componente: <DetallePermisoActivo ruta="detallePermisoActivo" />,
    },
    permisoAutorizacion: {
      label: "Permiso Autorización",
      componente: <PermisoAutorizacion ruta="permisoAutorizacion" />,
    },
    videoconferencia: {
      label: "Videoconferencias",
      componente: <Videoconferencia ruta="videoconferencia" />,
    },
    planCuentasContable: {
      label: "Plan de Cuentas Contable",
      componente: <PlanCuentasContable ruta="planCuentasContable" />,
    },
    periodoContable: {
      label: "Períodos Contables",
      componente: <PeriodoContable ruta="periodoContable" />,
    },
    asientoContable: {
      label: "Asientos Contables",
      componente: <AsientoContable ruta="asientoContable" />,
    },
    "liquidacion-impuestos": {
      label: "Liquidación de Impuestos",
      componente: <LiquidacionImpuestos ruta="liquidacion-impuestos" />,
    },
    "conciliacion-relacionadas": {
      label: "Conciliación entre Relacionadas",
      componente: <ConciliacionRelacionadas ruta="conciliacion-relacionadas" />,
    },
    detalleAsientoContable: {
      label: "Libro Diario",
      componente: <DiarioContable ruta="detalleAsientoContable" />,
    },
    detalleAsientoContableMayor: {
      label: "Libro Mayor",
      componente: <MayorContable ruta="detalleAsientoContableMayor" />,
    },
    detalleAsientoContableBalanceComprobacion: {
      label: "Balance de Comprobación",
      componente: <BalanceComprobacion ruta="detalleAsientoContableBalanceComprobacion" />,
    },
    detalleAsientoContableBalanceGeneral: {
      label: "Balance General",
      componente: <BalanceGeneral ruta="detalleAsientoContableBalanceGeneral" />,
    },
    detalleAsientoContableEstadoGyP: {
      label: "Estado de Ganancias y Pérdidas",
      componente: <EstadoGananciasYPerdidas ruta="detalleAsientoContableEstadoGyP" />,
    },
    tipoPrestamo: {
      label: "Tipos de Préstamo",
      componente: <TipoPrestamo ruta="tipoPrestamo" />,
    },
    prestamoBancario: {
      label: "Préstamo Bancario",
      componente: <PrestamoBancario ruta="prestamoBancario" />,
    },
    prestamoRelacionado: {
      label: "Préstamos entre Relacionadas",
      componente: <PrestamoRelacionado ruta="prestamoRelacionado" />,
    },
    "prestamoEntidad": {
      label: "Préstamos Accionistas / Terceros",
      componente: <PrestamoEntidad ruta="prestamoEntidad" />,
    },
    lineaCredito: {
      label: "Línea de Crédito",
      componente: <LineaCredito ruta="lineaCredito" />,
    },
    inversionFinanciera: {
      label: "Inversión Financiera",
      componente: <InversionFinanciera ruta="inversionFinanciera" />,
    },
    reporteLineasDisponibles: {
      label: "Reporte Líneas Disponibles",
      componente: <ReporteLineasDisponibles ruta="reporteLineasDisponibles" />,
    },
  };

  /**
   * Función para abrir un módulo en una nueva pestaña
   * @param {string} key - Identificador único del módulo
   * @param {string} label - Etiqueta visible de la pestaña (opcional)
   */
  const abrirModulo = (key, label) => {
    // Verificar si el módulo ya está abierto
    const existe = tabs.findIndex((t) => t.key === key);

    if (existe !== -1) {
      // Si ya existe, solo activar esa pestaña
      setActiveIndex(existe);
    } else {
      // Buscar el módulo en el catálogo
      const moduloConfig = modulos[key];

      if (moduloConfig) {
        // Si existe en el catálogo, agregar nueva pestaña
        const nuevaTab = {
          key,
          label: moduloConfig.label || label,
          content: moduloConfig.componente,
        };

        const nuevasTabs = [...tabs, nuevaTab];

        setTabs(nuevasTabs);

        const nuevoIndice = tabs.length;

        setActiveIndex(nuevoIndice);
      } else {
        // Si no existe, mostrar mensaje "Próximamente"
        setTabs([
          ...tabs,
          {
            key,
            label: label || key,
            content: (
              <div style={{ padding: 32, textAlign: "center", color: "#888" }}>
                <i
                  className="pi pi-cog"
                  style={{ fontSize: 36, marginBottom: 12 }}
                />
                <h3>Módulo próximamente</h3>
                <p>Este módulo estará disponible en una próxima versión.</p>
              </div>
            ),
          },
        ]);
        setActiveIndex(tabs.length);
      }
    }
  };

  /**
   * Función para cerrar una pestaña
   * @param {number} index - Índice de la pestaña a cerrar
   */
  const cerrarTab = (index) => {
    const nuevaTabs = tabs.filter((_, i) => i !== index);
    setTabs(nuevaTabs);

    // Ajustar el índice activo
    if (activeIndex === index) {
      // Si cerramos la pestaña activa, ir al Dashboard
      setActiveIndex(-1);
    } else if (activeIndex > index) {
      // Si cerramos una pestaña antes de la activa, ajustar el índice
      setActiveIndex(activeIndex - 1);
    }
  };

  /**
   * Función para volver al dashboard SIN cerrar las pestañas
   */
  const volverAlDashboard = () => {
    setActiveIndex(-1); // -1 significa Dashboard activo
  };

  /**
   * Callback de expiración de sesión
   */
  const onSessionExpire = (motivo) => {
    const detail =
      motivo === "inactividad"
        ? "Tu sesión ha expirado por inactividad prolongada. Ingresa nuevamente para continuar."
        : "Por seguridad, tu sesión ha expirado. Por favor, inicia sesión nuevamente.";

    toast.current?.show({
      severity: "warn",
      summary: "Sesión expirada",
      detail,
      life: 9000,
      closable: true,
      icon: "pi pi-exclamation-triangle",
    });

    setTimeout(() => {
      navigate("/login?expired=1", { replace: true });
    }, 2000);
  };

  // Hook para refrescar el token automáticamente
  useAuthRefresh({ onSessionExpire });

  /**
   * Maneja el cierre de sesión
   */
  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      navigate("/login", { replace: true });
    }
  };

  // Valor del contexto que se compartirá
  const moduloContextValue = {
    tabs,
    activeIndex,
    setActiveIndex,
    abrirModulo,
    cerrarTab,
    volverAlDashboard,
  };

  return (
    <ModuloContext.Provider value={moduloContextValue}>
      <div className="layout-wrapper">
        {/* Toast global */}
        <Toast ref={toast} position="top-right" />

        {/* Header con menú */}
        <AppHeader onLogout={handleLogout} />

        {/* Contenido principal */}
        <main className="layout-main">
          <Outlet />
          {children}
        </main>
      </div>
    </ModuloContext.Provider>
  );
}
