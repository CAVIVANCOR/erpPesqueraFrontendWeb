// src/components/reportes/ReporteConciliacionCajaBancos.jsx
// Botón "Conciliar Caja/Bancos" de Movimientos de Caja: compara por cuenta el saldo de Tesorería con el de Contabilidad a una fecha y explica la diferencia con sus partidas
// (asientos sin movimiento de caja, movimientos sin asiento, importes distintos y saldo inicial). Se puede bajar a Excel.
import React, { useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Calendar } from "primereact/calendar";
import { Checkbox } from "primereact/checkbox";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import TemporaryExcelViewer from "../reports/TemporaryExcelViewer";
import { generarConciliacionCajaBancosExcel } from "./ConciliacionCajaBancosExcel";
import { getConciliacionCajaBancos } from "../../api/contabilidad/libroCajaBancos";
import { fechaCorta } from "./LibroCajaBancosPDF";
import { formatearNumero } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

const monto = (valor) => (valor === null || valor === undefined ? "" : formatearNumero(valor, 2));

// Bloque de una partida del detalle: título con su total y la tabla de partidas
function Partida({ titulo, ayuda, total, items, cantidad, columnas }) {
  if (!cantidad) return null;
  return (
    <div style={{ marginBottom: 12 }}>
      <b>{titulo}</b> <span style={{ color: "#607d8b" }}>({cantidad}; efecto en la diferencia: {monto(total)})</span>
      <div><small style={{ color: "#607d8b" }}>{ayuda}</small></div>
      <DataTable value={items} size="small" stripedRows style={{ marginTop: 4 }}>
        {columnas}
      </DataTable>
      {cantidad > items.length && <small>Se muestran las primeras {items.length}; el Excel trae el mismo detalle.</small>}
    </div>
  );
}

