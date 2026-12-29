/**
 * PdfComprobanteRetencionCard.jsx - WRAPPER para Sistema PDF V2
 *
 * PDF del comprobante de retención (E001-...) que la empresa genera en SUNAT. Un mismo comprobante puede cubrir varias retenciones del mismo proveedor:
 * el archivo se guarda en la retención indicada (entityId, campo Retencion.urlComprobantePdf) y quien use este componente debe copiarlo a las demás
 * retenciones del comprobante con sincronizarPdfComprobanteRetencion.
 *
 * Mismo contrato de props que los demás Pdf...Card (PdfComprobanteEntidadRecaudadoraTributariaCard, etc.).
 */

import React from "react";
import { Panel } from "primereact/panel";
import PDFDocumentManager from "../pdf/PDFDocumentManager";

/**
 * @param {number|string} props.retencionId - Retención que recibe el archivo
 * @param {Object} props.control - Control de React Hook Form
 * @param {Object} props.errors - Errores de validación
 * @param {Function} props.setValue - Función para setear valores
 * @param {Function} props.watch - Función para observar cambios
 * @param {Function} props.getValues - Función para obtener valores
 * @param {Object} props.defaultValues - Valores por defecto
 * @param {Boolean} props.readOnly - Modo solo lectura
 */
const PdfComprobanteRetencionCard = ({ retencionId, control, errors, setValue, watch, getValues, defaultValues = {}, readOnly = false }) => {
  return (
    <Panel header="📎 PDF del Comprobante de Retención (SUNAT)" style={{ marginBottom: 12 }}>
      <p style={{ margin: "0 0 12px", fontSize: "0.85rem", color: "#6c757d" }}>
        Adjunte el PDF que entrega SUNAT. Queda grabado en la retención y se copia a las demás retenciones del mismo comprobante.
      </p>

      {retencionId && (
        <PDFDocumentManager
          moduleName="retencion-comprobante"
          fieldName="urlComprobantePdf"
          entityId={retencionId}
          title="Comprobante de Retención"
          dialogTitle="Comprobante de Retención"
          uploadButtonLabel="Capturar/Subir PDF"
          viewButtonLabel="Ver Comprobante"
          downloadButtonLabel="Descargar"
          emptyMessage="No hay PDF del comprobante de retención cargado"
          emptyDescription="Puede adjuntarlo ahora."
          control={control}
          errors={errors}
          setValue={setValue}
          watch={watch}
          getValues={getValues}
          defaultValues={defaultValues}
          readOnly={readOnly}
        />
      )}
    </Panel>
  );
};

export default PdfComprobanteRetencionCard;
