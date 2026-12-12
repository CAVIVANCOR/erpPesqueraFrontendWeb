// src/components/prestamoPersonal/ConfirmacionPrestamoPersonalDialog.jsx
// Confirmación de una operación de un préstamo al personal (desembolso o cobro de cuotas). Mismo criterio y mismos componentes que
// ConfirmacionPrestamoEntidadDialog / ConfirmacionOperacionPrestamoDialog: número de operación, movimientos de caja con sus saldos,
// asientos generados (con visor del asiento y voucher contable) y botón para revertir la operación.
// El cobro por cruce (contra el sueldo o los honorarios) no mueve caja: solo muestra el préstamo, las cuotas y los asientos.
import React, { useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Panel } from "primereact/panel";
import { Tag } from "primereact/tag";
import { Message } from "primereact/message";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import PDFViewerV2 from "../pdf/PDFViewerV2";
import AsientoContableViewer from "../common/AsientoContableViewer";
import BotonRevertirOperacion from "../movimientoCaja/reversionOperacion/BotonRevertirOperacion";
import RevertirCruceDialog from "../movimientoCaja/reversionOperacion/RevertirCruceDialog";
import { formatearNumero, formatearFecha } from "../../utils/utils";

const ETIQUETA_COBRO = {
  CRUCE_SUELDO: "Cruce contra el sueldo (sin caja)",
  CRUCE_HONORARIOS: "Cruce contra el recibo por honorarios (sin caja)",
  PAGO_BANCO: "Pago al banco (ingreso de caja)",
};

/**
 * @param {Object} resultado - `data` devuelto por el backend (operacion = DESEMBOLSO | COBRO)
 */
