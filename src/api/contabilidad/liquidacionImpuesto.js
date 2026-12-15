// src/api/contabilidad/liquidacionImpuesto.js
// Liquidación mensual de impuestos (IGV y Renta de tercera categoría)

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/contabilidad/liquidacion-impuestos`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

export async function getLiquidaciones(params) {
  const res = await axios.get(API_URL, { headers: getAuthHeaders(), params });
  return res.data;
}

export async function getLiquidacion(id) {
  const res = await axios.get(`${API_URL}/${id}`, { headers: getAuthHeaders() });
  return res.data;
}

/** Calcula (o recalcula) el borrador del periodo. Body: { empresaId, periodoContableId } */
export async function calcularLiquidacion(data) {
  const res = await axios.post(`${API_URL}/calcular`, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Body: { retencionesRenta, pagosAnticipadosRenta, saldoFavorRentaAnterior?, creditoMesAnterior?, observaciones } */
export async function guardarImportesLiquidacion(id, data) {
  const res = await axios.put(`${API_URL}/${id}`, data, { headers: getAuthHeaders() });
  return res.data;
}

export async function getDocumentosLiquidacion(id, concepto) {
  const res = await axios.get(`${API_URL}/${id}/documentos`, { headers: getAuthHeaders(), params: { concepto } });
  return res.data;
}

export async function aprobarLiquidacion(id) {
  const res = await axios.post(`${API_URL}/${id}/aprobar`, {}, { headers: getAuthHeaders() });
  return res.data;
}

export async function reabrirLiquidacion(id, motivo) {
  const res = await axios.post(`${API_URL}/${id}/reabrir`, { motivo }, { headers: getAuthHeaders() });
  return res.data;
}

export async function eliminarLiquidacion(id) {
  const res = await axios.delete(`${API_URL}/${id}`, { headers: getAuthHeaders() });
  return res.data;
}

export async function getPorcentajesRenta(empresaId) {
  const res = await axios.get(`${API_URL}/porcentajes-renta`, { headers: getAuthHeaders(), params: { empresaId } });
  return res.data;
}

/** Body: { empresaId, porcentaje, vigenteDesde (ISO), observaciones } */
export async function crearPorcentajeRenta(data) {
  const res = await axios.post(`${API_URL}/porcentajes-renta`, data, { headers: getAuthHeaders() });
  return res.data;
}
