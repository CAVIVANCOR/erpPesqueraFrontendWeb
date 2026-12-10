// src/components/common/IrAPreFacturaEditar.jsx
import React, { useCallback, useRef, useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { ProgressSpinner } from "primereact/progressspinner";
import { Toast } from "primereact/toast";
import PreFacturaForm from "../preFactura/PreFacturaForm";
import { usePermissions } from "../../hooks/usePermissions";
import { getPreFacturaPorId, actualizarPreFactura } from "../../api/preFactura";
import { getEmpresas } from "../../api/empresa";
import { getTiposDocumento } from "../../api/tipoDocumento";
import { getEntidadesComerciales } from "../../api/entidadComercial";
import { getFormasPago } from "../../api/formaPago";
import { getProductos } from "../../api/producto";
import { getEstadosMultiFuncion } from "../../api/estadoMultiFuncion";
import { getCentrosCosto } from "../../api/centroCosto";
import { getMonedas } from "../../api/moneda";
import { getUnidadesNegocio } from "../../api/unidadNegocio";
import { getIncoterms } from "../../api/incoterm";
import { getTiposContenedor } from "../../api/tipoContenedor";
import { getTiposProducto } from "../../api/tipoProducto";
import { getPersonal } from "../../api/personal";
import { getBancos } from "../../api/banco";
import { getPeriodosContables } from "../../api/contabilidad/periodoContable";
import { getMotivoNotaCreditoDebitoActivos } from "../../api/ventas/motivoNotaCreditoDebito";
import { mensajeDeError } from "../../utils/mensajeError";

// Submódulo de permisos de las pre-facturas (misma ruta con la que se registra la pantalla de Ventas)
const RUTA_PERMISOS_PREFACTURA = "preFactura";

/**
 * Botón genérico para abrir y EDITAR una Pre-Factura desde cualquier módulo (Cuentas por Cobrar, Tesorería, etc.),
 * con el mismo PreFacturaForm de Ventas. Carga por sí solo todos los catálogos que el formulario necesita al abrirse,
 * así quien lo usa solo pasa el id. Es el camino inverso de IrACxCEditar.
 *
 * Guardar actualiza la pre-factura y su CxC (el servidor refleja número y fechas del documento en la CxC).
 * Aprobar, anular y reactivar NO se ejecutan desde aquí: reactivar elimina la CxC desde la que se abrió, por eso esas
 * acciones se hacen en Ventas, Pre-Facturas.
 *
 * @param {number|BigInt} props.preFacturaId - ID de la pre-factura (obligatorio)
 * @param {string} props.label - Texto del botón (si se omite y no es onlyIcon, "Ir a Pre-Factura")
 * @param {boolean} props.onlyIcon - Solo ícono (para columnas de acciones de las listas)
 * @param {Function} props.onActualizada - Se llama tras guardar o cambiar la pre-factura, para refrescar la pantalla de origen
 */
export default function IrAPreFacturaEditar({
  preFacturaId,
  label = null,
  onlyIcon = false,
  icon = "pi pi-file-edit",
  severity = "info",
  outlined = true,
  tooltip = "Ir a la Pre-Factura de origen",
  className = "",
  disabled = false,
  onActualizada,
}) {
  const toast = useRef(null);
  const permisos = usePermissions(RUTA_PERMISOS_PREFACTURA);
  const [visible, setVisible] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [catalogos, setCatalogos] = useState(null);

  const avisar = (severity, summary, detail, life = 6000) => toast.current?.show({ severity, summary, detail, life });

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [
        preFactura, empresas, tiposDocumento, clientes, tiposProducto, formasPago, productos, personal, estados,
        centrosCosto, monedas, unidadesNegocio, bancos, periodosContables, motivosNCND, incoterms, tiposContenedor,
      ] = await Promise.all([
        getPreFacturaPorId(preFacturaId),
        getEmpresas(),
        getTiposDocumento(),
        getEntidadesComerciales(),
        getTiposProducto(),
        getFormasPago(),
        getProductos(),
        getPersonal(),
        getEstadosMultiFuncion(),
        getCentrosCosto(),
        getMonedas(),
        getUnidadesNegocio({ activo: true }),
        getBancos(),
        getPeriodosContables(),
        getMotivoNotaCreditoDebitoActivos(),
        getIncoterms(),
        getTiposContenedor(),
      ]);
      setData(preFactura);
      setCatalogos({
        empresas, tiposDocumento, clientes, tiposProducto, formasPago, productos, centrosCosto, monedas, bancos,
        unidadesNegocio: unidadesNegocio || [],
        periodosContables: periodosContables || [],
        motivosNCND: motivosNCND || [],
        incoterms: incoterms || [],
        tiposContenedor: tiposContenedor || [],
        personalOptions: personal.map((p) => ({ ...p, nombreCompleto: `${p.nombres || ""} ${p.apellidos || ""}`.trim() })),
        // Estados de documento de la pre-factura (tipoProvieneDeId = 14), igual que la pantalla de Ventas
        estadosDoc: estados.filter((e) => Number(e.tipoProvieneDeId) === 14 && !e.cesado),
      });
    } catch (err) {
      setError(mensajeDeError(err, "No se pudo cargar la pre-factura de origen"));
    } finally {
      setCargando(false);
    }
  }, [preFacturaId]);

  const abrir = () => {
    setVisible(true);
    cargar();
  };

  // Recarga el documento y avisa a la pantalla de origen (la CxC pudo cambiar con el documento)
  const recargar = async () => {
    setData(await getPreFacturaPorId(preFacturaId));
    setRefreshKey((k) => k + 1);
    if (onActualizada) await onActualizada();
  };

  const guardar = async (datos) => {
    if (!permisos.puedeEditar) return avisar("warn", "Acceso denegado", "No tiene permiso para editar pre-facturas.");
    setGuardando(true);
    try {
      await actualizarPreFactura(preFacturaId, datos);
      avisar("success", "Actualizado", "Pre-factura actualizada. Su cuenta por cobrar refleja el documento y las fechas.");
      await recargar();
    } catch (err) {
      avisar("error", "Error", mensajeDeError(err, "No se pudo guardar la pre-factura"), 10000);
    } finally {
      setGuardando(false);
    }
  };

  const soloEnVentas = () =>
    avisar("info", "Acción en Ventas", "Aprobar, anular o reactivar una pre-factura modifica el documento y su cuenta por cobrar: hágalo en Ventas, Pre-Facturas.", 8000);

  const recargarSinFallar = async () => {
    try {
      await recargar();
    } catch (err) {
      avisar("error", "Error", mensajeDeError(err, "No se pudo recargar la pre-factura"));
    }
  };

  return (
    <>
      <Toast ref={toast} />
      <Button
        type="button"
        icon={icon}
        label={onlyIcon ? undefined : label || "Ir a Pre-Factura"}
        severity={severity}
        outlined={outlined}
        rounded={onlyIcon}
        text={onlyIcon}
        size={onlyIcon ? "small" : undefined}
        className={className}
        onClick={abrir}
        disabled={disabled || !preFacturaId}
        tooltip={tooltip}
        tooltipOptions={{ position: "top" }}
      />

      <Dialog
        visible={visible}
        onHide={() => setVisible(false)}
        header={
          <div>
            <i className="pi pi-file-edit" style={{ marginRight: "0.5rem" }} />
            {data ? `Editar Pre-Factura: ${data.codigo || data.id}` : "Pre-Factura"}
          </div>
        }
        style={{ width: "95vw", maxWidth: "1500px" }}
        modal
        maximizable
        blockScroll
      >
        {cargando && (
          <div style={{ textAlign: "center", padding: "2rem" }}>
            <ProgressSpinner />
            <p>Cargando pre-factura...</p>
          </div>
        )}
        {error && !cargando && <p style={{ color: "#c0392b", fontWeight: "bold" }}>{error}</p>}
        {data && catalogos && !cargando && (
          <PreFacturaForm
            key={`${data.id}-${refreshKey}`}
            isEdit={true}
            defaultValues={data}
            onSubmit={guardar}
            onCancel={() => setVisible(false)}
            onAprobar={soloEnVentas}
            onAnular={soloEnVentas}
            onReactivar={soloEnVentas}
            onActualizar={recargarSinFallar}
            onStockDespachado={recargarSinFallar}
            onClienteCreado={(cliente) => setCatalogos((prev) => ({ ...prev, clientes: [...prev.clientes, cliente] }))}
            onIrAPreFacturaOrigen={() => {}}
            onIrAMovimientoAlmacen={() => {}}
            onIrACotizacionVenta={() => {}}
            onIrAContratoServicio={() => {}}
            loading={guardando}
            toast={toast}
            permisos={permisos}
            readOnly={!permisos.puedeEditar}
            empresaFija={data.empresaId}
            {...catalogos}
          />
        )}
      </Dialog>
    </>
  );
}
