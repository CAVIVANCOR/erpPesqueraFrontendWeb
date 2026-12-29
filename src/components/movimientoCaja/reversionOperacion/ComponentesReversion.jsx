// src/components/movimientoCaja/reversionOperacion/ComponentesReversion.jsx
// Piezas visuales compartidas por los diálogos de reversión (operaciones de caja y cobros por cruce): un banner, tarjetas con cifras,
// bloques de colores (rojo = se elimina, verde = se restaura, azul = saldos, amarillo = avisos) y los cambios "antes → después".
// Misma paleta en todas las pantallas para que el usuario reconozca de un vistazo qué pasa con cada cosa.
// El proyecto NO tiene PrimeFlex: todo el diseño (filas horizontales, espacios, alineación) va con estilos propios; las clases utilitarias no hacen nada.
import React from "react";
import { Tag } from "primereact/tag";
import { formatearNumero } from "../../../utils/utils";

export const COLORES = {
  rojo: { fondo: "#fdecea", borde: "#e53935", texto: "#b71c1c", suave: "#ffcdd2" },
  verde: { fondo: "#e8f5e9", borde: "#43a047", texto: "#1b5e20", suave: "#c8e6c9" },
  azul: { fondo: "#e3f2fd", borde: "#1e88e5", texto: "#0d47a1", suave: "#bbdefb" },
  amarillo: { fondo: "#fff8e1", borde: "#fb8c00", texto: "#e65100", suave: "#ffe0b2" },
  gris: { fondo: "#eceff1", borde: "#78909c", texto: "#37474f", suave: "#cfd8dc" },
};

/** Fila horizontal que reparte su contenido en columnas iguales y pasa a otra línea solo si no cabe (pantallas angostas). */
export const FilaHorizontal = ({ children, gap = 10, margenInferior = 12 }) => (
  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap, marginBottom: margenInferior }}>{children}</div>
);

/** Banner de cabecera: qué se va a deshacer. Si hay bloqueos se vuelve gris con el candado. */
export const BannerReversion = ({ titulo, subtitulo, bloqueado = false }) => (
  <div
    style={{
      display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", marginBottom: 12, borderRadius: 8, color: "#fff",
      background: bloqueado ? "linear-gradient(90deg,#607d8b,#90a4ae)" : "linear-gradient(90deg,#e53935,#fb8c00)",
    }}
  >
    <span style={{ fontSize: "2.2rem", lineHeight: 1 }}>{bloqueado ? "🚫" : "⏪"}</span>
    <div>
      <div style={{ fontSize: "1.2rem", fontWeight: 700 }}>{titulo}</div>
      {subtitulo && <div style={{ opacity: 0.95, fontSize: "0.9rem" }}>{subtitulo}</div>}
    </div>
  </div>
);

/** Tarjeta con una cifra grande, en una sola línea: [icono] 3 movimientos de caja. */
export const TarjetaCifra = ({ emoji, cifra, etiqueta, color = "gris" }) => {
  const c = COLORES[color];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 8, background: c.fondo, borderLeft: `6px solid ${c.borde}`, flex: "1 1 200px", minWidth: 200 }}>
      <span style={{ fontSize: "1.8rem", lineHeight: 1 }}>{emoji}</span>
      <span style={{ fontSize: "1.8rem", fontWeight: 800, color: c.texto, lineHeight: 1, minWidth: "1.2ch", textAlign: "right" }}>{cifra}</span>
      <span style={{ color: c.texto, fontSize: "0.82rem", lineHeight: 1.25 }}>{etiqueta}</span>
    </div>
  );
};

