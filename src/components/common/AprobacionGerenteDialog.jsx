// src/components/common/AprobacionGerenteDialog.jsx
// Diálogo genérico de aprobación firmada con la clave del Gerente General de la empresa (Representante Legal de su ficha).
// Muestra la foto y el nombre del gerente y pide su clave. La clave la valida el servidor al ejecutar la acción: este componente
// solo la recoge y entrega a `onConfirmar(clave)`, que debe hacer la llamada de aprobación y lanzar el error si falla
// (el mensaje del servidor se muestra aquí mismo, sin cerrar el diálogo).
//
// Uso:
//   <AprobacionGerenteDialog visible empresaId={id} titulo="Aprobar planilla" mensaje="..." onConfirmar={(clave) => aprobar(id, clave)} onHide={cerrar} />
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Password } from "primereact/password";
import { Button } from "primereact/button";
import { Message } from "primereact/message";
import { getGerenteEmpresa } from "../../api/aprobacionGerente";
import { mensajeDeError } from "../../utils/mensajeError";

export default function AprobacionGerenteDialog({ visible, empresaId, titulo = "Aprobación del Gerente General", mensaje, textoConfirmar = "Aprobar", onConfirmar, onHide }) {
  const [gerente, setGerente] = useState(null);
  const [clave, setClave] = useState("");
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    if (!visible || !empresaId) return;
    setClave("");
    setError(null);
    setGerente(null);
    setCargando(true);
    getGerenteEmpresa(empresaId)
      .then(setGerente)
      .catch((e) => setError(mensajeDeError(e, "No se pudo obtener al Gerente General de la empresa")))
      .finally(() => setCargando(false));
  }, [visible, empresaId]);

  const confirmar = async () => {
    try {
      setProcesando(true);
      setError(null);
      await onConfirmar(clave);
    } catch (e) {
      setError(mensajeDeError(e, titulo));
      setClave("");
    } finally {
      setProcesando(false);
    }
  };

  const urlFoto = gerente?.urlFotoPersona
    ? gerente.urlFotoPersona.startsWith("http")
      ? gerente.urlFotoPersona
      : `${import.meta.env.VITE_UPLOADS_URL}/personal/${gerente.urlFotoPersona}`
    : null;
  const iniciales = (gerente?.nombre || "").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  return (
    <Dialog header={titulo} visible={visible} style={{ width: "460px" }} onHide={procesando ? () => {} : onHide} modal>
      {mensaje && <p style={{ marginTop: 0 }}>{mensaje}</p>}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, margin: "12px 0" }}>
        {urlFoto ? (
          <img src={urlFoto} alt={gerente.nombre} style={{ width: 110, height: 110, borderRadius: "50%", objectFit: "cover", border: "3px solid #3B82F6" }} />
        ) : (
          <div style={{ width: 110, height: 110, borderRadius: "50%", background: "#3B82F6", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 38, fontWeight: "bold" }}>
            {cargando ? <i className="pi pi-spin pi-spinner" /> : iniciales || <i className="pi pi-user" />}
          </div>
        )}
        <div style={{ fontWeight: "bold", fontSize: "1.1rem", textAlign: "center" }}>{gerente?.nombre || (cargando ? "Cargando..." : "")}</div>
        <small style={{ color: "#666" }}>Gerente General</small>
      </div>

      {error && <Message severity="error" text={error} style={{ width: "100%", marginBottom: 12, justifyContent: "flex-start" }} />}

      {gerente && (
        <div className="p-fluid" style={{ marginBottom: 12 }}>
          <label htmlFor="claveGerente" style={{ display: "block", fontWeight: "bold", marginBottom: 5 }}>Clave del Gerente General *</label>
          <Password
            inputId="claveGerente"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            feedback={false}
            toggleMask
            autoFocus
            inputStyle={{ width: "100%" }}
            onKeyDown={(e) => e.key === "Enter" && clave && !procesando && confirmar()}
            placeholder="Ingrese su clave"
          />
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <Button type="button" label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={onHide} disabled={procesando} />
        <Button type="button" label={textoConfirmar} icon="pi pi-check" severity="success" onClick={confirmar} loading={procesando} disabled={!gerente || !gerente.tieneUsuario || !clave} />
      </div>
      {gerente && !gerente.tieneUsuario && <Message severity="warn" text="El Gerente General no tiene usuario de acceso: créele uno en Usuarios para que pueda firmar." style={{ width: "100%", marginTop: 8, justifyContent: "flex-start" }} />}
    </Dialog>
  );
}
