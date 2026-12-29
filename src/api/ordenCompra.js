// src/api/ordenCompra.js
import axios from "axios";
import { useAuthStore } from "../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/ordenes-compra`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

// Con filtros (empresaId, desde, hasta, tipoLibro) el servidor filtra y devuelve la lista liviana; sin filtros, la lista completa histórica
export async function getOrdenesCompra(filtros = {}) {
  const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== null && v !== undefined && v !== ""));
  const res = await axios.get(API_URL, { params, headers: getAuthHeaders() });
  return res.data;
}

/**
 * Detalle completo de las órdenes indicadas (para Excel/PDF del registro de compras)
 * @param {Array<number>} ids - Ids de las órdenes mostradas
 */
export async function getDetalleExportacionOrdenesCompra(ids) {
  const res = await axios.post(`${API_URL}/detalle-exportacion`, { ids }, { headers: getAuthHeaders() });
  return res.data;
}

/**
 * Estado de aplicación (canje) de una Nota de Crédito de compra a su documento afecto
 */
export async function getEstadoNotaCreditoOC(id) {
  const res = await axios.get(`${API_URL}/${id}/estado-nota-credito`, { headers: getAuthHeaders() });
  return res.data;
}

/** Aplica la Nota de Crédito de compra al documento afecto (canje) */
export async function aplicarNotaCreditoOC(id) {
  const res = await axios.post(`${API_URL}/${id}/aplicar-nota-credito`, {}, { headers: getAuthHeaders() });
  return res.data;
}

/** Revierte la aplicación de la Nota de Crédito de compra */
export async function revertirNotaCreditoOC(id) {
  const res = await axios.post(`${API_URL}/${id}/revertir-nota-credito`, {}, { headers: getAuthHeaders() });
  return res.data;
}

/** Qué debe hacerse en el almacén con una nota de crédito de compra (según su motivo) */
export async function getAlmacenNotaCreditoOC(id) {
  const res = await axios.get(`${API_URL}/${id}/almacen-nota-credito`, { headers: getAuthHeaders() });
  return res.data;
}

/** Genera el movimiento de almacén de la nota de crédito: salida al costo de la factura o ajuste de costo */
export async function generarAlmacenNotaCreditoOC(id, cuerpo = {}) {
  const res = await axios.post(`${API_URL}/${id}/almacen-nota-credito`, cuerpo, { headers: getAuthHeaders() });
  return res.data;
}

/** Revierte el movimiento de almacén de la nota de crédito */
export async function revertirAlmacenNotaCreditoOC(id) {
  const res = await axios.post(`${API_URL}/${id}/revertir-almacen-nota-credito`, {}, { headers: getAuthHeaders() });
  return res.data;
}

/** Anticipos disponibles y ya aplicados de una factura final de compra */
export async function getAnticiposOC(id) {
  const res = await axios.get(`${API_URL}/${id}/anticipos-disponibles`, { headers: getAuthHeaders() });
  return res.data;
}

/** Descuenta anticipos en la factura final de compra (línea negativa por anticipo) */
export async function aplicarAnticiposOC(id, anticipoIds) {
  const res = await axios.post(`${API_URL}/${id}/aplicar-anticipos`, { anticipoIds }, { headers: getAuthHeaders() });
  return res.data;
}

/** Revierte los anticipos descontados en la factura final de compra */
export async function revertirAnticiposOC(id) {
  const res = await axios.post(`${API_URL}/${id}/revertir-anticipos`, {}, { headers: getAuthHeaders() });
  return res.data;
}

export async function getOrdenCompraPorId(id) {
  const res = await axios.get(`${API_URL}/${id}`, {
    headers: getAuthHeaders(),
  });
  return res.data;
}

export async function crearOrdenCompra(data) {
  const res = await axios.post(API_URL, data, { headers: getAuthHeaders() });
  return res.data;
}

export async function actualizarOrdenCompra(id, data) {
  const res = await axios.put(`${API_URL}/${id}`, data, {
    headers: getAuthHeaders(),
  });
  return res.data;
}

/**
 * Actualiza SOLO el tipo de cambio de una OC (Regeneración Masiva - FASE 0).
 * No usar actualizarOrdenCompra() para esto: el PUT genérico recalcula totales
 * y anula pagosPreviosSI con payloads parciales.
 */
export async function actualizarTipoCambioOrdenCompra(id, tipoCambio) {
  const res = await axios.put(
    `${API_URL}/${id}/tipo-cambio`,
    { tipoCambio },
    { headers: getAuthHeaders() },
  );
  return res.data;
}

// Con movimientos de almacén el servidor pide confirmación (código OC_CON_MOVIMIENTOS); confirmada, elimina la orden y sus movimientos
export async function eliminarOrdenCompra(id, { confirmarMovimientos = false } = {}) {
  const res = await axios.delete(`${API_URL}/${id}`, {
    headers: getAuthHeaders(),
    params: confirmarMovimientos ? { confirmarMovimientos: 1 } : undefined,
  });
  return res.data;
}

