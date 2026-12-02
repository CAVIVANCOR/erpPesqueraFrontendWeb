// src/api/recursosHumanos/cierrePlanilla.js
// Cierre mensual de planillas y cronograma de vencimientos tributarios (RRHH).
// Solo se envían año, mes e ids: las fechas de vencimiento del cronograma se envían con toISOString() (medianoche local).

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/recursos-humanos/cierre-planilla`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

/** Lo que se contabilizaría al cerrar el mes y los bloqueos que lo impiden. Params: empresaId, anio, mes. */
export async function getVistaPreviaCierre(params) {
  const res = await axios.get(`${API_URL}/vista-previa`, { headers: getAuthHeaders(), params });
  return res.data;
}

/** Contabiliza el mes: asiento consolidado, deudas tributarias y planillas marcadas. Body: empresaId, anio, mes. */
export async function contabilizarCierre(datos) {
  const res = await axios.post(API_URL, datos, { headers: getAuthHeaders() });
  return res.data;
}

/** Revierte un cierre mensual (elimina sus deudas tributarias y su asiento). */
export async function revertirCierre(id) {
  const res = await axios.delete(`${API_URL}/${id}`, { headers: getAuthHeaders() });
  return res.data;
}

/** Cronograma de vencimientos. Params: anio, entidadRecaudadoraId. */
export async function getCronogramaVencimientos(params) {
  const res = await axios.get(`${API_URL}/cronograma`, { headers: getAuthHeaders(), params });
  return res.data;
}

/** Carga masiva del cronograma de un año. Body: anio, filas[{ entidadRecaudadoraId, mes, ultimoDigitoRuc, fechaVencimiento }]. */
export async function importarCronogramaVencimientos(datos) {
  const res = await axios.post(`${API_URL}/cronograma/importar`, datos, { headers: getAuthHeaders() });
  return res.data;
}

export async function eliminarVencimiento(id) {
  const res = await axios.delete(`${API_URL}/cronograma/${id}`, { headers: getAuthHeaders() });
  return res.data;
}
