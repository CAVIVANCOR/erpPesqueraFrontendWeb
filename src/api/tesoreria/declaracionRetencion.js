// src/api/tesoreria/declaracionRetencion.js
// Retenciones del IGV: comprobante por proveedor (asignar / quitar / copiar su PDF) y pago a SUNAT en bloque (PDT 626).

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/tesoreria/declaraciones-retencion`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

// Paso A: el N° y la fecha del comprobante se aplican a N retenciones del mismo proveedor
export async function asignarComprobanteRetencion(data) {
  const res = await axios.post(`${API_URL}/asignar-comprobante`, data, { headers: getAuthHeaders() });
  return res.data;
}

export async function quitarComprobanteRetencion(retencionIds) {
  const res = await axios.post(`${API_URL}/quitar-comprobante`, { retencionIds }, { headers: getAuthHeaders() });
  return res.data;
}

// Copia el PDF guardado en una retención a las demás que comparten el mismo comprobante
export async function sincronizarPdfComprobanteRetencion(retencionId) {
  const res = await axios.put(`${API_URL}/sincronizar-pdf/${retencionId}`, null, { headers: getAuthHeaders() });
  return res.data;
}

// Paso B: comprobantes registrados y aún no pagados a SUNAT, y el pago en bloque
export async function getComprobantesRetencionPendientes(empresaId) {
  const res = await axios.get(`${API_URL}/comprobantes-pendientes`, { headers: getAuthHeaders(), params: { empresaId } });
  return res.data;
}

export async function getPagosEnBloqueRetenciones(empresaId) {
  const res = await axios.get(API_URL, { headers: getAuthHeaders(), params: { empresaId } });
  return res.data;
}

export async function crearPagoEnBloqueRetenciones(data) {
  const res = await axios.post(API_URL, data, { headers: getAuthHeaders() });
  return res.data;
}

export async function anularPagoEnBloqueRetenciones(id, motivo) {
  const res = await axios.post(`${API_URL}/${id}/anular`, { motivo }, { headers: getAuthHeaders() });
  return res.data;
}

// Saldos iniciales de retención: facturas anteriores al sistema ya pagadas al proveedor por el neto (genera la retención y su asiento 591101 / 401141)
export async function crearSaldosInicialesRetencion(data) {
  const res = await axios.post(`${API_URL}/saldos-iniciales`, data, { headers: getAuthHeaders() });
  return res.data;
}

export async function getAsientosRetencion(retencionId) {
  const res = await axios.get(`${API_URL}/asientos/${retencionId}`, { headers: getAuthHeaders() });
  return res.data;
}

export async function regenerarAsientoSaldoInicialRetencion(retencionId) {
  const res = await axios.post(`${API_URL}/saldos-iniciales/${retencionId}/regenerar-asiento`, null, { headers: getAuthHeaders() });
  return res.data;
}
