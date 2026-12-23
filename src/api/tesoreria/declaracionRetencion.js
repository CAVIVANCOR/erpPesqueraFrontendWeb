// src/api/tesoreria/declaracionRetencion.js
// Declaración mensual de retenciones del IGV (PDT 626): agrupa los comprobantes de retención del mes y genera la deuda que se paga en Tesorería.

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/tesoreria/declaraciones-retencion`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

// periodo con el formato AAAA-MM
export async function previsualizarDeclaracionRetencion(empresaId, periodo) {
  const res = await axios.get(`${API_URL}/previsualizar`, { headers: getAuthHeaders(), params: { empresaId, periodo } });
  return res.data;
}

export async function getDeclaracionesRetencion(empresaId) {
  const res = await axios.get(API_URL, { headers: getAuthHeaders(), params: { empresaId } });
  return res.data;
}

export async function crearDeclaracionRetencion(data) {
  const res = await axios.post(API_URL, data, { headers: getAuthHeaders() });
  return res.data;
}

export async function anularDeclaracionRetencion(id, motivo) {
  const res = await axios.post(`${API_URL}/${id}/anular`, { motivo }, { headers: getAuthHeaders() });
  return res.data;
}
