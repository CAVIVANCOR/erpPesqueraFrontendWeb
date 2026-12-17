// src/components/novedadPescaConsumo/liquidacion/LiquidacionesEmbarcacionCard.jsx
// Tarjeta "Liquidaciones por embarcación" de la novedad de pesca consumo: una fila por embarcación con su liquidación (se abre para
// editarla e imprimirla) y los reportes de la novedad en PDF o Excel con los visores genéricos (mismo patrón que Industrial).
import React, { useEffect, useState } from "react";
import { Card } from "primereact/card";
import { Button } from "primereact/button";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import { Message } from "primereact/message";
import ReportFormatSelector from "../../reports/ReportFormatSelector";
import TemporaryPDFViewer from "../../reports/TemporaryPDFViewer";
import TemporaryExcelViewer from "../../reports/TemporaryExcelViewer";
import { getLiquidacionesDeNovedad } from "../../../api/liquidacionPescaConsumo";
import { mensajeDeError } from "../../../utils/mensajeError";
import LiquidacionEmbarcacionDialog from "./LiquidacionEmbarcacionDialog";
import { REPORTES_NOVEDAD_CONSUMO } from "./reportesNovedadConsumo";
import { generarReporteTablasPDF } from "./generarReporteTablasPDF";
import { generarReporteTablasExcel } from "./generarReporteTablasExcel";
import { dinero, nombreArchivo } from "./formatoLiquidacion";

const rojoSiNegativo = (valor) => ({ color: Number(valor) < 0 ? "#c0392b" : undefined, fontWeight: "bold" });

