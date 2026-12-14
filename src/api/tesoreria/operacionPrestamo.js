// src/api/tesoreria/operacionPrestamo.js
// Funciones de integración API REST para las operaciones de caja del préstamo bancario:
// pago de cuotas (egreso) y desembolso (ingreso)

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/tesoreria/operaciones-prestamo`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

/**
 * Pago de una o varias cuotas de un mismo préstamo con un solo egreso
 */
export async function pagarCuotasPrestamo(data) {
  const res = await axios.post(`${API_URL}/pagar-cuotas`, data, { headers: getAuthHeaders() });
  return res.data;
}

/**
 * Copia voucher consolidado y comprobante del pago indicado a los demás pagos de la operación
 */
export async function sincronizarAdjuntosPagoCuotaPrestamo(pagoId) {
  const res = await axios.put(`${API_URL}/pagos/${pagoId}/sincronizar-adjuntos`, null, {
    headers: getAuthHeaders(),
  });
  return res.data;
}

/**
 * Desembolso del préstamo: ingreso del dinero a la cuenta de la empresa
 */
/** Elimina un asiento del flujo anterior de un préstamo aprobado (antes de desembolsar) */
export async function eliminarAsientoPrevioPrestamo(prestamoId, asientoId) {
  const res = await axios.delete(`${API_URL}/prestamos/${prestamoId}/asientos-previos/${asientoId}`, { headers: getAuthHeaders() });
  return res.data?.data;
}

export async function desembolsarPrestamo(data) {
  const res = await axios.post(`${API_URL}/desembolsar`, data, { headers: getAuthHeaders() });
  return res.data;
}

// ════════════════════════════════════════════════════════════
// FACTORING: facturas entregadas en descuento y liquidación por cobro de la factura
// ════════════════════════════════════════════════════════════

/** Facturas (CxC) que se pueden entregar a un factoring. params: empresaId, monedaId */
export async function getFacturasFactoringDisponibles(params) {
  const res = await axios.get(`${API_URL}/factoring/facturas-disponibles`, { headers: getAuthHeaders(), params });
  return res.data?.data || [];
}

/** Préstamos de factoring con facturas entregadas. params: empresaId */
export async function getPrestamosFactoring(params = {}) {
  const res = await axios.get(`${API_URL}/factoring/prestamos`, { headers: getAuthHeaders(), params });
  return res.data?.data || [];
}

export async function getDetalleFactoring(prestamoId) {
  const res = await axios.get(`${API_URL}/factoring/prestamos/${prestamoId}`, { headers: getAuthHeaders() });
  return res.data?.data;
}

/** Liquidación por cobro de las facturas por la entidad (sin caja) */
export async function liquidarFactoring(data) {
  const res = await axios.post(`${API_URL}/factoring/liquidar`, data, { headers: getAuthHeaders() });
  return res.data?.data;
}


/**
 * Desembolso de un factoring indirecto (compras): canjea las facturas de compra de las cuotas, sin caja.
 * Body: prestamoBancarioId, fechaDesembolso (ISO), tipoCambio. Su reversión es por operación (Operaciones de Tesorería).
 */
export async function desembolsarFactoringIndirecto(data) {
  const res = await axios.post(`${API_URL}/factoring-indirecto/desembolsar`, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Cuotas del factoring indirecto con su factura de intereses y las facturas del proveedor que se pueden enlazar */
export async function getInteresesFactoringIndirecto(prestamoId) {
  const res = await axios.get(`${API_URL}/factoring-indirecto/${prestamoId}/intereses`, { headers: getAuthHeaders() });
  return res.data;
}

/** Enlaza (o suelta, con null) la factura de intereses del proveedor con una cuota del factoring indirecto */
export async function enlazarFacturaInteresesCuota(cuotaId, cuentaPorPagarInteresId) {
  const res = await axios.put(`${API_URL}/factoring-indirecto/cuotas/${cuotaId}/factura-intereses`, { cuentaPorPagarInteresId }, { headers: getAuthHeaders() });
  return res.data;
}

/** Factorings de interés diferido (Continental) con intereses por cargar: aviso de Tesorería. */
export async function getInteresesFactoringPendientes(empresaId) {
  const res = await axios.get(`${API_URL}/factoring/intereses-pendientes`, { headers: getAuthHeaders(), params: { empresaId } });
  return res.data?.data || [];
}

/** Provisión del interés de un factoring de interés diferido (asiento sin caja). Body: { prestamoId, fecha, monto, cuentaPasivoId?, tipoCambio?, glosa? } */
export async function registrarProvisionInteresFactoring(data) {
  const res = await axios.post(`${API_URL}/factoring/provisiones-interes`, data, { headers: getAuthHeaders() });
  return res.data?.data;
}

/** Provisiones de un préstamo con lo que queda sin consumir */
export async function listarProvisionesInteresFactoring(prestamoId) {
  const res = await axios.get(`${API_URL}/factoring/prestamos/${prestamoId}/provisiones-interes`, { headers: getAuthHeaders() });
  return res.data?.data;
}

/** Anula una provisión que ningún cargo del banco ha consumido */
export async function anularProvisionInteresFactoring(asientoId) {
  const res = await axios.delete(`${API_URL}/factoring/provisiones-interes/${asientoId}`, { headers: getAuthHeaders() });
  return res.data?.data;
}
