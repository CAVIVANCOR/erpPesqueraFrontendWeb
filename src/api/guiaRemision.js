// src/api/guiaRemision.js
// Guía de remisión electrónica remitente (09) de un movimiento de almacén y conductores reutilizables.

import axios from "axios";
import { useAuthStore } from "../shared/stores/useAuthStore";

const API_URL = import.meta.env.VITE_API_URL;

const headers = () => ({ Authorization: `Bearer ${useAuthStore.getState().token}` });

/** Envía la guía a SUNAT (Smart PSE) y consulta el ticket. Devuelve { estadoGuiaSunat, numeroGuia, mensaje }. */
export const generarGuiaRemision = async (movimientoId) => (await axios.post(`${API_URL}/guias-remision/${movimientoId}/generar`, {}, { headers: headers() })).data;
/** Consulta el ticket de una guía pendiente. */
export const consultarGuiaRemision = async (movimientoId) => (await axios.post(`${API_URL}/guias-remision/${movimientoId}/consultar`, {}, { headers: headers() })).data;
/** Datos de la guía para imprimir el PDF (sin credenciales). */
export const getDatosPdfGuiaRemision = async (movimientoId) => (await axios.get(`${API_URL}/guias-remision/${movimientoId}/datos-pdf`, { headers: headers() })).data;
/** Descarga el XML firmado (tipo "xml") o el CDR (tipo "cdr") como Blob. */
export const descargarArchivoGuia = async (movimientoId, tipo) =>
  (await axios.get(`${API_URL}/guias-remision/${movimientoId}/archivo/${tipo}`, { headers: headers(), responseType: "blob" })).data;

/** Conductores de una entidad (transportista o empresa). Params: entidadComercialId. */
export const getConductoresEntidad = async (params) => (await axios.get(`${API_URL}/conductores-entidad`, { headers: headers(), params })).data;
export const crearConductorEntidad = async (datos) => (await axios.post(`${API_URL}/conductores-entidad`, datos, { headers: headers() })).data;
