// src/components/ordenCompra/OrdenCompraForm.jsx
import React, { useState, useEffect, useRef } from "react";
import { TabView, TabPanel } from "primereact/tabview";
import { Button } from "primereact/button";
import { confirmDialog } from "primereact/confirmdialog";
import { mensajeDeError } from "../../utils/mensajeError";
import DatosGeneralesTab from "./DatosGeneralesTab";
import DatosAdicionalesTab from "./DatosAdicionalesTab";
import VerImpresionOrdenCompraPDF from "./VerImpresionOrdenCompraPDF";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import { consultarTipoCambioSunat } from "../../api/consultaExterna";
import { obtenerDireccionesPorEntidad } from "../../api/direccionEntidad";
import { obtenerContactosPorEntidad } from "../../api/contactoEntidad";
import { getRecepcionesOrdenCompra } from "../../api/ordenCompra";
import { SERIES_DOCUMENTO, getDescripcionSerie } from "../../utils/utils";
import { getSeriesDoc } from "../../api/preFactura";
import AsientoContableManager from "../common/AsientoContableManager";
import { SUBMODULO_ORIGEN } from "../../utils/submodulos.constants";
import { getEstadosMultiFuncionPorTipoProviene } from "../../api/estadoMultiFuncion";
import { getMediosPago } from "../../api/medioPago";
import { getAllCuentaCorriente } from "../../api/cuentaCorriente";
import PdfComprobanteProveedorCard from "./PdfComprobanteProveedorCard";
import { useForm } from "react-hook-form";
import { getOrdenCompraPorId } from "../../api/ordenCompra";
import { getTiposAfectacionIGVActivos } from "../../api/facturacionElectronica/tipoAfectacionIGV"; // AGREGADO
import BotonDescargarPDFSunat from '../common/BotonDescargarPDFSunat';

