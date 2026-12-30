// src/components/produccion/TransferirStockDialog.jsx
// Transferencia de insumos (o cualquier stock) entre almacenes y plantas, eligiendo los lotes. Viaja al costo promedio del almacén de origen: mover stock no
// cambia su costo. Si falta el concepto de movimiento de ese par de almacenes el sistema lo crea y lo informa.
import React, { useEffect, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import SeleccionarLotesStockDialog from "./SeleccionarLotesStockDialog";
import { getAlmacenes } from "../../api/almacen";
import { transferirStockEntreAlmacenes } from "../../api/parteProduccion";
import { formatearNumero } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

export default function TransferirStockDialog({ visible, onHide, empresaId, toast, onTransferido }) {
  const [almacenes, setAlmacenes] = useState([]);
  const [destinoId, setDestinoId] = useState(null);
  const [fecha, setFecha] = useState(new Date());
  const [observaciones, setObservaciones] = useState("");
  const [lineas, setLineas] = useState([]);
  const [verLotes, setVerLotes] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const cargado = useRef(false);

  useEffect(() => {
    if (!visible) return;
    setLineas([]);
    setDestinoId(null);
    setObservaciones("");
    setFecha(new Date());
    if (!cargado.current) {
      getAlmacenes().then((a) => { setAlmacenes(a.filter((x) => x.activo !== false)); cargado.current = true; }).catch(() => {});
    }
  }, [visible]);

  const mostrar = (severity, summary, detail) => toast?.current?.show({ severity, summary, detail, life: severity === "error" ? 9000 : 8000 });

  const agregar = (items) => {
    setLineas((prev) => [...prev, ...items.map((i) => ({ lote: i.lote, cantidad: i.cantidad }))]);
    setVerLotes(false);
  };

  const transferir = async () => {
    if (!destinoId) return mostrar("warn", "Falta el almacén de destino", "Seleccione el almacén o planta a donde viaja la mercadería.");
    if (lineas.length === 0) return mostrar("warn", "Faltan lotes", "Agregue al menos un lote a transferir.");
    setGuardando(true);
    try {
      // La fecha del movimiento se persiste: se envía en ISO (medianoche local)
      const r = await transferirStockEntreAlmacenes({ empresaId, almacenDestinoId: destinoId, fecha: fecha.toISOString(), observaciones, lineas: lineas.map((l) => ({ saldoId: l.lote.saldoId, cantidad: l.cantidad })) });
      mostrar("success", "Transferencia generada", r.mensaje);
      (r.avisos || []).forEach((a) => mostrar("warn", "Aviso", a));
      onTransferido?.();
      onHide();
    } catch (error) {
      mostrar("error", "No se pudo transferir", mensajeDeError(error, "No se pudo transferir el stock entre almacenes"));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog header="Transferir insumos entre almacenes / plantas" visible={visible} onHide={() => !guardando && onHide()} style={{ width: "95vw", maxWidth: 1100 }} modal
      footer={
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Button type="button" label="Cancelar" icon="pi pi-times" severity="secondary" outlined disabled={guardando} onClick={onHide} />
          <Button type="button" label="Generar transferencia" icon="pi pi-send" loading={guardando} onClick={transferir} />
        </div>
      }>
      <div style={{ background: "#e3f2fd", border: "1px solid #1e88e5", borderLeft: "6px solid #1e88e5", borderRadius: 8, padding: "8px 14px", color: "#0d47a1", fontSize: "0.88rem", marginBottom: 10 }}>
        1) Elija el <b>almacén de destino</b>. 2) Agregue los <b>lotes</b> que salen (de uno o varios almacenes). 3) Genere la transferencia: cada lote llega con su lote, fechas, estado y calidad, y al
        <b> costo promedio</b> del almacén de origen. Para trabajar un costo distinto use el Parte de Producción.
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        <div style={{ flex: "2 1 300px" }}>
          <label style={{ display: "block", fontWeight: 600 }}>Almacén de destino *</label>
          <Dropdown value={destinoId} options={almacenes.map((a) => ({ label: a.nombre, value: Number(a.id) }))} onChange={(e) => setDestinoId(e.value)} filter placeholder="Seleccione el almacén" style={{ width: "100%" }} />
        </div>
        <div style={{ flex: "1 1 160px" }}>
          <label style={{ display: "block", fontWeight: 600 }}>Fecha *</label>
          <Calendar value={fecha} onChange={(e) => setFecha(e.value)} dateFormat="dd/mm/yy" showIcon style={{ width: "100%" }} />
        </div>
        <div style={{ flex: "3 1 300px" }}>
          <label style={{ display: "block", fontWeight: 600 }}>Observaciones</label>
          <InputText value={observaciones} onChange={(e) => setObservaciones(e.target.value)} style={{ width: "100%" }} maxLength={200} />
        </div>
      </div>
      <Button type="button" label="Agregar lotes del stock" icon="pi pi-plus" outlined onClick={() => setVerLotes(true)} style={{ marginBottom: 8 }} />
      <DataTable value={lineas} size="small" stripedRows showGridlines emptyMessage="Aún no agregó lotes">
        <Column header="Almacén de origen" body={(l) => l.lote.almacen} />
        <Column header="Producto" body={(l) => l.lote.producto} />
        <Column header="Lote" body={(l) => l.lote.lote || "-"} style={{ width: 90 }} />
        <Column header="Cantidad" body={(l) => `${formatearNumero(l.cantidad, 2)} ${l.lote.unidad}`} align="right" alignHeader="right" style={{ width: 130 }} />
        <Column header="Costo prom." body={(l) => formatearNumero(l.lote.costoPromedio, 4)} align="right" alignHeader="right" style={{ width: 100 }} />
        <Column header="" style={{ width: 50 }} body={(l, o) => <Button type="button" icon="pi pi-trash" text severity="danger" onClick={() => setLineas((p) => p.filter((_, i) => i !== o.rowIndex))} />} />
      </DataTable>
      <SeleccionarLotesStockDialog visible={verLotes} onHide={() => setVerLotes(false)} empresaId={empresaId} toast={toast} onConfirmar={agregar} excluirSaldoIds={lineas.map((l) => l.lote.saldoId)} titulo="Lotes a transferir" />
    </Dialog>
  );
}
