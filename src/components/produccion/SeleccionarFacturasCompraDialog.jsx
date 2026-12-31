// src/components/produccion/SeleccionarFacturasCompraDialog.jsx
// Líneas de facturas de compra (maquila, ayudín, sal, gasa, etiquetas...) que se cargan al costo del parte. Se marca una línea escribiendo la cantidad a consumir:
// una factura puede repartirse entre varios partes y el sistema muestra lo que ya se cargó para no cargarlo dos veces. Los importes están en soles.
import React, { useCallback, useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { Calendar } from "primereact/calendar";
import { Tag } from "primereact/tag";
import { getFacturasCompraParte } from "../../api/parteProduccion";
import { formatearNumero, formatearFecha } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

export default function SeleccionarFacturasCompraDialog({ visible, onHide, empresaId, parteId, toast, onConfirmar, excluirDetalleIds = [] }) {
  const hoy = new Date();
  const [texto, setTexto] = useState("");
  const [desde, setDesde] = useState(new Date(hoy.getFullYear(), hoy.getMonth() - 2, 1));
  const [hasta, setHasta] = useState(hoy);
  const [lineas, setLineas] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [elegidos, setElegidos] = useState({}); // detalleOrdenCompraId -> monto a descontar (S/ sin IGV)

  const buscar = useCallback(async () => {
    if (!empresaId) return;
    setCargando(true);
    try {
      // Las fechas solo filtran la consulta (no se guardan): se envían en ISO
      const r = await getFacturasCompraParte({ empresaId, texto, desde: desde?.toISOString(), hasta: hasta?.toISOString(), excluirParteId: parteId || undefined });
      setLineas(r.facturas.filter((l) => !excluirDetalleIds.includes(l.detalleOrdenCompraId)));
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudo consultar las facturas", detail: mensajeDeError(error, "No se pudo consultar las facturas de compra"), life: 9000 });
    } finally {
      setCargando(false);
    }
  }, [empresaId, texto, desde, hasta, parteId, toast, excluirDetalleIds]);

  useEffect(() => {
    if (visible) {
      setElegidos({});
      buscar();
    }
    // Solo al abrir: la búsqueda posterior es manual
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const cambiar = (l, monto) => setElegidos((prev) => ({ ...prev, [l.detalleOrdenCompraId]: monto }));
  const marcadas = lineas.filter((l) => elegidos[l.detalleOrdenCompraId] > 0);

  const confirmar = () => {
    for (const l of marcadas) {
      const monto = elegidos[l.detalleOrdenCompraId];
      if (monto > l.montoDisponible + 0.01) {
        toast?.current?.show({ severity: "warn", summary: "Monto mayor a lo disponible", detail: `Factura ${l.factura} (${l.producto}): quedan S/ ${formatearNumero(l.montoDisponible, 2)} por descontar y usted indicó S/ ${formatearNumero(monto, 2)}.`, life: 8000 });
        return;
      }
    }
    onConfirmar(marcadas.map((l) => ({ linea: l, monto: elegidos[l.detalleOrdenCompraId] })));
  };

  return (
    <Dialog header="Seleccionar facturas de compra" visible={visible} onHide={onHide} style={{ width: "97vw", maxWidth: 1500 }} modal
      footer={
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Button type="button" label="Cancelar" icon="pi pi-times" severity="secondary" outlined onClick={onHide} />
          <Button type="button" label={`Agregar ${marcadas.length} línea(s)`} icon="pi pi-check" disabled={marcadas.length === 0} onClick={confirmar} />
        </div>
      }>
      <div style={{ background: "#e3f2fd", border: "1px solid #1e88e5", borderLeft: "6px solid #1e88e5", borderRadius: 8, padding: "8px 14px", color: "#0d47a1", fontSize: "0.88rem", marginBottom: 10 }}>
        Aquí van los <b>servicios y gastos</b> que no pasan por el almacén (maquila, ayudín, sal, gasa, etiquetas...). Son montos globales: escriba el <b>monto a descontar</b> de cada línea (S/ sin IGV), que puede ser parte del importe de la factura. Se muestra lo ya
        descontado en otros partes para no cargarlo dos veces; una factura en dólares entra en soles al tipo de cambio de su propia fecha. El IGV se muestra aparte y no es costo.
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8, alignItems: "end" }}>
        <div><label style={{ display: "block", fontWeight: 600, fontSize: "0.85rem" }}>Desde</label><Calendar value={desde} onChange={(e) => setDesde(e.value)} dateFormat="dd/mm/yy" showIcon /></div>
        <div><label style={{ display: "block", fontWeight: 600, fontSize: "0.85rem" }}>Hasta</label><Calendar value={hasta} onChange={(e) => setHasta(e.value)} dateFormat="dd/mm/yy" showIcon /></div>
        <span className="p-input-icon-left" style={{ flex: 1, minWidth: 220 }}>
          <i className="pi pi-search" />
          <InputText value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buscar()} placeholder="Proveedor, factura o producto" style={{ width: "100%" }} />
        </span>
        <Button type="button" label="Buscar" icon="pi pi-search" onClick={buscar} loading={cargando} />
      </div>
      <DataTable value={lineas} size="small" stripedRows showGridlines scrollable scrollHeight="380px" loading={cargando} dataKey="detalleOrdenCompraId" emptyMessage="No hay facturas para esa búsqueda">
        <Column field="factura" header="Factura" style={{ width: 120 }} body={(l) => <span>{l.factura} {l.tieneIngresoAlmacen && <Tag severity="warning" value="CON INGRESO A ALMACEN" style={{ fontSize: "0.6rem" }} />}</span>} />
        <Column header="Fecha" body={(l) => formatearFecha(l.fecha)} style={{ width: 95 }} />
        <Column field="proveedor" header="Proveedor" style={{ minWidth: 190 }} />
        <Column field="producto" header="Producto / servicio" style={{ minWidth: 200 }} />
        <Column header="Monto factura S/" body={(l) => formatearNumero(l.montoLinea, 2)} align="right" alignHeader="right" style={{ width: 120 }} />
        <Column header="Ya descontado" body={(l) => formatearNumero(l.montoCargado, 2)} align="right" alignHeader="right" style={{ width: 110 }} />
        <Column header="Disponible" body={(l) => <b>{formatearNumero(l.montoDisponible, 2)}</b>} align="right" alignHeader="right" style={{ width: 110 }} />
        <Column header="Monto a descontar S/" style={{ width: 210 }} body={(l) => (
          <div style={{ display: "flex", gap: 4 }}>
            <InputNumber value={elegidos[l.detalleOrdenCompraId] ?? null} onValueChange={(e) => cambiar(l, e.value)} min={0} max={l.montoDisponible} minFractionDigits={2} maxFractionDigits={2} disabled={l.montoDisponible <= 0} inputStyle={{ width: "100%", textAlign: "right" }} />
            <Button type="button" label="Todo" size="small" outlined disabled={l.montoDisponible <= 0} onClick={() => cambiar(l, l.montoDisponible)} tooltip="Descontar todo lo disponible de esta línea" style={{ width: "auto" }} />
          </div>
        )} />
      </DataTable>
    </Dialog>
  );
}
