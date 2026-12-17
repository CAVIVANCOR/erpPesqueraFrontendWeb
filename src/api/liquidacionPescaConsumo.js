// src/api/liquidacionPescaConsumo.js
// Liquidación de pesca consumo por embarcación: el cálculo vive en el servidor (único origen de los reportes).
// Las fechas que se guardan viajan con toISOString().
import axios from "axios";
import { useAuthStore } from "../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/pesca/liquidaciones-pesca-consumo`;

const headers = () => {
  const token = useAuthStore.getState().token;
  return token ? { Authorization: `Bearer ${token}` } : {};
};
const get = async (ruta) => (await axios.get(`${API_URL}${ruta}`, { headers: headers() })).data;

/** Embarcaciones con faenas en la novedad y el estado de su liquidación. */
export const getLiquidacionesDeNovedad = (novedadId) => get(`/novedad/${novedadId}`);
/** Liquidación calculada de todas las embarcaciones de la novedad (resumen, distribución y comisiones). */
export const getResumenLiquidacionesNovedad = (novedadId) => get(`/novedad/${novedadId}/resumen`);
/** Faenas con calas, especies y descargas (reporte de pesca y consolidado). */
export const getDatosReportesNovedad = (novedadId) => get(`/novedad/${novedadId}/datos-reportes`);
/** Liquidación de una embarcación (guardada o con los valores por defecto). */
export const getLiquidacionEmbarcacion = (novedadId, embarcacionId) => get(`/novedad/${novedadId}/embarcacion/${embarcacionId}`);
/** Recalcula con los valores en edición, sin guardar. Body: { numeroLiquidacion, fechaLiquidacion, observaciones, parametros, lineas, faenas: [{ faenaId, precioGalonPetroleo, precioKatanaPorKg }] }. */
export const calcularLiquidacionEmbarcacion = async (novedadId, embarcacionId, edicion) =>
  (await axios.post(`${API_URL}/novedad/${novedadId}/embarcacion/${embarcacionId}/calcular`, edicion, { headers: headers() })).data;
export const guardarLiquidacionEmbarcacion = async (novedadId, embarcacionId, datos) =>
  (await axios.put(`${API_URL}/novedad/${novedadId}/embarcacion/${embarcacionId}`, datos, { headers: headers() })).data;
export const eliminarLiquidacionEmbarcacion = async (novedadId, embarcacionId) =>
  (await axios.delete(`${API_URL}/novedad/${novedadId}/embarcacion/${embarcacionId}`, { headers: headers() })).data;

// ── Liquidaciones PARCIALES: se liquida por partes (las faenas y gastos que se marcan); la final de la embarcación las suma ──
/** Faenas y gastos/adelantos que se pueden marcar en una parcial (los que ninguna otra parcial incluyó). */
export const getDisponiblesParcial = (novedadId, embarcacionId, liquidacionId = null) =>
  get(`/novedad/${novedadId}/embarcacion/${embarcacionId}/parciales/disponibles${liquidacionId ? `?liquidacionId=${liquidacionId}` : ""}`);
/** Liquidación parcial guardada. */
export const getLiquidacionParcial = (liquidacionId) => get(`/parcial/${liquidacionId}`);
/** Recalcula una parcial con lo que se está editando, sin guardar. Body: { liquidacionId?, faenaIds, movimientoIds, fechaLiquidacion, observaciones, parametros, lineas, faenas }. */
export const calcularLiquidacionParcial = async (novedadId, embarcacionId, edicion) =>
  (await axios.post(`${API_URL}/novedad/${novedadId}/embarcacion/${embarcacionId}/parciales/calcular`, edicion, { headers: headers() })).data;
export const crearLiquidacionParcial = async (novedadId, embarcacionId, datos) =>
  (await axios.post(`${API_URL}/novedad/${novedadId}/embarcacion/${embarcacionId}/parciales`, datos, { headers: headers() })).data;
export const guardarLiquidacionParcial = async (liquidacionId, datos) => (await axios.put(`${API_URL}/parcial/${liquidacionId}`, datos, { headers: headers() })).data;
export const eliminarLiquidacionParcial = async (liquidacionId) => (await axios.delete(`${API_URL}/parcial/${liquidacionId}`, { headers: headers() })).data;
