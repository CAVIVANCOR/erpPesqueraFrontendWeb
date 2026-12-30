// src/components/movimientoAlmacen/RegenerarKardexMasivoDialog.jsx
// Regeneración masiva del kardex y de los saldos a partir de los movimientos de almacén. Siempre empieza con una PRUEBA que no guarda nada y muestra lo que
// cambiaría; recién entonces el usuario confirma y se guarda. Todo ocurre en una sola transacción: o se aplica completo o no se toca nada.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { ProgressBar } from "primereact/progressbar";
import { formatearNumero } from "../../utils/utils";
import { mensajeDeError } from "../../utils/mensajeError";
import { iniciarRegeneracionKardexMasiva, getEstadoRegeneracionKardexMasiva } from "../../api/movimientoAlmacen";

const COLORES = {
  verde: { fondo: "#e8f5e9", borde: "#43a047", texto: "#1b5e20" },
  azul: { fondo: "#e3f2fd", borde: "#1e88e5", texto: "#0d47a1" },
  naranja: { fondo: "#fff3e0", borde: "#fb8c00", texto: "#e65100" },
  rojo: { fondo: "#fdecea", borde: "#e53935", texto: "#b71c1c" },
};

const Caja = ({ color, titulo, children }) => {
  const c = COLORES[color];
  return (
    <div style={{ background: c.fondo, border: `1px solid ${c.borde}`, borderLeft: `6px solid ${c.borde}`, borderRadius: 8, padding: "8px 14px", color: c.texto, flex: "1 1 320px" }}>
      {titulo && <div style={{ fontWeight: 800, marginBottom: 2 }}>{titulo}</div>}
      <div style={{ fontSize: "0.88rem" }}>{children}</div>
    </div>
  );
};

const Cifra = ({ etiqueta, valor }) => (
  <div style={{ flex: "1 1 150px", border: "1px solid var(--surface-border)", borderRadius: 8, padding: "6px 12px", textAlign: "right" }}>
    <div style={{ fontSize: "0.75rem", color: "#607d8b", textAlign: "left" }}>{etiqueta}</div>
    <div style={{ fontSize: "1.2rem", fontWeight: 800 }}>{valor}</div>
  </div>
);

// Lista de hallazgos con su total y un recorte de los primeros
const Lista = ({ titulo, grupo }) =>
  grupo?.total > 0 ? (
    <div style={{ marginBottom: 6 }}>
      <b>{titulo} ({grupo.total})</b>
      <ul style={{ margin: "2px 0 0 18px", padding: 0 }}>
        {grupo.detalle.map((t) => <li key={t}>{t}</li>)}
        {grupo.total > grupo.detalle.length && <li>… y {grupo.total - grupo.detalle.length} más</li>}
      </ul>
    </div>
  ) : null;

