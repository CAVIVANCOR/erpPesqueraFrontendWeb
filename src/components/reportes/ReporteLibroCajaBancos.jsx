// src/components/reportes/ReporteLibroCajaBancos.jsx
// Botón "Libro Caja y Bancos" de Movimientos de Caja. Emite, en PDF y en Excel:
//  - Libro OFICIAL (Formato 1.1 efectivo / 1.2 cuenta corriente): sale de los ASIENTOS contables, solo aprobados. Si el periodo tiene asientos pendientes pregunta si se quieren
//    incluir (borrador, no oficial): estamos en etapa de prueba y los asientos aún no se aprueban.
//  - Control de Tesorería: el mismo formato armado desde los movimientos de caja, para cruzarlo con el libro oficial.
import React, { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Calendar } from "primereact/calendar";
import { SelectButton } from "primereact/selectbutton";
import TemporaryPDFViewer from "../reports/TemporaryPDFViewer";
import TemporaryExcelViewer from "../reports/TemporaryExcelViewer";
import { generarLibroCajaBancosPDF } from "./LibroCajaBancosPDF";
import { generarLibroCajaBancosExcel } from "./LibroCajaBancosExcel";
import { getLibroCajaBancos, getControlTesoreriaCajaBancos } from "../../api/contabilidad/libroCajaBancos";
import { mensajeDeError } from "../../utils/mensajeError";

const TIPOS = [
  { label: "Libro oficial (asientos)", value: "OFICIAL" },
  { label: "Control de Tesorería", value: "CONTROL" },
];
const FORMATOS = [
  { label: "1.2 Cuenta corriente (bancos)", value: "1.2" },
  { label: "1.1 Efectivo (cajas)", value: "1.1" },
];
const LIBROS = [
  { label: "Fiscal", value: "FISCAL" },
  { label: "Gerencial (todo)", value: "GERENCIAL" },
];

// Mes anterior completo: el que normalmente se imprime
const rangoPorDefecto = () => {
  const hoy = new Date();
  return [new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1), new Date(hoy.getFullYear(), hoy.getMonth(), 0)];
};

/**
 * @param {number|string} props.empresaId - Empresa elegida en la pantalla (obligatoria)
 * @param {Date[]} props.rangoFechas - Rango de fechas de los filtros de la pantalla (se propone como periodo)
 * @param {string} props.libro - "FISCAL" | "GERENCIAL" | null: libro de los filtros de la pantalla
 * @param {Object} props.toast - Ref del Toast de la pantalla
 */
