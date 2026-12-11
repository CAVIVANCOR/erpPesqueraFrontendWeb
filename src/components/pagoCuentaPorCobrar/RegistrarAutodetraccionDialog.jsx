// src/components/pagoCuentaPorCobrar/RegistrarAutodetraccionDialog.jsx
// Registra la AUTODETRACCIÓN DIFERIDA: el cliente ya pagó el total (la factura está cobrada) y la empresa deposita la detracción
// de su cuenta al Banco de la Nación. Se registra el día real del depósito, con su número de operación real, en lugar de
// inventarlos el día del cobro. Genera egreso de la cuenta de la empresa + ingreso al Banco de la Nación (revertible por operación).
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import CuentaCorrienteSelector from "../common/CuentaCorrienteSelector";
import { registrarAutodetraccionDiferida } from "../../api/tesoreria/pagoEspecializadoCuentaPorCobrar";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import { formatearFecha } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

const etiqueta = { display: "block", fontWeight: "bold", marginBottom: 4 };

/**
 * @param {Object} item - Autodetracción pendiente (listarAutodetraccionesPendientes): cuentaPorCobrarId, empresaId, documento,
 *   cliente, saldoPendiente, fechaCobro, fechaLimite, diasHabilesRestantes, vencida
 */
export default function RegistrarAutodetraccionDialog({ visible, onHide, item, toast, onRegistrado }) {
  const usuario = useAuthStore((state) => state.usuario);
  const [fechaPago, setFechaPago] = useState(new Date());
  const [cuentaOrigenId, setCuentaOrigenId] = useState(null);
  const [numeroOperacionBN, setNumeroOperacionBN] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setFechaPago(new Date());
    setCuentaOrigenId(null);
    setNumeroOperacionBN("");
    setObservaciones("");
  }, [visible, item?.cuentaPorCobrarId]);

  const avisar = (severity, summary, detail) => toast?.current?.show({ severity, summary, detail, life: severity === "error" ? 9000 : 6000 });

  const registrar = async () => {
    if (!fechaPago) return avisar("error", "Dato obligatorio", "Indique la fecha en que se depositó la detracción.");
    if (item.fechaCobro && new Date(fechaPago) < new Date(item.fechaCobro)) {
      return avisar("error", "Fecha inválida", `La fecha de la autodetracción no puede ser anterior a la fecha del cobro (${formatearFecha(item.fechaCobro)}).`);
    }
    if (!cuentaOrigenId) return avisar("error", "Dato obligatorio", "Seleccione la cuenta de la empresa desde la que se depositó la detracción.");
    if (!numeroOperacionBN.trim()) return avisar("error", "Dato obligatorio", "Ingrese el número de operación o de constancia del depósito en el Banco de la Nación.");
    try {
      setGuardando(true);
      const resultado = await registrarAutodetraccionDiferida({
        cuentaPorCobrarId: item.cuentaPorCobrarId,
        empresaId: item.empresaId,
        // Fecha de operación: siempre ISO (medianoche local), nunca YYYY-MM-DD
        fechaPago: fechaPago.toISOString(),
        cuentaBancariaOrigenId: Number(cuentaOrigenId),
        numeroOperacionBN: numeroOperacionBN.trim(),
        observaciones: observaciones || null,
        usuarioId: usuario.id,
      });
      avisar("success", "Autodetracción registrada", resultado?.message || "La detracción quedó cancelada.");
      onRegistrado?.();
      onHide();
    } catch (error) {
      avisar("error", "Error", mensajeDeError(error, "No se pudo registrar la autodetracción"));
    } finally {
      setGuardando(false);
    }
  };

  if (!item) return null;
  return (
    <Dialog header="Registrar autodetracción" visible={visible} style={{ width: "min(640px, 96vw)" }} onHide={onHide} modal>
      <Message
        severity={item.vencida ? "error" : "warn"}
        style={{ width: "100%", justifyContent: "flex-start", marginBottom: 12 }}
        text={
          item.vencida
            ? `Plazo vencido: el cobro fue el ${formatearFecha(item.fechaCobro)} y la detracción debía depositarse hasta el ${formatearFecha(item.fechaLimite)}. Regístrela con la fecha real del depósito.`
            : `El cliente pagó el total el ${formatearFecha(item.fechaCobro)}. La detracción debe depositarse hasta el ${formatearFecha(item.fechaLimite)} (${item.diasHabilesRestantes} día(s) hábil(es)).`
        }
      />
      <div className="p-fluid">
        <div className="formgrid grid">
          <div className="field col-12 md:col-8">
            <label style={etiqueta}>Documento</label>
            <InputText value={`${item.documento} - ${item.cliente}`} disabled />
          </div>
          <div className="field col-12 md:col-4">
            <label style={etiqueta}>Detracción a depositar (S/)</label>
            <InputNumber value={item.saldoPendiente} mode="decimal" minFractionDigits={2} maxFractionDigits={2} disabled />
          </div>
          <div className="field col-12 md:col-6">
            <label style={etiqueta}>Fecha del depósito *</label>
            <Calendar value={fechaPago} onChange={(e) => setFechaPago(e.value)} dateFormat="dd/mm/yy" showIcon maxDate={new Date()} />
          </div>
          <div className="field col-12 md:col-6">
            <label style={etiqueta}>N° de operación / constancia BN *</label>
            <InputText value={numeroOperacionBN} onChange={(e) => setNumeroOperacionBN(e.target.value)} maxLength={40} />
          </div>
          <div className="field col-12">
            <label style={etiqueta}>Cuenta de la empresa de origen del depósito *</label>
            <CuentaCorrienteSelector
              empresaIdPreseleccionada={item.empresaId}
              value={cuentaOrigenId}
              onChange={({ cuentaCorrienteId }) => setCuentaOrigenId(cuentaCorrienteId)}
              label=""
              placeholder="Seleccione la cuenta en soles desde la que se depositó"
            />
            <small>La detracción se deposita en soles: use una cuenta en soles.</small>
          </div>
          <div className="field col-12">
            <label style={etiqueta}>Observaciones</label>
            <InputTextarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} rows={2} />
          </div>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
        <Button type="button" label="Cancelar" icon="pi pi-times" severity="secondary" onClick={onHide} disabled={guardando} />
        <Button type="button" label="Registrar autodetracción" icon="pi pi-check" severity="success" onClick={registrar} loading={guardando} />
      </div>
    </Dialog>
  );
}
