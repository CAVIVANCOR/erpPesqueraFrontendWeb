// src/pages/contabilidad/LiquidacionImpuestos.jsx
// Liquidación mensual de impuestos (IGV y pago a cuenta de Renta). Se calcula sola desde los registros de ventas y compras; la contadora revisa cada línea
// hasta el documento que la forma, escribe sus créditos de Renta y aprueba: la aprobación congela las cifras y crea las deudas que se pagan en Tesorería.
import React, { useEffect, useRef, useState } from "react";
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
import { Toast } from "primereact/toast";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import * as XLSX from "xlsx";
import EmpresaSelector from "../../components/common/EmpresaSelector";
import { getPeriodosPorEmpresa } from "../../api/contabilidad/periodoContable";
import {
  getLiquidaciones,
  getLiquidacion,
  calcularLiquidacion,
  guardarImportesLiquidacion,
  getDocumentosLiquidacion,
  aprobarLiquidacion,
  reabrirLiquidacion,
  eliminarLiquidacion,
  getPorcentajesRenta,
  crearPorcentajeRenta,
} from "../../api/contabilidad/liquidacionImpuesto";
import { useAuthStore } from "../../shared/stores/useAuthStore";
import { usePermissions } from "../../hooks/usePermissions";
import { mensajeDeError } from "../../utils/mensajeError";
import { formatearFecha, formatearNumero } from "../../utils/utils";

const NOMBRE_CONCEPTO = {
  VENTAS_GRAVADAS: "VENTAS",
  VENTAS_NO_GRAVADAS: "VENTAS NO GRAVADAS",
  COMPRAS_GRAVADAS: "COMPRAS",
  COMPRAS_NO_GRAVADAS: "COMPRAS NO GRAVADAS",
};
const SEVERIDAD = { BORRADOR: "warning", APROBADA: "success", ANULADA: "secondary" };
const n = (valor) => Number(valor || 0);
const entero = (valor) => formatearNumero(valor, 0);
const etiquetaConcepto = (d) => `${NOMBRE_CONCEPTO[d.concepto] || d.concepto}${d.tasaIgv && n(d.tasaIgv) !== 18 ? ` ${n(d.tasaIgv)}%` : ""}`;

