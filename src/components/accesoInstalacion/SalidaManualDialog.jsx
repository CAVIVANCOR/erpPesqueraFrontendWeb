import React, { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";

/**
 * Pide la fecha y hora REAL de la salida definitiva al completar una jornada importada de Relojcontrol que quedó abierta
 * (número impar de marcas). En portería la salida usa la hora actual; aquí RRHH corrige una jornada ya pasada.
 * `minFecha` es el último movimiento del acceso: la salida no puede ser anterior.
 */
export default function SalidaManualDialog({ visible, minFecha, onConfirmar, onHide }) {
  const [fecha, setFecha] = useState(null);

  useEffect(() => {
    if (visible) setFecha(minFecha ? new Date(minFecha) : new Date());
  }, [visible, minFecha]);

  return (
    <Dialog
      header="Completar salida definitiva"
      visible={visible}
      style={{ width: "min(30rem, 95vw)" }}
      modal
      onHide={onHide}
      footer={
        <div>
          <Button label="Cancelar" icon="pi pi-times" className="p-button-text" type="button" onClick={onHide} />
          <Button label="Registrar salida" icon="pi pi-check" className="p-button-warning" type="button" disabled={!fecha} onClick={() => onConfirmar(fecha)} />
        </div>
      }
    >
      <p style={{ marginTop: 0 }}>
        Este acceso es de un día anterior (o se importó del reloj con marcas incompletas), así que no puede cerrarse con la hora actual. Indique la{" "}
        <b>fecha y hora real</b> de la salida; no puede ser anterior al último movimiento ni futura. Al registrarla, el acceso queda sellado.
      </p>
      <label className="font-semibold">Fecha y hora de salida</label>
      <Calendar
        value={fecha}
        onChange={(e) => setFecha(e.value)}
        showTime
        hourFormat="24"
        dateFormat="dd/mm/yy"
        minDate={minFecha ? new Date(minFecha) : undefined}
        maxDate={new Date()}
        showIcon
        style={{ width: "100%" }}
      />
    </Dialog>
  );
}
