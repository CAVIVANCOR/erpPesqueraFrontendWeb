// src/components/tesoreria/ProvisionarInteresFactoringDialog.jsx
// Provisión del interés de un factoring de interés diferido (Continental): a fin de mes el interés aún no lo cargó el banco, pero el gasto corresponde a ese mes.
// Asiento sin caja: Debe 673111 intereses / Haber la cuenta de pasivo (por defecto la deuda del factoring, 454911 / 454912). El monto se ingresa (es aproximado).
// Cuando el banco carga el interés real ("Solo interés" en el pago de cuotas) se consume esta provisión y solo la diferencia va al gasto. Se revierte con "Anular".
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import PlanCuentaContableSelector from "../common/PlanCuentaContableSelector";
import { registrarProvisionInteresFactoring, listarProvisionesInteresFactoring, anularProvisionInteresFactoring } from "../../api/tesoreria/operacionPrestamo";
import { consultarTipoCambioSunat } from "../../api/consultaExterna";
import { mensajeDeError } from "../../utils/mensajeError";
import { formatearFecha, formatearNumero } from "../../utils/utils";

const ultimoDiaMesAnterior = () => {
  const hoy = new Date();
  return new Date(hoy.getFullYear(), hoy.getMonth(), 0);
};
const etiqueta = { display: "block", fontWeight: "bold", marginBottom: 5 };

