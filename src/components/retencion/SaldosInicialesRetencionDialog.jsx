// src/components/retencion/SaldosInicialesRetencionDialog.jsx
// Saldo inicial de retenciones del IGV: facturas de periodos anteriores al sistema que ya se pagaron al proveedor por el NETO y cuya retención sigue pendiente de pagar a SUNAT.
// Cada fila crea la retención (sin orden de compra) y su asiento de apertura DEBE 591101 / HABER 401141. Luego se les asigna el comprobante (N°, fecha y PDF) y se pagan a SUNAT
// en bloque desde Tesorería, como las demás retenciones.
import React, { useEffect, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Toast } from "primereact/toast";
import AsientoContableViewer from "../common/AsientoContableViewer";
import { getTiposDocumento } from "../../api/tipoDocumento";
import { crearSaldosInicialesRetencion } from "../../api/tesoreria/declaracionRetencion";
import { mensajeDeError } from "../../utils/mensajeError";

const dinero = (n) => Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let secuencia = 0;
const nuevaFila = (tipoId) => ({ clave: ++secuencia, entidadComercialId: null, tipoDocumentoOrigenId: tipoId, numeroDocumentoOrigen: "", fechaDocumentoOrigen: null, importeTotal: null, importeRetenido: null });

export default function SaldosInicialesRetencionDialog({ visible, onHide, empresaId, proveedores = [], onGuardado }) {
  const toast = useRef(null);
  const [tipos, setTipos] = useState([]);
  const [filas, setFilas] = useState([]);
  const [fechaContable, setFechaContable] = useState(() => new Date(new Date().getFullYear(), 0, 1)); // como los demás saldos iniciales: 01/01 del año
  const [resultado, setResultado] = useState(null);
  const [asientoVer, setAsientoVer] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setResultado(null);
    getTiposDocumento()
      .then((lista) => {
        const activos = (lista || []).filter((t) => t.activo !== false && t.esParaCompras);
        setTipos(activos);
        const factura = activos.find((t) => t.codigo === "FAC");
        setFilas([nuevaFila(factura ? Number(factura.id) : null)]);
      })
      .catch((error) => toast.current?.show({ severity: "error", summary: "No se pudieron cargar los tipos de documento", detail: mensajeDeError(error, "No se pudieron cargar los tipos de documento"), life: 9000 }));
  }, [visible]);

  const proveedoresOpciones = proveedores
    .filter((p) => p.esProveedor)
    .map((p) => ({ label: `${p.razonSocial} (${p.numeroDocumento})`, value: Number(p.id) }));
  const tiposOpciones = tipos.map((t) => ({ label: t.descripcion || t.codigo, value: Number(t.id) }));

  const cambiar = (clave, campo, valor) => setFilas((prev) => prev.map((f) => (f.clave === clave ? { ...f, [campo]: valor } : f)));
  const agregar = () => setFilas((prev) => [...prev, nuevaFila(prev[prev.length - 1]?.tipoDocumentoOrigenId ?? null)]);
  const quitar = (clave) => setFilas((prev) => (prev.length > 1 ? prev.filter((f) => f.clave !== clave) : prev));
  const totalRetenciones = filas.reduce((a, f) => a + Number(f.importeRetenido || 0), 0);

  const guardar = async () => {
    try {
      setGuardando(true);
      const res = await crearSaldosInicialesRetencion({
        empresaId,
        // Fechas: medianoche local (nunca texto AAAA-MM-DD, el servidor las correría un día)
        fechaContable: fechaContable ? fechaContable.toISOString() : undefined,
        filas: filas.map((f) => ({
          entidadComercialId: f.entidadComercialId,
          tipoDocumentoOrigenId: f.tipoDocumentoOrigenId,
          numeroDocumentoOrigen: f.numeroDocumentoOrigen,
          fechaDocumentoOrigen: f.fechaDocumentoOrigen ? f.fechaDocumentoOrigen.toISOString() : undefined,
          importeTotal: f.importeTotal,
          importeRetenido: f.importeRetenido,
        })),
      });
      setResultado(res);
      toast.current?.show({ severity: "success", summary: "Saldos iniciales registrados", detail: `Se registraron ${res.cantidad} retención(es) por S/ ${dinero(res.total)} con su asiento de apertura.`, life: 9000 });
      onGuardado?.();
    } catch (error) {
      toast.current?.show({ severity: "error", summary: "No se pudieron registrar los saldos iniciales", detail: mensajeDeError(error, "No se pudieron registrar los saldos iniciales de retención"), life: 12000 });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog header="Saldos iniciales de retenciones del IGV" visible={visible} onHide={onHide} style={{ width: "96vw", maxWidth: 1300 }} modal maximizable>
      <Toast ref={toast} />
      {!resultado ? (
        <>
          <div style={{ marginBottom: 12, background: "#e3f2fd", border: "1px solid #1565c0", borderRadius: 6, padding: "8px 12px" }}>
            <i className="pi pi-info-circle" style={{ marginRight: 6, color: "#1565c0" }} />
            Registre las facturas de periodos anteriores que <b>ya se pagaron al proveedor por el neto</b> y cuya retención sigue pendiente de pagar a SUNAT. Cada fila genera la retención y su
            asiento de apertura <b>DEBE 591101 / HABER 401141</b>. No se registra la compra, el IGV ni deuda con el proveedor.
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "end", marginBottom: 10, flexWrap: "wrap" }}>
            <div style={{ minWidth: 200 }}>
              <label htmlFor="fechaContableSI" style={{ fontWeight: "bold", display: "block" }}>Fecha contable del asiento *</label>
              <Calendar id="fechaContableSI" value={fechaContable} onChange={(e) => setFechaContable(e.value)} dateFormat="dd/mm/yy" showIcon disabled={guardando} style={{ width: "100%" }} />
            </div>
            <Button label="Agregar fila" icon="pi pi-plus" outlined onClick={agregar} disabled={guardando} />
          </div>

          <DataTable value={filas} size="small" showGridlines dataKey="clave" stripedRows>
            <Column
              header="Proveedor *"
              style={{ minWidth: "260px" }}
              body={(f) => (
                <Dropdown value={f.entidadComercialId} options={proveedoresOpciones} onChange={(e) => cambiar(f.clave, "entidadComercialId", e.value)} placeholder="Seleccione proveedor" filter showClear disabled={guardando} style={{ width: "100%" }} />
              )}
            />
            <Column
              header="Tipo *"
              style={{ width: "150px" }}
              body={(f) => <Dropdown value={f.tipoDocumentoOrigenId} options={tiposOpciones} onChange={(e) => cambiar(f.clave, "tipoDocumentoOrigenId", e.value)} placeholder="Tipo" disabled={guardando} style={{ width: "100%" }} />}
            />
            <Column
              header="N° de la factura *"
              style={{ width: "150px" }}
              body={(f) => <InputText value={f.numeroDocumentoOrigen} onChange={(e) => cambiar(f.clave, "numeroDocumentoOrigen", e.target.value.toUpperCase())} maxLength={40} placeholder="F001-1049" disabled={guardando} style={{ width: "100%" }} />}
            />
            <Column
              header="Fecha de la factura *"
              style={{ width: "150px" }}
              body={(f) => <Calendar value={f.fechaDocumentoOrigen} onChange={(e) => cambiar(f.clave, "fechaDocumentoOrigen", e.value)} dateFormat="dd/mm/yy" showIcon disabled={guardando} style={{ width: "100%" }} />}
            />
            <Column
              header="Total factura S/ *"
              style={{ width: "150px" }}
              body={(f) => <InputNumber value={f.importeTotal} onValueChange={(e) => cambiar(f.clave, "importeTotal", e.value)} mode="decimal" minFractionDigits={2} maxFractionDigits={2} min={0} disabled={guardando} inputStyle={{ width: "100%", textAlign: "right" }} style={{ width: "100%" }} />}
            />
            <Column
              header="Retención pendiente S/ *"
              style={{ width: "170px" }}
              body={(f) => <InputNumber value={f.importeRetenido} onValueChange={(e) => cambiar(f.clave, "importeRetenido", e.value)} mode="decimal" minFractionDigits={2} maxFractionDigits={2} min={0} disabled={guardando} inputStyle={{ width: "100%", textAlign: "right" }} style={{ width: "100%" }} />}
            />
            <Column
              header=""
              style={{ width: "60px" }}
              body={(f) => <Button icon="pi pi-trash" className="p-button-text p-button-danger" onClick={() => quitar(f.clave)} disabled={guardando || filas.length === 1} tooltip="Quitar fila" />}
            />
          </DataTable>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, flexWrap: "wrap", gap: 10 }}>
            <div style={{ fontWeight: "bold" }}>
              {filas.length} documento(s) · Total retención: <span style={{ color: "#c62828", fontSize: "1.2rem" }}>S/ {dinero(totalRetenciones)}</span>
            </div>
            <div>
              <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={onHide} disabled={guardando} />
              <Button label="Registrar saldos iniciales" icon="pi pi-check" onClick={guardar} loading={guardando} disabled={guardando || !fechaContable} />
            </div>
          </div>
        </>
      ) : (
        <>
          <div style={{ marginBottom: 12, background: "#e8f5e9", border: "1px solid #2e7d32", borderRadius: 6, padding: "8px 12px" }}>
            <i className="pi pi-check-circle" style={{ marginRight: 6, color: "#2e7d32" }} />
            Se registraron <b>{resultado.cantidad}</b> retención(es) por <b>S/ {dinero(resultado.total)}</b>. Ahora asígneles su comprobante de retención (N°, fecha y PDF) con <b>Asignar comprobante</b>.
          </div>
          <DataTable value={resultado.retenciones} size="small" showGridlines stripedRows dataKey="retencionId">
            <Column header="Retención" field="retencionId" style={{ width: "6rem" }} />
            <Column header="Proveedor" field="proveedor" />
            <Column header="Factura" field="numeroDocumentoOrigen" style={{ width: "10rem" }} />
            <Column header="Retención S/" body={(r) => dinero(r.importeRetenido)} style={{ textAlign: "right", width: "9rem" }} />
            <Column header="Asiento" field="numeroAsiento" style={{ width: "10rem" }} />
            <Column header="Ver" style={{ width: "5rem" }} body={(r) => <Button icon="pi pi-eye" className="p-button-text" tooltip="Ver asiento contable" onClick={() => setAsientoVer(r)} />} />
          </DataTable>
          <div style={{ textAlign: "right", marginTop: 12 }}>
            <Button label="Cerrar" icon="pi pi-times" onClick={onHide} />
          </div>
          <Dialog header={`Asiento ${asientoVer?.numeroAsiento || ""}`} visible={!!asientoVer} onHide={() => setAsientoVer(null)} style={{ width: "85vw", maxWidth: 1000 }} modal maximizable>
            {asientoVer && <AsientoContableViewer asientoContableId={asientoVer.asientoId} showHeader />}
          </Dialog>
        </>
      )}
    </Dialog>
  );
}
