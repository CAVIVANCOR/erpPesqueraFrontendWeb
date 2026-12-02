// src/api/recursosHumanos/asistencia.js
// Control de asistencia de RRHH: calendario laboral, horarios de trabajo, resolución de faltas y compensación de horas.
//
// Los DÍAS del calendario y de las resoluciones se envían como texto aaaa-mm-dd y el servidor los guarda como ese mismo día calendario
// (no como un instante), por eso no retroceden un día. La única fecha enviada como instante es la vigencia del horario (toISOString()).

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/recursos-humanos/asistencia`;

const headers = () => ({ Authorization: `Bearer ${useAuthStore.getState().token}` });
const get = async (ruta, params) => (await axios.get(`${API_URL}${ruta}`, { headers: headers(), params })).data;
const post = async (ruta, datos) => (await axios.post(`${API_URL}${ruta}`, datos, { headers: headers() })).data;

// Calendario laboral
export const getCalendarioMes = (params) => get("/calendario", params);
export const guardarCalendarioMes = async (datos) => (await axios.put(`${API_URL}/calendario`, datos, { headers: headers() })).data;

// Horarios de trabajo
export const getHorarios = (params) => get("/horarios", params);
export const guardarHorario = (datos) => post("/horarios", datos);
export const eliminarHorario = async (id) => (await axios.delete(`${API_URL}/horarios/${id}`, { headers: headers() })).data;
export const getAsignacionesHorario = (params) => get("/horarios/asignaciones", params);
export const asignarHorario = (datos) => post("/horarios/asignar", datos);

// Resolución de la asistencia
export const getFaltasPorResolver = (params) => get("/faltas", params);
export const resolverAsistencia = (datos) => post("/resoluciones", datos);
export const quitarResolucion = async (params) => (await axios.delete(`${API_URL}/resoluciones`, { headers: headers(), params })).data;

// Compensación de horas
export const getCompensacionesPendientes = (params) => get("/compensaciones", params);
export const decidirCompensacion = (datos) => post("/compensaciones/decidir", datos);
