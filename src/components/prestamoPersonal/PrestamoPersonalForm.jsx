// src/components/prestamoPersonal/PrestamoPersonalForm.jsx
// Solicitud de préstamo al personal (sin interés): datos simples y cronograma de cuotas que se previsualiza antes de guardar.
// Las políticas (plazo máximo e intervalo entre préstamos) las valida el servidor y sus mensajes se muestran tal cual.
import React, { useEffect, useState } from "react";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Calendar } from "primereact/calendar";
import { Button } from "primereact/button";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { getPersonalActivoPorEmpresa } from "../../api/personal";
import { getAllMonedas } from "../../api/moneda";
import { simularCronogramaPrestamo } from "../../api/recursosHumanos/prestamoPersonal";
import { formatearFecha } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

const PERIODICIDADES = [
  { label: "Semanal (7 días)", value: 7 },
  { label: "Quincenal (15 días)", value: 15 },
  { label: "Mensual (30 días)", value: 30 },
];

const dinero = (valor) => Number(valor || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function PrestamoPersonalForm({ prestamo, empresaId, onSave, onCancel, loading = false, readOnly = false }) {
  const [personal, setPersonal] = useState([]);
  const [monedas, setMonedas] = useState([]);
  const [personalId, setPersonalId] = useState(prestamo ? Number(prestamo.personalId) : null);
  const [monedaId, setMonedaId] = useState(prestamo ? Number(prestamo.monedaId) : 1);
  const [monto, setMonto] = useState(prestamo ? Number(prestamo.montoPrestamo) : null);
  const [numeroCuotas, setNumeroCuotas] = useState(prestamo ? Number(prestamo.numeroCuotas) : null);
  const [periodicidadDias, setPeriodicidadDias] = useState(prestamo ? Number(prestamo.periodicidadDias) : 30);
  const [fechaPrimeraCuota, setFechaPrimeraCuota] = useState(prestamo ? new Date(prestamo.fechaPrimeraCuota) : null);
  const [motivo, setMotivo] = useState(prestamo?.motivo || "");
  const [cronograma, setCronograma] = useState(prestamo?.cuotas || []);
  const [aviso, setAviso] = useState(null);
  const [simulando, setSimulando] = useState(false);

  useEffect(() => {
    if (!empresaId) return;
    getPersonalActivoPorEmpresa(empresaId).then((data) => setPersonal(data || [])).catch((error) => setAviso(mensajeDeError(error, "No se pudo cargar el personal")));
    getAllMonedas().then((data) => setMonedas(data || [])).catch((error) => setAviso(mensajeDeError(error, "No se pudieron cargar las monedas")));
  }, [empresaId]);

  // Un cambio en cualquier dato invalida el cronograma mostrado: hay que simular de nuevo
  const invalidar = (setter) => (valor) => {
    setter(valor);
    setCronograma([]);
    setAviso(null);
  };

  const datos = () => ({
    empresaId,
    personalId,
    monedaId,
    montoPrestamo: monto,
    numeroCuotas,
    periodicidadDias,
    // Fecha persistida: siempre con toISOString() (medianoche local)
    fechaPrimeraCuota: fechaPrimeraCuota ? fechaPrimeraCuota.toISOString() : null,
    motivo: motivo.trim() || null,
  });

  const simular = async () => {
    try {
      setSimulando(true);
      setAviso(null);
      setCronograma(await simularCronogramaPrestamo({ ...datos(), id: prestamo?.id }));
    } catch (error) {
      setCronograma([]);
      setAviso(mensajeDeError(error, "No se pudo calcular el cronograma"));
    } finally {
      setSimulando(false);
    }
  };

  const completo = personalId && monedaId && monto > 0 && numeroCuotas >= 1 && periodicidadDias && fechaPrimeraCuota;
  const etiqueta = { display: "block", fontWeight: "bold", marginBottom: 5 };

  return (
    <div>
      {aviso && <Message severity="error" text={aviso} style={{ width: "100%", marginBottom: 12, justifyContent: "flex-start" }} />}
      <div className="p-fluid formgrid grid">
        <div className="field col-12 md:col-6">
          <label style={etiqueta}>Trabajador *</label>
          <Dropdown
            value={personalId}
            options={personal.map((p) => ({ label: `${p.apellidos} ${p.nombres}`.trim(), value: Number(p.id) }))}
            onChange={(e) => invalidar(setPersonalId)(e.value)}
            filter
            placeholder="Seleccione al trabajador"
            disabled={readOnly || Boolean(prestamo)}
          />
        </div>
        <div className="field col-6 md:col-2">
          <label style={etiqueta}>Moneda *</label>
          <Dropdown value={monedaId} options={monedas.map((m) => ({ label: m.codigoSunat || m.simbolo, value: Number(m.id) }))} onChange={(e) => invalidar(setMonedaId)(e.value)} disabled={readOnly} />
        </div>
        <div className="field col-6 md:col-4">
          <label style={etiqueta}>Monto a desembolsar *</label>
          <InputNumber value={monto} onValueChange={(e) => invalidar(setMonto)(e.value)} mode="decimal" minFractionDigits={2} maxFractionDigits={2} min={0} disabled={readOnly} />
        </div>
        <div className="field col-6 md:col-3">
          <label style={etiqueta}>Número de cuotas *</label>
          <InputNumber value={numeroCuotas} onValueChange={(e) => invalidar(setNumeroCuotas)(e.value)} useGrouping={false} min={1} max={60} disabled={readOnly} />
        </div>
        <div className="field col-6 md:col-3">
          <label style={etiqueta}>Periodicidad de pago *</label>
          <Dropdown value={periodicidadDias} options={PERIODICIDADES} onChange={(e) => invalidar(setPeriodicidadDias)(e.value)} disabled={readOnly} />
        </div>
        <div className="field col-6 md:col-3">
          <label style={etiqueta}>Fecha de la primera cuota *</label>
          <Calendar value={fechaPrimeraCuota} onChange={(e) => invalidar(setFechaPrimeraCuota)(e.value)} dateFormat="dd/mm/yy" showIcon disabled={readOnly} />
        </div>
        <div className="field col-12 md:col-3" style={{ display: "flex", alignItems: "end" }}>
          <Button type="button" label="Calcular cronograma" icon="pi pi-calculator" outlined onClick={simular} loading={simulando} disabled={!completo || readOnly} />
        </div>
        <div className="field col-12">
          <label style={etiqueta}>Motivo</label>
          <InputTextarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={250} disabled={readOnly} />
        </div>
      </div>

      <h4 style={{ margin: "8px 0" }}>Cronograma de pagos</h4>
      <DataTable value={cronograma} size="small" showGridlines stripedRows emptyMessage="Calcule el cronograma para revisarlo antes de guardar">
        <Column field="numeroCuota" header="Cuota" style={{ width: 80, textAlign: "center" }} />
        <Column header="Vencimiento" body={(c) => formatearFecha(c.fechaVencimiento)} style={{ width: 140 }} />
        <Column header="Monto" body={(c) => dinero(c.montoCuota)} style={{ textAlign: "right" }} />
        {prestamo && <Column header="Saldo" body={(c) => dinero(c.saldoPendiente)} style={{ textAlign: "right" }} />}
        {prestamo && <Column header="Estado" body={(c) => c.estado?.descripcion?.replace("CUOTA PRESTAMO PERSONAL: ", "") || ""} style={{ width: 120 }} />}
      </DataTable>
      {cronograma.length > 0 && <div style={{ textAlign: "right", fontWeight: "bold", marginTop: 4 }}>Total: {dinero(cronograma.reduce((s, c) => s + Number(c.montoCuota), 0))}</div>}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
        <Button type="button" label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={onCancel} />
        {!readOnly && (
          <Button type="button" label={prestamo ? "Actualizar solicitud" : "Registrar solicitud"} icon="pi pi-save" severity="success" onClick={() => onSave(datos())} loading={loading} disabled={!completo || cronograma.length === 0} tooltip={cronograma.length === 0 ? "Calcule el cronograma antes de guardar" : undefined} />
        )}
      </div>
    </div>
  );
}
