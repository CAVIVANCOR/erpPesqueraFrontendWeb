// src/components/movimientoCaja/reversionOperacion/RevertirCruceDialog.jsx
// Reversión de un cobro de préstamo al personal por CRUCE (contra el sueldo o contra honorarios). El cruce no tiene movimiento de caja,
// por eso no pasa por RevertirOperacionDialog. Mismo criterio y mismos componentes visuales: primero se muestra TODO lo que se
// eliminará y se restaurará (plan de solo lectura del servidor) y luego se confirma con una casilla. Los pagos al banco se
// revierten por operación en el otro diálogo.
import React, { useEffect, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Toast } from "primereact/toast";
import { Tag } from "primereact/tag";
import { ProgressSpinner } from "primereact/progressspinner";
import { getPlanReversionCruce, revertirCobroCruceSueldo } from "../../../api/recursosHumanos/prestamoPersonal";
import { mensajeDeError } from "../../../utils/mensajeError";
import { formatearNumero, formatearFecha } from "../../../utils/utils";
import { EVENTO_OPERACION_REVERTIDA } from "./RevertirOperacionDialog";
import { BannerReversion, TarjetaCifra, BloqueColor, Cambio, CajaMensajes, PasosReversion, FilaHorizontal, PieReversion, estiloCasilla } from "./ComponentesReversion";