export default function OrdenCompraForm({
  isEdit,
  defaultValues,
  empresas,
  proveedores,
  formasPago,
  productos,
  personalOptions,
  requerimientos,
  monedas,
  centrosCosto,
  unidadesNegocio = [],
  bancos = [],
  tiposDocumento,
  seriesDoc,
  estadosOrden,
  periodosContables = [], // ✅ AGREGADO
  motivosNCND = [],
  empresaFija,
  onSubmit,
  onCancel,
  onAprobar,
  onAnular,
  onReactivar,
  onGenerarKardex,
  onGenerarCxP,
  onGenerarDesdeRequerimiento,
  onIrAlOrigen,
  onIrAMovimientoAlmacen,
  onVerRecepcion,
  loading,
  toast,
  permisos = {},
  readOnly = false,
  onRecargarRegistro,
  onProveedorCreado, // ✅ NUEVO: callback para recargar proveedores
}) {
  const { usuario } = useAuthStore();
  const [refreshDetalles, setRefreshDetalles] = useState(0);

  // ════════════════════════════════════════════════════════════
  // REACT HOOK FORM: Solo para componentes PDF
  // ════════════════════════════════════════════════════════════
  const {
    control,
    setValue: setValueRHF,
    getValues: getValuesRHF,
    formState: { errors: errorsRHF },
    watch: watchRHF,
  } = useForm({
    defaultValues: {
      urlDocumentoRef: defaultValues?.urlDocumentoRef || "",
    },
  });


  const [empresaId, setEmpresaId] = useState(
    defaultValues?.empresaId || empresaFija || null,
  );
  const [tipoDocumentoId, setTipoDocumentoId] = useState(
    defaultValues?.tipoDocumentoId || 17,
  );
  const [serieDocId, setSerieDocId] = useState(
    defaultValues?.serieDocId || null,
  );
  const [numSerieDoc, setNumSerieDoc] = useState(
    defaultValues?.numSerieDoc || "",
  );
  const [numCorreDoc, setNumCorreDoc] = useState(
    defaultValues?.numCorreDoc || "",
  );
  const [numeroDocumento, setNumeroDocumento] = useState(
    defaultValues?.numeroDocumento || "",
  );
  const [fechaDocumento, setFechaDocumento] = useState(
    defaultValues?.fechaDocumento
      ? new Date(defaultValues.fechaDocumento)
      : new Date(),
  );
  const [fechaContable, setFechaContable] = useState(
    defaultValues?.fechaContable
      ? new Date(defaultValues.fechaContable)
      : new Date(),
  );
  const [periodoContableId, setPeriodoContableId] = useState(
    defaultValues?.periodoContableId || null,
  );
  const [requerimientoCompraId, setRequerimientoCompraId] = useState(
    defaultValues?.requerimientoCompraId || null,
  );
  const [proveedorId, setProveedorId] = useState(
    defaultValues?.proveedorId || null,
  );
  const [formaPagoId, setFormaPagoId] = useState(
    defaultValues?.formaPagoId || null,
  );
  const [monedaId, setMonedaId] = useState(
    defaultValues?.moneda?.id
      ? Number(defaultValues.moneda.id)
      : defaultValues?.monedaId
        ? Number(defaultValues.monedaId)
        : 1,
  );
  const [tipoCambio, setTipoCambio] = useState(
    defaultValues?.tipoCambio || null,
  );
  const [fechaEntrega, setFechaEntrega] = useState(
    defaultValues?.fechaEntrega ? new Date(defaultValues.fechaEntrega) : null,
  );
  const [fechaRecepcion, setFechaRecepcion] = useState(
    defaultValues?.fechaRecepcion
      ? new Date(defaultValues.fechaRecepcion)
      : null,
  );
  const [fechaVencimiento, setFechaVencimiento] = useState(
    defaultValues?.fechaVencimiento
      ? new Date(defaultValues.fechaVencimiento)
      : null,
  );
  const [solicitanteId, setSolicitanteId] = useState(
    defaultValues?.solicitanteId || null,
  );
  const [aprobadoPorId, setAprobadoPorId] = useState(
    defaultValues?.aprobadoPorId || null,
  );
  const [estadoId, setEstadoId] = useState(
    defaultValues?.estadoId ? Number(defaultValues.estadoId) : null,
  );
  const [centroCostoId, setCentroCostoId] = useState(
    defaultValues?.centroCostoId || null,
  );
  // ⭐ AGREGADO: Estado para activo afecto (trazabilidad de gastos que afectan activos)
  const [activoAfectoId, setActivoAfectoId] = useState(
    defaultValues?.activoAfectoId || null,
  );
  const [unidadNegocioId, setUnidadNegocioId] = useState(
    defaultValues?.unidadNegocioId ? Number(defaultValues.unidadNegocioId) : null,
  );
  const [movIngresoAlmacenId, setMovIngresoAlmacenId] = useState(
    defaultValues?.movIngresoAlmacenId || null,
  );
  const [observaciones, setObservaciones] = useState(
    defaultValues?.observaciones || "",
  );
  const [pagosPreviosSI, setPagosPreviosSI] = useState(
    defaultValues?.pagosPreviosSI || 0,
  );
  const [porcentajeIGV, setPorcentajeIGV] = useState(
    defaultValues?.porcentajeIGV || null,
  );
  const [esExoneradoAlIGV, setEsExoneradoAlIGV] = useState(
    defaultValues?.esExoneradoAlIGV || false,
  );
  const [aplicaImpuestoRenta, setAplicaImpuestoRenta] = useState(
    defaultValues?.aplicaImpuestoRenta || false,
  );
  const [porcentajeImpuestoRenta, setPorcentajeImpuestoRenta] = useState(
    defaultValues?.porcentajeImpuestoRenta || null,
  );
  const [montoImpuestoRenta, setMontoImpuestoRenta] = useState(
    defaultValues?.montoImpuestoRenta || null,
  );
  const [direccionRecepcionAlmacenId, setDireccionRecepcionAlmacenId] =
    useState(defaultValues?.direccionRecepcionAlmacenId || null);
  const [contactoProveedorId, setContactoProveedorId] = useState(
    defaultValues?.contactoProveedorId || null,
  );
  const [facturado, setFacturado] = useState(defaultValues?.facturado || false);
  const [fechaFacturacion, setFechaFacturacion] = useState(
    defaultValues?.fechaFacturacion
      ? new Date(defaultValues.fechaFacturacion)
      : null,
  );
  const [esGerencial, setEsGerencial] = useState(
    defaultValues?.esGerencial || false,
  );
  // Anticipo entregado al proveedor: su asiento nace al pagarlo en Tesorería (DEBE 422101 / HABER caja o banco)
  const [esAnticipo, setEsAnticipo] = useState(defaultValues?.esAnticipo || false);
  const [ordenCompraOrigenId, setOrdenCompraOrigenId] = useState(
    defaultValues?.ordenCompraOrigenId || null,
  );
  const [esParticionada, setEsParticionada] = useState(
    defaultValues?.esParticionada || false,
  );
  // ⭐ ESTADOS: COMPROBANTE DEL PROVEEDOR
  const [tipoDocumentoFinalId, setTipoDocumentoFinalId] = useState(
    defaultValues?.tipoDocumentoFinalId || null,
  );
  const [numeroDocumentoFinal, setNumeroDocumentoFinal] = useState(
    defaultValues?.numeroDocumentoFinal || "",
  );
  const [numSerieDocFinal, setNumSerieDocFinal] = useState(
    defaultValues?.numSerieDocFinal || "",
  );
  const [numCorreDocFinal, setNumCorreDocFinal] = useState(
    defaultValues?.numCorreDocFinal || "",
  );
  const [comprobanteRecibido, setComprobanteRecibido] = useState(
    defaultValues?.comprobanteRecibido || false,
  );
  const [urlDocumentoRef, setUrlDocumentoRef] = useState(
    defaultValues?.urlDocumentoRef || null,
  );
  const [motivoNotaCreditoDebitoId, setMotivoNotaCreditoDebitoId] = useState(
    defaultValues?.motivoNotaCreditoDebitoId || null,
  );
  const [fechaDcmtoAfectoNCND, setFechaDcmtoAfectoNCND] = useState(
    defaultValues?.fechaDcmtoAfectoNCND
      ? new Date(defaultValues.fechaDcmtoAfectoNCND)
      : null,
  );
  const [dcmtoAfectoNCNDId, setDcmtoAfectoNCNDId] = useState(
    defaultValues?.dcmtoAfectoNCNDId || null,
  );
  const [numeroDcmtoAfectoNCND, setNumeroDcmtoAfectoNCND] = useState(
    defaultValues?.numeroDcmtoAfectoNCND || "",
  );
  const [direccionesEmpresa, setDireccionesEmpresa] = useState([]);
  const [contactosProveedor, setContactosProveedor] = useState([]);
  const [personalFiltrado, setPersonalFiltrado] = useState([]);
  const [seriesDocFiltradas, setSeriesDocFiltradas] = useState([]);
  const [proveedoresFiltrados, setProveedoresFiltrados] = useState([]);
  const [activeTab, setActiveTab] = useState(0);
  const [detallesCount, setDetallesCount] = useState(0);
  const [datosAdicionalesCount, setDatosAdicionalesCount] = useState(0);

  const [totales, setTotales] = useState({
    subtotal: 0,
    totalDescuentos: 0,
    igv: 0,
    impuestoRenta: 0,
    total: 0,
    // Impuestos
    aplicaDetraccion: false,
    montoDetraccion: 0,
    porcentajeDetraccion: 0,
    aplicaRetencion: false,
    montoRetencion: 0,
    porcentajeRetencion: 0,
    aplicaPercepcion: false,
    montoPercepcion: 0,
    porcentajePercepcion: 0,
  });
  const [fechaDocumentoInicial, setFechaDocumentoInicial] = useState(null);
  const [fechaFacturacionInicial, setFechaFacturacionInicial] = useState(null);
  // Indica que la "foto" inicial de fechaFacturacion ya fue tomada desde defaultValues.
  // Necesario porque el valor inicial legítimo puede ser null (OC nueva o sin comprobante aún)
  // y no se puede distinguir "no inicializado" de "inicializado en null" solo con el estado.
  const fechaFacturacionInicializadaRef = useRef(false);
  const [alertaFechaFacturacionMostrada, setAlertaFechaFacturacionMostrada] = useState(false);
  const [estadosCxP, setEstadosCxP] = useState([]);
  const [cuentasCorrientes, setCuentasCorrientes] = useState([]);
  const [mediosPago, setMediosPago] = useState([]);
  const [showCambiarTipoSerieDialog, setShowCambiarTipoSerieDialog] = useState(false); // ✅ AGREGAR
  const [tiposAfectacionIGV, setTiposAfectacionIGV] = useState([]); // AGREGADO

  // ════════════════════════════════════════════════════════════
  // EFECTO: CONCATENAR NÚMERO DOCUMENTO FINAL
  // ════════════════════════════════════════════════════════════
  useEffect(() => {
    if (numSerieDocFinal && numCorreDocFinal) {
      const numeroCompleto = `${numSerieDocFinal}-${numCorreDocFinal}`;
      setNumeroDocumentoFinal(numeroCompleto);
    } else {
      setNumeroDocumentoFinal("");
    }
  }, [numSerieDocFinal, numCorreDocFinal]);

  useEffect(() => {
    if (proveedores && proveedores.length > 0 && empresaId) {
      const proveedoresPorEmpresa = proveedores.filter(
        (p) => Number(p.empresaId) === Number(empresaId),
      );
      setProveedoresFiltrados(proveedoresPorEmpresa);
    } else {
      setProveedoresFiltrados([]);
    }
  }, [proveedores, empresaId]);

  useEffect(() => {
    if (defaultValues && Object.keys(defaultValues).length > 0) {
      setEmpresaId(
        defaultValues.empresaId
          ? Number(defaultValues.empresaId)
          : empresaFija
            ? Number(empresaFija)
            : null,
      );
      setTipoDocumentoId(
        defaultValues.tipoDocumentoId
          ? Number(defaultValues.tipoDocumentoId)
          : 17,
      );
      setSerieDocId(
        defaultValues.serieDocId ? Number(defaultValues.serieDocId) : null,
      );
      setNumSerieDoc(defaultValues.numSerieDoc || "");
      setNumCorreDoc(defaultValues.numCorreDoc || "");
      setNumeroDocumento(defaultValues.numeroDocumento || "");
      setFechaDocumento(
        defaultValues.fechaDocumento
          ? new Date(defaultValues.fechaDocumento)
          : new Date(),
      );
      setFechaContable(
        defaultValues.fechaContable
          ? new Date(defaultValues.fechaContable)
          : new Date(),
      );
      setPeriodoContableId(
        defaultValues.periodoContableId
          ? Number(defaultValues.periodoContableId)
          : null,
      );
      setRequerimientoCompraId(
        defaultValues.requerimientoCompraId
          ? Number(defaultValues.requerimientoCompraId)
          : null,
      );
      setProveedorId(
        defaultValues.proveedorId ? Number(defaultValues.proveedorId) : null,
      );
      setFormaPagoId(
        defaultValues.formaPagoId ? Number(defaultValues.formaPagoId) : null,
      );
      setMonedaId(
        defaultValues.monedaId ? Number(defaultValues.monedaId) : null,
      );
      setTipoCambio(defaultValues.tipoCambio || null);
      setFechaEntrega(
        defaultValues.fechaEntrega
          ? new Date(defaultValues.fechaEntrega)
          : null,
      );
      setFechaRecepcion(
        defaultValues.fechaRecepcion
          ? new Date(defaultValues.fechaRecepcion)
          : null,
      );
      setFechaVencimiento(
        defaultValues.fechaVencimiento
          ? new Date(defaultValues.fechaVencimiento)
          : null,
      );
      setSolicitanteId(
        defaultValues.solicitanteId
          ? Number(defaultValues.solicitanteId)
          : null,
      );
      setAprobadoPorId(
        defaultValues.aprobadoPorId
          ? Number(defaultValues.aprobadoPorId)
          : null,
      );
      setEstadoId(
        defaultValues.estadoId ? Number(defaultValues.estadoId) : null,
      );
      setCentroCostoId(
        defaultValues.centroCostoId
          ? Number(defaultValues.centroCostoId)
          : null,
      );
      if (defaultValues.unidadNegocioId !== undefined) {
        setUnidadNegocioId(
          defaultValues.unidadNegocioId
            ? Number(defaultValues.unidadNegocioId)
            : null,
        );
      }
      setMovIngresoAlmacenId(
        defaultValues.movIngresoAlmacenId
          ? Number(defaultValues.movIngresoAlmacenId)
          : null,
      );
      setObservaciones(defaultValues.observaciones || "");
      setPagosPreviosSI(defaultValues.pagosPreviosSI || 0);
      setPorcentajeIGV(defaultValues.porcentajeIGV || null);
      setEsExoneradoAlIGV(defaultValues.esExoneradoAlIGV || false);
      setAplicaImpuestoRenta(defaultValues.aplicaImpuestoRenta || false);
      setPorcentajeImpuestoRenta(defaultValues.porcentajeImpuestoRenta || null);
      setMontoImpuestoRenta(defaultValues.montoImpuestoRenta || null);
      setDireccionRecepcionAlmacenId(
        defaultValues.direccionRecepcionAlmacenId
          ? Number(defaultValues.direccionRecepcionAlmacenId)
          : null,
      );
      setContactoProveedorId(
        defaultValues.contactoProveedorId
          ? Number(defaultValues.contactoProveedorId)
          : null,
      );
      setFacturado(defaultValues.facturado || false);
      const fechaFactInicial = defaultValues.fechaFacturacion
        ? new Date(defaultValues.fechaFacturacion)
        : null;
      setFechaFacturacion(fechaFactInicial);
      // "Foto" de la fecha de facturación tal como viene guardada (puede ser null).
      // Sirve para NO consultar SUNAT al abrir el formulario y SÍ consultarlo
      // en cuanto el usuario la cambie (incluida la primera vez que la ingresa).
      setFechaFacturacionInicial(fechaFactInicial);
      fechaFacturacionInicializadaRef.current = true;
      setEsGerencial(defaultValues.esGerencial || false);
      setEsAnticipo(defaultValues.esAnticipo || false);
      setOrdenCompraOrigenId(
        defaultValues.ordenCompraOrigenId
          ? Number(defaultValues.ordenCompraOrigenId)
          : null,
      );
      setEsParticionada(defaultValues.esParticionada || false);
      // Solo actualizar si defaultValues tiene valores O si los estados actuales están vacíos
      if (defaultValues.motivoNotaCreditoDebitoId || !motivoNotaCreditoDebitoId) {
        setMotivoNotaCreditoDebitoId(
          defaultValues.motivoNotaCreditoDebitoId
            ? Number(defaultValues.motivoNotaCreditoDebitoId)
            : null,
        );
      }
      if (defaultValues.fechaDcmtoAfectoNCND || !fechaDcmtoAfectoNCND) {
        setFechaDcmtoAfectoNCND(
          defaultValues.fechaDcmtoAfectoNCND
            ? new Date(defaultValues.fechaDcmtoAfectoNCND)
            : null,
        );
      }
      if (defaultValues.dcmtoAfectoNCNDId || !dcmtoAfectoNCNDId) {
        setDcmtoAfectoNCNDId(
          defaultValues.dcmtoAfectoNCNDId
            ? Number(defaultValues.dcmtoAfectoNCNDId)
            : null,
        );
      }
      if (defaultValues.numeroDcmtoAfectoNCND || !numeroDcmtoAfectoNCND) {
        setNumeroDcmtoAfectoNCND(defaultValues.numeroDcmtoAfectoNCND || "");
      }

      setTipoDocumentoFinalId(
        defaultValues.tipoDocumentoFinalId
          ? Number(defaultValues.tipoDocumentoFinalId)
          : null,
      );
      setNumeroDocumentoFinal(defaultValues.numeroDocumentoFinal || "");
      setNumSerieDocFinal(defaultValues.numSerieDocFinal || "");
      setNumCorreDocFinal(defaultValues.numCorreDocFinal || "");
      setComprobanteRecibido(defaultValues.comprobanteRecibido || false);
      setUrlDocumentoRef(defaultValues.urlDocumentoRef || null);



      // Actualizar totales desde defaultValues
      if (defaultValues.subtotal !== undefined) {
        setTotales({
          subtotal: Number(defaultValues.subtotal || 0),
          totalDescuentos: Number(defaultValues.totalDescuentos || 0),
          igv: Number(defaultValues.totalIGV || 0),
          impuestoRenta: Number(defaultValues.montoImpuestoRenta || 0),
          total: Number(defaultValues.total || 0),
          aplicaDetraccion: defaultValues.aplicaDetraccion || false,
          montoDetraccion: Number(defaultValues.montoDetraccion || 0),
          porcentajeDetraccion: Number(defaultValues.porcentajeDetraccion || 0),
          aplicaRetencion: defaultValues.aplicaRetencion || false,
          montoRetencion: Number(defaultValues.montoRetencion || 0),
          porcentajeRetencion: Number(defaultValues.porcentajeRetencion || 0),
          aplicaPercepcion: defaultValues.aplicaPercepcion || false,
          montoPercepcion: Number(defaultValues.montoPercepcion || 0),
          porcentajePercepcion: Number(defaultValues.porcentajePercepcion || 0),
        });
      }


    }
  }, [defaultValues, empresaFija]);

  // ════════════════════════════════════════════════════════════
  // EFECTO: Sincronizar urlDocumentoRef con React Hook Form
  // ════════════════════════════════════════════════════════════
  useEffect(() => {
    if (defaultValues?.urlDocumentoRef) {
      const currentValue = getValuesRHF("urlDocumentoRef");
      if (defaultValues.urlDocumentoRef !== currentValue) {
        setValueRHF("urlDocumentoRef", defaultValues.urlDocumentoRef);
      }
    }
  }, [defaultValues?.urlDocumentoRef, setValueRHF, getValuesRHF]);

  useEffect(() => {
    if (!isEdit && usuario?.personalId && !solicitanteId) {
      setSolicitanteId(Number(usuario.personalId));
      if (toast?.current) {
        setTimeout(() => {
          toast.current.show({
            severity: "info",
            summary: "Solicitante Asignado",
            detail:
              "Se ha asignado automáticamente como solicitante de la orden",
            life: 3000,
          });
        }, 500);
      }
    }
  }, [isEdit, usuario?.personalId, toast]);


  // Formulario NUEVO (sin defaultValues): la foto inicial es null y se marca como inicializada
  // para que la primera fecha que ingrese el usuario dispare la consulta a SUNAT.
  useEffect(() => {
    if (!fechaFacturacionInicializadaRef.current && (!defaultValues || Object.keys(defaultValues).length === 0)) {
      setFechaFacturacionInicial(null);
      fechaFacturacionInicializadaRef.current = true;
    }
  }, [defaultValues]);

  useEffect(() => {
    if (fechaDocumento && fechaDocumentoInicial === null) {
      setFechaDocumentoInicial(fechaDocumento);
    }
  }, [fechaDocumento, fechaDocumentoInicial]);

  // Consulta el TC VENTA SUNAT (Decolecta) cada vez que el usuario CAMBIA fechaFacturacion.
  // No se consulta al abrir el formulario: se compara contra la "foto" tomada de defaultValues.
  useEffect(() => {
    const cargarTipoCambio = async () => {
      // Aún no se tomó la foto inicial: no hacer nada (evita falsos disparos en el montaje)
      if (!fechaFacturacionInicializadaRef.current) return;

      if (!fechaFacturacion) {
        if (!alertaFechaFacturacionMostrada) {
          toast?.current?.show({
            severity: "warn",
            summary: "Fecha Facturación Requerida",
            detail: "Debe ingresar la fecha de facturación para consultar el tipo de cambio",
            life: 4000,
          });
          setAlertaFechaFacturacionMostrada(true);
        }
        return;
      }

      // Comparar por día (YYYY-MM-DD), no por timestamp: evita disparos por diferencias de hora/zona
      const aFechaISO = (d) => {
        const f = new Date(d);
        return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
      };
      const fechaActualISO = aFechaISO(fechaFacturacion);
      const fechaInicialISO = fechaFacturacionInicial ? aFechaISO(fechaFacturacionInicial) : null;

      // Misma fecha que la guardada: no consultar (es la apertura del formulario)
      if (fechaActualISO === fechaInicialISO) return;

      try {
        const tipoCambioData = await consultarTipoCambioSunat({ date: fechaActualISO });

        // Estándar del sistema para COMPRAS: TC VENTA SUNAT (sell_price)
        if (tipoCambioData && tipoCambioData.sell_price) {
          const tipoCambioVenta = parseFloat(tipoCambioData.sell_price);
          setTipoCambio(tipoCambioVenta.toFixed(3));
          // Actualizar la foto para no re-consultar mientras la fecha no vuelva a cambiar
          setFechaFacturacionInicial(fechaFacturacion);

          toast?.current?.show({
            severity: "success",
            summary: "Tipo de Cambio Actualizado",
            detail: `TC Venta SUNAT ${fechaActualISO}: S/ ${tipoCambioVenta.toFixed(3)} por USD`,
            life: 3000,
          });
        } else {
          toast?.current?.show({
            severity: "warn",
            summary: "Tipo de Cambio no disponible",
            detail: `SUNAT no publicó TC para ${fechaActualISO}. Ingrese el tipo de cambio manualmente.`,
            life: 4000,
          });
        }
      } catch (error) {
        console.error("Error al cargar tipo de cambio SUNAT:", error);
        toast?.current?.show({
          severity: "error",
          summary: "Error al consultar SUNAT",
          detail: "No se pudo obtener el tipo de cambio. Ingrese el valor manualmente.",
          life: 4000,
        });
      }
    };
    cargarTipoCambio();
  }, [fechaFacturacion, fechaFacturacionInicial, alertaFechaFacturacionMostrada]);

  // ═══════════════════════════════════════════════════════════════════════════
  // EFECTO: Consultar TC para NC/ND usando fechaDcmtoAfectoNCND
  // ═══════════════════════════════════════════════════════════════════════════
  // Para NC/ND, el TC debe consultarse con la fecha del documento afectado, no con fechaFacturacion
  const [fechaDcmtoAfectoNCNDInicial, setFechaDcmtoAfectoNCNDInicial] = useState(null);

  useEffect(() => {
    // Solo aplicar para NC/ND (códigos SUNAT 07 y 08)
    const tipoDocSunat = tiposDocumento.find(td => td.id === tipoDocumentoFinalId)?.codigoSunat;
    const esNCND = ["07", "08"].includes(tipoDocSunat);

    // Verificar si es moneda extranjera
    const monedaSeleccionada = monedas.find(m => m.id === monedaId);
    const esMonedaExtranjera = monedaSeleccionada?.codigoSunat !== "PEN";

    if (!esNCND || !fechaDcmtoAfectoNCND || !esMonedaExtranjera) return;

    const cargarTCParaNCND = async () => {
      const aFechaISO = (d) => {
        const f = new Date(d);
        return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
      };
      const fechaActualISO = aFechaISO(fechaDcmtoAfectoNCND);
      const fechaInicialISO = fechaDcmtoAfectoNCNDInicial ? aFechaISO(fechaDcmtoAfectoNCNDInicial) : null;

      // Misma fecha que la guardada: no consultar
      if (fechaActualISO === fechaInicialISO) return;

      try {
        const tipoCambioData = await consultarTipoCambioSunat({ date: fechaActualISO });

        if (tipoCambioData && tipoCambioData.sell_price) {
          const tipoCambioVenta = parseFloat(tipoCambioData.sell_price);
          setTipoCambio(tipoCambioVenta.toFixed(3));
          setFechaDcmtoAfectoNCNDInicial(fechaDcmtoAfectoNCND);

          toast?.current?.show({
            severity: "success",
            summary: "TC NC/ND Actualizado",
            detail: `TC del documento afectado (${fechaActualISO}): S/ ${tipoCambioVenta.toFixed(3)} por USD`,
            life: 3000,
          });
        } else {
          toast?.current?.show({
            severity: "warn",
            summary: "TC no disponible",
            detail: `SUNAT no publicó TC para ${fechaActualISO}. Ingrese el tipo de cambio manualmente.`,
            life: 4000,
          });
        }
      } catch (error) {
        console.error("Error al cargar TC SUNAT para NC/ND:", error);
        toast?.current?.show({
          severity: "error",
          summary: "Error al consultar SUNAT",
          detail: "No se pudo obtener el tipo de cambio. Ingrese el valor manualmente.",
          life: 4000,
        });
      }
    };
    cargarTCParaNCND();
  }, [fechaDcmtoAfectoNCND, fechaDcmtoAfectoNCNDInicial, tipoDocumentoFinalId, tiposDocumento, monedaId, monedas]);

  useEffect(() => {
    const obtenerTotalesDelBackend = async () => {
      if (!defaultValues?.id || !isEdit) {
        setTotales({
          subtotal: 0,
          totalDescuentos: 0,
          igv: 0,
          impuestoRenta: 0,
          total: 0,
          aplicaDetraccion: false,
          montoDetraccion: 0,
          porcentajeDetraccion: 0,
          aplicaRetencion: false,
          montoRetencion: 0,
          porcentajeRetencion: 0,
          aplicaPercepcion: false,
          montoPercepcion: 0,
          porcentajePercepcion: 0,
        });
        return;
      }

      try {
        // Recargar orden completa desde backend para obtener totales actualizados
        const ordenActualizada = await getOrdenCompraPorId(defaultValues.id);

        setTotales({
          subtotal: Number(ordenActualizada.subtotal || 0),
          totalDescuentos: Number(ordenActualizada.totalDescuentos || 0),
          igv: Number(ordenActualizada.totalIGV || 0),
          impuestoRenta: Number(ordenActualizada.montoImpuestoRenta || 0),
          total: Number(ordenActualizada.total || 0),
          // Impuestos
          aplicaDetraccion: ordenActualizada.aplicaDetraccion || false,
          montoDetraccion: Number(ordenActualizada.montoDetraccion || 0),
          porcentajeDetraccion: Number(ordenActualizada.porcentajeDetraccion || 0),
          aplicaRetencion: ordenActualizada.aplicaRetencion || false,
          montoRetencion: Number(ordenActualizada.montoRetencion || 0),
          porcentajeRetencion: Number(ordenActualizada.porcentajeRetencion || 0),
          aplicaPercepcion: ordenActualizada.aplicaPercepcion || false,
          montoPercepcion: Number(ordenActualizada.montoPercepcion || 0),
          porcentajePercepcion: Number(ordenActualizada.porcentajePercepcion || 0),
        });
      } catch (err) {
        console.error("Error al obtener totales:", err);
        setTotales({
          subtotal: 0,
          totalDescuentos: 0,
          igv: 0,
          impuestoRenta: 0,
          total: 0,
          aplicaDetraccion: false,
          montoDetraccion: 0,
          porcentajeDetraccion: 0,
          aplicaRetencion: false,
          montoRetencion: 0,
          porcentajeRetencion: 0,
          aplicaPercepcion: false,
          montoPercepcion: 0,
          porcentajePercepcion: 0,
        });
      }
    };
    obtenerTotalesDelBackend();
  }, [
    detallesCount, // ⭐ CRÍTICO: Se recarga cuando cambian los detalles
    isEdit,
    defaultValues?.id,
  ]);


  // Cargar catálogos para CxP (Medios de Pago, Estados CxP, Cuentas Corrientes)
  useEffect(() => {
    const cargarCatalogosCxP = async () => {
      try {
        // Cargar medios de pago
        const mediosPagoData = await getMediosPago();
        setMediosPago(mediosPagoData);
        // Cargar estados de CxC (tipoProvieneDeId = 25)
        const estadosCxPData = await getEstadosMultiFuncionPorTipoProviene(25);
        setEstadosCxP(estadosCxPData);
        // Cuentas corrientes
        const CuentasCorrientesData = await getAllCuentaCorriente();
        setCuentasCorrientes(CuentasCorrientesData);
        // AGREGADO: Cargar tipos de afectación IGV
        const tiposAfectacionData = await getTiposAfectacionIGVActivos();
        setTiposAfectacionIGV(tiposAfectacionData);
      } catch (err) {
        console.error("Error al cargar catálogos de CxC:", err);
        setMediosPago([]);
        setEstadosCxP([]);
        setCuentasCorrientes([]);
        setTiposAfectacionIGV([]); // AGREGADO
      }
    };
    cargarCatalogosCxP();
  }, []);

  // ⭐ CALLBACK para AsientoContableManager
  const handleBeforeGenerateAsiento = async () => {
    try {
      // ✅ 1. Verificar que existe la orden
      if (!defaultValues?.id) {
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "No se puede generar asiento sin una orden guardada.",
          life: 5000,
        });
        throw new Error("Orden no guardada");
      }

      // ✅ 2. Obtener orden actual desde BD
      const { getOrdenCompraPorId } = await import("../../api/ordenCompra");
      const ordenActual = await getOrdenCompraPorId(defaultValues.id);

      // ✅ 3. Validar que tiene detalles y total válido
      const { getDetallesOrdenCompra } = await import("../../api/detalleOrdenCompra");
      const detalles = await getDetallesOrdenCompra(defaultValues.id);

      if (!detalles || detalles.length === 0) {
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "La orden no tiene detalles. No se puede generar el asiento contable.",
          life: 5000,
        });
        throw new Error("Sin detalles");
      }

      if (Number(ordenActual.total) === 0) {
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "El total de la orden es cero. Guarde la orden primero antes de generar el asiento.",
          life: 5000,
        });
        throw new Error("Total en cero");
      }

      // ✅ Todo OK, continuar con generación de asiento
      return true;

    } catch (error) {
      console.error("Error en handleBeforeGenerateAsiento:", error);

      // Si el error ya mostró un toast, no mostrar otro
      if (!error.message?.includes("Total en cero") &&
        !error.message?.includes("Sin detalles") &&
        !error.message?.includes("Orden no guardada")) {
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: error.message || "Error al validar la orden para generar el asiento contable.",
          life: 5000,
        });
      }

      throw error; // Re-lanzar para que AsientoContableManager lo maneje
    }
  };

  // Documento afecto elegido ANTES de guardar la NC/ND: sus detalles solo pueden crearse cuando el documento ya existe. Se recuerdan aquí
  // ({ items, etiqueta }) y se cargan solos apenas el guardado le da su id, avisando al usuario en cada paso.
  const [itemsPendientesDocAfecto, setItemsPendientesDocAfecto] = useState(null);
  // El guardado se dispara desde un efecto (y no desde el diálogo) para que use los datos ya actualizados, incluido el documento afecto elegido
  const [guardarParaCargarDocAfecto, setGuardarParaCargarDocAfecto] = useState(false);

  const handleCargarItemsDocumentoAfecto = async (detalleItems, etiquetaDocumento = "afecto", confirmadoDuplicar = false) => {
    if (!detalleItems || detalleItems.length === 0) {
      toast.current?.show({
        severity: "warn",
        summary: "Documento sin ítems",
        detail: `El documento ${etiquetaDocumento} no tiene ítems para copiar. Agregue el detalle de la NC/ND manualmente en la pestaña Detalles.`,
        life: 8000,
      });
      return;
    }

    if (!defaultValues?.id) {
      setItemsPendientesDocAfecto({ items: detalleItems, etiqueta: etiquetaDocumento });
      confirmDialog({
        header: "Cargar el detalle del documento afecto",
        icon: "pi pi-info-circle",
        message: `El documento ${etiquetaDocumento} tiene ${detalleItems.length} ítem(s). Para cargarlos, la NC/ND debe guardarse primero. ¿Desea guardarla ahora y cargar el detalle automáticamente?`,
        acceptLabel: "Sí, guardar y cargar",
        rejectLabel: "No, lo haré después",
        accept: () => setGuardarParaCargarDocAfecto(true),
        reject: () =>
          toast.current?.show({
            severity: "info",
            summary: "Detalle pendiente",
            detail: "Los ítems del documento afecto se cargarán automáticamente cuando guarde la NC/ND.",
            life: 8000,
          }),
      });
      return;
    }

    // Aviso antes de duplicar: si la NC/ND ya tiene ítems, cargar los del documento afecto los agregaría otra vez
    if (!confirmadoDuplicar) {
      let existentes = 0;
      try {
        const { getDetallesOrdenCompra } = await import("../../api/detalleOrdenCompra");
        existentes = ((await getDetallesOrdenCompra(defaultValues.id)) || []).length;
      } catch (error) {
        toast.current?.show({ severity: "warn", summary: "No se pudo verificar el detalle actual", detail: mensajeDeError(error, "No se pudo revisar si la NC/ND ya tiene ítems; se continuará con la carga"), life: 8000 });
      }
      if (existentes > 0) {
        confirmDialog({
          header: "La NC/ND ya tiene ítems",
          icon: "pi pi-exclamation-triangle",
          message: `Esta NC/ND ya tiene ${existentes} ítem(s). Cargar el detalle del documento ${etiquetaDocumento} (${detalleItems.length} ítem(s)) los agregaría de nuevo y quedarían DUPLICADOS. ¿Desea cargarlos de todos modos?`,
          acceptLabel: "Sí, cargar de todos modos",
          rejectLabel: "No, cancelar",
          acceptClassName: "p-button-danger",
          accept: () => handleCargarItemsDocumentoAfecto(detalleItems, etiquetaDocumento, true),
          reject: () => toast.current?.show({ severity: "info", summary: "Carga cancelada", detail: "No se cargó nada: el detalle de la NC/ND quedó como estaba.", life: 6000 }),
        });
        return;
      }
    }

    try {
      const { crearDetalleOrdenCompra } = await import("../../api/detalleOrdenCompra");
      let itemsCargados = 0;
      const fallidos = [];

      for (const item of detalleItems) {
        const nombreProducto = item.producto?.descripcionArmada || item.producto?.nombre || `producto ${item.productoId}`;
        try {
          await crearDetalleOrdenCompra({
            ordenCompraId: defaultValues.id,
            productoId: Number(item.productoId),
            cantidad: Number(item.cantidad) || 0,
            precioUnitario: Number(item.precioUnitario) || 0,
            cantidadCompra: item.cantidadCompra ? Number(item.cantidadCompra) : null,
            precioUnitarioCompra: item.precioUnitarioCompra ? Number(item.precioUnitarioCompra) : null,
            // La NC/ND conserva la afectación al IGV (gravado, exonerado...) de la línea del documento afecto
            ...(item.tipoAfectacionIGVId ? { tipoAfectacionIGVId: Number(item.tipoAfectacionIGVId) } : {}),
          });
          itemsCargados++;
        } catch (error) {
          fallidos.push(`• ${nombreProducto}: ${mensajeDeError(error, "No se pudo agregar el ítem")}`);
        }
      }

      if (itemsCargados > 0) {
        setRefreshDetalles((prev) => prev + 1);
        toast.current?.show({
          severity: "success",
          summary: "Detalle cargado",
          detail: `Se cargaron ${itemsCargados} de ${detalleItems.length} ítem(s) del documento ${etiquetaDocumento}. Revise cantidades y precios en la pestaña Detalles y luego pulse GUARDAR para confirmar la NC/ND.`,
          life: 12000,
        });
      }
      if (fallidos.length > 0) {
        toast.current?.show({
          severity: "error",
          summary: `No se cargaron ${fallidos.length} ítem(s)`,
          detail: `${fallidos.join("\n")}\n\nQué hacer: corrija el motivo indicado o agregue esos ítems manualmente en la pestaña Detalles.`,
          sticky: true,
        });
      }
    } catch (error) {
      toast.current?.show({
        severity: "error",
        summary: "No se pudo cargar el detalle",
        detail: mensajeDeError(error, "No se pudieron cargar los ítems del documento afecto"),
        sticky: true,
      });
    }
  };

  // Tras aceptar "guardar y cargar": se guarda la NC/ND (el padre le asigna su id y muestra sus propios avisos)
  useEffect(() => {
    if (guardarParaCargarDocAfecto) {
      setGuardarParaCargarDocAfecto(false);
      handleSubmit();
    }
  }, [guardarParaCargarDocAfecto]);

  // Al guardar por primera vez la NC/ND (ya tiene id) se cargan los ítems del documento afecto que estaban pendientes
  useEffect(() => {
    if (defaultValues?.id && itemsPendientesDocAfecto) {
      const { items, etiqueta } = itemsPendientesDocAfecto;
      setItemsPendientesDocAfecto(null);
      toast.current?.show({ severity: "info", summary: "NC/ND guardada", detail: `Cargando el detalle del documento ${etiqueta}...`, life: 4000 });
      handleCargarItemsDocumentoAfecto(items, etiqueta);
    }
  }, [defaultValues?.id, itemsPendientesDocAfecto]);

  // Si se quita el documento afecto antes de guardar, ya no hay ítems que cargar
  useEffect(() => {
    if (!dcmtoAfectoNCNDId) setItemsPendientesDocAfecto(null);
  }, [dcmtoAfectoNCNDId]);

  useEffect(() => {
    const cargarDireccionesEmpresa = async () => {
      if (empresaId) {
        try {
          const empresa = empresas.find(
            (e) => Number(e.id) === Number(empresaId),
          );
          if (empresa && empresa.entidadComercialId) {
            const direcciones = await obtenerDireccionesPorEntidad(
              Number(empresa.entidadComercialId),
            );
            setDireccionesEmpresa(direcciones || []);
          }
        } catch (error) {
          console.error("Error al cargar direcciones de empresa:", error);
          setDireccionesEmpresa([]);
        }
      } else {
        setDireccionesEmpresa([]);
      }
    };
    cargarDireccionesEmpresa();
  }, [empresaId, empresas]);

  useEffect(() => {
    const cargarContactosProveedor = async () => {
      if (proveedorId) {
        try {
          const contactos = await obtenerContactosPorEntidad(
            Number(proveedorId),
          );
          setContactosProveedor(contactos || []);
        } catch (error) {
          console.error("Error al cargar contactos de proveedor:", error);
          setContactosProveedor([]);
        }
      } else {
        setContactosProveedor([]);
      }
    };
    cargarContactosProveedor();
  }, [proveedorId]);

  useEffect(() => {
    if (empresaId && personalOptions && personalOptions.length > 0) {
      const personalPorEmpresa = personalOptions.filter(
        (p) => Number(p.empresaId) === Number(empresaId),
      );
      setPersonalFiltrado(personalPorEmpresa);
    } else {
      setPersonalFiltrado([]);
    }
  }, [personalOptions, empresaId]);

  useEffect(() => {
    const cargarSeriesDoc = async () => {
      if (empresaId && tipoDocumentoId) {
        try {
          const series = await getSeriesDoc(empresaId, tipoDocumentoId);
          setSeriesDocFiltradas(series);
        } catch (err) {
          console.error("Error al cargar series de documentos:", err);
          setSeriesDocFiltradas([]);
        }
      } else {
        setSeriesDocFiltradas([]);
      }
    };
    cargarSeriesDoc();
  }, [empresaId, tipoDocumentoId]);

  // Inicializar porcentajeIGV desde la empresa cuando cambie empresaId (solo en creación)
  // Solo al elegir la empresa: si la lista de empresas se recarga (p. ej. al grabar) no se vuelve a pisar el porcentaje que el usuario puso a mano.
  const empresaIgvInicializada = useRef(null);
  useEffect(() => {
    if (empresaId && empresas && empresas.length > 0 && !isEdit) {
      if (empresaIgvInicializada.current === Number(empresaId)) return;
      const empresaSeleccionada = empresas.find(
        (e) => Number(e.id) === Number(empresaId),
      );
      if (
        empresaSeleccionada &&
        empresaSeleccionada.porcentajeIgv !== undefined
      ) {
        setPorcentajeIGV(empresaSeleccionada.porcentajeIgv);
        empresaIgvInicializada.current = Number(empresaId);
      }
    }
  }, [empresaId, empresas, isEdit]);

  // Actualizar porcentajeIGV SOLO cuando cambie esExoneradoAlIGV (exonerado = 0 %; al quitar la exoneración vuelve al de la empresa).
  // Antes también corría al recargarse la lista de empresas o al grabar, y pisaba el porcentaje que el usuario puso a mano
  // (p. ej. 10 % o 10.5 % de restaurantes) con el 18 % de la empresa.
  const exoneradoPrevio = useRef(esExoneradoAlIGV);
  useEffect(() => {
    if (exoneradoPrevio.current === esExoneradoAlIGV) return;
    exoneradoPrevio.current = esExoneradoAlIGV;
    if (esExoneradoAlIGV) {
      setPorcentajeIGV(0);
      return;
    }
    const empresaSeleccionada = empresas?.find((e) => Number(e.id) === Number(empresaId));
    if (empresaSeleccionada && empresaSeleccionada.porcentajeIgv !== undefined) {
      // Solo se restaura si no hay un porcentaje propio: al cargar otra orden ya guardada se conserva el que tiene
      setPorcentajeIGV((actual) => (Number(actual) > 0 ? actual : empresaSeleccionada.porcentajeIgv));
    }
  }, [esExoneradoAlIGV, empresaId, empresas]);


  // Inicializar porcentajeImpuestoRenta desde empresa cuando cambie empresaId (solo en creación)
  useEffect(() => {
    if (empresaId && empresas && empresas.length > 0 && !isEdit) {
      const empresaSeleccionada = empresas.find(
        (e) => Number(e.id) === Number(empresaId),
      );
      if (
        empresaSeleccionada &&
        empresaSeleccionada.porcentajeImpuestoRenta !== undefined &&
        empresaSeleccionada.porcentajeImpuestoRenta !== null
      ) {
        setPorcentajeImpuestoRenta(Number(empresaSeleccionada.porcentajeImpuestoRenta));
      }
    }
  }, [empresaId, empresas, isEdit]);

  // Activar/desactivar Impuesto a la Renta según tipoDocumentoFinalId
  useEffect(() => {
    if (Number(tipoDocumentoFinalId) === 3) { // Recibo por Honorarios
      setAplicaImpuestoRenta(true);
      if (empresaId && empresas && empresas.length > 0) {
        const empresaSeleccionada = empresas.find(
          (e) => Number(e.id) === Number(empresaId),
        );
        if (
          empresaSeleccionada &&
          empresaSeleccionada.porcentajeImpuestoRenta !== undefined &&
          empresaSeleccionada.porcentajeImpuestoRenta !== null
        ) {
          setPorcentajeImpuestoRenta(Number(empresaSeleccionada.porcentajeImpuestoRenta));
        }
      }
    } else {
      setAplicaImpuestoRenta(false);
      setPorcentajeImpuestoRenta(0);
      setMontoImpuestoRenta(0);
    }
  }, [tipoDocumentoFinalId, empresaId, empresas]);

  // Actualizar porcentajeImpuestoRenta cuando cambie aplicaImpuestoRenta
  useEffect(() => {
    if (empresaId && empresas && empresas.length > 0) {
      const empresaSeleccionada = empresas.find(
        (e) => Number(e.id) === Number(empresaId),
      );

      if (aplicaImpuestoRenta) {
        if (
          empresaSeleccionada &&
          empresaSeleccionada.porcentajeImpuestoRenta !== undefined &&
          empresaSeleccionada.porcentajeImpuestoRenta !== null
        ) {
          setPorcentajeImpuestoRenta(Number(empresaSeleccionada.porcentajeImpuestoRenta));
        }
      } else {
        setPorcentajeImpuestoRenta(0);
        setMontoImpuestoRenta(0);
      }
    }
  }, [aplicaImpuestoRenta, empresaId, empresas]);



  const handleSerieChange = (serieId) => {
    if (serieId) {
      const serie = seriesDoc.find((s) => Number(s.id) === Number(serieId));
      if (serie) {
        const correlativoActual = Number(serie.correlativo);
        const proximoCorrelativo = correlativoActual + 1;
        const numSerie = String(serie.serie).padStart(
          serie.numCerosIzqSerie,
          "0",
        );

        setSerieDocId(serieId);
        setNumSerieDoc(numSerie);
        setNumCorreDoc(`PRÓXIMO: ${proximoCorrelativo}`);
        setNumeroDocumento("Se generará al guardar");
      }
    } else {
      setSerieDocId(null);
      setNumSerieDoc("");
      setNumCorreDoc("");
      setNumeroDocumento("");
    }
  };


  // ✅ FUNCIÓN PARA CAMBIAR TIPO Y SERIE
  const handleCambiarTipoSerie = (datos) => {
    setTipoDocumentoId(datos.tipoDocumentoId);
    setSerieDocId(datos.serieDocId);
    setNumSerieDoc(datos.numSerieDoc);
    setNumCorreDoc(datos.numCorreDoc);
    setNumeroDocumento(datos.numeroDocumento);

    // ✅ Cerrar dialog
    setShowCambiarTipoSerieDialog(false);

    toast.current?.show({
      severity: 'success',
      summary: 'Tipo y Serie Actualizados',
      detail: `Nuevo número: ${datos.numeroDocumento}`,
      life: 3000
    });
  };

  const handleChange = (field, value) => {
    // ✅ Manejar dialog de cambiar tipo/serie
    if (field === '_showCambiarTipoSerieDialog') {
      setShowCambiarTipoSerieDialog(value);
      return;
    }
    const setters = {
      empresaId: setEmpresaId,
      tipoDocumentoId: setTipoDocumentoId,
      serieDocId: setSerieDocId,
      numSerieDoc: setNumSerieDoc,
      numCorreDoc: setNumCorreDoc,
      numeroDocumento: setNumeroDocumento,
      fechaDocumento: setFechaDocumento,
      fechaContable: setFechaContable,
      periodoContableId: setPeriodoContableId,
      requerimientoCompraId: setRequerimientoCompraId,
      proveedorId: setProveedorId,
      formaPagoId: setFormaPagoId,
      monedaId: setMonedaId,
      tipoCambio: setTipoCambio,
      fechaEntrega: setFechaEntrega,
      fechaRecepcion: setFechaRecepcion,
      fechaVencimiento: setFechaVencimiento,
      solicitanteId: setSolicitanteId,
      aprobadoPorId: setAprobadoPorId,
      estadoId: setEstadoId,
      centroCostoId: setCentroCostoId,
      activoAfectoId: setActivoAfectoId, // ⭐ AGREGADO: Setter para activo afecto
      unidadNegocioId: setUnidadNegocioId,
      movIngresoAlmacenId: setMovIngresoAlmacenId,
      observaciones: setObservaciones,
      pagosPreviosSI: setPagosPreviosSI,
      porcentajeIGV: setPorcentajeIGV,
      esExoneradoAlIGV: setEsExoneradoAlIGV,
      aplicaImpuestoRenta: setAplicaImpuestoRenta,
      porcentajeImpuestoRenta: setPorcentajeImpuestoRenta,
      montoImpuestoRenta: setMontoImpuestoRenta,
      facturado: setFacturado,
      fechaFacturacion: setFechaFacturacion,
      esGerencial: setEsGerencial,
      esAnticipo: setEsAnticipo,
      ordenCompraOrigenId: setOrdenCompraOrigenId,
      esParticionada: setEsParticionada,
      tipoDocumentoFinalId: setTipoDocumentoFinalId,
      numeroDocumentoFinal: setNumeroDocumentoFinal,
      numSerieDocFinal: setNumSerieDocFinal,
      numCorreDocFinal: setNumCorreDocFinal,
      comprobanteRecibido: setComprobanteRecibido,
      urlDocumentoRef: setUrlDocumentoRef,
    };

    const setter = setters[field];
    if (setter) {
      setter(value);
    }
  };

  const handleSubmit = async () => {
    try {
      // ✅ Preparar datos (backend calculará totales)
      const data = {
        empresaId: empresaId ? Number(empresaId) : null,
        tipoDocumentoId: tipoDocumentoId ? Number(tipoDocumentoId) : null,
        serieDocId: serieDocId ? Number(serieDocId) : null,
        numSerieDoc,
        numCorreDoc,
        numeroDocumento,
        fechaDocumento,
        fechaContable,
        periodoContableId: periodoContableId ? Number(periodoContableId) : null,
        requerimientoCompraId: requerimientoCompraId ? Number(requerimientoCompraId) : null,
        proveedorId: proveedorId ? Number(proveedorId) : null,
        formaPagoId: formaPagoId ? Number(formaPagoId) : null,
        monedaId: monedaId ? Number(monedaId) : null,
        tipoCambio,
        fechaEntrega,
        fechaRecepcion,
        fechaVencimiento: fechaVencimiento || null,
        solicitanteId: solicitanteId ? Number(solicitanteId) : null,
        aprobadoPorId: aprobadoPorId ? Number(aprobadoPorId) : null,
        estadoId: estadoId ? Number(estadoId) : null,
        centroCostoId: centroCostoId ? Number(centroCostoId) : null,
        activoAfectoId: activoAfectoId ? Number(activoAfectoId) : null, // ⭐ AGREGADO: Normalizar activo afecto
        unidadNegocioId: unidadNegocioId ? Number(unidadNegocioId) : null,
        movIngresoAlmacenId: movIngresoAlmacenId ? Number(movIngresoAlmacenId) : null,
        observaciones,
        pagosPreviosSI: pagosPreviosSI !== null && pagosPreviosSI !== undefined ? Number(pagosPreviosSI) : 0,
        porcentajeIGV,
        esExoneradoAlIGV,
        aplicaImpuestoRenta,
        porcentajeImpuestoRenta,
        direccionRecepcionAlmacenId: direccionRecepcionAlmacenId ? Number(direccionRecepcionAlmacenId) : null,
        contactoProveedorId: contactoProveedorId ? Number(contactoProveedorId) : null,
        facturado: facturado || false,
        fechaFacturacion: fechaFacturacion,
        esGerencial: esGerencial || false,
        esAnticipo: esAnticipo || false,
        ordenCompraOrigenId: ordenCompraOrigenId ? Number(ordenCompraOrigenId) : null,
        esParticionada: esParticionada || false,
        motivoNotaCreditoDebitoId: motivoNotaCreditoDebitoId ? Number(motivoNotaCreditoDebitoId) : null,
        fechaDcmtoAfectoNCND: fechaDcmtoAfectoNCND,
        dcmtoAfectoNCNDId: dcmtoAfectoNCNDId ? Number(dcmtoAfectoNCNDId) : null,
        numeroDcmtoAfectoNCND: numeroDcmtoAfectoNCND,
        tipoDocumentoFinalId: tipoDocumentoFinalId ? Number(tipoDocumentoFinalId) : null,
        numeroDocumentoFinal: numeroDocumentoFinal,
        numSerieDocFinal: numSerieDocFinal,
        numCorreDocFinal: numCorreDocFinal,
        comprobanteRecibido: comprobanteRecibido || false,
        urlDocumentoRef: urlDocumentoRef,
      };

      // ✅ 3. Llamar callback del padre (él maneja el guardado)
      onSubmit(data);
    } catch (err) {
      console.error("Error al guardar:", err);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: err.message || "No se pudo guardar la orden de compra",
        life: 5000,
      });
    }
  };



  const handleAprobarClick = () => {
    if (!defaultValues?.id) {
      toast.current.show({
        severity: "warn",
        summary: "Validación",
        detail: "Debe guardar la orden antes de aprobar",
      });
      return;
    }

    if (detallesCount === 0) {
      toast.current.show({
        severity: "warn",
        summary: "Validación",
        detail: "Debe agregar al menos un detalle antes de aprobar",
      });
      return;
    }

    onAprobar(defaultValues.id);
  };

  const handleAnularClick = () => {
    if (!defaultValues?.id) return;

    confirmDialog({
      message:
        "¿Está seguro de anular esta orden de compra? Esta acción eliminará el movimiento de almacén y el kardex asociado si existen.",
      header: "Confirmar Anulación",
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Sí, anular",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-danger",
      accept: () => {
        onAnular(defaultValues.id);
      },
    });
  };

  const handleReactivarClick = () => {
    if (!defaultValues?.id) return;

    // Validación de permisos
    if (!permisos.puedeEditar) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail: "No tiene permisos para reactivar documentos.",
        life: 3000,
      });
      return;
    }

    onReactivar(defaultValues.id);
  };

  const handleGenerarKardexClick = () => {
    if (!defaultValues?.id) return;

    if (detallesCount === 0) {
      toast.current.show({
        severity: "warn",
        summary: "Validación",
        detail: "Debe agregar al menos un detalle antes de generar el kardex",
      });
      return;
    }

    onGenerarKardex(defaultValues.id);
  };

  const handleGenerarCxPClick = () => {
    if (!defaultValues?.id) return;

    // Validación de permisos
    if (!permisos.puedeEditar) {
      toast.current.show({
        severity: "warn",
        summary: "Acceso Denegado",
        detail: "No tiene permisos para generar Cuenta por Pagar.",
        life: 3000,
      });
      return;
    }

    onGenerarCxP(defaultValues.id);
  };

  const handlePdfGenerated = (urlPdf) => {
    if (defaultValues) {
      defaultValues.urlOrdenCompraPdf = urlPdf;
    }
  };

  const formData = {
    id: defaultValues?.id || null, // ⭐ AGREGAR ESTA LÍNEA
    empresaId,
    tipoDocumentoId,
    serieDocId,
    numSerieDoc,
    numCorreDoc,
    numeroDocumento,
    fechaDocumento,
    fechaContable,
    periodoContableId,
    requerimientoCompraId,
    proveedorId,
    formaPagoId,
    monedaId,
    tipoCambio,
    fechaEntrega,
    fechaRecepcion,
    fechaVencimiento,
    solicitanteId,
    aprobadoPorId,
    estadoId,
    centroCostoId,
    activoAfectoId, // ⭐ AGREGADO: Activo afecto para trazabilidad de gastos
    unidadNegocioId,
    movIngresoAlmacenId,
    observaciones,
    pagosPreviosSI,
    porcentajeIGV,
    esExoneradoAlIGV,
    aplicaImpuestoRenta,
    porcentajeImpuestoRenta,
    montoImpuestoRenta,
    tipoDocumentoFinalId,
    numeroDocumentoFinal,
    numSerieDocFinal,
    numCorreDocFinal,
    comprobanteRecibido,
  };

  const estaPendiente = Number(estadoId) === 38 || !estadoId;
  const estaAprobado = Number(estadoId) >= 39; // ✅ APROBADO o superior (FACTURADO, etc.)
  const estaAnulado = Number(estadoId) === 40;
  const estaParticionado = Number(estadoId) === 112;
  const estaFacturado = Number(estadoId) === 113;
  const kardexGenerado = !!movIngresoAlmacenId;

  // Recepción de la mercadería de la compra (pedido, recibido, pendiente): se vuelve a consultar al cambiar sus ingresos de almacén
  const [recepcionOrden, setRecepcionOrden] = useState(null);
  useEffect(() => {
    const ordenId = defaultValues?.id;
    if (!ordenId || !(Number(estadoId) >= 39) || Number(estadoId) === 40) {
      setRecepcionOrden(null);
      return;
    }
    let vigente = true;
    getRecepcionesOrdenCompra(ordenId)
      .then((r) => vigente && setRecepcionOrden(r))
      .catch(() => vigente && setRecepcionOrden(null));
    return () => {
      vigente = false;
    };
  }, [defaultValues?.id, defaultValues?.movIngresoAlmacenId, defaultValues?.actualizadoEn, estadoId]);
  const puedeEditar = estaPendiente && !loading;
  const puedeEditarDatosAdicionales = !loading;


  const proveedoresOptions = (proveedores || []).map((c) => ({
    ...c,
    id: Number(c.id),
    label: `${c.tipoDocumento?.codigo || ""} - ${c.numeroDocumento} - ${c.razonSocial
      }`,
    value: Number(c.id),
  }));

  const monedasOptions = (monedas || []).map((m) => ({
    ...m,
    id: Number(m.id),
    label: m.codigoSunat,
    value: Number(m.id),
  }));

  const bancosOptions = (bancos || []).map((b) => ({
    ...b,
    id: Number(b.id),
    label: b.nombre,
    value: Number(b.id),
  }));

  const tiposDocumentoOptions = (tiposDocumento || []).map((t) => ({
    ...t,
    id: Number(t.id),
    label: t.descripcion || t.nombre,
    value: Number(t.id),
  }));

  const seriesDocOptions = (seriesDocFiltradas || []).map((s) => {
    const correlativoActual = Number(s.correlativo);
    const descripcionSerie = getDescripcionSerie(s.serie);
    return {
      ...s,
      id: Number(s.id),
      label: `${descripcionSerie} (N: ${correlativoActual})`,
      value: Number(s.id),
    };
  });

  const estadosOrdenOptions = (estadosOrden || []).map((e) => ({
    ...e,
    id: Number(e.id),
    label: e.descripcion || e.nombre,
    value: Number(e.id),
  }));

  const unidadesNegocioOptions = unidadesNegocio.map((unidad) => ({
    label: unidad.nombre,
    value: Number(unidad.id),
  }));
  const tiposAfectacionIGVOptions = tiposAfectacionIGV.map((t) => ({ // AGREGADO
    label: t.nombre,
    value: Number(t.id),
    codigo: t.codigo,
  }));
  return (
    <div className="p-fluid">
      <TabView
        activeIndex={activeTab}
        onTabChange={(e) => setActiveTab(e.index)}
      >
        <TabPanel header="Datos Generales" leftIcon="pi pi-file">
          <DatosGeneralesTab
            formData={formData}
            onChange={handleChange}
            onCargarItemsDocAfecto={handleCargarItemsDocumentoAfecto}
            onSerieChange={handleSerieChange}
            onCambiarTipoSerie={handleCambiarTipoSerie} // ✅ AGREGAR
            empresas={empresas}
            proveedores={proveedores}
            proveedoresOptions={proveedoresOptions}
            formasPago={formasPago}
            personalOptions={personalOptions}
            monedas={monedas}
            monedasOptions={monedasOptions}
            estadosCxP={estadosCxP}
            centrosCosto={centrosCosto}
            unidadesNegocioOptions={unidadesNegocioOptions}
            bancos={bancosOptions}
            seriesDocOptions={seriesDocOptions}
            estadosOrdenOptions={estadosOrdenOptions}
            periodosContables={periodosContables}
            motivosNCND={motivosNCND}
            motivoNotaCreditoDebitoId={motivoNotaCreditoDebitoId}
            onMotivoNotaCreditoDebitoIdChange={setMotivoNotaCreditoDebitoId}
            fechaDcmtoAfectoNCND={fechaDcmtoAfectoNCND}
            onFechaDcmtoAfectoNCNDChange={setFechaDcmtoAfectoNCND}
            dcmtoAfectoNCNDId={dcmtoAfectoNCNDId}
            onDcmtoAfectoNCNDIdChange={setDcmtoAfectoNCNDId}
            numeroDcmtoAfectoNCND={numeroDcmtoAfectoNCND}
            onNumeroDcmtoAfectoNCNDChange={setNumeroDcmtoAfectoNCND}
            isEdit={isEdit}
            puedeEditar={puedeEditar}
            detallesCount={detallesCount}
            ordenCompraId={defaultValues?.id}
            productos={productos}
            toast={toast}
            onCountChange={setDetallesCount}
            onDetallesChange={() => setDetallesCount((prev) => prev + 0.0001)} // ⭐ NUEVO: Forzar recálculo
            refreshTrigger={refreshDetalles}
            tiposAfectacionIGV={tiposAfectacionIGVOptions} // AGREGADO
            showCambiarTipoSerieDialog={showCambiarTipoSerieDialog} // ✅ AGREGAR
            subtotal={totales.subtotal}
            totalIGV={totales.igv}
            montoImpuestoRenta={totales.impuestoRenta || 0}
            aplicaImpuestoRenta={aplicaImpuestoRenta}
            aplicaDetraccion={totales.aplicaDetraccion}
            montoDetraccion={totales.montoDetraccion}
            porcentajeDetraccion={totales.porcentajeDetraccion}
            aplicaRetencion={totales.aplicaRetencion}
            montoRetencion={totales.montoRetencion}
            porcentajeRetencion={totales.porcentajeRetencion}
            aplicaPercepcion={totales.aplicaPercepcion}
            montoPercepcion={totales.montoPercepcion}
            porcentajePercepcion={totales.porcentajePercepcion}
            pagosPreviosSI={pagosPreviosSI}
            tipoDocumentoId={tipoDocumentoId}
            tiposDocumentoOptions={tiposDocumentoOptions}
            total={totales.total}
            cuentasCorrientes={cuentasCorrientes}
            mediosPago={mediosPago}
            monedaOrden={defaultValues?.moneda}
            readOnly={readOnly}
            permisos={permisos}
            onIrAlOrigen={onIrAlOrigen}
            onIrAMovimientoAlmacen={onIrAMovimientoAlmacen}
            onVerRecepcion={onVerRecepcion}
            recepcionOrden={recepcionOrden}
            direccionRecepcionAlmacenId={direccionRecepcionAlmacenId}
            onDireccionRecepcionChange={setDireccionRecepcionAlmacenId}
            direccionesEmpresa={direccionesEmpresa}
            contactoProveedorId={contactoProveedorId}
            onContactoProveedorChange={setContactoProveedorId}
            contactosProveedor={contactosProveedor}
            facturado={facturado}
            onFacturadoChange={setFacturado}
            fechaFacturacion={fechaFacturacion}
            onFechaFacturacionChange={setFechaFacturacion}
            esGerencial={esGerencial}
            onEsGerencialChange={setEsGerencial}
            esAnticipo={esAnticipo}
            onEsAnticipoChange={setEsAnticipo}
            onAnticiposCambiados={async () => {
              setRefreshDetalles((prev) => prev + 1);
              setDetallesCount((prev) => prev + 0.0001);
            }}
            ordenCompraOrigenId={ordenCompraOrigenId}
            onOrdenCompraOrigenIdChange={setOrdenCompraOrigenId}
            esParticionada={esParticionada}
            onEsParticionadaChange={setEsParticionada}
            onProveedorCreado={onProveedorCreado}
            tipoDocumentoFinalId={tipoDocumentoFinalId}
            onTipoDocumentoFinalIdChange={setTipoDocumentoFinalId}
            numeroDocumentoFinal={numeroDocumentoFinal}
            onNumeroDocumentoFinalChange={setNumeroDocumentoFinal}
            numSerieDocFinal={numSerieDocFinal}
            onNumSerieDocFinalChange={setNumSerieDocFinal}
            numCorreDocFinal={numCorreDocFinal}
            onNumCorreDocFinalChange={setNumCorreDocFinal}
            comprobanteRecibido={comprobanteRecibido}
            onComprobanteRecibidoChange={setComprobanteRecibido}
            onAplicaImpuestoRentaChange={setAplicaImpuestoRenta}
            porcentajeImpuestoRenta={porcentajeImpuestoRenta}
            onPorcentajeImpuestoRentaChange={setPorcentajeImpuestoRenta}
          />
        </TabPanel>

        <TabPanel
          header={`Datos Adicionales ${datosAdicionalesCount > 0 ? `(${datosAdicionalesCount})` : ""
            }`}
          leftIcon="pi pi-paperclip"
          disabled={!isEdit}
        >
          <DatosAdicionalesTab
            ordenCompraId={defaultValues?.id}
            puedeEditar={puedeEditarDatosAdicionales}
            toast={toast}
            onCountChange={setDatosAdicionalesCount}
            readOnly={readOnly}
            permisos={permisos}
            estadoId={estadoId}
            onRecargarRegistro={onRecargarRegistro}
          />
        </TabPanel>
        {/* ⭐ TAB: COMPROBANTE DEL PROVEEDOR (PDF) */}
        <TabPanel header="📄 Comprobante Proveedor">
          <PdfComprobanteProveedorCard
            control={control}
            errors={errorsRHF}
            setValue={setValueRHF}
            watch={watchRHF}
            getValues={getValuesRHF}
            defaultValues={getValuesRHF()}
            ordenCompraId={defaultValues?.id}
            readOnly={readOnly}
          />
        </TabPanel>
        <TabPanel
          header="Impresión PDF"
          leftIcon="pi pi-file-pdf"
          disabled={!isEdit}
        >
          <VerImpresionOrdenCompraPDF
            ordenCompraId={defaultValues?.id}
            datosOrdenCompra={defaultValues}
            toast={toast}
            personalOptions={personalOptions}
            onPdfGenerated={handlePdfGenerated}
            onRecargarRegistro={onRecargarRegistro}
          />
        </TabPanel>
      </TabView>

      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 8,
          marginTop: 18,
        }}
      >
        <div style={{ flex: 1 }}>
          {isEdit && (
            <Button
              label="Aprobar"
              icon="pi pi-check"
              className="p-button-success"
              onClick={handleAprobarClick}
              disabled={
                readOnly ||
                loading ||
                !permisos.puedeEditar ||
                estaAprobado ||
                estaAnulado ||
                kardexGenerado
              }
              tooltip={
                estaAprobado
                  ? "La orden ya está aprobada"
                  : kardexGenerado
                    ? "La orden ya tiene kardex generado"
                    : estaAnulado
                      ? "No se puede aprobar una orden anulada"
                      : readOnly
                        ? "Modo solo lectura"
                        : !permisos.puedeEditar
                          ? "No tiene permisos para aprobar"
                          : "Aprobar orden de compra"
              }
            />
          )}
        </div>
        <div style={{ flex: 1 }}>
          {/* Botón Generar CxP */}
          {isEdit && (
            <Button
              label="Generar CxP"
              icon="pi pi-money-bill"
              className="p-button-success"
              onClick={handleGenerarCxPClick}
              disabled={
                !estaAprobado ||
                facturado
              }
              tooltip={
                !estaAprobado
                  ? "La orden debe estar APROBADA para generar CxP"
                  : facturado
                    ? "Ya tiene Cuenta por Pagar generada"
                    : "Generar Cuenta por Pagar y cambiar estado a FACTURADA"
              }
            />
          )}
        </div>
        <div style={{ flex: 1 }}>
          {isEdit && (
            <Button
              label="Generar Kardex"
              icon="pi pi-database"
              className="p-button-info"
              onClick={handleGenerarKardexClick}
              disabled={
                readOnly ||
                loading ||
                !permisos.puedeEditar ||
                (!estaAprobado && !estaParticionado && !estaFacturado) ||
                estaAnulado
              }
              tooltip={
                estaAnulado
                  ? "No se puede generar kardex en orden anulada"
                  : !estaAprobado && !estaParticionado && !estaFacturado
                    ? "Solo se puede generar kardex en órdenes APROBADAS, PARTICIONADAS o FACTURADAS"
                    : kardexGenerado
                      ? "Regenerar kardex (eliminar y crear nuevo movimiento)"
                      : readOnly
                        ? "Modo solo lectura"
                        : !permisos.puedeEditar
                          ? "No tiene permisos para generar kardex"
                          : "Generar movimiento de almacén y kardex"
              }
            />
          )}
        </div>



        <div style={{ flex: 1 }}>
          {isEdit && (
            <Button
              label="Anular"
              icon="pi pi-ban"
              className="p-button-danger"
              onClick={handleAnularClick}
              disabled={
                readOnly || loading || !permisos.puedeEliminar || estaAnulado
              }
              tooltip={
                estaAnulado
                  ? "La orden ya está anulada"
                  : readOnly
                    ? "Modo solo lectura"
                    : !permisos.puedeEliminar
                      ? "No tiene permisos para anular"
                      : "Anular orden de compra"
              }
            />
          )}
        </div>

        <div style={{ flex: 1 }}>
          {/* Botón Reactivar Documento - Visible si está APROBADA o FACTURADA */}
          {(estaAprobado || estaFacturado) && isEdit && (
            <Button
              label="Reactivar"
              icon="pi pi-replay"
              className="p-button-warning"
              onClick={handleReactivarClick}
              disabled={readOnly || loading || estaAnulado}
              tooltip={
                estaAnulado
                  ? "No se puede reactivar un documento anulado"
                  : readOnly
                    ? "Modo solo lectura"
                    : !permisos.puedeEditar
                      ? "No tiene permisos para reactivar"
                      : "Reactivar documento a estado PENDIENTE (elimina kardex, CxP sin pagos y asientos contables)"
              }
            />
          )}
        </div>

        <div style={{ flex: 1 }}>
          {/* Componente genérico de asientos contables */}
          {isEdit && defaultValues?.id && (
            <AsientoContableManager
              documentoId={defaultValues.id}
              documentoTipo="OrdenCompra"
              empresaId={empresaId}
              periodoContableId={periodoContableId}
              showAsButton={true}
              onBeforeGenerate={handleBeforeGenerateAsiento}
              submodulosSinRegeneracion={[SUBMODULO_ORIGEN.RENDICION_GASTOS]}
            />
          )}
        </div>
        <div style={{ flex: 1 }}>
          <BotonDescargarPDFSunat
            empresaId={empresaId}
            rucEmisorReceptor={proveedores.find(p => Number(p.id) === Number(proveedorId))?.numeroDocumento}
            tipoDocCodigo={tiposDocumento.find(td => Number(td.id) === Number(tipoDocumentoFinalId))?.codigoSunat}
            serie={numSerieDocFinal}
            numero={numCorreDocFinal}
            fechaEmision={fechaFacturacion || fechaDocumento}
            entityId={defaultValues?.id}
            moduloDestino="orden-compra"
            onPDFDescargado={(pdfUrl) => {
              setUrlDocumentoRef(pdfUrl);
              setValueRHF("urlDocumentoRef", pdfUrl);              
              toast.current?.show({
                severity: 'success',
                summary: 'Éxito',
                detail: 'PDF descargado exitosamente desde SUNAT',
                life: 3000
              });
            }}
            onError={(mensaje) => {
              toast.current?.show({
                severity: 'error',
                summary: 'Error',
                detail: mensaje,
                life: 5000
              });
            }}
            disabled={!isEdit || !defaultValues?.id || !proveedorId || !numSerieDocFinal || !numCorreDocFinal}
            tooltip={
              !isEdit
                ? "Guarda primero el documento"
                : !defaultValues?.id
                  ? "Guarda el documento primero"
                  : !proveedorId
                    ? "Selecciona un proveedor"
                    : !numSerieDocFinal || !numCorreDocFinal
                      ? "Completa los datos del comprobante del proveedor"
                      : "Descargar PDF del comprobante desde SUNAT"
            }
          />
        </div>
        <div style={{ flex: 1 }}>
          <Button
            label="Cancelar"
            icon="pi pi-times"
            className="p-button-secondary"
            onClick={onCancel}
            disabled={loading}
          />
        </div>
        <div style={{ flex: 1 }}>
          <Button
            label="Guardar"
            icon="pi pi-save"
            onClick={handleSubmit}
            disabled={readOnly || loading || !puedeEditar}
            tooltip={
              readOnly
                ? "Modo solo lectura"
                : !puedeEditar
                  ? "No se puede editar"
                  : ""
            }
          />
        </div>
      </div>
    </div>
  );
}