// Recepción de la orden: lo pedido, recibido y pendiente por línea y los ingresos de almacén con su guía
export async function getRecepcionesOrdenCompra(id, { excluirMovimientoId } = {}) {
  const res = await axios.get(`${API_URL}/${id}/recepciones`, {
    headers: getAuthHeaders(),
    params: excluirMovimientoId ? { excluirMovimientoId } : undefined,
  });
  return res.data;
}

export async function eliminarIngresoOrdenCompra(id, movimientoId) {
  const res = await axios.delete(`${API_URL}/${id}/ingresos/${movimientoId}`, { headers: getAuthHeaders() });
  return res.data;
}

export async function aprobarOrdenCompra(id) {
  const res = await axios.post(
    `${API_URL}/${id}/aprobar`,
    {},
    { headers: getAuthHeaders() }
  );
  return res.data;
}

export async function anularOrdenCompra(id) {
  const res = await axios.post(
    `${API_URL}/${id}/anular`,
    {},
    { headers: getAuthHeaders() }
  );
  return res.data;
}

export async function generarMovimientoAlmacen(id, data) {
  const res = await axios.post(`${API_URL}/${id}/generar-movimiento`, data, {
    headers: getAuthHeaders(),
  });
  return res.data;
}

export async function generarOrdenDesdeRequerimiento(requerimientoCompraId) {
  const res = await axios.post(
    `${API_URL}/generar-desde-requerimiento`,
    { requerimientoCompraId },
    { headers: getAuthHeaders() }
  );
  return res.data;
}

export async function regenerarKardexOrdenCompra(id, datos = {}) {
  const res = await axios.post(
    `${API_URL}/${id}/regenerar-kardex`,
    datos,
    { headers: getAuthHeaders() }
  );
  return res.data;
}

/**
 * Generar Cuenta Por Pagar desde Orden de Compra
 * Crea una CxP y actualiza el estado de la OC a FACTURADA (113)
 * 
 * @param {number} id - ID de la orden de compra
 * @returns {Promise<Object>} Resultado con ordenCompra y cuentaPorPagar
 */
export async function generarCuentaPorPagar(id) {
  const res = await axios.post(
    `${API_URL}/${id}/generar-cxp`,
    {},
    { headers: getAuthHeaders() }
  );
  // El backend devuelve { success, mensaje, data: { ordenCompra, cuentaPorPagar } }
  return res.data.data || res.data;
}

/**
 * Reactivar Orden de Compra
 * Devuelve una OrdenCompra APROBADA al estado PENDIENTE
 * Elimina kardex, CuentaPorPagar (sin pagos) y AsientosContables
 * 
 * @param {number} id - ID de la orden de compra
 * @returns {Promise<Object>} Resultado con estadísticas
 */
export async function reactivarDocumentoOrdenCompra(id) {
  try {
    const response = await axios.put(`${API_URL}/${id}/reactivar`, {}, { headers: getAuthHeaders() });
    return response.data;
  } catch (error) {
    console.error("Error al reactivar orden de compra:", error);
    throw error;
  }
}

/**
 * Eliminar asiento contable de una OrdenCompra
 * @param {number} ordenCompraId - ID de la orden de compra
 * @param {number} asientoId - ID del asiento a eliminar
 * @returns {Promise<Object>} - Confirmación
 */
export async function eliminarAsientoContable(ordenCompraId, asientoId) {
  try {
    const response = await axios.delete(
      `${API_URL}/${ordenCompraId}/asiento/${asientoId}`,
      { headers: getAuthHeaders() }
    );
    return response.data;
  } catch (error) {
    console.error("Error al eliminar asiento contable:", error);
    throw error;
  }
}


/**
 * Generar borrador de asiento contable para OrdenCompra
 * @param {number} ordenCompraId - ID de la orden de compra
 * @returns {Promise<Object>} - Borrador del asiento
 */
export async function generarBorradorAsiento(ordenCompraId) {
  try {
    const response = await axios.get(
      `${API_URL}/${ordenCompraId}/borrador-asiento`,
      { headers: getAuthHeaders() }
    );
    return response.data;
  } catch (error) {
    console.error("Error al generar borrador de asiento:", error);
    throw error;
  }
}

/**
 * Guardar asiento contable de OrdenCompra
 * @param {number} ordenCompraId - ID de la orden de compra
 * @param {Object} asientoData - Datos del asiento
 * @param {number} usuarioId - ID del usuario
 * @returns {Promise<Object>} - Asiento guardado
 */
export async function guardarAsientoContable(ordenCompraId, asientoData, usuarioId) {
  try {
    const response = await axios.post(
      `${API_URL}/${ordenCompraId}/guardar-asiento`,
      { ...asientoData, creadoPor: usuarioId },
      { headers: getAuthHeaders() }
    );
    return response.data;
  } catch (error) {
    console.error("Error al guardar asiento contable:", error);
    throw error;
  }
}


