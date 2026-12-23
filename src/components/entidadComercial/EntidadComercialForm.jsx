/**
 * EntidadComercialForm.jsx
 *
 * Formulario modular para crear y editar entidades comerciales.
 * Implementa React Hook Form con validaciones Yup y navegación por Cards modulares.
 * Sigue el patrón profesional ERP Megui con componentes reutilizables.
 *
 * @author ERP Megui
 * @version 2.0.0
 */

import React, { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { Toast } from "primereact/toast";
import { ProgressSpinner } from "primereact/progressspinner";
import { Toolbar } from "primereact/toolbar";
import { Button } from "primereact/button";
import { ButtonGroup } from "primereact/buttongroup";
import { Tag } from "primereact/tag";
import { Dialog } from "primereact/dialog";
import { confirmDialog, ConfirmDialog } from "primereact/confirmdialog";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import DetalleComisionFidelizacionEntidad from "./DetalleComisionFidelizacionEntidad";
import {
  getEntidadesComerciales,
  getEntidadComercialPorId,
  crearEntidadComercial,
  actualizarEntidadComercial,
  getAgenciasEnvio,
  clonarEntidadAEmpresasSeleccionadas,
} from "../../api/entidadComercial";
import {
  crearDireccionEntidad,
  obtenerDireccionFiscalPorEntidad,
  actualizarDireccionEntidad,
} from "../../api/direccionEntidad";
import { getEmpresas, getEmpresaPorId } from "../../api/empresa";
import { getTiposDocIdentidad } from "../../api/tiposDocIdentidad";
import { getTiposEntidad } from "../../api/tipoEntidad";
import { getFormasPago } from "../../api/formaPago";
import { getAgrupacionesEntidad } from "../../api/agrupacionEntidad";
import { getVendedoresPorEmpresa } from "../../api/personal";
import { getMonedas } from "../../api/moneda";
import { getUbigeos } from "../../api/ubigeo";
import { consultarSunatRucFull } from "../../api/consultaExterna";
// Importar componentes de cards
import DatosGeneralesEntidad from "./DatosGeneralesEntidad";
import DatosOperativosEntidad from "./DatosOperativosEntidad";
import DetalleContactosEntidad from "./DetalleContactosEntidad";
import DetalleDireccionesEntidad from "./DetalleDireccionesEntidad";
import DetalleVehiculosEntidad from "./DetalleVehiculosEntidad";
import DetallePreciosEntidad from "./DetallePreciosEntidad";
import DetallePlataformasRecepcion from "./DetallePlataformasRecepcion";
import DetalleLineasCreditoEntidad from "./DetalleLineasCreditoEntidad";
import DetalleCtasCteEntidad from "./DetalleCtasCteEntidad";
import { getDepartamentos } from "../../api/departamento";
import { getProvincias } from "../../api/provincia";
// ✅ AGREGAR ESTOS IMPORTS
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
// Esquema de validación básico para EntidadComercial
const validationSchema = yup.object().shape({
  // Solo validaciones básicas requeridas para el guardado principal
  empresaId: yup.number().required("La empresa es requerida"),
  tipoDocumentoId: yup.number().required("El tipo de documento es requerido"),
  tipoEntidadId: yup.number().required("El tipo de entidad es requerido"),
  formaPagoId: yup.number().required("La forma de pago es requerida"),
  numeroDocumento: yup
    .string()
    .required("El número de documento es requerido")
    .max(20, "Máximo 20 caracteres"),
  razonSocial: yup
    .string()
    .required("La razón social es requerida")
    .max(255, "Máximo 255 caracteres"),
  nombreComercial: yup.string().max(255, "Máximo 255 caracteres"),
  registroMtc: yup.string().nullable().max(30, "Máximo 30 caracteres"),
  agrupacionEntidadId: yup.number(),
  esCliente: yup.boolean(),
  esProveedor: yup.boolean(),
  esCorporativo: yup.boolean(),
  estado: yup.boolean(),
  estadoActivoSUNAT: yup.boolean(),
  condicionHabidoSUNAT: yup.boolean(),
  esAgenteRetencion: yup.boolean(),
  codigoErpFinanciero: yup.string().max(255, "Máximo 255 caracteres"),
  sujetoRetencion: yup.boolean(),
  exceptuadoRetencion: yup.boolean(),
  sujetoPercepcion: yup.boolean(),
});

const EntidadComercialForm = ({
  entidadComercial,
  empresaIdForzada = null,
  onGuardar,
  onCancelar,
  toast: toastProp,
  modoEdicion = false,
  readOnly = false,
  loading: loadingProp = false,
  permisos = {},
}) => {
  // Estados del componente
  const [loading, setLoading] = useState(false);
  const isLoading = loading || loadingProp; // Combinar ambos estados de loading
  const [activeCard, setActiveCard] = useState("datos-generales");
  const [datosGenerales, setDatosGenerales] = useState({});
  const [datosOperativos, setDatosOperativos] = useState({});
  // Estados para catálogos
  const [empresas, setEmpresas] = useState([]);
  const [empresaActual, setEmpresaActual] = useState(null);
  const [tiposDocumento, setTiposDocumento] = useState([]);
  const [tiposEntidad, setTiposEntidad] = useState([]);
  const [formasPago, setFormasPago] = useState([]);
  const [agrupaciones, setAgrupaciones] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [agenciasEnvio, setAgenciasEnvio] = useState([]);
  const [monedas, setMonedas] = useState([]);
  // ✅ AGREGAR ESTOS ESTADOS
  const [dialogClonarVisible, setDialogClonarVisible] = useState(false);
  const [empresasDisponibles, setEmpresasDisponibles] = useState([]);
  const [empresasSeleccionadas, setEmpresasSeleccionadas] = useState([]);
  const [loadingEmpresas, setLoadingEmpresas] = useState(false);
  const toast = toastProp || useRef(null);
  const direccionesRef = useRef(null);
  const contactosRef = useRef(null);
  const vehiculosRef = useRef(null);
  const lineasCreditoRef = useRef(null);
  const ctasCteRef = useRef(null);
  const comisionesFidelizacionRef = useRef(null);
  const preciosRef = useRef(null);
  const esEdicion = !!(entidadComercial && entidadComercial.id);
  const usuario = useAuthStore((state) => state.usuario);

  // Configuración del formulario principal (solo para datos básicos)
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    getValues,
  } = useForm({
    resolver: yupResolver(validationSchema),
    defaultValues: {
      empresaId: empresaIdForzada || 1, // Siempre MEGUI (id=1)
      tipoDocumentoId: null,
      tipoEntidadId: null,
      formaPagoId: null,
      vendedorId: null,
      agenciaEnvioId: null,
      agrupacionEntidadId: null,
      numeroDocumento: "",
      razonSocial: "",
      nombreComercial: "", // Cambiar de null a ""
      registroMtc: "",
      codigoErpFinanciero: "", // Cambiar de null a ""
      observaciones: "", // Cambiar de null a ""
      esCliente: false,
      esProveedor: false,
      esCorporativo: false,
      estado: true,
      estadoActivoSUNAT: false,
      condicionHabidoSUNAT: false,
      esAgenteRetencion: false,
      sujetoRetencion: false,
      exceptuadoRetencion: false,
      sujetoPercepcion: false,
      custodiaStock: false,
      controlLote: false,
      controlFechaVenc: false,
      controlFechaProd: false,
      controlFechaIngreso: false,
      controlSerie: false,
      controlEnvase: false,
    },
  });

  /**
   * Carga todos los catálogos necesarios para el formulario
   */
  const cargarCatalogos = async () => {
    try {
      const [
        empresasData,
        tiposDocData,
        tiposEntData,
        formasPagoData,
        agrupacionesData,
        monedasData,
      ] = await Promise.all([
        getEmpresas(),
        getTiposDocIdentidad(),
        getTiposEntidad(),
        getFormasPago(),
        getAgrupacionesEntidad(),
        getMonedas(),
      ]);
      setEmpresas(empresasData || []);
      setTiposDocumento(tiposDocData || []);
      setTiposEntidad(tiposEntData || []);
      setFormasPago(formasPagoData || []);
      setAgrupaciones(agrupacionesData || []);
      setMonedas(monedasData || []);
    } catch (error) {
      console.error(" Error al cargar catálogos:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "Error al cargar los catálogos necesarios",
        life: 3000,
      });
    }
  };
  // Forzar empresaId a MEGUI cuando es nueva entidad
  useEffect(() => {
    if (!entidadComercial && empresaIdForzada) {
      setValue("empresaId", empresaIdForzada);
    }
  }, [entidadComercial, empresaIdForzada, setValue]);
  // Cargar catálogos al montar el componente
  useEffect(() => {
    const cargarDatosIniciales = async () => {
      try {
        // Cargar catálogos básicos
        await cargarCatalogos();

        // Cargar agencias de envío
        const agencias = await getAgenciasEnvio();
        setAgenciasEnvio(agencias || []);
      } catch (error) {
        console.error("Error al cargar datos iniciales:", error);
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "Error al cargar los datos iniciales",
          life: 3000,
        });
      }
    };

    cargarDatosIniciales();
  }, []);

  // Cargar datos si es edición
  useEffect(() => {
    if (entidadComercial) {
      // Cargar datos generales
      const generales = {
        empresaId: entidadComercial.empresaId,
        tipoDocumentoId: entidadComercial.tipoDocumentoId,
        numeroDocumento: entidadComercial.numeroDocumento,
        tipoEntidadId: entidadComercial.tipoEntidadId,
        formaPagoId: entidadComercial.formaPagoId,
        razonSocial: entidadComercial.razonSocial,
        nombreComercial: entidadComercial.nombreComercial,
        registroMtc: entidadComercial.registroMtc || "",
        agrupacionEntidadId: entidadComercial.agrupacionEntidadId,
        esCliente: entidadComercial.esCliente,
        esProveedor: entidadComercial.esProveedor,
        esCorporativo: entidadComercial.esCorporativo,
        estado: entidadComercial.estado,
        estadoActivoSUNAT: entidadComercial.estadoActivoSUNAT,
        condicionHabidoSUNAT: entidadComercial.condicionHabidoSUNAT,
        esAgenteRetencion: entidadComercial.esAgenteRetencion,
        codigoErpFinanciero: entidadComercial.codigoErpFinanciero,
        sujetoRetencion: entidadComercial.sujetoRetencion,
        exceptuadoRetencion: Boolean(entidadComercial.exceptuadoRetencion),
        sujetoPercepcion: entidadComercial.sujetoPercepcion,
      };
      setDatosGenerales(generales);

      // Cargar datos operativos
      const operativos = {
        vendedorId: entidadComercial.vendedorId,
        agenciaEnvioId: entidadComercial.agenciaEnvioId,
        observaciones: entidadComercial.observaciones,
        custodiaStock: entidadComercial.custodiaStock,
        controlLote: entidadComercial.controlLote,
        controlFechaVenc: entidadComercial.controlFechaVenc,
        controlFechaProd: entidadComercial.controlFechaProd,
        controlFechaIngreso: entidadComercial.controlFechaIngreso,
        controlSerie: entidadComercial.controlSerie,
        controlEnvase: entidadComercial.controlEnvase,
      };
      setDatosOperativos(operativos);

      // Cargar vendedores filtrados por empresa en modo edición
      if (entidadComercial.empresaId) {
        getVendedoresPorEmpresa(Number(entidadComercial.empresaId))
          .then((vendedoresData) => {
            setVendedores(vendedoresData || []);
          })
          .catch((error) => {
            console.error("Error al cargar vendedores en modo edición:", error);
            setVendedores([]);
          });
      }

      // AGREGAR DENTRO DEL useEffect QUE CARGA entidadComercial:
      // Cargar información completa de la empresa
      if (entidadComercial.empresaId) {
        getEmpresaPorId(Number(entidadComercial.empresaId))
          .then((empresaData) => {
            setEmpresaActual(empresaData);
          })
          .catch((error) => {
            console.error("Error al cargar empresa:", error);
          });
      }

      // IMPORTANTE: Convertir a números para que coincidan con las opciones
      setValue("empresaId", Number(entidadComercial.empresaId));
      setValue("tipoDocumentoId", Number(entidadComercial.tipoDocumentoId));
      setValue("tipoEntidadId", Number(entidadComercial.tipoEntidadId));
      setValue(
        "formaPagoId",
        entidadComercial.formaPagoId
          ? Number(entidadComercial.formaPagoId)
          : null,
      );
      setValue(
        "vendedorId",
        entidadComercial.vendedorId
          ? Number(entidadComercial.vendedorId)
          : null,
      );
      setValue(
        "agenciaEnvioId",
        entidadComercial.agenciaEnvioId
          ? Number(entidadComercial.agenciaEnvioId)
          : null,
      );
      setValue(
        "agrupacionEntidadId",
        entidadComercial.agrupacionEntidadId
          ? Number(entidadComercial.agrupacionEntidadId)
          : null,
      );
      setValue("numeroDocumento", entidadComercial.numeroDocumento || "");
      setValue("razonSocial", entidadComercial.razonSocial || "");
      setValue("nombreComercial", entidadComercial.nombreComercial || "");
      setValue("registroMtc", entidadComercial.registroMtc || "");
      setValue(
        "codigoErpFinanciero",
        entidadComercial.codigoErpFinanciero || "",
      );
      setValue("observaciones", entidadComercial.observaciones || "");
      setValue("esCliente", entidadComercial.esCliente);
      setValue("esProveedor", entidadComercial.esProveedor);
      setValue("esCorporativo", entidadComercial.esCorporativo);
      setValue("estado", entidadComercial.estado);
      setValue("estadoActivoSUNAT", entidadComercial.estadoActivoSUNAT);
      setValue("condicionHabidoSUNAT", entidadComercial.condicionHabidoSUNAT);
      setValue("esAgenteRetencion", entidadComercial.esAgenteRetencion);
      setValue("sujetoRetencion", entidadComercial.sujetoRetencion);
      setValue("exceptuadoRetencion", Boolean(entidadComercial.exceptuadoRetencion));
      setValue("sujetoPercepcion", entidadComercial.sujetoPercepcion);
      setValue("custodiaStock", entidadComercial.custodiaStock);
      setValue("controlLote", entidadComercial.controlLote);
      setValue("controlFechaVenc", entidadComercial.controlFechaVenc);
      setValue("controlFechaProd", entidadComercial.controlFechaProd);
      setValue("controlFechaIngreso", entidadComercial.controlFechaIngreso);
      setValue("controlSerie", entidadComercial.controlSerie);
      setValue("controlEnvase", entidadComercial.controlEnvase);
    }
  }, [entidadComercial, setValue]);

  /**
   * Maneja el cambio de datos generales
   */
  const handleDatosGeneralesChange = async (datos) => {
    setDatosGenerales(datos);

    // Actualizar campos principales del formulario
    setValue("empresaId", datos.empresaId);
    setValue("tipoDocumentoId", datos.tipoDocumentoId);
    setValue("tipoEntidadId", datos.tipoEntidadId);
    setValue("numeroDocumento", datos.numeroDocumento);
    setValue("razonSocial", datos.razonSocial);
    setValue("nombreComercial", datos.nombreComercial);
    setValue("formaPagoId", datos.formaPagoId);
    setValue("agrupacionEntidadId", datos.agrupacionEntidadId);
    setValue("esCliente", datos.esCliente);
    setValue("esProveedor", datos.esProveedor);
    setValue("esCorporativo", datos.esCorporativo);
    setValue("estado", datos.estado);
    setValue("codigoErpFinanciero", datos.codigoErpFinanciero);
    setValue("sujetoRetencion", datos.sujetoRetencion);
    setValue("exceptuadoRetencion", Boolean(datos.exceptuadoRetencion));
    setValue("sujetoPercepcion", datos.sujetoPercepcion);
    setValue("estadoActivoSUNAT", datos.estadoActivoSUNAT);
    setValue("condicionHabidoSUNAT", datos.condicionHabidoSUNAT);
    setValue("esAgenteRetencion", datos.esAgenteRetencion);
    // Manejar dirección fiscal automática de SUNAT
    if (datos.direccionFiscalAutomatica) {
      try {
        // Buscar si existe una dirección fiscal para la entidad comercial
        const direccionFiscalExistente = await obtenerDireccionFiscalPorEntidad(
          Number(entidadComercial.id),
        );

        if (direccionFiscalExistente) {
          // Actualizar la dirección fiscal existente
          const resultadoActualizacion = await actualizarDireccionEntidad(
            direccionFiscalExistente.id,
            datos.direccionFiscalAutomatica,
          );
        } else {
          const datosNuevaDireccion = {
            ...datos.direccionFiscalAutomatica,
            entidadComercialId: Number(entidadComercial.id),
          };

          // Crear la dirección fiscal directamente en la base de datos
          const resultadoCreacion =
            await crearDireccionEntidad(datosNuevaDireccion);
        }

        // Notificar al componente de direcciones que recargue
        direccionesRef.current?.recargar();

        // Mostrar notificación al usuario
        toast.current?.show({
          severity: "info",
          summary: "Dirección Fiscal",
          detail: "Dirección fiscal agregada automáticamente desde datos SUNAT",
          life: 4000,
        });
      } catch (error) {
        console.error(
          "❌ [FRONTEND] Error al procesar dirección fiscal automática:",
          error,
        );
        toast.current?.show({
          severity: "warn",
          summary: "Advertencia",
          detail: "No se pudo crear la dirección fiscal automáticamente",
          life: 4000,
        });
      }
    }
  };

  /**
   * Maneja el cambio de datos operativos
   */
  const handleDatosOperativosChange = (datos) => {
    setDatosOperativos(datos);
  };

  /**
   * Maneja el cambio de card activo y carga los datos correspondientes
   */
  const handleCardChange = (cardName) => {
    setActiveCard(cardName);

    // No intentamos cargar datos aquí porque los componentes no están montados aún
    // Los datos se cargarán en useEffect después del montaje
  };

  // Efecto para recargar datos cuando cambia el card activo
  useEffect(() => {
    // Cargar datos del componente correspondiente después de que se monte
    switch (activeCard) {
      case "contactos":
        contactosRef.current?.recargar();
        break;
      case "direcciones":
        direccionesRef.current?.recargar();
        break;
      case "precios":
        preciosRef.current?.recargar();
        break;
      case "vehiculos":
        vehiculosRef.current?.recargar();
        break;
      case "lineas-credito":
        lineasCreditoRef.current?.recargar();
        break;
      case "ctas-cte":
        ctasCteRef.current?.recargar();
        break;
      default:
        // Para datos-generales y datos-operativos no necesitamos cargar datos adicionales
        break;
    }
  }, [activeCard]); // Se ejecuta cada vez que cambia activeCard

  /**
   * Maneja el guardado de la entidad comercial
   */
  const onSubmit = async (data) => {
    try {
      setLoading(true);

      // Normalización de datos nativos de EntidadComercial únicamente
      const entidadNormalizada = {
        empresaId: Number(data.empresaId),
        tipoDocumentoId: Number(data.tipoDocumentoId),
        tipoEntidadId: Number(data.tipoEntidadId),
        formaPagoId: data.formaPagoId ? Number(data.formaPagoId) : null,
        agrupacionEntidadId: data.agrupacionEntidadId
          ? Number(data.agrupacionEntidadId)
          : null,
        vendedorId: data.vendedorId ? Number(data.vendedorId) : null,
        agenciaEnvioId: data.agenciaEnvioId
          ? Number(data.agenciaEnvioId)
          : null,
        numeroDocumento: data.numeroDocumento?.trim().toUpperCase(),
        razonSocial: data.razonSocial?.trim().toUpperCase(),
        nombreComercial: data.nombreComercial?.trim().toUpperCase() || null,
        registroMtc: data.registroMtc?.trim().toUpperCase() || null,
        codigoErpFinanciero:
          data.codigoErpFinanciero?.trim().toUpperCase() || null,
        observaciones: data.observaciones?.trim().toUpperCase() || null,
        esCliente: Boolean(data.esCliente),
        esProveedor: Boolean(data.esProveedor),
        esCorporativo: Boolean(data.esCorporativo),
        estado:
          data.estado !== undefined && data.estado !== null
            ? Boolean(data.estado)
            : true,
        estadoActivoSUNAT: Boolean(data.estadoActivoSUNAT),
        condicionHabidoSUNAT: Boolean(data.condicionHabidoSUNAT),
        esAgenteRetencion: Boolean(data.esAgenteRetencion),
        custodiaStock: Boolean(data.custodiaStock),
        controlLote: Boolean(data.controlLote),
        controlFechaVenc: Boolean(data.controlFechaVenc),
        controlFechaProd: Boolean(data.controlFechaProd),
        controlFechaIngreso: Boolean(data.controlFechaIngreso),
        controlSerie: Boolean(data.controlSerie),
        controlEnvase: Boolean(data.controlEnvase),
        sujetoRetencion: Boolean(data.sujetoRetencion),
        exceptuadoRetencion: Boolean(data.exceptuadoRetencion),
        sujetoPercepcion: Boolean(data.sujetoPercepcion),
      };
      let resultado;
      if (esEdicion) {
        // Actualizar entidad existente
        // Agregar campos de auditoría para actualización
        const datosActualizacion = {
          ...entidadNormalizada,
          // Si creadoEn o creadoPor son null/vacíos, asignarlos ahora
          creadoEn: entidadComercial.creadoEn || new Date(),
          creadoPor:
            entidadComercial.creadoPor ||
            (usuario?.personalId ? Number(usuario.personalId) : null),
          // Siempre actualizar estos campos
          actualizadoEn: new Date(),
          actualizadoPor: usuario?.personalId
            ? Number(usuario.personalId)
            : null,
        };

        resultado = await actualizarEntidadComercial(
          entidadComercial.id,
          datosActualizacion,
        );

        toast.current?.show({
          severity: "success",
          summary: "Éxito",
          detail: "Entidad comercial actualizada correctamente",
          life: 3000,
        });

        if (onGuardar) {
          onGuardar(resultado);
        }
      } else {
        // Crear nueva entidad
        // Agregar campos de auditoría para creación
        const datosCreacion = {
          ...entidadNormalizada,
          creadoEn: new Date(),
          creadoPor: usuario?.personalId ? Number(usuario.personalId) : null,
          actualizadoEn: new Date(),
          actualizadoPor: usuario?.personalId
            ? Number(usuario.personalId)
            : null,
        };

        resultado = await crearEntidadComercial(datosCreacion);

        toast.current?.show({
          severity: "success",
          summary: "Éxito",
          detail: "Entidad comercial creada correctamente",
          life: 3000,
        });

        // Crear dirección fiscal automáticamente si es RUC
        if (
          resultado?.id &&
          Number(data.tipoDocumentoId) === 2 &&
          data.numeroDocumento
        ) {
          crearDireccionFiscalAutomatica(resultado.id, data.numeroDocumento);
        }
        if (onGuardar) {
          onGuardar(resultado);
        }
      }
    } catch (error) {
      console.error("Error al guardar entidad comercial:", error);

      // Detectar error 409 (conflicto - entidad duplicada)
      const status = error.response?.status || error.status;
      const mensaje =
        error.response?.data?.message ||
        error.message ||
        "Error al guardar la entidad comercial";

      if (status === 409) {
        // Error de conflicto - mostrar toast warning (anaranjado)
        toast.current?.show({
          severity: "warn",
          summary: "Entidad Duplicada",
          detail: mensaje,
          life: 5000,
        });
      } else {
        // Otros errores - mostrar toast error (rojo)
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: mensaje,
          life: 3000,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  /**
   * Crea automáticamente la dirección fiscal desde SUNAT para una entidad recién creada
   * @param {number} entidadId - ID de la entidad recién creada
   * @param {string} ruc - Número de RUC
   */
  const crearDireccionFiscalAutomatica = async (entidadId, ruc) => {
    try {
      // 1. Consultar datos de SUNAT
      const datosSunat = await consultarSunatRucFull(ruc);

      // Verificar que tenga dirección y ubigeo
      if (!datosSunat.direccion || !datosSunat.ubigeo) {
        console.warn("SUNAT no devolvió dirección o ubigeo");
        return;
      }

      // 2. Buscar ubigeo por código SUNAT
      const ubigeos = await getUbigeos();
      const ubigeoEncontrado = ubigeos.find(
        (u) => u.codigo === datosSunat.ubigeo,
      );

      if (!ubigeoEncontrado) {
        throw new Error(
          `No se encontró el ubigeo con código: ${datosSunat.ubigeo}`,
        );
      }

      // 3. Buscar departamento y provincia para construir direccionArmada
      const [departamentos, provincias] = await Promise.all([
        getDepartamentos(),
        getProvincias(),
      ]);

      const departamento = departamentos.find(
        (d) => Number(d.id) === Number(ubigeoEncontrado.departamentoId),
      );
      const provincia = provincias.find(
        (p) => Number(p.id) === Number(ubigeoEncontrado.provinciaId),
      );

      if (!departamento || !provincia) {
        throw new Error(
          "No se encontraron datos completos de ubicación geográfica",
        );
      }

      // 4. Construir direccionArmada
      const direccionArmada = [
        datosSunat.direccion,
        ubigeoEncontrado.nombreDistrito || "",
        departamento.nombre,
        provincia.nombre,
      ]
        .filter(Boolean)
        .join(", ");

      // 5. Preparar datos para la dirección fiscal
      const datosDireccionFiscal = {
        entidadComercialId: Number(entidadId),
        direccion: datosSunat.direccion,
        direccionArmada: direccionArmada,
        ubigeoId: Number(ubigeoEncontrado.id),
        fiscal: true,
        almacenPrincipal: false,
        activo: true,
      };

      // 6. Crear la dirección en la base de datos
      await crearDireccionEntidad(datosDireccionFiscal);

      // 7. Mostrar notificación de éxito
      toast.current?.show({
        severity: "success",
        summary: "Dirección Fiscal Creada",
        detail: "Dirección fiscal agregada automáticamente desde SUNAT",
        life: 4000,
      });
    } catch (error) {
      console.error("Error creando dirección fiscal automática:", error);
      toast.current?.show({
        severity: "warn",
        summary: "Dirección Fiscal",
        detail: `No se pudo crear la dirección fiscal automáticamente: ${error.message}`,
        life: 6000,
      });
    }
  };

  /**
   * Maneja la clonación de la entidad comercial a todas las empresas
   */
  // ✅ REEMPLAZAR LA FUNCIÓN EXISTENTE
  const handleClonarAEmpresas = async () => {
    // Abrir el dialog y cargar empresas
    await cargarEmpresasDisponibles();
    setDialogClonarVisible(true);
  };

  // ✅ AGREGAR ESTA NUEVA FUNCIÓN
  const ejecutarClonacion = async () => {
    if (empresasSeleccionadas.length === 0) {
      toast.current.show({
        severity: "warn",
        summary: "Advertencia",
        detail: "Debe seleccionar al menos una empresa",
        life: 3000,
      });
      return;
    }

    // Confirmación antes de clonar
    confirmDialog({
      message: `¿Está seguro de clonar esta entidad a ${empresasSeleccionadas.length} empresa(s)?`,
      header: "Confirmar Clonación",
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Sí, Clonar",
      rejectLabel: "Cancelar",
      accept: async () => {
        try {
          setLoading(true);

          // Usar la API existente del proyecto
          const resultado = await clonarEntidadAEmpresasSeleccionadas(
            entidadComercial.id,
            empresasSeleccionadas.map((emp) => emp.id),
          );

          // Cerrar dialog
          setDialogClonarVisible(false);

          // Mostrar resultado
          toast.current.show({
            severity: "success",
            summary: "Clonación Exitosa",
            detail: `Entidad clonada exitosamente a ${empresasSeleccionadas.length} empresa(s)`,
            life: 5000,
          });

          // Limpiar selección
          setEmpresasSeleccionadas([]);
        } catch (error) {
          console.error("Error al clonar entidad:", error);
          toast.current.show({
            severity: "error",
            summary: "Error",
            detail:
              error.response?.data?.message ||
              error.message ||
              "Error al clonar la entidad",
            life: 5000,
          });
        } finally {
          setLoading(false);
        }
      },
    });
  };

  if (loading && !esEdicion) {
    return (
      <div
        className="flex justify-content-center align-items-center"
        style={{ height: "400px" }}
      >
        <ProgressSpinner />
      </div>
    );
  }

  // ✅ AGREGAR ESTA FUNCIÓN
  const cargarEmpresasDisponibles = async () => {
    try {
      setLoadingEmpresas(true);

      // Obtener todas las empresas usando la API existente
      const empresas = await getEmpresas();

      // Filtrar empresas activas y excluir la empresa actual
      const empresasFiltradas = empresas.filter(
        (emp) => !emp.cesado && emp.id !== entidadComercial?.empresaId,
      );

      // Ordenar alfabéticamente por razón social
      empresasFiltradas.sort((a, b) =>
        a.razonSocial.localeCompare(b.razonSocial),
      );

      setEmpresasDisponibles(empresasFiltradas);

      // Por defecto, seleccionar todas las empresas
      setEmpresasSeleccionadas(empresasFiltradas);
    } catch (error) {
      console.error("Error al cargar empresas:", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudieron cargar las empresas disponibles",
        life: 3000,
      });
    } finally {
      setLoadingEmpresas(false);
    }
  };

  return (
    <div className="entidad-comercial-form">
      {/* Mostrar Razón Social con Tag de PrimeReact */}
      <div className="flex justify-content-center mb-4">
        <Tag
          value={datosGenerales.razonSocial || "Nueva Entidad Comercial"}
          severity={esEdicion ? "info" : "success"}
          style={{
            fontSize: "1.1rem",
            padding: "0.75rem 1.25rem",
            textTransform: "uppercase",
            fontWeight: "bold",
            textAlign: "center",
            width: "100%",
          }}
        />
      </div>

      {/* Sistema de navegación con botones de iconos */}
      <Toolbar
        className="mb-4"
        center={
          <ButtonGroup>
            <Button
              icon="pi pi-user"
              tooltip="Datos Generales - Información básica de la entidad"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "datos-generales"
                  ? "p-button-primary"
                  : "p-button-outlined"
              }
              onClick={() => handleCardChange("datos-generales")}
              type="button"
            />
            <Button
              icon="pi pi-cog"
              tooltip="Datos Operativos - Vendedores, agencias y controles"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "datos-operativos"
                  ? "p-button-success"
                  : "p-button-outlined"
              }
              onClick={() => handleCardChange("datos-operativos")}
              type="button"
            />
            <Button
              icon="pi pi-map-marker"
              tooltip="Direcciones - Ubicaciones y direcciones"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "direcciones"
                  ? "p-button-warning"
                  : "p-button-outlined"
              }
              onClick={() => handleCardChange("direcciones")}
              type="button"
            />
            <Button
              icon="pi pi-phone"
              tooltip="Contactos - Personas de contacto de la entidad"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "contactos"
                  ? "p-button-info"
                  : "p-button-outlined"
              }
              onClick={() => handleCardChange("contactos")}
              type="button"
            />

            <Button
              icon="pi pi-dollar"
              tooltip="Precios - Lista de precios especiales"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "precios" ? "p-button-help" : "p-button-outlined"
              }
              onClick={() => handleCardChange("precios")}
              type="button"
            />
            <Button
              icon="pi pi-car"
              tooltip="Vehículos - Flota de vehículos de la entidad"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "vehiculos"
                  ? "p-button-secondary"
                  : "p-button-outlined"
              }
              onClick={() => handleCardChange("vehiculos")}
              type="button"
            />
            <Button
              icon="pi pi-credit-card"
              tooltip="Líneas de Crédito - Líneas de crédito de la entidad"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "lineas-credito"
                  ? "p-button-danger"
                  : "p-button-outlined"
              }
              onClick={() => handleCardChange("lineas-credito")}
              type="button"
            />
            <Button
              icon="pi pi-wallet"
              tooltip="Cuentas Corrientes - Cuentas bancarias de la entidad"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "ctas-cte"
                  ? "p-button-help"
                  : "p-button-outlined"
              }
              onClick={() => handleCardChange("ctas-cte")}
              type="button"
            />
            <Button
              icon="pi pi-money-bill"
              tooltip="Comisiones Fidelización - Comisiones por personal"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "comisiones-fidelizacion"
                  ? "p-button-success"
                  : "p-button-outlined"
              }
              onClick={() => handleCardChange("comisiones-fidelizacion")}
              type="button"
            />
            <Button
              icon="pi pi-map-marker"
              tooltip="Plataformas de Recepción - Plataformas de recepción de pesca"
              tooltipOptions={{ position: "bottom" }}
              className={
                activeCard === "plataformas-recepcion"
                  ? "p-button-warning"
                  : "p-button-outlined"
              }
              onClick={() => handleCardChange("plataformas-recepcion")}
              type="button"
            />
          </ButtonGroup>
        }
      />
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Contenido de los cards */}
        {activeCard === "datos-generales" && (
          <DatosGeneralesEntidad
            control={control}
            errors={errors}
            empresas={empresas}
            tiposDocumento={tiposDocumento}
            tiposEntidad={tiposEntidad}
            formasPago={formasPago}
            agrupaciones={agrupaciones}
            entidadComercialId={entidadComercial?.id}
            onDatosGeneralesChange={handleDatosGeneralesChange}
            setValue={setValue}
            getValues={getValues}
            toast={toast}
            readOnly={readOnly}
            loading={loading}
          />
        )}

        {activeCard === "datos-operativos" && (
          <DatosOperativosEntidad
            control={control}
            errors={errors}
            entidadComercialId={entidadComercial?.id}
            datosOperativos={datosOperativos}
            onDatosOperativosChange={handleDatosOperativosChange}
            vendedores={vendedores}
            agenciasEnvio={agenciasEnvio}
            readOnly={readOnly}
          />
        )}

        {activeCard === "contactos" && (
          <DetalleContactosEntidad
            entidadComercialId={entidadComercial?.id}
            ref={contactosRef}
            readOnly={readOnly}
            permisos={permisos}
          />
        )}

        {activeCard === "direcciones" && (
          <DetalleDireccionesEntidad
            entidadComercialId={entidadComercial?.id}
            ref={direccionesRef}
            readOnly={readOnly}
            permisos={permisos}
          />
        )}

        {activeCard === "precios" && (
          <DetallePreciosEntidad
            entidadComercialId={entidadComercial?.id}
            empresaId={entidadComercial?.empresaId}
            empresaEntidadComercialId={empresaActual?.entidadComercialId}
            monedas={monedas}
            ref={preciosRef}
            readOnly={readOnly}
            permisos={permisos}
          />
        )}

        {activeCard === "vehiculos" && (
          <DetalleVehiculosEntidad
            entidadComercialId={entidadComercial?.id}
            entidadComercial={entidadComercial}
            ref={vehiculosRef}
            readOnly={readOnly}
            permisos={permisos}
          />
        )}

        {activeCard === "lineas-credito" && (
          <DetalleLineasCreditoEntidad
            entidadComercialId={entidadComercial?.id}
            monedas={monedas}
            ref={lineasCreditoRef}
            readOnly={readOnly}
            permisos={permisos}
          />
        )}

        {activeCard === "ctas-cte" && (
          <DetalleCtasCteEntidad
            entidadComercialId={entidadComercial?.id}
            ref={ctasCteRef}
            readOnly={readOnly}
            permisos={permisos}
          />
        )}
        {activeCard === "comisiones-fidelizacion" && (
          <DetalleComisionFidelizacionEntidad
            entidadComercialFidelizacionId={entidadComercial?.id}
            entidadComercial={entidadComercial}
            ref={comisionesFidelizacionRef}
            readOnly={readOnly}
            permisos={permisos}
          />
        )}

        {activeCard === "plataformas-recepcion" && (
          <DetallePlataformasRecepcion
            entidadComercialId={entidadComercial?.id}
            readOnly={readOnly}
            permisos={permisos}
          />
        )}
        {/* Botones de acción */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 10,
            marginBottom: 10,
            marginTop: 10,
          }}
        >
          {/* Botones principales - lado derecho */}
          <div
            style={{
              display: "flex",
              gap: 10,
              flexDirection: window.innerWidth < 768 ? "column" : "row",
            }}
          >
            <Button
              type="button"
              label="Cancelar"
              icon="pi pi-times"
              className="p-button-warning"
              severity="warning"
              onClick={() => {
                onCancelar();
              }}
              disabled={loading}
              raised
              size="small"
              outlined
            />
            <Button
              type="button"
              label={modoEdicion ? "Actualizar" : "Guardar"}
              icon="pi pi-save"
              className="p-button-success"
              severity="success"
              onClick={handleSubmit(onSubmit)}
              loading={loading}
              disabled={
                readOnly ||
                loading ||
                (modoEdicion && !permisos.puedeEditar) ||
                (!modoEdicion && !permisos.puedeCrear)
              }
              raised
              size="small"
              outlined
            />
          </div>
        </div>
      </form>

      {/* ✅ AGREGAR ESTE DIALOG COMPLETO */}
      <Dialog
        header="Seleccionar Empresas para Clonar"
        visible={dialogClonarVisible}
        style={{ width: "70vw" }}
        breakpoints={{ "960px": "90vw", "640px": "95vw" }}
        onHide={() => setDialogClonarVisible(false)}
        modal
        draggable={false}
      >
        <div className="mb-3">
          <p className="text-sm text-gray-600">
            <strong>Entidad:</strong>{" "}
            {entidadComercial?.razonSocial || entidadComercial?.nombreComercial}
            {entidadComercial?.id && ` (ID: ${entidadComercial.id})`}
          </p>
          <p className="text-sm text-gray-600 mt-2">
            Seleccione las empresas a las cuales desea clonar esta entidad con
            todos sus datos relacionados.
          </p>
        </div>

        {loadingEmpresas ? (
          <div
            className="flex justify-content-center align-items-center"
            style={{ minHeight: "200px" }}
          >
            <i
              className="pi pi-spin pi-spinner"
              style={{ fontSize: "2rem" }}
            ></i>
          </div>
        ) : (
          <DataTable
            value={empresasDisponibles}
            selection={empresasSeleccionadas}
            onSelectionChange={(e) => setEmpresasSeleccionadas(e.value)}
            dataKey="id"
            selectionMode="checkbox"
            paginator
            rows={10}
            rowsPerPageOptions={[5, 10, 25, 50]}
            filterDisplay="row"
            emptyMessage="No hay empresas disponibles"
            responsiveLayout="scroll"
            className="datatable-responsive"
          >
            <Column
              selectionMode="multiple"
              headerStyle={{ width: "3rem" }}
              exportable={false}
            />
            <Column
              field="razonSocial"
              header="Razón Social"
              sortable
              filter
              filterPlaceholder="Buscar por razón social"
              style={{ minWidth: "250px" }}
            />
            <Column
              field="ruc"
              header="RUC"
              sortable
              filter
              filterPlaceholder="Buscar por RUC"
              style={{ minWidth: "120px" }}
            />
            <Column
              field="nombreComercial"
              header="Nombre Comercial"
              sortable
              filter
              filterPlaceholder="Buscar por nombre"
              style={{ minWidth: "200px" }}
            />
          </DataTable>
        )}

        <div className="flex justify-content-between align-items-center mt-4 pt-3 border-top-1 border-gray-300">
          <div className="flex align-items-center gap-2">
            <i className="pi pi-info-circle text-blue-500"></i>
            <span className="text-sm font-semibold text-blue-600">
              {empresasSeleccionadas.length} de {empresasDisponibles.length}{" "}
              empresas seleccionadas
            </span>
          </div>
          <div className="flex gap-2">
            <Button
              label="Cancelar"
              icon="pi pi-times"
              onClick={() => setDialogClonarVisible(false)}
              className="p-button-text p-button-secondary"
              disabled={loading}
            />
            <Button
              label="Clonar Entidad"
              icon="pi pi-clone"
              onClick={ejecutarClonacion}
              disabled={empresasSeleccionadas.length === 0 || loading}
              loading={loading}
              severity="info"
            />
          </div>
        </div>
      </Dialog>
      <ConfirmDialog />
    </div>
  );
};

export default EntidadComercialForm;
