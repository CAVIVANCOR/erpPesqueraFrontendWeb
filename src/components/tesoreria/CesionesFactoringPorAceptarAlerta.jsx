// src/components/tesoreria/CesionesFactoringPorAceptarAlerta.jsx
// Aviso de CESIONES DE FACTORING POR ACEPTAR (empresa deudora): una empresa del grupo hizo factoring con facturas emitidas a esta empresa, por lo que
// la deuda debe pasar de la empresa cedente al banco. Al aceptar se crea el factoring indirecto de esta empresa y se traslada la deuda (sin caja);
// el rechazo exige un motivo que verá la cedente. Mismo criterio de avisos que autodetracciones, letras e intereses de factoring.
import React, { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { getCesionesPorAceptar, aceptarCesionFactoring, rechazarCesionFactoring } from "../../api/tesoreria/cesionFactoring";
import { consultarTipoCambioSunat } from "../../api/consultaExterna";
import { formatearFecha, formatearNumero } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

const etiqueta = { display: "block", fontWeight: "bold", marginBottom: 4 };

export default function CesionesFactoringPorAceptarAlerta({ empresaId, toast, onCambio }) {
  const [cesiones, setCesiones] = useState([]);
  const [listaVisible, setListaVisible] = useState(false);
  const [seleccionada, setSeleccionada] = useState(null);
  const [fecha, setFecha] = useState(new Date());
  const [tipoCambio, setTipoCambio] = useState(null);
  const [vinculos, setVinculos] = useState({});
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [procesando, setProcesando] = useState(false);

  const cargar = () => {
    if (!empresaId) return setCesiones([]);
    getCesionesPorAceptar(empresaId)
      .then(setCesiones)
      .catch((error) => toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron consultar las cesiones de factoring por aceptar"), life: 9000 }));
  };
  useEffect(cargar, [empresaId]);

  const abrir = (c) => {
    setSeleccionada(c);
    setFecha(new Date());
    setTipoCambio(null);
    setVinculos({});
    setMotivo("");
    setRechazando(false);
  };

  // Tipo de cambio de venta SUNAT de la fecha (solo cesiones en moneda extranjera); la fecha de aceptación es la del traslado de la deuda
  useEffect(() => {
    if (!seleccionada || Number(seleccionada.monedaId) === 1 || !fecha) return;
    const f = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
    consultarTipoCambioSunat({ date: f })
      .then((tc) => tc?.sell_price && setTipoCambio(parseFloat(tc.sell_price)))
      .catch(() => toast?.current?.show({ severity: "warn", summary: "Tipo de cambio", detail: "No se pudo consultar el tipo de cambio SUNAT: ingréselo manualmente.", life: 6000 }));
  }, [seleccionada?.id, fecha]);

  if (cesiones.length === 0) return null;

  const aceptar = async () => {
    setProcesando(true);
    try {
      const r = await aceptarCesionFactoring(seleccionada.id, {
        // Fecha persistida: ISO de la medianoche local, nunca texto YYYY-MM-DD
        fechaAceptacion: fecha.toISOString(),
        tipoCambio: Number(seleccionada.monedaId) === 1 ? undefined : Number(tipoCambio),
        vinculos: Object.entries(vinculos).filter(([, v]) => v).map(([detalleId, cuentaPorPagarId]) => ({ detalleId: Number(detalleId), cuentaPorPagarId: Number(cuentaPorPagarId) })),
      });
      toast?.current?.show({ severity: "success", summary: "Cesión aceptada", detail: `Factoring ${r.prestamo.numeroPrestamo} creado por ${seleccionada.simbolo} ${formatearNumero(r.total)}: la deuda pasó de ${seleccionada.cedente} al ${seleccionada.banco}.`, life: 9000 });
      setSeleccionada(null);
      cargar();
      onCambio?.();
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudo aceptar la cesión", detail: mensajeDeError(error, "No se pudo aceptar la cesión de factoring"), life: 12000 });
    } finally {
      setProcesando(false);
    }
  };

  const rechazar = async () => {
    if (!motivo.trim()) return toast?.current?.show({ severity: "error", summary: "Dato obligatorio", detail: "Escriba el motivo del rechazo: la empresa cedente lo verá.", life: 6000 });
    setProcesando(true);
    try {
      await rechazarCesionFactoring(seleccionada.id, motivo.trim());
      toast?.current?.show({ severity: "success", summary: "Cesión rechazada", detail: "Se informó el motivo a la empresa cedente.", life: 6000 });
      setSeleccionada(null);
      cargar();
      onCambio?.();
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudo rechazar", detail: mensajeDeError(error, "No se pudo rechazar la cesión"), life: 10000 });
    } finally {
      setProcesando(false);
    }
  };

  return (
    <>
      <Message
        severity="warn"
        style={{ width: "100%", justifyContent: "space-between", margin: "8px 0" }}
        content={
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: 12, flexWrap: "wrap" }}>
            <span>
              <i className="pi pi-share-alt" style={{ marginRight: 8 }} />
              <strong>{cesiones.length} cesión(es) de factoring por aceptar</strong>: una empresa del grupo cedió al banco facturas que le debemos; al aceptar, la deuda pasa de esa empresa al banco.
            </span>
            <Button type="button" label="Ver detalle" icon="pi pi-list" size="small" severity="warning" onClick={() => setListaVisible(true)} />
          </div>
        }
      />
      <Dialog header="Cesiones de factoring por aceptar" visible={listaVisible} style={{ width: "min(1000px, 97vw)" }} onHide={() => setListaVisible(false)} modal>
        <DataTable value={cesiones} size="small" stripedRows showGridlines dataKey="id">
          <Column field="cedente" header="Empresa cedente" />
          <Column field="banco" header="Banco" />
          <Column field="numeroPrestamo" header="Préstamo" />
          <Column header="Fecha cesión" body={(c) => formatearFecha(c.fechaCesion)} style={{ width: 110 }} />
          <Column header="Facturas" body={(c) => c.detalles.length} style={{ width: 80, textAlign: "center" }} />
          <Column header="Total cedido" body={(c) => <b>{c.simbolo} {formatearNumero(c.total)}</b>} style={{ textAlign: "right", width: 140 }} />
          <Column header="" body={(c) => <Button type="button" label="Revisar" icon="pi pi-check-square" size="small" severity="success" onClick={() => { setListaVisible(false); abrir(c); }} />} style={{ width: 120 }} />
        </DataTable>
      </Dialog>

      <Dialog header="Cesión de factoring" visible={Boolean(seleccionada)} style={{ width: "min(1000px, 97vw)" }} onHide={() => !procesando && setSeleccionada(null)} modal>
        {seleccionada && (
          <>
            <Message
              severity="info"
              style={{ width: "100%", justifyContent: "flex-start", marginBottom: 12 }}
              text={`${seleccionada.cedente} cedió al ${seleccionada.banco} (préstamo ${seleccionada.numeroPrestamo}) las facturas de abajo. Al aceptar se crea su factoring indirecto, la deuda pasa del proveedor al banco (D 421201 / H 421203, sin caja) y deberá pagar al banco en cada vencimiento.`}
            />
            <DataTable value={seleccionada.detalles} size="small" stripedRows showGridlines dataKey="id">
              <Column field="factura" header="Factura (cedente)" />
              <Column
                header="Su cuenta por pagar"
                body={(d) =>
                  d.cuentaPorPagarId ? (
                    <span><Tag severity="success" value="VINCULADA" /> {d.documentoPorPagar} · saldo {seleccionada.simbolo} {formatearNumero(d.saldoPorPagar)}</span>
                  ) : (
                    <Dropdown
                      value={vinculos[d.id] || null}
                      options={seleccionada.candidatas.map((x) => ({ label: `${x.documento} · saldo ${formatearNumero(x.saldoPendiente)}`, value: x.id }))}
                      onChange={(e) => setVinculos((prev) => ({ ...prev, [d.id]: e.value }))}
                      placeholder="Elija la factura de compra"
                      filter
                      showClear
                      style={{ width: "100%" }}
                      emptyMessage="No hay facturas de compra de esa empresa: regístrela en Compras"
                    />
                  )
                }
              />
              <Column header="Vence" body={(d) => formatearFecha(d.fechaVencimiento)} style={{ width: 100 }} />
              <Column header="Cedido al banco" body={(d) => <b>{seleccionada.simbolo} {formatearNumero(d.montoCedido)}</b>} style={{ textAlign: "right", width: 140 }} />
              <Column header="Queda con la cedente" body={(d) => (d.quedaConCedente === null ? "-" : `${seleccionada.simbolo} ${formatearNumero(d.quedaConCedente)}`)} style={{ textAlign: "right", width: 150 }} />
            </DataTable>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", margin: "12px 0" }}>
              <div style={{ width: 180 }}>
                <label style={etiqueta}>Fecha de la aceptación *</label>
                <Calendar value={fecha} onChange={(e) => setFecha(e.value)} dateFormat="dd/mm/yy" showIcon style={{ width: "100%" }} />
              </div>
              {Number(seleccionada.monedaId) !== 1 && (
                <div style={{ width: 150 }}>
                  <label style={etiqueta}>Tipo de cambio (venta) *</label>
                  <InputNumber value={tipoCambio} onValueChange={(e) => setTipoCambio(e.value)} minFractionDigits={3} maxFractionDigits={4} style={{ width: "100%" }} />
                </div>
              )}
            </div>
            {rechazando && (
              <div className="mb-3">
                <label style={etiqueta}>Motivo del rechazo * (lo verá {seleccionada.cedente})</label>
                <InputTextarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} style={{ width: "100%" }} />
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <Button type="button" label="Cancelar" icon="pi pi-times" severity="secondary" outlined onClick={() => setSeleccionada(null)} disabled={procesando} />
              {rechazando ? (
                <Button type="button" label="Confirmar rechazo" icon="pi pi-ban" severity="danger" onClick={rechazar} loading={procesando} />
              ) : (
                <Button type="button" label="Rechazar" icon="pi pi-ban" severity="danger" outlined onClick={() => setRechazando(true)} disabled={procesando} />
              )}
              {!rechazando && <Button type="button" label="Aceptar cesión" icon="pi pi-check" severity="success" onClick={aceptar} loading={procesando} />}
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
