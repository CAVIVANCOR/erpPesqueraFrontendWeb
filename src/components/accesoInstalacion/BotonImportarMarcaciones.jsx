import React, { useRef, useState } from "react";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { usePermissions } from "../../hooks/usePermissions";
import ImportarMarcacionesRelojcontrolDialog from "./ImportarMarcacionesRelojcontrolDialog";

/**
 * ÚNICO punto de entrada para leer las marcaciones de Relojcontrol: botón + diálogo + permiso + avisos.
 * Se usa en Personal y en Accesos a Instalaciones; ninguna pantalla repite esta lógica, solo decide el estilo del botón
 * (props de PrimeReact: className, severity, size, style, raised...) y qué refrescar al terminar (`onImportado`).
 * La importación crea accesos del personal, por eso exige el permiso de crear en Accesos a Instalaciones (el servidor lo valida también).
 */
export default function BotonImportarMarcaciones({ onImportado, ...propsBoton }) {
  const toast = useRef(null);
  const [visible, setVisible] = useState(false);
  const permisos = usePermissions("accesoInstalacion");

  return (
    <>
      <Toast ref={toast} />
      <Button
        label="Leer marcaciones"
        icon="pi pi-clock"
        disabled={!permisos.puedeCrear}
        tooltip={
          permisos.puedeCrear
            ? "Traer las marcaciones de Relojcontrol (lo ya importado no se repite)"
            : "Requiere permiso de crear en Accesos a Instalaciones"
        }
        tooltipOptions={{ position: "top" }}
        type="button"
        onClick={() => setVisible(true)}
        {...propsBoton}
      />
      <ImportarMarcacionesRelojcontrolDialog visible={visible} onHide={() => setVisible(false)} toast={toast} onImportado={onImportado} />
    </>
  );
}
