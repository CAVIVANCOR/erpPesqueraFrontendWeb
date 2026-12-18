// src/components/novedadPescaConsumo/liquidacion/LiquidacionEmbarcacionDialog.jsx
// Liquidación de pesca consumo de UNA embarcación: valores editables (cubetas, kg por cubeta, precios, porcentajes), resultado en vivo
// calculado por el servidor, impresión en PDF/Excel (visores genéricos) y PDF guardado con el componente genérico de PDF.
// Tiene dos modos con la misma pantalla:
//  - FINAL (por defecto): la liquidación de la embarcación; suma las liquidaciones parciales y lo que falte, agrega la katana (premio final),
//    lleva el número manual y el PDF guardado.
//  - PARCIAL (parcialId o nuevaParcial): se liquidan por partes las faenas y los gastos que el usuario marca, para ver su rentabilidad sin esperar
//    el fin de la novedad. No lleva katana ni número.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { confirmDialog, ConfirmDialog } from "primereact/confirmdialog";
import ReportFormatSelector from "../../reports/ReportFormatSelector";
import TemporaryPDFViewer from "../../reports/TemporaryPDFViewer";
import TemporaryExcelViewer from "../../reports/TemporaryExcelViewer";
import PDFGeneratedUploader from "../../pdf/PDFGeneratedUploader";
import {
  getLiquidacionEmbarcacion,
  calcularLiquidacionEmbarcacion,
  guardarLiquidacionEmbarcacion,
  getDisponiblesParcial,
  getLiquidacionParcial,
  calcularLiquidacionParcial,
  crearLiquidacionParcial,
  guardarLiquidacionParcial,
  eliminarLiquidacionParcial,
} from "../../../api/liquidacionPescaConsumo";
import { useAuthStore } from "../../../shared/stores/useAuthStore";
import { mensajeDeError } from "../../../utils/mensajeError";
import { generarLiquidacionEmbarcacionPDF } from "./generarLiquidacionEmbarcacionPDF";
import { generarLiquidacionEmbarcacionExcel } from "./generarLiquidacionEmbarcacionExcel";
import { dinero, fechaCorta, fechaCompleta, nombreArchivo } from "./formatoLiquidacion";

const PARAMETROS = [
  { clave: "porcentajeBaseLiqPesca", etiqueta: "% base de tripulantes", sufijo: " %", decimales: 2 },
  { clave: "cantPersonalCalcComisionMotorista", etiqueta: "Cantidad de personal (motorista)", decimales: 2 },
  { clave: "cantDivisoriaCalcComisionMotorista", etiqueta: "Divisor del motorista", decimales: 2 },
  { clave: "precioxKgCalculoComisionPatron", etiqueta: "Precio por kg del patrón (S/)", decimales: 2 },
  { clave: "precioKatanaPorKg", etiqueta: "Precio por kg de la katana para TODAS las faenas (S/)", decimales: 2, soloFinal: true },
  { clave: "precioGalonPetroleo", etiqueta: "Precio del galón para TODAS las faenas (S/)", decimales: 2, vacio: "El de cada faena" },
];
const etiqueta = { display: "block", fontWeight: "bold", marginBottom: 4, fontSize: "0.85rem" };
const rojoSiNegativo = (valor) => ({ color: Number(valor) < 0 ? "#c0392b" : undefined, fontWeight: "bold" });
// Columnas numéricas: título, cuerpo y subtotal alineados a la derecha
const NUM = { alignHeader: "right", bodyStyle: { textAlign: "right" }, footerStyle: { textAlign: "right" } };
const suma = (lista, campo) => (lista || []).reduce((total, fila) => total + Number(fila[campo] || 0), 0);
const subtotal = (valor, decimales = 2) => <strong style={rojoSiNegativo(valor)}>{dinero(valor, decimales)}</strong>;
// Aspecto común de todas las tablas de la liquidación: cuadrícula, filas alternas y orden por columna
const TABLA = { size: "small", showGridlines: true, stripedRows: true, removableSort: true };

