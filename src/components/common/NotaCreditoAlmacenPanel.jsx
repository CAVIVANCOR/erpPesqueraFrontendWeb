// src/components/common/NotaCreditoAlmacenPanel.jsx
// Efecto de una NOTA DE CREDITO en el ALMACEN, con guía paso a paso según el motivo de la nota. Sirve para compras y para ventas (el servidor decide la acción):
//  COMPRA - devolución / anulación: SALIDA de almacén al MISMO costo de la factura que ingresó; descuento o disminución de valor: AJUSTE del costo del kardex.
//  VENTA  - devolución / anulación: INGRESO de almacén de la mercadería que devuelve el cliente, al MISMO costo con que salió.
//  Error de RUC o descripción, bonificación, descuentos de venta y otros motivos de papel: no mueven el almacén.
// Es independiente de "Aplicar NC como pago (canje)", que solo toca la cuenta por pagar o por cobrar.
import React, { useCallback, useEffect, useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputNumber } from "primereact/inputnumber";
import { Tag } from "primereact/tag";
import { formatearNumero, formatearFecha } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

const COLORES = {
  verde: { fondo: "#e8f5e9", borde: "#43a047", texto: "#1b5e20" },
  azul: { fondo: "#e3f2fd", borde: "#1e88e5", texto: "#0d47a1" },
  naranja: { fondo: "#fff3e0", borde: "#fb8c00", texto: "#e65100" },
  rojo: { fondo: "#fdecea", borde: "#e53935", texto: "#b71c1c" },
  amarillo: { fondo: "#fffde7", borde: "#f9a825", texto: "#7a5a00" },
  gris: { fondo: "#eceff1", borde: "#78909c", texto: "#37474f" },
};

// Textos según lo que el servidor indique que debe hacerse en el almacén
const TEXTOS = {
  SALIDA: {
    boton: "Generar salida de almacén",
    icono: "pi pi-sign-out",
    dialogo: "Salida de almacén por nota de crédito",
    confirmar: "Sí, generar la salida",
    colOrigen: "Ingreso",
    colOriginal: "Ingresado",
    colCosto: "Costo de la factura",
    colCantidad: "Cantidad a sacar",
    colValor: "Valor de la salida",
    total: "Total a sacar",
    valor: "Valor al costo de la factura",
    generado: "La salida de almacén ya fue generada",
    movimiento: "Salida",
    revertir: "Se elimina la salida de almacén de esta nota: la mercadería vuelve a sumarse al stock y el costo promedio vuelve a su valor anterior.",
  },
  INGRESO: {
    boton: "Generar ingreso de almacén",
    icono: "pi pi-sign-in",
    dialogo: "Ingreso de almacén por nota de crédito",
    confirmar: "Sí, generar el ingreso",
    colOrigen: "Salida",
    colOriginal: "Salió",
    colCosto: "Costo con que salió",
    colCantidad: "Cantidad a ingresar",
    colValor: "Valor del ingreso",
    total: "Total a ingresar",
    valor: "Valor al costo con que salió",
    generado: "El ingreso de almacén ya fue generado",
    movimiento: "Ingreso",
    revertir: "Se elimina el ingreso de almacén de esta nota: la mercadería deja de sumarse al stock y el costo promedio vuelve a su valor anterior.",
  },
};

const Caja = ({ color, titulo, children }) => {
  const c = COLORES[color];
  return (
    <div style={{ background: c.fondo, border: `1px solid ${c.borde}`, borderLeft: `6px solid ${c.borde}`, borderRadius: 8, padding: "8px 14px", color: c.texto, flex: "1 1 320px" }}>
      {titulo && <div style={{ fontWeight: 800, marginBottom: 2 }}>{titulo}</div>}
      <div style={{ fontSize: "0.9rem" }}>{children}</div>
    </div>
  );
};

/**
 * @param {number} documentoId        - ID de la nota de crédito (OrdenCompra o PreFactura)
 * @param {boolean} esNotaCredito     - solo se muestra en notas de crédito
 * @param {function} obtener          - (id) => Promise<análisis>
 * @param {function} generar          - (id, cuerpo) => Promise<{ mensaje }>
 * @param {function} revertir         - (id) => Promise<{ mensaje }>
 */
