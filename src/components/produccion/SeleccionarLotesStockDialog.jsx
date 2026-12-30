// src/components/produccion/SeleccionarLotesStockDialog.jsx
// Selección de lotes del stock (de cualquier almacén o planta) para el parte de producción o para una transferencia entre almacenes.
// Se marca un lote escribiendo la cantidad. Con pedirCosto el usuario fija el costo con el que se trabaja el lote (por defecto, el costo con que ingresó);
// debajo se ve la diferencia contra el costo del kardex.
import React, { useCallback, useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { Tag } from "primereact/tag";
import { getLotesStock } from "../../api/parteProduccion";
import { formatearNumero, formatearFecha } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

export default function SeleccionarLotesStockDialog({ visible, onHide, empresaId, toast, onConfirmar, pedirCosto = false, titulo = "Seleccionar lotes del stock", excluirSaldoIds = [] }) {
  const [texto, setTexto] = useState("");
  const [lotes, setLotes] = useState([]);
  const [limitado, setLimitado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [elegidos, setElegidos] = useState({}); // saldoId -> { cantidad, costo }

  const buscar = useCallback(async () => {
    if (!empresaId) return;
    setCargando(true);
    try {
      const r = await getLotesStock({ empresaId, texto });
      setLotes(r.lotes.filter((l) => !excluirSaldoIds.includes(l.saldoId)));
      setLimitado(r.limitado);
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudo consultar el stock", detail: mensajeDeError(error, "No se pudo consultar los lotes en stock"), life: 9000 });
    } finally {
      setCargando(false);
    }
  }, [empresaId, texto, toast, excluirSaldoIds]);

  useEffect(() => {
    if (visible) {
      setElegidos({});
      buscar();
    }
    // Solo al abrir: la búsqueda posterior es manual
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const costoPorDefecto = (l) => l.costoIngreso ?? l.costoPromedio ?? 0;
  const cambiar = (l, campo, valor) =>
    setElegidos((prev) => {
      const actual = prev[l.saldoId] || { cantidad: null, costo: costoPorDefecto(l) };
      return { ...prev, [l.saldoId]: { ...actual, [campo]: valor } };
    });
  const marcados = lotes.filter((l) => elegidos[l.saldoId]?.cantidad > 0);

  const confirmar = () => {
    for (const l of marcados) {
      const e = elegidos[l.saldoId];
      if (e.cantidad > l.saldoCantidad + 0.0005) {
        toast?.current?.show({ severity: "warn", summary: "Cantidad mayor al saldo", detail: `${l.producto} (${l.almacen}, lote "${l.lote || "-"}"): solo hay ${formatearNumero(l.saldoCantidad, 2)} y usted indicó ${formatearNumero(e.cantidad, 2)}.`, life: 8000 });
        return;
      }
    }
    onConfirmar(marcados.map((l) => ({ lote: l, cantidad: elegidos[l.saldoId].cantidad, costo: elegidos[l.saldoId].costo ?? costoPorDefecto(l) })));
  };

  return (
    <Dialog header={titulo} visible={visible} onHide={onHide} style={{ width: "97vw", maxWidth: 1500 }} modal
      footer={
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Button type="button" label="Cancelar" icon="pi pi-times" severity="secondary" outlined onClick={onHide} />
          <Button type="button" label={`Agregar ${marcados.length} lote(s)`} icon="pi pi-check" disabled={marcados.length === 0} onClick={confirmar} />
        </div>
      }>
      <div style={{ background: "#e3f2fd", border: "1px solid #1e88e5", borderLeft: "6px solid #1e88e5", borderRadius: 8, padding: "8px 14px", color: "#0d47a1", fontSize: "0.88rem", marginBottom: 10 }}>
        Se listan los lotes con saldo de <b>todos los almacenes y plantas</b>. Para usar un lote, <b>escriba la cantidad</b> en su fila.
        {pedirCosto ? " Escriba también el costo unitario con el que se trabajará en el parte (por defecto, el costo con el que ingresó el lote)." : " La mercadería viaja al costo promedio de su almacén de origen."}
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <span className="p-input-icon-left" style={{ flex: 1 }}>
          <i className="pi pi-search" />
          <InputText value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buscar()} placeholder="Producto, almacén o lote" style={{ width: "100%" }} />
        </span>
        <Button type="button" label="Buscar" icon="pi pi-search" onClick={buscar} loading={cargando} />
      </div>
      {limitado && <small style={{ color: "#e65100" }}>Se muestran los primeros resultados: afine la búsqueda para ver otros lotes.</small>}
      <DataTable value={lotes} size="small" stripedRows showGridlines scrollable scrollHeight="380px" loading={cargando} dataKey="saldoId" emptyMessage="No hay lotes con saldo para esa búsqueda">
        <Column field="almacen" header="Almacén" style={{ minWidth: 190 }} />
        <Column field="producto" header="Producto" style={{ minWidth: 200 }} />
        <Column header="Lote" body={(l) => l.lote || "-"} style={{ width: 90 }} />
        <Column header="F. ingreso" body={(l) => formatearFecha(l.fechaIngreso)} style={{ width: 100 }} />
        <Column header="Origen" style={{ minWidth: 200 }} body={(l) => (l.proveedor ? <span>{l.proveedor}<br /><small>{l.compra || ""} {l.guia ? `· Guía ${l.guia}` : ""}</small></span> : <small>{l.movimiento || "-"}</small>)} />
        <Column header="Saldo" body={(l) => `${formatearNumero(l.saldoCantidad, 2)} ${l.unidad}`} align="right" alignHeader="right" style={{ width: 120 }} />
        <Column header="Costo lote" body={(l) => formatearNumero(l.costoIngreso ?? 0, 4)} align="right" alignHeader="right" style={{ width: 100 }} />
        <Column header="Costo prom." body={(l) => formatearNumero(l.costoPromedio, 4)} align="right" alignHeader="right" style={{ width: 100 }} />
        <Column header="Cantidad" style={{ width: 140 }} body={(l) => (
          <InputNumber value={elegidos[l.saldoId]?.cantidad ?? null} onValueChange={(e) => cambiar(l, "cantidad", e.value)} min={0} max={l.saldoCantidad} minFractionDigits={2} maxFractionDigits={4} inputStyle={{ width: "100%", textAlign: "right" }} />
        )} />
        {pedirCosto && (
          <Column header="Costo en el parte" style={{ width: 170 }} body={(l) => {
            const e = elegidos[l.saldoId];
            const costo = e?.costo ?? costoPorDefecto(l);
            const dif = costo - (l.costoPromedio || 0);
            return (
              <div>
                <InputNumber value={costo} onValueChange={(ev) => cambiar(l, "costo", ev.value)} min={0} minFractionDigits={2} maxFractionDigits={6} mode="decimal" disabled={!(e?.cantidad > 0)} inputStyle={{ width: "100%", textAlign: "right" }} />
                {e?.cantidad > 0 && Math.abs(dif) > 0.00005 && <Tag severity={dif > 0 ? "warning" : "info"} value={`${dif > 0 ? "+" : ""}${formatearNumero(dif, 4)} vs promedio`} style={{ fontSize: "0.65rem" }} />}
              </div>
            );
          }} />
        )}
      </DataTable>
    </Dialog>
  );
}
