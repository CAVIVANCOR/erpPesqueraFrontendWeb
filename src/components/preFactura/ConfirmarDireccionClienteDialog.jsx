// src/components/preFactura/ConfirmarDireccionClienteDialog.jsx
/**
 * Paso previo a generar un comprobante electrónico: muestra la DIRECCIÓN FISCAL del cliente que irá en el comprobante y exige que el
 * usuario confirme que es la correcta. La dirección queda grabada en el comprobante y en el XML firmado enviado a SUNAT: un comprobante
 * aceptado no se puede regenerar, así que se revisa ANTES de emitirlo.
 * Si el cliente no tiene dirección fiscal registrada, no deja continuar y explica dónde registrarla.
 * Usa el mismo criterio que el servidor: la dirección fiscal elegida en la venta y, si no hay, la dirección fiscal de la entidad.
 */
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { Message } from "primereact/message";
import { getDireccionEntidadPorId, obtenerDireccionFiscalPorEntidad } from "../../api/direccionEntidad";
import { mensajeDeError } from "../../utils/mensajeError";

const LARGO_MINIMO = 5;

export default function ConfirmarDireccionClienteDialog({ visible, onHide, onConfirmar, clienteId, dirFiscalId, toast }) {
  const [direccion, setDireccion] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [confirmado, setConfirmado] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setConfirmado(false);
    setDireccion(null);
    setCargando(true);
    const consulta = dirFiscalId ? getDireccionEntidadPorId(dirFiscalId) : clienteId ? obtenerDireccionFiscalPorEntidad(clienteId) : Promise.resolve(null);
    consulta
      .then((d) => setDireccion(d || null))
      .catch((error) =>
        toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo consultar la dirección fiscal del cliente"), life: 8000 }),
      )
      .finally(() => setCargando(false));
  }, [visible, clienteId, dirFiscalId]);

  const texto = String(direccion?.direccionArmada || direccion?.direccion || "").trim();
  const valida = texto.length >= LARGO_MINIMO;

  return (
    <Dialog header="Confirmar la dirección fiscal del cliente" visible={visible} style={{ width: "min(560px, 96vw)" }} onHide={onHide} modal>
      <p style={{ margin: "0 0 12px", padding: "8px 12px", background: "#f1f5f9", borderLeft: "3px solid #3b82f6", borderRadius: 4, fontSize: 13, color: "#334155" }}>
        Esta dirección se imprimirá en el comprobante y viajará en el XML firmado que se envía a SUNAT. Una vez aceptado, el comprobante no se puede
        regenerar: revise que sea la correcta antes de continuar.
      </p>
      {cargando ? (
        <div style={{ padding: 16, textAlign: "center" }}>
          <i className="pi pi-spin pi-spinner" /> Consultando la dirección fiscal...
        </div>
      ) : valida ? (
        <>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: 6, padding: 12, background: "#f8fafc", marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4 }}>DIRECCIÓN FISCAL DEL CLIENTE</div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>{texto}</div>
            {direccion?.referencia && <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>Referencia: {direccion.referencia}</div>}
          </div>
          <div className="flex align-items-center gap-2" style={{ marginBottom: 16 }}>
            <Checkbox inputId="confirmaDireccionFiscal" checked={confirmado} onChange={(e) => setConfirmado(e.checked)} />
            <label htmlFor="confirmaDireccionFiscal" style={{ cursor: "pointer", fontWeight: 600 }}>
              Confirmo que esta dirección fiscal es la correcta
            </label>
          </div>
        </>
      ) : (
        <Message
          severity="error"
          style={{ width: "100%", justifyContent: "flex-start", marginBottom: 12 }}
          text="El cliente no tiene una dirección fiscal válida. Registre su dirección fiscal en Entidades Comerciales, sección Direcciones, marcada como fiscal, y vuelva a generar el comprobante."
        />
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <Button type="button" label="Cancelar" outlined severity="secondary" onClick={onHide} />
        <Button
          type="button"
          label="Confirmar y generar comprobante"
          icon="pi pi-check"
          severity="success"
          disabled={cargando || !valida || !confirmado}
          onClick={() => {
            onHide();
            onConfirmar();
          }}
        />
      </div>
    </Dialog>
  );
}
