// src/components/guiaRemision/GuiaRemisionElectronicaPanel.jsx
// Guía de remisión electrónica del movimiento de almacén: estado ante SUNAT y acciones (generar, consultar ticket, ver PDF, XML y CDR).
// La guía se emite con los datos ya guardados del movimiento (destinatario, partida y llegada, transportista, vehículo, conductor y bienes):
// guarde el movimiento antes de generarla.
import React, { useState } from "react";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { Panel } from "primereact/panel";
import { Message } from "primereact/message";
import { confirmDialog } from "primereact/confirmdialog";
import { generarGuiaRemision, consultarGuiaRemision, getDatosPdfGuiaRemision, descargarArchivoGuia } from "../../api/guiaRemision";
import { generarPDFGuiaRemision } from "./GuiaRemisionPDF";
import { mensajeDeError } from "../../utils/mensajeError";

const SEVERIDAD = { ACEPTADA: "success", PENDIENTE: "warning", RECHAZADA: "danger" };

const abrirBlob = (blob, nombre, abrir = false) => {
  const url = URL.createObjectURL(blob);
  if (abrir) window.open(url, "_blank");
  else {
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

export default function GuiaRemisionElectronicaPanel({ movimiento, toast, onActualizado, deshabilitado = false }) {
  const [procesando, setProcesando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const estado = movimiento?.estadoGuiaSunat || null;

  const ejecutar = async (accion, exito) => {
    try {
      setProcesando(true);
      setAviso(null);
      const resultado = await accion();
      toast?.current?.show({ severity: "success", summary: "Guía de remisión", detail: exito(resultado), life: 6000 });
      await onActualizado?.();
    } catch (error) {
      setAviso(mensajeDeError(error, "No se pudo completar la operación de la guía de remisión"));
    } finally {
      setProcesando(false);
    }
  };

  const generar = () =>
    confirmDialog({
      header: "Generar guía de remisión electrónica",
      message: "Se enviará la guía a SUNAT con los datos guardados del movimiento. ¿Desea continuar?",
      icon: "pi pi-send",
      acceptLabel: "Sí, generar",
      rejectLabel: "Cancelar",
      accept: () => ejecutar(() => generarGuiaRemision(movimiento.id), (r) => `Guía ${r.numeroGuia}: ${r.estadoGuiaSunat}`),
    });

  const verPdf = async () => {
    try {
      setProcesando(true);
      const datos = await getDatosPdfGuiaRemision(movimiento.id);
      abrirBlob(new Blob([await generarPDFGuiaRemision(datos)], { type: "application/pdf" }), `GUIA-${datos.numeroCompleto}.pdf`, true);
    } catch (error) {
      setAviso(mensajeDeError(error, "No se pudo generar el PDF de la guía"));
    } finally {
      setProcesando(false);
    }
  };

  const descargar = async (tipo) => {
    try {
      abrirBlob(await descargarArchivoGuia(movimiento.id, tipo), `${movimiento.numGuiaSunat}-${tipo}.${tipo === "cdr" ? "xml" : "xml"}`);
    } catch (error) {
      setAviso(mensajeDeError(error, `No se pudo descargar el ${tipo === "cdr" ? "CDR" : "XML"} de la guía`));
    }
  };

  return (
    <Panel header={<span>🚚 Guía de Remisión Electrónica (SUNAT)</span>} toggleable collapsed={!estado && !movimiento?.numGuiaSunat}>
      {aviso && <Message severity="error" text={aviso} style={{ width: "100%", marginBottom: 10, justifyContent: "flex-start" }} />}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        {estado ? <Tag value={`${movimiento.numGuiaSunat || ""} · ${estado}`} severity={SEVERIDAD[estado] || "secondary"} /> : <Tag value="Sin guía electrónica" severity="secondary" />}
        {estado !== "ACEPTADA" && estado !== "PENDIENTE" && (
          <Button type="button" label={estado === "RECHAZADA" ? "Corregir y reenviar guía" : "Generar guía electrónica"} icon="pi pi-send" severity="success" size="small" onClick={generar} loading={procesando} disabled={deshabilitado || !movimiento?.id} tooltip={!movimiento?.id ? "Guarde primero el movimiento" : undefined} />
        )}
        {estado === "PENDIENTE" && <Button type="button" label="Consultar respuesta de SUNAT" icon="pi pi-refresh" severity="warning" size="small" onClick={() => ejecutar(() => consultarGuiaRemision(movimiento.id), (r) => `Guía ${r.numeroGuia}: ${r.estadoGuiaSunat}`)} loading={procesando} />}
        {movimiento?.numGuiaSunat && <Button type="button" label="Ver PDF" icon="pi pi-file-pdf" outlined size="small" onClick={verPdf} loading={procesando} />}
        {movimiento?.urlGuiaXml && <Button type="button" label="XML" icon="pi pi-download" outlined size="small" onClick={() => descargar("xml")} />}
        {movimiento?.urlGuiaCdr && <Button type="button" label="CDR" icon="pi pi-download" outlined size="small" onClick={() => descargar("cdr")} />}
      </div>
      {movimiento?.mensajeGuiaSunat && <small style={{ display: "block", marginTop: 8, color: estado === "RECHAZADA" ? "#c0392b" : "#666" }}>{movimiento.mensajeGuiaSunat}</small>}
    </Panel>
  );
}
