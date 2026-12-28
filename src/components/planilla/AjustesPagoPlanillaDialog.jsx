// src/components/planilla/AjustesPagoPlanillaDialog.jsx
/**
 * Ajustes de pago de una planilla: corrigen la diferencia de pocos soles entre lo que la boleta calcula y lo que realmente se pagó.
 * Se escriben a mano en la tabla (pocos trabajadores) o se cargan desde un Excel (masivo). Importe con signo:
 *   + se pagó de MÁS    → concepto AJUSTE_PAGO_DE_MAS   (Debe 659306 gasto)
 *   - se pagó de MENOS  → concepto AJUSTE_PAGO_DE_MENOS (Haber 759902 ingreso)
 * Son montos netos: no afectan aportes (AFP/ONP, EsSalud, 5.ª), beneficios (CTS, gratificación, vacaciones) ni PLAME.
 * Solo para planillas PENDIENTES; al regenerar, las correcciones manuales se pierden y se vuelven a cargar.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { cargarAjustesPlanilla } from "../../api/recursosHumanos/planilla";
import { mensajeDeError } from "../../utils/mensajeError";

// La planilla gerencial solo calcula conceptos ES_GERENCIAL, así que tiene su propio par de conceptos de ajuste
const codigosAjuste = (tipoPlanilla) =>
  tipoPlanilla === "GERENCIAL"
    ? { mas: "AJUSTE_PAGO_DE_MAS_GERENCIAL", menos: "AJUSTE_PAGO_DE_MENOS_GERENCIAL" }
    : { mas: "AJUSTE_PAGO_DE_MAS", menos: "AJUSTE_PAGO_DE_MENOS" };
// Mismo tope que valida el servidor (MAXIMO_AJUSTE_PAGO_PLANILLA)
const MAXIMO_AJUSTE = 200;
const redondear = (valor) => Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
const moneda = (valor) => Number(valor || 0).toLocaleString("es-PE", { style: "currency", currency: "PEN" });
const signo = (valor) => (valor > 0 ? "+" : valor < 0 ? "-" : "");
const normalizar = (texto) => String(texto ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

export default function AjustesPagoPlanillaDialog({ visible, onHide, planilla, toast, onGuardado }) {
  const [ajustes, setAjustes] = useState({});
  const [motivo, setMotivo] = useState("AJUSTE DE PAGO DE PLANILLA");
  const [buscar, setBuscar] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [avisoExcel, setAvisoExcel] = useState(null);
  const archivoRef = useRef(null);

  // Una fila por boleta: el ajuste que ya tenía (concepto AJUSTE_PAGO_*) y el neto sin ese ajuste
  const { mas: CODIGO_MAS, menos: CODIGO_MENOS } = codigosAjuste(planilla?.tipoPlanilla);
  const filas = useMemo(
    () =>
      (planilla?.trabajadores || []).map((t) => {
        const mas = (t.conceptos || []).find((c) => c.conceptoPlanilla?.codigo === CODIGO_MAS);
        const menos = (t.conceptos || []).find((c) => c.conceptoPlanilla?.codigo === CODIGO_MENOS);
        const actual = redondear(Number(mas?.monto || 0) - Number(menos?.monto || 0));
        return {
          id: String(t.id),
          documento: String(t.personal?.numeroDocumento || "").trim(),
          nombre: `${t.personal?.apellidos || ""} ${t.personal?.nombres || ""}`.trim(),
          netoSinAjuste: redondear(Number(t.totalNeto) - actual),
          actual,
          tieneConceptos: Boolean(mas && menos),
        };
      }),
    [planilla, CODIGO_MAS, CODIGO_MENOS],
  );

  useEffect(() => {
    if (!visible) return;
    setAjustes(Object.fromEntries(filas.map((f) => [f.id, f.actual])));
    setAvisoExcel(null);
    setBuscar("");
  }, [visible, filas]);

  const valorDe = (fila) => Number(ajustes[fila.id] ?? fila.actual ?? 0);
  const cambiados = filas.filter((f) => redondear(valorDe(f)) !== f.actual);
  const filasVisibles = filas.filter((f) => !buscar.trim() || normalizar(`${f.documento} ${f.nombre}`).includes(normalizar(buscar)));
  const totalMas = redondear(filas.reduce((s, f) => s + Math.max(0, valorDe(f)), 0));
  const totalMenos = redondear(filas.reduce((s, f) => s + Math.max(0, -valorDe(f)), 0));
  const sinConceptos = filas.length > 0 && filas.some((f) => !f.tieneConceptos);

  const descargarPlantilla = () => {
    const datos = [["Documento", "Trabajador", "Neto calculado", "Ajuste (+ pagó de más / - pagó de menos)"]];
    filas.forEach((f) => datos.push([f.documento, f.nombre, f.netoSinAjuste, f.actual || ""]));
    const hoja = XLSX.utils.aoa_to_sheet(datos);
    hoja["!cols"] = [{ wch: 14 }, { wch: 42 }, { wch: 16 }, { wch: 40 }];
    // El documento va como texto: un DNI con ceros a la izquierda no debe perderlos
    filas.forEach((_, i) => {
      const celda = hoja[XLSX.utils.encode_cell({ r: i + 1, c: 0 })];
      if (celda) celda.t = "s";
    });
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Ajustes");
    XLSX.writeFile(libro, `AJUSTES-PAGO-PLANILLA-${planilla?.id}.xlsx`);
  };

  const leerExcel = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    try {
      const libro = XLSX.read(await archivo.arrayBuffer(), { type: "array" });
      const hoja = libro.Sheets[libro.SheetNames[0]];
      const datos = XLSX.utils.sheet_to_json(hoja, { header: 1, raw: true, defval: "" });
      const encabezado = (datos[0] || []).map(normalizar);
      const colDocumento = encabezado.findIndex((h) => h.startsWith("documento") || h === "dni");
      const colAjuste = encabezado.findIndex((h) => h.startsWith("ajuste") || h === "importe");
      if (colDocumento < 0 || colAjuste < 0) {
        throw new Error('El Excel debe tener las columnas "Documento" y "Ajuste". Descargue la plantilla para ver el formato.');
      }
      const porDocumento = new Map(filas.map((f) => [f.documento, f]));
      const nuevos = { ...ajustes };
      const desconocidos = [];
      const invalidos = [];
      let leidos = 0;
      datos.slice(1).forEach((fila, i) => {
        const documento = String(fila[colDocumento] ?? "").trim();
        const crudo = fila[colAjuste];
        if (!documento || crudo === "" || crudo === null || crudo === undefined) return;
        const importe = redondear(typeof crudo === "number" ? crudo : Number(String(crudo).replace(",", ".")));
        if (!Number.isFinite(importe) || Math.abs(importe) > MAXIMO_AJUSTE) return invalidos.push(`fila ${i + 2} (${documento}): ${crudo}`);
        const destino = porDocumento.get(documento);
        if (!destino) return desconocidos.push(documento);
        nuevos[destino.id] = importe;
        leidos += 1;
      });
      setAjustes(nuevos);
      setAvisoExcel({ leidos, desconocidos, invalidos });
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudo leer el Excel", detail: error.message || "Archivo no válido", life: 8000 });
    }
  };

  const guardar = async () => {
    if (cambiados.length === 0) return;
    setGuardando(true);
    try {
      const respuesta = await cargarAjustesPlanilla(planilla.id, {
        filas: cambiados.map((f) => ({ documento: f.documento, importe: redondear(valorDe(f)) })),
        motivo: motivo.trim() || "AJUSTE DE PAGO DE PLANILLA",
      });
      toast?.current?.show({ severity: "success", summary: "Ajustes cargados", detail: `Se cargaron ${respuesta.cargados} ajuste(s) de pago en la planilla.`, life: 5000 });
      onGuardado?.();
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudieron cargar los ajustes", detail: mensajeDeError(error, "No se pudieron cargar los ajustes de pago"), life: 12000 });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog
      header={`Ajustes de pago · ${planilla?.descripcion || ""}`}
      visible={visible}
      onHide={guardando ? () => {} : onHide}
      style={{ width: "95vw", maxWidth: "1100px" }}
      modal
      maximizable
      footer={
        <div className="flex flex-wrap align-items-center justify-content-between gap-2">
          <span>
            <b>{cambiados.length}</b> cambio(s) · pagado de más <b style={{ color: "#c62828" }}>{moneda(totalMas)}</b> · pagado de menos <b style={{ color: "#2e7d32" }}>{moneda(totalMenos)}</b>
          </span>
          <div className="flex gap-2">
            <Button label="Cancelar" icon="pi pi-times" severity="secondary" onClick={onHide} disabled={guardando} />
            <Button label={`Aplicar ${cambiados.length} ajuste(s)`} icon="pi pi-check" severity="success" onClick={guardar} loading={guardando} disabled={cambiados.length === 0 || sinConceptos} />
          </div>
        </div>
      }
    >
      <Message
        severity="info"
        className="w-full mb-3"
        style={{ justifyContent: "flex-start" }}
        content={
          <div>
            <b>Cómo funciona:</b> escriba el ajuste de cada trabajador, o cargue un Excel con las columnas <i>Documento</i> y <i>Ajuste</i>.
            <ul className="m-0 mt-1 pl-4">
              <li><Tag severity="danger" value="+" /> se pagó de <b>más</b> → gasto <b>659306</b> al Debe</li>
              <li><Tag severity="success" value="-" /> se pagó de <b>menos</b> → ingreso <b>759902</b> al Haber</li>
              <li>Es un monto neto: no afecta AFP/ONP, EsSalud, 5.ª, CTS, gratificación ni vacaciones, y no se declara en PLAME. Máximo {moneda(MAXIMO_AJUSTE)} por trabajador.</li>
            </ul>
          </div>
        }
      />

      {sinConceptos && (
        <Message
          severity="warn"
          className="w-full mb-3"
          style={{ justifyContent: "flex-start" }}
          text={`Algunas boletas no tienen los conceptos de ajuste (${CODIGO_MAS} / ${CODIGO_MENOS}). Créelos y actívelos en Conceptos de Planilla y regenere la planilla.`}
        />
      )}
      {avisoExcel && (
        <Message
          severity={avisoExcel.desconocidos.length + avisoExcel.invalidos.length > 0 ? "warn" : "success"}
          className="w-full mb-3"
          style={{ justifyContent: "flex-start" }}
          content={
            <div>
              Excel leído: <b>{avisoExcel.leidos}</b> ajuste(s) cargados en la tabla. Revíselos y pulse <b>Aplicar</b>.
              {avisoExcel.desconocidos.length > 0 && <div>Documentos que no están en esta planilla (se ignoraron): {avisoExcel.desconocidos.slice(0, 10).join(", ")}{avisoExcel.desconocidos.length > 10 ? "..." : ""}</div>}
              {avisoExcel.invalidos.length > 0 && <div>Importes no válidos o mayores a {moneda(MAXIMO_AJUSTE)} (se ignoraron): {avisoExcel.invalidos.slice(0, 10).join("; ")}</div>}
            </div>
          }
        />
      )}

      <div className="flex flex-wrap align-items-center gap-2 mb-3 p-2 surface-100 border-round">
        <Button label="Descargar plantilla Excel" icon="pi pi-download" severity="success" outlined size="small" onClick={descargarPlantilla} disabled={filas.length === 0} />
        <Button label="Cargar Excel" icon="pi pi-file-excel" severity="success" size="small" onClick={() => archivoRef.current?.click()} disabled={filas.length === 0} />
        <input ref={archivoRef} type="file" accept=".xlsx,.xls" style={{ display: "none" }} onChange={leerExcel} />
        <span className="p-input-icon-left" style={{ flex: "1 1 14rem" }}>
          <i className="pi pi-search" />
          <InputText value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por documento o nombre" style={{ width: "100%" }} />
        </span>
        <InputText value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} placeholder="Motivo del ajuste" style={{ flex: "1 1 16rem" }} />
        <Button label="Limpiar cambios" icon="pi pi-filter-slash" severity="secondary" outlined size="small" onClick={() => setAjustes(Object.fromEntries(filas.map((f) => [f.id, f.actual])))} disabled={cambiados.length === 0} />
      </div>

      <DataTable value={filasVisibles} dataKey="id" size="small" stripedRows showGridlines removableSort paginator rows={15} rowsPerPageOptions={[10, 15, 25, 50]} scrollable scrollHeight="45vh" emptyMessage="La planilla no tiene boletas">
        <Column field="documento" header="Documento" sortable style={{ width: "8rem" }} />
        <Column field="nombre" header="Trabajador" sortable />
        <Column field="netoSinAjuste" header="Neto calculado" sortable body={(f) => moneda(f.netoSinAjuste)} style={{ width: "9rem", textAlign: "right" }} />
        <Column
          header="Ajuste (+ de más / - de menos)"
          style={{ width: "13rem" }}
          body={(f) => (
            <InputNumber
              value={valorDe(f)}
              onValueChange={(e) => setAjustes((actuales) => ({ ...actuales, [f.id]: e.value ?? 0 }))}
              mode="decimal"
              minFractionDigits={2}
              maxFractionDigits={2}
              min={-MAXIMO_AJUSTE}
              max={MAXIMO_AJUSTE}
              disabled={guardando || !f.tieneConceptos}
              inputStyle={{ width: "100%", textAlign: "right", fontWeight: redondear(valorDe(f)) !== f.actual ? "bold" : "normal" }}
              style={{ width: "100%" }}
            />
          )}
        />
        <Column
          header="Concepto"
          style={{ width: "10rem" }}
          body={(f) => {
            const v = valorDe(f);
            if (!v) return null;
            return <Tag severity={v > 0 ? "danger" : "success"} value={v > 0 ? "GASTO 659306" : "INGRESO 759902"} />;
          }}
        />
        <Column
          header="Neto a pagar"
          style={{ width: "9rem", textAlign: "right" }}
          body={(f) => <b>{moneda(redondear(f.netoSinAjuste + valorDe(f)))}</b>}
        />
        <Column
          header="Estado"
          style={{ width: "8rem" }}
          body={(f) => (redondear(valorDe(f)) !== f.actual ? <Tag severity="warning" value="SIN APLICAR" /> : f.actual ? <Tag severity="info" value={`${signo(f.actual)}${moneda(Math.abs(f.actual))}`} /> : null)}
        />
      </DataTable>
    </Dialog>
  );
}
