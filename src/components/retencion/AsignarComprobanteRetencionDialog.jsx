// src/components/retencion/AsignarComprobanteRetencionDialog.jsx
// Paso A: el comprobante de retención que la empresa genera en SUNAT (E001-168) cubre una o varias retenciones DEL MISMO proveedor. Aquí se escribe su N° y fecha
// una sola vez para las retenciones marcadas y luego se adjunta su PDF, que se copia a todas.
import React, { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { confirmDialog } from "primereact/confirmdialog";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Toast } from "primereact/toast";
import PdfComprobanteRetencionCard from "./PdfComprobanteRetencionCard";
import { mensajeDeError } from "../../utils/mensajeError";
import { asignarComprobanteRetencion, sincronizarPdfComprobanteRetencion } from "../../api/tesoreria/declaracionRetencion";

const dinero = (n) => Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Documento de la compra = el comprobante del proveedor (documento final); si aún no lo tiene, el N° interno de la orden
const documentoDe = (r) => r.ordenCompra?.numeroDocumentoFinal || r.ordenCompra?.numeroDocumento || `Retención ${r.id}`;
const fecha = (f) => (f ? new Date(f).toLocaleDateString("es-PE") : "-");

export default function AsignarComprobanteRetencionDialog({ visible, onHide, retenciones = [], onAsignado }) {
  const toast = useRef(null);
  const [numero, setNumero] = useState("");
  const [fechaEmision, setFechaEmision] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [cargando, setCargando] = useState(false);
  const { control, setValue, watch, getValues, formState: { errors } } = useForm({ defaultValues: { urlComprobantePdf: "" } });
  const urlPdf = watch("urlComprobantePdf");

  useEffect(() => {
    if (!visible) return;
    setNumero("");
    setFechaEmision(null);
    setResultado(null);
    setValue("urlComprobantePdf", retenciones[0]?.urlComprobantePdf || "");
  }, [visible]);

  // El adjunto genérico guarda el PDF solo en la primera retención: ya asignado el comprobante, se copia a las demás del mismo comprobante
  // (tanto si el PDF se sube después de asignar como si se subió antes)
  useEffect(() => {
    if (!resultado || !urlPdf) return;
    sincronizarPdfComprobanteRetencion(resultado.primeraRetencionId)
      .then(() => onAsignado?.())
      .catch((error) => toast.current?.show({ severity: "error", summary: "No se pudo copiar el PDF a las demás retenciones", detail: mensajeDeError(error, "No se pudo copiar el PDF del comprobante"), life: 12000 }));
  }, [urlPdf, resultado]);

  const proveedores = [...new Set(retenciones.map((r) => r.entidadComercial?.razonSocial || r.entidadComercialId))];
  const mezcla = proveedores.length > 1;
  const total = retenciones.reduce((a, r) => a + Number(r.importeRequerido || 0), 0);
  const conComprobante = retenciones.filter((r) => Number(r.importePagado) > 0);

  const asignar = async (confirmarSinPago = false) => {
    try {
      setCargando(true);
      const res = await asignarComprobanteRetencion({
        retencionIds: retenciones.map((r) => Number(r.id)),
        numeroDocumento: numero,
        // Fecha del comprobante: medianoche local (nunca texto AAAA-MM-DD, el servidor la correría un día)
        fechaEmision: fechaEmision ? fechaEmision.toISOString() : undefined,
        confirmarSinPago,
      });
      setResultado(res);
      toast.current?.show({ severity: "success", summary: "Comprobante asignado", detail: `El comprobante ${res.numeroDocumento} se aplicó a ${res.cantidad} retención(es) por S/ ${dinero(res.total)}. Si aún no adjuntó el PDF, súbalo en el bloque de abajo.`, life: 9000 });
      onAsignado?.();
    } catch (error) {
      // Compra anterior a 2027 sin pago completo al proveedor: se avisa y, si el usuario confirma, se asigna igual (regularización)
      if (error?.response?.data?.codigo === "RETENCION_COMPRA_SIN_PAGAR") {
        confirmDialog({
          header: "Compra sin pago completo al proveedor",
          icon: "pi pi-exclamation-triangle",
          message: [error.response.data.mensaje, ...(error.response.data.problemas || [])].join("\n\n"),
          acceptLabel: "Sí, asignar de todos modos",
          rejectLabel: "Cancelar",
          acceptClassName: "p-button-warning",
          style: { width: "600px", whiteSpace: "pre-line" },
          accept: () => asignar(true),
        });
        setCargando(false);
        return;
      }
      toast.current?.show({ severity: "error", summary: "No se pudo asignar el comprobante", detail: mensajeDeError(error, "No se pudo asignar el comprobante de retención"), life: 12000 });
    } finally {
      setCargando(false);
    }
  };

  return (
    <Dialog header="Asignar comprobante de retención" visible={visible} onHide={onHide} style={{ width: "92vw", maxWidth: 900 }} modal>
      <Toast ref={toast} />
      <div style={{ marginBottom: 8 }}>
        <b>Proveedor:</b> {proveedores.join(", ") || "-"} · <b>{retenciones.length}</b> retención(es) · <b>S/ {dinero(total)}</b>
      </div>
      {mezcla && <div className="p-error" style={{ marginBottom: 8 }}>Un comprobante de retención es de un solo proveedor: la selección mezcla varios. Marque solo las de uno.</div>}
      {conComprobante.length > 0 && !resultado && (
        <div className="p-error" style={{ marginBottom: 8 }}>
          Ya tienen comprobante: {conComprobante.map(documentoDe).join(", ")}. Quíteselo primero si debe cambiarlo.
        </div>
      )}

      <DataTable value={retenciones} size="small" stripedRows showGridlines dataKey="id">
        <Column header="Tipo" body={(r) => r.ordenCompra?.tipoDocumentoFinal?.descripcion || "-"} style={{ width: "8rem" }} />
        <Column header="Número" body={documentoDe} style={{ width: "10rem" }} />
        <Column header="Fecha" body={(r) => fecha(r.ordenCompra?.fechaFacturacion || r.ordenCompra?.fechaDocumento)} style={{ width: "7rem" }} />
        <Column header="Proveedor" body={(r) => r.entidadComercial?.razonSocial || "-"} />
        <Column header="Retención S/" body={(r) => dinero(r.importeRequerido)} style={{ textAlign: "right", width: "9rem" }} />
      </DataTable>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginTop: 12 }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label htmlFor="numeroComprobante" style={{ fontWeight: "bold", display: "block" }}>N° del comprobante de retención *</label>
          <InputText id="numeroComprobante" value={numero} onChange={(e) => setNumero(e.target.value.toUpperCase())} maxLength={40} placeholder="Ej: E001-168" disabled={!!resultado || cargando} style={{ width: "100%" }} />
        </div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <label htmlFor="fechaComprobante" style={{ fontWeight: "bold", display: "block" }}>Fecha de emisión *</label>
          <Calendar id="fechaComprobante" value={fechaEmision} onChange={(e) => setFechaEmision(e.value)} dateFormat="dd/mm/yy" showIcon disabled={!!resultado || cargando} style={{ width: "100%" }} />
        </div>
        <Button label="Asignar comprobante" icon="pi pi-check" onClick={() => asignar(false)} disabled={!!resultado || cargando || mezcla || !numero.trim() || !fechaEmision || retenciones.length === 0} />
      </div>

      {retenciones.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <PdfComprobanteRetencionCard
            retencionId={retenciones[0].id}
            control={control}
            errors={errors}
            setValue={setValue}
            watch={watch}
            getValues={getValues}
            defaultValues={{ urlComprobantePdf: retenciones[0].urlComprobantePdf || "" }}
          />
        </div>
      )}
    </Dialog>
  );
}
