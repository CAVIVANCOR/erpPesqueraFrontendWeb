// src/components/contabilidad/asientoContable/DetalleDialog.jsx
import React, { useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { InputNumber } from "primereact/inputnumber";
import { Calendar } from "primereact/calendar";
import CrearEntidadComercialButton from "../../shared/CrearEntidadComercialButton";
import PlanCuentaContableSelector from "../../common/PlanCuentaContableSelector";
import EntidadComercialSelector from "../../common/EntidadComercialSelector";
import CentroCostoSelector from "../../common/CentroCostoSelector";
import ActivoSelector from "../../common/ActivoSelector";
import AuditoriaDialog from "../../common/AuditoriaDialog";
import { useAuthStore } from "../../../shared/stores/useAuthStore";

export default function DetalleDialog({
  visible,
  onHide,
  editingDetalle,
  detalleFormData,
  setDetalleFormData,
  planCuentas,
  monedas,
  tiposDocumento,
  centrosCosto,
  entidadesComerciales,
  activos,
  submodulosOptions,
  preFacturas,
  formData,
  handleCuentaChange,
  handleSubmoduloOrigenChange,
  handlePreFacturaChange,
  handleEntidadComercialChange,
  handleEntidadComercialCreada,
  handleSaveDetalle,
  nombreUsuarioCreador,
  nombreUsuarioActualizador,
  setNombreUsuarioCreador,
  setNombreUsuarioActualizador,
  isReadOnly,
  toast,
  personal,
}) {


  const monedasOptions = monedas.map((m) => ({
    label: m.codigoSunat,
    value: Number(m.id),
  }));

  // Se incrementa al crear una entidad nueva para que el selector genérico (que carga su propia lista) la incluya
  const [refreshEntidades, setRefreshEntidades] = useState(0);

  const preFacturasOptions = preFacturas.map((pf) => ({
    label: `${pf.numeroDocumento} - ${new Date(pf.fechaDocumento).toLocaleDateString()}${pf.estado ? ` - ${pf.estado.descripcion}` : ""}`,
    value: Number(pf.id),
    data: pf,
  }));

  return (
    <Dialog
      header={editingDetalle ? "Editar Detalle" : "Nuevo Detalle"}
      visible={visible}
      style={{ width: "1300px" }}
      onHide={onHide}
      modal
      maximizable
      maximized={true}
    >
      <div className="p-fluid">
        {/* CUENTA CONTABLE */}
        <div
          style={{
            display: "flex",
            gap: 10,
            flexDirection: window.innerWidth < 768 ? "column" : "row",
          }}
        >
          <div style={{ flex: 1 }}>
            {/* CUENTA CONTABLE */}
            <PlanCuentaContableSelector
              value={detalleFormData.planCuentaId}
              onChange={handleCuentaChange}
              label="Cuenta Contable"
              required={true}
              placeholder="Seleccionar cuenta contable"
              disabled={isReadOnly}
              showClearButton={true}
            />
          </div>
        </div>

        {/* SUBMÓDULO, DOCUMENTO ORIGEN, ENTIDAD COMERCIAL */}
        <div
          style={{
            display: "flex",
            alignItems: "end",
            gap: 10,
            flexDirection: window.innerWidth < 768 ? "column" : "row",
            marginTop: 10,
          }}
        >
          <div style={{ flex: 1 }}>
            <label htmlFor="submoduloOrigenLineaId">Submódulo Origen</label>
            <Dropdown
              id="submoduloOrigenLineaId"
              value={Number(detalleFormData.submoduloOrigenLineaId) || null}
              options={submodulosOptions}
              onChange={(e) => handleSubmoduloOrigenChange(e.value)}
              placeholder="Seleccionar submódulo"
              showClear
              disabled={true}
              filter
              filterBy="label"
            />
          </div>

          <div style={{ flex: 1 }}>
            <label
              htmlFor="procesoOrigenLineaIdDisplay"
              style={{ fontWeight: "bold" }}
            >
              ID (Doc. Origen)
            </label>
            <InputNumber
              id="procesoOrigenLineaIdDisplay"
              value={detalleFormData.procesoOrigenLineaId}
              onValueChange={(e) =>
                setDetalleFormData({
                  ...detalleFormData,
                  procesoOrigenLineaId: e.value,
                })
              }
              useGrouping={false}
              disabled={true}
            />
          </div>

          <div style={{ flex: 2 }}>
            <EntidadComercialSelector
              value={detalleFormData.entidadComercialId ? Number(detalleFormData.entidadComercialId) : null}
              onChange={(id) => handleEntidadComercialChange(id || null)}
              label="Entidad Comercial"
              placeholder="Seleccionar entidad"
              permitirLimpiar
              disabled={isReadOnly}
              refreshTrigger={refreshEntidades}
            />
          </div>

          <div style={{ flex: 0.25 }}>
            <CrearEntidadComercialButton
              empresaId={formData.empresaId}
              tipoEntidad="ambos"
              onEntidadCreada={(entidad) => {
                setRefreshEntidades(Date.now());
                return handleEntidadComercialCreada(entidad);
              }}
              label="Crear"
              icon="pi pi-building"
              severity="info"
              outlined={true}
              disabled={!formData.empresaId}
              className="w-full"
              toast={toast}
              tooltip="Crear nueva entidad comercial"
            />
          </div>
        </div>

        {/* TIPO DOC, ID, NÚMERO, FECHAS */}
        <div
          style={{
            display: "flex",
            gap: 10,
            flexDirection: window.innerWidth < 768 ? "column" : "row",
            marginTop: 10,
          }}
        >
          <div style={{ flex: 1 }}>
            <label htmlFor="tipoDocumentoOrigenId">Tipo Doc. Origen</label>
            <Dropdown
              id="tipoDocumentoOrigenId"
              value={detalleFormData.tipoDocumentoOrigenId}
              options={tiposDocumento.map((td) => ({
                label: td.descripcion,
                value: Number(td.id),
              }))}
              onChange={(e) =>
                setDetalleFormData({
                  ...detalleFormData,
                  tipoDocumentoOrigenId: e.value,
                })
              }
              placeholder="Seleccionar tipo"
              showClear
              disabled={isReadOnly}
            />
          </div>



          <div style={{ flex: 1 }}>
            <label
              htmlFor="numeroDocumentoOrigen"
              style={{ fontWeight: "bold" }}
            >
              Número Doc. Origen
            </label>
            <InputText
              id="numeroDocumentoOrigen"
              value={detalleFormData.numeroDocumentoOrigen}
              onChange={(e) =>
                setDetalleFormData({
                  ...detalleFormData,
                  numeroDocumentoOrigen: e.target.value,
                })
              }
              disabled={isReadOnly}
            />
          </div>

          <div style={{ flex: 1 }}>
            <label
              htmlFor="fechaDocumentoOrigen"
              style={{ fontWeight: "bold" }}
            >
              Fecha Doc. Origen
            </label>
            <Calendar
              id="fechaDocumentoOrigen"
              value={detalleFormData.fechaDocumentoOrigen}
              onChange={(e) =>
                setDetalleFormData({
                  ...detalleFormData,
                  fechaDocumentoOrigen: e.value,
                })
              }
              dateFormat="dd/mm/yy"
              showIcon
              disabled={isReadOnly}
            />
          </div>

          <div style={{ flex: 1 }}>
            <label htmlFor="fechaVenceDocumentoOrigen">
              Fecha Vence Doc. Origen
            </label>
            <Calendar
              id="fechaVenceDocumentoOrigen"
              value={detalleFormData.fechaVenceDocumentoOrigen}
              onChange={(e) =>
                setDetalleFormData({
                  ...detalleFormData,
                  fechaVenceDocumentoOrigen: e.value,
                })
              }
              dateFormat="dd/mm/yy"
              showIcon
              disabled={isReadOnly}
            />
          </div>
        </div>

        {/* GLOSA */}
        <div
          style={{
            display: "flex",
            gap: 10,
            flexDirection: window.innerWidth < 768 ? "column" : "row",
            marginTop: 10,
          }}
        >
          <div style={{ flex: 1 }}>
            <label htmlFor="glosaDetalle" style={{ fontWeight: "bold" }}>
              Glosa <span style={{ color: "red" }}>*</span>
            </label>
            <InputTextarea
              id="glosaDetalle"
              value={detalleFormData.glosa}
              onChange={(e) =>
                setDetalleFormData({
                  ...detalleFormData,
                  glosa: e.target.value,
                })
              }
              rows={2}
            />
          </div>
        </div>

        {/* MONEDA, DEBE, HABER */}
        <div
          style={{
            display: "flex",
            gap: 10,
            flexDirection: window.innerWidth < 768 ? "column" : "row",
            marginTop: 10,
          }}
        >
          <div style={{ flex: 1 }}>
            <label htmlFor="monedaIdDetalle" style={{ fontWeight: "bold" }}>
              Moneda <span style={{ color: "red" }}>*</span>
            </label>
            <Dropdown
              id="monedaIdDetalle"
              value={detalleFormData.monedaId}
              options={monedasOptions}
              onChange={(e) =>
                setDetalleFormData({
                  ...detalleFormData,
                  monedaId: e.value,
                })
              }
              placeholder="Seleccionar moneda"
            />
          </div>

          <div style={{ flex: 1 }}>
            <label htmlFor="debe">Debe</label>
            <InputNumber
              id="debe"
              value={
                Number(detalleFormData.monedaId) !== 1
                  ? detalleFormData.debeMonedaExtranjera || 0
                  : detalleFormData.debe || 0
              }
              onValueChange={(e) => {
                const valor = e.value || 0;
                if (Number(detalleFormData.monedaId) !== 1) {
                  setDetalleFormData({
                    ...detalleFormData,
                    debeMonedaExtranjera: valor,
                    haberMonedaExtranjera: 0,
                    debe: 0,
                    haber: 0,
                  });
                } else {
                  setDetalleFormData({
                    ...detalleFormData,
                    debe: valor,
                    haber: 0,
                    debeMonedaExtranjera: null,
                    haberMonedaExtranjera: null,
                  });
                }
              }}
              mode="currency"
              currency={Number(detalleFormData.monedaId) === 2 ? "USD" : "PEN"}
              locale="es-PE"
            />
          </div>

          <div style={{ flex: 1 }}>
            <label htmlFor="haber">Haber</label>
            <InputNumber
              id="haber"
              value={
                Number(detalleFormData.monedaId) !== 1
                  ? detalleFormData.haberMonedaExtranjera || 0
                  : detalleFormData.haber || 0
              }
              onValueChange={(e) => {
                const valor = e.value || 0;
                if (Number(detalleFormData.monedaId) !== 1) {
                  setDetalleFormData({
                    ...detalleFormData,
                    haberMonedaExtranjera: valor,
                    debeMonedaExtranjera: 0,
                    debe: 0,
                    haber: 0,
                  });
                } else {
                  setDetalleFormData({
                    ...detalleFormData,
                    haber: valor,
                    debe: 0,
                    debeMonedaExtranjera: null,
                    haberMonedaExtranjera: null,
                  });
                }
              }}
              mode="currency"
              currency={Number(detalleFormData.monedaId) === 2 ? "USD" : "PEN"}
              locale="es-PE"
            />
          </div>
        </div>

        {/* CENTRO DE COSTO */}
        <div
          style={{
            display: "flex",
            gap: 10,
            flexDirection: window.innerWidth < 768 ? "column" : "row",
            marginTop: 10,
          }}
        >
          <div style={{ flex: 1 }}>
            <CentroCostoSelector
              value={detalleFormData.centroCostoId ? Number(detalleFormData.centroCostoId) : null}
              onChange={(id) =>
                setDetalleFormData((previo) => ({
                  ...previo,
                  centroCostoId: id || null,
                }))
              }
              label="Centro de Costo"
              placeholder="Seleccionar centro de costo"
              disabled={isReadOnly}
            />
          </div>
        </div>

        {/* ACTIVO FIJO */}
        <div
          style={{
            display: "flex",
            gap: 10,
            flexDirection: window.innerWidth < 768 ? "column" : "row",
            marginTop: 10,
          }}
        >
          <div style={{ flex: 1 }}>
            <ActivoSelector
              value={detalleFormData.activoId ? Number(detalleFormData.activoId) : null}
              onChange={(id) =>
                setDetalleFormData((previo) => ({
                  ...previo,
                  activoId: id || null,
                }))
              }
              empresaIdPreseleccionada={formData.empresaId ? Number(formData.empresaId) : null}
              placeholder="Seleccionar activo fijo"
              disabled={isReadOnly}
            />
          </div>
        </div>

        {/* AUDITORÍA */}
        {editingDetalle &&
          (editingDetalle.creadoEn || editingDetalle.actualizadoEn) && (
            <div
              style={{
                marginTop: 20,
                padding: 10,
                backgroundColor: "#f5f5f5",
                borderRadius: 5,
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 10,
                }}
              >
                <div>
                  <label style={{ fontSize: "12px", color: "#666" }}>
                    Creado
                  </label>
                  <InputText
                    value={
                      editingDetalle.creadoEn
                        ? new Date(editingDetalle.creadoEn).toLocaleString(
                          "es-PE",
                        )
                        : "N/A"
                    }
                    disabled
                    style={{ fontSize: "12px" }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: "12px", color: "#666" }}>
                    Creado Por
                  </label>
                  <InputText
                    value={nombreUsuarioCreador}
                    disabled
                    style={{ fontSize: "12px" }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: "12px", color: "#666" }}>
                    Actualizado
                  </label>
                  <InputText
                    value={
                      editingDetalle.actualizadoEn
                        ? new Date(editingDetalle.actualizadoEn).toLocaleString(
                          "es-PE",
                        )
                        : "N/A"
                    }
                    disabled
                    style={{ fontSize: "12px" }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: "12px", color: "#666" }}>
                    Actualizado Por
                  </label>
                  <InputText
                    value={nombreUsuarioActualizador}
                    disabled
                    style={{ fontSize: "12px" }}
                  />
                </div>
              </div>
            </div>
          )}

        {/* BOTONES */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 8,
            marginTop: 18,
          }}
        >
          {/* ⭐ SECCIÓN DE AUDITORÍA (solo en edición) */}
          {editingDetalle && detalleFormData.id && (
            <div style={{ marginTop: "1rem" }}>
              <AuditoriaDialog
                data={detalleFormData}
                fieldMapping={{
                  fechaCreacion: "creadoEn",
                  creadoPor: "creadoPor",
                  fechaActualizacion: "actualizadoEn",
                  actualizadoPor: "actualizadoPor",
                }}
                usuarios={personal?.map((p) => ({
                  label: `${p.nombres || ""} ${p.apellidoPaterno || ""} ${p.apellidoMaterno || ""}`.trim(),
                  value: Number(p.id),
                })) || []}
                esSuperUsuario={useAuthStore.getState().usuario?.rol === "SUPERUSUARIO"}
                onSave={(datosCorregidos) => {
                  setDetalleFormData({
                    ...detalleFormData,
                    creadoPor: datosCorregidos.creadoPor,
                    actualizadoPor: datosCorregidos.actualizadoPor,
                    creadoEn: datosCorregidos.fechaCreacion,
                    actualizadoEn: datosCorregidos.fechaActualizacion,
                  });
                }}
                buttonProps={{
                  label: useAuthStore.getState().usuario?.rol === "SUPERUSUARIO" ? "Auditoría" : "Ver Auditoría",
                  className: "p-button-info",
                  icon: "pi pi-history",
                  size: "small",
                }}
              />
            </div>
          )}
          <Button
            label="Cancelar"
            icon="pi pi-times"
            onClick={() => {
              onHide();
              setNombreUsuarioCreador("N/A");
              setNombreUsuarioActualizador("N/A");
            }}
            type="button"
            className="p-button-warning"
            severity="warning"
            raised
          />
          <Button
            label="Guardar"
            icon="pi pi-check"
            onClick={handleSaveDetalle}
            type="button"
            className="p-button-success"
            severity="success"
            raised
          />
        </div>
      </div>
    </Dialog>
  );
}
