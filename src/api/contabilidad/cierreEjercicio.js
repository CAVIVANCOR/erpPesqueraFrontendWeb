// src/api/contabilidad/cierreEjercicio.js
// Cierre del ejercicio: asiento de cierre de gestión (6, 7, 8 y 9 contra la 89) y asiento de apertura del año siguiente

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/contabilidad/cierre-ejercicio`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

/** Vista previa de solo lectura de los dos asientos, con avisos y bloqueos. */
export async function getVistaPreviaCierre(empresaId, anio) {
  const res = await axios.get(`${API_URL}/vista-previa`, { headers: getAuthHeaders(), params: { empresaId, anio } });
  return res.data;
}

/** Genera el cierre y, si se indica, la apertura. Body: { empresaId, anio, confirmar, generarApertura } */
export async function generarCierreEjercicio(datos) {
  const res = await axios.post(`${API_URL}/generar`, datos, { headers: getAuthHeaders() });
  return res.data;
}

/** Revierte el cierre: elimina los asientos pendientes y anula los aprobados (motivo obligatorio si hay aprobados). Body: { empresaId, anio, motivo } */
export async function revertirCierreEjercicio(datos) {
  const res = await axios.post(`${API_URL}/revertir`, datos, { headers: getAuthHeaders() });
  return res.data;
}
