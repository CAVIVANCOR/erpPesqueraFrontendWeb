// src/components/temporadaPesca/ReporteDescargasFacturacionDialog.jsx
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { Button } from "primereact/button";
import TemporaryExcelViewer from "../reports/TemporaryExcelViewer";
import { generarDescargasFacturacionExcel } from "./reports/generarDescargasFacturacionExcel";
import { getReporteFacturacionDescargas } from "../../api/descargaFaenaPesca";
import { mensajeDeError } from "../../utils/mensajeError";

/**
 * Reporte detallado de las descargas pendientes de facturar y las ya facturadas de una temporada,
 * con subtotales en soles y dólares. Se visualiza con el visor genérico de Excel de reportes.
 */
export default function ReporteDescargasFacturacionDialog({ visible, onHide, temporadas = [], temporadaInicialId = null, toast }) {
  const [temporadaId, setTemporadaId] = useState(null);
  const [generando, setGenerando] = useState(false);
  const [datos, setDatos] = useState(null);
  const [verExcel, setVerExcel] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTemporadaId(temporadaInicialId);
    setDatos(null);
    setVerExcel(false);
  }, [visible, temporadaInicialId]);

  const generar = async () => {
    if (!temporadaId) return toast?.current?.show({ severity: "warn", summary: "Campo obligatorio", detail: "Seleccione la temporada del reporte.", life: 6000 });
    setGenerando(true);
    try {
      const filas = await getReporteFacturacionDescargas(temporadaId);
      const temporada = temporadas.find((t) => String(t.id) === String(temporadaId));
      setDatos({ temporada, filas });
      setVerExcel(true);
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudo generar el reporte de descargas pendientes y facturadas"), life: 10000 });
    } finally {
      setGenerando(false);
    }
  };

  return (
    <>
      <Dialog header="Reporte de descargas pendientes y facturadas" visible={visible && !verExcel} onHide={onHide} style={{ width: "520px", maxWidth: "96vw" }} modal>
        <label htmlFor="temporadaReporte">Temporada *</label>
        <Dropdown
          id="temporadaReporte"
          value={temporadaId}
          options={temporadas.map((t) => ({ label: `${t.numeroResolucion || t.id} - ${t.empresa?.razonSocial || ""}`, value: t.id }))}
          onChange={(e) => setTemporadaId(e.value)}
          placeholder="Seleccione la temporada"
          filter
          className="w-full"
        />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "1rem" }}>
          <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={onHide} />
          <Button label="Generar reporte" icon="pi pi-file-excel" severity="success" onClick={generar} loading={generando} />
        </div>
      </Dialog>
      <TemporaryExcelViewer
        visible={visible && verExcel}
        onHide={() => {
          setVerExcel(false);
          onHide();
        }}
        data={datos}
        generateExcel={generarDescargasFacturacionExcel}
        fileName={`descargas_pendientes_facturadas_${datos?.temporada?.numeroResolucion || datos?.temporada?.id || "temporada"}.xlsx`}
        title="Descargas pendientes y facturadas"
      />
    </>
  );
}
