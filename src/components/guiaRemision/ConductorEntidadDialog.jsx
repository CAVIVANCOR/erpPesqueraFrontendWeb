// src/components/guiaRemision/ConductorEntidadDialog.jsx
// Alta rápida de un conductor (documento, nombres, apellidos y licencia) para la guía de remisión electrónica.
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { Message } from "primereact/message";
import { crearConductorEntidad } from "../../api/guiaRemision";
import { mensajeDeError } from "../../utils/mensajeError";

const etiqueta = { display: "block", fontWeight: "bold", marginBottom: 5 };

export default function ConductorEntidadDialog({ visible, entidadComercialId, onHide, onCreado }) {
  const [numeroDocumento, setNumeroDocumento] = useState("");
  const [nombres, setNombres] = useState("");
  const [apellidos, setApellidos] = useState("");
  const [numeroLicencia, setNumeroLicencia] = useState("");
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (visible) {
      setNumeroDocumento("");
      setNombres("");
      setApellidos("");
      setNumeroLicencia("");
      setError(null);
    }
  }, [visible]);

  const guardar = async () => {
    try {
      setGuardando(true);
      setError(null);
      const conductor = await crearConductorEntidad({ entidadComercialId, codigoTipoDocumento: "1", numeroDocumento, nombres, apellidos, numeroLicencia });
      onCreado?.(conductor);
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo registrar el conductor"));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog header="Nuevo conductor" visible={visible} style={{ width: "460px" }} onHide={onHide} modal>
      {!entidadComercialId && <Message severity="warn" text="Seleccione primero el transportista (o la empresa) al que pertenece el conductor." style={{ width: "100%", marginBottom: 12, justifyContent: "flex-start" }} />}
      {error && <Message severity="error" text={error} style={{ width: "100%", marginBottom: 12, justifyContent: "flex-start" }} />}
      <div className="p-fluid">
        <div className="field">
          <label style={etiqueta}>DNI *</label>
          <InputText value={numeroDocumento} onChange={(e) => setNumeroDocumento(e.target.value.replace(/\D/g, "").slice(0, 8))} maxLength={8} />
        </div>
        <div className="field">
          <label style={etiqueta}>Nombres *</label>
          <InputText value={nombres} onChange={(e) => setNombres(e.target.value.toUpperCase())} maxLength={100} />
        </div>
        <div className="field">
          <label style={etiqueta}>Apellidos *</label>
          <InputText value={apellidos} onChange={(e) => setApellidos(e.target.value.toUpperCase())} maxLength={100} />
        </div>
        <div className="field">
          <label style={etiqueta}>N° de licencia de conducir *</label>
          <InputText value={numeroLicencia} onChange={(e) => setNumeroLicencia(e.target.value.toUpperCase())} maxLength={20} />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
        <Button type="button" label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={onHide} />
        <Button type="button" label="Guardar conductor" icon="pi pi-save" severity="success" onClick={guardar} loading={guardando} disabled={!entidadComercialId || !numeroDocumento || !nombres || !apellidos || !numeroLicencia} />
      </div>
    </Dialog>
  );
}
