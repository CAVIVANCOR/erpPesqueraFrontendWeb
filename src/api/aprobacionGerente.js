// src/api/aprobacionGerente.js
// Datos del Gerente General de la empresa (Representante Legal de la ficha) para el diálogo de aprobación con clave.
// La clave nunca se valida aquí: viaja con la acción de aprobar y el servidor la verifica.

import axios from "axios";
import { useAuthStore } from "../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/aprobaciones`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

/** { personalId, nombre, urlFotoPersona, tieneUsuario } del Gerente General de la empresa. */
export async function getGerenteEmpresa(empresaId) {
  const res = await axios.get(`${API_URL}/gerente/${empresaId}`, { headers: getAuthHeaders() });
  return res.data;
}
