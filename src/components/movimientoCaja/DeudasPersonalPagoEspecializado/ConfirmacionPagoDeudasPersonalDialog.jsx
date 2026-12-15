// src/components/movimientoCaja/DeudasPersonalPagoEspecializado/ConfirmacionPagoDeudasPersonalDialog.jsx
import React, { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Panel } from "primereact/panel";
import { Tag } from "primereact/tag";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import PDFViewerV2 from "../../pdf/PDFViewerV2";
import AsientoContableViewer from "../../common/AsientoContableViewer";
import * as XLSX from "xlsx";
import { formatearNumero } from "../../../utils/utils";
import { agruparDistribucionPorTrabajador } from "../../../utils/agruparDeudasPorTrabajador";
import { sincronizarAdjuntosPagoDeudaPersonal } from "../../../api/tesoreria/pagoDeudaPersonal";
import PdfComprobanteEntidadRecaudadoraCard from "./PdfComprobanteEntidadRecaudadoraCard";

import BotonRevertirOperacion from "../../movimientoCaja/reversionOperacion/BotonRevertirOperacion";
/**
 * ════════════════════════════════════════════════════════════
 * CONFIRMACIÓN DEL PAGO MÚLTIPLE DE DEUDAS CON PERSONAL
 * ════════════════════════════════════════════════════════════
 *
 * Basado en ConfirmacionEntregaFondosDialog. Muestra:
 * - Correlativo de la operación
 * - Deudas pagadas y cómo se repartió el pago (proporcional al saldo)
 * - Movimientos de caja creados (egreso consolidado, ITF, comisión) con sus saldos
 * - Asientos contables generados
 *
 * Props:
 * - resultadoPago: `data` devuelto por el backend
 * - simbolo: símbolo de la moneda de las deudas (para el reparto)
 */
