// src/components/empresas/EmpresaForm.jsx
// Formulario modular y reutilizable para alta y edición de empresas en el ERP Megui.
// Usa react-hook-form y Yup para validación profesional y desacoplada.
// Cumple SRP y puede integrarse en cualquier modal/dialog.
// Documentado en español técnico.

import React, { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as Yup from "yup";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { Dropdown } from "primereact/dropdown";
import { useState } from "react";
import { getPersonal } from "../../api/personal";
import { getEntidadesComerciales } from "../../api/entidadComercial";
import { getMonedas } from "../../api/moneda";
import { Checkbox } from "primereact/checkbox";
import { Button } from "primereact/button";
import { FileUpload } from "primereact/fileupload";
import { subirLogoEmpresa, propagarMargenes } from "../../api/empresa";
import { Toast } from "primereact/toast";
import { useRef } from "react";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import EntidadComercialSelector from "../common/EntidadComercialSelector";
import VencimientosTributariosDialog from "./VencimientosTributariosDialog";
import { getRegimenesLaboralesActivos } from "../../api/recursosHumanos/regimenLaboral";

// Esquema de validación profesional con Yup alineado al modelo Empresa de Prisma
const schema = Yup.object().shape({
  razonSocial: Yup.string().required("La razón social es obligatoria"),
  nombreComercial: Yup.string(),
  ruc: Yup.string()
    .required("El RUC es obligatorio")
    .length(11, "El RUC debe tener 11 dígitos"),
  direccion: Yup.string(),
  telefono: Yup.string(),
  email: Yup.string().email("Debe ser un email válido"),
  cesado: Yup.boolean(),
  representantelegalId: Yup.number().nullable(),
  entidadComercialId: Yup.number().nullable(),
  logo: Yup.string().nullable(),
  porcentajeIgv: Yup.number().nullable(),
  porcentajeRetencion: Yup.number().nullable(),
  montoMinimoRetencion: Yup.number().nullable(),
  montoMinimoDetraccion: Yup.number().nullable(),
  cuentaDetraccion: Yup.string().nullable(),
  soyAgenteRetencion: Yup.boolean(),
  soyAgentePercepcion: Yup.boolean(),
  // Márgenes de utilidad
  margenMinimoPermitido: Yup.number()
    .nullable()
    .min(0, "El margen mínimo no puede ser negativo")
    .max(100, "El margen mínimo no puede ser mayor a 100%")
    .test(
      'margen-minimo-menor-objetivo',
      'El margen mínimo debe ser menor o igual al margen objetivo',
      function (value) {
        const { margenUtilidadObjetivo } = this.parent;
        if (value == null || margenUtilidadObjetivo == null) return true;
        return value <= margenUtilidadObjetivo;
      }
    ),
  margenUtilidadObjetivo: Yup.number()
    .nullable()
    .min(0, "El margen objetivo no puede ser negativo")
    .max(100, "El margen objetivo no puede ser mayor a 100%"),
  // Campos de liquidación
  porcentajeBaseLiqPesca: Yup.number().nullable().min(0, "No puede ser negativo"),
  porcentajeComisionPatron: Yup.number().nullable().min(0, "No puede ser negativo"),
  cantPersonalCalcComisionMotorista: Yup.number().nullable().min(0, "No puede ser negativo"),
  cantDivisoriaCalcComisionMotorista: Yup.number().nullable().min(0, "No puede ser negativo"),
  porcentajeCalcComisionPanguero: Yup.number().nullable().min(0, "No puede ser negativo"),
  monedaCalculosLiqId: Yup.number().nullable(),
  // Credenciales de facturación electrónica
  facturacionElectronicaUrl: Yup.string()
    .nullable()
    .max(255, "La URL no puede exceder 255 caracteres")
    .test('url-format', 'Debe ser una URL válida (http:// o https://)', function (value) {
      if (!value) return true;
      return value.startsWith('http://') || value.startsWith('https://');
    }),
  facturacionElectronicaToken: Yup.string()
    .nullable()
    .max(500, "El token no puede exceder 500 caracteres"),
  facturacionElectronicaUsuario: Yup.string()
    .nullable()
    .max(100, "El usuario no puede exceder 100 caracteres"),
  facturacionElectronicaEntorno: Yup.string()
    .oneOf(["DEMO", "PRODUCCION"], "El entorno debe ser DEMO o PRODUCCION")
    .required("El entorno es obligatorio"),
  facturacionElectronicaBoletaModo: Yup.string()
    .oneOf(["INDIVIDUAL", "RESUMEN_DIARIO"], "Modo de envío de boletas no válido")
    .required("El modo de envío de boletas es obligatorio"),
  // Guías de remisión electrónicas: credenciales OAuth2 del propio RUC en la API de SUNAT (obligatorias en producción, opcionales en demo)
  greSolUsuario: Yup.string().nullable().max(40, "El usuario SOL no puede exceder 40 caracteres"),
  greSolClave: Yup.string().nullable().max(120, "La clave SOL no puede exceder 120 caracteres"),
  greClientId: Yup.string().nullable().max(80, "El Client ID no puede exceder 80 caracteres"),
  greClientSecret: Yup.string().nullable().max(120, "El Client Secret no puede exceder 120 caracteres"),
  // Campos SUNAT SIRE
  sunatUsuarioSol: Yup.string().nullable().max(100, "Máximo 100 caracteres"),
  sunatClaveSol: Yup.string().nullable().max(100, "Máximo 100 caracteres"),
  sunatClientId: Yup.string().nullable().max(100, "Máximo 100 caracteres"),
  sunatClientSecret: Yup.string().nullable().max(255, "Máximo 255 caracteres"),
  // Configuración de planilla (RRHH Fase 1)
  procesaPlanilla: Yup.boolean(),
  regimenLaboralId: Yup.number()
    .nullable()
    .transform((value, original) => (original === "" || original === null ? null : value))
    .when("procesaPlanilla", {
      is: true,
      then: (schema) => schema.required("Seleccione el régimen laboral de la empresa"),
    }),
  inscritoRemype: Yup.boolean(),
  numeroRemype: Yup.string().nullable().max(30, "Máximo 30 caracteres"),
  usaSis: Yup.boolean(),
  tieneEps: Yup.boolean(),
  relojcontrolApiKey: Yup.string().nullable().max(255, "Máximo 255 caracteres"),
  relojcontrolActivo: Yup.boolean(),
});

/**
 * Formulario modular de empresa.
 * @param {Object} props
 * @param {boolean} props.isEdit Si es edición o alta
 * @param {Object} props.defaultValues Valores iniciales
 * @param {function} props.onSubmit Callback al guardar
 * @param {function} props.onCancel Callback al cancelar
 * @param {boolean} props.loading Estado de loading
 */
/**
 * Formulario modular de empresa con gestión profesional de logo.
 * Permite mostrar, subir y actualizar el logo de la empresa usando PrimeReact y API JWT.
 * Documentado profesionalmente en español técnico.
 */
export default function EmpresaForm({
  isEdit = false,
  defaultValues = {},
  onSubmit,
  onCancel,
  loading,
  readOnly = false,
}) {
  // Obtener usuario autenticado para verificar permisos
  const usuario = useAuthStore((state) => state.usuario);
  const esSuperUsuario = usuario?.esSuperUsuario || false;

  // Extrae 'control' para uso con Controller
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { ...defaultValues, cesado: defaultValues.cesado ?? false },
  });

  // Estado profesional para manejo del logo
  /**
   * Estado profesional para el preview del logo.
   * Usa la variable de entorno VITE_UPLOADS_URL para flexibilidad en otros uploads.
   */
  const [logoPreview, setLogoPreview] = useState(
    defaultValues.logo
      ? `${import.meta.env.VITE_UPLOADS_URL}/logos/${defaultValues.logo}`
      : null
  );
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [propagandoMargenes, setPropagandoMargenes] = useState(false);
  const [vencimientosVisible, setVencimientosVisible] = useState(false);
  const toast = useRef(null);

  // Estado profesional para lista de personal
  const [personal, setPersonal] = useState([]);
  const [loadingPersonal, setLoadingPersonal] = useState(false);

  // Estado profesional para lista de entidades comerciales
  const [entidadesComerciales, setEntidadesComerciales] = useState([]);
  const [loadingEntidades, setLoadingEntidades] = useState(false);

  // Estado profesional para lista de monedas
  const [monedas, setMonedas] = useState([]);
  const [loadingMonedas, setLoadingMonedas] = useState(false);

  const listarPersonalEmpresa = async (empresaId) => {
    // Devuelve un array [{ id, nombreCompleto }]
    const data = await getPersonal(empresaId);
    // Mapea a formato profesional para combos
    return data.map((p) => ({
      id: p.id,
      nombreCompleto: `${p.nombres} ${p.apellidos}${p.cargo?.nombre || "" ? " (" + p.cargo?.nombre + ")" : ""
        }`.trim(),
    }));
  };

  // Carga el personal de la empresa al montar o cambiar empresaId
  useEffect(() => {
    async function cargarPersonal() {
      setLoadingPersonal(true);
      try {
        // Si tienes empresaId en defaultValues, úsalo. Si no, deja el combo vacío/deshabilitado.
        if (defaultValues.empresaId) {
          const lista = await listarPersonalEmpresa(defaultValues.empresaId);
          setPersonal(lista);
        } else {
          setPersonal([]);
        }
      } catch (err) {
        setPersonal([]);
      } finally {
        setLoadingPersonal(false);
      }
    }
    cargarPersonal();
  }, [defaultValues.empresaId]);

  // Carga las entidades comerciales filtradas por empresaId
  useEffect(() => {
    async function cargarEntidades() {
      setLoadingEntidades(true);
      try {
        if (defaultValues.id) {
          // Obtener todas las entidades comerciales y filtrar por empresaId
          const todasEntidades = await getEntidadesComerciales();
          setEntidadesComerciales(todasEntidades);
        } else {
          setEntidadesComerciales([]);
        }
      } catch (err) {
        console.error("Error al cargar entidades comerciales:", err);
        setEntidadesComerciales([]);
      } finally {
        setLoadingEntidades(false);
      }
    }
    cargarEntidades();
  }, [defaultValues.id]);

  // Carga las monedas para el dropdown
  useEffect(() => {
    async function cargarMonedas() {
      setLoadingMonedas(true);
      try {
        const data = await getMonedas();
        setMonedas(data);
      } catch (err) {
        console.error("❌ Error al cargar monedas:", err);
        setMonedas([]);
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "No se pudieron cargar las monedas",
          life: 4000,
        });
      } finally {
        setLoadingMonedas(false);
      }
    }
    cargarMonedas();
  }, []);

  // Regímenes laborales activos para la configuración de planilla (RRHH Fase 1)
  const [regimenesLaborales, setRegimenesLaborales] = useState([]);
  useEffect(() => {
    const cargarRegimenes = async () => {
      try {
        const data = await getRegimenesLaboralesActivos();
        setRegimenesLaborales((data || []).map((r) => ({ ...r, id: Number(r.id) })));
      } catch (err) {
        console.error("❌ Error al cargar regímenes laborales:", err);
        setRegimenesLaborales([]);
      }
    };
    cargarRegimenes();
  }, []);

  // Reset al abrir en modo edición o alta
  useEffect(() => {
    reset({
      ...defaultValues,
      razonSocial: defaultValues.razonSocial ?? "",
      nombreComercial: defaultValues.nombreComercial ?? "",
      ruc: defaultValues.ruc ?? "",
      direccion: defaultValues.direccion ?? "",
      telefono: defaultValues.telefono ?? "",
      email: defaultValues.email ?? "",
      cesado: defaultValues.cesado ?? false,
      porcentajeIgv: defaultValues.porcentajeIgv ?? null,
      porcentajeRetencion: defaultValues.porcentajeRetencion ?? null,
      montoMinimoRetencion: defaultValues.montoMinimoRetencion ?? null,
      montoMinimoDetraccion: defaultValues.montoMinimoDetraccion ?? null,
      margenMinimoPermitido: defaultValues.margenMinimoPermitido ?? null,
      margenUtilidadObjetivo: defaultValues.margenUtilidadObjetivo ?? null,
      porcentajeBaseLiqPesca: defaultValues.porcentajeBaseLiqPesca ?? null,
      porcentajeComisionPatron: defaultValues.porcentajeComisionPatron ?? null,
      cantPersonalCalcComisionMotorista: defaultValues.cantPersonalCalcComisionMotorista ?? null,
      cantDivisoriaCalcComisionMotorista: defaultValues.cantDivisoriaCalcComisionMotorista ?? null,
      porcentajeCalcComisionPanguero: defaultValues.porcentajeCalcComisionPanguero ?? null,
      facturacionElectronicaUrl: defaultValues.facturacionElectronicaUrl ?? null,
      facturacionElectronicaToken: defaultValues.facturacionElectronicaToken ?? null,
      facturacionElectronicaUsuario: defaultValues.facturacionElectronicaUsuario ?? null,
      facturacionElectronicaEntorno: defaultValues.facturacionElectronicaEntorno ?? "DEMO",
      facturacionElectronicaBoletaModo: defaultValues.facturacionElectronicaBoletaModo ?? "INDIVIDUAL",
      greSolUsuario: defaultValues.greSolUsuario ?? null,
      greSolClave: defaultValues.greSolClave ?? null,
      greClientId: defaultValues.greClientId ?? null,
      greClientSecret: defaultValues.greClientSecret ?? null,
      sunatUsuarioSol: defaultValues.sunatUsuarioSol ?? null,
      sunatClaveSol: defaultValues.sunatClaveSol ?? null,
      sunatClientId: defaultValues.sunatClientId ?? null,
      sunatClientSecret: defaultValues.sunatClientSecret ?? null,
      procesaPlanilla: defaultValues.procesaPlanilla ?? false,
      regimenLaboralId: defaultValues.regimenLaboralId ? Number(defaultValues.regimenLaboralId) : null,
      inscritoRemype: defaultValues.inscritoRemype ?? false,
      numeroRemype: defaultValues.numeroRemype ?? null,
      usaSis: defaultValues.usaSis ?? false,
      tieneEps: defaultValues.tieneEps ?? false,
      relojcontrolApiKey: defaultValues.relojcontrolApiKey ?? null,
      relojcontrolActivo: defaultValues.relojcontrolActivo ?? false,
    });
    // Actualiza el preview del logo si cambia la empresa
    /**
     * Construye la URL profesional del logo usando la nueva variable de entorno general para uploads.
     */
    const urlLogo = defaultValues.logo
      ? `${import.meta.env.VITE_UPLOADS_URL}/logos/${defaultValues.logo}`
      : null;
    setLogoPreview(urlLogo);
  }, [defaultValues, isEdit, reset]);

  /**
   * Maneja la subida profesional del logo de empresa.
   * Valida tipo/tamaño, sube vía API, actualiza preview y campo logo.
   * Muestra mensajes de éxito/error profesional.
   */
  /**
   * Maneja la subida profesional del logo de empresa.
   * Muestra el preview inmediatamente usando URL.createObjectURL(file),
   * luego sube el archivo y actualiza el preview con la URL definitiva del backend.
   * Documentado en español técnico.
   */
  const handleLogoUpload = async ({ files }) => {
    const file = files[0];
    if (!file) return;
    // Validación profesional: solo imágenes y máx 2MB
    if (!file.type.startsWith("image/")) {
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "Solo se permiten archivos de imagen",
        life: 4000,
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "El archivo supera el tamaño máximo de 2MB",
        life: 4000,
      });
      return;
    }
    // Muestra el preview inmediato usando URL local
    const localUrl = URL.createObjectURL(file);
    setLogoPreview(localUrl);
    setUploadingLogo(true);
    try {
      // Sube el logo usando el endpoint profesional
      const res = await subirLogoEmpresa(defaultValues.id, file);
      // Actualiza el campo logo en el formulario y preview con la URL definitiva
      setValue("logo", res.logo, { shouldValidate: true });
      /**
       * Construye la URL profesional del logo subido usando la variable general de uploads.
       */
      const urlBackend = `${import.meta.env.VITE_UPLOADS_URL}/logos/${res.logo
        }`;
      setLogoPreview(urlBackend);
      toast.current?.show({
        severity: "success",
        summary: "Logo actualizado",
        detail: "El logo se subió correctamente",
        life: 3000,
      });
    } catch (err) {
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: err?.response?.data?.error || "Error al subir el logo",
        life: 4000,
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  /**
   * Maneja la propagación de márgenes de la empresa a todos sus productos.
   * Muestra un diálogo de confirmación antes de ejecutar la acción.
   */
  const handlePropagarMargenes = () => {
    const margenMinimo = control._formValues.margenMinimoPermitido;
    const margenObjetivo = control._formValues.margenUtilidadObjetivo;

    if (!margenMinimo && !margenObjetivo) {
      toast.current?.show({
        severity: "warn",
        summary: "Advertencia",
        detail: "Debe configurar los márgenes antes de propagar",
        life: 4000,
      });
      return;
    }

    confirmDialog({
      message: `¿Está seguro de aplicar estos márgenes a todos los productos de la empresa?\n\nMargen Mínimo: ${margenMinimo || 0}%\nMargen Objetivo: ${margenObjetivo || 0}%\n\n⚠️ IMPORTANTE:\n• Se sobrescribirán los márgenes personalizados de cada producto\n• Esta acción NO se puede deshacer\n• Las cotizaciones existentes NO se afectarán`,
      header: "Confirmar Propagación de Márgenes",
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Sí, Aplicar",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-danger",
      accept: async () => {
        setPropagandoMargenes(true);
        try {
          const resultado = await propagarMargenes(defaultValues.id);
          toast.current?.show({
            severity: "success",
            summary: "Éxito",
            detail: `${resultado.mensaje}. Productos actualizados: ${resultado.productosActualizados}`,
            life: 5000,
          });
        } catch (err) {
          toast.current?.show({
            severity: "error",
            summary: "Error",
            detail: err?.response?.data?.error || "Error al propagar márgenes",
            life: 4000,
          });
        } finally {
          setPropagandoMargenes(false);
        }
      },
    });
  };

  return (
    <>
      {/* Toast profesional para mensajes de usuario */}
      <Toast ref={toast} position="top-right" />
      <ConfirmDialog />
      <form onSubmit={handleSubmit(
        (data) => {
          onSubmit(data);
        },
        (errors) => {
          console.error("❌ FORMULARIO - Errores de validación:", errors);
          toast.current?.show({
            severity: "error",
            summary: "Error de validación",
            detail: "Por favor corrija los errores en el formulario",
            life: 4000,
          });
        }
      )}>
        <div className="p-fluid">
          {/* Gestión profesional de logo de empresa */}
          {/* Layout profesional: imagen a la izquierda, controles a la derecha */}
          <div
            style={{
              display: "flex",
              alignItems: "end",
              gap: 24,
              marginTop: 8,
            }}
          >
            {/* Bloque izquierdo: título y imagen del logo */}
            <div
              style={{
                minWidth: 180,
                minHeight: 120,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "flex-start",
              }}
            >
              {/* Título pegado a la imagen */}
              <label
                htmlFor="logo"
                style={{ marginBottom: 6, fontWeight: 500 }}
              >
                Logo de la empresa
              </label>
              {logoPreview ? (
                <img
                  src={logoPreview}
                  alt="Logo actual"
                  style={{
                    maxWidth: 180,
                    maxHeight: 120,
                    borderRadius: 6,
                    border: "1px solid #ccc",
                    background: "#fff",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 180,
                    height: 120,
                    borderRadius: 6,
                    border: "1px solid #ccc",
                    background: "#f8f9fa",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#bbb",
                    fontSize: 14,
                  }}
                >
                  Sin logo
                </div>
              )}
            </div>
            {/* Controles de carga y mensaje */}
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <FileUpload
                name="logo"
                accept="image/*"
                maxFileSize={2 * 1024 * 1024}
                chooseLabel="Seleccionar logo"
                uploadLabel="Subir"
                cancelLabel="Cancelar"
                customUpload
                uploadHandler={handleLogoUpload}
                disabled={readOnly || !defaultValues.id || uploadingLogo}
                auto
                mode="basic"
                className="p-mb-2"
              />
              <small className="p-d-block" style={{ color: "#888" }}>
                Solo PNG/JPG. Máx 2MB.
              </small>
              {/* Mensaje profesional si no hay id disponible */}
              {!defaultValues.id && (
                <small className="p-error p-d-block">
                  Guarda primero la empresa para habilitar la subida de logo.
                </small>
              )}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "end",
              gap: 24,
              marginTop: 8,
            }}
          >
            <div style={{ flex: 2 }}>
              <label htmlFor="razonSocial">Razón Social*</label>
              <InputText
                id="razonSocial"
                {...register("razonSocial")}
                className={errors.razonSocial ? "p-invalid" : ""}
                autoFocus
                disabled={readOnly}
                style={{ fontWeight: "bold" }}
              />
              {errors.razonSocial && (
                <small className="p-error">{errors.razonSocial.message}</small>
              )}
            </div>
            <div style={{ flex: 1 }}>
              <label htmlFor="nombreComercial">Nombre Comercial</label>
              <InputText
                id="nombreComercial"
                {...register("nombreComercial")}
                className={errors.nombreComercial ? "p-invalid" : ""}
                disabled={readOnly}
                style={{ fontWeight: "bold" }}
              />
            </div>
            <div style={{ flex: 0.5 }}>
              <label htmlFor="ruc">RUC*</label>
              <InputText
                id="ruc"
                {...register("ruc")}
                className={errors.ruc ? "p-invalid" : ""}
                maxLength={11}
                disabled={readOnly}
                style={{ fontWeight: "bold" }}
              />
              {errors.ruc && (
                <small className="p-error">{errors.ruc.message}</small>
              )}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "end",
              gap: 24,
              marginTop: 8,
            }}
          >
            <div style={{ flex: 2 }}>
              <label htmlFor="direccion">Dirección</label>
              <InputText
                id="direccion"
                {...register("direccion")}
                className={errors.direccion ? "p-invalid" : ""}
                disabled={readOnly}
                style={{ fontWeight: "bold" }}
              />
            </div>

            <div style={{ flex: 1 }}>
              <label htmlFor="email">Email</label>
              <InputText
                id="email"
                {...register("email")}
                className={errors.email ? "p-invalid" : ""}
                disabled={readOnly}
                style={{ fontWeight: "bold" }}
              />
              {errors.email && (
                <small className="p-error">{errors.email.message}</small>
              )}
            </div>
            <div style={{ flex: 0.5 }}>
              <label htmlFor="telefono">Teléfono</label>
              <InputText
                id="telefono"
                {...register("telefono")}
                className={errors.telefono ? "p-invalid" : ""}
                disabled={readOnly}
                style={{ fontWeight: "bold" }}
              />
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "end",
              gap: 24,
              marginTop: 8,
            }}
          >
            <div style={{ flex: 1 }}>
              <label htmlFor="representantelegalId">Representante Legal</label>
              <Controller
                name="representantelegalId"
                control={control}
                render={({ field }) => (
                  <Dropdown
                    id="representantelegalId"
                    value={field.value ?? null}
                    options={personal}
                    optionLabel="nombreCompleto"
                    optionValue="id"
                    placeholder={
                      loadingPersonal
                        ? "Cargando..."
                        : "Seleccione representante legal"
                    }
                    className={errors.representantelegalId ? "p-invalid" : ""}
                    onChange={(e) => field.onChange(e.value)}
                    disabled={readOnly || loadingPersonal || !defaultValues.empresaId}
                    filter
                    showClear
                    style={{ fontWeight: "bold" }}
                  />
                )}
              />
              {errors.representantelegalId && (
                <small className="p-error">
                  {errors.representantelegalId.message}
                </small>
              )}
            </div>
            <div style={{ flex: 1 }}>
              <Controller
                name="entidadComercialId"
                control={control}
                render={({ field }) => (
                  <EntidadComercialSelector
                    empresaIdPreseleccionada={watch("id")}
                    value={field.value}
                    onChange={(value) => {
                      field.onChange(value);
                    }}
                    disabled={readOnly || !defaultValues.id}
                    required={false}
                    error={!!errors.entidadComercialId}
                    errorMessage={errors.entidadComercialId?.message}
                    placeholder="Seleccione una entidad comercial"
                    label="Entidad Comercial"
                  />
                )}
              />
              {!defaultValues.id && (
                <small
                  className="p-d-block"
                  style={{ color: "#888", marginTop: 4 }}
                >
                  Guarda primero la empresa para seleccionar una entidad
                  comercial.
                </small>
              )}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "end",
              gap: 24,
              marginTop: 8,
            }}
          >
            <div style={{ flex: 0.5 }}>
              <label htmlFor="porcentajeIgv">Porcentaje IGV (%)</label>
              {/* Campo numérico profesional con 2 decimales fijos usando PrimeReact InputNumber */}
              <Controller
                name="porcentajeIgv"
                control={control}
                render={({ field }) => (
                  <InputNumber
                    id="porcentajeIgv"
                    value={
                      field.value === undefined || field.value === null
                        ? null
                        : Number(field.value)
                    }
                    onValueChange={(e) =>
                      field.onChange(e.value === undefined ? null : e.value)
                    }
                    min={0}
                    max={100}
                    mode="decimal"
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    suffix=" %"
                    placeholder="0.00 %"
                    className={errors.porcentajeIgv ? "p-invalid" : ""}
                    disabled={readOnly}
                    inputStyle={{ fontWeight: "bold" }}
                  />
                )}
              />
            </div>
            <div style={{ flex: 0.5 }}>
              <label htmlFor="porcentajeRetencion">
                Porcentaje Retención (%)
              </label>
              {/* Campo numérico profesional con 2 decimales fijos usando PrimeReact InputNumber */}
              <Controller
                name="porcentajeRetencion"
                control={control}
                render={({ field }) => (
                  <InputNumber
                    id="porcentajeRetencion"
                    value={
                      field.value === undefined || field.value === null
                        ? null
                        : Number(field.value)
                    }
                    onValueChange={(e) =>
                      field.onChange(e.value === undefined ? null : e.value)
                    }
                    min={0}
                    max={100}
                    mode="decimal"
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    suffix=" %"
                    placeholder="0.00 %"
                    className={errors.porcentajeRetencion ? "p-invalid" : ""}
                    disabled={readOnly}
                    inputStyle={{ fontWeight: "bold" }}
                  />
                )}
              />
            </div>
            <div style={{ flex: 0.5 }}>
              <label htmlFor="montoMinimoRetencion">
                Monto Mínimo Retención
              </label>
              {/* Campo numérico profesional con 2 decimales fijos usando PrimeReact InputNumber */}
              <Controller
                name="montoMinimoRetencion"
                control={control}
                render={({ field }) => (
                  <InputNumber
                    id="montoMinimoRetencion"
                    value={
                      field.value === undefined || field.value === null
                        ? null
                        : Number(field.value)
                    }
                    onValueChange={(e) =>
                      field.onChange(e.value === undefined ? null : e.value)
                    }
                    min={0}
                    mode="decimal"
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    prefix="S/ "
                    placeholder="0.00"
                    className={errors.montoMinimoRetencion ? "p-invalid" : ""}
                    disabled={readOnly}
                    inputStyle={{ fontWeight: "bold" }}
                  />
                )}
              />
            </div>

            <div style={{ flex: 0.5 }}>
              <label htmlFor="montoMinimoDetraccion">
                Monto Mínimo Detracción
              </label>
              <Controller
                name="montoMinimoDetraccion"
                control={control}
                render={({ field }) => (
                  <InputNumber
                    id="montoMinimoDetraccion"
                    value={
                      field.value === undefined || field.value === null
                        ? null
                        : Number(field.value)
                    }
                    onValueChange={(e) => field.onChange(e.value)}
                    mode="decimal"
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    prefix="S/ "
                    placeholder="700.00"
                    className={errors.montoMinimoDetraccion ? "p-invalid" : ""}
                    disabled={readOnly}
                    inputStyle={{ fontWeight: "bold" }}
                  />
                )}
              />
            </div>

            <div style={{ flex: 1 }}>
              <label htmlFor="cuentaDetraccion">Cuenta Detracción</label>
              <InputText
                id="cuentaDetraccion"
                {...register("cuentaDetraccion")}
                className={errors.cuentaDetraccion ? "p-invalid" : ""}
                disabled={readOnly}
                style={{ fontWeight: "bold" }}
              />
            </div>
          </div>

          {/* Sección de Márgenes de Utilidad */}
          <div
            style={{
              marginTop: 16,
              padding: 16,
              backgroundColor: "#f8f9fa",
              borderRadius: 8,
              border: "2px solid #dee2e6",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <i className="pi pi-percentage" style={{ fontSize: "1.5em", color: "#495057" }}></i>
              <h3 style={{ margin: 0, color: "#495057" }}>Márgenes de Utilidad</h3>
            </div>
            <small style={{ display: "block", color: "#6c757d", marginBottom: 12 }}>
              Estos márgenes se heredan automáticamente a nuevos productos creados en esta empresa.
            </small>

            <div
              style={{
                display: "flex",
                alignItems: "end",
                gap: 24,
              }}
            >
              <div style={{ flex: 1 }}>
                <label htmlFor="margenMinimoPermitido">
                  Margen Mínimo Permitido (%)
                </label>
                <Controller
                  name="margenMinimoPermitido"
                  control={control}
                  render={({ field }) => (
                    <InputNumber
                      id="margenMinimoPermitido"
                      value={
                        field.value === undefined || field.value === null
                          ? null
                          : Number(field.value)
                      }
                      onValueChange={(e) =>
                        field.onChange(e.value === undefined ? null : e.value)
                      }
                      min={0}
                      max={100}
                      mode="decimal"
                      minFractionDigits={2}
                      maxFractionDigits={2}
                      suffix=" %"
                      placeholder="0.00 %"
                      className={errors.margenMinimoPermitido ? "p-invalid" : ""}
                      disabled={readOnly}
                      inputStyle={{ fontWeight: "bold" }}
                    />
                  )}
                />
                {errors.margenMinimoPermitido && (
                  <small className="p-error">
                    {errors.margenMinimoPermitido.message}
                  </small>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <label htmlFor="margenUtilidadObjetivo">
                  Margen Utilidad Objetivo (%)
                </label>
                <Controller
                  name="margenUtilidadObjetivo"
                  control={control}
                  render={({ field }) => (
                    <InputNumber
                      id="margenUtilidadObjetivo"
                      value={
                        field.value === undefined || field.value === null
                          ? null
                          : Number(field.value)
                      }
                      onValueChange={(e) =>
                        field.onChange(e.value === undefined ? null : e.value)
                      }
                      min={0}
                      max={100}
                      mode="decimal"
                      minFractionDigits={2}
                      maxFractionDigits={2}
                      suffix=" %"
                      placeholder="0.00 %"
                      className={errors.margenUtilidadObjetivo ? "p-invalid" : ""}
                      disabled={readOnly}
                      inputStyle={{ fontWeight: "bold" }}
                    />
                  )}
                />
                {errors.margenUtilidadObjetivo && (
                  <small className="p-error">
                    {errors.margenUtilidadObjetivo.message}
                  </small>
                )}
              </div>

              {isEdit && defaultValues.id && (
                <div style={{ flex: 1 }}>
                  <label style={{ visibility: "hidden" }}>Acción</label>
                  <Button
                    type="button"
                    label="Propagar a Productos"
                    icon="pi pi-sync"
                    onClick={handlePropagarMargenes}
                    disabled={readOnly || propagandoMargenes}
                    loading={propagandoMargenes}
                    className="p-button-info"
                    style={{ width: "100%" }}
                    tooltip="Aplicar estos márgenes a todos los productos de la empresa"
                    tooltipOptions={{ position: "top" }}
                  />
                </div>
              )}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "end",
              gap: 24,
              marginTop: 8,
            }}
          >
            <div style={{ flex: 1 }}>
              {/* Botón toggle para Agente de Retención */}
              <Controller
                name="soyAgenteRetencion"
                control={control}
                render={({ field }) => (
                  <Button
                    type="button"
                    label={
                      field.value
                        ? "AGENTE RETENCION"
                        : "AGENTE RETENCION"
                    }
                    className={
                      field.value ? "p-button-primary" : "p-button-secondary"
                    }
                    onClick={() => field.onChange(!field.value)}
                    disabled={readOnly}
                    style={{ width: "100%" }}
                  />
                )}
              />
            </div>
            <div style={{ flex: 1 }}>
              {/* Botón toggle para Agente de Percepción */}
              <Controller
                name="soyAgentePercepcion"
                control={control}
                render={({ field }) => (
                  <Button
                    type="button"
                    label={
                      field.value
                        ? "AGENTE PERCEPCIÓN"
                        : "AGENTE PERCEPCIÓN"
                    }
                    className={
                      field.value ? "p-button-primary" : "p-button-secondary"
                    }
                    onClick={() => field.onChange(!field.value)}
                    disabled={readOnly}
                    style={{ width: "100%" }}
                  />
                )}
              />
            </div>
            <div style={{ flex: 0.5 }}>
              {/* Botón toggle para Cesado */}
              <Controller
                name="cesado"
                control={control}
                render={({ field }) => (
                  <Button
                    type="button"
                    label={field.value ? "CESADO" : "ACTIVO"}
                    className={
                      field.value ? "p-button-danger" : "p-button-primary"
                    }
                    onClick={() => field.onChange(!field.value)}
                    disabled={readOnly}
                    style={{ width: "100%" }}
                  />
                )}
              />
            </div>
          </div>

          {/* Sección de Liquidación de Pesca */}
          <div
            style={{
              marginTop: 16,
              padding: 16,
              backgroundColor: "#e8f5e9",
              borderRadius: 8,
              border: "2px solid #c8e6c9",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <i className="pi pi-calculator" style={{ fontSize: "1.5em", color: "#2e7d32" }}></i>
              <h3 style={{ margin: 0, color: "#2e7d32" }}>Parámetros de Liquidación de Pesca</h3>
            </div>
            <small style={{ display: "block", color: "#558b2f", marginBottom: 12 }}>
              Configuración para cálculos de liquidación y comisiones de tripulación.
            </small>

            <div
              style={{
                display: "flex",
                alignItems: "end",
                gap: 24,
                marginBottom: 12,
              }}
            >
              <div style={{ flex: 1 }}>
                <label htmlFor="porcentajeBaseLiqPesca">
                  % Base Liquidación Pesca
                </label>
                <Controller
                  name="porcentajeBaseLiqPesca"
                  control={control}
                  render={({ field }) => (
                    <InputNumber
                      id="porcentajeBaseLiqPesca"
                      value={
                        field.value === undefined || field.value === null
                          ? null
                          : Number(field.value)
                      }
                      onValueChange={(e) =>
                        field.onChange(e.value === undefined ? null : e.value)
                      }
                      min={0}
                      mode="decimal"
                      minFractionDigits={2}
                      maxFractionDigits={2}
                      suffix=" %"
                      placeholder="0.00 %"
                      className={errors.porcentajeBaseLiqPesca ? "p-invalid" : ""}
                      disabled={readOnly}
                      inputStyle={{ fontWeight: "bold" }}
                    />
                  )}
                />
                {errors.porcentajeBaseLiqPesca && (
                  <small className="p-error">
                    {errors.porcentajeBaseLiqPesca.message}
                  </small>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <label htmlFor="porcentajeComisionPatron">
                  % Comisión Patrón
                </label>
                <Controller
                  name="porcentajeComisionPatron"
                  control={control}
                  render={({ field }) => (
                    <InputNumber
                      id="porcentajeComisionPatron"
                      value={
                        field.value === undefined || field.value === null
                          ? null
                          : Number(field.value)
                      }
                      onValueChange={(e) =>
                        field.onChange(e.value === undefined ? null : e.value)
                      }
                      min={0}
                      mode="decimal"
                      minFractionDigits={2}
                      maxFractionDigits={2}
                      suffix=" %"
                      placeholder="0.00 %"
                      className={errors.porcentajeComisionPatron ? "p-invalid" : ""}
                      disabled={readOnly}
                      inputStyle={{ fontWeight: "bold" }}
                    />
                  )}
                />
                {errors.porcentajeComisionPatron && (
                  <small className="p-error">
                    {errors.porcentajeComisionPatron.message}
                  </small>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <label htmlFor="porcentajeCalcComisionPanguero">
                  % Comisión Panguero
                </label>
                <Controller
                  name="porcentajeCalcComisionPanguero"
                  control={control}
                  render={({ field }) => (
                    <InputNumber
                      id="porcentajeCalcComisionPanguero"
                      value={
                        field.value === undefined || field.value === null
                          ? null
                          : Number(field.value)
                      }
                      onValueChange={(e) =>
                        field.onChange(e.value === undefined ? null : e.value)
                      }
                      min={0}
                      mode="decimal"
                      minFractionDigits={2}
                      maxFractionDigits={2}
                      suffix=" %"
                      placeholder="0.00 %"
                      className={errors.porcentajeCalcComisionPanguero ? "p-invalid" : ""}
                      disabled={readOnly}
                      inputStyle={{ fontWeight: "bold" }}
                    />
                  )}
                />
                {errors.porcentajeCalcComisionPanguero && (
                  <small className="p-error">
                    {errors.porcentajeCalcComisionPanguero.message}
                  </small>
                )}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "end",
                gap: 24,
              }}
            >
              <div style={{ flex: 1 }}>
                <label htmlFor="cantPersonalCalcComisionMotorista">
                  Cant. Personal Cálc. Comisión Motorista
                </label>
                <Controller
                  name="cantPersonalCalcComisionMotorista"
                  control={control}
                  render={({ field }) => (
                    <InputNumber
                      id="cantPersonalCalcComisionMotorista"
                      value={
                        field.value === undefined || field.value === null
                          ? null
                          : Number(field.value)
                      }
                      onValueChange={(e) =>
                        field.onChange(e.value === undefined ? null : e.value)
                      }
                      min={0}
                      mode="decimal"
                      minFractionDigits={2}
                      maxFractionDigits={2}
                      placeholder="0.00"
                      className={errors.cantPersonalCalcComisionMotorista ? "p-invalid" : ""}
                      disabled={readOnly}
                      inputStyle={{ fontWeight: "bold" }}
                    />
                  )}
                />
                {errors.cantPersonalCalcComisionMotorista && (
                  <small className="p-error">
                    {errors.cantPersonalCalcComisionMotorista.message}
                  </small>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <label htmlFor="cantDivisoriaCalcComisionMotorista">
                  Cant. Divisoria Cálc. Comisión Motorista
                </label>
                <Controller
                  name="cantDivisoriaCalcComisionMotorista"
                  control={control}
                  render={({ field }) => (
                    <InputNumber
                      id="cantDivisoriaCalcComisionMotorista"
                      value={
                        field.value === undefined || field.value === null
                          ? null
                          : Number(field.value)
                      }
                      onValueChange={(e) =>
                        field.onChange(e.value === undefined ? null : e.value)
                      }
                      min={0}
                      mode="decimal"
                      minFractionDigits={2}
                      maxFractionDigits={2}
                      placeholder="0.00"
                      className={errors.cantDivisoriaCalcComisionMotorista ? "p-invalid" : ""}
                      disabled={readOnly}
                      inputStyle={{ fontWeight: "bold" }}
                    />
                  )}
                />
                {errors.cantDivisoriaCalcComisionMotorista && (
                  <small className="p-error">
                    {errors.cantDivisoriaCalcComisionMotorista.message}
                  </small>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <label htmlFor="monedaCalculosLiqId">
                  Moneda para Cálculos
                </label>
                <Controller
                  name="monedaCalculosLiqId"
                  control={control}
                  render={({ field }) => (
                    <Dropdown
                      id="monedaCalculosLiqId"
                      value={field.value ?? null}
                      options={monedas}
                      optionLabel="codigoSunat"
                      optionValue="id"
                      placeholder={
                        loadingMonedas
                          ? "Cargando..."
                          : "Seleccione moneda"
                      }
                      className={errors.monedaCalculosLiqId ? "p-invalid" : ""}
                      onChange={(e) => field.onChange(e.value)}
                      disabled={readOnly || loadingMonedas}
                      filter
                      showClear
                      style={{ fontWeight: "bold" }}
                    />
                  )}
                />
                {errors.monedaCalculosLiqId && (
                  <small className="p-error">
                    {errors.monedaCalculosLiqId.message}
                  </small>
                )}
              </div>
            </div>
          </div>

          {/* Sección de Facturación Electrónica */}
          <div
            style={{
              marginTop: 16,
              padding: 16,
              backgroundColor: "#e3f2fd",
              borderRadius: 8,
              border: "2px solid #90caf9",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <i className="pi pi-cloud-upload" style={{ fontSize: "1.5em", color: "#1976d2" }}></i>
              <h3 style={{ margin: 0, color: "#1976d2" }}>Facturación Electrónica</h3>
            </div>
            <small style={{ display: "block", color: "#1565c0", marginBottom: 12 }}>
              Credenciales del proveedor de facturación electrónica (Smart PSE) de esta empresa. Cada empresa usa su propio usuario y token CPE (panel de Smart PSE, Credenciales API).
            </small>

            <div
              style={{
                display: "flex",
                alignItems: "end",
                gap: 24,
              }}
            >
              <div style={{ flex: 1 }}>
                <label htmlFor="facturacionElectronicaUrl">
                  URL del API del proveedor {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                </label>
                <InputText
                  id="facturacionElectronicaUrl"
                  {...register("facturacionElectronicaUrl")}
                  className={errors.facturacionElectronicaUrl ? "p-invalid" : ""}
                  placeholder="https://panel.smartpse.pe"
                  disabled={readOnly || !esSuperUsuario}
                  style={{
                    fontWeight: "bold",
                    backgroundColor: !esSuperUsuario ? "#f5f5f5" : undefined,
                    cursor: !esSuperUsuario ? "not-allowed" : undefined
                  }}
                />
                {errors.facturacionElectronicaUrl && (
                  <small className="p-error">
                    {errors.facturacionElectronicaUrl.message}
                  </small>
                )}
                <small style={{ display: "block", color: "#666", marginTop: 4 }}>
                  {esSuperUsuario ? "URL base de Smart PSE: https://panel.smartpse.pe" : "⚠️ Solo el SuperUsuario puede modificar este campo"}
                </small>
              </div>

              <div style={{ flex: 1 }}>
                <label htmlFor="facturacionElectronicaToken">
                  Token de Autenticación {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                </label>
                <InputText
                  id="facturacionElectronicaToken"
                  {...register("facturacionElectronicaToken")}
                  className={errors.facturacionElectronicaToken ? "p-invalid" : ""}
                  placeholder="Token / Password de la empresa en Smart PSE"
                  disabled={readOnly || !esSuperUsuario}
                  style={{
                    fontWeight: "bold",
                    backgroundColor: !esSuperUsuario ? "#f5f5f5" : undefined,
                    cursor: !esSuperUsuario ? "not-allowed" : undefined
                  }}
                  type="password"
                />
                {errors.facturacionElectronicaToken && (
                  <small className="p-error">
                    {errors.facturacionElectronicaToken.message}
                  </small>
                )}
                <small style={{ display: "block", color: "#666", marginTop: 4 }}>
                  {esSuperUsuario ? "Token / Password de las Credenciales API de Smart PSE (se oculta por seguridad)" : "⚠️ Solo el SuperUsuario puede modificar este campo"}
                </small>
              </div>
            </div>

            {/* Smart PSE: usuario CPE, entorno de emisión y modo de envío de boletas */}
            <div
              style={{
                display: "flex",
                alignItems: "end",
                gap: 24,
                marginTop: 12,
              }}
            >
              <div style={{ flex: 1 }}>
                <label htmlFor="facturacionElectronicaUsuario">
                  Usuario CPE {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                </label>
                <InputText
                  id="facturacionElectronicaUsuario"
                  {...register("facturacionElectronicaUsuario")}
                  className={errors.facturacionElectronicaUsuario ? "p-invalid" : ""}
                  placeholder="Usuario de las Credenciales API de Smart PSE"
                  disabled={readOnly || !esSuperUsuario}
                  style={{
                    fontWeight: "bold",
                    backgroundColor: !esSuperUsuario ? "#f5f5f5" : undefined,
                    cursor: !esSuperUsuario ? "not-allowed" : undefined,
                  }}
                />
                {errors.facturacionElectronicaUsuario && (
                  <small className="p-error">{errors.facturacionElectronicaUsuario.message}</small>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <label htmlFor="facturacionElectronicaEntorno">
                  Entorno {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                </label>
                <Controller
                  name="facturacionElectronicaEntorno"
                  control={control}
                  render={({ field }) => (
                    <Dropdown
                      id="facturacionElectronicaEntorno"
                      value={field.value ?? "DEMO"}
                      options={[
                        { label: "Demo (pruebas SUNAT beta)", value: "DEMO" },
                        { label: "Producción", value: "PRODUCCION" },
                      ]}
                      onChange={(e) => field.onChange(e.value)}
                      disabled={readOnly || !esSuperUsuario}
                      className={errors.facturacionElectronicaEntorno ? "p-invalid" : ""}
                      style={{ width: "100%" }}
                    />
                  )}
                />
                {errors.facturacionElectronicaEntorno && (
                  <small className="p-error">{errors.facturacionElectronicaEntorno.message}</small>
                )}
                <small style={{ display: "block", color: "#666", marginTop: 4 }}>
                  Cada firma consume un crédito del paquete, también en Demo.
                </small>
              </div>

              <div style={{ flex: 1 }}>
                <label htmlFor="facturacionElectronicaBoletaModo">Envío de boletas</label>
                <Controller
                  name="facturacionElectronicaBoletaModo"
                  control={control}
                  render={({ field }) => (
                    <Dropdown
                      id="facturacionElectronicaBoletaModo"
                      value={field.value ?? "INDIVIDUAL"}
                      options={[
                        { label: "Individual (al emitir cada boleta)", value: "INDIVIDUAL" },
                        { label: "Resumen diario (RC)", value: "RESUMEN_DIARIO" },
                      ]}
                      onChange={(e) => field.onChange(e.value)}
                      disabled={readOnly}
                      className={errors.facturacionElectronicaBoletaModo ? "p-invalid" : ""}
                      style={{ width: "100%" }}
                    />
                  )}
                />
                {errors.facturacionElectronicaBoletaModo && (
                  <small className="p-error">{errors.facturacionElectronicaBoletaModo.message}</small>
                )}
                <small style={{ display: "block", color: "#666", marginTop: 4 }}>
                  La anulación de una boleta siempre se informa por resumen diario.
                </small>
              </div>
            </div>
          </div>

          {/* SECCIÓN: GUÍAS DE REMISIÓN ELECTRÓNICAS (API SUNAT). Smart PSE no guarda estas credenciales: el ERP las envía en cada petición */}
          <div
            style={{
              padding: 24,
              border: "2px solid #ff9800",
              borderRadius: 12,
              backgroundColor: "#fff8e1",
              marginBottom: 24,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
              <i className="pi pi-truck" style={{ fontSize: "1.5em", color: "#f57c00" }}></i>
              <h3 style={{ margin: 0, color: "#f57c00" }}>Guías de Remisión Electrónicas (API SUNAT)</h3>
            </div>
            <small style={{ display: "block", color: "#e65100", marginBottom: 12 }}>
              Usuario secundario SOL con el perfil "Envío de Guías de Remisión Electrónicas" y credenciales de la API SUNAT (SOL &gt; API SUNAT &gt; Gestión Credenciales).
              Obligatorias en Producción; en Demo son opcionales. Un solo juego sirve para la guía remitente y la de transportista.
            </small>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
              {[
                { campo: "greSolUsuario", etiqueta: "Usuario SOL secundario", ayuda: "Sin el RUC: el sistema lo antepone al enviar", password: false },
                { campo: "greSolClave", etiqueta: "Clave SOL del usuario secundario", ayuda: "Se oculta por seguridad", password: true },
                { campo: "greClientId", etiqueta: "Client ID (API SUNAT)", ayuda: "Se genera una sola vez en SOL > API SUNAT", password: false },
                { campo: "greClientSecret", etiqueta: "Client Secret (API SUNAT)", ayuda: "Se oculta por seguridad", password: true },
              ].map(({ campo, etiqueta, ayuda, password }) => (
                <div key={campo}>
                  <label htmlFor={campo}>
                    {etiqueta} {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                  </label>
                  <InputText
                    id={campo}
                    {...register(campo)}
                    type={password ? "password" : "text"}
                    autoComplete="new-password"
                    className={errors[campo] ? "p-invalid" : ""}
                    disabled={readOnly || !esSuperUsuario}
                    style={{ fontWeight: "bold", backgroundColor: !esSuperUsuario ? "#f5f5f5" : undefined, cursor: !esSuperUsuario ? "not-allowed" : undefined }}
                  />
                  {errors[campo] && <small className="p-error">{errors[campo].message}</small>}
                  <small style={{ display: "block", color: "#666", marginTop: 4 }}>{ayuda}</small>
                </div>
              ))}
            </div>
          </div>

          {/* SECCIÓN: SUNAT SIRE */}
          <div
            style={{
              padding: 24,
              border: "2px solid #4caf50",
              borderRadius: 12,
              backgroundColor: "#f1f8e9",
              marginBottom: 24,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
              <i className="pi pi-shield" style={{ fontSize: "1.5em", color: "#388e3c" }}></i>
              <h3 style={{ margin: 0, color: "#388e3c" }}>SUNAT SIRE</h3>
            </div>
            <small style={{ display: "block", color: "#2e7d32", marginBottom: 12 }}>
              Credenciales para integración con SUNAT SIRE.
            </small>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
              <div>
                <label htmlFor="sunatUsuarioSol">
                  Usuario SOL {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                </label>
                <InputText
                  id="sunatUsuarioSol"
                  {...register("sunatUsuarioSol")}
                  className={errors.sunatUsuarioSol ? "p-invalid" : ""}
                  placeholder="Usuario SOL"
                  disabled={readOnly || !esSuperUsuario}
                  style={{
                    fontWeight: "bold",
                    backgroundColor: !esSuperUsuario ? "#f5f5f5" : undefined,
                    cursor: !esSuperUsuario ? "not-allowed" : undefined
                  }}
                />
                {errors.sunatUsuarioSol && <small className="p-error">{errors.sunatUsuarioSol.message}</small>}
              </div>

              <div>
                <label htmlFor="sunatClaveSol">
                  Clave SOL {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                </label>
                <InputText
                  id="sunatClaveSol"
                  {...register("sunatClaveSol")}
                  className={errors.sunatClaveSol ? "p-invalid" : ""}
                  placeholder="Clave SOL"
                  disabled={readOnly || !esSuperUsuario}
                  type="password"
                  style={{
                    fontWeight: "bold",
                    backgroundColor: !esSuperUsuario ? "#f5f5f5" : undefined,
                    cursor: !esSuperUsuario ? "not-allowed" : undefined
                  }}
                />
                {errors.sunatClaveSol && <small className="p-error">{errors.sunatClaveSol.message}</small>}
              </div>

              <div>
                <label htmlFor="sunatClientId">
                  Client ID {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                </label>
                <InputText
                  id="sunatClientId"
                  {...register("sunatClientId")}
                  className={errors.sunatClientId ? "p-invalid" : ""}
                  placeholder="Client ID"
                  disabled={readOnly || !esSuperUsuario}
                  style={{
                    fontWeight: "bold",
                    backgroundColor: !esSuperUsuario ? "#f5f5f5" : undefined,
                    cursor: !esSuperUsuario ? "not-allowed" : undefined
                  }}
                />
                {errors.sunatClientId && <small className="p-error">{errors.sunatClientId.message}</small>}
              </div>

              <div>
                <label htmlFor="sunatClientSecret">
                  Client Secret {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                </label>
                <InputText
                  id="sunatClientSecret"
                  {...register("sunatClientSecret")}
                  className={errors.sunatClientSecret ? "p-invalid" : ""}
                  placeholder="Client Secret"
                  disabled={readOnly || !esSuperUsuario}
                  type="password"
                  style={{
                    fontWeight: "bold",
                    backgroundColor: !esSuperUsuario ? "#f5f5f5" : undefined,
                    cursor: !esSuperUsuario ? "not-allowed" : undefined
                  }}
                />
                {errors.sunatClientSecret && <small className="p-error">{errors.sunatClientSecret.message}</small>}
              </div>
            </div>
          </div>

          {/* SECCIÓN: RECURSOS HUMANOS - PLANILLA */}
          <div
            style={{
              padding: 24,
              border: "2px solid #f5b041",
              borderRadius: 12,
              backgroundColor: "#fef9e7",
              marginBottom: 24,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
              <i className="pi pi-id-card" style={{ fontSize: "1.5em", color: "#b9770e" }}></i>
              <h3 style={{ margin: 0, color: "#b9770e" }}>Recursos Humanos - Planilla</h3>
            </div>
            <small style={{ display: "block", color: "#9c640c", marginBottom: 12 }}>
              Régimen laboral de la empresa, REMYPE, seguro de salud y Relojcontrol. Las personas naturales (RUC 10) no procesan planilla.
            </small>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
              <div>
                <Controller
                  name="procesaPlanilla"
                  control={control}
                  render={({ field }) => (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Checkbox
                        inputId="procesaPlanilla"
                        checked={!!field.value}
                        onChange={(e) => field.onChange(e.checked)}
                        disabled={readOnly}
                      />
                      <label htmlFor="procesaPlanilla" style={{ fontWeight: "bold" }}>
                        La empresa procesa planilla
                      </label>
                    </div>
                  )}
                />
              </div>

              <div>
                <label htmlFor="regimenLaboralId">Régimen laboral</label>
                <Controller
                  name="regimenLaboralId"
                  control={control}
                  render={({ field }) => (
                    <Dropdown
                      id="regimenLaboralId"
                      value={field.value ? Number(field.value) : null}
                      options={regimenesLaborales}
                      optionLabel="descripcion"
                      optionValue="id"
                      placeholder="Seleccione el régimen laboral"
                      onChange={(e) => field.onChange(e.value)}
                      className={errors.regimenLaboralId ? "p-invalid" : ""}
                      style={{ width: "100%", fontWeight: "bold" }}
                      showClear
                      disabled={readOnly}
                    />
                  )}
                />
                {errors.regimenLaboralId && <small className="p-error">{errors.regimenLaboralId.message}</small>}
              </div>

              <div>
                <Controller
                  name="inscritoRemype"
                  control={control}
                  render={({ field }) => (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Checkbox
                        inputId="inscritoRemype"
                        checked={!!field.value}
                        onChange={(e) => field.onChange(e.checked)}
                        disabled={readOnly}
                      />
                      <label htmlFor="inscritoRemype" style={{ fontWeight: "bold" }}>
                        Inscrita en el REMYPE
                      </label>
                    </div>
                  )}
                />
                <small style={{ color: "#9c640c" }}>
                  Si no está inscrita, rige el régimen general aunque sea micro o pequeña empresa.
                </small>
              </div>

              <div>
                <label htmlFor="numeroRemype">Número de inscripción REMYPE</label>
                <InputText
                  id="numeroRemype"
                  {...register("numeroRemype")}
                  className={errors.numeroRemype ? "p-invalid" : ""}
                  maxLength={30}
                  disabled={readOnly}
                  style={{ fontWeight: "bold" }}
                />
                {errors.numeroRemype && <small className="p-error">{errors.numeroRemype.message}</small>}
              </div>

              <div>
                <Controller
                  name="usaSis"
                  control={control}
                  render={({ field }) => (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Checkbox
                        inputId="usaSis"
                        checked={!!field.value}
                        onChange={(e) => field.onChange(e.checked)}
                        disabled={readOnly}
                      />
                      <label htmlFor="usaSis" style={{ fontWeight: "bold" }}>
                        Usa SIS semicontributivo (en lugar de EsSalud)
                      </label>
                    </div>
                  )}
                />
                <small style={{ color: "#9c640c" }}>Solo aplica a microempresas.</small>
              </div>

              <div>
                <Controller
                  name="tieneEps"
                  control={control}
                  render={({ field }) => (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Checkbox
                        inputId="tieneEps"
                        checked={!!field.value}
                        onChange={(e) => field.onChange(e.checked)}
                        disabled={readOnly}
                      />
                      <label htmlFor="tieneEps" style={{ fontWeight: "bold" }}>
                        Tiene EPS (bonificación extraordinaria reducida)
                      </label>
                    </div>
                  )}
                />
              </div>

              <div>
                <label htmlFor="relojcontrolApiKey">
                  ApiKey de Relojcontrol {!esSuperUsuario && <span style={{ color: "#e91e63", fontSize: "0.85em" }}>(Solo SuperUsuario)</span>}
                </label>
                <InputText
                  id="relojcontrolApiKey"
                  {...register("relojcontrolApiKey")}
                  className={errors.relojcontrolApiKey ? "p-invalid" : ""}
                  placeholder="ApiKey de la empresa en Relojcontrol"
                  disabled={readOnly || !esSuperUsuario}
                  type="password"
                  style={{
                    fontWeight: "bold",
                    backgroundColor: !esSuperUsuario ? "#f5f5f5" : undefined,
                    cursor: !esSuperUsuario ? "not-allowed" : undefined,
                  }}
                />
                {errors.relojcontrolApiKey && <small className="p-error">{errors.relojcontrolApiKey.message}</small>}
              </div>

              <div>
                <Controller
                  name="relojcontrolActivo"
                  control={control}
                  render={({ field }) => (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Checkbox
                        inputId="relojcontrolActivo"
                        checked={!!field.value}
                        onChange={(e) => field.onChange(e.checked)}
                        disabled={readOnly || !esSuperUsuario}
                      />
                      <label htmlFor="relojcontrolActivo" style={{ fontWeight: "bold" }}>
                        Importar marcaciones de Relojcontrol
                      </label>
                    </div>
                  )}
                />
              </div>
            </div>
          </div>
          <div
            style={{
              marginTop: 24,
              display: "flex",
              justifyContent: "flex-end",
              gap: 12,
            }}
          >
            {isEdit && defaultValues.id && (
              <Button
                type="button"
                label="Vencimientos tributarios"
                icon="pi pi-calendar"
                onClick={() => setVencimientosVisible(true)}
                disabled={loading || isSubmitting}
                severity="info"
                raised
                outlined
                size="small"
                tooltip="Fechas de vencimiento de SUNAT, EsSalud y ONP para el RUC de la empresa"
                tooltipOptions={{ position: "top" }}
              />
            )}
            <Button
              type="button"
              label="Cancelar"
              onClick={onCancel}
              disabled={loading || isSubmitting}
              className="p-button-warning"
              severity="warning"
              raised
              outlined
              size="small"
            />
            <Button
              type="submit"
              label={isEdit ? "Actualizar" : "Registrar"}
              icon="pi pi-save"
              loading={loading || isSubmitting}
              disabled={readOnly || loading || isSubmitting}
              className="p-button-success"
              severity="success"
              raised
              outlined
              size="small"
            />
          </div>
        </div>
      </form>
      {isEdit && defaultValues.id && (
        <VencimientosTributariosDialog
          visible={vencimientosVisible}
          onHide={() => setVencimientosVisible(false)}
          empresa={{ id: defaultValues.id, razonSocial: defaultValues.razonSocial, ruc: defaultValues.ruc }}
          toast={toast}
          readOnly={readOnly}
        />
      )}
    </>
  );
}
