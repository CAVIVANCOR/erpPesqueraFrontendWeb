/**
 * Componente genérico para generación de Kardex
 * Patrón: Reutiliza estructura de diálogos existentes en el proyecto
 * Compatible con: OrdenCompra, PreFactura, NotaCredito, NotaDebito
 * 
 * FLUJO:
 * 1. Usuario selecciona almacén, concepto, fechas, lote, estados, direcciones
 * 2. Backend crea MovimientoAlmacen básico (PENDIENTE) con misma serie
 * 3. Redirige a edición para ajustes individuales por producto
 * 4. Usuario cierra y genera kardex con flujo profesional existente
 */

import React, { useState, useEffect, useRef } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Panel } from "primereact/panel";
import { Checkbox } from "primereact/checkbox";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputNumber } from "primereact/inputnumber";
import { Tag } from "primereact/tag";
import { Message } from "primereact/message";
import { Toast } from "primereact/toast";
import { getKardexConfig } from "./kardexConfig";
import { useKardexConfig } from "./useKardexConfig";
import ValidadorStockMultiProducto from "../ValidadorStockMultiProducto";
import { getAllUbicacionesFisicas } from "../../../api/ubicacionFisica";

export default function GenerarKardexDialog({
  visible,
  onHide,
  tipoDocumento,
  documentoId,
  numeroDocumento,
  serieDocumento,
  entidadComercial,
  entidadComercialId,
  tipoAlmacenId,
  regeneracion = false,
  datosIniciales = null,
  // Entregas parciales de una compra: lo pedido, lo recibido y lo pendiente de cada línea ({detalleId, descripcion, pedido, recibido, pendiente}).
  // Con ella el diálogo pide cuánto llegó en ESTA guía; sin ella (ventas, etc.) se ingresa/egresa el documento completo.
  lineasRecepcion = null,
  totalItems,
  empresaId,
  empresaEntidadComercialId,
  fechaDocumento,
  detallesDocumento = [], // ⭐ NUEVO: Array de detalles del documento
  onGenerar,
  loading: externalLoading = false,
}) {
  // Obtener configuración según tipo de documento
  const config = getKardexConfig(tipoDocumento);
  // Cargar datos necesarios (almacenes, conceptos, estados, direcciones)
  // Estado local para almacenId seleccionado
  const [almacenSeleccionado, setAlmacenSeleccionado] = useState(null);
  // La serie del documento limita los almacenes a su tipo; el usuario puede ampliar a todos (p. ej. compra de insumos con una serie de otro tipo de almacén)
  const [verTodosAlmacenes, setVerTodosAlmacenes] = useState(false);
  // Estado para ubicaciones físicas
  const [ubicacionesFisicas, setUbicacionesFisicas] = useState([]);
  const [loadingUbicaciones, setLoadingUbicaciones] = useState(false);

  const {
    almacenes,
    conceptos,
    estadosMercaderia,
    estadosCalidad,
    direccionesOrigen,
    direccionesDestino,
    loading: loadingData,
  } = useKardexConfig(
    empresaId,
    config.tipoConceptoId,
    config.tipoMovimientoId,
    config.tipoMovimiento,
    entidadComercialId,
    empresaEntidadComercialId,
    almacenSeleccionado, // ⭐ Usar estado local
    visible,
    verTodosAlmacenes ? null : tipoAlmacenId
  );

  // Estado del formulario
  const [formData, setFormData] = useState({
    almacenId: null,
    conceptoMovAlmacenId: null,
    fechaDocumento: fechaDocumento ? new Date(fechaDocumento) : new Date(),
    dirOrigenId: null,
    dirDestinoId: null,
    fechaIngreso: fechaDocumento ? new Date(fechaDocumento) : new Date(),
    fechaVencimiento: null,
    numGuiaSunat: "",
    fechaGuiaSunat: null,
    lote: "",
    estadoId: 6,
    estadoCalidadId: 10,
    ubicacionFisicaId: null, // ⭐ NUEVO
    observaciones: `${config.tipoMovimiento === "INGRESO" ? "Ingreso" : "Salida"} por ${numeroDocumento || "documento"}`,
  });

  // Estados para validador de stock
  const toast = useRef(null);
  const [mostrarValidador, setMostrarValidador] = useState(false);
  const [asignacionesLotes, setAsignacionesLotes] = useState(null);

  // Sincronizar almacén seleccionado con formData
  useEffect(() => {
    setAlmacenSeleccionado(formData.almacenId);
  }, [formData.almacenId]);

  // ⭐ NUEVO: Cargar ubicaciones físicas cuando cambia el almacén
  useEffect(() => {
    const cargarUbicaciones = async () => {
      if (!formData.almacenId) {
        setUbicacionesFisicas([]);
        setFormData(prev => ({ ...prev, ubicacionFisicaId: null }));
        return;
      }

      try {
        setLoadingUbicaciones(true);
        const ubicaciones = await getAllUbicacionesFisicas(formData.almacenId);
        setUbicacionesFisicas(ubicaciones || []);
        // Con una sola ubicación se elige sola; con varias se obliga a elegir (nunca se conserva la de otro almacén)
        setFormData((prev) => ({
          ...prev,
          ubicacionFisicaId:
            ubicaciones?.length === 1
              ? ubicaciones[0].id
              : ubicaciones?.some((u) => String(u.id) === String(prev.ubicacionFisicaId))
                ? prev.ubicacionFisicaId
                : null,
        }));
      } catch (error) {
        console.error("Error al cargar ubicaciones físicas:", error);
        setUbicacionesFisicas([]);
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "No se pudieron cargar las ubicaciones físicas",
          life: 3000,
        });
      } finally {
        setLoadingUbicaciones(false);
      }
    };

    cargarUbicaciones();
  }, [formData.almacenId]);

  // Cantidades de esta entrega por línea: lo pendiente, o las del ingreso que se regenera
  const [cantidades, setCantidades] = useState({});
  useEffect(() => {
    if (!visible || !lineasRecepcion) return;
    setCantidades(
      Object.fromEntries(
        lineasRecepcion.map((l) => [String(l.detalleId), datosIniciales?.cantidades?.[String(l.detalleId)] ?? Number(l.pendiente || 0)]),
      ),
    );
  }, [visible, lineasRecepcion, datosIniciales]);

  // Resetear formulario al abrir
  useEffect(() => {
    if (visible) {
      setVerTodosAlmacenes(false);
      setFormData({
        almacenId: null,
        conceptoMovAlmacenId: null,
        fechaDocumento: fechaDocumento ? new Date(fechaDocumento) : new Date(),
        dirOrigenId: null,
        dirDestinoId: null,
        fechaIngreso: fechaDocumento ? new Date(fechaDocumento) : new Date(),
        fechaVencimiento: null,
        numGuiaSunat: "",
        fechaGuiaSunat: null,
        lote: "",
        estadoId: 6, // LIBERADO
        estadoCalidadId: 10, // CALIDAD A
        ubicacionFisicaId: null,
        observaciones: `${config.tipoMovimiento === "INGRESO" ? "Ingreso" : "Salida"} por ${numeroDocumento || "documento"}`,
        // Regeneración: lo elegido al generar el movimiento actual (los ids que ya no existan en las listas se limpian solos)
        ...(datosIniciales
          ? {
              almacenId: datosIniciales.almacenId ?? null,
              ubicacionFisicaId: datosIniciales.ubicacionFisicaId ?? null,
              conceptoMovAlmacenId: datosIniciales.conceptoMovAlmacenId ?? null,
              dirOrigenId: datosIniciales.dirOrigenId ?? null,
              dirDestinoId: datosIniciales.dirDestinoId ?? null,
              fechaDocumento: datosIniciales.fechaDocumento ? new Date(datosIniciales.fechaDocumento) : new Date(),
              fechaIngreso: datosIniciales.fechaIngreso ? new Date(datosIniciales.fechaIngreso) : new Date(),
              fechaVencimiento: datosIniciales.fechaVencimiento ? new Date(datosIniciales.fechaVencimiento) : null,
              lote: datosIniciales.lote || "",
              numGuiaSunat: datosIniciales.numGuiaSunat || "",
              fechaGuiaSunat: datosIniciales.fechaGuiaSunat ? new Date(datosIniciales.fechaGuiaSunat) : null,
              observaciones: datosIniciales.observaciones || `Ingreso por ${numeroDocumento || "documento"}`,
            }
          : {}),
      });
    }
  }, [visible, numeroDocumento, config.tipoMovimiento, fechaDocumento, datosIniciales]);

  // Preselección de estados por DESCRIPCIÓN (no por id fijo): el estado de la mercadería siempre arranca en LIBERADO y la
  // calidad en CALIDAD A. Se usa el id tal como lo devuelve la lista para que el Dropdown reconozca el valor (los ids
  // llegan como texto y un 6 numérico no coincidiría con "6").
  useEffect(() => {
    if (!visible || estadosMercaderia.length === 0 || estadosCalidad.length === 0) return;
    const normalizar = (t) => String(t || "").trim().toUpperCase();
    const liberado = estadosMercaderia.find((e) => normalizar(e.descripcion) === "LIBERADO");
    const calidadA = estadosCalidad.find((e) => normalizar(e.descripcion) === "CALIDAD A");
    setFormData((prev) => ({
      ...prev,
      estadoId: liberado ? liberado.id : prev.estadoId,
      estadoCalidadId: calidadA ? calidadA.id : prev.estadoCalidadId,
    }));
  }, [visible, estadosMercaderia, estadosCalidad]);

  // Autoselección: un único almacén, concepto o dirección se elige solo; un concepto que deja de aplicar al cambiar de almacén se limpia
  useEffect(() => {
    if (!visible) return;
    setFormData((prev) => {
      const siguiente = { ...prev };
      if (!prev.almacenId && almacenes.length === 1) siguiente.almacenId = almacenes[0].id;
      if (prev.conceptoMovAlmacenId && !conceptos.some((c) => Number(c.id) === Number(prev.conceptoMovAlmacenId))) siguiente.conceptoMovAlmacenId = null;
      if (!siguiente.conceptoMovAlmacenId && conceptos.length === 1) siguiente.conceptoMovAlmacenId = conceptos[0].id;
      if (prev.dirDestinoId && !direccionesDestino.some((d) => Number(d.id) === Number(prev.dirDestinoId))) siguiente.dirDestinoId = null;
      if (!siguiente.dirOrigenId && direccionesOrigen.length === 1) siguiente.dirOrigenId = direccionesOrigen[0].id;
      // En un ingreso el origen suele ser el proveedor: si tiene una sola dirección, se preselecciona (aunque la lista incluya las de mi empresa)
      if (!siguiente.dirOrigenId && config.tipoMovimiento === "INGRESO") {
        const delProveedor = direccionesOrigen.filter((d) => Number(d.entidadComercialId) === Number(entidadComercialId));
        if (delProveedor.length === 1) siguiente.dirOrigenId = delProveedor[0].id;
      }
      if (!siguiente.dirDestinoId && direccionesDestino.length === 1) siguiente.dirDestinoId = direccionesDestino[0].id;
      return siguiente;
    });
  }, [visible, almacenes, conceptos, direccionesOrigen, direccionesDestino, config.tipoMovimiento, entidadComercialId]);

  // Preselección de la dirección destino por palabra clave: las plantas de recepción están creadas como direcciones de la
  // empresa y el almacén lleva su nombre (p. ej. "ALMACEN MATERIA PRIMA PLANTA GERVASI" ► la dirección que menciona GERVASI).
  // Solo se preselecciona si UNA dirección coincide más que las demás; la elección manual posterior del usuario se respeta,
  // porque este efecto solo corre al cambiar de almacén o de lista de direcciones.
  useEffect(() => {
    if (!visible || config.tipoMovimiento !== "INGRESO" || !formData.almacenId || direccionesDestino.length === 0) return;
    const almacen = almacenes.find((a) => Number(a.id) === Number(formData.almacenId));
    if (!almacen) return;
    const normalizar = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    const genericas = new Set([
      "ALMACEN", "ALMACENES", "MATERIA", "PRIMA", "PLANTA", "PRODUCTO", "PRODUCTOS", "TERMINADO", "FINAL", "PROCESO",
      "SEDE", "CENTRAL", "CENTRO", "DE", "DEL", "LA", "EL", "LOS", "LAS", "Y", "EN", "A",
      ...normalizar(almacen.tipoAlmacen?.nombre).split(/[^A-Z0-9]+/),
    ]);
    const claves = [...new Set(normalizar(`${almacen.nombre} ${almacen.centroAlmacen?.nombre || ""}`).split(/[^A-Z0-9]+/))].filter(
      (t) => t && !genericas.has(t)
    );
    if (claves.length === 0) return;
    const puntaje = direccionesDestino.map((d) => {
      const texto = normalizar(`${d.direccion} ${d.direccionArmada || ""} ${d.referencia || ""}`);
      return { id: d.id, puntos: claves.filter((c) => texto.includes(c)).length };
    });
    const mejor = Math.max(...puntaje.map((p) => p.puntos));
    const ganadoras = puntaje.filter((p) => p.puntos === mejor);
    if (mejor > 0 && ganadoras.length === 1) setFormData((prev) => ({ ...prev, dirDestinoId: ganadoras[0].id }));
  }, [visible, formData.almacenId, almacenes, direccionesDestino, config.tipoMovimiento]);

  // Handlers
  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleGenerar = () => {
    // Validaciones comunes
    if (!formData.almacenId) {
      return;
    }

    if (!formData.conceptoMovAlmacenId) {
      return;
    }

    if (!formData.fechaDocumento) {
      return;
    }

    if (!formData.dirOrigenId) {
      return;
    }

    // Validaciones solo para INGRESO
    if (config.tipoMovimiento === "INGRESO") {
      if (!formData.fechaIngreso) {
        return;
      }

      if (!formData.estadoId) {
        return;
      }

      if (!formData.estadoCalidadId) {
        return;
      }
    }

    if (lineasRecepcion && !lineasRecepcion.some((l) => Number(cantidades[String(l.detalleId)] || 0) > 0)) {
      toast.current?.show({ severity: "warn", summary: "Sin cantidades", detail: "Escriba la cantidad recibida de al menos una línea en la tabla de esta entrega.", life: 6000 });
      return;
    }

    // Llamar callback con datos completos
    onGenerar({
      ...(lineasRecepcion
        ? { lineas: lineasRecepcion.map((l) => ({ detalleId: Number(l.detalleId), cantidad: Number(cantidades[String(l.detalleId)] || 0) })) }
        : {}),
      almacenId: formData.almacenId,
      conceptoMovAlmacenId: formData.conceptoMovAlmacenId,
      tipoDocumentoAlmacen: config.tipoDocumentoAlmacen,
      fechaDocumento: formData.fechaDocumento,
      dirOrigenId: formData.dirOrigenId,
      dirDestinoId: formData.dirDestinoId || null,
      fechaIngreso: formData.fechaIngreso,
      fechaVencimiento: formData.fechaVencimiento,
      lote: formData.lote || null,
      // Guía de remisión del proveedor (opcional); la fecha viaja con toISOString (medianoche local)
      numGuiaSunat: formData.numGuiaSunat?.trim() || null,
      fechaGuiaSunat: formData.fechaGuiaSunat ? formData.fechaGuiaSunat.toISOString() : null,
      estadoId: formData.estadoId,
      estadoCalidadId: formData.estadoCalidadId,
      ubicacionFisicaId: formData.ubicacionFisicaId, // ⭐ AGREGAR ESTA LÍNEA
      observaciones: formData.observaciones,
      asignacionesLotes: asignacionesLotes, // ⭐ NUEVO: Incluir asignaciones de lotes
    });
  };

  // Templates
  const almacenOptionTemplate = (option) => {
    return (
      <div>
        <strong>{option.nombre}</strong>
        {option.descripcion && (
          <div style={{ fontSize: "0.85em", color: "#666" }}>
            {option.descripcion}
          </div>
        )}
      </div>
    );
  };

  const conceptoOptionTemplate = (option) => {
    return <strong>{option.descripcionArmada || option.descripcion}</strong>;
  };

  // Campo con rótulo, usado por todo el formulario para mantenerlo compacto y uniforme
  const campo = (id, rotulo, requerido, control, ayuda) => (
    <div>
      <label htmlFor={id} style={{ display: "block", marginBottom: "0.35rem", fontWeight: "bold" }}>
        {rotulo} {requerido && <span style={{ color: "red" }}>*</span>}
      </label>
      {control}
      {ayuda && <small style={{ color: "#6c757d", display: "block", marginTop: "0.2rem" }}>{ayuda}</small>}
    </div>
  );

  const footer = (
    <div>
      <Button
        label="Cancelar"
        icon="pi pi-times"
        onClick={onHide}
        className="p-button-text"
        disabled={externalLoading}
      />
      <Button
        label={regeneracion ? "Regenerar Movimiento" : "Crear Movimiento"}
        icon="pi pi-check"
        onClick={handleGenerar}
        className="p-button-success"
        disabled={
          !formData.almacenId ||
          !formData.ubicacionFisicaId ||
          !formData.conceptoMovAlmacenId ||
          !formData.fechaDocumento ||
          !formData.dirOrigenId ||
          (config.tipoMovimiento === "INGRESO" && !formData.fechaIngreso) ||
          (config.tipoMovimiento === "INGRESO" && !formData.estadoId) ||
          (config.tipoMovimiento === "INGRESO" && !formData.estadoCalidadId) ||
          externalLoading ||
          loadingData ||
          loadingUbicaciones
        }
        loading={externalLoading}
      />
    </div>
  );

  return (
    <Dialog
      visible={visible}
      onHide={onHide}
      header={config.tituloDialog}
      footer={footer}
      style={{ width: "1300px" }}
      modal
      closable={!externalLoading}
      blockScroll
    >
      <div style={{ display: "grid", gap: "1rem" }}>
        {regeneracion && (
          <Message
            severity="warn"
            style={{ width: "100%", justifyContent: "flex-start" }}
            text="Regeneración: al confirmar se elimina el movimiento de almacén actual (con su kardex y saldos) y se crea uno nuevo con estos datos. La dirección de destino elegida también queda como dirección de recepción de la compra. Si algo falla, no se cambia nada."
          />
        )}
        {campo(
          "almacen",
          config.labelAlmacen,
          true,
          <Dropdown
            id="almacen"
            value={formData.almacenId}
            options={almacenes}
            onChange={(e) => {
              handleChange("almacenId", e.value);
              setAlmacenSeleccionado(e.value);
            }}
            optionLabel="nombre"
            optionValue="id"
            placeholder={config.placeholderAlmacen}
            filter
            showClear
            style={{ width: "100%" }}
            itemTemplate={almacenOptionTemplate}
            disabled={loadingData || externalLoading}
            emptyMessage={tipoAlmacenId && !verTodosAlmacenes ? "No hay almacenes activos del tipo de la serie del documento: marque \"Ver almacenes de todos los tipos\"" : "No hay almacenes disponibles"}
          />,
          tipoAlmacenId && !verTodosAlmacenes ? "Solo almacenes del tipo de almacén de la serie del documento" : null
        )}
        {tipoAlmacenId && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: -8 }}>
            <Checkbox
              inputId="verTodosAlmacenes"
              checked={verTodosAlmacenes}
              onChange={(e) => {
                setVerTodosAlmacenes(e.checked);
                // El almacén elegido puede no existir en la lista nueva: se vuelve a elegir
                handleChange("almacenId", null);
                setAlmacenSeleccionado(null);
              }}
              disabled={externalLoading}
            />
            <label htmlFor="verTodosAlmacenes" style={{ fontSize: "0.85rem", cursor: "pointer" }}>
              Ver almacenes de todos los tipos (insumos, suministros, etc.)
            </label>
          </div>
        )}

        {campo(
          "ubicacionFisica",
          "Ubicación Física",
          true,
          <Dropdown
            id="ubicacionFisica"
            value={formData.ubicacionFisicaId}
            options={ubicacionesFisicas}
            onChange={(e) => handleChange("ubicacionFisicaId", e.value)}
            optionLabel="descripcion"
            optionValue="id"
            placeholder={!formData.almacenId ? "Primero seleccione un almacén" : "Seleccione una ubicación física"}
            filter
            style={{ width: "100%" }}
            disabled={!formData.almacenId || loadingUbicaciones || loadingData || externalLoading}
            emptyMessage={!formData.almacenId ? "Seleccione un almacén primero" : "No hay ubicaciones físicas disponibles para este almacén"}
            loading={loadingUbicaciones}
          />
        )}

        {campo(
          "concepto",
          config.labelConcepto,
          true,
          <Dropdown
            id="concepto"
            value={formData.conceptoMovAlmacenId}
            options={conceptos}
            onChange={(e) => handleChange("conceptoMovAlmacenId", e.value)}
            optionLabel="descripcionArmada"
            optionValue="id"
            placeholder={config.placeholderConcepto}
            filter
            filterBy="descripcionArmada"
            style={{ width: "100%" }}
            itemTemplate={conceptoOptionTemplate}
            disabled={loadingData || externalLoading}
            emptyMessage="No hay conceptos disponibles"
          />
        )}

        {campo(
          "fecha",
          "Fecha del Movimiento",
          true,
          <Calendar
            id="fecha"
            value={formData.fechaDocumento}
            onChange={(e) => handleChange("fechaDocumento", e.value)}
            dateFormat="dd/mm/yy"
            showIcon
            style={{ width: "100%" }}
            disabled={externalLoading}
          />
        )}

        {config.tipoMovimiento === "INGRESO" && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <div style={{ flex: 2, minWidth: 200 }}>
              {campo(
                "numGuiaSunat",
                "N° de guía del proveedor (opcional)",
                false,
                <InputText
                  id="numGuiaSunat"
                  value={formData.numGuiaSunat}
                  onChange={(e) => handleChange("numGuiaSunat", e.target.value.toUpperCase())}
                  maxLength={40}
                  placeholder="Ej: T001-00001234"
                  style={{ width: "100%", textTransform: "uppercase" }}
                  disabled={externalLoading}
                />
              )}
            </div>
            <div style={{ flex: 1, minWidth: 160 }}>
              {campo(
                "fechaGuiaSunat",
                "Fecha de la guía",
                false,
                <Calendar id="fechaGuiaSunat" value={formData.fechaGuiaSunat} onChange={(e) => handleChange("fechaGuiaSunat", e.value)} dateFormat="dd/mm/yy" showIcon showButtonBar style={{ width: "100%" }} disabled={externalLoading} />
              )}
            </div>
          </div>
        )}

        {config.tipoMovimiento === "INGRESO" && lineasRecepcion?.length > 0 && (
          <div>
            <label style={{ fontWeight: "bold", display: "block", marginBottom: 6 }}>Cantidades de esta entrega (guía)</label>
            <DataTable value={lineasRecepcion} size="small" stripedRows showGridlines dataKey="detalleId">
              <Column header="Producto" body={(l) => l.descripcion} />
              <Column header="Pedido" body={(l) => Number(l.pedido).toLocaleString("es-PE")} style={{ textAlign: "right", width: "6rem" }} />
              <Column header="Ya recibido" body={(l) => Number(l.recibido).toLocaleString("es-PE")} style={{ textAlign: "right", width: "6rem" }} />
              <Column header="Pendiente" body={(l) => <b>{Number(l.pendiente).toLocaleString("es-PE")}</b>} style={{ textAlign: "right", width: "6rem" }} />
              <Column
                header="Llegó en esta guía"
                style={{ width: "11rem" }}
                body={(l) => {
                  const cantidad = Number(cantidades[String(l.detalleId)] || 0);
                  const exceso = cantidad - Number(l.pendiente || 0);
                  return (
                    <div>
                      <InputNumber
                        value={cantidades[String(l.detalleId)] ?? 0}
                        onValueChange={(e) => setCantidades((prev) => ({ ...prev, [String(l.detalleId)]: e.value ?? 0 }))}
                        min={0}
                        minFractionDigits={0}
                        maxFractionDigits={4}
                        disabled={externalLoading}
                        inputStyle={{ width: "100%", textAlign: "right" }}
                        style={{ width: "100%" }}
                      />
                      {exceso > 0.0001 && <Tag severity="warning" value={`Excede lo pendiente en ${Number(exceso.toFixed(4)).toLocaleString("es-PE")}`} style={{ marginTop: 4 }} />}
                    </div>
                  );
                }}
              />
            </DataTable>
            <small style={{ color: "#607d8b" }}>Si llegó más de lo pedido se acepta con aviso. La factura se registra al final, cuando llegue el comprobante.</small>
          </div>
        )}

        {campo(
          "dirOrigen",
          "Dirección Origen",
          true,
          <Dropdown
            id="dirOrigen"
            value={formData.dirOrigenId}
            options={direccionesOrigen}
            onChange={(e) => handleChange("dirOrigenId", e.value)}
            optionLabel="etiqueta"
            optionValue="id"
            placeholder={config.tipoMovimiento === "INGRESO" ? "Seleccione dirección del proveedor o de mi empresa" : "Seleccione dirección de mi empresa"}
            filter
            filterBy="etiqueta"
            style={{ width: "100%" }}
            disabled={loadingData || externalLoading}
            emptyMessage="No hay direcciones disponibles"
          />,
          config.tipoMovimiento === "INGRESO" ? "Desde donde provienen los bienes (proveedor o mi empresa)" : "Desde donde salen los bienes (mi empresa)"
        )}

        {campo(
          "dirDestino",
          "Dirección Destino (Opcional)",
          false,
          <Dropdown
            id="dirDestino"
            value={formData.dirDestinoId}
            options={direccionesDestino}
            onChange={(e) => handleChange("dirDestinoId", e.value)}
            optionLabel="etiqueta"
            optionValue="id"
            placeholder={config.tipoMovimiento === "INGRESO" ? "Seleccione dirección de recepción" : "Seleccione dirección del cliente"}
            filter
            filterBy="etiqueta"
            showClear
            style={{ width: "100%" }}
            disabled={loadingData || externalLoading}
            emptyMessage="No hay direcciones disponibles"
          />,
          config.tipoMovimiento === "INGRESO"
            ? "Donde se recibirán los bienes (planta o almacén de mi empresa)"
            : "Donde se entregarán los bienes (cliente). Opcional para exportaciones."
        )}

        {/* Validación de stock (solo SALIDAS) */}
        {config.tipoMovimiento === "SALIDA" && detallesDocumento.length > 0 && (
          <div
            style={{
              padding: "0.8rem",
              backgroundColor: asignacionesLotes ? "#d4edda" : "#fff3cd",
              borderRadius: "8px",
              border: `1px solid ${asignacionesLotes ? "#28a745" : "#ffc107"}`,
            }}
          >
            <div style={{ marginBottom: "0.6rem" }}>
              <strong>
                {asignacionesLotes
                  ? `✅ Stock validado: ${asignacionesLotes.length} producto(s), ${asignacionesLotes.filter((a) => !a.esValido).length} incompleto(s)`
                  : "⚠️ Validación de stock pendiente (FIFO por lote)"}
              </strong>
            </div>
            <Button
              label={asignacionesLotes ? "Modificar Asignaciones" : "Validar Stock y Asignar Lotes"}
              icon={asignacionesLotes ? "pi pi-pencil" : "pi pi-check-square"}
              onClick={() => setMostrarValidador(true)}
              className={asignacionesLotes ? "p-button-success" : "p-button-warning"}
              disabled={loadingData || externalLoading}
              style={{ width: "100%" }}
            />
          </div>
        )}

        {/* Opciones secundarias: ya traen valores por defecto, solo se abren para cambiarlos */}
        <Panel header="Opciones adicionales (fechas, lote, estados, observaciones)" toggleable collapsed>
          <div style={{ display: "grid", gap: "1rem" }}>
            {config.tipoMovimiento === "INGRESO" && (
              <>
                {campo(
                  "fechaIngreso",
                  "Fecha de Ingreso",
                  true,
                  <Calendar id="fechaIngreso" value={formData.fechaIngreso} onChange={(e) => handleChange("fechaIngreso", e.value)} dateFormat="dd/mm/yy" showIcon style={{ width: "100%" }} disabled={externalLoading} />,
                  "Se aplica a todos los productos"
                )}
                {campo(
                  "fechaVencimiento",
                  "Fecha de Vencimiento (Opcional)",
                  false,
                  <Calendar id="fechaVencimiento" value={formData.fechaVencimiento} onChange={(e) => handleChange("fechaVencimiento", e.value)} dateFormat="dd/mm/yy" showIcon showButtonBar style={{ width: "100%" }} disabled={externalLoading} />
                )}
                {campo(
                  "lote",
                  "Lote (Opcional)",
                  false,
                  <InputText id="lote" value={formData.lote} onChange={(e) => handleChange("lote", e.target.value.toUpperCase())} style={{ width: "100%", textTransform: "uppercase" }} placeholder="Ej: LOTE-2026-001" disabled={externalLoading} />
                )}
                {campo(
                  "estadoId",
                  "Estado Mercadería",
                  true,
                  <Dropdown id="estadoId" value={formData.estadoId} options={estadosMercaderia} onChange={(e) => handleChange("estadoId", e.value)} optionLabel="descripcion" optionValue="id" placeholder="Seleccione estado" style={{ width: "100%" }} disabled={loadingData || externalLoading} emptyMessage="No hay estados disponibles" />,
                  "Por defecto LIBERADO"
                )}
                {campo(
                  "estadoCalidadId",
                  "Estado Calidad",
                  true,
                  <Dropdown id="estadoCalidadId" value={formData.estadoCalidadId} options={estadosCalidad} onChange={(e) => handleChange("estadoCalidadId", e.value)} optionLabel="descripcion" optionValue="id" placeholder="Seleccione calidad" style={{ width: "100%" }} disabled={loadingData || externalLoading} emptyMessage="No hay estados de calidad disponibles" />,
                  "Por defecto CALIDAD A"
                )}
              </>
            )}
            {campo(
              "observaciones",
              "Observaciones",
              false,
              <InputTextarea id="observaciones" value={formData.observaciones} onChange={(e) => handleChange("observaciones", e.target.value)} rows={2} style={{ width: "100%", textTransform: "uppercase" }} disabled={externalLoading} />
            )}
          </div>
        </Panel>
      </div>

      {/* Toast para notificaciones */}
      <Toast ref={toast} />

      {/* Componente de validación de stock */}
      {config.tipoMovimiento === "SALIDA" && (
        <ValidadorStockMultiProducto
          visible={mostrarValidador}
          onHide={() => setMostrarValidador(false)}
          empresaId={empresaId}
          detalles={detallesDocumento.map((d) => ({
            productoId: d.productoId,
            cantidad: d.cantidad || d.cantidadSolicitada || 0,
          }))}
          onConfirmar={(asignaciones) => {
            setAsignacionesLotes(asignaciones);
            setMostrarValidador(false);
            toast.current?.show({
              severity: "success",
              summary: "Asignaciones Confirmadas",
              detail: `Se asignaron lotes para ${asignaciones.length} productos`,
              life: 3000,
            });
          }}
        />
      )}
    </Dialog>
  );
}