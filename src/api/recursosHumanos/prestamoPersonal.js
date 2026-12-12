// src/api/recursosHumanos/prestamoPersonal.js
// Préstamos al personal (sin interés): solicitud, aprobación, desembolso y cobro de cuotas.
// Las fechas se envían con toISOString() (medianoche local), nunca como texto YYYY-MM-DD.

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/recursos-humanos/prestamos-personal`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

const get = async (ruta = "", params) => (await axios.get(`${API_URL}${ruta}`, { headers: getAuthHeaders(), params })).data;
const post = async (ruta = "", datos = {}) => (await axios.post(`${API_URL}${ruta}`, datos, { headers: getAuthHeaders() })).data;

/** Lista de préstamos. Params: empresaId, personalId, estado (BORRADOR, APROBADO, DESEMBOLSADO, CANCELADO, ANULADO). */
export const getPrestamosPersonal = (params) => get("", params);
export const getPrestamoPersonalPorId = (id) => get(`/${id}`);
/** Cronograma de cuotas sin guardar (valida plazo y frecuencia). Body: empresaId, personalId, monedaId, montoPrestamo, numeroCuotas, periodicidadDias, fechaPrimeraCuota. */
export const simularCronogramaPrestamo = (datos) => post("/simular", datos);
export const crearPrestamoPersonal = (datos) => post("", datos);
export const actualizarPrestamoPersonal = async (id, datos) => (await axios.put(`${API_URL}/${id}`, datos, { headers: getAuthHeaders() })).data;
/** Aprobación del gerente: se firma con la clave del Gerente General de la empresa (la valida el servidor). */
export const aprobarPrestamoPersonal = (id, claveGerente) => post(`/${id}/aprobar`, { claveGerente });
export const anularPrestamoPersonal = (id) => post(`/${id}/anular`);
/** Elimina el préstamo con todas sus cuotas (solo si no tiene desembolso en Tesorería ni cobros). */
export const eliminarPrestamoPersonal = async (id) => (await axios.delete(`${API_URL}/${id}`, { headers: getAuthHeaders() })).data;

/** Tesorería: desembolsa un préstamo aprobado (egreso de caja con asiento). */
export const desembolsarPrestamoPersonal = (datos) => post("/desembolsar", datos);
/** Tesorería: cobra una o varias cuotas (CRUCE_SUELDO, CRUCE_HONORARIOS para locadores, o PAGO_BANCO). */
export const cobrarCuotasPrestamoPersonal = (datos) => post("/cobrar", datos);
/** Simulación de solo lectura de la reversión de un cobro por cruce: lo que se elimina y lo que se restaura. */
export const getPlanReversionCruce = (cobroId) => get(`/cobros/${cobroId}/plan`);
/** Revierte un cobro por cruce contra el sueldo o los honorarios (los pagos al banco se revierten por operación en Tesorería). */
export const revertirCobroCruceSueldo = (cobroId) => post(`/cobros/${cobroId}/revertir`);
/** Deudas de sueldos/salarios pendientes del trabajador (candidatas al cruce). Params: personalId, empresaId, monedaId. */
export const getDeudasParaCruce = (params) => get("/deudas-cruce", params);
/** Recibos por honorarios pendientes del locador (candidatos al cruce de una cuota). Params: personalId, empresaId, monedaId. */
export const getHonorariosParaCruce = (params) => get("/honorarios-cruce", params);