export default function LiquidacionImpuestos({ ruta }) {
  const permisos = usePermissions(ruta);
  const usuario = useAuthStore((state) => state.usuario);
  const toast = useRef(null);

  const [empresaId, setEmpresaId] = useState(usuario?.empresaId ? Number(usuario.empresaId) : null);
  const [periodos, setPeriodos] = useState([]);
  const [periodoId, setPeriodoId] = useState(null);
  const [liq, setLiq] = useState(null);
  const [advertencias, setAdvertencias] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [creditos, setCreditos] = useState({ retencionesRenta: 0, pagosAnticipadosRenta: 0, saldoFavorRentaAnterior: 0, creditoMesAnterior: 0, observaciones: "" });
  const [docsVisible, setDocsVisible] = useState(null);
  const [documentos, setDocumentos] = useState([]);
  const [motivoVisible, setMotivoVisible] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [rentaVisible, setRentaVisible] = useState(false);

  const error = (resumen, err, accion) => toast.current?.show({ severity: "error", summary: resumen, detail: mensajeDeError(err, accion), life: 12000 });
  const ok = (detalle) => toast.current?.show({ severity: "success", summary: "Liquidación de impuestos", detail: detalle, life: 6000 });

  const cargarCreditos = (l) =>
    setCreditos({
      retencionesRenta: n(l.retencionesRenta),
      pagosAnticipadosRenta: n(l.pagosAnticipadosRenta),
      saldoFavorRentaAnterior: n(l.saldoFavorRentaAnterior),
      creditoMesAnterior: n(l.creditoMesAnterior),
      observaciones: l.observaciones || "",
    });

  const aplicar = (l, avisos = []) => {
    setLiq(l);
    setAdvertencias(avisos);
    if (l) cargarCreditos(l);
  };

  useEffect(() => {
    setPeriodos([]);
    setPeriodoId(null);
    setLiq(null);
    if (!empresaId) return;
    getPeriodosPorEmpresa(empresaId)
      .then((lista) => setPeriodos([...lista].sort((a, b) => b.anio - a.anio || b.mes - a.mes)))
      .catch((err) => error("No se pudieron cargar los periodos", err, "Error al consultar los periodos contables"));
  }, [empresaId]);

  // Al elegir un periodo se muestra su liquidación si ya existe; si no, queda en blanco hasta pulsar Calcular
  useEffect(() => {
    setLiq(null);
    setAdvertencias([]);
    if (!empresaId || !periodoId) return;
    const periodo = periodos.find((p) => Number(p.id) === Number(periodoId));
    getLiquidaciones({ empresaId, anio: periodo?.anio })
      .then(async (lista) => {
        const existente = lista.find((l) => Number(l.periodoContableId) === Number(periodoId));
        if (existente) aplicar(await getLiquidacion(existente.id));
      })
      .catch((err) => error("No se pudo consultar la liquidación", err, "Error al consultar la liquidación de impuestos"));
  }, [periodoId]);

  const ejecutar = async (accion, mensajeOk) => {
    setCargando(true);
    try {
      const resultado = await accion();
      if (resultado !== undefined) aplicar(resultado, resultado?.advertencias || []);
      if (mensajeOk) ok(mensajeOk);
    } catch (err) {
      error("No se pudo completar la operación", err, "Error en la liquidación de impuestos");
    } finally {
      setCargando(false);
    }
  };

  const calcular = () => ejecutar(() => calcularLiquidacion({ empresaId, periodoContableId: periodoId }), "Liquidación calculada desde los registros de ventas y compras.");
  const guardar = () => ejecutar(() => guardarImportesLiquidacion(liq.id, creditos), "Importes guardados y liquidación recalculada.");
  const aprobar = () =>
    confirmDialog({
      header: "Aprobar liquidación",
      message: `Se congelará la liquidación de ${liq.periodoContable.nombrePeriodo}, se usará el IGV de sus compras y se crearán las deudas de IGV (S/ ${entero(liq.igvAPagar)}) y Renta (S/ ${entero(liq.rentaAPagar)}) para pagarlas en Tesorería. ¿Desea continuar?`,
      icon: "pi pi-check-circle",
      acceptLabel: "Sí, aprobar",
      rejectLabel: "Cancelar",
      accept: () => ejecutar(() => aprobarLiquidacion(liq.id), "Liquidación aprobada: las deudas quedaron listas para pagar en Tesorería."),
    });
  const eliminar = () =>
    confirmDialog({
      header: "Eliminar borrador",
      message: "Se eliminará este borrador de liquidación (se puede volver a calcular). ¿Desea continuar?",
      icon: "pi pi-trash",
      acceptClassName: "p-button-danger",
      acceptLabel: "Sí, eliminar",
      rejectLabel: "Cancelar",
      accept: () => ejecutar(async () => { await eliminarLiquidacion(liq.id); setLiq(null); return undefined; }, "Borrador eliminado."),
    });
  const reabrir = () => {
    if (!motivo.trim()) return toast.current?.show({ severity: "error", summary: "Dato obligatorio", detail: "Escriba el motivo de la reapertura.", life: 6000 });
    setMotivoVisible(false);
    ejecutar(() => reabrirLiquidacion(liq.id, motivo.trim()), "Liquidación reabierta: sus deudas se anularon y volvió a BORRADOR.");
    setMotivo("");
  };

  const verDocumentos = async (detalle) => {
    setDocsVisible(detalle);
    setDocumentos([]);
    try {
      const lista = await getDocumentosLiquidacion(liq.id, detalle.concepto);
      setDocumentos(lista.filter((d) => n(d.tasaIgv) === n(detalle.tasaIgv)));
    } catch (err) {
      error("No se pudieron cargar los documentos", err, "Error al consultar los documentos de la línea");
    }
  };

  const exportarExcel = () => {
    const f = (v) => Number(n(v).toFixed(2));
    const filas = [
      ["LIQUIDACIÓN DE IMPUESTOS"], [],
      ["RAZÓN SOCIAL", liq.empresa.razonSocial], ["RUC", liq.empresa.ruc], ["PERIODO", liq.periodoContable.nombrePeriodo.toUpperCase()], [],
      ["", "B.I", "I.G.V", "TOTAL"],
      ...liq.detalles.map((d) => [etiquetaConcepto(d), f(d.baseImponible), f(d.igv), f(d.total)]),
      [], ["IMP. RESULTANTE O SALDO A FAVOR", "", f(liq.igvResultante)],
      ["CRÉDITO DEL MES ANTERIOR", "", f(liq.creditoMesAnterior)],
      ["RETENCIONES EN EL PERIODO", "", f(liq.retencionesPeriodo)], ["RETENCIONES ANTERIORES", "", f(liq.retencionesAnteriores)], ["RETENCIONES APLICADAS", "", f(liq.retencionesAplicadas)],
      ["IGV A PAGAR (SOLES ENTEROS)", "", n(liq.igvAPagar)], ["SALDO A FAVOR IGV", "", n(liq.saldoFavorIgv)], [],
      ["BASE RENTA (VENTAS GRAVADAS + NO GRAVADAS)", "", f(liq.baseRenta)], ["PORCENTAJE RENTA", "", n(liq.porcentajeRenta)], ["RENTA CALCULADA", "", f(liq.rentaCalculada)],
      ["(-) RETENCIONES DE RENTA", "", f(liq.retencionesRenta)], ["(-) PAGOS ANTICIPADOS", "", f(liq.pagosAnticipadosRenta)], ["(-) SALDO A FAVOR ANTERIOR", "", f(liq.saldoFavorRentaAnterior)],
      ["RENTA A PAGAR (SOLES ENTEROS)", "", n(liq.rentaAPagar)], ["SALDO A FAVOR RENTA", "", n(liq.saldoFavorRenta)], [],
      ["RESUMEN"], ["IGV", "", n(liq.igvAPagar)], ["RENTA", "", n(liq.rentaAPagar)], ["TOTAL A PAGAR", "", n(liq.totalAPagar)],
    ];
    const hoja = XLSX.utils.aoa_to_sheet(filas);
    hoja["!cols"] = [{ wch: 46 }, { wch: 16 }, { wch: 16 }, { wch: 16 }];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Liquidación");
    XLSX.writeFile(libro, `LIQUIDACION-IMPUESTOS-${liq.periodoContable.anio}-${String(liq.periodoContable.mes).padStart(2, "0")}.xlsx`);
  };

  const esBorrador = liq?.estado === "BORRADOR";
  const linea = (etiqueta, valor, opciones = {}) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontWeight: opciones.fuerte ? "bold" : "normal", color: opciones.color, borderTop: opciones.linea ? "1px solid #ccc" : undefined }}>
      <span>{etiqueta}</span>
      <span>{valor}</span>
    </div>
  );
  const entrada = (campo, etiqueta, habilitado = true) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "2px 0", gap: 8 }}>
      <span>{etiqueta}</span>
      <InputNumber value={creditos[campo]} onValueChange={(e) => setCreditos((c) => ({ ...c, [campo]: e.value ?? 0 }))} mode="decimal" minFractionDigits={2} maxFractionDigits={2} min={0} disabled={!esBorrador || !habilitado || cargando} inputStyle={{ width: 130, textAlign: "right" }} />
    </div>
  );

  return (
    <div className="p-4">
      <Toast ref={toast} />
      <ConfirmDialog />
      <h2 style={{ marginTop: 0 }}>Liquidación de Impuestos (IGV y Renta)</h2>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 12 }}>
        <div style={{ minWidth: 260 }}>
          <label style={{ fontWeight: "bold" }}>Empresa *</label>
          <EmpresaSelector empresaId={empresaId} onEmpresaChange={(id) => setEmpresaId(id ? Number(id) : null)} />
        </div>
        <div style={{ minWidth: 220 }}>
          <label style={{ fontWeight: "bold", display: "block" }}>Periodo *</label>
          <Dropdown value={periodoId} options={periodos.map((p) => ({ label: p.nombrePeriodo, value: Number(p.id) }))} onChange={(e) => setPeriodoId(e.value)} placeholder="Seleccione el periodo" filter style={{ width: "100%" }} disabled={!empresaId} />
        </div>
        <Button label={liq ? "Recalcular" : "Calcular"} icon="pi pi-calculator" onClick={calcular} disabled={!periodoId || cargando || !permisos.puedeCrear || liq?.estado === "APROBADA"} loading={cargando} />
        <Button label="Porcentaje de Renta" icon="pi pi-percentage" severity="secondary" outlined onClick={() => setRentaVisible(true)} disabled={!empresaId} />
        {liq && <Button label="Excel" icon="pi pi-file-excel" severity="success" outlined onClick={exportarExcel} />}
      </div>

      {advertencias.map((a) => (
        <Message key={a} severity="warn" text={a} style={{ width: "100%", justifyContent: "flex-start", marginBottom: 6 }} />
      ))}
      {periodoId && !liq && <Message severity="info" text="Este periodo todavía no tiene liquidación: pulse Calcular." style={{ width: "100%", justifyContent: "flex-start" }} />}

      {liq && (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "8px 0" }}>
            <Tag value={liq.estado} severity={SEVERIDAD[liq.estado]} />
            <strong>{liq.empresa.razonSocial}</strong>
            <span>· RUC {liq.empresa.ruc} · {liq.periodoContable.nombrePeriodo}</span>
            {liq.aprobadaEn && <small>· Aprobada el {formatearFecha(liq.aprobadaEn)}</small>}
          </div>

          <DataTable value={liq.detalles} size="small" showGridlines stripedRows dataKey="id">
            <Column header="Concepto" body={etiquetaConcepto} style={{ fontWeight: "bold" }} />
            <Column header="B.I." body={(d) => formatearNumero(d.baseImponible)} style={{ textAlign: "right" }} />
            <Column header="I.G.V." body={(d) => formatearNumero(d.igv)} style={{ textAlign: "right" }} />
            <Column header="Total" body={(d) => formatearNumero(d.total)} style={{ textAlign: "right" }} />
            <Column header="Docs" body={(d) => d.cantidadDocumentos} style={{ textAlign: "center", width: 70 }} />
            <Column header="" body={(d) => <Button type="button" icon="pi pi-search" text size="small" tooltip="Ver documentos" onClick={() => verDocumentos(d)} />} style={{ width: 60 }} />
          </DataTable>

          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 12 }}>
            <div style={{ flex: "1 1 340px", border: "1px solid #ddd", borderRadius: 6, padding: 12 }}>
              <h3 style={{ marginTop: 0 }}>IGV</h3>
              {linea("IGV de las ventas", formatearNumero(liq.igvVentas))}
              {linea("(-) IGV de las compras", formatearNumero(liq.igvCompras))}
              {linea("Impuesto resultante", formatearNumero(liq.igvResultante), { fuerte: true, linea: true })}
              {entrada("creditoMesAnterior", "(-) Crédito del mes anterior", !liq.arrastreAutomatico)}
              {liq.arrastreAutomatico && <small style={{ color: "#666" }}>El crédito se arrastra solo de la liquidación anterior aprobada.</small>}
              {linea("(-) Retenciones del periodo", formatearNumero(liq.retencionesPeriodo))}
              {linea("(-) Retenciones anteriores", formatearNumero(liq.retencionesAnteriores))}
              {linea("Retenciones aplicadas (comprobantes completos)", formatearNumero(liq.retencionesAplicadas))}
              {linea("IGV A PAGAR (soles enteros)", `S/ ${entero(liq.igvAPagar)}`, { fuerte: true, linea: true, color: "#c62828" })}
              {n(liq.saldoFavorIgv) > 0 && linea("Saldo a favor (pasa al mes siguiente)", `S/ ${entero(liq.saldoFavorIgv)}`, { fuerte: true, color: "#2e7d32" })}
              {n(liq.saldoRetencionesIgv) > 0 && <small style={{ color: "#666" }}>Retenciones sin aplicar que quedan disponibles: S/ {formatearNumero(liq.saldoRetencionesIgv)}.</small>}
            </div>

            <div style={{ flex: "1 1 340px", border: "1px solid #ddd", borderRadius: 6, padding: 12 }}>
              <h3 style={{ marginTop: 0 }}>Renta (pago a cuenta)</h3>
              {linea("Base: ventas gravadas (B.I.) + no gravadas", formatearNumero(liq.baseRenta))}
              {linea("Porcentaje vigente", `${n(liq.porcentajeRenta)} %`)}
              {linea("Renta calculada", formatearNumero(liq.rentaCalculada), { fuerte: true, linea: true })}
              {entrada("retencionesRenta", "(-) Retenciones de Renta")}
              {entrada("pagosAnticipadosRenta", "(-) Pagos anticipados")}
              {entrada("saldoFavorRentaAnterior", "(-) Saldo a favor anterior", !liq.arrastreAutomatico)}
              {linea("RENTA A PAGAR (soles enteros)", `S/ ${entero(liq.rentaAPagar)}`, { fuerte: true, linea: true, color: "#c62828" })}
              {n(liq.saldoFavorRenta) > 0 && linea("Saldo a favor (pasa al mes siguiente)", `S/ ${entero(liq.saldoFavorRenta)}`, { fuerte: true, color: "#2e7d32" })}
            </div>

            <div style={{ flex: "1 1 260px", border: "2px solid #333", borderRadius: 6, padding: 12 }}>
              <h3 style={{ marginTop: 0, textAlign: "center" }}>RESUMEN</h3>
              {linea("IGV", `S/ ${entero(liq.igvAPagar)}`, { fuerte: true })}
              {linea("RENTA", `S/ ${entero(liq.rentaAPagar)}`, { fuerte: true })}
              {linea("TOTAL A PAGAR", `S/ ${entero(liq.totalAPagar)}`, { fuerte: true, linea: true, color: "#c62828" })}
              <small style={{ display: "block", marginTop: 8, color: "#666" }}>Redondeo a soles enteros según la Res. de Superintendencia 025-2000/SUNAT.</small>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <label style={{ fontWeight: "bold" }}>Observaciones</label>
            <InputTextarea value={creditos.observaciones} onChange={(e) => setCreditos((c) => ({ ...c, observaciones: e.target.value }))} rows={2} style={{ width: "100%" }} disabled={!esBorrador || cargando} />
          </div>
          {liq.motivoReapertura && <small style={{ color: "#666" }}>Última reapertura: {liq.motivoReapertura}</small>}

          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            {esBorrador && permisos.puedeEditar && <Button label="Guardar importes" icon="pi pi-save" onClick={guardar} loading={cargando} outlined />}
            {esBorrador && permisos.puedeAprobarDocs && <Button label="Aprobar liquidación" icon="pi pi-check" severity="success" onClick={aprobar} loading={cargando} />}
            {esBorrador && permisos.puedeEliminar && <Button label="Eliminar borrador" icon="pi pi-trash" severity="danger" outlined onClick={eliminar} disabled={cargando} />}
            {liq.estado === "APROBADA" && permisos.puedeReactivarDocs && <Button label="Reabrir" icon="pi pi-undo" severity="danger" outlined onClick={() => setMotivoVisible(true)} disabled={cargando} />}
          </div>
        </>
      )}

      <Dialog header={docsVisible ? `Documentos: ${etiquetaConcepto(docsVisible)}` : ""} visible={Boolean(docsVisible)} style={{ width: "min(1000px, 97vw)" }} onHide={() => setDocsVisible(null)} modal>
        <DataTable value={documentos} size="small" showGridlines stripedRows paginator rows={15} emptyMessage="Sin documentos en esta línea." dataKey="numero">
          <Column field="numero" header="Documento" sortable />
          <Column field="tipo" header="Tipo" style={{ width: 70 }} />
          <Column header="Fecha" body={(d) => formatearFecha(d.fecha)} style={{ width: 110 }} />
          <Column field="tercero" header="Cliente / Proveedor" sortable />
          <Column field="naturaleza" header="Naturaleza" style={{ width: 120 }} />
          <Column header="B.I." body={(d) => formatearNumero(d.baseImponible)} style={{ textAlign: "right" }} />
          <Column header="IGV" body={(d) => formatearNumero(d.igv)} style={{ textAlign: "right" }} />
          <Column header="Total" body={(d) => formatearNumero(d.total)} style={{ textAlign: "right" }} />
        </DataTable>
        <small style={{ color: "#666" }}>Se leen de los registros en este momento; en una liquidación aprobada pueden diferir si se editaron documentos después.</small>
      </Dialog>

      <Dialog header="Reabrir liquidación" visible={motivoVisible} style={{ width: "min(520px, 96vw)" }} onHide={() => setMotivoVisible(false)} modal>
        <p style={{ marginTop: 0 }}>Se anularán las deudas de IGV y Renta (solo si no tienen pagos), se liberarán las retenciones aplicadas y la liquidación volverá a BORRADOR.</p>
        <label style={{ fontWeight: "bold" }}>Motivo *</label>
        <InputTextarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} style={{ width: "100%" }} />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
          <Button label="Cancelar" icon="pi pi-times" severity="secondary" outlined onClick={() => setMotivoVisible(false)} />
          <Button label="Reabrir" icon="pi pi-undo" severity="danger" onClick={reabrir} />
        </div>
      </Dialog>

      <PorcentajeRentaDialog visible={rentaVisible} onHide={() => setRentaVisible(false)} empresaId={empresaId} toast={toast} puedeCrear={permisos.puedeCrear} />
    </div>
  );
}

