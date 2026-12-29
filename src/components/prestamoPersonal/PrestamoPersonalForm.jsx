// src/components/prestamoPersonal/PrestamoPersonalForm.jsx
// Solicitud de préstamo al personal (sin interés): datos simples y cronograma de cuotas que se previsualiza antes de guardar.
// Las políticas (intervalo entre préstamos) las valida el servidor y sus mensajes se muestran tal cual. Un cronograma mayor al plazo máximo se puede solicitar y aprobar:
// la clave del Gerente General se pide al desembolsar en Tesorería.
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Calendar } from "primereact/calendar";
import { Button } from "primereact/button";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import BooleanToggleButton from "../common/BooleanToggleButton";
import PDFDocumentManager from "../pdf/PDFDocumentManager";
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

export default function PrestamoPersonalForm({ prestamo, empresaId, onSave, onCancel, loading = false, readOnly = false, puedeAdjuntarFirmada = false }) {
  // El PDF de la solicitud firmada usa el administrador genérico de documentos PDF, que trabaja con react-hook-form solo para ese campo
  const { control, setValue, watch, getValues, formState: { errors } } = useForm({ defaultValues: { urlSolicitudFirmadaPdf: prestamo?.urlSolicitudFirmadaPdf || "" } });
  const [personal, setPersonal] = useState([]);
  const [monedas, setMonedas] = useState([]);
  const [personalId, setPersonalId] = useState(prestamo ? Number(prestamo.personalId) : null);
  const [monedaId, setMonedaId] = useState(prestamo ? Number(prestamo.monedaId) : 1);
  const [monto, setMonto] = useState(prestamo ? Number(prestamo.montoPrestamo) : null);
  const [numeroCuotas, setNumeroCuotas] = useState(prestamo ? Number(prestamo.numeroCuotas) : null);
  const [periodicidadDias, setPeriodicidadDias] = useState(prestamo ? Number(prestamo.periodicidadDias) : 30);
  const [fechaPrimeraCuota, setFechaPrimeraCuota] = useState(prestamo ? new Date(prestamo.fechaPrimeraCuota) : null);
  const [motivo, setMotivo] = useState(prestamo?.motivo || "");
  // Préstamo de saldo inicial (de años anteriores): ya se desembolsó, no pasa por Tesorería; se registra su fecha de desembolso original y lo que falta pagar
  const [esSaldoInicial, setEsSaldoInicial] = useState(Boolean(prestamo?.esSaldoInicial));
  const [fechaDesembolso, setFechaDesembolso] = useState(prestamo?.esSaldoInicial && prestamo.fechaDesembolso ? new Date(prestamo.fechaDesembolso) : null);
  const [saldoPendiente, setSaldoPendiente] = useState(prestamo?.esSaldoInicial ? Number(prestamo.saldoPendiente) : null);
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

  // Con cronograma calculado se envían también los montos de cuota (editables); al simular se pide el cronograma original
  const datos = ({ conCuotas = true } = {}) => ({
    ...(conCuotas && cronograma.length > 0 ? { cuotas: cronograma.map((c) => ({ numeroCuota: c.numeroCuota, montoCuota: c.montoCuota, fechaVencimiento: new Date(c.fechaVencimiento).toISOString() })) } : {}),
    empresaId,
    personalId,
    monedaId,
    montoPrestamo: monto,
    numeroCuotas,
    periodicidadDias,
    // Fecha persistida: siempre con toISOString() (medianoche local)
    fechaPrimeraCuota: fechaPrimeraCuota ? fechaPrimeraCuota.toISOString() : null,
    motivo: motivo.trim() || null,
    ...(esSaldoInicial ? { esSaldoInicial: true, saldoPendiente, fechaDesembolso: fechaDesembolso ? fechaDesembolso.toISOString() : null } : {}),
  });

  const simular = async () => {
    try {
      setSimulando(true);
      setAviso(null);
      setCronograma(await simularCronogramaPrestamo({ ...datos({ conCuotas: false }), id: prestamo?.id }));
    } catch (error) {
      setCronograma([]);
      setAviso(mensajeDeError(error, "No se pudo calcular el cronograma"));
    } finally {
      setSimulando(false);
    }
  };

  // El usuario puede cambiar el monto de cualquier cuota (p. ej. una última cuota mayor); la suma debe seguir siendo el monto del préstamo
  const editarMontoCuota = (numeroCuota, valor) => setCronograma((actual) => actual.map((c) => (c.numeroCuota === numeroCuota ? { ...c, montoCuota: valor || 0 } : c)));
  // Las fechas también se pueden ajustar (las quincenas reales no siempre caen en el 15 o el último día del mes); el servidor exige que sean crecientes
  const editarFechaCuota = (numeroCuota, fecha) => setCronograma((actual) => actual.map((c) => (c.numeroCuota === numeroCuota ? { ...c, fechaVencimiento: fecha } : c)));
  const sumaCuotas = Math.round(cronograma.reduce((s, c) => s + Number(c.montoCuota), 0) * 100) / 100;
  // Las cuotas deben sumar el monto del préstamo; en un saldo inicial, el saldo pendiente
  const baseCuotas = esSaldoInicial ? saldoPendiente : monto;
  const diferencia = Math.round((sumaCuotas - Number(baseCuotas || 0)) * 100) / 100;
  const cuotasCuadran = cronograma.length > 0 && Math.abs(diferencia) < 0.01 && cronograma.every((c) => Number(c.montoCuota) > 0);

  const completo =
    personalId && monedaId && monto > 0 && numeroCuotas >= 1 && periodicidadDias && fechaPrimeraCuota && (!esSaldoInicial || (fechaDesembolso && saldoPendiente > 0 && saldoPendiente <= monto));
  const etiqueta = { display: "block", fontWeight: "bold", marginBottom: 5 };

  return (
    <div>
      {prestamo?.esLocador && <Message severity="info" text={`Préstamo a LOCADOR DE SERVICIOS (${prestamo.esGerencial ? "libro GERENCIAL" : "libro fiscal desde su desembolso"}): cuenta 169901; sus cuotas se cruzan contra su recibo por honorarios del mismo libro o se cobran en banco.`} style={{ width: "100%", marginBottom: 12, justifyContent: "flex-start" }} />}
      {!prestamo && <Message severity="info" text="Locador de servicios (tipo de contrato o contrato de locación vigente): cuenta 169901, solo en soles; un saldo inicial va al libro GERENCIAL y un desembolso nuevo va FISCAL desde la fecha de corte (antes, gerencial). Personal SIN CONTRATO formal: 169901 gerencial. Las cuotas del locador se cruzan contra su recibo por honorarios del mismo libro o se cobran en banco." style={{ width: "100%", marginBottom: 12, justifyContent: "flex-start" }} />}
      {aviso && <Message severity="error" text={aviso} style={{ width: "100%", marginBottom: 12, justifyContent: "flex-start" }} />}
      <div className="p-fluid formgrid grid">
        <div className="field col-12">
          <BooleanToggleButton
            value={esSaldoInicial}
            onChange={(valor) => invalidar(setEsSaldoInicial)(valor)}
            labelTrue="PRÉSTAMO DE SALDO INICIAL (de años anteriores, ya desembolsado)"
            labelFalse="PRÉSTAMO NUEVO (se desembolsa en Tesorería)"
            severityTrue="warning"
            severityFalse="success"
            icon="pi-wallet"
            disabled={readOnly || Boolean(prestamo)}
          />
        </div>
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
          <label style={etiqueta}>{esSaldoInicial ? "Monto original del préstamo *" : "Monto a desembolsar *"}</label>
          <InputNumber value={monto} onValueChange={(e) => {
            // El monto se puede corregir con el cronograma ya calculado: no se borra, queda la diferencia con las cuotas para que se ajusten
            setMonto(e.value);
            setAviso(null);
          }} mode="decimal" minFractionDigits={2} maxFractionDigits={2} min={0} disabled={readOnly} />
        </div>
        {esSaldoInicial && (
          <>
            <div className="field col-6 md:col-4">
              <label style={etiqueta}>Fecha de desembolso original *</label>
              <Calendar value={fechaDesembolso} onChange={(e) => setFechaDesembolso(e.value)} dateFormat="dd/mm/yy" showIcon maxDate={new Date()} disabled={readOnly} />
              <small>Fecha en que se entregó el dinero. Desde ella se cuentan los 6 meses para otro préstamo.</small>
            </div>
            <div className="field col-6 md:col-4">
              <label style={etiqueta}>Saldo pendiente (lo que falta pagar) *</label>
              <InputNumber value={saldoPendiente} onValueChange={(e) => { setSaldoPendiente(e.value); setAviso(null); }} mode="decimal" minFractionDigits={2} maxFractionDigits={2} min={0} max={monto || undefined} disabled={readOnly} />
              <small>Las cuotas pendientes deben sumar este saldo. No genera desembolso ni asiento: ya está en el asiento de apertura.</small>
            </div>
          </>
        )}
        <div className="field col-6 md:col-3">
          <label style={etiqueta}>{esSaldoInicial ? "Cuotas que faltan pagar *" : "Número de cuotas *"}</label>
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
        <Column
          header="Vencimiento"
          style={{ width: 170 }}
          body={(c) =>
            readOnly ? (
              formatearFecha(c.fechaVencimiento)
            ) : (
              <Calendar value={new Date(c.fechaVencimiento)} onChange={(e) => e.value && editarFechaCuota(c.numeroCuota, e.value)} dateFormat="dd/mm/yy" showIcon />
            )
          }
        />
        <Column
          header="Monto"
          style={{ textAlign: "right", width: 180 }}
          body={(c) =>
            readOnly ? (
              dinero(c.montoCuota)
            ) : (
              <InputNumber value={Number(c.montoCuota)} onValueChange={(e) => editarMontoCuota(c.numeroCuota, e.value)} mode="decimal" minFractionDigits={2} maxFractionDigits={2} min={0.01} inputStyle={{ textAlign: "right" }} />
            )
          }
        />
        {prestamo && <Column header="Saldo" body={(c) => dinero(c.saldoPendiente)} style={{ textAlign: "right" }} />}
        {prestamo && <Column header="Estado" body={(c) => c.estado?.descripcion?.replace("CUOTA PRESTAMO PERSONAL: ", "") || ""} style={{ width: 120 }} />}
      </DataTable>
      {cronograma.length > 0 && (
        <div style={{ textAlign: "right", fontWeight: "bold", marginTop: 4, color: cuotasCuadran ? undefined : "#c0392b" }}>
          Total cuotas: {dinero(sumaCuotas)} · {esSaldoInicial ? "Saldo pendiente" : "Monto del préstamo"}: {dinero(baseCuotas)}
          {!cuotasCuadran && ` · Diferencia: ${dinero(diferencia)} (ajuste las cuotas hasta que sea 0.00)`}
        </div>
      )}
      {!readOnly && cronograma.length > 0 && <small style={{ display: "block", textAlign: "right", color: "#666" }}>Puede editar el monto de cada cuota; la suma debe ser igual al monto del préstamo.</small>}

      {prestamo && (
        <div style={{ marginTop: 16 }}>
          <PDFDocumentManager
            moduleName="prestamo-personal-solicitud"
            fieldName="urlSolicitudFirmadaPdf"
            entityId={prestamo.id}
            title="Solicitud firmada por el trabajador"
            dialogTitle="Adjuntar solicitud firmada"
            uploadButtonLabel="Adjuntar solicitud firmada"
            emptyMessage="Aún no se adjuntó la solicitud firmada"
            emptyDescription="Imprima la solicitud, hágala firmar al trabajador con su huella y adjunte aquí el escaneo en PDF."
            control={control}
            errors={errors}
            setValue={setValue}
            watch={watch}
            getValues={getValues}
            defaultValues={{ urlSolicitudFirmadaPdf: prestamo.urlSolicitudFirmadaPdf }}
            readOnly={!puedeAdjuntarFirmada}
          />
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
        <Button type="button" label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={onCancel} />
        {!readOnly && (
          <Button type="button" label={prestamo ? "Actualizar solicitud" : "Registrar solicitud"} icon="pi pi-save" severity="success" onClick={() => onSave(datos())} loading={loading} disabled={!completo || !cuotasCuadran} tooltip={cronograma.length === 0 ? "Calcule el cronograma antes de guardar" : !cuotasCuadran ? "La suma de las cuotas debe ser igual al monto del préstamo" : undefined} />
        )}
      </div>
    </div>
  );
}