/** Bloque de color con título y una frase que explica, en cristiano, qué va a pasar. */
export const BloqueColor = ({ emoji, titulo, descripcion, color = "gris", children }) => {
  const c = COLORES[color];
  return (
    <div style={{ marginBottom: 12, borderRadius: 8, background: c.fondo, border: `1px solid ${c.suave}`, borderLeft: `6px solid ${c.borde}` }}>
      <div style={{ padding: "10px 14px 0", display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 12px" }}>
        <span style={{ fontWeight: 800, color: c.texto, fontSize: "1.02rem" }}>
          <span style={{ marginRight: 8 }}>{emoji}</span>
          {titulo}
        </span>
        {descripcion && <span style={{ color: c.texto, opacity: 0.85, fontSize: "0.88rem" }}>{descripcion}</span>}
      </div>
      <div style={{ padding: "10px 14px 12px" }}>{children}</div>
    </div>
  );
};

/** "antes → después": lo anterior tachado en rojo y lo nuevo en verde. Va alineado a la derecha, como los importes. */
export const Cambio = ({ antes, despues, simbolo = "", decimales = 2 }) => (
  <span style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, whiteSpace: "nowrap" }}>
    <span style={{ background: COLORES.rojo.suave, color: COLORES.rojo.texto, textDecoration: "line-through", padding: "1px 8px", borderRadius: 12 }}>
      {simbolo} {formatearNumero(antes, decimales)}
    </span>
    <i className="pi pi-arrow-right" style={{ color: "#546e7a" }} />
    <span style={{ background: COLORES.verde.suave, color: COLORES.verde.texto, fontWeight: 700, padding: "1px 8px", borderRadius: 12 }}>
      {simbolo} {formatearNumero(despues, decimales)}
    </span>
  </span>
);

/** Cambio de estado (PENDIENTE → PAGADO...) con etiquetas de color. */
export const CambioEstado = ({ antes, despues }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, whiteSpace: "nowrap" }}>
    <Tag value={antes} severity="danger" />
    <i className="pi pi-arrow-right" style={{ color: "#546e7a" }} />
    <Tag value={despues} severity="success" />
  </span>
);

/** Lista de avisos o bloqueos con su emoji; `color` define el tono del recuadro. */
export const CajaMensajes = ({ emoji, titulo, mensajes, color = "amarillo", pie }) => {
  const c = COLORES[color];
  return (
    <div style={{ marginBottom: 12, padding: "10px 14px", borderRadius: 8, background: c.fondo, border: `1px solid ${c.borde}` }}>
      <div style={{ fontWeight: 800, color: c.texto, marginBottom: 6 }}>
        <span style={{ marginRight: 8 }}>{emoji}</span>
        {titulo}
      </div>
      <ul style={{ margin: 0, paddingLeft: 22, color: c.texto }}>
        {mensajes.map((m) => (
          <li key={m} style={{ marginBottom: 4 }}>{m}</li>
        ))}
      </ul>
      {pie && <div style={{ marginTop: 8, color: c.texto, fontStyle: "italic" }}>{pie}</div>}
    </div>
  );
};

/** Los pasos de toda reversión en una sola fila (número, título y detalle), para que el usuario sepa qué pasará al confirmar. */
export const PasosReversion = ({ pasos }) => (
  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 8, marginBottom: 12 }}>
    {pasos.map((p, i) => (
      <React.Fragment key={p.titulo}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 8, background: COLORES[p.color].fondo, border: `1px solid ${COLORES[p.color].suave}`, flex: "1 1 220px" }}>
          <span style={{ background: COLORES[p.color].borde, color: "#fff", borderRadius: "50%", width: 26, height: 26, flex: "0 0 26px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>{i + 1}</span>
          <div style={{ color: COLORES[p.color].texto, fontSize: "0.88rem" }}>
            <b>{p.emoji} {p.titulo}</b>
            <div>{p.detalle}</div>
          </div>
        </div>
        {i < pasos.length - 1 && <i className="pi pi-angle-right" style={{ color: "#90a4ae", alignSelf: "center" }} />}
      </React.Fragment>
    ))}
  </div>
);

/** Pie de los diálogos de reversión: casilla de confirmación a la izquierda y los botones a la derecha, en una sola fila. */
export const PieReversion = ({ casilla, botones }) => (
  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
    {casilla}
    <div style={{ display: "flex", gap: 8 }}>{botones}</div>
  </div>
);

/** Estilo de la casilla "Entiendo lo que se eliminará...": se atenúa mientras no se pueda revertir. */
export const estiloCasilla = (habilitada) => ({ display: "flex", alignItems: "center", gap: 8, cursor: habilitada ? "pointer" : "not-allowed", opacity: habilitada ? 1 : 0.5 });