export default function LiquidacionesEmbarcacionCard({ novedadPescaConsumoId, novedadPescaConsumo, toast, readOnly = false }) {
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [embarcacionAbierta, setEmbarcacionAbierta] = useState(null);
  // Embarcación para la que se abre una liquidación parcial nueva (se liquida por partes, sin esperar el fin de la novedad)
  const [parcialNuevaEmbarcacion, setParcialNuevaEmbarcacion] = useState(null);
  // Reporte de la novedad en curso: su definición y los datos ya cargados del servidor
  const [reporte, setReporte] = useState(null);
  const [formato, setFormato] = useState(false);
  const [verPdf, setVerPdf] = useState(false);
  const [verExcel, setVerExcel] = useState(false);
  const [generando, setGenerando] = useState(null);

  const mostrarError = (error, accion) => toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 9000 });

  const cargar = async () => {
    if (!novedadPescaConsumoId) return;
    try {
      setCargando(true);
      setFilas(await getLiquidacionesDeNovedad(novedadPescaConsumoId));
    } catch (error) {
      mostrarError(error, "No se pudieron cargar las liquidaciones de la novedad");
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    cargar();
  }, [novedadPescaConsumoId]);

  const abrirReporte = async (definicion) => {
    try {
      setGenerando(definicion.id);
      const datos = await definicion.cargar(novedadPescaConsumoId);
      setReporte({ definicion, datos });
      setFormato(true);
    } catch (error) {
      mostrarError(error, `No se pudo preparar el reporte "${definicion.label}"`);
    } finally {
      setGenerando(null);
    }
  };
  const nombreReporte = (extension) => `${nombreArchivo(reporte?.definicion.id, novedadPescaConsumo?.nombre)}.${extension}`;

  return (
    <Card title="Liquidaciones por embarcación" className="mb-3" style={{ fontSize: "0.9rem" }}>
      <Message
        severity="info"
        style={{ width: "100%", justifyContent: "flex-start", marginBottom: 10 }}
        text="Puede liquidar por partes (botón Parcial: las faenas y gastos que marque, para ver su rentabilidad) y al final cerrar la liquidación de cada embarcación, que suma todas las parciales y agrega la katana. Cada embarcación se liquida por separado: cubetas × kg por cubeta, precios, egresos de la entrega a rendir, petróleo consumido y katana. Todos los valores se pueden editar y el resultado puede salir negativo."
      />
      <DataTable value={filas} loading={cargando} size="small" showGridlines dataKey="embarcacionId" emptyMessage="La novedad aún no tiene faenas con embarcación">
        <Column field="embarcacion" header="Embarcación" body={(f) => <strong>{f.embarcacion}</strong>} />
        <Column field="patron" header="Patrón" />
        <Column field="motorista" header="Motorista" />
        <Column header="Parciales" body={(f) => <span>{f.parciales?.length || 0} <small style={{ color: "#666" }}>({f.faenasPendientes} faena(s) por liquidar)</small></span>} style={{ width: 170 }} />
        <Column header="TM" body={(f) => dinero(f.toneladas, 3)} style={{ textAlign: "right", width: 90 }} />
        <Column header="Utilidad" body={(f) => <span style={rojoSiNegativo(f.utilidad)}>{dinero(f.utilidad)}</span>} style={{ textAlign: "right", width: 120 }} />
        <Column header="Total a pagar" body={(f) => <span style={rojoSiNegativo(f.totalFinal)}>{dinero(f.totalFinal)}</span>} style={{ textAlign: "right", width: 120 }} />
        <Column header="N° liquidación" body={(f) => f.numeroLiquidacion || "-"} style={{ width: 120 }} />
        <Column
          header="Estado"
          body={(f) => (
            <>
              <Tag value={f.liquidacionId ? "GUARDADA" : "SIN GUARDAR"} severity={f.liquidacionId ? "success" : "warning"} />
              {f.urlLiquidacionPdf && <Tag value="PDF" severity="info" style={{ marginLeft: 4 }} />}
              {f.advertencias > 0 && <Tag value={`${f.advertencias} aviso(s)`} severity="danger" style={{ marginLeft: 4 }} />}
            </>
          )}
          style={{ width: 230 }}
        />
        <Column
          header="Acciones"
          body={(f) => (
            <div style={{ display: "flex", gap: 4 }}>
              <Button type="button" label="Parcial" icon="pi pi-plus" size="small" severity="help" outlined disabled={readOnly || !f.faenasPendientes} tooltip={f.faenasPendientes ? "Liquida por partes las faenas que marque y muestra su rentabilidad" : "Todas las faenas ya están en liquidaciones parciales"} tooltipOptions={{ position: "top" }} onClick={() => setParcialNuevaEmbarcacion(f.embarcacionId)} />
              <Button type="button" label="Liquidar" icon="pi pi-calculator" size="small" onClick={() => setEmbarcacionAbierta(f.embarcacionId)} />
            </div>
          )}
          style={{ width: 230 }}
        />
      </DataTable>

      <LiquidacionEmbarcacionDialog
        visible={Boolean(parcialNuevaEmbarcacion)}
        onHide={() => {
          setParcialNuevaEmbarcacion(null);
          cargar();
        }}
        novedadId={novedadPescaConsumoId}
        embarcacionId={parcialNuevaEmbarcacion}
        nuevaParcial
        toast={toast}
        readOnly={readOnly}
        onGuardado={cargar}
      />

      <h4 style={{ margin: "14px 0 6px" }}>Reportes de la novedad</h4>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 8 }}>
        {REPORTES_NOVEDAD_CONSUMO.map((d) => (
          <Button key={d.id} type="button" label={d.label} icon={d.icon} severity={d.severity} tooltip={d.tooltip} tooltipOptions={{ position: "top" }} loading={generando === d.id} disabled={!novedadPescaConsumoId || filas.length === 0} onClick={() => abrirReporte(d)} />
        ))}
      </div>

      <LiquidacionEmbarcacionDialog
        visible={Boolean(embarcacionAbierta)}
        onHide={() => {
          setEmbarcacionAbierta(null);
          cargar();
        }}
        novedadId={novedadPescaConsumoId}
        embarcacionId={embarcacionAbierta}
        toast={toast}
        readOnly={readOnly}
        onGuardado={cargar}
      />

      <ReportFormatSelector visible={formato} onHide={() => setFormato(false)} onSelectPDF={() => setVerPdf(true)} onSelectExcel={() => setVerExcel(true)} title={reporte?.definicion.label || "Reporte"} />
      <TemporaryPDFViewer visible={verPdf} onHide={() => { setVerPdf(false); setFormato(false); }} data={reporte?.datos} generatePDF={generarReporteTablasPDF} fileName={nombreReporte("pdf")} title={reporte?.definicion.label} />
      <TemporaryExcelViewer visible={verExcel} onHide={() => { setVerExcel(false); setFormato(false); }} data={reporte?.datos} generateExcel={generarReporteTablasExcel} fileName={nombreReporte("xlsx")} title={reporte?.definicion.label} />
    </Card>
  );
}