export default function LiquidacionEmbarcacionDialog({ visible, onHide, novedadId, embarcacionId, parcialId = null, nuevaParcial = false, toast, readOnly = false, onGuardado }) {
  const esParcial = Boolean(parcialId) || nuevaParcial;
  // Id de la parcial en edición: una parcial nueva toma su id al guardarse por primera vez
  const [idParcial, setIdParcial] = useState(parcialId);
  const [calculo, setCalculo] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [numero, setNumero] = useState("");
  const [fecha, setFecha] = useState(null);
  const [observaciones, setObservaciones] = useState("");
  // Solo lo que el usuario editó: lo demás sigue el valor por defecto (descarga, faena o novedad)
  const [parametrosEdit, setParametrosEdit] = useState({});
  const [lineasEdit, setLineasEdit] = useState({});
  // Precios por faena (petróleo y katana) que el usuario editó: { faenaId: { precioGalonPetroleo, precioKatanaPorKg } }
  const [faenasEdit, setFaenasEdit] = useState({});
  // Parcial: lo que se marcó para incluir (ids como texto) y lo que se puede marcar
  const [disponibles, setDisponibles] = useState({ faenas: [], movimientos: [] });
  const [faenasSel, setFaenasSel] = useState([]);
  const [movsSel, setMovsSel] = useState([]);
  const [parcialAbierta, setParcialAbierta] = useState(null);
  // Se incrementa al vaciar un campo: fuerza a mostrar de nuevo el valor por defecto (un input controlado no se redibuja si su valor no cambió)
  const [reinicios, setReinicios] = useState(0);
  const [sucio, setSucio] = useState(false);
  const [formato, setFormato] = useState(false);
  const [verPdf, setVerPdf] = useState(false);
  const [verExcel, setVerExcel] = useState(false);
  const solicitud = useRef(0);

  const mostrarError = (error, accion) => toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 9000 });

  const armarEdicion = () => ({
    ...(esParcial ? { liquidacionId: idParcial, faenaIds: faenasSel, movimientoIds: movsSel } : { numeroLiquidacion: numero }),
    fechaLiquidacion: fecha ? fecha.toISOString() : null,
    observaciones,
    parametros: parametrosEdit,
    lineas: Object.entries(lineasEdit).map(([descargaId, valores]) => ({ descargaId, ...valores })),
    faenas: Object.entries(faenasEdit).map(([faenaId, valores]) => ({ faenaId, ...valores })),
  });

  const aplicarCalculo = (c) => {
    setCalculo(c);
    setNumero(c.liquidacion.numeroLiquidacion || "");
    setFecha(c.liquidacion.fechaLiquidacion ? new Date(c.liquidacion.fechaLiquidacion) : null);
    setObservaciones(c.liquidacion.observaciones || "");
    setParametrosEdit(Object.fromEntries(Object.entries(c.parametrosEditados || {}).filter(([, editado]) => editado).map(([k]) => [k, c.parametros[k]])));
    setLineasEdit(
      Object.fromEntries(
        c.ingresos.lineas
          // En la final solo se editan las líneas que ninguna parcial incluyó
          .filter((l) => !(l.liquidacionId && !c.liquidacion.esParcial) && Object.values(l.editado).some(Boolean))
          .map((l) => [String(l.descargaId), Object.fromEntries(Object.entries(l.editado).filter(([, e]) => e).map(([campo]) => [campo, l[campo]]))]),
      ),
    );
    setFaenasEdit(
      Object.fromEntries(
        (c.faenas || [])
          .map((f) => {
            // El petróleo de una faena que está en una parcial se edita en esa parcial; en la final solo se conserva su katana
            const propia = c.liquidacion.esParcial || !f.liquidacionId;
            const editado = { ...f.editado, galonesPetroleo: f.editado.galonesPetroleo && propia, precioGalonPetroleo: f.editado.precioGalonPetroleo && propia };
            const valorDe = { galonesPetroleo: f.galones, precioGalonPetroleo: f.precioGalon, precioKatanaPorKg: f.precioKatana };
            const valores = Object.fromEntries(Object.entries(editado).filter(([, e]) => e).map(([campo]) => [campo, valorDe[campo]]));
            return [String(f.faenaId), valores];
          })
          .filter(([, valores]) => Object.keys(valores).length > 0),
      ),
    );
    if (c.liquidacion.esParcial) {
      setFaenasSel((c.seleccion?.faenaIds || []).map(String));
      setMovsSel((c.seleccion?.movimientoIds || []).map(String));
    }
    setSucio(false);
  };

  useEffect(() => {
    if (!visible || !novedadId || !embarcacionId) return;
    setCargando(true);
    setCalculo(null);
    setIdParcial(parcialId);
    setFaenasSel([]);
    setMovsSel([]);
    setParametrosEdit({});
    setLineasEdit({});
    setFaenasEdit({});
    setSucio(false);
    const carga = esParcial
      ? Promise.all([getDisponiblesParcial(novedadId, embarcacionId, parcialId), parcialId ? getLiquidacionParcial(parcialId) : null]).then(([disp, c]) => {
          setDisponibles(disp);
          if (c) aplicarCalculo(c);
        })
      : getLiquidacionEmbarcacion(novedadId, embarcacionId).then(aplicarCalculo);
    carga.catch((error) => mostrarError(error, "No se pudo cargar la liquidación de la embarcación")).finally(() => setCargando(false));
  }, [visible, novedadId, embarcacionId, parcialId, nuevaParcial]);

  // Recalcula en el servidor (único origen del cálculo) poco después de cada edición, sin guardar
  useEffect(() => {
    if (!sucio || (!esParcial && !calculo)) return undefined;
    if (esParcial && faenasSel.length === 0) {
      setCalculo(null);
      return undefined;
    }
    const numeroSolicitud = ++solicitud.current;
    const espera = setTimeout(async () => {
      try {
        const nuevo = esParcial ? await calcularLiquidacionParcial(novedadId, embarcacionId, armarEdicion()) : await calcularLiquidacionEmbarcacion(novedadId, embarcacionId, armarEdicion());
        if (numeroSolicitud === solicitud.current) setCalculo(nuevo);
      } catch (error) {
        mostrarError(error, "No se pudo recalcular la liquidación");
      }
    }, 450);
    return () => clearTimeout(espera);
  }, [parametrosEdit, lineasEdit, faenasEdit, faenasSel, movsSel, numero, fecha]);

  // Al salir de un campo vacío se vuelve al valor por defecto y se muestra (no queda en blanco con un valor oculto detrás)
  const alSalir = (evento, hayEdicion, restaurar) => {
    if (hayEdicion && (evento.target.value === "" || evento.target.value === null)) {
      restaurar();
      setReinicios((r) => r + 1);
    }
  };
  const editarParametro = (clave, valor) => {
    setSucio(true);
    setParametrosEdit((previo) => {
      const siguiente = { ...previo };
      if (valor === null || valor === undefined) delete siguiente[clave];
      else siguiente[clave] = valor;
      return siguiente;
    });
  };
  const editarLinea = (descargaId, campo, valor) => {
    setSucio(true);
    setLineasEdit((previo) => {
      const linea = { ...(previo[descargaId] || {}) };
      if (valor === null || valor === undefined) delete linea[campo];
      else linea[campo] = valor;
      const siguiente = { ...previo, [descargaId]: linea };
      if (Object.keys(linea).length === 0) delete siguiente[descargaId];
      return siguiente;
    });
  };
  const editarFaena = (faenaId, campo, valor) => {
    setSucio(true);
    setFaenasEdit((previo) => {
      const faena = { ...(previo[faenaId] || {}) };
      if (valor === null || valor === undefined) delete faena[campo];
      else faena[campo] = valor;
      const siguiente = { ...previo, [faenaId]: faena };
      if (Object.keys(faena).length === 0) delete siguiente[faenaId];
      return siguiente;
    });
  };
  const restaurarFaena = (faenaId) => {
    setSucio(true);
    setFaenasEdit((previo) => {
      const siguiente = { ...previo };
      delete siguiente[faenaId];
      return siguiente;
    });
  };
  const restaurarLinea = (descargaId) => {
    setSucio(true);
    setLineasEdit((previo) => {
      const siguiente = { ...previo };
      delete siguiente[descargaId];
      return siguiente;
    });
  };
  const marcarFaenas = (filas) => {
    setSucio(true);
    setFaenasSel(filas.map((f) => String(f.id)));
  };
  const marcarMovimientos = (filas) => {
    setSucio(true);
    setMovsSel(filas.map((m) => String(m.id)));
  };

  const guardar = async () => {
    try {
      if (esParcial && faenasSel.length === 0) {
        toast?.current?.show({ severity: "warn", summary: "Falta marcar faenas", detail: "Marque al menos una faena para la liquidación parcial antes de guardarla.", life: 6000 });
        return;
      }
      setGuardando(true);
      const guardado = esParcial
        ? idParcial
          ? await guardarLiquidacionParcial(idParcial, armarEdicion())
          : await crearLiquidacionParcial(novedadId, embarcacionId, armarEdicion())
        : await guardarLiquidacionEmbarcacion(novedadId, embarcacionId, armarEdicion());
      if (esParcial) setIdParcial(guardado.liquidacion.id);
      aplicarCalculo(guardado);
      toast?.current?.show({
        severity: "success",
        summary: esParcial ? "Liquidación parcial guardada" : "Liquidación guardada",
        detail: esParcial
          ? `Se guardó la liquidación parcial ${guardado.liquidacion.orden} de ${guardado.embarcacion.nombre}: sus faenas y gastos ya no se ofrecen en otra parcial y la liquidación final de la embarcación los suma.`
          : `Se guardó la liquidación de ${guardado.embarcacion.nombre} con los valores indicados. Ya puede imprimirla o guardar su PDF.`,
        life: 7000,
      });
      onGuardado?.();
    } catch (error) {
      mostrarError(error, esParcial ? "No se pudo guardar la liquidación parcial" : "No se pudo guardar la liquidación");
    } finally {
      setGuardando(false);
    }
  };

  const eliminarParcial = () =>
    confirmDialog({
      message: "Sus faenas y gastos quedarán libres para otra liquidación parcial o para la final de la embarcación. ¿Eliminar esta liquidación parcial?",
      header: "Eliminar liquidación parcial",
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Sí, eliminar",
      rejectLabel: "No",
      acceptClassName: "p-button-danger",
      accept: async () => {
        try {
          await eliminarLiquidacionParcial(idParcial);
          toast?.current?.show({ severity: "success", summary: "Liquidación parcial eliminada", detail: "Sus faenas y gastos quedaron disponibles de nuevo.", life: 6000 });
          onGuardado?.();
          onHide();
        } catch (error) {
          mostrarError(error, "No se pudo eliminar la liquidación parcial");
        }
      },
    });

  // PDF guardado de la embarcación: se genera con el cálculo vigente y se sube con el módulo genérico de PDF (se enlaza a la liquidación)
  const generarYSubirPdf = async () => {
    try {
      const blob = await generarLiquidacionEmbarcacionPDF(calculo);
      const formData = new FormData();
      formData.append("file", blob, `LIQUIDACION-PESCA-CONSUMO-${calculo.liquidacion.id}.pdf`);
      formData.append("moduleName", "liquidacion-pesca-consumo");
      formData.append("entityId", calculo.liquidacion.id);
      const respuesta = await fetch(`${import.meta.env.VITE_API_URL}/pdf/upload`, { method: "POST", headers: { Authorization: `Bearer ${useAuthStore.getState().token}` }, body: formData });
      if (!respuesta.ok) throw new Error((await respuesta.json().catch(() => ({}))).error || "No se pudo subir el PDF al servidor");
      return { success: true, urlPdf: (await respuesta.json()).url };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  // El visor de Excel lee la empresa de data.empresa; se memoiza para que no regenere el archivo en cada render
  const datosExcel = useMemo(() => (calculo ? { ...calculo, empresa: calculo.novedad.empresa } : null), [calculo]);
  const r = calculo?.resumen;
  const nombreBase = calculo ? nombreArchivo(esParcial ? "liquidacion_parcial_consumo" : "liquidacion_consumo", calculo.embarcacion.nombre, esParcial ? calculo.liquidacion.orden : calculo.liquidacion.numeroLiquidacion) : "liquidacion_consumo";
  // En la final, lo que ya liquidó una parcial se muestra pero se edita en esa parcial
  const duenioParcial = (fila) => (!esParcial && fila.liquidacionId ? <Tag value={`Parcial ${fila.parcialOrden}`} severity="info" /> : null);
  // Celda editable de una descarga: muestra siempre el valor vigente (el editado o el de la descarga). Vaciarla vuelve al valor de la descarga.
  const celdaEditable = (l, campo, decimales) => {
    if (!esParcial && l.liquidacionId) return <span style={{ display: "block", textAlign: "right" }}>{dinero(l[campo], decimales)}</span>;
    const editado = lineasEdit[String(l.descargaId)]?.[campo];
    return (
      <InputNumber
        key={`${l.descargaId}-${campo}-${reinicios}`}
        value={editado ?? l[campo]}
        onValueChange={(e) => e.value !== null && e.value !== undefined && editarLinea(String(l.descargaId), campo, e.value)}
        onBlur={(e) => alSalir(e, editado !== undefined, () => editarLinea(String(l.descargaId), campo, null))}
        minFractionDigits={0}
        maxFractionDigits={decimales}
        min={0}
        disabled={readOnly}
        tooltip={editado !== undefined ? `Editado. Valor de la descarga: ${dinero(l.defecto?.[campo], decimales)}` : "Valor de la descarga (puede cambiarlo)"}
        tooltipOptions={{ position: "top" }}
        inputStyle={{ width: "100%", textAlign: "right", background: editado !== undefined ? "#fff9c4" : undefined }}
        style={{ width: "100%" }}
      />
    );
  };
  // Precio por faena (galón o katana): igual que la celda anterior, vaciarlo vuelve al precio por defecto de la faena
  const celdaPrecioFaena = (f, campo, valorActual, editable = true, ayuda = null) => {
    if (!editable) return <span style={{ display: "block", textAlign: "right" }}>{dinero(valorActual)}</span>;
    const editado = faenasEdit[String(f.faenaId)]?.[campo];
    return (
      <InputNumber
        key={`${f.faenaId}-${campo}-${reinicios}`}
        value={editado ?? valorActual}
        onValueChange={(e) => e.value !== null && e.value !== undefined && editarFaena(String(f.faenaId), campo, e.value)}
        onBlur={(e) => alSalir(e, editado !== undefined, () => editarFaena(String(f.faenaId), campo, null))}
        minFractionDigits={0}
        maxFractionDigits={2}
        min={0}
        disabled={readOnly}
        tooltip={ayuda || undefined}
        tooltipOptions={{ position: "top" }}
        inputStyle={{ width: "100%", textAlign: "right", background: editado !== undefined ? "#fff9c4" : undefined }}
        style={{ width: "100%" }}
      />
    );
  };

  const titulo = calculo
    ? esParcial
      ? `Liquidación parcial ${calculo.liquidacion.orden} de ${calculo.embarcacion.nombre} - ${calculo.novedad.nombre}`
      : `Liquidación de ${calculo.embarcacion.nombre} - ${calculo.novedad.nombre}`
    : esParcial
      ? "Nueva liquidación parcial"
      : "Liquidación de la embarcación";

  return (
    <Dialog header={titulo} visible={visible} style={{ width: "min(1200px, 97vw)" }} onHide={onHide} modal maximizable>
      {esParcial && <ConfirmDialog />}
      {cargando && <div style={{ textAlign: "center", padding: 24 }}><i className="pi pi-spin pi-spinner" style={{ fontSize: "2rem" }} /></div>}

      {esParcial && !cargando && (
        <>
          <Message
            severity="info"
            style={{ width: "100%", justifyContent: "flex-start", marginBottom: 8 }}
            text="Marque las faenas y los gastos o adelantos de esta liquidación parcial. Cada faena y cada gasto pertenece a una sola liquidación; la liquidación final de la embarcación suma todas las parciales, más lo que falte, y agrega la katana. Aquí no hay katana ni número de liquidación."
          />
          <div className="formgrid grid">
            <div className="field col-12 md:col-6">
              <DataTable
                value={disponibles.faenas}
                {...TABLA}
                dataKey="id"
                selectionMode="checkbox"
                selection={disponibles.faenas.filter((f) => faenasSel.includes(String(f.id)))}
                onSelectionChange={(e) => !readOnly && marcarFaenas(e.value)}
                emptyMessage="No quedan faenas libres: todas están en otras liquidaciones parciales"
                header={<strong>Faenas que entran en esta liquidación</strong>}
              >
                <Column selectionMode="multiple" style={{ width: 40 }} />
                <Column field="id" header="Faena" sortable style={{ width: 80 }} />
                <Column field="fecha" header="Fecha" sortable body={(f) => fechaCorta(f.fecha)} style={{ width: 90 }} footer={<strong>TOTAL</strong>} />
                <Column field="especie" header="Especie" sortable />
                <Column field="toneladas" header="TM" sortable body={(f) => dinero(f.toneladas, 3)} style={{ width: 100 }} {...NUM} footer={subtotal(suma(disponibles.faenas, "toneladas"), 3)} />
                <Column field="galones" header="Galones" sortable body={(f) => dinero(f.galones)} style={{ width: 100 }} {...NUM} footer={subtotal(suma(disponibles.faenas, "galones"))} />
              </DataTable>
            </div>
            <div className="field col-12 md:col-6">
              <DataTable
                value={disponibles.movimientos}
                {...TABLA}
                dataKey="id"
                selectionMode="checkbox"
                selection={disponibles.movimientos.filter((m) => movsSel.includes(String(m.id)))}
                onSelectionChange={(e) => !readOnly && marcarMovimientos(e.value)}
                emptyMessage="No hay gastos ni adelantos libres (deben estar marcados para la liquidación de tripulantes y validados por Tesorería)"
                header={<strong>Gastos y adelantos que entran en esta liquidación</strong>}
              >
                <Column selectionMode="multiple" style={{ width: 40 }} />
                <Column field="fecha" header="Fecha" sortable body={(m) => fechaCorta(m.fecha)} style={{ width: 90 }} footer={<strong>TOTAL</strong>} />
                <Column field="esAdelanto" header="Tipo" sortable body={(m) => <Tag value={m.esAdelanto ? "ADELANTO" : "GASTO"} severity={m.esAdelanto ? "warning" : "info"} />} style={{ width: 110 }} />
                <Column
                  field="sinOrigen"
                  header="Origen"
                  sortable
                  body={(m) =>
                    m.sinOrigen ? (
                      <Tag value={`SIN ORIGEN DE PESCA (${m.origenActual})`} severity="warning" tooltip={`Al guardar pasa a Pesca de Consumo, a esta novedad y al activo de ${disponibles.embarcacion || "la embarcación"}${m.activoActual ? ` (hoy: ${m.activoActual})` : ""}`} />
                    ) : m.reasignado ? (
                      <Tag value="REASIGNADO A ESTA NOVEDAD" severity="info" tooltip="Era un gasto urgente; quitándolo de esta parcial vuelve a su origen anterior" />
                    ) : (
                      <Tag value="PESCA DE CONSUMO" severity="success" />
                    )
                  }
                  style={{ width: 190 }}
                />
                <Column field="concepto" header="Concepto" sortable />
                <Column field="monto" header="Monto (S/)" sortable body={(m) => dinero(m.monto)} style={{ width: 120 }} {...NUM} footer={subtotal(suma(disponibles.movimientos, "monto"))} />
              </DataTable>
            </div>
          </div>
          {disponibles.movimientos.some((m) => m.sinOrigen && movsSel.includes(String(m.id))) && (
            <Message
              severity="warn"
              style={{ width: "100%", justifyContent: "flex-start", marginTop: 8 }}
              text={`Marcó ${disponibles.movimientos.filter((m) => m.sinOrigen && movsSel.includes(String(m.id))).length} gasto(s) urgente(s) sin origen de pesca. Al guardar pasarán a Pesca de Consumo, a esta novedad y al activo de ${disponibles.embarcacion || "la embarcación"}; también se actualiza ese activo en su orden de compra y en las líneas de su asiento que lo tenían. El movimiento de caja no cambia. Si los quita de esta parcial o la elimina, vuelven a su origen y activo anteriores.`}
            />
          )}
        </>
      )}
      {esParcial && !cargando && !calculo && <Message severity="warn" style={{ width: "100%", justifyContent: "flex-start", marginTop: 8 }} text="Marque al menos una faena para calcular la liquidación parcial." />}

      {calculo && (
        <>
          {calculo.advertencias.map((a, i) => <Message key={i} severity="warn" text={a} style={{ width: "100%", justifyContent: "flex-start", marginBottom: 6 }} />)}

          <div className="formgrid grid p-fluid" style={{ marginTop: 6 }}>
            {!esParcial && (
              <div className="field col-12 md:col-3">
                <label style={etiqueta}>N° de liquidación (manual)</label>
                <InputText value={numero} maxLength={30} onChange={(e) => { setSucio(true); setNumero(e.target.value); }} placeholder="Ej. 004-2026 FM" disabled={readOnly} />
              </div>
            )}
            <div className="field col-12 md:col-3">
              <label style={etiqueta}>Fecha de la liquidación</label>
              <Calendar value={fecha} onChange={(e) => { setSucio(true); setFecha(e.value); }} dateFormat="dd/mm/yy" showIcon disabled={readOnly} />
            </div>
            <div className="field col-12 md:col-3"><label style={etiqueta}>Patrón</label><InputText value={calculo.patron || "-"} disabled /></div>
            <div className="field col-12 md:col-3"><label style={etiqueta}>Motorista</label><InputText value={calculo.motorista || "-"} disabled /></div>
          </div>

          {!esParcial && (
            <>
              <h4 style={{ margin: "8px 0" }}>Liquidaciones parciales <small style={{ color: "#666", fontWeight: "normal" }}>(se suman en esta liquidación final)</small></h4>
              <DataTable value={calculo.parciales || []} {...TABLA} dataKey="id" emptyMessage="Aún no hay liquidaciones parciales: puede liquidar por partes las faenas que marque y ver su rentabilidad antes de cerrar la novedad">
                <Column field="orden" header="Parcial" sortable body={(p) => <strong>{p.orden}</strong>} style={{ width: 80 }} footer={<strong>TOTAL</strong>} />
                <Column field="fechaLiquidacion" header="Fecha" sortable body={(p) => fechaCompleta(p.fechaLiquidacion)} style={{ width: 110 }} />
                <Column header="Faenas" body={(p) => p.faenaIds.join(", ")} />
                <Column field="toneladas" header="TM" sortable body={(p) => dinero(p.toneladas, 3)} style={{ width: 100 }} {...NUM} footer={subtotal(suma(calculo.parciales, "toneladas"), 3)} />
                <Column field="resumen.totalIngresos" header="Ingresos" sortable body={(p) => dinero(p.resumen.totalIngresos)} style={{ width: 120 }} {...NUM} footer={subtotal((calculo.parciales || []).reduce((t, p) => t + p.resumen.totalIngresos, 0))} />
                <Column field="resumen.totalEgresos" header="Egresos" sortable body={(p) => dinero(p.resumen.totalEgresos)} style={{ width: 120 }} {...NUM} footer={subtotal((calculo.parciales || []).reduce((t, p) => t + p.resumen.totalEgresos, 0))} />
                <Column field="resumen.utilidad" header="Utilidad" sortable body={(p) => <span style={rojoSiNegativo(p.resumen.utilidad)}>{dinero(p.resumen.utilidad)}</span>} style={{ width: 120 }} {...NUM} footer={subtotal((calculo.parciales || []).reduce((t, p) => t + p.resumen.utilidad, 0))} />
                <Column field="resumen.totalPorPagar" header="Por pagar" sortable body={(p) => <span style={rojoSiNegativo(p.resumen.totalPorPagar)}>{dinero(p.resumen.totalPorPagar)}</span>} style={{ width: 120 }} {...NUM} footer={subtotal((calculo.parciales || []).reduce((t, p) => t + p.resumen.totalPorPagar, 0))} />
                <Column header="" body={(p) => <Button type="button" label="Abrir" icon="pi pi-folder-open" size="small" text onClick={() => setParcialAbierta({ id: p.id })} />} style={{ width: 90 }} />
              </DataTable>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4, flexWrap: "wrap", gap: 6 }}>
                <small style={{ color: "#666" }}>
                  Pendiente de liquidar en la final: {calculo.resto?.faenaIds.length || 0} faena(s) y {calculo.resto?.cantidadMovimientos || 0} gasto(s) o adelanto(s).
                </small>
                <Button type="button" label="Nueva liquidación parcial" icon="pi pi-plus" size="small" severity="help" outlined disabled={readOnly || !calculo.resto?.faenaIds.length} onClick={() => setParcialAbierta({ nueva: true })} tooltip={!calculo.resto?.faenaIds.length ? "Todas las faenas ya están en liquidaciones parciales" : "Liquida por partes las faenas que marque"} />
              </div>
            </>
          )}

          <h4 style={{ margin: "8px 0" }}>Valores del cálculo <small style={{ color: "#666", fontWeight: "normal" }}>(en amarillo lo que usted cambió; lo demás usa el valor por defecto{!esParcial && calculo.parciales?.length ? "; aplican a lo que ninguna parcial incluyó" : ""})</small></h4>
          <div className="formgrid grid p-fluid">
            {PARAMETROS.filter((p) => !(esParcial && p.soloFinal)).map((p) => (
              <div key={p.clave} className="field col-12 md:col-4">
                <label style={etiqueta}>{p.etiqueta}</label>
                <InputNumber
                  key={`${p.clave}-${reinicios}`}
                  value={parametrosEdit[p.clave] ?? calculo.parametros[p.clave]}
                  onValueChange={(e) => e.value !== null && e.value !== undefined && editarParametro(p.clave, e.value)}
                  onBlur={(e) => alSalir(e, parametrosEdit[p.clave] !== undefined, () => editarParametro(p.clave, null))}
                  minFractionDigits={0}
                  maxFractionDigits={p.decimales}
                  min={0}
                  suffix={p.sufijo}
                  placeholder={p.vacio}
                  disabled={readOnly}
                  inputStyle={{ background: parametrosEdit[p.clave] !== undefined ? "#fff9c4" : undefined }}
                />
                {parametrosEdit[p.clave] !== undefined && <small style={{ cursor: "pointer", color: "#1976d2" }} onClick={() => { editarParametro(p.clave, null); setReinicios((r) => r + 1); }}>Volver al valor por defecto{calculo.defectoParametros[p.clave] != null ? ` (${dinero(calculo.defectoParametros[p.clave])})` : ""}</small>}
              </div>
            ))}
          </div>

          <h4 style={{ margin: "8px 0" }}>Ingresos: cubetas × kg por cubeta = peso (el que se usa en todo el cálculo)</h4>
          <DataTable value={calculo.ingresos.lineas} {...TABLA} dataKey="descargaId" emptyMessage="La embarcación no tiene descargas en esta novedad">
            <Column field="fecha" header="Fecha" sortable body={(l) => fechaCorta(l.fecha)} style={{ width: 80 }} footer={<strong>TOTAL</strong>} />
            {!esParcial && <Column field="parcialOrden" header="Liquidación" sortable body={(l) => duenioParcial(l) || <Tag value="Final" severity="success" />} style={{ width: 100 }} />}
            <Column field="especie" header="Especie" sortable />
            <Column field="nroCubetas" header="Cubetas" sortable body={(l) => celdaEditable(l, "nroCubetas", 2)} style={{ width: 120 }} {...NUM} footer={subtotal(calculo.ingresos.totalCubetas, 2)} />
            <Column field="kgPorCubeta" header="Kg por cubeta" sortable body={(l) => celdaEditable(l, "kgPorCubeta", 3)} style={{ width: 130 }} {...NUM} />
            <Column field="kg" header="Kg" sortable body={(l) => dinero(l.kg, 1)} style={{ width: 110 }} {...NUM} footer={subtotal(calculo.ingresos.totalKg, 1)} />
            <Column field="tm" header="TM" sortable body={(l) => dinero(l.tm, 3)} style={{ width: 90 }} {...NUM} footer={subtotal(calculo.ingresos.totalTm, 3)} />
            <Column field="precioPorKg" header="Precio por kg" sortable body={(l) => celdaEditable(l, "precioPorKg", 2)} style={{ width: 120 }} {...NUM} footer={subtotal(calculo.ingresos.totalKg > 0 ? calculo.ingresos.total / calculo.ingresos.totalKg : 0)} />
            <Column field="total" header="Total (S/)" sortable body={(l) => dinero(l.total)} style={{ width: 120 }} {...NUM} footer={subtotal(calculo.ingresos.total)} />
            <Column
              header=""
              body={(l) => (lineasEdit[String(l.descargaId)] ? <Button type="button" icon="pi pi-undo" rounded text severity="warning" tooltip="Volver a los valores de la descarga" onClick={() => { restaurarLinea(String(l.descargaId)); setReinicios((x) => x + 1); }} /> : null)}
              style={{ width: 50 }}
            />
          </DataTable>
          <small style={{ color: "#666" }}>
            Los kg salen de cubetas × kg por cubeta. Si vacía un campo vuelve al valor de la descarga (el que muestra la tabla); en amarillo, lo que usted cambió. El precio del pie es el promedio por kg.
          </small>

          <h4 style={{ margin: "12px 0 6px" }}>Egresos</h4>
          <DataTable
            value={calculo.faenas || []}
            {...TABLA}
            dataKey="faenaId"
            emptyMessage="La embarcación no tiene faenas en esta novedad"
            header={<strong>{esParcial ? "Rentabilidad por faena: ingrese aquí los galones consumidos y su precio" : "Por faena: galones consumidos, precio del petróleo y katana (ingréselos aquí)"}</strong>}
          >
            <Column field="fecha" header="Fecha" sortable body={(f) => fechaCorta(f.fecha)} style={{ width: 80 }} footer={<strong>TOTAL</strong>} />
            <Column field="faenaId" header="Faena" sortable style={{ width: 70 }} />
            {!esParcial && <Column field="parcialOrden" header="Liquidación" sortable body={(f) => duenioParcial(f) || <Tag value="Final" severity="success" />} style={{ width: 100 }} />}
            <Column field="kg" header="Kg descargados" sortable body={(f) => dinero(f.kg, 1)} style={{ width: 120 }} {...NUM} footer={subtotal(suma(calculo.faenas, "kg"), 1)} />
            <Column field="ingresos" header="Ingresos" sortable body={(f) => dinero(f.ingresos)} style={{ width: 110 }} {...NUM} footer={subtotal(suma(calculo.faenas, "ingresos"))} />
            <Column
              field="galones"
              header="Galones consumidos"
              sortable
              body={(f) => celdaPrecioFaena(f, "galonesPetroleo", f.galones, esParcial || !f.liquidacionId, `Ingrese los galones consumidos. Referencia aproximada de la descarga: abastecido ${dinero(f.referenciaAbastecido)} · calculado por millas ${dinero(f.referenciaCalculado)}`)}
              style={{ width: 130 }}
              {...NUM}
              footer={subtotal(suma(calculo.faenas, "galones"))}
            />
            <Column field="precioGalon" header="Precio del galón" sortable body={(f) => celdaPrecioFaena(f, "precioGalonPetroleo", f.precioGalon, esParcial || !f.liquidacionId)} style={{ width: 130 }} {...NUM} />
            <Column field="totalPetroleo" header="Petróleo (S/)" sortable body={(f) => dinero(f.totalPetroleo)} style={{ width: 110 }} {...NUM} footer={subtotal(suma(calculo.faenas, "totalPetroleo"))} />
            <Column field="utilidad" header="Utilidad faena" sortable body={(f) => <span style={rojoSiNegativo(f.utilidad)}>{dinero(f.utilidad)}</span>} style={{ width: 120 }} {...NUM} footer={subtotal(suma(calculo.faenas, "utilidad"))} />
            {!esParcial && <Column field="kgKatana" header="Kg de katana" sortable body={(f) => dinero(f.kgKatana, 3)} style={{ width: 110 }} {...NUM} footer={subtotal(suma(calculo.faenas, "kgKatana"), 3)} />}
            {!esParcial && <Column field="precioKatana" header="Precio kg katana" sortable body={(f) => celdaPrecioFaena(f, "precioKatanaPorKg", f.precioKatana)} style={{ width: 130 }} {...NUM} />}
            {!esParcial && <Column field="totalKatana" header="Katana (S/)" sortable body={(f) => dinero(f.totalKatana)} style={{ width: 110 }} {...NUM} footer={subtotal(suma(calculo.faenas, "totalKatana"))} />}
            <Column
              header=""
              body={(f) => (faenasEdit[String(f.faenaId)] ? <Button type="button" icon="pi pi-undo" rounded text severity="warning" tooltip={`Volver a los valores por defecto de la faena (galones ${dinero(f.galonesDefecto)}; galón ${dinero(f.precioGalonDefecto)}${esParcial ? "" : `; katana ${dinero(f.precioKatanaDefecto)}`})`} onClick={() => { restaurarFaena(String(f.faenaId)); setReinicios((x) => x + 1); }} /> : null)}
              style={{ width: 50 }}
            />
          </DataTable>
          <DataTable value={calculo.gastos.lineas} {...TABLA} style={{ marginTop: 8 }} emptyMessage="Sin gastos marcados para la liquidación de tripulantes en las entregas a rendir" header={<strong>Gastos de la entrega a rendir (marcados y validados por Tesorería)</strong>}>
            <Column field="fecha" header="Fecha" sortable body={(l) => fechaCorta(l.fecha)} style={{ width: 90 }} footer={<strong>TOTAL</strong>} />
            {!esParcial && <Column field="parcialOrden" header="Liquidación" sortable body={(l) => duenioParcial(l) || <Tag value="Final" severity="success" />} style={{ width: 100 }} />}
            <Column field="grupo" header="Grupo" sortable style={{ width: 180 }} />
            <Column field="concepto" header="Concepto" sortable />
            <Column field="monto" header="Monto (S/)" sortable body={(l) => dinero(l.monto)} style={{ width: 130 }} {...NUM} footer={subtotal(calculo.gastos.total)} />
          </DataTable>
          <DataTable value={calculo.adelantos.lineas} {...TABLA} style={{ marginTop: 8 }} emptyMessage="Sin adelantos a tripulantes" header={<strong>Adelantos a tripulantes</strong>}>
            <Column field="fecha" header="Fecha" sortable body={(l) => fechaCorta(l.fecha)} style={{ width: 90 }} footer={<strong>TOTAL</strong>} />
            {!esParcial && <Column field="parcialOrden" header="Liquidación" sortable body={(l) => duenioParcial(l) || <Tag value="Final" severity="success" />} style={{ width: 100 }} />}
            <Column field="concepto" header="Concepto" sortable />
            <Column field="monto" header="Monto (S/)" sortable body={(l) => dinero(l.monto)} style={{ width: 130 }} {...NUM} footer={subtotal(calculo.adelantos.total)} />
          </DataTable>


          <h4 style={{ margin: "12px 0 6px" }}>{esParcial ? "Resumen de la liquidación parcial (rentabilidad)" : "Resumen (suma de las parciales, más lo que falte, más la katana)"}</h4>
          <table style={{ width: "100%", maxWidth: 640, borderCollapse: "collapse" }}>
            <tbody>
              {[
                ["TOTAL INGRESOS", r.totalIngresos],
                ["TOTAL EGRESOS (petróleo + gastos)", -r.totalEgresos],
                ["UTILIDAD", r.utilidad, true],
                [`BASE TRIPULANTES (${dinero(calculo.parametros.porcentajeBaseLiqPesca, 0)} %)`, r.baseTripulantes, true],
                ["ADELANTOS A TRIPULANTES", -r.totalAdelantos],
                ["TOTAL POR COBRAR", r.totalPorCobrar, true],
                ["MOTORISTA", r.motorista],
                [`PATRON (${dinero(calculo.ingresos.totalKg, 1)} kg × ${dinero(calculo.parametros.precioxKgCalculoComisionPatron)})`, r.patron],
                ["TOTAL POR PAGAR", r.totalPorPagar, true],
                ...(esParcial
                  ? []
                  : [
                      [`KATANA (${dinero(r.katana.tnTotal, 3)} TN → ${dinero(r.katana.kg, 0)} kg × ${dinero(r.katana.precioPorKg)})`, r.katana.total],
                      ["TOTAL", r.totalFinal, true],
                    ]),
              ].map(([texto, valor, resaltar]) => (
                <tr key={texto} style={{ background: resaltar ? "#eef3f8" : undefined }}>
                  <td style={{ border: "1px solid #ccc", padding: "4px 8px", fontWeight: resaltar ? "bold" : "normal" }}>{texto}</td>
                  <td style={{ border: "1px solid #ccc", padding: "4px 8px", textAlign: "right", ...rojoSiNegativo(valor), fontWeight: resaltar ? "bold" : "normal" }}>{dinero(valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="field" style={{ marginTop: 12 }}>
            <label style={etiqueta}>Observaciones</label>
            <InputTextarea value={observaciones} rows={2} maxLength={250} onChange={(e) => { setSucio(true); setObservaciones(e.target.value); }} disabled={readOnly} style={{ width: "100%" }} />
          </div>

          {!esParcial && (
            <>
              <h4 style={{ margin: "12px 0 6px" }}>PDF guardado de la liquidación</h4>
              <PDFGeneratedUploader
                generatePdfFunction={generarYSubirPdf}
                pdfData={calculo}
                moduleName="liquidacion-pesca-consumo"
                entityId={calculo.liquidacion.id}
                fileName={`${nombreBase}.pdf`}
                buttonLabel="Generar y guardar PDF"
                buttonIcon="pi pi-file-pdf"
                buttonClassName="p-button-success"
                disabled={!calculo.liquidacion.id || sucio || readOnly}
                warningMessage={!calculo.liquidacion.id ? "Guarde la liquidación antes de generar su PDF." : sucio ? "Tiene cambios sin guardar: guárdelos para que el PDF los incluya." : null}
                infoMessage="El PDF guardado queda ligado a la liquidación de esta embarcación."
                toast={toast}
                viewerHeight="500px"
                onGenerateComplete={() => onGuardado?.()}
                initialPdfUrl={calculo.liquidacion.urlLiquidacionPdf}
              />
            </>
          )}
        </>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        {sucio && <Tag value="CAMBIOS SIN GUARDAR" severity="warning" />}
        {calculo && <Button type="button" label="Imprimir / Excel" icon="pi pi-print" outlined onClick={() => setFormato(true)} />}
        {esParcial && idParcial && <Button type="button" label="Eliminar parcial" icon="pi pi-trash" severity="danger" outlined disabled={readOnly} onClick={eliminarParcial} />}
        <Button type="button" label="Cerrar" icon="pi pi-times" severity="secondary" onClick={onHide} />
        <Button type="button" label={esParcial ? "Guardar liquidación parcial" : "Guardar liquidación"} icon="pi pi-check" severity="success" loading={guardando} disabled={readOnly || !sucio || (esParcial && faenasSel.length === 0)} onClick={guardar} />
      </div>

      {calculo && (
        <>
          <ReportFormatSelector visible={formato} onHide={() => setFormato(false)} onSelectPDF={() => setVerPdf(true)} onSelectExcel={() => setVerExcel(true)} title={esParcial ? "Liquidación parcial" : "Liquidación de la embarcación"} />
          <TemporaryPDFViewer visible={verPdf} onHide={() => setVerPdf(false)} data={calculo} generatePDF={generarLiquidacionEmbarcacionPDF} fileName={`${nombreBase}.pdf`} title={esParcial ? "Liquidación parcial de pesca consumo" : "Liquidación de pesca consumo"} />
          <TemporaryExcelViewer visible={verExcel} onHide={() => setVerExcel(false)} data={datosExcel} generateExcel={generarLiquidacionEmbarcacionExcel} fileName={`${nombreBase}.xlsx`} title={esParcial ? "Liquidación parcial de pesca consumo" : "Liquidación de pesca consumo"} />
        </>
      )}

      {/* Liquidación parcial abierta desde la final (misma pantalla en modo parcial) */}
      {!esParcial && parcialAbierta && (
        <LiquidacionEmbarcacionDialog
          visible
          onHide={() => setParcialAbierta(null)}
          novedadId={novedadId}
          embarcacionId={embarcacionId}
          parcialId={parcialAbierta.id || null}
          nuevaParcial={Boolean(parcialAbierta.nueva)}
          toast={toast}
          readOnly={readOnly}
          onGuardado={async () => {
            onGuardado?.();
            // La final suma las parciales: se vuelve a calcular con lo que ya estaba en edición
            try {
              const nuevo = await calcularLiquidacionEmbarcacion(novedadId, embarcacionId, armarEdicion());
              setCalculo(nuevo);
            } catch (error) {
              mostrarError(error, "No se pudo actualizar la liquidación final con la parcial");
            }
          }}
        />
      )}
    </Dialog>
  );
}