export default function ConfirmacionPrestamoPersonalDialog({ visible, onHide, resultado }) {
  const [voucherVisible, setVoucherVisible] = useState(false);
  const [voucherPdfUrl, setVoucherPdfUrl] = useState(null);
  const [asientoVisible, setAsientoVisible] = useState(false);
  const [asientoSeleccionado, setAsientoSeleccionado] = useState(null);
  const [revertirCruceVisible, setRevertirCruceVisible] = useState(false);

  if (!resultado) return null;

  const esDesembolso = resultado.operacion === "DESEMBOLSO";
  const accion = esDesembolso ? "Desembolso" : "Cobro de cuotas";
  const prestamo = resultado.prestamo || {};
  const simbolo = prestamo.simbolo || "";
  const sinCaja = !resultado.movimientoPrincipalId;
  const montoOperacion = esDesembolso ? prestamo.montoPrestamo : resultado.monto;

  const renderHeader = () => (
    <div className="text-center mb-4">
      <i className="pi pi-check-circle text-green-500" style={{ fontSize: "4rem" }}></i>
      <h3 className="mt-3 mb-2">{`¡${accion} de Préstamo al Personal Registrado Exitosamente!`}</h3>
      <div className="text-xl">
        {resultado.correlativo ? (
          <Tag value={`Operación #${resultado.correlativo}`} severity="success" style={{ fontSize: "1.2rem", padding: "0.5rem 1rem" }} />
        ) : (
          <Tag value={ETIQUETA_COBRO[resultado.tipoCobro] || "Sin movimiento de caja"} severity="info" style={{ fontSize: "1rem", padding: "0.5rem 1rem" }} />
        )}
      </div>
      <div className="mt-2 text-sm">
        Préstamo <b>{prestamo.numeroPrestamo}</b> - {prestamo.trabajador}
        {prestamo.esLocador && <Tag value="LOCADOR" severity="warning" style={{ marginLeft: 8, fontSize: "0.7rem" }} />}
        {prestamo.esGerencial && <Tag value="GERENCIAL" severity="danger" style={{ marginLeft: 8, fontSize: "0.7rem" }} />}
      </div>
    </div>
  );

  const renderPrestamo = () => (
    <Panel header="🤝 Préstamo" className="mb-3">
      <DataTable value={[prestamo]} showGridlines size="small" className="p-datatable-sm">
        <Column field="numeroPrestamo" header="Préstamo" style={{ fontWeight: "bold" }} />
        <Column field="trabajador" header="Trabajador" />
        <Column header="Monto del Préstamo" body={(p) => `${simbolo} ${formatearNumero(p.montoPrestamo)}`} style={{ textAlign: "right" }} />
        <Column header={esDesembolso ? "Monto desembolsado" : "Monto cobrado"} body={() => <b>{simbolo} {formatearNumero(montoOperacion)}</b>} style={{ textAlign: "right" }} />
        <Column header="Saldo Pendiente" body={(p) => `${simbolo} ${formatearNumero(p.saldoPendiente)}`} style={{ textAlign: "right" }} />
        <Column header="Estado" body={() => <Tag value={resultado.prestamoCancelado ? "CANCELADO" : "DESEMBOLSADO"} severity={resultado.prestamoCancelado ? "success" : "info"} />} />
      </DataTable>
    </Panel>
  );

  const renderCuotas = () => {
    if (!Array.isArray(resultado.cuotasCobradas) || resultado.cuotasCobradas.length === 0) return null;
    return (
      <Panel header="📅 Cuotas cobradas" className="mb-3">
        <DataTable value={resultado.cuotasCobradas} showGridlines size="small" className="p-datatable-sm">
          <Column header="Cuota" body={(c) => <b>Cuota {c.numeroCuota}</b>} />
          <Column header="Vencimiento" body={(c) => formatearFecha(c.vencimiento)} />
          <Column header="Monto cobrado" body={(c) => <b>{simbolo} {formatearNumero(c.monto)}</b>} style={{ textAlign: "right" }} />
        </DataTable>
      </Panel>
    );
  };

  const renderMovimientos = () => {
    if (sinCaja) {
      return (
        <Message
          severity="info"
          className="mb-3"
          style={{ width: "100%", justifyContent: "flex-start" }}
          text="Esta operación no generó movimientos de caja: es un cruce. Reduce lo que la empresa le debe al trabajador (sueldos o honorarios) y Caja le pagará solo el neto."
        />
      );
    }
    if (!resultado.movimientos || !resultado.saldosCuentaCorriente) return null;
    const saldosMap = {};
    resultado.saldosCuentaCorriente.forEach((saldo) => {
      saldosMap[saldo.tipo] = saldo;
    });
    // Convención del backend: el movimiento principal guarda la cuenta en cuentaCorrienteDestino; ITF y comisión, en cuentaCorrienteOrigen
    const tipoPrincipal = resultado.esIngreso ? "Ingreso" : "Egreso";
    const definiciones = [
      { tipo: tipoPrincipal, clave: "principal", campoCuenta: "cuentaCorrienteDestino" },
      { tipo: "ITF", clave: "itf", campoCuenta: "cuentaCorrienteOrigen" },
      { tipo: "Comisión", clave: "comision", campoCuenta: "cuentaCorrienteOrigen" },
    ];
    const movimientos = definiciones
      .filter((def) => resultado.movimientos[def.clave])
      .map((def) => {
        const mov = resultado.movimientos[def.clave];
        const saldo = saldosMap[def.tipo] || {};
        return {
          tipo: def.tipo,
          id: mov.id,
          monto: mov.monto,
          moneda: mov.moneda,
          saldoAnterior: saldo.saldoAnterior || 0,
          ingresos: saldo.ingresos || 0,
          egresos: saldo.egresos || 0,
          saldoActual: saldo.saldoActual || 0,
          cuentaObj: mov[def.campoCuenta] || mov.cuentaCorrienteOrigen || mov.cuentaCorrienteDestino,
        };
      });
    if (movimientos.length === 0) return null;

    return (
      <Panel header="📋 Movimientos de Caja y Saldos" className="mb-3">
        <DataTable value={movimientos} showGridlines size="small" className="p-datatable-sm">
          <Column field="tipo" header="Tipo" style={{ width: "12%", fontWeight: "bold" }} />
          <Column
            header="Cuenta"
            body={(rowData) => {
              const cuenta = rowData.cuentaObj;
              if (!cuenta) return <span style={{ color: "#999" }}>N/A</span>;
              return (
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <div style={{ fontWeight: "bold" }}>{cuenta.banco?.nombre || "N/A"}</div>
                  <div style={{ fontSize: "0.85rem", color: "#666" }}>{cuenta.numeroCuenta}</div>
                </div>
              );
            }}
            style={{ width: "22%" }}
          />
          <Column header="Monto" body={(r) => <span style={{ fontWeight: "bold" }}>{r.moneda?.simbolo} {formatearNumero(r.monto || 0, 2)}</span>} style={{ width: "13%", textAlign: "right" }} />
          <Column header="Saldo Anterior" body={(r) => `${r.moneda?.simbolo} ${formatearNumero(r.saldoAnterior, 2)}`} style={{ width: "14%", textAlign: "right" }} />
          <Column header="Ingresos" body={(r) => <span style={{ color: "#28a745", fontWeight: "bold" }}>+{r.moneda?.simbolo} {formatearNumero(r.ingresos, 2)}</span>} style={{ width: "13%", textAlign: "right" }} />
          <Column header="Egresos" body={(r) => <span style={{ color: "#dc3545", fontWeight: "bold" }}>-{r.moneda?.simbolo} {formatearNumero(r.egresos, 2)}</span>} style={{ width: "13%", textAlign: "right" }} />
          <Column header="Saldo Actual" body={(r) => <span style={{ fontWeight: "bold", color: "#1976D2" }}>{r.moneda?.simbolo} {formatearNumero(r.saldoActual, 2)}</span>} style={{ width: "13%", textAlign: "right" }} />
        </DataTable>
      </Panel>
    );
  };

  const renderAsientos = () => {
    const asientos = resultado.asientosContablesDetalle || resultado.asientosContables;
    if (!Array.isArray(asientos) || asientos.length === 0) return null;

    const asientosConTipo = asientos.map((asiento) => {
      const procesoId = Number(asiento.procesoOrigenId);
      let tipo = accion;
      if (resultado.movimientoITFId && procesoId === Number(resultado.movimientoITFId)) tipo = "ITF";
      else if (resultado.movimientoComisionId && procesoId === Number(resultado.movimientoComisionId)) tipo = "Comisión";
      else if (sinCaja) tipo = ETIQUETA_COBRO[resultado.tipoCobro] ? "Cruce" : accion;
      return { ...asiento, tipo };
    });

    return (
      <Panel header="📊 Asientos Contables Generados" className="mb-3">
        <DataTable value={asientosConTipo} showGridlines size="small" className="p-datatable-sm">
          <Column field="tipo" header="Tipo" style={{ width: "16%", fontWeight: "bold" }} />
          <Column field="id" header="ID Asiento" style={{ width: "8%" }} />
          <Column field="numeroAsiento" header="Nº Asiento" style={{ width: "16%", fontWeight: "bold", color: "#1976D2" }} />
          <Column header="Debe" body={(r) => <span style={{ fontWeight: "bold" }}>{r.moneda?.simbolo || simbolo} {formatearNumero(r.totalDebe || 0, 2)}</span>} style={{ width: "13%", textAlign: "right" }} />
          <Column header="Haber" body={(r) => <span style={{ fontWeight: "bold" }}>{r.moneda?.simbolo || simbolo} {formatearNumero(r.totalHaber || 0, 2)}</span>} style={{ width: "13%", textAlign: "right" }} />
          <Column
            header="Acciones"
            body={(rowData) => (
              <div className="flex gap-2 justify-content-center">
                <Button
                  icon="pi pi-file-pdf"
                  label="Ver Asiento"
                  size="small"
                  severity="success"
                  outlined
                  onClick={() => {
                    setAsientoSeleccionado(rowData);
                    setAsientoVisible(true);
                  }}
                />
                {!sinCaja && (
                  <Button
                    icon="pi pi-file-pdf"
                    label="Voucher Contable"
                    className="p-button-help p-button-sm"
                    onClick={() => {
                      setVoucherPdfUrl(`/api/movimientos-caja/${rowData.procesoOrigenId}/generar-voucher-contable`);
                      setVoucherVisible(true);
                    }}
                  />
                )}
              </div>
            )}
            style={{ width: "34%" }}
          />
        </DataTable>
      </Panel>
    );
  };

  return (
    <>
      <Dialog
        visible={visible}
        onHide={onHide}
        header={`Confirmación de ${accion} de Préstamo al Personal`}
        style={{ width: "90vw", maxWidth: "1200px" }}
        footer={
          <div className="flex justify-content-end gap-2">
            <BotonRevertirOperacion resultado={resultado} onRevertida={onHide} />
            {/* El cruce no mueve caja: se revierte con su propio diálogo (cobro y asiento) */}
            {sinCaja && resultado.cobros?.length > 0 && (
              <Button label="Revertir este cobro" icon="pi pi-undo" severity="danger" outlined onClick={() => setRevertirCruceVisible(true)} />
            )}
            <Button label="Cerrar" icon="pi pi-times" onClick={onHide} severity="secondary" />
          </div>
        }
        modal
        maximizable
      >
        {renderHeader()}
        {renderPrestamo()}
        {renderCuotas()}
        {renderMovimientos()}
        {renderAsientos()}
      </Dialog>

      <RevertirCruceDialog visible={revertirCruceVisible} onHide={() => setRevertirCruceVisible(false)} cobroId={resultado.cobros?.[0]?.id} onRevertida={onHide} />

      <Dialog
        visible={asientoVisible}
        onHide={() => {
          setAsientoVisible(false);
          setAsientoSeleccionado(null);
        }}
        header={`📊 Voucher Asiento Contable - ${asientoSeleccionado?.numeroAsiento || ""}`}
        style={{ width: "90vw", maxWidth: "1200px" }}
        modal
        maximizable
      >
        {asientoSeleccionado && <AsientoContableViewer asientoContableId={asientoSeleccionado.id} showHeader={true} />}
      </Dialog>

      <Dialog
        visible={voucherVisible}
        onHide={() => {
          setVoucherVisible(false);
          setVoucherPdfUrl(null);
        }}
        header="📄 Voucher Contable"
        style={{ width: "90vw", maxWidth: "1200px" }}
        modal
        maximizable
      >
        {voucherPdfUrl && <PDFViewerV2 pdfUrl={voucherPdfUrl} height="70vh" />}
      </Dialog>
    </>
  );
}
