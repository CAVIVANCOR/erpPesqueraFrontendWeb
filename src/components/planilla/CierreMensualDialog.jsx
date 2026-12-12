// src/components/planilla/CierreMensualDialog.jsx
/**
 * CIERRE MENSUAL DE PLANILLAS.
 *
 * Las planillas se pagan por periodicidad (quincena o mes), pero AFP/ONP, renta de 5ta, EsSalud y las provisiones se contabilizan
 * una sola vez al mes, consolidando las planillas aprobadas por gerencia cuya fecha fin cae en el mes (como PLAME y AFPnet).
 *
 * El diálogo muestra la vista previa (asiento y deudas tributarias que se generarían), los bloqueos que impiden cerrar (con su motivo
 * exacto) y permite contabilizar o revertir el cierre. Las deudas tributarias creadas se pagan en Tesorería Pendientes → Deudas tributarias.
 */
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { confirmDialog } from "primereact/confirmdialog";
import { getVistaPreviaCierre, contabilizarCierre, revertirCierre, cargarSaldosInicialesDesdeDeudas, getProvisiones } from "../../api/recursosHumanos/cierrePlanilla";
import { formatearFecha } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

const dinero = (valor) => Number(valor || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CierreMensualDialog({ visible, onHide, empresaId, toast, permisos = {} }) {
  const [mes, setMes] = useState(new Date());
  const [vista, setVista] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [provisiones, setProvisiones] = useState([]);

  /** Provisión acumulada de cada trabajador (saldos iniciales y meses cerrados) que respalda sus liquidaciones */
  const cargarProvisiones = async () => {
    try {
      setProvisiones(await getProvisiones({ empresaId }));
    } catch (error) {
      mostrarError(error, "No se pudieron cargar las provisiones acumuladas");
    }
  };

  const cargarSaldosIniciales = () =>
    confirmDialog({
      // La página de Planillas monta un único ConfirmDialog con este grupo; sin él la confirmación no se muestra y el botón parece no hacer nada
      group: "planilla",
      header: "Saldos iniciales de provisión",
      icon: "pi pi-question-circle",
      message: `Se cargarán como saldo inicial de provisión del ${mes.getFullYear()} las deudas iniciales de CTS y vacaciones de cada trabajador (los tipos "CTS EMPLEADOS" y "CTS POR PAGAR" se suman, igual que los de vacaciones). Las deudas no se modifican. Puede repetirlo: actualiza los montos. ¿Continuar?`,
      acceptLabel: "Cargar",
      rejectLabel: "Cancelar",
      accept: async () => {
        try {
          const r = await cargarSaldosInicialesDesdeDeudas({ empresaId, anio: mes.getFullYear() });
          toast.current?.show({ severity: "success", summary: "Saldos cargados", detail: `${r.cargados} saldo(s) de ${r.trabajadores} trabajador(es).`, life: 6000 });
          // El asiento del mes depende de los saldos de provisión (neteo de vacaciones): se recalcula la vista previa para que ya los use
          await Promise.all([cargarProvisiones(), cargarVista()]);
        } catch (error) {
          mostrarError(error, "No se pudieron cargar los saldos iniciales de provisión");
        }
      },
    });

  const mostrarError = (error, accion) =>
    toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 10000 });

  const cargarVista = async () => {
    if (!empresaId || !mes) return;
    setCargando(true);
    try {
      setVista(await getVistaPreviaCierre({ empresaId, anio: mes.getFullYear(), mes: mes.getMonth() + 1 }));
    } catch (error) {
      setVista(null);
      mostrarError(error, "No se pudo calcular la vista previa del cierre mensual");
    } finally {
      setCargando(false);
    }
  };

  // La vista previa se recalcula al abrir y al cambiar empresa o mes
  useEffect(() => {
    if (visible) cargarVista();
  }, [visible, empresaId, mes]);

  useEffect(() => {
    if (visible && empresaId) cargarProvisiones();
  }, [visible, empresaId]);

  const contabilizar = () =>
    confirmDialog({
      group: "planilla",
      header: "Contabilizar el mes",
      icon: "pi pi-exclamation-triangle",
      message: `Se creará el asiento consolidado de planillas, ${vista.provisiones?.asientos?.length || 0} asiento(s) de provisión, ${vista.destinos?.filter((d) => d.lineas.length > 0).length || 0} asiento(s) de destino por trabajador y ${vista.deudas.length} deuda(s) tributaria(s) de ${String(vista.mes).padStart(2, "0")}/${vista.anio}. ¿Continuar?`,
      acceptLabel: "Contabilizar",
      rejectLabel: "Cancelar",
      accept: async () => {
        setCargando(true);
        try {
          await contabilizarCierre({ empresaId, anio: vista.anio, mes: vista.mes });
          toast.current?.show({ severity: "success", summary: "Mes cerrado", detail: "Se generaron el asiento y las deudas tributarias. Páguelas en Tesorería Pendientes → Deudas tributarias.", life: 8000 });
          await cargarVista();
        } catch (error) {
          mostrarError(error, "No se pudo cerrar el mes");
        } finally {
          setCargando(false);
        }
      },
    });

  const revertir = () =>
    confirmDialog({
      group: "planilla",
      header: "Revertir el cierre",
      icon: "pi pi-exclamation-triangle",
      message: "Se eliminarán las deudas tributarias y el asiento del cierre, y las planillas del mes quedarán libres. ¿Continuar?",
      acceptLabel: "Revertir",
      acceptClassName: "p-button-danger",
      rejectLabel: "Cancelar",
      accept: async () => {
        setCargando(true);
        try {
          await revertirCierre(vista.cierre.id);
          toast.current?.show({ severity: "success", summary: "Cierre revertido", detail: "El mes quedó sin cerrar.", life: 6000 });
          await cargarVista();
        } catch (error) {
          mostrarError(error, "No se pudo revertir el cierre");
        } finally {
          setCargando(false);
        }
      },
    });

  /** Exporta a Excel lo mismo que muestra el diálogo (vista previa del mes y provisiones acumuladas) */
  const exportarExcel = async () => {
    try {
      const { generarCierreMensualExcel } = await import("./reports/generarCierreMensualExcel");
      const blob = await generarCierreMensualExcel(vista, provisiones);
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = `Cierre_mensual_planillas_${vista.anio}-${String(vista.mes).padStart(2, "0")}.xlsx`;
      document.body.appendChild(enlace);
      enlace.click();
      document.body.removeChild(enlace);
      URL.revokeObjectURL(url);
    } catch (error) {
      mostrarError(error, "No se pudo exportar el cierre mensual a Excel");
    }
  };

  return (
    <Dialog header="Cierre mensual de planillas" visible={visible} style={{ width: "950px" }} onHide={onHide} modal>
      <div style={{ display: "flex", gap: 12, alignItems: "end", marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontWeight: "bold", display: "block", marginBottom: 5 }}>Mes a cerrar (según la fecha fin de las planillas)</label>
          <Calendar value={mes} onChange={(e) => e.value && setMes(e.value)} view="month" dateFormat="mm/yy" showIcon style={{ width: "100%" }} />
        </div>
        <Button icon="pi pi-refresh" className="p-button-outlined p-button-info" onClick={cargarVista} loading={cargando} tooltip="Recalcular" />
      </div>

      {!empresaId && <Message severity="warn" text="Seleccione una empresa en la lista de planillas." style={{ width: "100%" }} />}

      {vista && (
        <>
          <div style={{ marginBottom: 10 }}>
            <strong>Planillas del mes:</strong>{" "}
            {vista.planillas.length === 0 ? "ninguna" : vista.planillas.map((p) => (
              <Tag key={p.id} value={p.descripcion} severity={p.estadoId === 149 ? "success" : "warning"} style={{ marginRight: 6 }} />
            ))}
          </div>

          {vista.bloqueos.map((bloqueo) => (
            <Message key={bloqueo} severity="warn" text={bloqueo} style={{ width: "100%", marginBottom: 6, justifyContent: "flex-start" }} />
          ))}

          <h4 style={{ margin: "12px 0 6px" }}>Asiento consolidado del mes</h4>
          <DataTable value={vista.lineas} size="small" emptyMessage="Sin líneas para contabilizar" stripedRows>
            <Column field="codigoCuenta" header="Cuenta" style={{ width: 110 }} />
            <Column field="nombreCuenta" header="Descripción" />
            <Column header="Debe" body={(l) => (l.debe ? dinero(l.debe) : "")} style={{ textAlign: "right", width: 130 }} />
            <Column header="Haber" body={(l) => (l.haber ? dinero(l.haber) : "")} style={{ textAlign: "right", width: 130 }} />
          </DataTable>
          <div style={{ textAlign: "right", fontWeight: "bold", marginTop: 4 }}>Debe {dinero(vista.totalDebe)} | Haber {dinero(vista.totalHaber)}</div>

          {(vista.provisiones?.asientos || []).map((asiento) => (
            <div key={asiento.clave}>
              <h4 style={{ margin: "12px 0 6px" }}>Asiento independiente: {asiento.glosa}</h4>
              <DataTable value={asiento.lineas} size="small" stripedRows>
                <Column field="codigoCuenta" header="Cuenta" style={{ width: 110 }} />
                <Column field="nombreCuenta" header="Descripción" />
                <Column header="Debe" body={(l) => (l.debe ? dinero(l.debe) : "")} style={{ textAlign: "right", width: 130 }} />
                <Column header="Haber" body={(l) => (l.haber ? dinero(l.haber) : "")} style={{ textAlign: "right", width: 130 }} />
              </DataTable>
            </div>
          ))}

          {(vista.destinos || []).filter((d) => d.lineas.length > 0).map((destino) => (
            <div key={destino.clave}>
              <h4 style={{ margin: "12px 0 6px" }}>Asiento independiente: {destino.glosa} (destino por trabajador, según su centro de costo)</h4>
              <DataTable value={destino.lineas} size="small" stripedRows showGridlines removableSort paginator rows={10} rowsPerPageOptions={[10, 25, 50, 100]}>
                <Column field="trabajador" header="Trabajador" sortable />
                <Column field="centroCosto" header="Centro de costo" sortable style={{ width: 200 }} />
                <Column field="codigoCuenta" header="Cuenta" sortable style={{ width: 110 }} />
                <Column field="nombreCuenta" header="Descripción" />
                <Column header="Debe" body={(l) => (l.debe ? dinero(l.debe) : "")} style={{ textAlign: "right", width: 130 }} />
                <Column header="Haber" body={(l) => (l.haber ? dinero(l.haber) : "")} style={{ textAlign: "right", width: 130 }} />
              </DataTable>
              <div style={{ textAlign: "right", fontWeight: "bold", marginTop: 4 }}>Debe {dinero(destino.totalDebe)} | Haber {dinero(destino.totalHaber)}</div>
            </div>
          ))}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "12px 0 6px" }}>
            <h4 style={{ margin: 0 }}>Provisiones acumuladas por trabajador (respaldan las liquidaciones)</h4>
            <Button label="Cargar saldos iniciales desde deudas" icon="pi pi-download" size="small" outlined onClick={cargarSaldosIniciales} disabled={!permisos.puedeCrear} tooltip={!permisos.puedeCrear ? "No tiene permiso para cargar los saldos iniciales" : "Carga como saldo inicial las deudas iniciales de CTS y vacaciones de cada trabajador"} />
          </div>
          <DataTable value={provisiones} size="small" emptyMessage="Sin provisiones: cargue los saldos iniciales o cierre un mes" stripedRows paginator rows={10}>
            <Column field="trabajador" header="Trabajador" sortable />
            <Column header="Gratificación" body={(p) => dinero(p.GRATIFICACION)} style={{ textAlign: "right", width: 120 }} />
            <Column header="Bonificación" body={(p) => dinero(p.BONIFICACION)} style={{ textAlign: "right", width: 120 }} />
            <Column header="CTS" body={(p) => dinero(p.CTS)} style={{ textAlign: "right", width: 120 }} />
            <Column header="Vacaciones" body={(p) => dinero(p.VACACIONES)} style={{ textAlign: "right", width: 120 }} />
          </DataTable>

          <h4 style={{ margin: "12px 0 6px" }}>Deudas tributarias que se generan (se pagan en Tesorería)</h4>
          <DataTable value={vista.deudas} size="small" emptyMessage="Sin deudas tributarias" stripedRows>
            <Column field="tipo" header="Tipo de deuda" />
            <Column field="codigoCuenta" header="Cuenta" style={{ width: 110 }} />
            <Column header="Monto" body={(d) => dinero(d.monto)} style={{ textAlign: "right", width: 130 }} />
            <Column header="Vencimiento" body={(d) => (d.fechaVencimiento ? formatearFecha(d.fechaVencimiento) : "Falta vencimiento")} style={{ width: 140 }} />
          </DataTable>
        </>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
        <Button label="Exportar a Excel" icon="pi pi-file-excel" severity="success" outlined onClick={exportarExcel} disabled={!vista} tooltip="Exporta toda la información mostrada en este diálogo" />
        <Button label="Cerrar" icon="pi pi-times" className="p-button-text" onClick={onHide} />
        {vista?.cierre && <Button label="Revertir el cierre" icon="pi pi-undo" severity="danger" outlined onClick={revertir} loading={cargando} disabled={!permisos.puedeEliminar} tooltip={!permisos.puedeEliminar ? "No tiene permiso para revertir el cierre" : undefined} />}
        <Button label="Contabilizar el mes" icon="pi pi-check" severity="success" onClick={contabilizar} disabled={!vista?.puedeContabilizar || !permisos.puedeCrear} loading={cargando} tooltip={!permisos.puedeCrear ? "No tiene permiso para contabilizar el mes" : undefined} />
      </div>
    </Dialog>
  );
}