/** Historial del porcentaje de Renta de la empresa y alta de uno nuevo con su fecha de vigencia */
function PorcentajeRentaDialog({ visible, onHide, empresaId, toast, puedeCrear }) {
  const [lista, setLista] = useState([]);
  const [porcentaje, setPorcentaje] = useState(null);
  const [desde, setDesde] = useState(null);
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);

  const cargar = () => getPorcentajesRenta(empresaId).then(setLista).catch((err) => toast.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(err, "No se pudo consultar el porcentaje de Renta"), life: 10000 }));
  useEffect(() => {
    if (visible && empresaId) cargar();
  }, [visible, empresaId]);

  const guardar = async () => {
    if (!porcentaje || !desde) return toast.current?.show({ severity: "error", summary: "Datos obligatorios", detail: "Indique el porcentaje y la fecha desde la que rige.", life: 6000 });
    setGuardando(true);
    try {
      // Fecha persistida: ISO de la medianoche local (nunca texto YYYY-MM-DD)
      await crearPorcentajeRenta({ empresaId, porcentaje, vigenteDesde: desde.toISOString(), observaciones });
      setPorcentaje(null); setDesde(null); setObservaciones("");
      await cargar();
      toast.current?.show({ severity: "success", summary: "Porcentaje de Renta", detail: "Porcentaje registrado.", life: 5000 });
    } catch (err) {
      toast.current?.show({ severity: "error", summary: "No se pudo registrar", detail: mensajeDeError(err, "No se pudo registrar el porcentaje de Renta"), life: 10000 });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog header="Porcentaje de Renta de la empresa" visible={visible} style={{ width: "min(640px, 96vw)" }} onHide={onHide} modal>
      <DataTable value={lista} size="small" showGridlines emptyMessage="La empresa aún no tiene porcentaje de Renta registrado.">
        <Column header="Porcentaje" body={(p) => `${Number(p.porcentaje)} %`} />
        <Column header="Rige desde" body={(p) => formatearFecha(p.vigenteDesde)} />
        <Column header="Hasta" body={(p) => (p.vigenteHasta ? formatearFecha(p.vigenteHasta) : "Vigente")} />
        <Column field="observaciones" header="Observaciones" />
      </DataTable>
      {puedeCrear && (
        <div style={{ marginTop: 14 }}>
          <h4 style={{ margin: "0 0 8px" }}>Nuevo porcentaje</h4>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div>
              <label style={{ fontWeight: "bold", display: "block" }}>Porcentaje *</label>
              <InputNumber value={porcentaje} onValueChange={(e) => setPorcentaje(e.value)} mode="decimal" minFractionDigits={2} maxFractionDigits={2} min={0} max={100} suffix=" %" style={{ width: 130 }} />
            </div>
            <div>
              <label style={{ fontWeight: "bold", display: "block" }}>Rige desde *</label>
              <Calendar value={desde} onChange={(e) => setDesde(e.value)} dateFormat="dd/mm/yy" showIcon />
            </div>
            <div style={{ flex: 1, minWidth: 160 }}>
              <label style={{ fontWeight: "bold", display: "block" }}>Observaciones</label>
              <InputTextarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} rows={1} style={{ width: "100%" }} />
            </div>
            <Button label="Registrar" icon="pi pi-save" onClick={guardar} loading={guardando} />
          </div>
          <small style={{ color: "#666" }}>El porcentaje anterior queda vigente hasta el día previo. Se expresa con 2 decimales (por ejemplo 1.82).</small>
        </div>
      )}
    </Dialog>
  );
}