const RevertirCruceDialog = ({ visible, onHide, cobroId, onRevertida }) => {
  const toast = useRef(null);
  const [plan, setPlan] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [ejecutando, setEjecutando] = useState(false);
  const [errorPlan, setErrorPlan] = useState(null);
  const [entiendo, setEntiendo] = useState(false);

  useEffect(() => {
    if (!visible || !cobroId) return undefined;
    let activo = true;
    setPlan(null);
    setErrorPlan(null);
    setEntiendo(false);
    setCargando(true);
    getPlanReversionCruce(cobroId)
      .then((datos) => activo && setPlan(datos))
      .catch((error) => activo && setErrorPlan(mensajeDeError(error, "No se pudo consultar la reversión del cobro")))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [visible, cobroId]);

  const puedeEjecutar = Boolean(plan?.puedeRevertir) && entiendo && !ejecutando;
  const simbolo = plan?.simbolo || "";
  const bloqueado = Boolean(plan && plan.bloqueos.length > 0);
  const esHonorarios = plan?.tipoCobro === "CRUCE_HONORARIOS";

  const revertir = async () => {
    if (!puedeEjecutar) return;
    setEjecutando(true);
    try {
      const resultado = await revertirCobroCruceSueldo(cobroId);
      toast.current?.show({
        severity: "success",
        summary: "¡Cobro revertido!",
        detail: `Se revirtió el cobro por cruce del préstamo ${plan.prestamo}: ${resultado.cobrosRevertidos} cobro(s) y su asiento eliminados; las cuotas y las deudas vuelven a su saldo anterior.`,
        life: 7000,
      });
      window.dispatchEvent(new CustomEvent(EVENTO_OPERACION_REVERTIDA, { detail: resultado }));
      onRevertida?.(resultado);
      onHide?.();
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "No se pudo revertir", detail: mensajeDeError(error, "No se pudo revertir el cobro por cruce"), life: 10000 });
    } finally {
      setEjecutando(false);
    }
  };

  const footer = (
    <PieReversion
      casilla={
        <label style={estiloCasilla(plan?.puedeRevertir)}>
          <Checkbox inputId="entiendoCruce" checked={entiendo} onChange={(e) => setEntiendo(e.checked)} disabled={!plan?.puedeRevertir || ejecutando} />
          <span>Entiendo lo que se eliminará y se restaurará, y quiero revertir este cobro</span>
        </label>
      }
      botones={
        <>
          <Button label="Mejor no" icon="pi pi-times" severity="secondary" onClick={onHide} disabled={ejecutando} />
          <Button label="Sí, revertir cobro" icon="pi pi-undo" severity="danger" onClick={revertir} disabled={!puedeEjecutar} loading={ejecutando} />
        </>
      }
    />
  );

  return (
    <>
      <Toast ref={toast} />
      <Dialog
        visible={visible}
        onHide={ejecutando ? () => {} : onHide}
        header={plan ? `Revertir cobro por cruce · ${plan.prestamo}` : "Revertir cobro por cruce"}
        style={{ width: "95vw", maxWidth: "1200px" }}
        footer={footer}
        modal
        maximizable
      >
        {cargando && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, padding: 32 }}>
            <ProgressSpinner style={{ width: "46px", height: "46px", margin: 0 }} />
            <span style={{ color: "#607d8b" }}>🔍 Revisando el cobro y su asiento...</span>
          </div>
        )}
        {errorPlan && <Message severity="error" style={{ width: "100%" }} text={errorPlan} />}

        {plan && (
          <>
            <BannerReversion
              bloqueado={bloqueado}
              titulo={bloqueado ? "Este cobro todavía no se puede revertir" : `¡Vas a deshacer el cobro de ${plan.trabajador}!`}
              subtitulo={`${plan.empresa} · préstamo ${plan.prestamo} · cobro del ${formatearFecha(plan.fecha)} · ${esHonorarios ? "cruce contra honorarios" : "cruce contra el sueldo"}`}
            />

            {bloqueado && (
              <CajaMensajes emoji="🚧" titulo="Qué lo impide" color="rojo" mensajes={plan.bloqueos} pie="Resuelva lo indicado y vuelva a intentarlo." />
            )}

            <FilaHorizontal>
              <TarjetaCifra emoji="🧾" cifra={plan.cuotas.length} etiqueta="cobro(s) de cuota se eliminan" color="rojo" />
              <TarjetaCifra emoji="📒" cifra={plan.asiento ? 1 : 0} etiqueta="asiento contable se elimina" color="rojo" />
              <TarjetaCifra emoji="🔁" cifra={plan.cuotas.length} etiqueta="cuota(s) vuelven a deberse" color="verde" />
              <TarjetaCifra emoji={esHonorarios ? "📄" : "💼"} cifra={esHonorarios ? plan.recibos.length : plan.deudas.length} etiqueta={esHonorarios ? "recibo(s) por honorarios se restauran" : "deuda(s) de sueldos se restauran"} color="verde" />
            </FilaHorizontal>

            <PasosReversion
              pasos={[
                { emoji: "🗑️", titulo: "Se borra", detalle: "El cobro de la cuota y su asiento", color: "rojo" },
                { emoji: "🔁", titulo: "Se reabre", detalle: "La cuota vuelve a tener saldo por cobrar", color: "verde" },
                { emoji: esHonorarios ? "📄" : "💼", titulo: "Se devuelve", detalle: esHonorarios ? "El importe vuelve al recibo por honorarios" : "El importe vuelve a la deuda de sueldos", color: "azul" },
              ]}
            />

            <BloqueColor emoji="🗑️" titulo="SE ELIMINARÁ" descripcion="Un cruce no mueve caja: solo desaparecen el cobro y su asiento." color="rojo">
              {plan.asiento ? (
                <DataTable value={[plan.asiento]} size="small" stripedRows showGridlines header={<b>📒 Asiento del cruce</b>}>
                  <Column field="numeroAsiento" header="Asiento" style={{ width: "10rem", fontWeight: "bold" }} />
                  <Column field="glosa" header="Glosa" />
                  <Column header="Debe" body={(a) => `${simbolo} ${formatearNumero(a.totalDebe, 2)}`} align="right" alignHeader="right" style={{ width: "9rem" }} />
                  <Column header="Haber" body={(a) => `${simbolo} ${formatearNumero(a.totalHaber, 2)}`} align="right" alignHeader="right" style={{ width: "9rem" }} />
                  <Column header="Estado" body={(a) => <Tag value={a.estado} severity={a.estado === "PENDIENTE" ? "warning" : "danger"} />} align="center" alignHeader="center" style={{ width: "8rem" }} />
                </DataTable>
              ) : (
                <span>Este cobro no tiene asiento asociado.</span>
              )}
            </BloqueColor>

            <BloqueColor emoji="♻️" titulo="SE RESTAURARÁ" descripcion="Todo vuelve a como estaba antes del cobro." color="verde">
              <DataTable value={plan.cuotas} size="small" stripedRows showGridlines style={{ marginBottom: 8 }} header={<b>📅 Cuotas del préstamo</b>}>
                <Column header="Cuota" body={(c) => <b>Cuota {c.numeroCuota}</b>} />
                <Column header="Cobro que se anula" body={(c) => <Tag value={`${simbolo} ${formatearNumero(c.monto, 2)}`} severity="danger" />} align="right" alignHeader="right"  />
                <Column header="Saldo de la cuota" body={(c) => <Cambio antes={c.saldoAntes} despues={c.saldoDespues} simbolo={simbolo} />} align="right" alignHeader="right" />
              </DataTable>
              {plan.deudas.length > 0 && (
                <DataTable value={plan.deudas} size="small" stripedRows showGridlines style={{ marginBottom: 8 }} header={<b>💼 Deudas del trabajador</b>}>
                  <Column field="tipo" header="Deuda" />
                  <Column header="Importe cruzado" body={(d) => `${simbolo} ${formatearNumero(d.monto, 2)}`} align="right" alignHeader="right" />
                  <Column header="Saldo pendiente" body={(d) => <Cambio antes={d.saldoAntes} despues={d.saldoDespues} simbolo={simbolo} />} align="right" alignHeader="right" />
                </DataTable>
              )}
              {plan.recibos.length > 0 && (
                <DataTable value={plan.recibos} size="small" stripedRows showGridlines header={<b>📄 Recibos por honorarios</b>}>
                  <Column field="documento" header="Recibo" />
                  <Column header="Importe cruzado" body={(d) => `${simbolo} ${formatearNumero(d.monto, 2)}`} align="right" alignHeader="right" />
                  <Column header="Saldo pendiente" body={(d) => <Cambio antes={d.saldoAntes} despues={d.saldoDespues} simbolo={simbolo} />} align="right" alignHeader="right" />
                </DataTable>
              )}
            </BloqueColor>
          </>
        )}
      </Dialog>
    </>
  );
};

export default RevertirCruceDialog;
