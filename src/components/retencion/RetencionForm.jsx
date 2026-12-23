// src/components/retencion/RetencionForm.jsx
import React, { useState, useEffect, forwardRef, useImperativeHandle } from "react";
import { TabView, TabPanel } from "primereact/tabview";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";

import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { formatearNumero } from "../../utils/utils";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import BooleanToggleButton from "../common/BooleanToggleButton";
import { useForm } from "react-hook-form";
import PdfComprobanteRetencionCard from "./PdfComprobanteRetencionCard";
import AsientosRetencionDialog from "./AsientosRetencionDialog";
import { mensajeDeError } from "../../utils/mensajeError";
import { sincronizarPdfComprobanteRetencion } from "../../api/tesoreria/declaracionRetencion";
import {
  getRetencionById,
} from "../../api/tesoreria/retencion";

// ════════════════════════════════════════════════════════════
// CONSTANTES DE CONFIGURACIÓN - RETENCIONES
// ════════════════════════════════════════════════════════════

/**
 * ID del tipo "RETENCION" en la tabla TipoProvieneDe
 * Este valor se utiliza para filtrar los estados específicos de retenciones
 * en la tabla EstadoMultiFuncion mediante el campo tipoProvieneDeId
 * 
 * Referencia: TipoProvieneDe.id = 29 → "RETENCION"
 * 
 * Estados disponibles para retenciones (tipoProvieneDeId = 29):
 * - 129: PENDIENTE (secondary) - Retención registrada, pendiente de validación
 * - 130: VALIDADO (success) - Retención validada y confirmada
 * - 131: ASIENTO GENERADO (contrast) - Asiento contable generado automáticamente
 */
const TIPO_PROVIENE_DE_RETENCION = 29;

/**
 * Estado por defecto para nuevas retenciones
 * IMPORTANTE: Este ID corresponde al estado "PENDIENTE" en EstadoMultiFuncion
 * donde tipoProvieneDeId = 29 (RETENCION)
 */
const ESTADO_DEFAULT_PENDIENTE = 129;

/**
 * IDs de estados específicos para retenciones
 */
const ESTADOS_RETENCION = {
  PENDIENTE: 129,           // Retención pendiente
  VALIDADO: 130,            // Retención validada
  ASIENTO_GENERADO: 131,    // Asiento contable generado
};

/**
 * Valores por defecto para montos
 */
const MONTO_DEFAULT = 0;