export default function ConfirmacionPagoDeudasPersonalDialog({
  visible,
  onHide,
  resultadoPago,
  simbolo = "",
}) {
  const [showVoucherDialog, setShowVoucherDialog] = useState(false);
  // Filas de trabajador desplegadas (por defecto plegadas: la cajera solo ve el neto de cada uno)
  const [trabajadoresExpandidos, setTrabajadoresExpandidos] = useState(null);
  const [voucherPdfUrl, setVoucherPdfUrl] = useState(null);
  const [voucherAsientoVisible, setVoucherAsientoVisible] = useState(false);
  const [asientoSeleccionado, setAsientoSeleccionado] = useState(null);

  // El comprobante de la entidad recaudadora se guarda en el primer pago de la operación
  const pagoId = resultadoPago?.distribucion?.[0]?.pagoId;
  const {
    control,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({ defaultValues: { urlComprobanteOperacion: null } });

  // Al subir o eliminar el comprobante se copia a los demás pagos de la operación.
  // El primer render se omite: aún no hay cambio del usuario.
  const urlComprobante = watch("urlComprobanteOperacion");
  const omitirPrimerRender = useRef(true);
  useEffect(() => {
    if (omitirPrimerRender.current) {
      omitirPrimerRender.current = false;
      return;
    }
    if (!pagoId) return;
    sincronizarAdjuntosPagoDeudaPersonal(pagoId).catch((error) =>
      console.error("Error al sincronizar el comprobante con los pagos de la operación:", error),
    );
  }, [urlComprobante]);

  const handleVerVoucher = (asiento) => {
    setVoucherPdfUrl(`/api/movimientos-caja/${asiento.procesoOrigenId}/generar-voucher-contable`);
    setShowVoucherDialog(true);
  };

  const renderHeader = () => (
    <div className="text-center mb-4">
      <i className="pi pi-check-circle text-green-500" style={{ fontSize: "4rem" }}></i>
      <h3 className="mt-3 mb-2">¡Pago de Deudas del Personal Procesado Exitosamente!</h3>
      <div className="text-xl">
        <Tag
          value={`Operación #${resultadoPago.correlativo}`}
          severity="success"
          style={{ fontSize: "1.2rem", padding: "0.5rem 1rem" }}
        />
      </div>
    </div>
  );

  // Reparto del pago entre las deudas seleccionadas
  const renderDistribucion = () => {
    const distribucion = resultadoPago?.distribucion;
    if (!Array.isArray(distribucion) || distribucion.length === 0) return null;

    const total = distribucion.reduce((acc, d) => acc + Number(d.montoAplicado || 0), 0);
    const ajuste = Number(resultadoPago?.resumen?.ajusteRedondeo || 0);
    const otros = resultadoPago?.resumen?.otrosConceptos || [];
    // Una línea por trabajador con su neto; cada rubro (deuda) se despliega con el expansor
    const porTrabajador = agruparDistribucionPorTrabajador(distribucion);

    return (
      <Panel header="👥 Deudas Pagadas" className="mb-3">
        <DataTable
          value={porTrabajador}
          dataKey="clave"
          expandedRows={trabajadoresExpandidos}
          onRowToggle={(e) => setTrabajadoresExpandidos(e.data)}
          rowExpansionTemplate={(trabajador) => (
            <DataTable value={trabajador.detalle} size="small" showGridlines className="p-datatable-sm">
              <Column field="tipoDeuda" header="Rubro" />
              <Column header="Monto Aplicado" body={(row) => `${simbolo} ${formatearNumero(row.montoAplicado)}`} style={{ textAlign: "right" }} />
              <Column header="Nuevo Saldo" body={(row) => `${simbolo} ${formatearNumero(row.nuevoSaldo)}`} style={{ textAlign: "right" }} />
            </DataTable>
          )}
          showGridlines
          size="small"
          className="p-datatable-sm"
          footer={
            <div className="flex flex-column align-items-end gap-1">
              <div className="font-bold">
                TOTAL PAGADO A DEUDAS: {simbolo} {formatearNumero(total)}
              </div>
              {otros.map((o) => (
                <div key={`${o.personalId}-${o.motivo}`} className="flex align-items-center gap-2">
                  <Tag severity="warning" value="SIN DEUDA · 621104" />
                  <span>{o.trabajador} · {o.motivo}</span>
                  <b>{simbolo} {formatearNumero(o.monto)}</b>
                </div>
              ))}
              {ajuste !== 0 && (
                <>
                  <div className="flex align-items-center gap-2">
                    <Tag severity={ajuste > 0 ? "danger" : "success"} value={ajuste > 0 ? "AJUSTE POR REDONDEO · GASTO 659306" : "AJUSTE POR REDONDEO · INGRESO 759902"} />
                    <b>{ajuste > 0 ? "+" : "-"} {simbolo} {formatearNumero(Math.abs(ajuste))}</b>
                  </div>
                  <div className="font-bold">
                    SALE DEL BANCO: {simbolo} {formatearNumero(resultadoPago.resumen.montoEgreso)}
                  </div>
                </>
              )}
            </div>
          }
        >
          <Column expander style={{ width: "3rem" }} />
          <Column field="personal" header="Personal" style={{ fontWeight: "bold" }} />
          <Column
            header="Neto Pagado"
            body={(row) => (
              <span style={{ fontWeight: "bold" }}>
                {simbolo} {formatearNumero(row.montoAplicado)}
              </span>
            )}
            style={{ textAlign: "right" }}
          />
          <Column
            header="Nuevo Saldo"
            body={(row) => `${simbolo} ${formatearNumero(row.nuevoSaldo)}`}
            style={{ textAlign: "right" }}
          />
          <Column
            header="Estado"
            body={(row) => (
              <Tag
                value={Number(row.nuevoSaldo) === 0 ? "PAGADO" : "PAGO PARCIAL"}
                severity={Number(row.nuevoSaldo) === 0 ? "success" : "warning"}
              />
            )}
          />
        </DataTable>
      </Panel>
    );
  };

  const renderMovimientos = () => {
    if (!resultadoPago?.movimientos || !resultadoPago?.saldosCuentaCorriente) return null;

    const saldosMap = {};
    resultadoPago.saldosCuentaCorriente.forEach((saldo) => {
      saldosMap[saldo.tipo] = saldo;
    });

    // Convención del backend: el egreso guarda la cuenta en cuentaCorrienteDestino;
    // ITF y comisión la guardan en cuentaCorrienteOrigen.
    const definiciones = [
      { tipo: "Egreso", clave: "egreso", campoCuenta: "cuentaCorrienteDestino" },
      { tipo: "ITF Origen", clave: "itfOrigen", campoCuenta: "cuentaCorrienteOrigen" },
      { tipo: "Comisión Origen", clave: "comisionOrigen", campoCuenta: "cuentaCorrienteOrigen" },
    ];

    const movimientos = definiciones
      .filter((def) => resultadoPago.movimientos[def.clave])
      .map((def) => {
        const mov = resultadoPago.movimientos[def.clave];
        const saldo = saldosMap[def.tipo] || {};
        return {
          tipo: def.tipo,
          id: mov.id,
          monto: mov.monto,
          moneda: mov.moneda,
          saldoAnterior: saldo.saldoAnterior || 0,
          egresos: saldo.egresos || 0,
          saldoActual: saldo.saldoActual || 0,
          cuentaObj: mov[def.campoCuenta],
        };
      });

    if (movimientos.length === 0) return null;

    return (
      <Panel header="📋 Movimientos de Caja y Saldos" className="mb-3">
        <DataTable value={movimientos} showGridlines size="small" className="p-datatable-sm">
          <Column field="tipo" header="Tipo" style={{ width: "14%", fontWeight: "bold" }} />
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
            style={{ width: "24%" }}
          />
          <Column
            header="Monto"
            body={(rowData) => (
              <span style={{ fontWeight: "bold" }}>
                {rowData.moneda?.simbolo} {formatearNumero(rowData.monto || 0, 2)}
              </span>
            )}
            style={{ width: "14%", textAlign: "right" }}
          />
          <Column
            header="Saldo Anterior"
            body={(rowData) => `${rowData.moneda?.simbolo} ${formatearNumero(rowData.saldoAnterior, 2)}`}
            style={{ width: "16%", textAlign: "right" }}
          />
          <Column
            header="Egresos"
            body={(rowData) => (
              <span style={{ color: "#dc3545", fontWeight: "bold" }}>
                -{rowData.moneda?.simbolo} {formatearNumero(rowData.egresos, 2)}
              </span>
            )}
            style={{ width: "14%", textAlign: "right" }}
          />
          <Column
            header="Saldo Actual"
            body={(rowData) => (
              <span style={{ fontWeight: "bold", color: "#1976D2" }}>
                {rowData.moneda?.simbolo} {formatearNumero(rowData.saldoActual, 2)}
              </span>
            )}
            style={{ width: "16%", textAlign: "right" }}
          />
        </DataTable>
      </Panel>
    );
  };

  const renderAsientosContables = () => {
    const asientos = resultadoPago?.asientosContables;
    if (!Array.isArray(asientos) || asientos.length === 0) return null;

    const asientosConTipo = asientos.map((asiento) => {
      let tipo = "Desconocido";
      const procesoId = Number(asiento.procesoOrigenId);

      if (procesoId === Number(resultadoPago.movimientoEgresoId)) {
        tipo = "Pago de Deudas";
      } else if (procesoId === Number(resultadoPago.movimientoITFOrigenId)) {
        tipo = "ITF Origen";
      } else if (procesoId === Number(resultadoPago.movimientoComisionOrigenId)) {
        tipo = "Comisión Origen";
      }

      return { ...asiento, tipo };
    });

    return (
      <Panel header="📊 Asientos Contables Generados" className="mb-3">
        <DataTable value={asientosConTipo} showGridlines size="small" className="p-datatable-sm">
          <Column field="tipo" header="Tipo" style={{ width: "16%", fontWeight: "bold" }} />
          <Column field="id" header="ID Asiento" style={{ width: "8%" }} />
          <Column
            field="numeroAsiento"
            header="Nº Asiento"
            style={{ width: "16%", fontWeight: "bold", color: "#1976D2" }}
          />
          <Column
            header="Debe"
            body={(rowData) => (
              <span style={{ fontWeight: "bold" }}>
                {rowData.moneda?.simbolo} {formatearNumero(rowData.totalDebe || 0, 2)}
              </span>
            )}
            style={{ width: "13%", textAlign: "right" }}
          />
          <Column
            header="Haber"
            body={(rowData) => (
              <span style={{ fontWeight: "bold" }}>
                {rowData.moneda?.simbolo} {formatearNumero(rowData.totalHaber || 0, 2)}
              </span>
            )}
            style={{ width: "13%", textAlign: "right" }}
          />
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
                    setVoucherAsientoVisible(true);
                  }}
                />
                <Button
                  icon="pi pi-file-pdf"
                  label="Voucher Contable"
                  className="p-button-help p-button-sm"
                  onClick={() => handleVerVoucher(rowData)}
                />
              </div>
            )}
            style={{ width: "34%" }}
          />
        </DataTable>
      </Panel>
    );
  };

  // Voucher consolidado de toda la operación (se genera y sube automáticamente al pagar)
  const renderVoucherConsolidado = () => {
    if (!resultadoPago?.urlVoucherConsolidado) return null;

    return (
      <Panel header="📄 Voucher Consolidado del Pago" className="mb-3">
        <PDFViewerV2
          pdfUrl={resultadoPago.urlVoucherConsolidado}
          moduleName="pago-deuda-personal-consolidado"
          height="600px"
        />
      </Panel>
    );
  };

  // Comprobante opcional de la entidad recaudadora (AFP, SUNAT, etc.)
  const renderComprobanteEntidad = () => {
    if (!pagoId) return null;

    return (
      <PdfComprobanteEntidadRecaudadoraCard
        pagoId={pagoId}
        control={control}
        errors={errors}
        setValue={setValue}
        watch={watch}
        getValues={getValues}
        defaultValues={{ urlComprobanteOperacion: null }}
        readOnly={false}
      />
    );
  };

  // Lista de beneficiarios del pago para cargarla en la banca por internet de la empresa (macro o planilla Excel del banco): documento y cuentas como texto
  const descargarExcelBeneficiarios = () => {
    const beneficiarios = resultadoPago?.beneficiarios || [];
    const filas = [
      ["Documento", "Apellidos y nombres", "Banco", "N° de cuenta", "CCI", "Monto", "Referencia"],
      ...beneficiarios.map((b) => [String(b.documento || ""), b.trabajador, b.banco || "", String(b.numeroCuenta || ""), String(b.cci || ""), Number(b.monto), `PAGO ${resultadoPago?.correlativo ?? ""}`.trim()]),
    ];
    const hoja = XLSX.utils.aoa_to_sheet(filas);
    hoja["!cols"] = [{ wch: 14 }, { wch: 40 }, { wch: 14 }, { wch: 24 }, { wch: 26 }, { wch: 12 }, { wch: 18 }];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Beneficiarios");
    XLSX.writeFile(libro, `BENEFICIARIOS-PAGO-${resultadoPago?.correlativo ?? ""}.xlsx`);
  };

  const renderFooter = () => (
    <div className="flex justify-content-end gap-2">
      {(resultadoPago?.beneficiarios?.length || 0) > 0 && (
        <Button label="Excel de beneficiarios" icon="pi pi-file-excel" severity="success" outlined onClick={descargarExcelBeneficiarios} />
      )}
      <BotonRevertirOperacion resultado={resultadoPago} onRevertida={onHide} />
      <Button label="Cerrar" icon="pi pi-times" onClick={onHide} severity="secondary" />
    </div>
  );

  if (!resultadoPago) return null;

  return (
    <>
      <Dialog
        visible={visible}
        onHide={onHide}
        header="Confirmación de Pago de Deudas del Personal"
        style={{ width: "90vw", maxWidth: "1200px" }}
        footer={renderFooter()}
        modal
        maximizable
      >
        {renderHeader()}
        {renderDistribucion()}
        {renderMovimientos()}
        {renderAsientosContables()}
        {renderVoucherConsolidado()}
        {renderComprobanteEntidad()}
      </Dialog>

      {/* DIÁLOGO: VER ASIENTO CONTABLE */}
      <Dialog
        visible={voucherAsientoVisible}
        onHide={() => {
          setVoucherAsientoVisible(false);
          setAsientoSeleccionado(null);
        }}
        header={`📊 Voucher Asiento Contable - ${asientoSeleccionado?.numeroAsiento || ""}`}
        style={{ width: "90vw", maxWidth: "1200px" }}
        modal
        maximizable
      >
        {asientoSeleccionado && (
          <AsientoContableViewer asientoContableId={asientoSeleccionado.id} showHeader={true} />
        )}
      </Dialog>

      {/* DIÁLOGO: VER VOUCHER CONTABLE EN PDF */}
      <Dialog
        visible={showVoucherDialog}
        onHide={() => {
          setShowVoucherDialog(false);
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
