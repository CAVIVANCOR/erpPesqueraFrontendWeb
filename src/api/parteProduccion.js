// src/api/parteProduccion.js
// Parte de producción de conservas, consulta de lotes en stock, facturas de compra jalables y transferencia de stock entre almacenes/plantas

import axios from "axios";
import { useAuthStore } from "../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/produccion/partes-produccion`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

export async function getPartesProduccion(params) {
  const res = await axios.get(API_URL, { headers: getAuthHeaders(), params });
  return res.data;
}

export async function getParteProduccion(id) {
  const res = await axios.get(`${API_URL}/${id}`, { headers: getAuthHeaders() });
  return res.data;
}

/** Lotes con saldo de cualquier almacén o planta. Params: empresaId, productoId, almacenId, texto */
export async function getLotesStock(params) {
  const res = await axios.get(`${API_URL}/lotes-stock`, { headers: getAuthHeaders(), params });
  return res.data;
}

/** Unidad de medida y factor de conversión de un producto (base del reparto del costo entre productos terminados) */
export async function getProductoInfoParte(id) {
  const res = await axios.get(`${API_URL}/producto/${id}`, { headers: getAuthHeaders() });
  return res.data;
}

/** Líneas de facturas de compra jalables al parte. Params: empresaId, texto, desde, hasta, excluirParteId (fechas solo para consulta) */
export async function getFacturasCompraParte(params) {
  const res = await axios.get(`${API_URL}/facturas-compra`, { headers: getAuthHeaders(), params });
  return res.data;
}

export async function crearParteProduccion(datos) {
  const res = await axios.post(API_URL, datos, { headers: getAuthHeaders() });
  return res.data;
}

export async function actualizarParteProduccion(id, datos) {
  const res = await axios.put(`${API_URL}/${id}`, datos, { headers: getAuthHeaders() });
  return res.data;
}

export async function eliminarParteProduccion(id) {
  const res = await axios.delete(`${API_URL}/${id}`, { headers: getAuthHeaders() });
  return res.data;
}

/** Conceptos de movimiento que usará el parte al procesarse y cuáles se crearán (no deja ningún dato) */
export async function getVistaPreviaProcesoParte(id) {
  const res = await axios.get(`${API_URL}/${id}/vista-previa-proceso`, { headers: getAuthHeaders() });
  return res.data;
}

/** Genera la transferencia a proceso, la salida por consumo y el ingreso del producto terminado */
export async function procesarParteProduccion(id) {
  const res = await axios.post(`${API_URL}/${id}/procesar`, {}, { headers: getAuthHeaders() });
  return res.data;
}

/** Elimina los movimientos de almacén del parte y lo devuelve a borrador */
export async function revertirParteProduccion(id) {
  const res = await axios.post(`${API_URL}/${id}/revertir`, {}, { headers: getAuthHeaders() });
  return res.data;
}

/** Transferencia de lotes entre almacenes/plantas al costo promedio. Body: { empresaId, almacenDestinoId, fecha, observaciones, lineas: [{ saldoId, cantidad }] } */
export async function transferirStockEntreAlmacenes(datos) {
  const res = await axios.post(`${API_URL}/transferir-stock`, datos, { headers: getAuthHeaders() });
  return res.data;
}