export default function RegenerarKardexMasivoDialog({ visible, onHide, empresaId, toast, onGuardado }) {
  const [fase, setFase] = useState("INACTIVO"); // INACTIVO | PROBANDO | LISTO | GUARDANDO | GUARDADO
  const [progreso, setProgreso] = useState({ hechos: 0, total: 0 });
  const [informe, setInforme] = useState(null);
  const [confirmar, setConfirmar] = useState(false);
  const cancelado = useRef(false);

  const mostrar = useCallback((severity, summary, detail) => toast?.current?.show({ severity, summary, detail, life: severity === "error" ? 9000 : 6000 }), [toast]);

  // Inicia el proceso y consulta su avance hasta que termine
  const correr = useCallback(
    async (guardar) => {
      setProgreso({ hechos: 0, total: 0 });
      const { jobId } = await iniciarRegeneracionKardexMasiva({ empresaId, guardar, confirmar: guardar });
      for (;;) {
        await new Promise((r) => setTimeout(r, 1500));
        if (cancelado.current) return null;
        const e = await getEstadoRegeneracionKardexMasiva(jobId);
        setProgreso(e.progreso);
        if (e.estado === "TERMINADO") return e.informe;
        if (e.estado === "ERROR") throw new Error(e.error || "Error al regenerar el kardex");
      }
    },
    [empresaId],
  );

  const probar = useCallback(async () => {
    setFase("PROBANDO");
    setInforme(null);
    setConfirmar(false);
    try {
      const resultado = await correr(false);
      if (!resultado) return;
      setInforme(resultado);
      setFase("LISTO");
    } catch (error) {
      setFase("INACTIVO");
      mostrar("error", "No se pudo analizar el kardex", mensajeDeError(error, "No se pudo analizar la regeneración del kardex"));
    }
  }, [correr, mostrar]);

  useEffect(() => {
    cancelado.current = false;
    if (visible && empresaId) probar();
    return () => {
      cancelado.current = true;
    };
  }, [visible, empresaId, probar]);

  const guardar = async () => {
    setFase("GUARDANDO");
    try {
      const resultado = await correr(true);
      if (!resultado) return;
      setInforme(resultado);
      if (resultado.guardado) {
        setFase("GUARDADO");
        mostrar("success", "Kardex regenerado", "Se regeneraron el kardex y los saldos a partir de los movimientos de almacén.");
        onGuardado?.();
      } else {
        setFase("LISTO");
        mostrar("warn", "No se guardó nada", "La verificación final encontró problemas o faltó la confirmación. Revise el detalle.");
      }
    } catch (error) {
      setFase("LISTO");
      mostrar("error", "No se pudo regenerar el kardex", mensajeDeError(error, "No se pudo regenerar el kardex"));
    }
  };

  const ocupado = fase === "PROBANDO" || fase === "GUARDANDO";
  const c = informe?.cambios;
  const hayProblemas = informe?.totalProblemas > 0;
  const puedeGuardar = fase === "LISTO" && informe && !hayProblemas && (!informe.hayCambios || confirmar);
  const porcentaje = progreso.total ? Math.round((progreso.hechos / progreso.total) * 100) : 0;

  return (
    <Dialog header="Regenerar kardex a partir de los movimientos de almacén" visible={visible} onHide={() => !ocupado && onHide()} style={{ width: "96vw", maxWidth: 1100 }} modal>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        <Caja color="azul" titulo="¿Qué hace este proceso?">
          Vuelve a generar, movimiento por movimiento y en orden cronológico, el <b>kardex valorizado</b> y los <b>saldos</b> (general y por lote) de todos los movimientos de la empresa. No crea ni borra movimientos,
          documentos ni asientos. Primero hace una <b>prueba que no guarda nada</b>; usted revisa lo que cambiaría y recién entonces confirma. Se aplica completo o no se toca nada. Hágalo con respaldo de la base y fuera del horario de operación.
        </Caja>
      </div>

      {ocupado && (
        <div style={{ margin: "10px 0" }}>
          <div style={{ marginBottom: 4, fontWeight: 600 }}>
            {fase === "PROBANDO" ? "Analizando (prueba, no se guarda nada)..." : "Regenerando y guardando..."} {progreso.total ? `${progreso.hechos} de ${progreso.total} movimientos` : ""}
          </div>
          <ProgressBar value={porcentaje} />
        </div>
      )}

      {informe && (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
            <Cifra etiqueta="Movimientos" valor={formatearNumero(informe.movimientos, 0)} />
            <Cifra etiqueta="Cadenas de kardex" valor={formatearNumero(informe.cadenas, 0)} />
            <Cifra etiqueta="Saldos generales" valor={formatearNumero(informe.saldosGenerales, 0)} />
            <Cifra etiqueta="Saldos por lote" valor={formatearNumero(informe.saldosDetallados, 0)} />
          </div>

          {fase === "GUARDADO" && (
            <div style={{ display: "flex", marginBottom: 10 }}>
              <Caja color="verde" titulo="Regeneración guardada">
                El kardex y los saldos quedaron reconstruidos y verificados. Revise la Consulta de Stock y el Kardex Valorizado.
              </Caja>
            </div>
          )}

          {hayProblemas && (
            <div style={{ display: "flex", marginBottom: 10 }}>
              <Caja color="rojo" titulo={`Problemas que impiden guardar (${informe.totalProblemas})`}>
                {informe.problemas.map((p) => <div key={p}>• {p}</div>)}
                {informe.totalProblemas > informe.problemas.length && <div>… y {informe.totalProblemas - informe.problemas.length} más</div>}
              </Caja>
            </div>
          )}

          {informe.hayCambios && fase !== "GUARDADO" && (
            <div style={{ display: "flex", marginBottom: 10 }}>
              <Caja color="naranja" titulo="Cambios que se aplicarían (requieren su confirmación)">
                <Lista titulo="Compras en moneda extranjera: su costo se convierte a soles (el kardex es siempre en soles)" grupo={c.conversion} />
                <Lista titulo="Movimientos editados después de generar su kardex" grupo={c.campos} />
                <Lista titulo="Costo de ingreso distinto" grupo={c.ingresos} />
                <Lista titulo="Filas del kardex que aparecen o desaparecen" grupo={c.filas} />
                <Lista titulo="Saldos sin ningún kardex que los respalde (se eliminan)" grupo={c.saldosEliminados} />
                {c.salidas.conCostoNuevo > 0 && (
                  <div style={{ marginBottom: 6 }}>
                    <b>Salidas con costo distinto ({c.salidas.conCostoNuevo})</b>: costo total de salidas {formatearNumero(c.salidas.costoAntes, 2)} → {formatearNumero(c.salidas.costoDespues, 2)}. Los asientos de costo de venta o consumo ya
                    contabilizados conservan el costo anterior: avise a Contabilidad.
                  </div>
                )}
              </Caja>
            </div>
          )}

          {!hayProblemas && !informe.hayCambios && fase === "LISTO" && (
            <div style={{ display: "flex", marginBottom: 10 }}>
              <Caja color="verde" titulo="Todo en orden">
                La prueba regeneró y verificó todo sin diferencias: ningún dato cambiaría. Puede guardar igualmente para dejar los saldos reconstruidos desde los movimientos.
              </Caja>
            </div>
          )}
        </>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16, marginTop: 8 }}>
        {fase === "LISTO" && informe?.hayCambios && !hayProblemas && (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Checkbox inputId="chkRegenerar" checked={confirmar} onChange={(e) => setConfirmar(e.checked)} />
            <label htmlFor="chkRegenerar" style={{ fontWeight: 700, color: "#e65100" }}>Revisé los cambios y deseo aplicarlos</label>
          </div>
        )}
        <span style={{ flex: 1 }} />
        <Button type="button" label="Cerrar" icon="pi pi-times" severity="secondary" outlined disabled={ocupado} onClick={onHide} />
        {fase === "LISTO" && <Button type="button" label="Volver a analizar" icon="pi pi-refresh" outlined onClick={probar} />}
        {fase !== "GUARDADO" && <Button type="button" label="Regenerar y guardar" icon="pi pi-save" severity="danger" loading={fase === "GUARDANDO"} disabled={!puedeGuardar} onClick={guardar} />}
      </div>
    </Dialog>
  );
}
