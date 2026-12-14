// src/components/movimientoCaja/LetrasCambioPagoEspecializado/PagoLetraCambioDialog.jsx
// Pago (letra por pagar) o cobranza (letra por cobrar) de una letra de cambio desde Tesorería.
// Capital, interés y mora se ingresan manualmente el día del pago.
// RENOVACIÓN GUIADA: el interés (y la mora) se paga en efectivo ese mismo día y el saldo de capital que queda se renueva en letras nuevas, todo en una
// sola operación (el interés no se capitaliza). Se revierte junto con el pago.
import React, { useEffect, useMemo, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import BooleanToggleButton from "../../common/BooleanToggleButton";
import CuentaCorrienteSelector from "../../common/CuentaCorrienteSelector";
import { getLetrasPendientesPago, pagarLetra } from "../../../api/tesoreria/letrasOperaciones";
import { mensajeDeError } from "../../../utils/mensajeError";
import { consultarTipoCambioSunat } from "../../../api/consultaExterna";
import { formatearNumero } from "../../../utils/utils";

const etiqueta = { fontWeight: "bold", display: "block", marginBottom: 5 };
// Fecha para el backend: ISO completo (medianoche local). Sin hora se interpretaría en UTC y retrocedería un día en el resto del sistema
const aFechaApi = (f) => (f ? f.toISOString() : null);
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
const fechaCorta = (f) => (f ? new Date(f).toLocaleDateString("es-PE", { timeZone: "UTC" }) : "-");
const sumarDias = (fecha, dias) => {
  const f = new Date(fecha);
  f.setDate(f.getDate() + dias);
  return f;
};
const TIPOS = [
  { label: "Letras por pagar (compras)", value: "PAGAR" },
  { label: "Letras por cobrar (ventas)", value: "COBRAR" },
];

export default function PagoLetraCambioDialog({ visible, onHide, onSuccess, toast, mediosPago = [], tiposMovimiento = [], empresas = [], letraInicial = null }) {
  const [tipoLetra, setTipoLetra] = useState("PAGAR");
  const [empresaId, setEmpresaId] = useState(null);
  const [pendientes, setPendientes] = useState([]);
  const [letra, setLetra] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [fechaPago, setFechaPago] = useState(new Date());
  const [cuenta, setCuenta] = useState(null); // { cuentaCorrienteId, empresaId, moneda, cuenta }
  const [medioPagoId, setMedioPagoId] = useState(null);
  const [tipoMovimientoId, setTipoMovimientoId] = useState(null);
  const [capital, setCapital] = useState(0);
  const [interes, setInteres] = useState(0);
  const [mora, setMora] = useState(0);
  const [tipoCambio, setTipoCambio] = useState(null);
  const [itf, setItf] = useState(0);
  const [comision, setComision] = useState(0);
  const [numeroOperacion, setNumeroOperacion] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [resultado, setResultado] = useState(null);
  // Renovación guiada del saldo que queda después del pago
  const [renovar, setRenovar] = useState(false);
  const [cantidadNuevas, setCantidadNuevas] = useState(1);
  const [diasPrimera, setDiasPrimera] = useState(30);
  const [diasEntre, setDiasEntre] = useState(30);
  const [nuevas, setNuevas] = useState([]);

  const pagar = (letra?.tipoLetra || tipoLetra) === "PAGAR";

  const reiniciarFormulario = (l) => {
    setFechaPago(new Date());
    setCuenta(null);
    setMedioPagoId(null);
    setTipoMovimientoId(null);
    setCapital(l ? Number(l.saldoCapital) : 0);
    setInteres(0);
    setMora(0);
    setTipoCambio(null);
    setItf(0);
    setComision(0);
    setNumeroOperacion("");
    setDescripcion("");
    setRenovar(false);
    setCantidadNuevas(1);
    setNuevas([]);
  };

  useEffect(() => {
    if (!visible) return;
    setResultado(null);
    setLetra(letraInicial || null);
    setEmpresaId(letraInicial ? Number(letraInicial.empresaId) : null);
    if (letraInicial) setTipoLetra(letraInicial.tipoLetra);
    reiniciarFormulario(letraInicial);
  }, [visible, letraInicial?.id]);

  // Letras pendientes de la empresa y tipo elegidos
  useEffect(() => {
    if (!visible || letraInicial || !empresaId) {
      setPendientes([]);
      return;
    }
    setCargando(true);
    getLetrasPendientesPago({ empresaId, tipoLetra })
      .then(setPendientes)
      .catch((err) => toast?.current?.show({ severity: "error", summary: "No se pudieron cargar las letras", detail: mensajeDeError(err, "Error al consultar las letras pendientes"), life: 8000 }))
      .finally(() => setCargando(false));
    setLetra(null);
  }, [visible, empresaId, tipoLetra]);

  // Tipo de cambio venta SUNAT de la fecha de la operación, siempre visible y editable (también para letras y cuentas en soles).
  // Se vuelve a consultar al cambiar la fecha o la letra; lo que el usuario edite después se respeta.
  useEffect(() => {
    if (!visible || !fechaPago) return;
    const fechaConsulta = `${fechaPago.getFullYear()}-${String(fechaPago.getMonth() + 1).padStart(2, "0")}-${String(fechaPago.getDate()).padStart(2, "0")}`;
    let vigente = true;
    consultarTipoCambioSunat({ date: fechaConsulta })
      .then((tc) => vigente && tc?.sell_price && setTipoCambio(parseFloat(tc.sell_price)))
      .catch((err) =>
        toast?.current?.show({ severity: "warn", summary: "Tipo de cambio", detail: mensajeDeError(err, "No se pudo consultar el tipo de cambio SUNAT: ingréselo manualmente"), life: 6000 }),
      );
    return () => {
      vigente = false;
    };
  }, [visible, fechaPago, letra?.id]);

  const seleccionarLetra = (l) => {
    setLetra(l);
    reiniciarFormulario(l);
  };

  const monedaLetraId = Number(letra?.monedaId || 0);
  const monedaCuentaId = Number(cuenta?.moneda?.id || 0);
  const simboloLetra = letra?.moneda?.simbolo || "";
  const simboloCuenta = cuenta?.moneda?.simbolo || "";
  const hayExtranjera = letra && cuenta && (monedaLetraId !== 1 || monedaCuentaId !== 1);
  const hayConversion = letra && cuenta && monedaLetraId !== monedaCuentaId;
  const totalLetra = r2(Number(capital || 0) + Number(interes || 0) + Number(mora || 0));
  const montoMovimiento = useMemo(() => {
    if (!hayConversion || !(Number(tipoCambio) > 0)) return hayConversion ? null : totalLetra;
    return r2(monedaLetraId === 1 ? totalLetra / Number(tipoCambio) : totalLetra * Number(tipoCambio));
  }, [hayConversion, tipoCambio, totalLetra, monedaLetraId]);
  const saldoLetra = Number(letra?.saldoCapital || 0);
  // Diferencia de cambio estimada (solo letras por pagar en moneda extranjera): capital × (tipo de cambio del pago − tipo de cambio del canje).
  // Positiva = pérdida (676101); negativa = ganancia (776101). El servidor la calcula y contabiliza al registrar.
  const tcCanje = Number(letra?.tipoCambioCanje || 0);
  const difCambioEstimada = pagar && monedaLetraId !== 1 && tcCanje > 0 && Number(tipoCambio) > 0 && Number(capital) > 0 ? r2(Number(capital) * (Number(tipoCambio) - tcCanje)) : null;
  // Lo que queda de capital después de este pago es lo que se renueva
  const saldoARenovar = r2(saldoLetra - Number(capital || 0));
  const totalNuevas = r2(nuevas.reduce((a, l) => a + Number(l.monto || 0), 0));
  const diferenciaNuevas = r2(saldoARenovar - totalNuevas);

  // Reparte el saldo a renovar en N letras (la última absorbe el redondeo) con los plazos indicados
  const generarNuevas = (n = cantidadNuevas, primera = diasPrimera, entre = diasEntre) => {
    const cuotas = Math.max(1, Number(n) || 1);
    const base = Math.floor((saldoARenovar / cuotas) * 100) / 100;
    setNuevas(
      Array.from({ length: cuotas }, (_, i) => ({
        fechaVencimiento: sumarDias(fechaPago || new Date(), Number(primera || 0) + i * Number(entre || 0)),
        monto: i === cuotas - 1 ? r2(saldoARenovar - base * (cuotas - 1)) : base,
      })),
    );
  };
  // Si cambia el capital que se paga, el saldo a renovar cambia y las letras nuevas se vuelven a proponer
  useEffect(() => {
    if (renovar && saldoARenovar > 0) generarNuevas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renovar, saldoARenovar]);
  const tiposDisponibles = tiposMovimiento
    .filter((t) => t.activo !== false && Boolean(t.esIngreso) === !pagar)
    .map((t) => ({ label: t.nombre, value: Number(t.id) }));

  const validar = () => {
    if (!letra) return "Seleccione la letra que se va a " + (pagar ? "pagar." : "cobrar.");
    if (!fechaPago) return "Indique la fecha de la operación.";
    if (!cuenta) return `Seleccione la cuenta bancaria ${pagar ? "de donde sale" : "a donde entra"} el dinero.`;
    if (Number(cuenta.empresaId) !== Number(letra.empresaId)) return `La cuenta seleccionada no es de ${letra.empresa?.razonSocial || "la empresa de la letra"}.`;
    if (!medioPagoId) return "Seleccione el medio de pago.";
    if (!tipoMovimientoId) return "Seleccione el tipo de movimiento.";
    if (Number(capital) < 0 || Number(interes) < 0 || Number(mora) < 0) return "El capital, el interés y la mora no pueden ser negativos.";
    if (!(totalLetra > 0)) return "Ingrese el capital, el interés o la mora que se paga: el total debe ser mayor a cero.";
    if (Number(capital) > saldoLetra + 0.01) return `El capital (${formatearNumero(capital, 2)}) excede el saldo de capital de la letra (${formatearNumero(saldoLetra, 2)}).`;
    if (!(Number(tipoCambio) > 0)) return "Ingrese el tipo de cambio (venta) de la fecha de la operación.";
    if (renovar) {
      if (!(saldoARenovar > 0)) return "No hay saldo de capital que renovar: con este capital la letra queda totalmente pagada. Reduzca el capital que se paga o quite la renovación.";
      if (nuevas.length === 0) return "Indique las letras nuevas de la renovación (vencimiento y monto).";
      if (nuevas.some((l) => !l.fechaVencimiento || !(Number(l.monto) > 0))) return "Cada letra nueva necesita su fecha de vencimiento y un monto mayor a cero.";
      if (Math.abs(diferenciaNuevas) > 0.005) return `Las letras nuevas suman ${formatearNumero(totalNuevas, 2)} y deben sumar el saldo que queda (${formatearNumero(saldoARenovar, 2)}).`;
    }
    return null;
  };

  const confirmar = async () => {
    const error = validar();
    if (error) {
      toast?.current?.show({ severity: "error", summary: "Revise los datos de la operación", detail: error, life: 8000 });
      return;
    }
    setGuardando(true);
    try {
      const r = await pagarLetra({
        letraCambioId: letra.id,
        fechaPago: aFechaApi(fechaPago),
        cuentaCorrienteId: cuenta.cuentaCorrienteId,
        medioPagoId,
        tipoMovimientoId,
        montoCapital: Number(capital || 0),
        montoInteres: Number(interes || 0),
        montoMora: Number(mora || 0),
        tipoCambio: Number(tipoCambio),
        itf: Number(itf || 0),
        comision: Number(comision || 0),
        numeroOperacion: numeroOperacion || undefined,
        descripcion: descripcion || undefined,
        // Renovación guiada: las letras nuevas viajan con fecha ISO (medianoche local), nunca como texto YYYY-MM-DD
        renovacion: renovar ? { letras: nuevas.map((l) => ({ fechaVencimiento: aFechaApi(l.fechaVencimiento), monto: Number(l.monto) })) } : undefined,
      });
      setResultado(r.data);
      toast?.current?.show({ severity: "success", summary: pagar ? "Pago registrado" : "Cobranza registrada", detail: r.message, life: 6000 });
      onSuccess?.(r.data);
    } catch (err) {
      toast?.current?.show({ severity: "error", summary: "No se pudo registrar la operación", detail: mensajeDeError(err, "Error al registrar el pago de la letra"), life: 10000 });
    }
    setGuardando(false);
  };

  // ── Resultado ─────────────────────────────────────────────
  if (resultado) {
    const resumen = resultado.resumen;
    return (
      <Dialog header={`${pagar ? "Pago" : "Cobranza"} de letra registrado - Operación #${resultado.correlativo}`} visible={visible} onHide={onHide} style={{ width: "80vw", maxWidth: 900 }} modal>
        <Message severity="success" className="mb-3" style={{ width: "100%", justifyContent: "flex-start" }} text={`Letra ${resultado.numeroLetra}: ${resumen.letraCancelada ? "cancelada totalmente" : `saldo de capital pendiente ${formatearNumero(resumen.saldoCapitalLetra, 2)}`}.`} />
        {resumen.diferenciaCambio && Math.abs(resumen.diferenciaCambio.importe) >= 0.005 && (
          <Message
            severity={resumen.diferenciaCambio.esPerdida ? "warn" : "success"}
            className="mb-3"
            style={{ width: "100%", justifyContent: "flex-start" }}
            text={`Diferencia de cambio: ${resumen.diferenciaCambio.esPerdida ? "pérdida (676101, Debe)" : "ganancia (776101, Haber)"} de S/ ${formatearNumero(Math.abs(resumen.diferenciaCambio.importe), 2)}. La letra figuraba al tipo de cambio del canje (${resumen.diferenciaCambio.tipoCambioCanje}) y se pagó a ${resumen.diferenciaCambio.tipoCambioPago}.`}
          />
        )}
        {resultado.renovacion && (
          <Message
            severity="info"
            className="mb-3"
            style={{ width: "100%", justifyContent: "flex-start" }}
            content={
              <div>
                <b>Renovación:</b> el saldo de la letra {resultado.numeroLetra} se renovó en {resultado.renovacion.letrasNuevas.length} letra(s) nueva(s). El interés pagado hoy no se suma a las letras nuevas.
                <DataTable value={resultado.renovacion.letrasNuevas} size="small" stripedRows showGridlines className="mt-2">
                  <Column field="numeroDocumento" header="Letra nueva" />
                  <Column header="Vencimiento" body={(l) => fechaCorta(l.fechaVencimiento)} />
                  <Column header="Monto" body={(l) => <b>{formatearNumero(l.montoOriginal, 2)}</b>} style={{ textAlign: "right" }} />
                </DataTable>
              </div>
            }
          />
        )}
        <h4>Desglose</h4>
        <div style={{ marginBottom: 10 }}>
          Capital {formatearNumero(resumen.capital, 2)} + Interés {formatearNumero(resumen.interes, 2)} + Mora {formatearNumero(resumen.mora, 2)} = <b>{formatearNumero(resumen.totalLetra, 2)}</b> (monto del movimiento: {formatearNumero(resumen.montoMovimiento, 2)})
        </div>
        <h4>Saldos de la cuenta</h4>
        <DataTable value={resultado.saldosCuentaCorriente} size="small" stripedRows className="mb-3">
          <Column field="tipo" header="Movimiento" />
          <Column header="Saldo anterior" body={(s) => formatearNumero(s.saldoAnterior, 2)} />
          <Column header="Ingresos" body={(s) => formatearNumero(s.ingresos, 2)} />
          <Column header="Egresos" body={(s) => formatearNumero(s.egresos, 2)} />
          <Column header="Saldo actual" body={(s) => formatearNumero(s.saldoActual, 2)} />
        </DataTable>
        <h4>Asientos contables generados</h4>
        <ul>
          {resultado.asientosContables.map((a) => (
            <li key={String(a.id)}>{a.numeroAsiento}</li>
          ))}
        </ul>
        {resumen.documentosSaldados?.length > 0 && (
          <Message
            severity="info"
            style={{ width: "100%", justifyContent: "flex-start" }}
            text={`Con este pago se canceló el capital de ${resumen.documentosSaldados.length} factura(s) respaldada(s) por letras: su detracción, retención y percepción pendientes ya pueden resolverse.`}
          />
        )}
        <div style={{ textAlign: "right", marginTop: 12 }}>
          <Button label="Cerrar" icon="pi pi-check" onClick={onHide} />
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      header={letra ? `${pagar ? "Pagar" : "Cobrar"} letra ${letra.numeroDocumento}` : "Pago / cobro de letras de cambio"}
      visible={visible}
      onHide={onHide}
      style={{ width: "92vw", maxWidth: 1100 }}
      modal
      footer={
        <div>
          <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={onHide} disabled={guardando} />
          <Button label={pagar ? "Registrar pago" : "Registrar cobranza"} icon="pi pi-check" onClick={confirmar} loading={guardando} disabled={!letra} />
        </div>
      }
    >
      {!letraInicial && (
        <>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>Tipo de letra</label>
              <Dropdown value={tipoLetra} options={TIPOS} onChange={(e) => setTipoLetra(e.value)} style={{ width: "100%" }} />
            </div>
            <div style={{ flex: 2 }}>
              <label style={etiqueta}>Empresa *</label>
              <Dropdown value={empresaId} options={empresas.map((e) => ({ label: e.razonSocial, value: Number(e.id) }))} onChange={(e) => setEmpresaId(e.value)} placeholder="Seleccione la empresa" filter style={{ width: "100%" }} />
            </div>
          </div>
          <DataTable
            value={pendientes}
            selection={letra}
            onSelectionChange={(e) => seleccionarLetra(e.value)}
            selectionMode="single"
            dataKey="id"
            loading={cargando}
            size="small"
            stripedRows
            scrollable
            scrollHeight="200px"
            emptyMessage={empresaId ? "No hay letras con capital pendiente." : "Seleccione la empresa."}
            className="mb-3"
          >
            <Column field="numeroDocumento" header="Letra" />
            <Column header={pagar ? "Beneficiario" : "Girado"} body={(l) => (pagar ? l.beneficiario?.razonSocial : l.girado?.razonSocial)} />
            <Column header="Vence" body={(l) => fechaCorta(l.fechaVencimiento)} />
            <Column header="Saldo de capital" body={(l) => `${l.moneda?.simbolo} ${formatearNumero(l.saldoCapital, 2)}`} />
            <Column header="Estado" body={(l) => <Tag value={l.estado?.descripcion} severity={l.estado?.severityColor || "info"} />} />
          </DataTable>
        </>
      )}

      {letra && (
        <>
          <Message
            severity={letra.estado?.descripcion === "PROTESTADA" ? "error" : letra.estado?.descripcion === "VENCIDA" ? "warn" : "info"}
            className="mb-3"
            style={{ width: "100%", justifyContent: "flex-start" }}
            text={`${letra.numeroDocumento} - ${pagar ? letra.beneficiario?.razonSocial : letra.girado?.razonSocial} - vence ${fechaCorta(letra.fechaVencimiento)} - saldo de capital ${simboloLetra} ${formatearNumero(saldoLetra, 2)} - ${letra.estado?.descripcion}`}
          />
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>Fecha de la operación *</label>
              <Calendar value={fechaPago} onChange={(e) => setFechaPago(e.value)} dateFormat="dd/mm/yy" showIcon style={{ width: "100%" }} />
            </div>
            <div style={{ flex: 3 }}>
              <label style={etiqueta}>{pagar ? "Cuenta de origen (de donde sale el dinero) *" : "Cuenta de destino (a donde entra el dinero) *"}</label>
              <CuentaCorrienteSelector value={cuenta?.cuentaCorrienteId || null} onChange={setCuenta} label="" placeholder="Seleccione la cuenta bancaria" mostrarSaldo={true} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>Medio de pago *</label>
              <Dropdown value={medioPagoId} options={mediosPago.map((m) => ({ label: m.nombre, value: Number(m.id) }))} onChange={(e) => setMedioPagoId(e.value)} placeholder="Seleccione" filter style={{ width: "100%" }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>Tipo de movimiento *</label>
              <Dropdown value={tipoMovimientoId} options={tiposDisponibles} onChange={(e) => setTipoMovimientoId(e.value)} placeholder="Seleccione" filter style={{ width: "100%" }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>N° de operación bancaria</label>
              <InputText value={numeroOperacion} onChange={(e) => setNumeroOperacion(e.target.value)} style={{ width: "100%" }} />
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10, padding: 10, background: "#f5f7fa", borderRadius: 6 }}>
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>Capital ({simboloLetra}) *</label>
              <InputNumber value={capital} onValueChange={(e) => setCapital(e.value)} min={0} minFractionDigits={2} maxFractionDigits={2} style={{ width: "100%" }} />
              <Button label="Saldo total" className="p-button-text p-button-sm" onClick={() => setCapital(saldoLetra)} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>Interés ({simboloLetra}) - manual</label>
              <InputNumber value={interes} onValueChange={(e) => setInteres(e.value)} min={0} minFractionDigits={2} maxFractionDigits={2} style={{ width: "100%" }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>Mora ({simboloLetra}) - manual</label>
              <InputNumber value={mora} onValueChange={(e) => setMora(e.value)} min={0} minFractionDigits={2} maxFractionDigits={2} style={{ width: "100%" }} />
            </div>
            <div style={{ flex: 1, alignSelf: "end", fontWeight: "bold" }}>
              Total {pagar ? "a pagar" : "a cobrar"}: {simboloLetra} {formatearNumero(totalLetra, 2)}
              {difCambioEstimada !== null && Math.abs(difCambioEstimada) >= 0.005 && (
                <div style={{ fontWeight: "normal", marginTop: 4 }}>
                  <Tag severity={difCambioEstimada > 0 ? "danger" : "success"} value={`${difCambioEstimada > 0 ? "PÉRDIDA 676101" : "GANANCIA 776101"} S/ ${formatearNumero(Math.abs(difCambioEstimada), 2)}`} />{" "}
                  por tipo de cambio (canje {tcCanje} → pago {Number(tipoCambio)})
                </div>
              )}
              {hayConversion && (
                <div style={{ fontWeight: "normal" }}>
                  En la cuenta: {simboloCuenta} {montoMovimiento == null ? "(ingrese el tipo de cambio)" : formatearNumero(montoMovimiento, 2)}
                </div>
              )}
            </div>
          </div>

          <div style={{ marginBottom: 10, padding: 10, border: "1px solid #cfd8dc", borderRadius: 6, background: renovar ? "#fff8e1" : "#fafafa" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <BooleanToggleButton
                value={renovar}
                onChange={setRenovar}
                labelTrue="Renovando el saldo"
                labelFalse="Renovar el saldo que queda"
                severityTrue="warning"
                severityFalse="secondary"
                icon={renovar ? "pi-sync" : "pi-plus"}
                size="small"
                disabled={!(saldoARenovar > 0)}
              />
              <span style={{ color: "#546e7a" }}>
                {saldoARenovar > 0
                  ? `Paga hoy el interés y el capital indicados; el saldo de ${simboloLetra} ${formatearNumero(saldoARenovar, 2)} pasa a letras nuevas (el interés no se capitaliza).`
                  : "Reduzca el capital que se paga para poder renovar el saldo que queda."}
              </span>
            </div>
            {renovar && saldoARenovar > 0 && (
              <>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "10px 0" }}>
                  <div style={{ width: 130 }}>
                    <label style={etiqueta}>N° de letras</label>
                    <InputNumber value={cantidadNuevas} onValueChange={(e) => setCantidadNuevas(e.value)} min={1} max={24} style={{ width: "100%" }} />
                  </div>
                  <div style={{ width: 170 }}>
                    <label style={etiqueta}>Días a la 1.ª letra</label>
                    <InputNumber value={diasPrimera} onValueChange={(e) => setDiasPrimera(e.value)} min={1} style={{ width: "100%" }} />
                  </div>
                  <div style={{ width: 170 }}>
                    <label style={etiqueta}>Días entre letras</label>
                    <InputNumber value={diasEntre} onValueChange={(e) => setDiasEntre(e.value)} min={1} style={{ width: "100%" }} />
                  </div>
                  <Button type="button" label="Proponer letras" icon="pi pi-refresh" size="small" outlined style={{ alignSelf: "end" }} onClick={() => generarNuevas()} />
                </div>
                <DataTable value={nuevas} size="small" stripedRows showGridlines>
                  <Column header="#" body={(_, o) => o.rowIndex + 1} style={{ width: "3rem" }} />
                  <Column
                    header="Vencimiento"
                    body={(l, o) => (
                      <Calendar value={l.fechaVencimiento} dateFormat="dd/mm/yy" showIcon onChange={(e) => setNuevas((a) => a.map((x, k) => (k === o.rowIndex ? { ...x, fechaVencimiento: e.value } : x)))} />
                    )}
                  />
                  <Column
                    header={`Monto (${simboloLetra})`}
                    body={(l, o) => (
                      <InputNumber value={l.monto} min={0} minFractionDigits={2} maxFractionDigits={2} onValueChange={(e) => setNuevas((a) => a.map((x, k) => (k === o.rowIndex ? { ...x, monto: e.value } : x)))} />
                    )}
                  />
                </DataTable>
                <div style={{ textAlign: "right", marginTop: 6 }}>
                  Suman <b>{formatearNumero(totalNuevas, 2)}</b> de {formatearNumero(saldoARenovar, 2)}{" "}
                  <Tag severity={Math.abs(diferenciaNuevas) <= 0.005 ? "success" : "danger"} value={Math.abs(diferenciaNuevas) <= 0.005 ? "CUADRA" : `DIFERENCIA ${formatearNumero(diferenciaNuevas, 2)}`} />
                </div>
              </>
            )}
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            {(
              <div style={{ flex: 1 }}>
                <label style={etiqueta}>Tipo de cambio *</label>
                <InputNumber value={tipoCambio} onValueChange={(e) => setTipoCambio(e.value)} minFractionDigits={3} maxFractionDigits={4} style={{ width: "100%" }} />
              </div>
            )}
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>ITF ({simboloCuenta || "moneda de la cuenta"})</label>
              <InputNumber value={itf} onValueChange={(e) => setItf(e.value)} min={0} minFractionDigits={2} maxFractionDigits={2} style={{ width: "100%" }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={etiqueta}>Comisión ({simboloCuenta || "moneda de la cuenta"})</label>
              <InputNumber value={comision} onValueChange={(e) => setComision(e.value)} min={0} minFractionDigits={2} maxFractionDigits={2} style={{ width: "100%" }} />
            </div>
          </div>
          <div>
            <label style={etiqueta}>Glosa (opcional: si la deja vacía se arma automáticamente)</label>
            <InputText value={descripcion} onChange={(e) => setDescripcion(e.target.value)} style={{ width: "100%" }} />
          </div>
        </>
      )}
    </Dialog>
  );
}
