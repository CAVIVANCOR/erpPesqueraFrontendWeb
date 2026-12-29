// src/components/prestamoPersonal/PrestamoPersonalOperacionDialog.jsx
// Operaciones de Tesorería de un préstamo al personal:
//   modo DESEMBOLSO: egreso de caja (Debe 1411xx / Haber banco).
//   modo COBRO: una o varias cuotas, por cruce contra el sueldo del trabajador (sin caja), por cruce contra el recibo por honorarios del
//   locador de servicios (sin caja, descuenta de su neto a pagar) o por pago al banco (ingreso de caja).
// Las fechas viajan con toISOString(); el tipo de cambio es el de venta de SUNAT de la fecha de la operación.
import React, { useEffect, useMemo, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import CuentaCorrienteSelector from "../common/CuentaCorrienteSelector";
import TipoMovimientoSelector from "../common/TipoMovimientoSelector";
import ConfirmacionPrestamoPersonalDialog from "./ConfirmacionPrestamoPersonalDialog";
import AprobacionGerenteDialog from "../common/AprobacionGerenteDialog";
import { getPrestamoPersonalPorId, desembolsarPrestamoPersonal, cobrarCuotasPrestamoPersonal, getDeudasParaCruce, getHonorariosParaCruce } from "../../api/recursosHumanos/prestamoPersonal";
import { consultarTipoCambioSunat } from "../../api/consultaExterna";
import { formatearFecha } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

const dinero = (valor) => Number(valor || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// El personal en planilla cruza contra su sueldo; el locador de servicios, contra su recibo por honorarios
const TIPOS_COBRO_PLANILLA = [
  { label: "Cruce contra el sueldo (sin caja)", value: "CRUCE_SUELDO" },
  { label: "Pago al banco (ingreso de caja)", value: "PAGO_BANCO" },
];
// Personal sin contrato formal (préstamo gerencial): cruza contra su planilla gerencial (sus deudas de sueldos extraordinarios) o paga al banco
const TIPOS_COBRO_GERENCIAL = [
  { label: "Cruce contra la planilla gerencial (sin caja)", value: "CRUCE_SUELDO" },
  { label: "Pago al banco (ingreso de caja)", value: "PAGO_BANCO" },
];
const TIPOS_COBRO_LOCADOR = [
  { label: "Cruce contra su recibo por honorarios (sin caja)", value: "CRUCE_HONORARIOS" },
  { label: "Pago al banco (ingreso de caja)", value: "PAGO_BANCO" },
];
const etiqueta = { display: "block", fontWeight: "bold", marginBottom: 5 };

export default function PrestamoPersonalOperacionDialog({ visible, modo, prestamoPersonalId, cuotaIdsIniciales = null, mediosPago = [], tiposMovimiento = [], toast, onHide, onGuardado }) {
  const esDesembolso = modo === "DESEMBOLSO";
  const [prestamo, setPrestamo] = useState(null);
  const [tipoCobro, setTipoCobro] = useState("CRUCE_SUELDO");
  const [cuotasSeleccionadas, setCuotasSeleccionadas] = useState([]);
  const [monto, setMonto] = useState(null);
  const [fecha, setFecha] = useState(new Date());
  const [cuentaId, setCuentaId] = useState(null);
  const [medioPagoId, setMedioPagoId] = useState(null);
  const [tipoMovimientoId, setTipoMovimientoId] = useState(null);
  const [numeroOperacion, setNumeroOperacion] = useState("");
  const [itf, setItf] = useState(0);
  const [comision, setComision] = useState(0);
  const [tipoCambio, setTipoCambio] = useState(null);
  const [deudasCruce, setDeudasCruce] = useState([]);
  const [honorariosCruce, setHonorariosCruce] = useState([]);
  const [aviso, setAviso] = useState(null);
  const [guardando, setGuardando] = useState(false);
  // Cronograma mayor al plazo máximo: el servidor pide la clave del Gerente General; aquí se guarda su mensaje mientras se abre el diálogo de aprobación
  const [aprobacionPlazo, setAprobacionPlazo] = useState(null);
  // Resultado de la operación: se muestra la pantalla de confirmación (movimientos y asientos) antes de cerrar y refrescar la lista
  const [resultadoOperacion, setResultadoOperacion] = useState(null);

  const usaBanco = esDesembolso || tipoCobro === "PAGO_BANCO";
  const etiquetaBeneficiario = prestamo?.esLocador ? "locador de servicios" : prestamo?.esGerencial ? "personal sin contrato formal" : "personal";
  const esDolares = prestamo && prestamo.moneda?.codigoSunat !== "PEN";

  useEffect(() => {
    if (!visible || !prestamoPersonalId) return;
    setAviso(null);
    getPrestamoPersonalPorId(prestamoPersonalId)
      .then((p) => {
        setPrestamo(p);
        // La forma de cobro por defecto depende de a quién se prestó: sueldo (planilla) u honorarios (locador de servicios)
        setTipoCobro(p.esLocador ? "CRUCE_HONORARIOS" : "CRUCE_SUELDO");
        const pendientes = (p.cuotas || []).filter((c) => Number(c.saldoPendiente) > 0);
        // Las cuotas marcadas en la tabla de Tesorería llegan preseleccionadas; sin marcas, la primera pendiente
        const marcadas = cuotaIdsIniciales ? pendientes.filter((c) => cuotaIdsIniciales.some((id) => String(id) === String(c.id))) : [];
        setCuotasSeleccionadas(marcadas.length > 0 ? marcadas : pendientes.slice(0, 1));
      })
      .catch((error) => setAviso(mensajeDeError(error, "No se pudo cargar el préstamo")));
  }, [visible, prestamoPersonalId]);

  // Con un cruce se muestran las deudas de sueldos o salarios del trabajador contra las que se aplicaría
  useEffect(() => {
    if (!visible || esDesembolso || !prestamo || tipoCobro !== "CRUCE_SUELDO") return;
    getDeudasParaCruce({ personalId: prestamo.personalId, empresaId: prestamo.empresaId, monedaId: prestamo.monedaId, esGerencial: Boolean(prestamo.esGerencial) })
      .then((d) => setDeudasCruce(d || []))
      .catch((error) => setAviso(mensajeDeError(error, "No se pudieron consultar las deudas de sueldos del trabajador")));
  }, [visible, esDesembolso, prestamo, tipoCobro]);

  // Con un cruce contra honorarios se muestran los recibos por honorarios pendientes del locador (su neto a pagar)
  useEffect(() => {
    if (!visible || esDesembolso || !prestamo || tipoCobro !== "CRUCE_HONORARIOS") return;
    getHonorariosParaCruce({ personalId: prestamo.personalId, empresaId: prestamo.empresaId, monedaId: prestamo.monedaId, esGerencial: Boolean(prestamo.esGerencial) })
      .then((d) => setHonorariosCruce(d || []))
      .catch((error) => setAviso(mensajeDeError(error, "No se pudieron consultar los recibos por honorarios del locador")));
  }, [visible, esDesembolso, prestamo, tipoCobro]);

  // Tipo de cambio de venta (sell_price) de la fecha de la operación
  useEffect(() => {
    if (!visible || !fecha || !esDolares) return;
    const iso = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
    consultarTipoCambioSunat({ date: iso })
      .then((tc) => tc?.sell_price && setTipoCambio(parseFloat(tc.sell_price)))
      .catch(() => toast?.current?.show({ severity: "warn", summary: "Tipo de cambio", detail: "No se pudo consultar el tipo de cambio SUNAT: ingréselo manualmente.", life: 5000 }));
  }, [visible, fecha, esDolares]);

  const saldoSeleccion = useMemo(() => Math.round(cuotasSeleccionadas.reduce((s, c) => s + Number(c.saldoPendiente), 0) * 100) / 100, [cuotasSeleccionadas]);
  useEffect(() => setMonto(esDesembolso ? null : saldoSeleccion || null), [saldoSeleccion, esDesembolso]);

  // Ejecuta la operación; lanza el error si falla (quien llama decide cómo mostrarlo). claveGerente solo se envía al aprobar un plazo mayor.
  const ejecutar = async (claveGerente = null) => {
      const bancario = {
        cuentaCorrienteId: cuentaId,
        medioPagoId,
        tipoMovimientoId,
        numeroOperacion: numeroOperacion || null,
        itf: itf || 0,
        comision: comision || 0,
        tipoCambio: esDolares ? tipoCambio : tipoCambio || 1,
      };
      const resultado = esDesembolso
        ? await desembolsarPrestamoPersonal({ prestamoPersonalId, fechaDesembolso: fecha.toISOString(), ...bancario, ...(claveGerente ? { claveGerente } : {}) })
        : await cobrarCuotasPrestamoPersonal({
            prestamoPersonalId,
            cuotaIds: cuotasSeleccionadas.map((c) => c.id),
            monto,
            tipoCobro,
            fechaCobro: fecha.toISOString(),
            tipoCambio: tipoCambio || (esDolares ? null : 1),
            ...(usaBanco ? bancario : {}),
          });
      toast?.current?.show({ severity: "success", summary: "Operación registrada", detail: resultado.message, life: 6000 });
      setResultadoOperacion(resultado);
  };

  const guardar = async () => {
    try {
      setGuardando(true);
      setAviso(null);
      await ejecutar();
    } catch (error) {
      // El servidor pide la aprobación del Gerente General (cronograma mayor al plazo máximo): se abre el diálogo con su foto y datos
      if (esDesembolso && error.response?.data?.codigo === "ERR_CLAVE_GERENTE_REQUERIDA") {
        setAprobacionPlazo(error.response.data.message);
        return;
      }
      setAviso(mensajeDeError(error, esDesembolso ? "No se pudo desembolsar el préstamo" : "No se pudo cobrar la cuota"));
    } finally {
      setGuardando(false);
    }
  };

  // La clave incorrecta lanza el error y el diálogo de aprobación lo muestra sin cerrarse; si es correcta, la operación queda registrada
  const aprobarPlazo = async (clave) => {
    await ejecutar(clave);
    setAprobacionPlazo(null);
  };

  const bancoCompleto = !usaBanco || (cuentaId && medioPagoId && tipoMovimientoId);
  const puedeGuardar = prestamo && fecha && bancoCompleto && (esDesembolso || (cuotasSeleccionadas.length > 0 && monto > 0));
  const nombre = prestamo ? `${prestamo.personal?.apellidos || ""} ${prestamo.personal?.nombres || ""}`.trim() : "";

  return (
    <>
    <Dialog header={esDesembolso ? `Desembolsar préstamo a ${etiquetaBeneficiario}` : `Cobrar cuotas de préstamo a ${etiquetaBeneficiario}`} visible={visible && !resultadoOperacion} style={{ width: "900px" }} onHide={onHide} modal maximizable>
      {aviso && <Message severity="error" text={aviso} style={{ width: "100%", marginBottom: 12, justifyContent: "flex-start" }} />}
      {prestamo && (
        <div style={{ marginBottom: 12 }}>
          <strong>{prestamo.numeroPrestamo}</strong>{prestamo.esLocador && <Tag value="LOCADOR" severity="warning" style={{ marginLeft: 6 }} />}{prestamo.esGerencial && <Tag value="GERENCIAL" severity="danger" style={{ marginLeft: 6 }} />} · {nombre} · {prestamo.moneda?.simbolo} {dinero(prestamo.montoPrestamo)} en {prestamo.numeroCuotas} cuota(s)
        </div>
      )}
      <div className="p-fluid formgrid grid">
        <div className="field col-12 md:col-4">
          <label style={etiqueta}>{esDesembolso ? "Fecha del desembolso *" : "Fecha del cobro *"}</label>
          <Calendar value={fecha} onChange={(e) => setFecha(e.value)} dateFormat="dd/mm/yy" showIcon />
        </div>
        {!esDesembolso && (
          <div className="field col-12 md:col-8">
            <label style={etiqueta}>Forma de cobro *</label>
            <Dropdown value={tipoCobro} options={prestamo?.esLocador ? TIPOS_COBRO_LOCADOR : prestamo?.esGerencial ? TIPOS_COBRO_GERENCIAL : TIPOS_COBRO_PLANILLA} onChange={(e) => setTipoCobro(e.value)} />
          </div>
        )}
        {esDolares && (
          <div className="field col-12 md:col-4">
            <label style={etiqueta}>Tipo de cambio (venta) *</label>
            <InputNumber value={tipoCambio} onValueChange={(e) => setTipoCambio(e.value)} minFractionDigits={3} maxFractionDigits={3} />
          </div>
        )}
      </div>

      {!esDesembolso && prestamo && (
        <>
          <h5 style={{ margin: "8px 0" }}>Cuotas a cobrar</h5>
          <DataTable value={(prestamo.cuotas || []).filter((c) => Number(c.saldoPendiente) > 0)} selection={cuotasSeleccionadas} onSelectionChange={(e) => setCuotasSeleccionadas(e.value)} dataKey="id" size="small" showGridlines>
            <Column selectionMode="multiple" style={{ width: "3rem" }} />
            <Column field="numeroCuota" header="Cuota" style={{ width: 80 }} />
            <Column header="Vencimiento" body={(c) => formatearFecha(c.fechaVencimiento)} />
            <Column header="Saldo" body={(c) => dinero(c.saldoPendiente)} style={{ textAlign: "right" }} />
          </DataTable>
          <div className="p-fluid formgrid grid" style={{ marginTop: 8 }}>
            <div className="field col-12 md:col-4">
              <label style={etiqueta}>Monto a cobrar *</label>
              <InputNumber value={monto} onValueChange={(e) => setMonto(e.value)} minFractionDigits={2} maxFractionDigits={2} max={saldoSeleccion || undefined} />
              <small>Máximo: {prestamo.moneda?.simbolo} {dinero(saldoSeleccion)}. Un monto menor es un cobro parcial.</small>
            </div>
          </div>
          {tipoCobro === "CRUCE_HONORARIOS" && (
            <>
              <Message
                severity={honorariosCruce.reduce((s, d) => s + Number(d.netoPagable), 0) >= (monto || 0) ? "info" : "warn"}
                style={{ width: "100%", justifyContent: "flex-start", marginBottom: 8 }}
                text={
                  honorariosCruce.length === 0
                    ? "El locador no tiene recibos por honorarios pendientes de pago (o no está vinculado a una entidad comercial): no se puede cruzar. Use el pago al banco o espere su próximo recibo."
                    : `La cuota se descuenta del neto a pagar de ${honorariosCruce.length} recibo(s) por honorarios pendiente(s), por ${prestamo.moneda?.simbolo} ${dinero(honorariosCruce.reduce((s, d) => s + Number(d.netoPagable), 0))}: al pagar el recibo, Caja solo paga lo que queda.`
                }
              />
              {honorariosCruce.length > 0 && (
                <DataTable value={honorariosCruce} size="small" showGridlines>
                  <Column field="documento" header="Recibo por honorarios" />
                  <Column header="Vencimiento" body={(h) => formatearFecha(h.fechaVencimiento)} />
                  <Column header="Saldo" body={(h) => dinero(h.saldoPendiente)} style={{ textAlign: "right" }} />
                  <Column header="Neto pagable" body={(h) => dinero(h.netoPagable)} style={{ textAlign: "right" }} />
                </DataTable>
              )}
            </>
          )}
          {tipoCobro === "CRUCE_SUELDO" && (
            <Message
              severity={deudasCruce.reduce((s, d) => s + Number(d.saldoPendiente), 0) >= (monto || 0) ? "info" : "warn"}
              style={{ width: "100%", justifyContent: "flex-start" }}
              text={
                deudasCruce.length === 0
                  ? "El trabajador no tiene deudas de sueldos o salarios pendientes de pago: no se puede cruzar. Use el pago al banco o espere la aprobación de su planilla."
                  : `Se cruza contra ${deudasCruce.length} deuda(s) de sueldos o salarios pendiente(s), por ${prestamo.moneda?.simbolo} ${dinero(deudasCruce.reduce((s, d) => s + Number(d.saldoPendiente), 0))}: Caja le pagará el neto.`
              }
            />
          )}
        </>
      )}

      {usaBanco && (
        <div className="p-fluid formgrid grid" style={{ marginTop: 8 }}>
          <div className="field col-12">
            <label style={etiqueta}>Cuenta corriente *</label>
            <CuentaCorrienteSelector
              empresaIdPreseleccionada={prestamo?.empresaId}
              value={cuentaId}
              onChange={({ cuentaCorrienteId }) => setCuentaId(cuentaCorrienteId)}
              label=""
              placeholder="Seleccione la cuenta"
              mostrarSaldo
            />
          </div>
          <div className="field col-12 md:col-6">
            <label style={etiqueta}>Medio de pago *</label>
            <Dropdown value={medioPagoId} options={mediosPago} optionLabel="nombre" optionValue="id" onChange={(e) => setMedioPagoId(e.value)} placeholder="Seleccione" filter />
          </div>
          <div className="field col-12 md:col-6">
            <TipoMovimientoSelector tiposMovimiento={tiposMovimiento} value={tipoMovimientoId} onChange={setTipoMovimientoId} esIngreso={!esDesembolso} required />
          </div>
          <div className="field col-12 md:col-4">
            <label style={etiqueta}>N° de operación</label>
            <InputText value={numeroOperacion} onChange={(e) => setNumeroOperacion(e.target.value)} />
          </div>
          <div className="field col-6 md:col-4">
            <label style={etiqueta}>ITF</label>
            <InputNumber value={itf} onValueChange={(e) => setItf(e.value)} minFractionDigits={2} maxFractionDigits={2} min={0} />
          </div>
          <div className="field col-6 md:col-4">
            <label style={etiqueta}>Comisión bancaria</label>
            <InputNumber value={comision} onValueChange={(e) => setComision(e.value)} minFractionDigits={2} maxFractionDigits={2} min={0} />
          </div>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
        <Button type="button" label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={onHide} />
        <Button type="button" label={esDesembolso ? "Desembolsar" : "Registrar cobro"} icon="pi pi-check" severity="success" onClick={guardar} loading={guardando} disabled={!puedeGuardar} />
      </div>
    </Dialog>
    <AprobacionGerenteDialog
      visible={Boolean(aprobacionPlazo)}
      empresaId={prestamo?.empresaId}
      titulo="Aprobar plazo mayor al máximo"
      textoConfirmar="Aprobar y desembolsar"
      mensaje={`${aprobacionPlazo || ""} Con su clave el Gerente General autoriza este desembolso y queda constancia en la glosa del movimiento y del asiento.`}
      onConfirmar={aprobarPlazo}
      onHide={() => setAprobacionPlazo(null)}
    />
    <ConfirmacionPrestamoPersonalDialog
      visible={Boolean(resultadoOperacion)}
      resultado={resultadoOperacion?.data}
      onHide={() => {
        const resultado = resultadoOperacion;
        setResultadoOperacion(null);
        onGuardado?.(resultado);
      }}
    />
    </>
  );
}
