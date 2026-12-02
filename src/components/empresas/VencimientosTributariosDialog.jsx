// src/components/empresas/VencimientosTributariosDialog.jsx
/**
 * Vencimientos tributarios de la empresa.
 *
 * Se carga, una vez al año, la fecha que SUNAT publica para el RUC de la empresa (Consulta de cronograma de obligaciones mensuales
 * por RUC). Esa única fecha rige para IGV, renta, ONP, renta de 4ta y 5ta, EsSalud y retenciones de IGV. Las AFP no se cargan:
 * vencen el quinto día hábil del mes siguiente y el sistema lo calcula.
 *
 * Las fechas se envían con toISOString() (medianoche local) y se leen por sus partes año/mes/día para no retroceder un día por zona horaria.
 */
import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { getVencimientosEmpresa, guardarVencimientosEmpresa, copiarVencimientosEmpresa } from "../../api/recursosHumanos/cierrePlanilla";
import { getAllEmpresas } from "../../api/empresa";
import { mensajeDeError } from "../../utils/mensajeError";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre", "Diciembre"];

/** "aaaa-mm-dd" del servidor -> Date local a medianoche (mismo día calendario) */
const aFechaLocal = (texto) => {
  if (!texto) return null;
  const [anio, mes, dia] = texto.split("-").map(Number);
  return new Date(anio, mes - 1, dia);
};

export default function VencimientosTributariosDialog({ visible, onHide, empresa, toast, readOnly = false }) {
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [meses, setMeses] = useState([]);
  const [ultimoDigito, setUltimoDigito] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [empresas, setEmpresas] = useState([]);
  const [origenId, setOrigenId] = useState(null);

  const mostrarError = (error, accion) => toast?.current?.show({ severity: "error", summary: "Error", detail: mensajeDeError(error, accion), life: 10000 });

  const cargar = async () => {
    if (!empresa?.id) return;
    setCargando(true);
    try {
      const datos = await getVencimientosEmpresa({ empresaId: Number(empresa.id), anio });
      setUltimoDigito(datos.ultimoDigito);
      setMeses(datos.meses.map((m) => ({ mes: m.mes, fecha: aFechaLocal(m.fechaVencimiento) })));
    } catch (error) {
      mostrarError(error, "No se pudieron cargar los vencimientos tributarios");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (visible) cargar();
  }, [visible, empresa?.id, anio]);

  useEffect(() => {
    if (!visible) return;
    getAllEmpresas()
      .then((lista) => setEmpresas((lista || []).filter((e) => Number(e.id) !== Number(empresa?.id)).map((e) => ({ label: `${e.razonSocial} (RUC ${e.ruc})`, value: Number(e.id) }))))
      .catch((error) => mostrarError(error, "No se pudo cargar la lista de empresas"));
  }, [visible, empresa?.id]);

  const cambiarFecha = (mes, fecha) => setMeses((previos) => previos.map((m) => (m.mes === mes ? { ...m, fecha } : m)));

  const guardar = async () => {
    setGuardando(true);
    try {
      await guardarVencimientosEmpresa({
        empresaId: Number(empresa.id), anio,
        meses: meses.map((m) => ({ mes: m.mes, fechaVencimiento: m.fecha ? m.fecha.toISOString() : null })),
      });
      toast?.current?.show({ severity: "success", summary: "Vencimientos guardados", detail: `Se guardaron los vencimientos tributarios ${anio} de ${empresa.razonSocial}.`, life: 5000 });
      await cargar();
    } catch (error) {
      mostrarError(error, "No se pudieron guardar los vencimientos tributarios");
    } finally {
      setGuardando(false);
    }
  };

  const copiar = async () => {
    if (!origenId) {
      toast?.current?.show({ severity: "warn", summary: "Falta la empresa", detail: "Elija la empresa de la que desea copiar los vencimientos.", life: 6000 });
      return;
    }
    setGuardando(true);
    try {
      const { copiados } = await copiarVencimientosEmpresa({ desdeEmpresaId: origenId, haciaEmpresaId: Number(empresa.id), anio });
      toast?.current?.show({ severity: "success", summary: "Vencimientos copiados", detail: `Se copiaron ${copiados} mes(es). Revise las fechas: deben corresponder al último dígito de este RUC (${ultimoDigito}).`, life: 9000 });
      await cargar();
    } catch (error) {
      mostrarError(error, "No se pudieron copiar los vencimientos");
    } finally {
      setGuardando(false);
    }
  };

  const cargados = meses.filter((m) => m.fecha).length;

  return (
    <Dialog header={`Vencimientos tributarios - ${empresa?.razonSocial || ""}`} visible={visible} style={{ width: "640px" }} onHide={onHide} modal>
      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 6, padding: "8px 12px", fontSize: 13, marginBottom: 12 }}>
        Ingrese la fecha que SUNAT publica para el RUC <strong>{empresa?.ruc}</strong> (último dígito <strong>{ultimoDigito}</strong>) en su consulta de
        cronograma de obligaciones mensuales. Rige para IGV, renta, ONP, renta de 4ta y 5ta, EsSalud y retenciones de IGV. Las AFP no se cargan:
        vencen el quinto día hábil del mes siguiente y el sistema lo calcula.
      </div>

      <div style={{ display: "flex", gap: 12, alignItems: "end", marginBottom: 12 }}>
        <div>
          <label style={{ fontWeight: 600, display: "block" }}>Año</label>
          <InputNumber value={anio} onValueChange={(e) => e.value && setAnio(e.value)} useGrouping={false} min={2000} max={2100} showButtons style={{ width: 130 }} />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ fontWeight: 600, display: "block" }}>Copiar de otra empresa (mismo último dígito)</label>
          <div style={{ display: "flex", gap: 6 }}>
            <Dropdown value={origenId} options={empresas} onChange={(e) => setOrigenId(e.value)} placeholder="Seleccione la empresa" filter style={{ flex: 1 }} disabled={readOnly} />
            <Button label="Copiar" icon="pi pi-copy" outlined size="small" onClick={copiar} disabled={readOnly || guardando || cargando} />
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 16px" }}>
        {meses.map((m) => (
          <div key={m.mes} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 120, fontWeight: 600 }}>{MESES[m.mes - 1]}-{String(anio).slice(2)}</span>
            <Calendar value={m.fecha} onChange={(e) => cambiarFecha(m.mes, e.value)} dateFormat="dd/mm/yy" showIcon showButtonBar disabled={readOnly || cargando} style={{ flex: 1 }} placeholder="dd/mm/aaaa" />
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
        <span style={{ fontSize: 13, color: cargados === 12 ? "#15803d" : "#b45309" }}>{cargados} de 12 meses cargados</span>
        <div style={{ display: "flex", gap: 8 }}>
          <Button label="Cerrar" outlined severity="secondary" size="small" onClick={onHide} />
          <Button label="Guardar" icon="pi pi-save" severity="success" size="small" onClick={guardar} loading={guardando} disabled={readOnly || cargando} />
        </div>
      </div>
    </Dialog>
  );
}