export default function ReporteLibroCajaBancos({ empresaId, rangoFechas, libro, toast, disabled = false, className = "p-button-success" }) {
  const [visible, setVisible] = useState(false);
  const [rango, setRango] = useState(null);
  const [libroElegido, setLibroElegido] = useState("FISCAL");
  const [formato, setFormato] = useState("1.2");
  const [tipo, setTipo] = useState("OFICIAL");
  const [cargando, setCargando] = useState(null); // "pdf" | "excel" mientras consulta
  const [datos, setDatos] = useState(null);
  const [verPdf, setVerPdf] = useState(false);
  const [verExcel, setVerExcel] = useState(false);
  const [avisoPendientes, setAvisoPendientes] = useState(null); // { salida, resultado } cuando el periodo tiene asientos pendientes

  useEffect(() => {
    if (!visible) return;
    setRango(rangoFechas?.[0] ? [rangoFechas[0], rangoFechas[1] || rangoFechas[0]] : rangoPorDefecto());
    setLibroElegido(libro === "GERENCIAL" ? "GERENCIAL" : "FISCAL");
  }, [visible]);

  const mostrar = (resultado, salida) => {
    setDatos(resultado);
    if (salida === "pdf") setVerPdf(true);
    else setVerExcel(true);
  };

  const emitir = async (salida, incluirPendientes = false) => {
    if (!empresaId) {
      toast?.current?.show({ severity: "warn", summary: "Falta la empresa", detail: "Seleccione la empresa del Libro de Caja y Bancos.", life: 6000 });
      return;
    }
    if (!rango?.[0]) {
      toast?.current?.show({ severity: "warn", summary: "Falta el periodo", detail: "Indique la fecha desde y la fecha hasta del Libro de Caja y Bancos.", life: 6000 });
      return;
    }
    try {
      setCargando(salida);
      const filtros = { empresaId, fechaDesde: rango[0], fechaHasta: rango[1] || rango[0], esGerencial: libroElegido === "GERENCIAL", formato };
      const resultado = tipo === "OFICIAL" ? await getLibroCajaBancos({ ...filtros, incluirPendientes }) : await getControlTesoreriaCajaBancos(filtros);
      // Libro oficial con asientos pendientes en el periodo: se pregunta antes de seguir
      if (tipo === "OFICIAL" && !incluirPendientes && resultado.pendientesExcluidos > 0) {
        setAvisoPendientes({ salida, resultado });
        return;
      }
      mostrar(resultado, salida);
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudo generar el Libro de Caja y Bancos", detail: mensajeDeError(error, "No se pudo generar el Libro de Caja y Bancos"), life: 12000 });
    } finally {
      setCargando(null);
    }
  };

  const periodoArchivo = String(datos?.periodo || "").replace(/[^A-Za-z0-9]+/g, "_");
  const nombreArchivo = (extension) =>
    `${datos?.borrador ? "BORRADOR_" : ""}${tipo === "CONTROL" ? "ControlTesoreria" : "LibroCajaBancos"}_${datos?.formato || ""}_${datos?.empresa?.ruc || ""}_${periodoArchivo}.${extension}`;
  const tituloVisor = `${tipo === "CONTROL" ? "Control de Tesorería" : "Libro de Caja y Bancos"} ${datos?.formato || ""}${datos?.borrador ? " (BORRADOR)" : ""}`;

  return (
    <>
      <Button
        label="Libro Caja y Bancos"
        icon="pi pi-book"
        className={className}
        onClick={() => setVisible(true)}
        disabled={disabled}
        tooltip="Libro de Caja y Bancos SUNAT (formatos 1.1 y 1.2) en PDF y Excel"
        tooltipOptions={{ position: "top" }}
        type="button"
      />
      <Dialog header="Libro de Caja y Bancos" visible={visible} onHide={() => setVisible(false)} style={{ width: "600px" }} modal>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div>
            <label style={{ fontWeight: "bold", display: "block" }}>Reporte</label>
            <SelectButton value={tipo} options={TIPOS} onChange={(e) => e.value && setTipo(e.value)} />
            <small style={{ color: "#607d8b", display: "block", marginTop: 4 }}>
              {tipo === "OFICIAL"
                ? "El libro contable que se declara a SUNAT: sale de los asientos (solo aprobados) y debe coincidir con el Mayor."
                : "El mismo formato armado desde los movimientos de caja de Tesorería, para cruzarlo con el libro oficial. No es el libro oficial."}
            </small>
          </div>
          <div>
            <label style={{ fontWeight: "bold", display: "block" }}>Formato</label>
            <SelectButton value={formato} options={FORMATOS} onChange={(e) => e.value && setFormato(e.value)} />
            <small style={{ color: "#607d8b" }}>El 1.1 cubre las cajas (cuentas 101 a 103) y el 1.2 las cuentas bancarias (104 a 107).</small>
          </div>
          <div>
            <label htmlFor="rangoLibroCaja" style={{ fontWeight: "bold", display: "block" }}>Periodo (desde - hasta) *</label>
            <Calendar id="rangoLibroCaja" value={rango} onChange={(e) => setRango(e.value)} selectionMode="range" readOnlyInput dateFormat="dd/mm/yy" showIcon showButtonBar style={{ width: "100%" }} />
          </div>
          <div>
            <label style={{ fontWeight: "bold", display: "block" }}>Libro</label>
            <SelectButton value={libroElegido} options={LIBROS} onChange={(e) => e.value && setLibroElegido(e.value)} />
          </div>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <Button label="Ver PDF" icon="pi pi-file-pdf" className="p-button-danger" onClick={() => emitir("pdf")} loading={cargando === "pdf"} disabled={!!cargando} />
            <Button label="Ver Excel" icon="pi pi-file-excel" className="p-button-success" onClick={() => emitir("excel")} loading={cargando === "excel"} disabled={!!cargando} />
          </div>
        </div>
      </Dialog>

      <Dialog
        header="Asientos pendientes de aprobación"
        visible={!!avisoPendientes}
        onHide={() => setAvisoPendientes(null)}
        style={{ width: "560px" }}
        modal
        footer={
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={() => setAvisoPendientes(null)} />
            <Button
              label="Solo aprobados (oficial)"
              icon="pi pi-check"
              className="p-button-secondary"
              onClick={() => {
                const { salida, resultado } = avisoPendientes;
                setAvisoPendientes(null);
                mostrar(resultado, salida);
              }}
            />
            <Button
              label="Sí, incluir pendientes (borrador)"
              icon="pi pi-exclamation-triangle"
              className="p-button-warning"
              onClick={() => {
                const { salida } = avisoPendientes;
                setAvisoPendientes(null);
                emitir(salida, true);
              }}
            />
          </div>
        }
      >
        <p style={{ marginTop: 0 }}>
          El periodo tiene <b>{avisoPendientes?.resultado?.pendientesExcluidos}</b> asiento(s) de efectivo <b>pendientes de aprobación</b>. El libro oficial solo incluye asientos aprobados.
        </p>
        <p>
          ¿Desea generarlo como <b>BORRADOR</b> incluyendo los pendientes? Saldrá rotulado "BORRADOR - NO OFICIAL" y es solo para uso interno.
        </p>
      </Dialog>

      {verPdf && <TemporaryPDFViewer visible={verPdf} onHide={() => setVerPdf(false)} data={datos} generatePDF={generarLibroCajaBancosPDF} fileName={nombreArchivo("pdf")} title={tituloVisor} />}
      {verExcel && <TemporaryExcelViewer visible={verExcel} onHide={() => setVerExcel(false)} data={datos} generateExcel={generarLibroCajaBancosExcel} fileName={nombreArchivo("xlsx")} title={tituloVisor} />}
    </>
  );
}
