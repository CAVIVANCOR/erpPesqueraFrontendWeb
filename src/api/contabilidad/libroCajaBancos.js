// src/api/contabilidad/libroCajaBancos.js
// Libro de Caja y Bancos - Formato 1.1 (detalle de los movimientos del efectivo). Las fechas viajan con toISOString (medianoche local).
import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/contabilidad/libro-caja-bancos`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

const parametros = ({ empresaId, fechaDesde, fechaHasta, esGerencial = false, formato = "1.1" }) => ({
  empresaId, fechaDesde: fechaDesde.toISOString(), fechaHasta: fechaHasta.toISOString(), esGerencial, formato,
});

/** Libro oficial desde los asientos. Solo aprobados, salvo incluirPendientes (borrador, con confirmación del usuario). */
export async function getLibroCajaBancos({ incluirPendientes = false, ...filtros }) {
  const res = await axios.get(API_URL, { headers: getAuthHeaders(), params: { ...parametros(filtros), incluirPendientes } });
  return res.data;
}

/** Mismo formato armado desde Tesorería (movimientos de caja), para cruzarlo con el libro oficial. */
export async function getControlTesoreriaCajaBancos(filtros) {
  const res = await axios.get(`${API_URL}/control-tesoreria`, { headers: getAuthHeaders(), params: parametros(filtros) });
  return res.data;
}

/** Conciliación Tesorería vs Contabilidad por cuenta, a una fecha. */
export async function getConciliacionCajaBancos({ empresaId, fechaHasta, incluirPendientes = true }) {
  const res = await axios.get(`${API_URL}/conciliacion`, { headers: getAuthHeaders(), params: { empresaId, fechaHasta: fechaHasta.toISOString(), incluirPendientes } });
  return res.data;
}
