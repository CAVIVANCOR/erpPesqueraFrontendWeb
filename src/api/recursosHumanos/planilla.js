// src/api/recursosHumanos/planilla.js
// Funciones de integración API REST para Planillas (RRHH)

import axios from "axios";
import { useAuthStore } from "../../shared/stores/useAuthStore";

const API_URL = `${import.meta.env.VITE_API_URL}/recursos-humanos/planillas`;

function getAuthHeaders() {
  const token = useAuthStore.getState().token;
  return { Authorization: `Bearer ${token}` };
}

export async function getPlanillas(filtros = {}) {
  const res = await axios.get(API_URL, { headers: getAuthHeaders(), params: filtros });
  return res.data;
}

/** Reporte de tardanzas (historial de puntualidad). Params: empresaId, desde, hasta (aaaa-mm-dd), personalId opcional. */
export async function getReporteTardanzas(params) {
  const res = await axios.get(`${API_URL}/reporte-tardanzas`, { headers: getAuthHeaders(), params });
  return res.data;
}

/** Detalle completo: boletas por trabajador y sus conceptos. */
export async function getPlanillaById(id) {
  const res = await axios.get(`${API_URL}/${id}`, { headers: getAuthHeaders() });
  return res.data;
}

/** Trabajadores hábiles de un periodo con sus días laborados (jornadas del reloj y manuales). Params: empresaId, fechaInicio, fechaFin, periodicidadDias. */
export async function getDiasLaborados(params) {
  const res = await axios.get(`${API_URL}/dias-laborados`, { headers: getAuthHeaders(), params });
  return res.data;
}

/** Agrega o quita jornadas manuales de un trabajador: { personalId, fechaInicio, fechaFin, agregar, quitar, horaEntrada, horaSalida, usuarioId } */
export async function guardarDiasLaborados(data) {
  const res = await axios.put(`${API_URL}/dias-laborados`, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Agrega o quita turnos adicionales (doble turno) de un trabajador: { personalId, fechaInicio, fechaFin, agregar, quitar, observaciones, usuarioId } */
export async function guardarTurnosAdicionales(data) {
  const res = await axios.put(`${API_URL}/turnos-adicionales`, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Marcaciones (jornadas de control de acceso) de los trabajadores de la planilla dentro de su periodo. Solo lectura. */
export async function getMarcacionesPlanilla(id) {
  const res = await axios.get(`${API_URL}/${id}/marcaciones`, { headers: getAuthHeaders() });
  return res.data;
}

/** Boleta mensual de un trabajador (formato R08 de PLAME): consolida todas las planillas del mes de la empresa. */
export async function getBoletaMensual(params) {
  const res = await axios.get(`${API_URL}/boleta-mensual`, { headers: getAuthHeaders(), params });
  return res.data;
}

/** Crea la planilla en PENDIENTE y calcula las boletas. */
export async function generarPlanilla(data) {
  const res = await axios.post(API_URL, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Planilla de liquidación de un trabajador cesado (sueldo hasta el cese y beneficios truncos). Body: empresaId, personalId. */
export async function generarLiquidacionPlanilla(data) {
  const res = await axios.post(`${API_URL}/liquidacion`, data, { headers: getAuthHeaders() });
  return res.data;
}

/** Borra y recalcula las boletas (las correcciones manuales se pierden). */
export async function regenerarPlanilla(id, usuarioId) {
  const res = await axios.post(`${API_URL}/${id}/regenerar`, { usuarioId }, { headers: getAuthHeaders() });
  return res.data;
}

/** Corrige a mano el monto de un concepto de una boleta; el motivo es obligatorio. */
export async function corregirConceptoPlanilla(conceptoId, data) {
  const res = await axios.put(`${API_URL}/conceptos/${conceptoId}`, data, { headers: getAuthHeaders() });
  return res.data;
}

/**
 * Carga ajustes de pago (uno o masivos) en una planilla PENDIENTE. Body: { filas: [{ documento, importe }], motivo }.
 * Importe con signo: + se pagó de más (gasto 659306), - se pagó de menos (ingreso 759902), 0 quita el ajuste.
 */
export async function cargarAjustesPlanilla(id, data) {
  const res = await axios.post(`${API_URL}/${id}/ajustes`, data, { headers: getAuthHeaders() });
  return res.data;
}

export async function aprobarPlanillaJefePersonal(id, usuarioId) {
  const res = await axios.post(`${API_URL}/${id}/aprobar-jefe-personal`, { usuarioId }, { headers: getAuthHeaders() });
  return res.data;
}

/** Crea las deudas con el personal y el asiento contable. */
export async function aprobarPlanillaGerencia(id, usuarioId, claveGerente) {
  const res = await axios.post(`${API_URL}/${id}/aprobar-gerencia`, { usuarioId, claveGerente }, { headers: getAuthHeaders() });
  return res.data;
}

/** Elimina las deudas y el asiento de una planilla aprobada por gerencia (solo si no se pagó ninguna deuda). */
export async function revertirAprobacionPlanilla(id, usuarioId) {
  const res = await axios.post(`${API_URL}/${id}/revertir-aprobacion`, { usuarioId }, { headers: getAuthHeaders() });
  return res.data;
}

/** Líneas del archivo mensual de remuneraciones de PLAME (.rem) con su nombre oficial. */
export async function getDatosPlameMensual(empresaId, anio, mes) {
  const res = await axios.get(`${API_URL}/plame`, { params: { empresaId, anio, mes }, headers: getAuthHeaders() });
  return res.data;
}

/** Filas del archivo mensual "Declarar aportes" de AFPnet (consolida todas las planillas del mes de la empresa). */
export async function getDatosAfpnetMensual(empresaId, anio, mes) {
  const res = await axios.get(`${API_URL}/afpnet`, { params: { empresaId, anio, mes }, headers: getAuthHeaders() });
  return res.data;
}

export async function reabrirPlanilla(id, usuarioId) {
  const res = await axios.post(`${API_URL}/${id}/reabrir`, { usuarioId }, { headers: getAuthHeaders() });
  return res.data;
}

export async function deletePlanilla(id) {
  const res = await axios.delete(`${API_URL}/${id}`, { headers: getAuthHeaders() });
  return res.data;
}
