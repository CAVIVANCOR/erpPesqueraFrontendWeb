// src/api/recursosHumanos/cierrePlanilla.js
// Cierre mensual de planillas y vencimientos tributarios de la empresa (RRHH).
// Las fechas de vencimiento se envían con toISOString() (medianoche local).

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

/** Carga como saldo inicial de provisión lo registrado como deuda inicial de CTS y vacaciones. Body: empresaId, anio. */
export async function cargarSaldosInicialesDesdeDeudas(datos) {
  const res = await axios.post(`${API_URL}/provisiones/saldos-iniciales/desde-deudas`, datos, { headers: getAuthHeaders() });
  return res.data;
}

/** Provisión acumulada por trabajador y beneficio, sin aplicar en liquidaciones. Params: empresaId, anio (opcional). */
export async function getProvisiones(params) {
  const res = await axios.get(`${API_URL}/provisiones`, { headers: getAuthHeaders(), params });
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

/** Vencimientos tributarios de la empresa: los 12 meses del año con su fecha o null. Params: empresaId, anio. */
export async function getVencimientosEmpresa(params) {
  const res = await axios.get(`${API_URL}/vencimientos`, { headers: getAuthHeaders(), params });
  return res.data;
}

/** Guarda el año. Body: empresaId, anio, meses[{ mes, fechaVencimiento (toISOString) | null }]. */
export async function guardarVencimientosEmpresa(datos) {
  const res = await axios.put(`${API_URL}/vencimientos`, datos, { headers: getAuthHeaders() });
  return res.data;
}

/** Copia los vencimientos del año de otra empresa. Body: desdeEmpresaId, haciaEmpresaId, anio. */
export async function copiarVencimientosEmpresa(datos) {
  const res = await axios.post(`${API_URL}/vencimientos/copiar`, datos, { headers: getAuthHeaders() });
  return res.data;
}