export default function NotaCreditoAlmacenPanel({ documentoId, esNotaCredito, obtener, generar, revertir, puedeEditar = true, toast, dcmtoAfectoNCNDId }) {
  const [info, setInfo] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [dialogo, setDialogo] = useState(null); // "generar" | "revertir" | null
  const [cantidades, setCantidades] = useState({});
  const [procesando, setProcesando] = useState(false);

  const mostrar = useCallback((severity, summary, detail) => toast?.current?.show({ severity, summary, detail, life: severity === "error" ? 9000 : 6000 }), [toast]);

  const cargar = useCallback(async () => {
    if (!documentoId || !esNotaCredito) {
      setInfo(null);
      return;
    }
    setCargando(true);
    try {
      const datos = await obtener(documentoId);
      setInfo(datos);
      setCantidades(Object.fromEntries((datos.lineas || []).map((l) => [l.detalleIngresoId, l.cantidad])));
    } catch (error) {
      setInfo(null);
      mostrar("error", "No se pudo consultar el almacén de la nota de crédito", mensajeDeError(error, "No se pudo consultar el almacén de la nota de crédito"));
    } finally {
      setCargando(false);
    }
  }, [documentoId, esNotaCredito, obtener, mostrar]);

  useEffect(() => {
    cargar();
  }, [cargar, dcmtoAfectoNCNDId]);

  if (!documentoId || !esNotaCredito || !info) return null;

  const esSalida = info.accion === "SALIDA";
  const esIngreso = info.accion === "INGRESO";
  const esAjuste = info.accion === "AJUSTE_COSTO";
  const esMovimiento = esSalida || esIngreso;
  const t = TEXTOS[info.accion] || TEXTOS.SALIDA;
  const esVenta = info.lado === "VENTA";
  const lineas = info.lineas || [];
  const totalMover = lineas.reduce((a, l) => a + Number(cantidades[l.detalleIngresoId] || 0), 0);
  const valorMover = lineas.reduce((a, l) => a + Number(cantidades[l.detalleIngresoId] || 0) * l.costoUnitario, 0);

  const ejecutar = async (tipo) => {
    setProcesando(true);
    try {
      if (tipo === "generar") {
        const cuerpo = esMovimiento ? { lineas: lineas.map((l) => ({ detalleIngresoId: l.detalleIngresoId, cantidad: Number(cantidades[l.detalleIngresoId] || 0) })) } : {};
        const resp = await generar(documentoId, cuerpo);
        mostrar("success", esMovimiento ? `${t.movimiento} de almacén generado` : "Costo del kardex ajustado", resp.mensaje);
      } else {
        const resp = await revertir(documentoId);
        mostrar("success", "Movimiento de almacén revertido", resp.mensaje);
      }
      setDialogo(null);
      await cargar();
    } catch (error) {
      setDialogo(null);
      mostrar("error", tipo === "generar" ? "No se pudo generar el movimiento de almacén" : "No se pudo revertir el movimiento de almacén", mensajeDeError(error, "No se pudo completar la operación de almacén"));
    } finally {
      setProcesando(false);
    }
  };

  // ---------- mensaje guía según el estado ----------
  let estadoTag = <Tag severity="warning" value="PENDIENTE" />;
  let guia;
  if (info.bloqueos?.length) {
    estadoTag = <Tag severity="danger" value="FALTAN DATOS" />;
    guia = (
      <Caja color="rojo" titulo="Todavía no se puede revisar el almacén">
        {info.bloqueos.map((b) => <div key={b}>{b}</div>)}
      </Caja>
    );
  } else if (info.estado === "NO_APLICA") {
    estadoTag = <Tag severity="success" value="NO MUEVE EL ALMACÉN" />;
    guia = (
      <Caja color="verde" titulo="Esta nota no mueve el almacén">
        {info.accion === "NINGUNA"
          ? `El motivo "${info.motivo?.descripcion}" es solo de papel: no hay mercadería que ${esVenta ? "devolver" : "devolver ni costo que cambiar"}. Solo se ajustan ${esVenta ? "la venta" : "la compra"} y el IGV.`
          : info.avisos?.[0] || "No hay movimientos de almacén que corregir."}
      </Caja>
    );
  } else if (info.estado === "GENERADO") {
    estadoTag = <Tag severity="success" icon="pi pi-check" value="ALMACÉN CORREGIDO" />;
    guia = (
      <Caja color="verde" titulo={esAjuste ? "El costo del kardex ya fue ajustado" : t.generado}>
        {info.movimientos.map((m) => (
          <div key={m.id}>
            {esAjuste ? "Ingreso" : t.movimiento} <b>{m.numeroDocumento}</b> del {formatearFecha(m.fecha)} · cantidad {formatearNumero(m.cantidad, 2)}
          </div>
        ))}
        <div style={{ marginTop: 4 }}>Para deshacerlo use "Revertir movimiento de almacén": el stock y el costo vuelven a su valor anterior.</div>
      </Caja>
    );
  } else if (esSalida) {
    guia = (
      <Caja color="naranja" titulo={info.variante === "ANULACION" ? "Anulación de la operación: falta bajar el stock" : "Devolución al proveedor: falta sacar la mercadería"}>
        La mercadería de <b>{info.documentoAfecto?.numero}</b> sigue sumada en su almacén. Genere la salida para descontarla del stock, al <b>mismo costo de la factura</b> que ingresó.
        {info.avisos?.map((a) => <div key={a} style={{ marginTop: 4 }}>• {a}</div>)}
      </Caja>
    );
  } else if (esIngreso) {
    guia = (
      <Caja color="naranja" titulo={info.variante === "ANULACION" ? "Anulación de la operación: ¿volvió la mercadería?" : "Devolución del cliente: falta ingresar la mercadería"}>
        La mercadería de <b>{info.documentoAfecto?.numero}</b> ya salió de su almacén y sigue descontada. Cuando el cliente la devuelve, genere el ingreso para sumarla al stock, al <b>mismo costo con que salió</b>.
        {info.avisos?.map((a) => <div key={a} style={{ marginTop: 4 }}>• {a}</div>)}
      </Caja>
    );
  } else {
    guia = (
      <Caja color="azul" titulo="Descuento posterior: falta ajustar el costo del kardex">
        {info.motivo?.descripcion}: la cantidad en almacén no cambia, pero el costo de lo ingresado en <b>{info.documentoAfecto?.numero}</b> baja. Ajústelo para que el costo promedio sea el real.
        {info.avisos?.map((a) => <div key={a} style={{ marginTop: 4 }}>• {a}</div>)}
      </Caja>
    );
  }

  const puedeGenerar = puedeEditar && info.estado === "PENDIENTE" && !info.bloqueos?.length && (esMovimiento || esAjuste);

  return (
    <div style={{ marginTop: 12, padding: 12, border: "1px solid var(--surface-border)", borderRadius: 8 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <i className="pi pi-warehouse" style={{ color: "#546e7a" }} />
        <b>Almacén de la nota de crédito</b>
        {estadoTag}
        {info.motivo && <span style={{ color: "#607d8b", fontSize: "0.85rem" }}>Motivo {info.motivo.codigo}: {info.motivo.descripcion}</span>}
        <span style={{ flex: 1 }} />
        {puedeGenerar && (
          <Button
            type="button"
            size="small"
            icon={esMovimiento ? t.icono : "pi pi-percentage"}
            label={esMovimiento ? t.boton : "Ajustar costo del kardex"}
            onClick={() => setDialogo("generar")}
            disabled={cargando}
          />
        )}
        {puedeEditar && info.estado === "GENERADO" && (
          <Button type="button" size="small" severity="warning" outlined icon="pi pi-undo" label="Revertir movimiento de almacén" onClick={() => setDialogo("revertir")} disabled={cargando} />
        )}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>{guia}</div>

      <Dialog
        visible={dialogo === "generar"}
        onHide={() => !procesando && setDialogo(null)}
        header={esMovimiento ? t.dialogo : "Ajuste de costo por nota de crédito"}
        style={{ width: "95vw", maxWidth: 1200 }}
        modal
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button type="button" label="Mejor no" icon="pi pi-times" severity="secondary" outlined disabled={procesando} onClick={() => setDialogo(null)} />
            <Button
              type="button"
              label={esMovimiento ? t.confirmar : "Sí, ajustar el costo"}
              icon="pi pi-check"
              loading={procesando}
              disabled={esMovimiento ? !(totalMover > 0) : lineas.length === 0}
              onClick={() => ejecutar("generar")}
            />
          </div>
        }
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
          <Caja color={esAjuste ? "azul" : "naranja"} titulo="¿Qué va a pasar?">
            {esSalida && (
              <>
                Se generará un <b>Vale de Salida</b> por la mercadería indicada, descontada del lote que ingresó con <b>{info.documentoAfecto?.numero}</b>, al costo de esa factura. El stock baja y el costo promedio se
                recalcula. Puede reducir la cantidad de cada línea si solo devuelve una parte.
              </>
            )}
            {esIngreso && (
              <>
                Se generará un <b>Vale de Ingreso</b> por la mercadería que realmente devolvió el cliente, en el mismo lote del que salió con <b>{info.documentoAfecto?.numero}</b> y al <b>mismo costo con que salió</b>. El
                stock sube y el costo promedio se recalcula. Reduzca la cantidad de cada línea si la devolución es parcial.
              </>
            )}
            {esAjuste && (
              <>
                Se bajará el costo de lo ingresado con <b>{info.documentoAfecto?.numero}</b> en {formatearNumero(info.ajuste?.montoDescuento, 2)} de descuento sobre {formatearNumero(info.ajuste?.subtotalDocumento, 2)}
                ({info.ajuste?.criterio === "POR_PRODUCTO" ? "por producto" : "repartido proporcionalmente"}). La cantidad no cambia; el costo promedio y el costo de las salidas posteriores se recalculan.
              </>
            )}
          </Caja>
          {info.avisos?.length > 0 && (
            <Caja color="amarillo" titulo="Tenga en cuenta">
              {info.avisos.map((a) => <div key={a}>• {a}</div>)}
            </Caja>
          )}
        </div>

        <DataTable value={lineas} size="small" stripedRows showGridlines dataKey="detalleIngresoId" emptyMessage="No hay líneas para mostrar.">
          <Column header={esMovimiento ? t.colOrigen : "Ingreso"} body={(l) => <><b>{l.ingresoNumero}</b><div style={{ fontSize: "0.8rem", color: "#607d8b" }}>{formatearFecha(l.ingresoFecha)}</div></>} />
          <Column field="producto" header="Producto" />
          <Column field="almacen" header="Almacén" />
          <Column header="Lote" body={(l) => l.lote || "-"} />
          <Column header={esMovimiento ? t.colOriginal : "Ingresado"} body={(l) => formatearNumero(l.cantidadIngresada, 2)} align="right" alignHeader="right" style={{ width: "7.5rem" }} />
          {esSalida && <Column header="En stock" body={(l) => formatearNumero(l.saldoDisponible, 2)} align="right" alignHeader="right" style={{ width: "7.5rem" }} />}
          {esIngreso && <Column header="Ya devuelto" body={(l) => formatearNumero(l.yaDevueltoOtrasNC, 2)} align="right" alignHeader="right" style={{ width: "7.5rem" }} />}
          <Column header={esMovimiento ? t.colCosto : "Costo actual"} body={(l) => formatearNumero(l.costoUnitario, 4)} align="right" alignHeader="right" style={{ width: "9rem" }} />
          {esMovimiento ? (
            <Column
              header={t.colCantidad}
              align="right"
              alignHeader="right"
              style={{ width: "11rem" }}
              body={(l) => (
                <InputNumber
                  value={cantidades[l.detalleIngresoId] ?? 0}
                  onValueChange={(e) => setCantidades((c) => ({ ...c, [l.detalleIngresoId]: e.value ?? 0 }))}
                  min={0}
                  max={esSalida ? Math.min(l.cantidadIngresada, l.saldoDisponible) : l.cantidadIngresada}
                  minFractionDigits={0}
                  maxFractionDigits={4}
                  inputStyle={{ textAlign: "right", width: "100%" }}
                  style={{ width: "100%" }}
                />
              )}
            />
          ) : (
            <Column header="Costo nuevo" body={(l) => <b style={{ color: "#1b5e20" }}>{formatearNumero(l.costoNuevo, 4)}</b>} align="right" alignHeader="right" style={{ width: "9rem" }} />
          )}
          {esMovimiento && <Column header={t.colValor} body={(l) => formatearNumero(Number(cantidades[l.detalleIngresoId] || 0) * l.costoUnitario, 2)} align="right" alignHeader="right" style={{ width: "9.5rem" }} />}
        </DataTable>
        {esMovimiento && (
          <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end", gap: 24, fontWeight: 700 }}>
            <span>{t.total}: {formatearNumero(totalMover, 2)}</span>
            <span>{t.valor}: {formatearNumero(valorMover, 2)}</span>
          </div>
        )}
      </Dialog>

      <Dialog
        visible={dialogo === "revertir"}
        onHide={() => !procesando && setDialogo(null)}
        header="Revertir movimiento de almacén"
        style={{ width: "34rem" }}
        modal
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button type="button" label="Mejor no" icon="pi pi-times" severity="secondary" outlined disabled={procesando} onClick={() => setDialogo(null)} />
            <Button type="button" label="Sí, revertir" icon="pi pi-undo" severity="warning" loading={procesando} onClick={() => ejecutar("revertir")} />
          </div>
        }
      >
        <Caja color="naranja" titulo="¿Qué va a pasar?">
          {esAjuste ? "Los ingresos recuperan su costo original y el kardex se recalcula: el costo promedio y el de las salidas posteriores vuelven a su valor anterior." : t.revertir}
        </Caja>
      </Dialog>
    </div>
  );
}