const RetencionForm = forwardRef((props, ref) => {
  const {
    isEdit,
    defaultValues,
    empresas,
    tiposRetencionPercepcion,
    monedas,
    estados,
    periodosContables,
    entidadesComerciales,
    empresaFija,
    onSubmit,
    onCancel,
    loading,
    readOnly,
    permisos,
    toast,
    onPdfGuardado,
  } = props;

  const { usuario } = useAuthStore();
  // Comprobante de retención registrado: importe cubierto (importePagado) con su N°; en una retención de compra eso significa "comprobante asignado"
  const tieneComprobante = Number(defaultValues?.importePagado) > 0 && !!defaultValues?.numeroDocumento;
  const [verAsiento, setVerAsiento] = useState(false);
  // Documento del proveedor que originó la retención: el comprobante de la compra o, en un saldo inicial (sin compra), su factura de origen
  const esSI = !!defaultValues?.esSaldoInicial;
  const documentoOrigen = esSI
    ? {
        tipo: defaultValues.tipoDocumentoOrigen?.descripcion,
        numero: defaultValues.numeroDocumentoOrigen,
        fecha: defaultValues.fechaDocumentoOrigen,
      }
    : {
        tipo: defaultValues?.ordenCompra?.tipoDocumentoFinal?.descripcion,
        numero: defaultValues?.ordenCompra?.numeroDocumentoFinal || defaultValues?.ordenCompra?.numeroDocumento,
        fecha: defaultValues?.ordenCompra?.fechaFacturacion || defaultValues?.ordenCompra?.fechaDocumento,
      };

  // PDF del comprobante: el adjunto genérico lo sube y deja grabada su ruta en la retención (urlComprobantePdf); luego se copia a las demás retenciones
  // que comparten el mismo comprobante (mismo proveedor y N°) y se avisa a la lista para que lo muestre.
  const pdfForm = useForm({ defaultValues: { urlComprobantePdf: defaultValues?.urlComprobantePdf || "" } });
  const urlPdfActual = pdfForm.watch("urlComprobantePdf");
  useEffect(() => {
    if (!defaultValues?.id || !tieneComprobante) return;
    if ((urlPdfActual || "") === (defaultValues.urlComprobantePdf || "")) return;
    sincronizarPdfComprobanteRetencion(defaultValues.id)
      .then(() => onPdfGuardado?.())
      .catch((error) =>
        toast?.current?.show({ severity: "error", summary: "No se pudo copiar el PDF a las demás retenciones", detail: mensajeDeError(error, "No se pudo copiar el PDF del comprobante"), life: 12000 }),
      );
  }, [urlPdfActual]);
  
  // Estado único para todos los campos del formulario
  const [formData, setFormData] = useState({
    empresaId: defaultValues?.empresaId
      ? Number(defaultValues.empresaId)
      : empresaFija
        ? Number(empresaFija)
        : null,
    preFacturaId: defaultValues?.preFacturaId ? Number(defaultValues.preFacturaId) : null,
    ordenCompraId: defaultValues?.ordenCompraId ? Number(defaultValues.ordenCompraId) : null,
    origenOperacionComprasVentas: defaultValues?.origenOperacionComprasVentas || false,
    entidadComercialId: defaultValues?.entidadComercialId ? Number(defaultValues.entidadComercialId) : null,
    tipoRetencionId: defaultValues?.tipoRetencionId ? Number(defaultValues.tipoRetencionId) : null,
    tasaRetencion: defaultValues?.tasaRetencion || 0,
    tipoDocumentoId: defaultValues?.tipoDocumentoId ? Number(defaultValues.tipoDocumentoId) : null,
    // Una retención sin comprobante guarda copiados el N° y la fecha de la compra: no son del comprobante de retención, se muestran vacíos
    numeroDocumento: defaultValues?.id && !(Number(defaultValues.importePagado) > 0) ? "" : defaultValues?.numeroDocumento || "",
    fechaEmision: defaultValues?.id && !(Number(defaultValues.importePagado) > 0) ? null : defaultValues?.fechaEmision ? new Date(defaultValues.fechaEmision) : new Date(),
    monedaId: defaultValues?.monedaId ? Number(defaultValues.monedaId) : null,
    importeTotal: defaultValues?.importeTotal || MONTO_DEFAULT,
    importeRequerido: defaultValues?.importeRequerido || MONTO_DEFAULT,
    importePagado: defaultValues?.importePagado || MONTO_DEFAULT,
    saldoPendiente: defaultValues?.saldoPendiente || MONTO_DEFAULT,
    estadoPagoId: defaultValues?.estadoPagoId ? Number(defaultValues.estadoPagoId) : ESTADO_DEFAULT_PENDIENTE,
    aplicadaCredito: defaultValues?.aplicadaCredito || false,
    fechaAplicacion: defaultValues?.fechaAplicacion ? new Date(defaultValues.fechaAplicacion) : null,
    observaciones: defaultValues?.observaciones || "",
    fechaContable: defaultValues?.fechaContable ? new Date(defaultValues.fechaContable) : new Date(),
    periodoContableId: defaultValues?.periodoContableId ? Number(defaultValues.periodoContableId) : null,
    creadoPor: defaultValues?.creadoPor || null,
    actualizadoPor: defaultValues?.actualizadoPor || null,
  });

  // Función para actualizar campos individuales
  const onChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Filtrar períodos contables por empresa seleccionada
  const periodosContablesFiltrados = React.useMemo(() => {
    if (!periodosContables) return [];

    return periodosContables
      .filter((p) => {
        const perteneceAEmpresa =
          Number(p.empresaId) === Number(formData.empresaId);
        const esPeriodoSeleccionado =
          formData.periodoContableId &&
          Number(p.id) === Number(formData.periodoContableId);

        return perteneceAEmpresa || esPeriodoSeleccionado;
      })
      .sort((a, b) => {
        return new Date(b.fechaInicio) - new Date(a.fechaInicio);
      })
      .map((p) => {
        let estadoLabel = "";
        const estadoId = Number(p.estadoId);

        if (estadoId === 73) {
          estadoLabel = "🟢 ABIERTO";
        } else if (estadoId === 74) {
          estadoLabel = "🔴 CERRADO";
        } else if (estadoId === 75) {
          estadoLabel = "🔒 BLOQUEADO";
        } else {
          estadoLabel = "⚪ SIN ESTADO";
        }

        return {
          label: `${p.nombrePeriodo} - ${estadoLabel}`,
          value: Number(p.id),
          estadoId: estadoId,
          disabled: estadoId !== 73 && !isEdit,
        };
      });
  }, [formData.empresaId, formData.periodoContableId, periodosContables, isEdit]);

  // Obtener color de moneda
  const getColorPorMoneda = () => {
    if (!formData.monedaId) return "#ffffff";
    const moneda = monedas?.find((m) => Number(m.id) === Number(formData.monedaId));
    return moneda?.colorFondo || "#ffffff";
  };

  // Calcular saldoPendiente cuando cambie importeRequerido o importePagado
  useEffect(() => {
    const nuevoSaldo = Number(formData.importeRequerido) - Number(formData.importePagado || 0);
    if (nuevoSaldo !== formData.saldoPendiente) {
      onChange("saldoPendiente", nuevoSaldo);
    }
  }, [formData.importeRequerido, formData.importePagado]);

  // Calcular estado automáticamente según pagos
  useEffect(() => {
    // Por ahora, el estado se maneja manualmente
    // No hay cálculo automático de estados para retenciones
  }, [
    formData.importeRequerido,
    formData.importePagado,
    formData.saldoPendiente,
    isEdit,
  ]);

  const recargarRetencionDesdeBackend = async () => {
    if (!isEdit || !defaultValues?.id) return;

    try {
      const retencionActualizada = await getRetencionById(defaultValues.id);
      onChange("importeRequerido", retencionActualizada.importeRequerido || 0);
      onChange("importePagado", retencionActualizada.importePagado || 0);
      onChange("saldoPendiente", retencionActualizada.saldoPendiente || 0);
      onChange("estadoPagoId", retencionActualizada.estadoPagoId || ESTADO_DEFAULT_PENDIENTE);
    } catch (error) {
      console.error("Error al recargar retención desde backend:", error);
    }
  };

  useImperativeHandle(ref, () => ({
    recargarRetencionDesdeBackend,
  }));

  const handleSubmit = () => {
    if (loading) return;

    const data = {
      empresaId: Number(formData.empresaId),
      preFacturaId: formData.preFacturaId ? Number(formData.preFacturaId) : null,
      ordenCompraId: formData.ordenCompraId ? Number(formData.ordenCompraId) : null,
      origenOperacionComprasVentas: formData.origenOperacionComprasVentas || false,
      entidadComercialId: Number(formData.entidadComercialId),
      tipoRetencionId: formData.tipoRetencionId ? Number(formData.tipoRetencionId) : null,
      tasaRetencion: Number(formData.tasaRetencion) || 0,
      tipoDocumentoId: formData.tipoDocumentoId ? Number(formData.tipoDocumentoId) : null,
      numeroDocumento: formData.numeroDocumento || null,
      fechaEmision: formData.fechaEmision || null,
      monedaId: Number(formData.monedaId),
      importeTotal: Number(formData.importeTotal) || MONTO_DEFAULT,
      importeRequerido: Number(formData.importeRequerido),
      importePagado: Number(formData.importePagado) || MONTO_DEFAULT,
      saldoPendiente: Number(formData.saldoPendiente),
      estadoPagoId: Number(formData.estadoPagoId),
      aplicadaCredito: formData.aplicadaCredito || false,
      fechaAplicacion: formData.fechaAplicacion || null,
      observaciones: formData.observaciones || null,
      fechaContable: formData.fechaContable || null,
      periodoContableId: formData.periodoContableId ? Number(formData.periodoContableId) : null,
      creadoPor: isEdit ? formData.creadoPor : usuario?.personalId ? Number(usuario.personalId) : null,
      actualizadoPor: isEdit && usuario?.personalId ? Number(usuario.personalId) : null,
    };
    onSubmit(data);
  };

  return (
    <>
      <TabView>
        {/* TAB 1: DATOS GENERALES */}
        <TabPanel header="Datos Generales" leftIcon="pi pi-file">
          <div className="p-fluid">

            <div
              style={{
                display: "flex",
                gap: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              {/* Empresa */}
              <div style={{ flex: 1 }}>
                <label htmlFor="empresaId">
                  Empresa <span className="text-red-500">*</span>
                </label>
                <Dropdown
                  id="empresaId"
                  value={formData.empresaId}
                  options={empresas?.map((e) => ({
                    label: e.razonSocial,
                    value: Number(e.id),
                  })) || []}
                  onChange={(e) => onChange("empresaId", e.value)}
                  placeholder="Seleccione empresa"
                  filter
                  disabled={true}
                />
              </div>

              {/* Entidad Comercial */}
              <div style={{ flex: 1 }}>
                <label htmlFor="entidadComercialId">
                  Entidad Comercial <span className="text-red-500">*</span>
                </label>
                <Dropdown
                  id="entidadComercialId"
                  value={formData.entidadComercialId}
                  options={entidadesComerciales?.map((e) => ({
                    label: e.razonSocial,
                    value: Number(e.id),
                  })) || []}
                  onChange={(e) => onChange("entidadComercialId", e.value)}
                  placeholder="Seleccione entidad"
                  filter
                  disabled={readOnly || loading}
                />
              </div>

              {/* Origen Operación */}
              <div style={{ flex: 1 }}>
                <label htmlFor="origenOperacionComprasVentas">
                  Origen Operación
                </label>
                <BooleanToggleButton
                  value={formData.origenOperacionComprasVentas}
                  onChange={(value) => onChange("origenOperacionComprasVentas", value)}
                  labelTrue="COMPRA"
                  labelFalse="VENTA"
                  severityTrue="warning"
                  severityFalse="success"
                  disabled={readOnly || loading}
                />
              </div>
            </div>

            {/* Documento de la compra: el comprobante del proveedor (documento final) que originó la retención */}
            {(defaultValues?.ordenCompra || esSI) && (
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexDirection: window.innerWidth < 768 ? "column" : "row",
                }}
              >
                <div style={{ flex: 1 }}>
                  <label htmlFor="tipoDocumentoCompra">Tipo de documento de la compra</label>
                  <InputText id="tipoDocumentoCompra" value={documentoOrigen.tipo || "-"} disabled />
                </div>
                <div style={{ flex: 1 }}>
                  <label htmlFor="numeroDocumentoCompra">Número del documento de la compra</label>
                  <InputText id="numeroDocumentoCompra" value={documentoOrigen.numero || "-"} disabled />
                </div>
                <div style={{ flex: 1 }}>
                  <label htmlFor="fechaDocumentoCompra">Fecha del documento de la compra</label>
                  <InputText
                    id="fechaDocumentoCompra"
                    value={documentoOrigen.fecha ? new Date(documentoOrigen.fecha).toLocaleDateString("es-PE") : "-"}
                    disabled
                  />
                </div>
                {esSI && (
                  <div style={{ display: "flex", alignItems: "end", gap: 8 }}>
                    <span className="p-tag p-tag-info" style={{ alignSelf: "center" }}>SALDO INICIAL</span>
                    <Button type="button" label="Ver asiento" icon="pi pi-book" outlined onClick={() => setVerAsiento(true)} />
                  </div>
                )}
              </div>
            )}
            {esSI && <AsientosRetencionDialog visible={verAsiento} onHide={() => setVerAsiento(false)} retencion={defaultValues} puedeRegenerar={!readOnly} />}

            <div
              style={{
                display: "flex",
                gap: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              {/* Tipo Retención */}
              <div style={{ flex: 1 }}>
                <label htmlFor="tipoRetencionId">
                  Tipo de Retención
                </label>
                <Dropdown
                  id="tipoRetencionId"
                  value={formData.tipoRetencionId}
                  options={tiposRetencionPercepcion?.map((t) => ({
                    label: `${t.codigo} - ${t.nombre}`,
                    value: Number(t.id),
                  })) || []}
                  onChange={(e) => onChange("tipoRetencionId", e.value)}
                  placeholder="Seleccione tipo"
                  filter
                  showClear
                  disabled={readOnly || loading}
                />
              </div>

              {/* Tasa Retención */}
              <div style={{ flex: 1 }}>
                <label htmlFor="tasaRetencion">
                  Tasa Retención (%)
                </label>
                <InputNumber
                  id="tasaRetencion"
                  value={formData.tasaRetencion}
                  onValueChange={(e) => onChange("tasaRetencion", e.value || 0)}
                  mode="decimal"
                  minFractionDigits={2}
                  maxFractionDigits={2}
                  disabled={readOnly || loading}
                />
              </div>

              {/* Número Documento */}
              <div style={{ flex: 1 }}>
                <label htmlFor="numeroDocumento">N° Comprobante de retención</label>
                <InputText
                  id="numeroDocumento"
                  value={formData.numeroDocumento}
                  onChange={(e) => onChange("numeroDocumento", e.target.value)}
                  placeholder="Número constancia"
                  disabled={readOnly || loading}
                />
              </div>

              {/* Fecha Emisión */}
              <div style={{ flex: 1 }}>
                <label htmlFor="fechaEmision">
                  Fecha comprobante de retención
                </label>
                <Calendar
                  id="fechaEmision"
                  value={formData.fechaEmision}
                  onChange={(e) => onChange("fechaEmision", e.value)}
                  dateFormat="dd/mm/yy"
                  showIcon
                  disabled={readOnly || loading}
                />
              </div>
            </div>

            {/* Comprobante de retención (E001-...) que la empresa genera en SUNAT: se asigna desde la lista a varias retenciones del mismo proveedor */}
            {defaultValues?.id && (
              <div
                style={{
                  marginTop: 10,
                  border: `1px solid ${tieneComprobante ? "#2e7d32" : "#ef6c00"}`,
                  borderRadius: 6,
                  padding: "8px 12px",
                  background: tieneComprobante ? "#e8f5e9" : "#fff3e0",
                }}
              >
                <div style={{ fontWeight: "bold", color: tieneComprobante ? "#2e7d32" : "#ef6c00", marginBottom: 6 }}>
                  <i className={tieneComprobante ? "pi pi-check-circle" : "pi pi-exclamation-triangle"} style={{ marginRight: 6 }} />
                  {tieneComprobante ? "COMPROBANTE DE RETENCIÓN REGISTRADO" : "SIN COMPROBANTE DE RETENCIÓN"}
                </div>
                {tieneComprobante ? (
                  <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
                    <div>
                      <small>N° del comprobante</small>
                      <div style={{ fontWeight: "bold" }}>{defaultValues.numeroDocumento || "-"}</div>
                    </div>
                    <div>
                      <small>Fecha de emisión</small>
                      <div style={{ fontWeight: "bold" }}>{defaultValues.fechaEmision ? new Date(defaultValues.fechaEmision).toLocaleDateString("es-PE") : "-"}</div>
                    </div>
                  </div>
                ) : (
                  <small>
                    Aún no tiene comprobante. Asígnelo desde la lista: marque las retenciones del mismo proveedor y pulse <b>Asignar comprobante</b> (N°, fecha y PDF).
                  </small>
                )}
                {tieneComprobante ? (
                  <div style={{ marginTop: 8 }}>
                    <PdfComprobanteRetencionCard
                      retencionId={defaultValues.id}
                      control={pdfForm.control}
                      errors={pdfForm.formState.errors}
                      setValue={pdfForm.setValue}
                      watch={pdfForm.watch}
                      getValues={pdfForm.getValues}
                      defaultValues={{ urlComprobantePdf: defaultValues.urlComprobantePdf || "" }}
                      readOnly={readOnly}
                    />
                  </div>
                ) : (
                  <div style={{ marginTop: 6 }}>
                    <small>
                      <i className="pi pi-file-pdf" style={{ marginRight: 4 }} />
                      El PDF se sube cuando la retención tiene comprobante.
                    </small>
                  </div>
                )}
              </div>
            )}

            <div
              style={{
                display: "flex",
                gap: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              {/* Moneda */}
              <div style={{ flex: 1 }}>
                <label htmlFor="monedaId">
                  Moneda <span className="text-red-500">*</span>
                </label>
                <Dropdown
                  id="monedaId"
                  value={formData.monedaId}
                  options={monedas?.map((m) => ({
                    label: m.codigoSunat,
                    value: Number(m.id),
                  })) || []}
                  onChange={(e) => onChange("monedaId", e.value)}
                  placeholder="Seleccione moneda"
                  disabled={readOnly || loading}
                />
              </div>

              {/* Importe Total */}
              <div style={{ flex: 1 }}>
                <label htmlFor="importeTotal">
                  Importe Total
                </label>
                <InputNumber
                  id="importeTotal"
                  value={formData.importeTotal}
                  onValueChange={(e) => onChange("importeTotal", e.value || 0)}
                  mode="decimal"
                  minFractionDigits={2}
                  maxFractionDigits={2}
                  disabled={readOnly || loading}
                  style={{ backgroundColor: getColorPorMoneda() }}
                />
              </div>

              {/* Importe Retenido */}
              <div style={{ flex: 1 }}>
                <label htmlFor="importeRequerido">
                  Importe Retenido <span className="text-red-500">*</span>
                </label>
                <InputNumber
                  id="importeRequerido"
                  value={formData.importeRequerido}
                  onValueChange={(e) => onChange("importeRequerido", e.value || 0)}
                  mode="decimal"
                  minFractionDigits={2}
                  maxFractionDigits={2}
                  disabled={readOnly || loading}
                  style={{ backgroundColor: getColorPorMoneda() }}
                />
              </div>

              {/* Importe Pagado */}
              <div style={{ flex: 1 }}>
                <label htmlFor="importePagado">Importe Pagado</label>
                <InputNumber
                  id="importePagado"
                  value={formData.importePagado}
                  mode="decimal"
                  minFractionDigits={2}
                  maxFractionDigits={2}
                  disabled
                  style={{ backgroundColor: getColorPorMoneda() }}
                />
              </div>

              {/* Saldo Pendiente */}
              <div style={{ flex: 1 }}>
                <label htmlFor="saldoPendiente">Saldo Pendiente</label>
                <InputNumber
                  id="saldoPendiente"
                  value={formData.saldoPendiente}
                  mode="decimal"
                  minFractionDigits={2}
                  maxFractionDigits={2}
                  disabled
                  style={{ backgroundColor: getColorPorMoneda() }}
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
              {/* Estado */}
              <div style={{ flex: 1 }}>
                <label htmlFor="estadoPagoId">
                  Estado <span className="text-red-500">*</span>
                </label>
                <Dropdown
                  id="estadoPagoId"
                  value={formData.estadoPagoId}
                  options={estados
                    ?.filter((e) => Number(e.tipoProvieneDeId) === TIPO_PROVIENE_DE_RETENCION)
                    ?.map((e) => ({
                      label: e.descripcion,
                      value: Number(e.id),
                    })) || []}
                  onChange={(e) => onChange("estadoPagoId", e.value)}
                  placeholder="Seleccione estado"
                  disabled={readOnly || loading}
                  showClear
                />
              </div>

              {/* Período Contable */}
              <div style={{ flex: 1 }}>
                <label htmlFor="periodoContableId">Período Contable</label>
                <Dropdown
                  id="periodoContableId"
                  value={formData.periodoContableId}
                  options={periodosContablesFiltrados}
                  onChange={(e) => onChange("periodoContableId", e.value)}
                  placeholder="Seleccione período"
                  filter
                  showClear
                  disabled={readOnly || loading}
                />
              </div>

              {/* Fecha Contable */}
              <div style={{ flex: 1 }}>
                <label htmlFor="fechaContable">
                  Fecha Contable
                </label>
                <Calendar
                  id="fechaContable"
                  value={formData.fechaContable}
                  onChange={(e) => onChange("fechaContable", e.value)}
                  dateFormat="dd/mm/yy"
                  showIcon
                  disabled={readOnly || loading}
                />
              </div>

              {/* Aplicado */}
              <div style={{ flex: 1 }}>
                <label>Aplicado</label>
                <div style={{ marginTop: "0.5rem" }}>
                  <BooleanToggleButton
                    value={formData.aplicadaCredito}
                    onChange={(value) => onChange("aplicadaCredito", value)}
                    labelTrue="SÍ"
                    labelFalse="NO"
                    severityTrue="success"
                    severityFalse="secondary"
                    disabled={readOnly || loading}
                  />
                </div>
              </div>

              {/* Fecha Aplicación */}
              {formData.aplicadaCredito && (
                <div style={{ flex: 1 }}>
                  <label htmlFor="fechaAplicacion">
                    Fecha Aplicación
                  </label>
                  <Calendar
                    id="fechaAplicacion"
                    value={formData.fechaAplicacion}
                    onChange={(e) => onChange("fechaAplicacion", e.value)}
                    dateFormat="dd/mm/yy"
                    showIcon
                    disabled={readOnly || loading}
                  />
                </div>
              )}
            </div>

            {/* Observaciones */}
            <div style={{ marginTop: "1rem" }}>
              <label htmlFor="observaciones">Observaciones</label>
              <InputTextarea
                id="observaciones"
                value={formData.observaciones}
                onChange={(e) => onChange("observaciones", e.target.value)}
                rows={3}
                disabled={readOnly || loading}
              />
            </div>

            {/* Botones */}
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "0.5rem",
                marginTop: "1rem",
              }}
            >
              <Button
                label="Cancelar"
                icon="pi pi-times"
                className="p-button-secondary"
                onClick={onCancel}
                disabled={loading}
              />
              {!readOnly && (
                <Button
                  label={isEdit ? "Actualizar" : "Guardar"}
                  icon="pi pi-check"
                  className="p-button-primary"
                  onClick={handleSubmit}
                  loading={loading}
                />
              )}
            </div>
          </div>
        </TabPanel>

        {/* TAB 2: PAGOS - Solo visible en edición */}
        {isEdit && (
          <TabPanel header="Pagos" leftIcon="pi pi-money-bill">
            <div className="p-fluid">
              <p style={{ marginBottom: "1rem", color: "#666" }}>
                Los pagos de retención se registran en el módulo de Movimientos de Caja
              </p>
              
              {/* Aquí irían los pagos vinculados desde MovimientoCaja */}
              <DataTable
                value={[]}
                emptyMessage="No hay pagos registrados"
              >
                <Column field="fechaPago" header="Fecha" />
                <Column field="monto" header="Monto" />
                <Column field="medioPago" header="Medio de Pago" />
              </DataTable>
            </div>
          </TabPanel>
        )}
      </TabView>
    </>
  );
});

export default RetencionForm;
