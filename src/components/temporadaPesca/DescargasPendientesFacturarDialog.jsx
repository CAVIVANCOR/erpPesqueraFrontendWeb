// src/components/temporadaPesca/DescargasPendientesFacturarDialog.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { Dropdown } from "primereact/dropdown";
import { Toast } from "primereact/toast";
import { getDescargasPendientesFacturar } from "../../api/descargaFaenaPesca";
import { mensajeDeError } from "../../utils/mensajeError";
import { formatearNumero, formatearFecha } from "../../utils/utils";

/**
 * Selector de DESCARGAS PENDIENTES DE FACTURAR de Pesca Industrial, usado al armar una Pre-Factura de Ventas.
 * Muestra las descargas de la empresa que aún no están en una prefactura. Las seleccionadas (de un solo cliente)
 * pasan a ser una línea cada una del detalle de la venta, con toneladas y precio editables: manda la orden de
 * servicio del cliente, no la descarga. Al continuar se abre el formulario normal de Pre-Factura, y al guardarlo
 * la página liga las descargas con la venta.
 *
 * onContinuar({ clienteId, empresaId, unidadNegocioId, resolucion, numeroOrden, lineas: [{ descargaId, productoId, toneladas, precio, observaciones }] })
 */
export default function DescargasPendientesFacturarDialog({ visible, onHide, empresaId, onContinuar }) {
  const toast = useRef(null);
  const [descargas, setDescargas] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [temporadaFiltro, setTemporadaFiltro] = useState(null);
  const [seleccion, setSeleccion] = useState([]);
  // Valores editables por descarga: { [id]: { toneladas, precio } }
  const [lineas, setLineas] = useState({});
  const [precioMasivo, setPrecioMasivo] = useState(null);
  const [numeroOrden, setNumeroOrden] = useState("");

  const aviso = (severity, summary, detail, life = 6000) => toast.current?.show({ severity, summary, detail, life });

  const cargar = useCallback(async () => {
    if (!empresaId) return;
    setCargando(true);
    try {
      setDescargas(await getDescargasPendientesFacturar({ empresaId }));
    } catch (error) {
      aviso("error", "Error", mensajeDeError(error, "No se pudieron cargar las descargas pendientes de facturar"), 8000);
    } finally {
      setCargando(false);
    }
  }, [empresaId]);

  useEffect(() => {
    if (!visible) return;
    setSeleccion([]);
    setLineas({});
    setPrecioMasivo(null);
    setNumeroOrden("");
    setTemporadaFiltro(null);
    cargar();
  }, [visible, cargar]);

  const temporadas = useMemo(() => {
    const mapa = new Map();
    descargas.forEach((d) => d.temporada && mapa.set(String(d.temporada.id), d.temporada));
    return [...mapa.values()];
  }, [descargas]);

  const visibles = useMemo(
    () => (temporadaFiltro ? descargas.filter((d) => String(d.temporadaPescaId) === String(temporadaFiltro)) : descargas),
    [descargas, temporadaFiltro],
  );

  // Valor vigente de una línea: lo editado o, si no se editó, el tonelaje descargado y sin precio
  const lineaDe = (d) => ({
    toneladas: lineas[d.id]?.toneladas ?? Number(d.toneladas || 0),
    precio: lineas[d.id]?.precio ?? null,
  });
  const editar = (id, campo, valor) => setLineas((prev) => ({ ...prev, [id]: { ...prev[id], [campo]: valor } }));
  const importeDe = (d) => (Number(lineaDe(d).toneladas) || 0) * (Number(lineaDe(d).precio) || 0);
  const seleccionada = (d) => seleccion.some((s) => s.id === d.id);

  const totales = useMemo(
    () => ({
      toneladas: seleccion.reduce((s, d) => s + (Number(lineaDe(d).toneladas) || 0), 0),
      subtotal: seleccion.reduce((s, d) => s + importeDe(d), 0),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seleccion, lineas],
  );

  const aplicarPrecioMasivo = () => {
    if (!(precioMasivo > 0)) return aviso("warn", "Precio inválido", "Ingrese un precio por tonelada mayor a cero para aplicarlo a las descargas seleccionadas.");
    setLineas((prev) => {
      const siguiente = { ...prev };
      seleccion.forEach((d) => (siguiente[d.id] = { ...siguiente[d.id], precio: precioMasivo }));
      return siguiente;
    });
  };

  const continuar = () => {
    if (!seleccion.length) return aviso("warn", "Falta seleccionar", "Seleccione las descargas que liquida la orden de servicio.");

    // Una prefactura es de un solo cliente: se nombran los clientes mezclados para que el usuario corrija la selección
    const clientes = [...new Map(seleccion.map((d) => [String(d.clienteId), d.cliente?.razonSocial || `cliente ${d.clienteId}`])).values()];
    if (clientes.length > 1) return aviso("warn", "Clientes distintos", `La prefactura debe ser de un solo cliente. Seleccionó descargas de: ${clientes.join(", ")}.`, 9000);
    if (!seleccion[0].clienteId) return aviso("warn", "Sin cliente", "Las descargas seleccionadas no tienen cliente asignado: complételo en la descarga antes de facturarla.");

    if (!numeroOrden.trim()) return aviso("warn", "Campo obligatorio", "Ingrese el número de la orden de servicio.");
    const sinProducto = seleccion.find((d) => !d.productoId);
    if (sinProducto) return aviso("warn", "Sin producto", `La especie ${sinProducto.especie?.nombre || ""} no tiene un producto activo: cree o active un producto con esa especie en el maestro de Productos.`, 9000);
    const sinPrecio = seleccion.find((d) => !(Number(lineaDe(d).precio) > 0));
    if (sinPrecio) return aviso("warn", "Campo obligatorio", `Ingrese el precio por tonelada de la descarga del ${formatearFecha(sinPrecio.fechaHoraInicioDescarga)} (${sinPrecio.faenaPesca?.embarcacion?.matricula || "sin embarcación"}).`);
    const sinToneladas = seleccion.find((d) => !(Number(lineaDe(d).toneladas) > 0));
    if (sinToneladas) return aviso("warn", "Campo obligatorio", `Las toneladas de la descarga del ${formatearFecha(sinToneladas.fechaHoraInicioDescarga)} deben ser mayores a cero.`);

    onContinuar({
      clienteId: seleccion[0].clienteId,
      empresaId,
      // Unidad de negocio y resolución de la temporada de las descargas, para preseleccionar la venta
      unidadNegocioId: seleccion[0].temporada?.unidadNegocioId ?? null,
      resolucion: [...new Set(seleccion.map((d) => d.temporada?.numeroResolucion).filter(Boolean))].join(", "),
      descargasIds: seleccion.map((d) => d.id),
      numeroOrden: numeroOrden.trim(),
      lineas: seleccion.map((d) => ({
        descargaId: Number(d.id),
        productoId: d.productoId,
        toneladas: lineaDe(d).toneladas,
        precio: lineaDe(d).precio,
        // La línea identifica la descarga: es el texto que usa el reporte para valorizarla
        observaciones: `DESCARGA ${d.id} - ${d.faenaPesca?.embarcacion?.matricula || "S/E"} - ${formatearFecha(d.fechaHoraInicioDescarga)}`,
      })),
    });
  };

  return (
    <Dialog header="Descargas pendientes de facturar - Pesca Industrial" visible={visible} onHide={onHide} style={{ width: "1200px", maxWidth: "98vw" }} modal>
      <Toast ref={toast} />
      <p style={{ marginTop: 0 }}>
        Descargas que aún no están en una prefactura. Seleccione las que liquida la orden de servicio de <b>un solo cliente</b>: cada una será una
        línea de la prefactura, con toneladas y precio editables. Las marcadas "Sin finalizar" no tienen el stock cargado: finalícelas antes de
        generar la salida de stock.
      </p>

      <div style={{ marginBottom: "0.5rem", maxWidth: "340px" }}>
        <Dropdown
          value={temporadaFiltro}
          options={temporadas.map((t) => ({ label: t.numeroResolucion || String(t.id), value: t.id }))}
          onChange={(e) => setTemporadaFiltro(e.value)}
          placeholder="Todas las temporadas"
          showClear
          className="w-full"
        />
      </div>

      <DataTable
        value={visibles}
        loading={cargando}
        selection={seleccion}
        onSelectionChange={(e) => setSeleccion(e.value)}
        dataKey="id"
        size="small"
        stripedRows
        emptyMessage="No hay descargas pendientes de facturar."
        scrollable
        scrollHeight="320px"
      >
        <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} />
        <Column header="Fecha descarga" body={(d) => formatearFecha(d.fechaHoraInicioDescarga)} />
        <Column header="Temporada" body={(d) => d.temporada?.numeroResolucion || "-"} />
        <Column header="Embarcación" body={(d) => d.faenaPesca?.embarcacion?.matricula || "-"} />
        <Column header="Cliente" body={(d) => d.cliente?.razonSocial || "-"} />
        <Column header="Especie" body={(d) => d.especie?.nombre || "-"} />
        <Column
          header="Stock (ingreso)"
          body={(d) => d.movIngresoAlmacen?.numeroDocumento || <span style={{ color: "#c0392b", fontWeight: "bold" }}>Sin finalizar</span>}
        />
        <Column header="TM descargadas" body={(d) => formatearNumero(d.toneladas, 3)} style={{ textAlign: "right" }} />
        <Column
          header="TM a facturar"
          style={{ width: "9rem" }}
          body={(d) =>
            seleccionada(d) ? (
              <InputNumber
                value={lineaDe(d).toneladas}
                onValueChange={(e) => editar(d.id, "toneladas", e.value)}
                mode="decimal"
                minFractionDigits={3}
                maxFractionDigits={3}
                min={0}
                inputStyle={{ width: "100%", fontWeight: "bold", textAlign: "right" }}
              />
            ) : (
              ""
            )
          }
        />
        <Column
          header="Precio / TM"
          style={{ width: "9rem" }}
          body={(d) =>
            seleccionada(d) ? (
              <InputNumber
                value={lineaDe(d).precio}
                onValueChange={(e) => editar(d.id, "precio", e.value)}
                mode="decimal"
                minFractionDigits={2}
                maxFractionDigits={6}
                min={0}
                inputStyle={{ width: "100%", fontWeight: "bold", textAlign: "right" }}
              />
            ) : (
              ""
            )
          }
        />
        <Column header="Importe" style={{ textAlign: "right" }} body={(d) => (seleccionada(d) ? formatearNumero(importeDe(d), 2) : "")} />
      </DataTable>

      <div style={{ textAlign: "right", fontWeight: "bold", margin: "0.5rem 0" }}>
        Pendientes: {formatearNumero(visibles.reduce((s, d) => s + Number(d.toneladas || 0), 0), 3)} TM
        {" | "}Seleccionadas: {seleccion.length} ({formatearNumero(totales.toneladas, 3)} TM)
        {" | "}Subtotal sin IGV: {formatearNumero(totales.subtotal, 2)}
      </div>

      <div className="p-fluid" style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "flex-end" }}>
        <div style={{ flex: 1, minWidth: "200px" }}>
          <label htmlFor="numeroOrden">N° Orden de servicio *</label>
          <InputText id="numeroOrden" value={numeroOrden} onChange={(e) => setNumeroOrden(e.target.value.toUpperCase())} maxLength={40} style={{ fontWeight: "bold" }} />
        </div>
        <div style={{ flex: 1, minWidth: "170px" }}>
          <label htmlFor="precioMasivo">Mismo precio / TM a seleccionadas</label>
          <InputNumber id="precioMasivo" value={precioMasivo} onValueChange={(e) => setPrecioMasivo(e.value)} mode="decimal" minFractionDigits={2} maxFractionDigits={6} min={0} />
        </div>
        <div style={{ flex: "0 0 auto" }}>
          <Button label="Aplicar precio" icon="pi pi-check" className="p-button-outlined" onClick={aplicarPrecioMasivo} disabled={!seleccion.length} />
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "1rem" }}>
        <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={onHide} />
        <Button label="Continuar a la Pre-Factura" icon="pi pi-arrow-right" severity="success" onClick={continuar} disabled={!seleccion.length} />
      </div>
    </Dialog>
  );
}