export default function ReporteConciliacionCajaBancos({ empresaId, toast, disabled = false, className = "p-button-info" }) {
  const [visible, setVisible] = useState(false);
  const [fecha, setFecha] = useState(new Date());
  const [incluirPendientes, setIncluirPendientes] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [expandidas, setExpandidas] = useState(null);
  const [verExcel, setVerExcel] = useState(false);

  const conciliar = async () => {
    if (!empresaId) {
      toast?.current?.show({ severity: "warn", summary: "Falta la empresa", detail: "Seleccione la empresa de la conciliación.", life: 6000 });
      return;
    }
    if (!fecha) {
      toast?.current?.show({ severity: "warn", summary: "Falta la fecha", detail: "Indique la fecha al cierre de la conciliación.", life: 6000 });
      return;
    }
    try {
      setCargando(true);
      setResultado(await getConciliacionCajaBancos({ empresaId, fechaHasta: fecha, incluirPendientes }));
      setExpandidas(null);
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudo conciliar caja y bancos", detail: mensajeDeError(error, "No se pudo conciliar caja y bancos"), life: 12000 });
    } finally {
      setCargando(false);
    }
  };

  const detalle = (c) => (
    <div style={{ padding: "0.5rem 1rem" }}>
      <Partida
        titulo="Asientos sin movimiento de caja"
        ayuda="Asientos de esta cuenta que no nacen de un movimiento de Tesorería (p. ej. desembolsos de préstamo): Contabilidad los tiene y Tesorería no."
        {...c.partidas.asientosSinMovimiento}
        columnas={[
          <Column key="a" field="numeroAsiento" header="Asiento" />,
          <Column key="f" header="Fecha" body={(x) => fechaCorta(x.fecha)} />,
          <Column key="d" field="descripcion" header="Descripción" style={{ maxWidth: 420 }} />,
          <Column key="o" header="Origen" body={(x) => `${x.origen} / ${x.estado}`} />,
          <Column key="i" header="Importe" body={(x) => monto(x.importe)} align="right" />,
        ]}
      />
      <Partida
        titulo="Movimientos de caja sin asiento"
        ayuda="Movimientos que Tesorería registró y que no tienen asiento en esta cuenta: revise si falta generar o aprobar su asiento."
        {...c.partidas.movimientosSinAsiento}
        columnas={[
          <Column key="m" header="Movimiento" body={(x) => `MC-${x.movimientoId}`} />,
          <Column key="f" header="Fecha" body={(x) => fechaCorta(x.fecha)} />,
          <Column key="d" field="descripcion" header="Descripción" style={{ maxWidth: 420 }} />,
          <Column key="i" header="Importe Tesorería" body={(x) => monto(x.importe)} align="right" />,
        ]}
      />
      <Partida
        titulo="Importes distintos"
        ayuda="El movimiento y su asiento no tienen el mismo importe en esta cuenta."
        {...c.partidas.importesDistintos}
        columnas={[
          <Column key="m" header="Movimiento" body={(x) => `MC-${x.movimientoId}`} />,
          <Column key="f" header="Fecha" body={(x) => fechaCorta(x.fecha)} />,
          <Column key="d" field="descripcion" header="Descripción" style={{ maxWidth: 420 }} />,
          <Column key="t" header="Tesorería" body={(x) => monto(x.importeTesoreria)} align="right" />,
          <Column key="c" header="Contabilidad" body={(x) => monto(x.importeContabilidad)} align="right" />,
          <Column key="x" header="Diferencia" body={(x) => monto(x.diferencia)} align="right" />,
        ]}
      />
      {Math.abs(c.partidas.saldoInicial.diferencia) > 0.01 && (
        <div style={{ marginBottom: 12 }}>
          <b>Saldo inicial:</b> Tesorería {monto(c.partidas.saldoInicial.tesoreria)} contra asientos de saldo inicial {monto(c.partidas.saldoInicial.contabilidad)} (diferencia {monto(c.partidas.saldoInicial.diferencia)}).
        </div>
      )}
      {Math.abs(c.noExplicado) > 0.01 && (
        <div style={{ color: "#c0392b" }}>
          <b>No explicado: {monto(c.noExplicado)}.</b> Hay un asiento o movimiento que el cruce no pudo emparejar; revise esta cuenta manualmente.
        </div>
      )}
    </div>
  );

  return (
    <>
      <Button
        label="Conciliar Caja/Bancos"
        icon="pi pi-sync"
        className={className}
        onClick={() => setVisible(true)}
        disabled={disabled}
        tooltip="Compara el saldo de Tesorería con el de Contabilidad por cuenta y explica las diferencias"
        tooltipOptions={{ position: "top" }}
        type="button"
      />
      <Dialog header="Conciliación Tesorería vs Contabilidad - Caja y Bancos" visible={visible} onHide={() => setVisible(false)} style={{ width: "1100px", maxWidth: "98vw" }} modal>
        <div style={{ display: "flex", gap: 16, alignItems: "end", flexWrap: "wrap", marginBottom: 12 }}>
          <div>
            <label htmlFor="fechaConciliacion" style={{ fontWeight: "bold", display: "block" }}>Al *</label>
            <Calendar id="fechaConciliacion" value={fecha} onChange={(e) => setFecha(e.value)} dateFormat="dd/mm/yy" showIcon />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Checkbox inputId="incluirPendientesConc" checked={incluirPendientes} onChange={(e) => setIncluirPendientes(e.checked)} />
            <label htmlFor="incluirPendientesConc">Incluir asientos pendientes (los aprobados siempre entran)</label>
          </div>
          <Button label="Conciliar" icon="pi pi-sync" onClick={conciliar} loading={cargando} />
          {resultado && <Button label="Excel" icon="pi pi-file-excel" className="p-button-success" onClick={() => setVerExcel(true)} />}
        </div>
        {resultado && (
          <>
            <div style={{ marginBottom: 8 }}>
              <Tag severity={resultado.resumen.conDiferencia ? "warning" : "success"} value={resultado.resumen.conDiferencia ? `${resultado.resumen.conDiferencia} de ${resultado.resumen.cuentas} cuentas con diferencia` : "Todas las cuentas cuadran"} />
              <small style={{ marginLeft: 8, color: "#607d8b" }}>Importes en la moneda de cada cuenta. Diferencia = Contabilidad - Tesorería.</small>
            </div>
            <DataTable value={resultado.cuentas} dataKey="codigo" size="small" stripedRows expandedRows={expandidas} onRowToggle={(e) => setExpandidas(e.data)} rowExpansionTemplate={detalle}>
              <Column expander style={{ width: "3rem" }} />
              <Column field="codigo" header="Cuenta" />
              <Column field="nombre" header="Denominación" />
              <Column field="moneda" header="Mon" />
              <Column header="Tesorería" body={(c) => monto(c.tesoreria)} align="right" />
              <Column header="Contabilidad" body={(c) => monto(c.contabilidad)} align="right" />
              <Column header="Diferencia" body={(c) => <b style={{ color: c.cuadra ? "#2e7d32" : "#c0392b" }}>{monto(c.diferencia)}</b>} align="right" />
              <Column header="Estado" body={(c) => <Tag severity={c.cuadra ? "success" : Math.abs(c.noExplicado) > 0.01 ? "danger" : "warning"} value={c.cuadra ? "CUADRA" : Math.abs(c.noExplicado) > 0.01 ? "SIN EXPLICAR" : "EXPLICADA"} />} />
            </DataTable>
          </>
        )}
      </Dialog>
      {verExcel && resultado && (
        <TemporaryExcelViewer
          visible={verExcel}
          onHide={() => setVerExcel(false)}
          data={resultado}
          generateExcel={generarConciliacionCajaBancosExcel}
          fileName={`ConciliacionCajaBancos_${resultado.empresa.ruc}_${fechaCorta(resultado.fechaHasta).replace(/\//g, "-")}.xlsx`}
          title="Conciliación Tesorería vs Contabilidad"
        />
      )}
    </>
  );
}
