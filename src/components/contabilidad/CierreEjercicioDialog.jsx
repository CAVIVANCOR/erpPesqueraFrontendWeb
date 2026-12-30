// src/components/contabilidad/CierreEjercicioDialog.jsx
// Cierre del ejercicio guiado: vista previa de los dos asientos (cierre de gestión contra la 89 y apertura del año siguiente), avisos que el usuario debe aceptar
// expresamente (asientos pendientes, descuadres, cuentas fuera del PCGE) y generación o reversión. Los asientos nacen PENDIENTES: se aprueban en Asientos Contables.
import React, { useCallback, useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { TabView, TabPanel } from "primereact/tabview";
import { Tag } from "primereact/tag";
import { formatearNumero, formatearFecha } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";
import { getVistaPreviaCierre, generarCierreEjercicio, revertirCierreEjercicio } from "../../api/contabilidad/cierreEjercicio";

const COLORES = {
  verde: { fondo: "#e8f5e9", borde: "#43a047", texto: "#1b5e20" },
  azul: { fondo: "#e3f2fd", borde: "#1e88e5", texto: "#0d47a1" },
  naranja: { fondo: "#fff3e0", borde: "#fb8c00", texto: "#e65100" },
  rojo: { fondo: "#fdecea", borde: "#e53935", texto: "#b71c1c" },
};

const Caja = ({ color, titulo, children }) => {
  const c = COLORES[color];
  return (
    <div style={{ background: c.fondo, border: `1px solid ${c.borde}`, borderLeft: `6px solid ${c.borde}`, borderRadius: 8, padding: "8px 14px", color: c.texto, flex: "1 1 280px" }}>
      {titulo && <div style={{ fontWeight: 800, marginBottom: 2 }}>{titulo}</div>}
      <div style={{ fontSize: "0.88rem" }}>{children}</div>
    </div>
  );
};

const Cifra = ({ etiqueta, valor, color }) => (
  <div style={{ flex: "1 1 180px", border: "1px solid var(--surface-border)", borderRadius: 8, padding: "8px 12px", textAlign: "right" }}>
    <div style={{ fontSize: "0.75rem", color: "#607d8b", textAlign: "left" }}>{etiqueta}</div>
    <div style={{ fontSize: "1.25rem", fontWeight: 800, color: color || "inherit" }}>{valor}</div>
  </div>
);

export default function CierreEjercicioDialog({ visible, onHide, empresaId, toast }) {
  const anioActual = new Date().getFullYear();
  const [anio, setAnio] = useState(anioActual);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [generarApertura, setGenerarApertura] = useState(true);
  const [resultado, setResultado] = useState(null);
  const [reversion, setReversion] = useState(false);
  const [motivo, setMotivo] = useState("");

  const mostrar = useCallback((severity, summary, detail) => toast?.current?.show({ severity, summary, detail, life: severity === "error" ? 9000 : 6000 }), [toast]);

  const cargar = useCallback(async () => {
    if (!visible || !empresaId) return;
    setCargando(true);
    setResultado(null);
    setConfirmar(false);
    try {
      setDatos(await getVistaPreviaCierre(empresaId, anio));
    } catch (error) {
      setDatos(null);
      mostrar("error", "No se pudo calcular el cierre", mensajeDeError(error, "No se pudo calcular el cierre del ejercicio"));
    } finally {
      setCargando(false);
    }
  }, [visible, empresaId, anio, mostrar]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const generar = async () => {
    setProcesando(true);
    try {
      const resp = await generarCierreEjercicio({ empresaId, anio, confirmar, generarApertura });
      setResultado(resp.data);
      mostrar("success", "Cierre generado", resp.mensaje);
      await cargar();
      setResultado(resp.data);
    } catch (error) {
      mostrar("error", "No se pudo generar el cierre", mensajeDeError(error, "No se pudo generar el cierre del ejercicio"));
    } finally {
      setProcesando(false);
    }
  };

  const revertir = async () => {
    setProcesando(true);
    try {
      const resp = await revertirCierreEjercicio({ empresaId, anio, motivo });
      mostrar("success", "Cierre revertido", resp.mensaje);
      setReversion(false);
      setMotivo("");
      await cargar();
    } catch (error) {
      mostrar("error", "No se pudo revertir el cierre", mensajeDeError(error, "No se pudo revertir el cierre del ejercicio"));
    } finally {
      setProcesando(false);
    }
  };

  const anios = Array.from({ length: 6 }, (_, i) => ({ label: String(anioActual - 4 + i), value: anioActual - 4 + i }));
  const hayExistentes = (datos?.existentes?.length || 0) > 0;
  const hayAprobados = datos?.existentes?.some((e) => e.estado === "APROBADO");
  const puedeGenerar = datos && !datos.bloqueos.length && !hayExistentes && (!datos.requiereConfirmacion || confirmar);
  const colorResultado = datos?.cierre.tipoResultado === "PERDIDA" ? "#b71c1c" : "#1b5e20";
  const numero = (v) => formatearNumero(v, 2);

  return (
    <Dialog header={`Cierre del ejercicio ${anio}${datos ? ` - ${datos.empresa.razonSocial}` : ""}`} visible={visible} onHide={() => !procesando && onHide()} style={{ width: "96vw", maxWidth: 1250 }} modal>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "end", marginBottom: 10 }}>
        <div>
          <label style={{ display: "block", fontWeight: 600, fontSize: "0.85rem" }}>Ejercicio</label>
          <Dropdown value={anio} options={anios} onChange={(e) => setAnio(e.value)} style={{ width: 130 }} disabled={procesando} />
        </div>
        <Caja color="azul" titulo="¿Qué hace este proceso?">
          Genera dos asientos del <b>Libro Diario fiscal</b> en soles: el <b>cierre</b> (31/12/{anio}), que salda las cuentas de gestión (clases 6, 7, 8 y 9) contra la cuenta 89, y la <b>apertura</b> (01/01/{anio + 1}), que
          traslada los saldos finales de las cuentas de balance. Quedan <b>PENDIENTES</b>: se aprueban en Asientos Contables. Se puede revertir.
        </Caja>
      </div>

      {cargando && <p>Calculando el cierre...</p>}

      {datos && (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
            <Cifra etiqueta="Ingresos (clase 7)" valor={`S/ ${numero(datos.cierre.totalIngresos)}`} />
            <Cifra etiqueta="Gastos y costos (clases 6, 8, 9)" valor={`S/ ${numero(datos.cierre.totalGastos)}`} />
            <Cifra etiqueta={`Resultado: ${datos.cierre.tipoResultado === "PERDIDA" ? "PÉRDIDA" : "UTILIDAD"} → cuenta ${datos.cierre.cuentaResultado?.codigoCuenta || "89"}`} valor={`S/ ${numero(Math.abs(datos.cierre.resultado))}`} color={colorResultado} />
            <Cifra etiqueta={`Apertura ${anio + 1}: saldos de balance`} valor={`${datos.apertura.totalLineas} líneas · S/ ${numero(datos.apertura.totalDebe)}`} />
          </div>

          {datos.bloqueos.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
              <Caja color="rojo" titulo="No se puede generar todavía">
                {datos.bloqueos.map((b) => <div key={b}>• {b}</div>)}
              </Caja>
            </div>
          )}

          {hayExistentes && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 10 }}>
              <Caja color="verde" titulo="Este ejercicio ya tiene sus asientos de cierre">
                {datos.existentes.map((e) => (
                  <div key={e.id}>
                    <b>{e.numeroAsiento}</b> · {e.tipo === "CIERRE" ? "Cierre" : "Apertura"} · {formatearFecha(e.fecha)} · S/ {numero(e.total)} · <Tag severity={e.estado === "APROBADO" ? "success" : "warning"} value={e.estado} />
                  </div>
                ))}
                <div style={{ marginTop: 4 }}>Para corregir algo, revierta el cierre y genérelo de nuevo.</div>
              </Caja>
              <Button type="button" severity="warning" outlined icon="pi pi-undo" label="Revertir cierre" onClick={() => setReversion(true)} disabled={procesando} />
            </div>
          )}

          {datos.avisos.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
              {datos.avisos.some((a) => a.nivel === "alerta") && (
                <Caja color="naranja" titulo="Revise antes de generar (requieren su confirmación)">
                  {datos.avisos.filter((a) => a.nivel === "alerta").map((a) => <div key={a.texto} style={{ marginBottom: 3 }}>• {a.texto}</div>)}
                </Caja>
              )}
              {datos.avisos.some((a) => a.nivel === "info") && (
                <Caja color="azul" titulo="Para su información">
                  {datos.avisos.filter((a) => a.nivel === "info").map((a) => <div key={a.texto} style={{ marginBottom: 3 }}>• {a.texto}</div>)}
                </Caja>
              )}
            </div>
          )}

          <TabView>
            <TabPanel header={`Asiento de cierre (${datos.cierre.lineas.length + 1} líneas)`}>
              <DataTable value={datos.cierre.lineas} size="small" stripedRows showGridlines scrollable scrollHeight="320px" emptyMessage="Sin cuentas de gestión con saldo">
                <Column field="codigoCuenta" header="Cuenta" style={{ width: "7rem" }} />
                <Column field="nombreCuenta" header="Denominación" />
                <Column header="C. costo" body={(l) => l.centroCostoId || "-"} align="right" alignHeader="right" style={{ width: "6rem" }} />
                <Column header="Debe" body={(l) => (l.debe ? numero(l.debe) : "")} align="right" alignHeader="right" style={{ width: "10rem" }} />
                <Column header="Haber" body={(l) => (l.haber ? numero(l.haber) : "")} align="right" alignHeader="right" style={{ width: "10rem" }} />
              </DataTable>
              <div style={{ marginTop: 8, textAlign: "right", fontWeight: 700 }}>
                Se completa con {datos.cierre.tipoResultado === "PERDIDA" ? "pérdida" : "utilidad"} a la cuenta {datos.cierre.cuentaResultado?.codigoCuenta || "89"}: S/ {numero(Math.abs(datos.cierre.resultado))}
              </div>
            </TabPanel>
            <TabPanel header={`Asiento de apertura ${anio + 1} (${datos.apertura.cuentas.length} cuentas)`}>
              <DataTable value={datos.apertura.cuentas} size="small" stripedRows showGridlines scrollable scrollHeight="320px" emptyMessage="Sin saldos de balance">
                <Column field="codigoCuenta" header="Cuenta" style={{ width: "7rem" }} />
                <Column field="nombreCuenta" header="Denominación" />
                <Column field="lineas" header="Líneas" align="right" alignHeader="right" style={{ width: "5rem" }} />
                <Column header="Debe" body={(c) => (c.debe ? numero(c.debe) : "")} align="right" alignHeader="right" style={{ width: "10rem" }} />
                <Column header="Haber" body={(c) => (c.haber ? numero(c.haber) : "")} align="right" alignHeader="right" style={{ width: "10rem" }} />
              </DataTable>
              <div style={{ marginTop: 8, textAlign: "right", fontWeight: 700 }}>
                El resultado S/ {numero(Math.abs(datos.apertura.resultadoTrasladado))} se traslada a {datos.apertura.cuentaResultado?.codigoCuenta || "la cuenta 59"} (por regularizar hasta que la Junta General lo apruebe).
                Las cuentas de terceros se trasladan por entidad y documento ({datos.apertura.totalLineas} líneas).
              </div>
            </TabPanel>
          </TabView>

          {resultado && (
            <div style={{ display: "flex", marginTop: 10 }}>
              <Caja color="verde" titulo="Cierre generado">
                <div>Cierre <b>{resultado.cierre.numeroAsiento}</b> · {resultado.cierre.lineas} líneas · S/ {numero(resultado.cierre.total)}</div>
                {resultado.apertura && <div>Apertura <b>{resultado.apertura.numeroAsiento}</b> · {resultado.apertura.lineas} líneas · S/ {numero(resultado.apertura.total)}{resultado.periodoEneroCreado ? ` · se creó el período Enero ${anio + 1}` : ""}</div>}
                <div style={{ marginTop: 4 }}>Quedaron PENDIENTES: revíselos y apruébelos en Asientos Contables.</div>
              </Caja>
            </div>
          )}

          {!hayExistentes && datos.bloqueos.length === 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18, marginTop: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Checkbox inputId="chkApertura" checked={generarApertura} onChange={(e) => setGenerarApertura(e.checked)} disabled={procesando} />
                <label htmlFor="chkApertura">Generar también el asiento de apertura del 01/01/{anio + 1}</label>
              </div>
              {datos.requiereConfirmacion && (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Checkbox inputId="chkConfirmar" checked={confirmar} onChange={(e) => setConfirmar(e.checked)} disabled={procesando} />
                  <label htmlFor="chkConfirmar" style={{ fontWeight: 700, color: "#e65100" }}>Leí los avisos y deseo generar el cierre de todos modos</label>
                </div>
              )}
              <span style={{ flex: 1 }} />
              <Button type="button" icon="pi pi-lock" label="Generar cierre" loading={procesando} disabled={!puedeGenerar} onClick={generar} />
            </div>
          )}
        </>
      )}

      <Dialog visible={reversion} onHide={() => !procesando && setReversion(false)} header="Revertir el cierre del ejercicio" style={{ width: "34rem" }} modal
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button type="button" label="Mejor no" icon="pi pi-times" severity="secondary" outlined disabled={procesando} onClick={() => setReversion(false)} />
            <Button type="button" label="Sí, revertir" icon="pi pi-undo" severity="warning" loading={procesando} disabled={hayAprobados && !motivo.trim()} onClick={revertir} />
          </div>
        }>
        <Caja color="naranja" titulo="¿Qué va a pasar?">
          Los asientos de cierre y apertura PENDIENTES se eliminan y los APROBADOS se anulan. Las cuentas de gestión recuperan sus saldos y la apertura de {anio + 1} desaparece.
        </Caja>
        {hayAprobados && (
          <div style={{ marginTop: 10 }}>
            <label style={{ display: "block", fontWeight: 600 }}>Motivo de la anulación *</label>
            <InputText value={motivo} onChange={(e) => setMotivo(e.target.value)} style={{ width: "100%" }} maxLength={200} />
          </div>
        )}
      </Dialog>
    </Dialog>
  );
}
