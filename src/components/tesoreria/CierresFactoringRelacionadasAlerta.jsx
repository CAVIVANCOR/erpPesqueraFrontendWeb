// src/components/tesoreria/CierresFactoringRelacionadasAlerta.jsx
// Aviso de FACTURAS PAGADAS AL BANCO POR UNA EMPRESA RELACIONADA (empresa cedente): la empresa del grupo a la que se emitieron las facturas ya pagó su
// cuota al banco, por lo que la cedente debe cerrar su factura y su cuota del factoring (liquidación sin caja: D 454911 / H 121401).
import React, { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputNumber } from "primereact/inputnumber";
import { Message } from "primereact/message";
import { getCierresFactoringPorAplicar, aplicarCierresFactoring } from "../../api/tesoreria/cesionFactoring";
import { formatearFecha, formatearNumero } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";

export default function CierresFactoringRelacionadasAlerta({ empresaId, toast, onCambio }) {
  const [pendientes, setPendientes] = useState([]);
  const [listaVisible, setListaVisible] = useState(false);
  const [elegidas, setElegidas] = useState([]);
  const [tipoCambio, setTipoCambio] = useState(null);
  const [procesando, setProcesando] = useState(false);

  const cargar = () => {
    if (!empresaId) return setPendientes([]);
    getCierresFactoringPorAplicar(empresaId)
      .then((lista) => {
        setPendientes(lista);
        setElegidas(lista);
      })
      .catch((error) => toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, "No se pudieron consultar los cierres de factoring pendientes"), life: 9000 }));
  };
  useEffect(cargar, [empresaId]);

  if (pendientes.length === 0) return null;
  const extranjera = elegidas.some((e) => Number(e.monedaId) !== 1);

  const aplicar = async () => {
    if (elegidas.length === 0) return toast?.current?.show({ severity: "error", summary: "Dato obligatorio", detail: "Marque al menos una factura para cerrar.", life: 6000 });
    if (extranjera && !(Number(tipoCambio) > 0)) return toast?.current?.show({ severity: "error", summary: "Dato obligatorio", detail: "Hay facturas en moneda extranjera: ingrese el tipo de cambio (venta) de la fecha de pago al banco.", life: 8000 });
    setProcesando(true);
    try {
      const r = await aplicarCierresFactoring({ detalleIds: elegidas.map((e) => Number(e.detalleId)), tipoCambio: extranjera ? Number(tipoCambio) : undefined });
      toast?.current?.show({ severity: "success", summary: "Facturas cerradas", detail: `Se cerraron ${r.cerradas} factura(s): su cliente relacionado ya las pagó al banco.`, life: 8000 });
      setListaVisible(false);
      cargar();
      onCambio?.();
    } catch (error) {
      toast?.current?.show({ severity: "error", summary: "No se pudieron cerrar las facturas", detail: mensajeDeError(error, "No se pudieron cerrar las facturas pagadas al banco"), life: 12000 });
    } finally {
      setProcesando(false);
    }
  };

  return (
    <>
      <Message
        severity="success"
        style={{ width: "100%", justifyContent: "space-between", margin: "8px 0" }}
        content={
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: 12, flexWrap: "wrap" }}>
            <span>
              <i className="pi pi-check-circle" style={{ marginRight: 8 }} />
              <strong>{pendientes.length} factura(s) pagada(s) al banco por una empresa relacionada</strong>: cierre su factura y su cuota del factoring.
            </span>
            <Button type="button" label="Ver y aplicar" icon="pi pi-list" size="small" severity="success" onClick={() => setListaVisible(true)} />
          </div>
        }
      />
      <Dialog header="Facturas pagadas al banco por empresas relacionadas" visible={listaVisible} style={{ width: "min(1000px, 97vw)" }} onHide={() => !procesando && setListaVisible(false)} modal>
        <DataTable value={pendientes} selection={elegidas} onSelectionChange={(e) => setElegidas(e.value)} dataKey="detalleId" size="small" stripedRows showGridlines>
          <Column selectionMode="multiple" style={{ width: "3rem" }} />
          <Column field="deudora" header="Empresa que pagó" />
          <Column field="factura" header="Factura" />
          <Column field="banco" header="Banco" />
          <Column field="numeroPrestamo" header="Préstamo" />
          <Column header="Pagó al banco el" body={(d) => formatearFecha(d.fechaPagoDeudora)} style={{ width: 130 }} />
          <Column header="Monto" body={(d) => <b>{d.simbolo} {formatearNumero(d.monto)}</b>} style={{ textAlign: "right", width: 130 }} />
        </DataTable>
        {extranjera && (
          <div style={{ width: 200, marginTop: 10 }}>
            <label style={{ display: "block", fontWeight: "bold", marginBottom: 4 }}>Tipo de cambio (venta) *</label>
            <InputNumber value={tipoCambio} onValueChange={(e) => setTipoCambio(e.value)} minFractionDigits={3} maxFractionDigits={4} style={{ width: "100%" }} />
          </div>
        )}
        <small style={{ display: "block", marginTop: 8, color: "#6c757d" }}>
          Al aplicar se registra la liquidación del factoring sin caja con la fecha en que la empresa pagó al banco: DEBE 454911 obligación / HABER 121401 facturas en descuento.
        </small>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
          <Button type="button" label="Cancelar" icon="pi pi-times" severity="secondary" outlined onClick={() => setListaVisible(false)} disabled={procesando} />
          <Button type="button" label={`Aplicar cierre (${elegidas.length})`} icon="pi pi-check" severity="success" onClick={aplicar} loading={procesando} disabled={elegidas.length === 0} />
        </div>
      </Dialog>
    </>
  );
}
