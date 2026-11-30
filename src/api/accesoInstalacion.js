import axios from 'axios';
import { useAuthStore } from '../shared/stores/useAuthStore';

const API_URL = `${import.meta.env.VITE_API_URL}/accesos-instalacion`;

/**
 * Obtiene el token de autenticación desde el store de Zustand
 * @returns {string} Token JWT para autenticación
 */
function getAuthHeader() {
  const token = useAuthStore.getState().token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}


/**
 * Obtiene todos los accesos a instalaciones del sistema
 * @returns {Promise<Array>} Lista de accesos a instalaciones
 */
export const getAllAccesoInstalacion = async () => {
  try {
    const res = await axios.get(API_URL, { headers: getAuthHeader() });
    return res.data;
  } catch (error) {
    console.error('Error al obtener accesos a instalaciones:', error);
    throw error;
  }
};

/**
 * Obtiene un acceso a instalación específico por ID
 * @param {number} id - ID del acceso a instalación
 * @returns {Promise<Object>} Acceso a instalación encontrado
 */
export const getAccesoInstalacionById = async (id) => {
  try {
    const res = await axios.get(`${API_URL}/${id}`, { headers: getAuthHeader() });
    return res.data;
  } catch (error) {
    console.error('Error al obtener acceso a instalación por ID:', error);
    throw error;
  }
};

/**
 * Crea un nuevo acceso a instalación
 * @param {Object} accesoData - Datos del acceso a instalación
 * @returns {Promise<Object>} Acceso a instalación creado
 */
export const crearAccesoInstalacion = async (accesoData) => {
  try {
    const res = await axios.post(API_URL, accesoData, { headers: getAuthHeader() });
    return res.data;
  } catch (error) {
    console.error('Error al crear acceso a instalación:', error);
    throw error;
  }
};

/**
 * Actualiza un acceso a instalación existente
 * @param {number} id - ID del acceso a instalación
 * @param {Object} accesoData - Datos actualizados del acceso
 * @returns {Promise<Object>} Acceso a instalación actualizado
 */
export const actualizarAccesoInstalacion = async (id, accesoData) => {
  try {
    const res = await axios.put(`${API_URL}/${id}`, accesoData, { headers: getAuthHeader() });
    return res.data;
  } catch (error) {
    console.error('Error al actualizar acceso a instalación:', error);
    throw error;
  }
};

/**
 * Busca una persona por número de documento en accesos previos
 * @param {string} numeroDocumento - Número de documento a buscar
 * @returns {Promise<Object|null>} Datos de la persona si existe, null si no existe
 */
export const buscarPersonaPorDocumento = async (numeroDocumento) => {
  try {
    const res = await axios.get(`${API_URL}/buscar-persona/${numeroDocumento}`, { 
      headers: getAuthHeader() 
    });
    return res.data;
  } catch (error) {
    if (error.response?.status === 404) {
      return null; // Persona no encontrada
    }
    console.error('Error al buscar persona por documento:', error);
    throw error;
  }
};

/**
 * Busca un vehículo por número de placa en accesos previos
 * @param {string} numeroPlaca - Número de placa a buscar
 * @returns {Promise<Object|null>} Datos del vehículo si existe, null si no existe
 */
export const buscarVehiculoPorPlaca = async (numeroPlaca) => {
  try {
    const res = await axios.get(`${API_URL}/buscar-vehiculo/${numeroPlaca}`, { 
      headers: getAuthHeader() 
    });
    return res.data;
  } catch (error) {
    if (error.response?.status === 404) {
      return null; // Vehículo no encontrado
    }
    console.error('Error al buscar vehículo por placa:', error);
    throw error;
  }
};

/**
 * Busca persona por DNI en múltiples fuentes (cascada optimizada).
 * Prioridad: Personal → Histórico → RENIEC
 * @param {string} dni - Número de documento a buscar
 * @returns {Promise<Object>} Resultado con origen y datos de la persona
 * 
 * Respuesta:
 * {
 *   encontrado: true/false,
 *   origen: "PERSONAL" | "HISTORICO" | "RENIEC",
 *   tipoPersonaSugerido: "PERSONAL INTERNO" | "VISITANTE RECURRENTE" | "VISITANTE EXTERNO",
 *   datos: { nombreCompleto, numeroDocumento, ... }
 * }
 */
export const buscarPersonaPorDNI = async (dni) => {
  try {
    const res = await axios.get(`${API_URL}/buscar-dni/${dni}`, { 
      headers: getAuthHeader() 
    });
    return res.data;
  } catch (error) {
    if (error.response?.status === 404) {
      return error.response.data; // Retorna { encontrado: false, mensaje: "..." }
    }
    console.error('Error al buscar persona por DNI:', error);
    throw error;
  }
};

/**
 * Obtiene los datos completos de un acceso previo por número de documento
 * Incluye datos de persona, vehículo, equipo, etc.
 * @param {string} numeroDocumento - Número de documento
 * @returns {Promise<Object|null>} Datos completos del último acceso si existe
 */
export const obtenerDatosAccesoPrevio = async (numeroDocumento) => {
  try {
    const res = await axios.get(`${API_URL}/datos-previos/${numeroDocumento}`, { 
      headers: getAuthHeader() 
    });
    return res.data;
  } catch (error) {
    if (error.response?.status === 404) {
      return null; // No hay accesos previos
    }
    console.error('Error al obtener datos de acceso previo:', error);
    throw error;
  }
};

/**
 * Procesa la salida definitiva de un acceso a instalación
 * Actualiza fechaHoraSalidaDefinitiva y marca accesoSellado como true
 * @param {number} id - ID del acceso a instalación
 * @returns {Promise<Object>} Acceso a instalación actualizado
 */
export const procesarSalidaDefinitiva = async (id, fechaHora = null) => {
  try {
    // fechaHora (opcional, ISO): hora real de la salida al completar una jornada importada del reloj; sin ella el servidor usa la hora actual
    const res = await axios.put(`${API_URL}/${id}/salida-definitiva`, fechaHora ? { fechaHora } : {}, { 
      headers: getAuthHeader() 
    });
    return res.data;
  } catch (error) {
    console.error('Error al procesar salida definitiva:', error);
    throw error;
  }
};

/**
 * Importa (o simula) las marcaciones de Relojcontrol de un rango de fechas como accesos del personal
 * @param {{desde: string, hasta: string, simular: boolean}} params - Fechas en ISO (toISOString) y modo simulación
 * @returns {Promise<Object>} Resumen de la importación
 */
export const importarMarcacionesRelojcontrol = async ({ desde, hasta, simular }) => {
  // Los errores se propagan sin traducir: el diálogo muestra el mensaje específico del servidor (límites de la API, ApiKey, etc.)
  const res = await axios.post(
    `${API_URL}/importar-relojcontrol`,
    { desde, hasta, simular: Boolean(simular) },
    { headers: getAuthHeader(), timeout: 120000 },
  );
  return res.data;
};

/**
 * Elimina un acceso a instalación por su ID
 * @param {number} id - ID del acceso a instalación a eliminar
 * @returns {Promise<Object>} Confirmación de eliminación
 */
export const eliminarAccesoInstalacion = async (id) => {
  try {
    const response = await axios.delete(`${API_URL}/${id}`, { headers: getAuthHeader() });
    return response.data;
  } catch (error) {
    console.error('Error al eliminar acceso a instalación:', error);
    throw error;
  }
};
