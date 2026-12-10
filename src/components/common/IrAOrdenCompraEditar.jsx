// src/components/common/IrAOrdenCompraEditar.jsx
import React, { useCallback, useRef, useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { ProgressSpinner } from "primereact/progressspinner";
import { Toast } from "primereact/toast";
import OrdenCompraForm from "../ordenCompra/OrdenCompraForm";
import { usePermissions } from "../../hooks/usePermissions";
import { getOrdenCompraPorId, actualizarOrdenCompra } from "../../api/ordenCompra";
import { getEmpresas } from "../../api/empresa";
import { getEntidadesComerciales } from "../../api/entidadComercial";
import { getFormasPago } from "../../api/formaPago";
import { getProductos } from "../../api/producto";
import { getPersonal } from "../../api/personal";
import { getEstadosMultiFuncion } from "../../api/estadoMultiFuncion";
import { getRequerimientosCompra } from "../../api/requerimientoCompra";
import { getMonedas } from "../../api/moneda";
import { getCentrosCosto } from "../../api/centroCosto";
import { getTiposDocumento } from "../../api/tipoDocumento";
import { getSeriesDoc } from "../../api/serieDoc";
import { getUnidadesNegocio } from "../../api/unidadNegocio";
import { getPeriodosContables } from "../../api/contabilidad/periodoContable";
import { getMotivoNotaCreditoDebitoActivos } from "../../api/ventas/motivoNotaCreditoDebito";
import { mensajeDeError } from "../../utils/mensajeError";

// Submódulo de permisos de las órdenes de compra (misma ruta con la que se registra la pantalla de Compras)
const RUTA_PERMISOS_ORDEN_COMPRA = "ordenCompra";

/**
 * Botón genérico para abrir y EDITAR una Orden de Compra desde cualquier módulo (Cuentas por Pagar, Tesorería, etc.),
 * con el mismo OrdenCompraForm de Compras. Carga por sí solo los catálogos que el formulario necesita al abrirse,
 * así quien lo usa solo pasa el id. Es el camino inverso de IrACxPEditar y el equivalente de IrAPreFacturaEditar.
 *
 * Guardar actualiza la orden y su CxP (el servidor refleja número y fechas del documento en la CxP).
 * Aprobar, anular, reactivar y generar kardex o CxP NO se ejecutan desde aquí: modifican el documento y su CxP desde
 * la que se abrió, por eso esas acciones se hacen en Compras, Órdenes de Compra.
 *
 * @param {number|BigInt} props.ordenCompraId - ID de la orden de compra (obligatorio)
 * @param {string} props.label - Texto del botón (si se omite y no es onlyIcon, "Ir a Orden de Compra")
 * @param {boolean} props.onlyIcon - Solo ícono (para columnas de acciones de las listas)
 * @param {Function} props.onActualizada - Se llama tras guardar o cambiar la orden, para refrescar la pantalla de origen
 */
export default function IrAOrdenCompraEditar({
  ordenCompraId,
  label = null,
  onlyIcon = false,
  icon = "pi pi-shopping-cart",
  severity = "info",
  outlined = true,
  tooltip = "Ir a la Orden de Compra de origen",
  className = "",
  disabled = false,
  onActualizada,
}) {
  const toast = useRef(null);
  const permisos = usePermissions(RUTA_PERMISOS_ORDEN_COMPRA);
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
        orden, empresas, proveedores, formasPago, productos, personal, estados, requerimientos, monedas,
        centrosCosto, tiposDocumento, seriesDoc, unidadesNegocio, periodosContables, motivosNCND,
      ] = await Promise.all([
        getOrdenCompraPorId(ordenCompraId),
        getEmpresas(),
        getEntidadesComerciales(),
        getFormasPago(),
        getProductos(),
        getPersonal(),
        getEstadosMultiFuncion(),
        getRequerimientosCompra(),
        getMonedas(),
        getCentrosCosto(),
        getTiposDocumento(),
        getSeriesDoc(),
        getUnidadesNegocio({ activo: true }),
        getPeriodosContables(),
        getMotivoNotaCreditoDebitoActivos(),
      ]);
      setData(orden);
      setCatalogos({
        empresas, proveedores, formasPago, productos, monedas, centrosCosto, tiposDocumento, seriesDoc,
        unidadesNegocio: unidadesNegocio || [],
        periodosContables: periodosContables || [],
        motivosNCND: motivosNCND || [],
        personalOptions: personal.map((p) => ({ ...p, nombreCompleto: `${p.nombres || ""} ${p.apellidos || ""}`.trim() })),
        // Estados de documento de la orden de compra (tipoProvieneDeId = 12), igual que la pantalla de Compras
        estadosOrden: estados.filter((e) => Number(e.tipoProvieneDeId) === 12 && !e.cesado),
        requerimientos: (requerimientos || []).filter((r) => r.estadoDocId === 33),
      });
    } catch (err) {
      setError(mensajeDeError(err, "No se pudo cargar la orden de compra de origen"));
    } finally {
      setCargando(false);
    }
  }, [ordenCompraId]);

  const abrir = () => {
    setVisible(true);
    cargar();
  };

  // Recarga el documento y avisa a la pantalla de origen (la CxP pudo cambiar con el documento)
  const recargar = async () => {
    setData(await getOrdenCompraPorId(ordenCompraId));
    setRefreshKey((k) => k + 1);
    if (onActualizada) await onActualizada();
  };

  const recargarSinFallar = async () => {
    try {
      await recargar();
    } catch (err) {
      avisar("error", "Error", mensajeDeError(err, "No se pudo recargar la orden de compra"));
    }
  };

  const guardar = async (datos) => {
    if (!permisos.puedeEditar) return avisar("warn", "Acceso denegado", "No tiene permiso para editar órdenes de compra.");
    setGuardando(true);
    try {
      await actualizarOrdenCompra(ordenCompraId, datos);
      avisar("success", "Actualizado", "Orden de compra actualizada. Su cuenta por pagar refleja el documento y las fechas.");
      await recargar();
    } catch (err) {
      avisar("error", "Error", mensajeDeError(err, "No se pudo guardar la orden de compra"), 10000);
    } finally {
      setGuardando(false);
    }
  };

  const soloEnCompras = () =>
    avisar("info", "Acción en Compras", "Aprobar, anular, reactivar o generar kardex y CxP modifica el documento y su cuenta por pagar: hágalo en Compras, Órdenes de Compra.", 8000);

  return (
    <>
      <Toast ref={toast} />
      <Button
        type="button"
        icon={icon}
        label={onlyIcon ? undefined : label || "Ir a Orden de Compra"}
        severity={severity}
        outlined={outlined}
        rounded={onlyIcon}
        text={onlyIcon}
        size={onlyIcon ? "small" : undefined}
        className={className}
        onClick={abrir}
        disabled={disabled || !ordenCompraId}
        tooltip={tooltip}
        tooltipOptions={{ position: "top" }}
      />

      <Dialog
        visible={visible}
        onHide={() => setVisible(false)}
        header={
          <div>
            <i className="pi pi-shopping-cart" style={{ marginRight: "0.5rem" }} />
            {data ? `Editar Orden de Compra: ${data.numeroDocumento || data.id}` : "Orden de Compra"}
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
            <p>Cargando orden de compra...</p>
          </div>
        )}
        {error && !cargando && <p style={{ color: "#c0392b", fontWeight: "bold" }}>{error}</p>}
        {data && catalogos && !cargando && (
          <OrdenCompraForm
            key={`${data.id}-${refreshKey}`}
            isEdit={true}
            defaultValues={data}
            onSubmit={guardar}
            onCancel={() => setVisible(false)}
            onAprobar={soloEnCompras}
            onAnular={soloEnCompras}
            onReactivar={soloEnCompras}
            onGenerarKardex={soloEnCompras}
            onGenerarCxP={soloEnCompras}
            onGenerarDesdeRequerimiento={() => {}}
            onIrAlOrigen={() => {}}
            onIrAMovimientoAlmacen={() => {}}
            onProveedorCreado={async () => {
              const proveedores = await getEntidadesComerciales();
              setCatalogos((prev) => ({ ...prev, proveedores }));
            }}
            onRecargarRegistro={recargarSinFallar}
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
