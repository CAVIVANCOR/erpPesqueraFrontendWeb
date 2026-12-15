// src/components/planilla/PlanillaForm.jsx
// Datos para generar una planilla: empresa, periodo y periodicidad. Al guardar se calculan las boletas.
import React, { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { classNames } from "primereact/utils";
import EmpresaSelector from "../common/EmpresaSelector";
import DiasLaboradosDialog from "./DiasLaboradosDialog";

// Valor del combo para la planilla por temporada o faena (sin periodicidad fija)
const TEMPORADA = "temporada";

// Tipo de planilla: la gerencial es la de los trabajadores a prueba (tipo de contrato gerencial): pago por día laborado, sin retenciones ni aportes
const TIPOS_PLANILLA = [
  { label: "Ordinaria (con contrato)", value: "ORDINARIA" },
  { label: "Gerencial (sin contrato / a prueba)", value: "GERENCIAL" },
];

const PERIODICIDADES = [
  { label: "Semanal (7 días)", value: 7 },
  { label: "Quincenal (15 días)", value: 15 },
  { label: "Mensual (30 días)", value: 30 },
  { label: "Por temporada o faena", value: TEMPORADA },
];

export default function PlanillaForm({ empresaFija, onSave, onCancel, loading = false }) {
  const [diasVisible, setDiasVisible] = useState(false);
  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      empresaId: empresaFija ? Number(empresaFija) : null,
      descripcion: "",
      periodicidad: 30,
      tipoPlanilla: "ORDINARIA",
      fechaInicio: null,
      fechaFin: null,
      fechaPago: null,
    },
    mode: "onTouched",
  });

  const onSubmit = (data) => {
    onSave({
      empresaId: Number(data.empresaId),
      descripcion: data.descripcion.trim(),
      periodicidadDias: data.periodicidad === TEMPORADA ? null : Number(data.periodicidad),
      tipoPlanilla: data.tipoPlanilla,
      // Fechas persistidas: ISO de la medianoche local (nunca texto YYYY-MM-DD)
      fechaInicio: data.fechaInicio.toISOString(),
      fechaFin: data.fechaFin.toISOString(),
      fechaPago: data.fechaPago ? data.fechaPago.toISOString() : null,
    });
  };

  const fila = { display: "flex", gap: 10, marginTop: 10, flexDirection: window.innerWidth < 768 ? "column" : "row" };

  // Periodo que se está armando: los días laborados se revisan ANTES de generar la planilla
  const empresaSel = watch("empresaId");
  const inicioSel = watch("fechaInicio");
  const finSel = watch("fechaFin");
  const periodicidadSel = watch("periodicidad");
  const periodoListo = Boolean(empresaSel && inicioSel && finSel && finSel >= inicioSel);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-fluid">
      <div style={fila}>
        <div style={{ flex: 1 }}>
          <label>Empresa *</label>
          <Controller
            name="empresaId"
            control={control}
            rules={{ required: "Seleccione la empresa de la planilla" }}
            render={({ field }) => (
              <EmpresaSelector empresaId={field.value ? Number(field.value) : null} onEmpresaChange={(id) => field.onChange(id)} disabled={loading} />
            )}
          />
          <small className="p-error">{errors.empresaId?.message}</small>
        </div>
      </div>

      <div style={fila}>
        <div style={{ flex: 2 }}>
          <label>Descripción *</label>
          <Controller
            name="descripcion"
            control={control}
            rules={{ required: "La descripción es obligatoria", maxLength: { value: 150, message: "Máximo 150 caracteres" } }}
            render={({ field }) => (
              <InputText
                {...field}
                value={field.value || ""}
                maxLength={150}
                placeholder='Ej: "Semana 44 - noviembre 2026" o "Faena 12"'
                className={classNames({ "p-invalid": errors.descripcion })}
                style={{ fontWeight: "bold" }}
                disabled={loading}
              />
            )}
          />
          <small className="p-error">{errors.descripcion?.message}</small>
        </div>
        <div style={{ flex: 1 }}>
          <label>Periodicidad de pago *</label>
          <Controller
            name="periodicidad"
            control={control}
            render={({ field }) => (
              <Dropdown value={field.value} options={PERIODICIDADES} onChange={(e) => field.onChange(e.value)} disabled={loading} />
            )}
          />
          <small style={{ color: "#666" }}>Se incluyen los contratos con esta misma periodicidad.</small>
        </div>
        <div style={{ flex: 1 }}>
          <label>Tipo de planilla *</label>
          <Controller
            name="tipoPlanilla"
            control={control}
            render={({ field }) => (
              <Dropdown value={field.value} options={TIPOS_PLANILLA} onChange={(e) => field.onChange(e.value)} disabled={loading} />
            )}
          />
          <small style={{ color: "#666" }}>Gerencial: trabajadores sin contrato, se paga por día laborado y sin descuentos.</small>
        </div>
      </div>

      <div style={fila}>
        <div style={{ flex: 1 }}>
          <label>Inicio del periodo *</label>
          <Controller
            name="fechaInicio"
            control={control}
            rules={{ required: "La fecha de inicio es obligatoria" }}
            render={({ field }) => (
              <Calendar
                value={field.value}
                onChange={(e) => field.onChange(e.value)}
                dateFormat="dd/mm/yy"
                showIcon
                className={classNames({ "p-invalid": errors.fechaInicio })}
                disabled={loading}
              />
            )}
          />
          <small className="p-error">{errors.fechaInicio?.message}</small>
        </div>
        <div style={{ flex: 1 }}>
          <label>Fin del periodo *</label>
          <Controller
            name="fechaFin"
            control={control}
            rules={{ required: "La fecha de fin es obligatoria" }}
            render={({ field }) => (
              <Calendar
                value={field.value}
                onChange={(e) => field.onChange(e.value)}
                dateFormat="dd/mm/yy"
                showIcon
                className={classNames({ "p-invalid": errors.fechaFin })}
                disabled={loading}
              />
            )}
          />
          <small className="p-error">{errors.fechaFin?.message}</small>
        </div>
        <div style={{ flex: 1 }}>
          <label>Fecha de pago</label>
          <Controller
            name="fechaPago"
            control={control}
            render={({ field }) => (
              <Calendar value={field.value} onChange={(e) => field.onChange(e.value)} dateFormat="dd/mm/yy" showIcon showButtonBar disabled={loading} />
            )}
          />
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginTop: 18 }}>
        <Button
          type="button"
          label="Días laborados por trabajador"
          icon="pi pi-users"
          severity="info"
          raised
          size="small"
          disabled={loading || !periodoListo}
          tooltip={periodoListo ? "Ver y completar los días laborados de cada trabajador antes de generar" : "Elija empresa, inicio y fin del periodo"}
          tooltipOptions={{ position: "top", showOnDisabled: true }}
          onClick={() => setDiasVisible(true)}
        />
        <div style={{ display: "flex", gap: 8 }}>
        <Button type="button" label="Cancelar" icon="pi pi-times" onClick={onCancel} disabled={loading} className="p-button-warning" severity="warning" raised size="small" />
        <Button type="submit" label="Generar planilla" icon="pi pi-cog" loading={loading} disabled={loading} className="p-button-success" severity="success" raised size="small" />
        </div>
      </div>
      <DiasLaboradosDialog
        visible={diasVisible}
        onHide={() => setDiasVisible(false)}
        periodo={periodoListo ? { empresaId: Number(empresaSel), fechaInicio: inicioSel, fechaFin: finSel, periodicidadDias: periodicidadSel === TEMPORADA ? null : Number(periodicidadSel) } : null}
      />
    </form>
  );
}
