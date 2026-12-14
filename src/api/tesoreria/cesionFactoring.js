// src/api/tesoreria/cesionFactoring.js
// Cesión de factoring entre empresas relacionadas del mismo ERP: la empresa cedente hace factoring con facturas emitidas a otra empresa del grupo,
// la deudora acepta (su deuda pasa de la cedente al banco) y, cuando paga al banco, la cedente cierra su factura.

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/tesoreria/cesiones-factoring`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

/** Cesiones pendientes de aceptar en la empresa deudora */
export async function getCesionesPorAceptar(empresaId) {
  const res = await axios.get(`${API_URL}/por-aceptar`, { headers: getAuthHeaders(), params: { empresaId } });
  return res.data?.data || [];
}

/** Body: { fechaAceptacion (ISO), tipoCambio?, vinculos?: [{ detalleId, cuentaPorPagarId }] } */
export async function aceptarCesionFactoring(cesionId, data) {
  const res = await axios.post(`${API_URL}/${cesionId}/aceptar`, data, { headers: getAuthHeaders() });
  return res.data?.data;
}

export async function rechazarCesionFactoring(cesionId, motivo) {
  const res = await axios.post(`${API_URL}/${cesionId}/rechazar`, { motivo }, { headers: getAuthHeaders() });
  return res.data?.data;
}

/** Facturas que la empresa deudora ya pagó al banco y la cedente aún no cerró */
export async function getCierresFactoringPorAplicar(empresaId) {
  const res = await axios.get(`${API_URL}/cierres-por-aplicar`, { headers: getAuthHeaders(), params: { empresaId } });
  return res.data?.data || [];
}

/** Body: { detalleIds, fecha? (ISO), tipoCambio? } */
export async function aplicarCierresFactoring(data) {
  const res = await axios.post(`${API_URL}/aplicar-cierres`, data, { headers: getAuthHeaders() });
  return res.data?.data;
}

/** Reporte de conciliación. params: empresaId, estado, desde, hasta (ISO) */
export async function getConciliacionRelacionadas(params = {}) {
  const res = await axios.get(`${API_URL}/conciliacion`, { headers: getAuthHeaders(), params });
  return res.data?.data;
}

export async function revertirAceptacionCesion(cesionId, motivo) {
  const res = await axios.post(`${API_URL}/${cesionId}/revertir-aceptacion`, { motivo }, { headers: getAuthHeaders() });
  return res.data?.data;
}