/**
 * Asigna un centro de costo a múltiples órdenes de compra de forma masiva
 * @param {number} centroCostoId - ID del centro de costo a asignar
 * @param {Array<number>} ordenesIds - Array de IDs de órdenes de compra a actualizar
 * @returns {Promise<Object>} Resultado de la asignación masiva
 */
export async function asignarCentroCostoMasivo(centroCostoId, ordenesIds) {
  const res = await axios.put(
    `${API_URL}/asignar-centro-costo-masivo`,
    { centroCostoId, ordenesIds },
    { headers: getAuthHeaders() }
  );
  return res.data;
}

/**
 * Asigna un activo a múltiples órdenes de compra de forma masiva
 * Actualiza el campo activoAfectoId en todas las órdenes seleccionadas
 * 
 * PROPÓSITO: Permite identificar a qué activo pertenece el gasto de cada orden de compra,
 * facilitando la trazabilidad de gastos que afectan activos específicos de la empresa.
 * 
 * @param {number} activoId - ID del activo a asignar
 * @param {Array<number>} ordenesIds - Array de IDs de órdenes de compra a actualizar
 * @returns {Promise<Object>} Resultado de la asignación masiva con cantidad de registros actualizados
 * @throws {Error} Si la petición falla o el servidor retorna error
 * 
 * @example
 * const resultado = await asignarActivoMasivo(5, [1, 2, 3, 4]);
 * // { success: true, count: 4, message: "4 orden(es) de compra actualizada(s) con activo correctamente" }
 */
export async function asignarActivoMasivo(activoId, ordenesIds) {
  try {
    const response = await axios.put(
      `${API_URL}/asignar-activo-masivo`,
      { activoId, ordenesIds },
      { headers: getAuthHeaders() }
    );
    return response.data;
  } catch (error) {
    console.error('Error al asignar activo masivo:', error);
    throw error;
  }
}



/**
 * Obtiene órdenes de compra filtradas por empresa, proveedor y fecha límite (para NC/ND)
 * @param {number} empresaId - ID de la empresa
 * @param {number} proveedorId - ID del proveedor
 * @param {string} fechaLimite - Fecha límite en formato ISO
 * @returns {Promise<Array>} Lista de órdenes de compra filtradas
 */
export async function getOrdenesCompraParaDocumentoAfecto(empresaId, proveedorId, fechaLimite) {
  try {
    const params = new URLSearchParams();
    if (empresaId) params.append('empresaId', empresaId);
    if (proveedorId) params.append('proveedorId', proveedorId);
    if (fechaLimite) params.append('fechaLimite', fechaLimite);
    
    const response = await axios.get(`${API_URL}/por-proveedor?${params.toString()}`, {
      headers: getAuthHeaders()
    });
    return response.data;
  } catch (error) {
    console.error("Error al obtener órdenes de compra para documento afecto:", error);
    throw error;
  }
}

/**
 * Exporta Registro de Compras SUNAT 8.1 (TXT)
 */
export async function exportarRegistroComprasSUNAT(params) {
  const res = await axios.get(`${API_URL}/exportar-registro-compras-sunat`, {
    headers: getAuthHeaders(),
    params,
    responseType: 'blob'
  });
  return res.data;
}

/**
 * Compras elegibles para el Registro de Compras del período (detracción pagada hasta el quinto día hábil del mes
 * siguiente) y las excluidas con su motivo.
 */
export async function obtenerElegiblesRegistroCompras(params) {
  const res = await axios.get(`${API_URL}/registro-compras/elegibles`, { headers: getAuthHeaders(), params });
  return res.data;
}

/** "Declarar periodo": marca como usado el IGV de las compras que salen en el Registro de Compras del periodo. */
export async function declararPeriodoRegistroCompras(data) {
  const res = await axios.post(`${API_URL}/registro-compras/declarar`, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Deshace "Declarar periodo": el IGV de esas compras vuelve a quedar sin usar. */
export async function reabrirPeriodoRegistroCompras(data) {
  const res = await axios.post(`${API_URL}/registro-compras/reabrir`, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Marca o desmarca el IGV usado de compras puntuales: { empresaId, ordenesIds, periodoContableId?, usarPeriodoPropio?, desmarcar? } */
export async function establecerCreditoFiscalCompras(data) {
  const res = await axios.post(`${API_URL}/igv-usado/establecer`, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Marca en bloque el IGV como usado hasta un periodo, salvo las excluidas: { empresaId, hastaPeriodoContableId, excluirIds, simular } */
export async function marcarIgvUsadoHastaPeriodo(data) {
  const res = await axios.post(`${API_URL}/igv-usado/hasta-periodo`, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Compras con detracción cuyo IGV aún no se usó, con su fecha límite (emisión + 12 meses). */
export async function getIgvPorVencer(params) {
  const res = await axios.get(`${API_URL}/igv-por-vencer`, { headers: getAuthHeaders(), params });
  return res.data;
}