export default function ProvisionarInteresFactoringDialog({ visible, onHide, prestamo, toast, onCambio }) {
  const [fecha, setFecha] = useState(ultimoDiaMesAnterior());
  const [monto, setMonto] = useState(null);
  const [cuentaPasivoId, setCuentaPasivoId] = useState(null);
  const [tipoCambio, setTipoCambio] = useState(null);
  const [glosa, setGlosa] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [datos, setDatos] = useState(null);
  const extranjera = prestamo && Number(prestamo.monedaId) !== 1;

  const cargar = async () => {
    if (!prestamo) return;
    try {
      setDatos(await listarProvisionesInteresFactoring(prestamo.prestamoId));
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron consultar las provisiones del préstamo"), life: 9000 });
    }
  };

  useEffect(() => {
    if (!visible || !prestamo) return;
    setFecha(ultimoDiaMesAnterior());
    // Sugerencia: el interés aproximado de las cuotas sin cargo, menos lo ya provisionado
    const sugerido = Math.max(0, Number(prestamo.interesAproximado || 0) - Number(prestamo.provisionado || 0));
    setMonto(sugerido > 0 ? Math.round(sugerido * 100) / 100 : null);
    setCuentaPasivoId(null);
    setGlosa("");
    setTipoCambio(null);
    cargar();
  }, [visible, prestamo?.prestamoId]);

  // Tipo de cambio de venta SUNAT de la fecha (solo préstamos en moneda extranjera)
  useEffect(() => {
    if (!visible || !extranjera || !fecha) return;
    const f = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
    consultarTipoCambioSunat({ date: f })
      .then((tc) => tc?.sell_price && setTipoCambio(parseFloat(tc.sell_price)))
      .catch(() => toast?.current?.show({ severity: "warn", summary: "Tipo de cambio", detail: "No se pudo consultar el tipo de cambio SUNAT: ingréselo manualmente.", life: 6000 }));
  }, [visible, extranjera, fecha]);

  const guardar = async () => {
    if (!(Number(monto) > 0)) return toast?.current?.show({ severity: "error", summary: "Falta el monto", detail: "Ingrese el interés a provisionar (mayor a cero).", life: 6000 });
    if (extranjera && !(Number(tipoCambio) > 0)) return toast?.current?.show({ severity: "error", summary: "Falta el tipo de cambio", detail: "El préstamo es en moneda extranjera: ingrese el tipo de cambio.", life: 6000 });
    setGuardando(true);
    try {
      await registrarProvisionInteresFactoring({
        prestamoId: Number(prestamo.prestamoId),
        // Fecha persistida: ISO de la medianoche local (nunca texto YYYY-MM-DD)
        fecha: fecha.toISOString(),
        monto: Number(monto),
        cuentaPasivoId: cuentaPasivoId ? Number(cuentaPasivoId) : undefined,
        tipoCambio: extranjera ? Number(tipoCambio) : undefined,
        glosa: glosa.trim() || undefined,
      });
      toast?.current?.show({ severity: "success", summary: "Provisión registrada", detail: `Interés provisionado: ${prestamo.simbolo} ${formatearNumero(monto)}.`, life: 6000 });
      setMonto(null);
      await cargar();
      onCambio?.();
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudo provisionar", detail: mensajeDeError(error, "No se pudo registrar la provisión del interés"), life: 10000 });
    } finally {
      setGuardando(false);
    }
  };

  const anular = async (fila) => {
    try {
      await anularProvisionInteresFactoring(fila.asientoId);
      toast?.current?.show({ severity: "success", summary: "Provisión anulada", detail: `Se anuló el asiento ${fila.numeroAsiento}.`, life: 6000 });
      await cargar();
      onCambio?.();
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudo anular", detail: mensajeDeError(error, "No se pudo anular la provisión"), life: 10000 });
    }
  };

  return (
    <Dialog header={`Provisionar interés · préstamo ${prestamo?.numeroPrestamo || ""}`} visible={visible} onHide={onHide} style={{ width: "min(900px, 97vw)" }} modal>
      <Message
        severity="info"
        className="w-full mb-3"
        style={{ justifyContent: "flex-start" }}
        content={
          <div>
            El banco aún no cargó el interés, pero corresponde al mes: se provisiona con un asiento sin caja <b>Debe 673111 / Haber {cuentaPasivoId ? "la cuenta elegida" : "la deuda del factoring (454911 / 454912)"}</b>.
            Cuando el banco cargue el interés real, ese cargo consume la provisión y solo la diferencia va al gasto.
          </div>
        }
      />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <div style={{ width: 170 }}>
          <label style={etiqueta}>Fecha de la provisión *</label>
          <Calendar value={fecha} onChange={(e) => setFecha(e.value)} dateFormat="dd/mm/yy" showIcon style={{ width: "100%" }} />
        </div>
        <div style={{ width: 200 }}>
          <label style={etiqueta}>Interés a provisionar ({prestamo?.simbolo}) *</label>
          <InputNumber value={monto} onValueChange={(e) => setMonto(e.value)} mode="decimal" minFractionDigits={2} maxFractionDigits={2} min={0} style={{ width: "100%" }} />
        </div>
        {extranjera && (
          <div style={{ width: 150 }}>
            <label style={etiqueta}>Tipo de cambio *</label>
            <InputNumber value={tipoCambio} onValueChange={(e) => setTipoCambio(e.value)} minFractionDigits={3} maxFractionDigits={4} style={{ width: "100%" }} />
          </div>
        )}
        <div style={{ flex: 1, minWidth: 260 }}>
          <PlanCuentaContableSelector value={cuentaPasivoId} onChange={(id) => setCuentaPasivoId(id)} label="Cuenta de pasivo (opcional: por defecto la del factoring)" placeholder="454911 / 454912 por defecto" />
        </div>
      </div>
      <div style={{ marginBottom: 12 }}>
        <label style={etiqueta}>Glosa (opcional)</label>
        <InputText value={glosa} onChange={(e) => setGlosa(e.target.value)} style={{ width: "100%" }} />
      </div>
      <div className="flex justify-content-end mb-3">
        <Button label="Registrar provisión" icon="pi pi-check" severity="success" onClick={guardar} loading={guardando} />
      </div>

      <h4 style={{ margin: "8px 0" }}>
        Provisiones del préstamo{" "}
        {datos && <Tag value={`Sin consumir: ${prestamo?.simbolo} ${formatearNumero(datos.saldo)}`} severity={datos.saldo > 0 ? "warning" : "success"} />}
      </h4>
      <DataTable value={datos?.provisiones || []} size="small" stripedRows showGridlines emptyMessage="Aún no hay provisiones de este préstamo">
        <Column field="numeroAsiento" header="Asiento" />
        <Column header="Fecha" body={(p) => formatearFecha(p.fecha)} />
        <Column field="cuenta" header="Cuenta de pasivo" />
        <Column header="Monto" body={(p) => <b>{prestamo?.simbolo} {formatearNumero(p.monto)}</b>} style={{ textAlign: "right" }} />
        <Column field="estado" header="Estado asiento" />
        <Column header="" body={(p) => <Button type="button" label="Anular" icon="pi pi-undo" size="small" severity="danger" outlined onClick={() => anular(p)} />} style={{ width: 110 }} />
      </DataTable>
    </Dialog>
  );
}
