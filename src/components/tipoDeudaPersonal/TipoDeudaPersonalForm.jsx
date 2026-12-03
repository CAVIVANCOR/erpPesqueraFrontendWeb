// src/components/tipoDeudaPersonal/TipoDeudaPersonalForm.jsx
import React, { useState, useEffect } from "react";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Dropdown } from "primereact/dropdown";
import { classNames } from "primereact/utils";
import { useForm, Controller } from "react-hook-form";
import { getCategoriaTipoDeudaPersonalActivos } from "../../api/tesoreria/categoriaTipoDeudaPersonal";
import PlanCuentaContableSelector from "../common/PlanCuentaContableSelector";
import { FRECUENCIA_PAGO_OPTIONS } from "../../utils/utils";

const TipoDeudaPersonalForm = ({
  isEdit,
  defaultValues,
  onSubmit,
  onCancel,
  loading,
}) => {
  const [categorias, setCategorias] = useState([]);
  const [loadingCategorias, setLoadingCategorias] = useState(false);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
    setValue,
  } = useForm({
    defaultValues: {
      nombre: "",
      descripcion: "",
      categoriaId: null,
      cuentaContableId: null,
      cuentaProvisionId: null,
      tipoBeneficioProvision: null,
      periodicidad: null,
      activo: true,
    },
    mode: "onChange",
  });

  // Cargar categorías
  useEffect(() => {
    const loadCategorias = async () => {
      try {
        setLoadingCategorias(true);
        const categoriasData = await getCategoriaTipoDeudaPersonalActivos();
        setCategorias(categoriasData || []);
      } catch (error) {
        console.error("Error al cargar categorías:", error);
      } finally {
        setLoadingCategorias(false);
      }
    };
    loadCategorias();
  }, []);

  useEffect(() => {
    if (defaultValues) {
      setValue("nombre", defaultValues.nombre || "");
      setValue("descripcion", defaultValues.descripcion || "");
      setValue("categoriaId", defaultValues.categoriaId || null);
      setValue("cuentaContableId", defaultValues.cuentaContableId || null);
      setValue("cuentaProvisionId", defaultValues.cuentaProvisionId || null);
      setValue("tipoBeneficioProvision", defaultValues.tipoBeneficioProvision || null);
      setValue("periodicidad", defaultValues.periodicidad || null);
      setValue("activo", defaultValues.activo !== undefined ? defaultValues.activo : true);
    } else {
      reset({
        nombre: "",
        descripcion: "",
        categoriaId: null,
        cuentaContableId: null,
        cuentaProvisionId: null,
      tipoBeneficioProvision: null,
        periodicidad: null,
        activo: true,
      });
    }
  }, [defaultValues, setValue, reset]);

  const handleFormSubmit = (data) => {
    const datosNormalizados = {
      nombre: data.nombre.trim(),
      descripcion: data.descripcion?.trim() || null,
      categoriaId: data.categoriaId ? Number(data.categoriaId) : null,
      // IMPORTANTE: Permitir valor 0 para limpiar cuenta contable
      // El componente PlanCuentaContableSelector envía 0 cuando se limpia
      cuentaContableId: (data.cuentaContableId !== null && data.cuentaContableId !== undefined)
        ? Number(data.cuentaContableId)
        : null,
      // Igual que la cuenta contable: 0 limpia la cuenta de provisión
      cuentaProvisionId: (data.cuentaProvisionId !== null && data.cuentaProvisionId !== undefined)
        ? Number(data.cuentaProvisionId)
        : null,
      periodicidad: data.periodicidad || null,
      tipoBeneficioProvision: data.tipoBeneficioProvision || null,
      activo: Boolean(data.activo),
    };
    onSubmit(datosNormalizados);
  };

  const getFormErrorMessage = (name) => {
    return (
      errors[name] && <small className="p-error">{errors[name].message}</small>
    );
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="p-fluid">
      <div className="field mt-4">
        <label
          htmlFor="categoriaId"
          className={classNames("font-medium", {
            "p-error": errors.categoriaId,
          })}
        >
          Categoría
        </label>
        <Controller
          name="categoriaId"
          control={control}
          render={({ field, fieldState }) => (
            <div className="p-inputgroup">
              <span className="p-inputgroup-addon">
                <i className="pi pi-folder" />
              </span>
              <Dropdown
                id={field.name}
                value={field.value}
                options={categorias}
                optionLabel="nombre"
                optionValue="id"
                onChange={(e) => field.onChange(e.value)}
                placeholder="Seleccione una categoría"
                className={classNames({ "p-invalid": fieldState.error })}
                disabled={loading || loadingCategorias}
                filter
                showClear
                emptyMessage="No hay categorías disponibles"
              />
            </div>
          )}
        />
        {getFormErrorMessage("categoriaId")}
      </div>
      <div className="field">
        <label
          htmlFor="nombre"
          className={classNames("font-medium", {
            "p-error": errors.nombre,
          })}
        >
          Nombre <span className="text-red-500">*</span>
        </label>
        <Controller
          name="nombre"
          control={control}
          rules={{
            required: "El nombre es requerido",
            maxLength: {
              value: 100,
              message: "Máximo 100 caracteres",
            },
          }}
          render={({ field, fieldState }) => (
            <div className="p-inputgroup">
              <span className="p-inputgroup-addon">
                <i className="pi pi-tag" />
              </span>
              <InputText
                id={field.name}
                value={field.value || ""}
                onChange={field.onChange}
                className={classNames({ "p-invalid": fieldState.error })}
                disabled={loading}
                maxLength={100}
                placeholder="Ej: Sueldos, Gratificaciones, CTS"
              />
            </div>
          )}
        />
        {getFormErrorMessage("nombre")}
      </div>

      <div className="field mt-4">
        <label
          htmlFor="descripcion"
          className={classNames("font-medium", {
            "p-error": errors.descripcion,
          })}
        >
          Descripción
        </label>
        <Controller
          name="descripcion"
          control={control}
          render={({ field, fieldState }) => (
            <div className="p-inputgroup">
              <span className="p-inputgroup-addon">
                <i className="pi pi-align-left" />
              </span>
              <InputTextarea
                id={field.name}
                value={field.value || ""}
                onChange={field.onChange}
                className={classNames({ "p-invalid": fieldState.error })}
                disabled={loading}
                rows={4}
                placeholder="Descripción detallada del tipo de deuda"
              />
            </div>
          )}
        />
        {getFormErrorMessage("descripcion")}
      </div>

      {/* Cuenta Contable */}
      <div className="field">
        <Controller
          name="cuentaContableId"
          control={control}
          render={({ field }) => (
            <PlanCuentaContableSelector
              value={(field.value !== null && field.value !== undefined) ? Number(field.value) : null}
              onChange={(id) => field.onChange(id)}
              label="Cuenta Contable"
              placeholder="Elegir Cuenta Contable"
              disabled={loading}
              required={false}
              error={!!errors.cuentaContableId}
              errorMessage={errors.cuentaContableId?.message}
              showClearButton={true}
            />
          )}
        />
      </div>

      {/* Cuenta de Provisión (gasto que se carga al provisionar la planilla) */}
      <div className="field">
        <Controller
          name="cuentaProvisionId"
          control={control}
          render={({ field }) => (
            <PlanCuentaContableSelector
              value={(field.value !== null && field.value !== undefined) ? Number(field.value) : null}
              onChange={(id) => field.onChange(id)}
              label="Cuenta de Provisión (Gasto)"
              placeholder="Elegir Cuenta de Provisión"
              disabled={loading}
              required={false}
              error={!!errors.cuentaProvisionId}
              errorMessage={errors.cuentaProvisionId?.message}
              showClearButton={true}
            />
          )}
        />
      </div>

      {/* Periodicidad */}
      <div className="field">
        <label
          htmlFor="periodicidad"
          className={classNames("font-medium", {
            "p-error": errors.periodicidad,
          })}
        >
          Periodicidad
        </label>
        <Controller
          name="periodicidad"
          control={control}
          render={({ field, fieldState }) => (
            <div className="p-inputgroup">
              <span className="p-inputgroup-addon">
                <i className="pi pi-calendar" />
              </span>
              <Dropdown
                id={field.name}
                value={field.value}
                options={FRECUENCIA_PAGO_OPTIONS}
                optionLabel="label"
                optionValue="value"
                onChange={(e) => field.onChange(e.value)}
                placeholder="Seleccione periodicidad"
                className={classNames({ "p-invalid": fieldState.error })}
                disabled={loading}
                showClear
                emptyMessage="No hay opciones disponibles"
              />
            </div>
          )}
        />
        {getFormErrorMessage("periodicidad")}
      </div>
      <div className="field mt-4">
        <label htmlFor="tipoBeneficioProvision" className="font-medium">
          Beneficio social que respalda (provisión)
        </label>
        <Controller
          name="tipoBeneficioProvision"
          control={control}
          render={({ field }) => (
            <Dropdown
              id="tipoBeneficioProvision"
              value={field.value}
              onChange={(e) => field.onChange(e.value)}
              options={[
                { label: "CTS", value: "CTS" },
                { label: "Vacaciones", value: "VACACIONES" },
                { label: "Gratificación", value: "GRATIFICACION" },
                { label: "Bonificación extraordinaria", value: "BONIFICACION" },
              ]}
              placeholder="Ninguno (no es un beneficio provisionado)"
              showClear
              className="w-full"
            />
          )}
        />
        <small className="text-color-secondary">
          Se usa en los saldos iniciales de provisión y al liquidar: las deudas de este tipo se reconocen como ese beneficio.
        </small>
      </div>
      <div className="field mt-4">
        <label htmlFor="activo" className="font-medium">
          Estado
        </label>
        <Controller
          name="activo"
          control={control}
          render={({ field }) => (
            <Button
              type="button"
              label={field.value ? "ACTIVO" : "INACTIVO"}
              className={field.value ? "p-button-success" : "p-button-danger"}
              icon={field.value ? "pi pi-check-circle" : "pi pi-times-circle"}
              onClick={() => field.onChange(!field.value)}
              disabled={loading}
              style={{ width: "100%" }}
            />
          )}
        />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 8,
          marginTop: 18,
        }}
      >
        <Button
          type="button"
          label="Cancelar"
          icon="pi pi-times"
          onClick={onCancel}
          disabled={loading}
          className="p-button-warning"
          severity="warning"
          raised
          size="small"
          outlined
        />
        <Button
          type="submit"
          label={isEdit ? "Actualizar" : "Guardar"}
          icon="pi pi-check"
          loading={loading}
          disabled={loading}
          className="p-button-success"
          severity="success"
          raised
          size="small"
          outlined
        />
      </div>
    </form>
  );
};

export default TipoDeudaPersonalForm;