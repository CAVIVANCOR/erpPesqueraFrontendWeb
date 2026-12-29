import React, { useEffect, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { Toast } from "primereact/toast";
import { ProgressSpinner } from "primereact/progressspinner";
import { obtenerPlanReversion, revertirOperacionCaja } from "../../../api/tesoreria/operaciones";
import { formatearNumero } from "../../../utils/utils";
import { BannerReversion, TarjetaCifra, BloqueColor, Cambio, CambioEstado, CajaMensajes, PasosReversion, FilaHorizontal, PieReversion, estiloCasilla } from "./ComponentesReversion";

export const EVENTO_OPERACION_REVERTIDA = "operacionCajaRevertida";

const ESTADOS = {
  100: "PENDIENTE", 101: "PAGO PARCIAL", 102: "PAGADO", 103: "VENCIDO",
  106: "PENDIENTE", 107: "PAGO PARCIAL", 108: "PAGADO", 109: "VENCIDO",
  114: "PENDIENTE", 115: "PAGO PARCIAL", 116: "PAGADO", 117: "VENCIDO",
  120: "PENDIENTE", 121: "PAGO PARCIAL", 122: "PAGADO", 123: "VENCIDO",
  126: "PENDIENTE", 127: "PAGADO",
  129: "PENDIENTE", 130: "PAGADO",
  132: "PENDIENTE", 133: "PAGADO",
};
const nombreEstado = (id) => ESTADOS[id] || `Estado ${id}`;
const mensajeError = (error) =>
  error?.response?.data?.error || error?.response?.data?.mensaje || error?.response?.data?.message || error?.message || "Error desconocido";

/**
 * Diálogo de reversión de una operación especializada de caja.
 * Muestra primero TODO lo que se eliminará y se restaurará (plan de solo lectura del servidor), con colores y frases claras
 * (rojo = se elimina, verde = se restaura, azul = saldos de cuentas), y pide confirmar con una casilla antes de revertir.
 * Identificación: movimientoId, o empresaId + correlativo.
 */
const RevertirOperacionDialog = ({ visible, onHide, movimientoId = null, empresaId = null, correlativo = null, onRevertida }) => {
  const toast = useRef(null);
  const [plan, setPlan] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [ejecutando, setEjecutando] = useState(false);
  const [errorPlan, setErrorPlan] = useState(null);
  const [entiendo, setEntiendo] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let activo = true;
    setPlan(null);
    setErrorPlan(null);
    setEntiendo(false);
    setCargando(true);
    obtenerPlanReversion(movimientoId ? { movimientoId } : { empresaId, correlativo })
      .then((datos) => activo && setPlan(datos))
      .catch((error) => activo && setErrorPlan(mensajeError(error)))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [visible, movimientoId, empresaId, correlativo]);

  const puedeEjecutar = !!plan?.puedeRevertir && entiendo && !ejecutando;

  const revertir = async () => {
    if (!puedeEjecutar) return;
    setEjecutando(true);
    try {
      const respuesta = await revertirOperacionCaja({
        movimientoId: movimientoId || undefined,
        empresaId: movimientoId ? undefined : empresaId,
        correlativo: movimientoId ? undefined : correlativo,
      });
      const resultado = respuesta.data;
      toast.current?.show({
        severity: "success",
        summary: "¡Operación revertida!",
        detail: `Operación #${resultado.correlativo}: ${resultado.movimientosEliminados} movimiento(s) y ${resultado.asientosEliminados} asiento(s) eliminados; ${resultado.deudasRestauradas} deuda(s) restaurada(s).`,
        life: 6000,
      });
      window.dispatchEvent(new CustomEvent(EVENTO_OPERACION_REVERTIDA, { detail: resultado }));
      onRevertida?.(resultado);
      onHide?.();
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "No se pudo revertir", detail: mensajeError(error), life: 10000 });
    } finally {
      setEjecutando(false);
    }
  };

  const footer = (
    <PieReversion
      casilla={
        <label style={estiloCasilla(plan?.puedeRevertir)}>
          <Checkbox inputId="entiendoReversion" checked={entiendo} onChange={(e) => setEntiendo(e.checked)} disabled={!plan?.puedeRevertir || ejecutando} />
          <span>Entiendo lo que se eliminará y se restaurará, y quiero revertir esta operación</span>
        </label>
      }
      botones={
        <>
          <Button label="Mejor no" icon="pi pi-times" severity="secondary" onClick={onHide} disabled={ejecutando} />
          <Button label="Sí, revertir operación" icon="pi pi-undo" severity="danger" onClick={revertir} disabled={!puedeEjecutar} loading={ejecutando} />
        </>
      }
    />
  );

  const nDeudas = plan ? plan.deudas.length + plan.impuestos.length : 0;
  const hayRestauraciones = plan && nDeudas + plan.prestamos.length + plan.asignaciones.length > 0;
  const bloqueado = Boolean(plan && plan.bloqueos.length > 0);

  const tablaCambios = (titulo, filas) => (
    <DataTable value={filas} size="small" stripedRows showGridlines style={{ marginBottom: 8 }} header={<b>{titulo}</b>}>
      <Column field="documento" header="Documento" />
      <Column field="tipo" header="Concepto" />
      <Column header="Pagado" body={(d) => <Cambio antes={d.pagadoAntes} despues={d.pagadoDespues} />} align="right" alignHeader="right" />
      <Column header="Saldo pendiente" body={(d) => <Cambio antes={d.saldoAntes} despues={d.saldoDespues} />} align="right" alignHeader="right" />
      <Column header="Estado" body={(d) => <CambioEstado antes={nombreEstado(d.estadoAntes)} despues={nombreEstado(d.estadoDespues)} />} align="center" alignHeader="center" />
    </DataTable>
  );

  return (
    <>
      <Toast ref={toast} />
      <Dialog
        visible={visible}
        onHide={ejecutando ? () => {} : onHide}
        header={`Revertir operación #${plan?.operacion?.correlativo ?? correlativo ?? ""}`}
        style={{ width: "95vw", maxWidth: "1250px" }}
        footer={footer}
        modal
        maximizable
      >
        {cargando && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, padding: 32 }}>
            <ProgressSpinner style={{ width: "46px", height: "46px", margin: 0 }} />
            <span style={{ color: "#607d8b" }}>🔍 Revisando todo lo que tocó esta operación...</span>
          </div>
        )}

        {errorPlan && <Message severity="error" style={{ width: "100%" }} text={errorPlan} />}

        {plan && (
          <>
            <BannerReversion
              bloqueado={bloqueado}
              titulo={bloqueado ? "Esta operación todavía no se puede revertir" : `¡Vas a deshacer la operación #${plan.operacion.correlativo}!`}
              subtitulo={`${plan.operacion.empresa} · ${plan.operacion.fecha ? new Date(plan.operacion.fecha).toLocaleDateString("es-PE") : ""}`}
            />

            {bloqueado && (
              <CajaMensajes
                emoji="🚧"
                titulo="Qué lo impide"
                color="rojo"
                mensajes={plan.bloqueos}
                pie="Resuelva lo indicado (por ejemplo, revierta primero lo posterior o anule el asiento) y vuelva a intentarlo."
              />
            )}

            <FilaHorizontal>
              <TarjetaCifra emoji="💸" cifra={plan.movimientos.length} etiqueta="movimientos de caja se eliminan" color="rojo" />
              <TarjetaCifra emoji="📒" cifra={plan.asientos.length} etiqueta="asientos contables se eliminan" color="rojo" />
              <TarjetaCifra emoji="♻️" cifra={nDeudas + plan.prestamos.length + plan.asignaciones.length} etiqueta="deudas, impuestos o préstamos se restauran" color="verde" />
              <TarjetaCifra emoji="🏦" cifra={plan.cuentas.length} etiqueta="cuentas con saldo recalculado" color="azul" />
            </FilaHorizontal>

            <PasosReversion
              pasos={[
                { emoji: "🗑️", titulo: "Se borra", detalle: "Los movimientos y asientos de la operación", color: "rojo" },
                { emoji: "♻️", titulo: "Se devuelve", detalle: "Cada deuda vuelve a su saldo anterior", color: "verde" },
                { emoji: "🧮", titulo: "Se recalcula", detalle: "Los saldos de las cuentas bancarias", color: "azul" },
              ]}
            />

            <BloqueColor emoji="🗑️" titulo="SE ELIMINARÁ" descripcion="Esto desaparece del sistema para siempre." color="rojo">
              <DataTable
                value={plan.movimientos}
                size="small"
                stripedRows
                showGridlines
                emptyMessage="Operación sin movimiento de caja (canje de facturas): solo se eliminan sus pagos de canje y asientos."
                header={<b>💸 Movimientos de caja</b>}
              >
                <Column field="id" header="Mov." style={{ width: "5rem" }} />
                <Column field="tipo" header="Tipo" body={(m) => <Tag value={m.tipo} severity="danger" />} />
                <Column field="empresa" header="Empresa" />
                <Column header="Monto" body={(m) => <b>{m.simbolo} {formatearNumero(m.monto, 2)}</b>} align="right" alignHeader="right" style={{ width: "10rem" }} />
                <Column field="descripcion" header="Descripción" />
              </DataTable>
              {plan.asientos.length > 0 && (
                <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <b>📒 Asientos contables:</b>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {plan.asientos.map((a) => (
                      <Tag key={a.numeroAsiento} value={a.numeroAsiento} severity="danger" icon="pi pi-book" />
                    ))}
                  </div>
                </div>
              )}
            </BloqueColor>

            {hayRestauraciones && (
              <BloqueColor emoji="♻️" titulo="SE RESTAURARÁ" descripcion="Lo que la operación había cancelado vuelve a quedar pendiente, tal como estaba antes." color="verde">
                {plan.deudas.length > 0 && tablaCambios("🧾 Deudas", plan.deudas)}
                {plan.impuestos.length > 0 && tablaCambios("🏛️ Impuestos (detracción, retención, percepción)", plan.impuestos)}
                {plan.prestamos.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 8 }}>
                    {plan.prestamos.map((p) => (
                      <div key={String(p.id)} style={{ padding: 8, borderRadius: 6, background: "#fff", border: "1px solid #c8e6c9" }}>
                        🤝 <b>{p.etiqueta || "Préstamo"} {p.numeroPrestamo}:</b> {p.accion}
                      </div>
                    ))}
                  </div>
                )}
                {plan.asignaciones.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {plan.asignaciones.map((a) => (
                      <div key={String(a.id)} style={{ padding: 8, borderRadius: 6, background: "#fff", border: "1px solid #c8e6c9" }}>
                        📦 <b>Asignación #{a.id}</b> ({formatearNumero(a.monto, 2)}) vuelve a "por entregar"
                      </div>
                    ))}
                  </div>
                )}
              </BloqueColor>
            )}

            {plan.cuentas.length > 0 && (
              <BloqueColor emoji="🏦" titulo="SALDOS DE LAS CUENTAS" descripcion="Los saldos bancarios se corrigen y se recalculan los registros posteriores." color="azul">
                <DataTable value={plan.cuentas} size="small" stripedRows showGridlines>
                  <Column field="cuenta" header="Cuenta" />
                  <Column header="Saldo" body={(c) => <Cambio antes={c.saldoAntes} despues={c.saldoDespues} simbolo={c.simbolo} />} align="right" alignHeader="right" />
                  <Column header="Registros posteriores a recalcular" body={(c) => <Tag value={c.posteriores} severity="info" />} align="center" alignHeader="center" style={{ width: "16rem" }} />
                </DataTable>
              </BloqueColor>
            )}

            {plan.avisos.length > 0 && <CajaMensajes emoji="💡" titulo="Tenga en cuenta" color="amarillo" mensajes={plan.avisos} />}
          </>
        )}
      </Dialog>
    </>
  );
};

export default RevertirOperacionDialog;
