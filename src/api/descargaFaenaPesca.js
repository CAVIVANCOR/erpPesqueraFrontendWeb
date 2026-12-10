import axios from 'axios';
import { useAuthStore } from '../shared/stores/useAuthStore';

const API_URL = `${import.meta.env.VITE_API_URL}/pesca/descargas-faena`;

/**
 * Obtiene el token de autenticación desde el store de Zustand
 * @returns {string} Token JWT para autenticación
 */
function getAuthHeader() {
  const token = useAuthStore.getState().token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Obtiene todas las descargas de faena pesca del sistema
 * @returns {Promise<Array>} Lista de descargas de faena pesca
 */
export const getAllDescargaFaenaPesca = async () => {
  try {
    const response = await axios.get(`${API_URL}`, {
      headers: getAuthHeader()
    });
    return response.data;
  } catch (error) {
    console.error('Error al obtener descargas de faena pesca:', error);
    throw error;
  }
};

/**
 * Obtiene las descargas de una faena específica
 * @param {number} faenaPescaId - ID de la faena de pesca
 * @returns {Promise<Array>} Lista de descargas de la faena específica
 */
export const getDescargasPorFaena = async (faenaPescaId) => {
  try {
    const response = await axios.get(`${API_URL}/faena/${faenaPescaId}`, {
      headers: getAuthHeader()
    });
    return response.data;
  } catch (error) {
    console.error('Error al obtener descargas por faena:', error);
    throw error;
  }
};

/**
 * Crea una nueva descarga de faena pesca
 * @param {Object} descargaData - Datos de la descarga de faena pesca
 * @returns {Promise<Object>} Descarga de faena pesca creada
 */
export const crearDescargaFaenaPesca = async (descargaData) => {
  try {
    const response = await axios.post(`${API_URL}`, descargaData, {
      headers: getAuthHeader()
    });
    return response.data;
  } catch (error) {
    console.error('Error al crear descarga de faena pesca:', error);
    throw error;
  }
};

/**
 * Actualiza una descarga de faena pesca existente
 * @param {number} id - ID de la descarga de faena pesca
 * @param {Object} descargaData - Datos actualizados de la descarga
 * @returns {Promise<Object>} Descarga de faena pesca actualizada
 */
export const actualizarDescargaFaenaPesca = async (id, descargaData) => {
  try {
    const response = await axios.put(`${API_URL}/${id}`, descargaData, {
      headers: getAuthHeader()
    });
    return response.data;
  } catch (error) {
    console.error('Error al actualizar descarga de faena pesca:', error);
    throw error;
  }
};

/**
 * Elimina una descarga de faena pesca
 * @param {number} id - ID de la descarga de faena pesca a eliminar
 * @returns {Promise<Object>} Confirmación de eliminación
 */
export const eliminarDescargaFaenaPesca = async (id) => {
  try {
    const response = await axios.delete(`${API_URL}/${id}`, {
      headers: getAuthHeader()
    });
    return response.data;
  } catch (error) {
    console.error('Error al eliminar descarga de faena pesca:', error);
    throw error;
  }
};

/**
 * Finaliza una descarga y genera movimientos de almacén (ingreso y salida)
 * @param {number} descargaId - ID de la descarga de faena pesca
 * @param {number} temporadaPescaId - ID de la temporada de pesca
 * @returns {Promise<Object>} Resultado con movimientos de almacén generados
 */
export const finalizarDescargaConMovimientos = async (descargaId, temporadaPescaId) => {
  try {
    const response = await axios.post(
      `${API_URL}/${descargaId}/finalizar-con-movimientos`,
      { temporadaPescaId },
      { headers: getAuthHeader() }
    );
    return response.data;
  } catch (error) {
    console.error('Error al finalizar descarga con movimientos:', error);
    throw error;
  }
};

/**
 * Obtiene todas las descargas de una temporada específica
 * Incluye información del cliente y precio de comisión fidelización
 * @param {number} temporadaId - ID de la temporada de pesca
 * @returns {Promise<Array>} Lista de descargas de la temporada
 */
export const getDescargasPorTemporada = async (temporadaId) => {
  try {
    const response = await axios.get(`${API_URL}/temporada/${temporadaId}`, {
      headers: getAuthHeader()
    });
    return response.data;
  } catch (error) {
    console.error('Error al obtener descargas por temporada:', error);
    throw error;
  }
};
/**
 * Descargas pendientes de facturar (sin prefactura)
 * @param {Object} filtros - temporadaId y/o empresaId (todas las temporadas de la empresa)
 * @returns {Promise<Array>} Descargas pendientes de facturar, con su cliente, temporada y producto de venta
 */
export const getDescargasPendientesFacturar = async (filtros = {}) => {
  const response = await axios.get(`${API_URL}/pendientes-facturar`, {
    params: filtros,
    headers: getAuthHeader()
  });
  return response.data;
};

/**
 * Reporte de descargas pendientes y facturadas de una temporada (importes en soles y dólares)
 * @param {number} temporadaId - ID de la temporada de pesca
 * @returns {Promise<Array>} Filas del reporte
 */
export const getReporteFacturacionDescargas = async (temporadaId) => {
  const response = await axios.get(`${API_URL}/reporte-facturacion/temporada/${temporadaId}`, {
    headers: getAuthHeader()
  });
  return response.data;
};

/**
 * Liga las descargas a la prefactura creada desde el formulario de Pre-Factura
 * @param {number} preFacturaId - ID de la prefactura
 * @param {Array<number>} descargaIds - Descargas que liquida la orden de servicio
 */
export const ligarDescargasPreFactura = async (preFacturaId, descargaIds) => {
  const response = await axios.post(`${API_URL}/ligar-prefactura`, { preFacturaId, descargaIds }, {
    headers: getAuthHeader()
  });
  return response.data;
};
