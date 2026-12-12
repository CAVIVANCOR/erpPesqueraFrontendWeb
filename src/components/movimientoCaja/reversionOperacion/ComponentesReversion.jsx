// src/components/movimientoCaja/reversionOperacion/ComponentesReversion.jsx
// Piezas visuales compartidas por los diálogos de reversión (operaciones de caja y cobros por cruce): un banner, tarjetas con cifras,
// bloques de colores (rojo = se elimina, verde = se restaura, azul = saldos, amarillo = avisos) y los cambios "antes → después".
// Misma paleta en todas las pantallas para que el usuario reconozca de un vistazo qué pasa con cada cosa.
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

/** Banner de cabecera: qué se va a deshacer. Si hay bloqueos se vuelve gris con el candado. */
export const BannerReversion = ({ titulo, subtitulo, bloqueado = false }) => (
  <div
    className="flex align-items-center gap-3 p-3 mb-3 border-round"
    style={{ background: bloqueado ? "linear-gradient(90deg,#607d8b,#90a4ae)" : "linear-gradient(90deg,#e53935,#fb8c00)", color: "#fff" }}
  >
    <span style={{ fontSize: "2.6rem", lineHeight: 1 }}>{bloqueado ? "🚫" : "⏪"}</span>
    <div>
      <div style={{ fontSize: "1.3rem", fontWeight: 700 }}>{titulo}</div>
      {subtitulo && <div style={{ opacity: 0.95 }}>{subtitulo}</div>}
    </div>
  </div>
);

/** Tarjeta con una cifra grande: "3 movimientos de caja". */
export const TarjetaCifra = ({ emoji, cifra, etiqueta, color = "gris" }) => {
  const c = COLORES[color];
  return (
    <div className="flex align-items-center gap-3 p-3 border-round" style={{ background: c.fondo, borderLeft: `6px solid ${c.borde}`, flex: "1 1 11rem", minWidth: "11rem" }}>
      <span style={{ fontSize: "2rem", lineHeight: 1 }}>{emoji}</span>
      <div>
        <div style={{ fontSize: "1.7rem", fontWeight: 800, color: c.texto, lineHeight: 1 }}>{cifra}</div>
        <div style={{ color: c.texto, fontSize: "0.85rem" }}>{etiqueta}</div>
      </div>
    </div>
  );
};

/** Bloque de color con título y una frase que explica, en cristiano, qué va a pasar. */
export const BloqueColor = ({ emoji, titulo, descripcion, color = "gris", children }) => {
  const c = COLORES[color];
  return (
    <div className="mb-3 border-round" style={{ background: c.fondo, border: `1px solid ${c.suave}`, borderLeft: `6px solid ${c.borde}` }}>
      <div className="px-3 pt-3">
        <div style={{ fontWeight: 800, color: c.texto, fontSize: "1.05rem" }}>
          <span style={{ marginRight: 8 }}>{emoji}</span>
          {titulo}
        </div>
        {descripcion && <div style={{ color: c.texto, opacity: 0.85, fontSize: "0.88rem", marginTop: 2 }}>{descripcion}</div>}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
};

/** "antes → después": lo anterior tachado en rojo y lo nuevo en verde. */
export const Cambio = ({ antes, despues, simbolo = "", decimales = 2 }) => (
  <span className="inline-flex align-items-center gap-2" style={{ whiteSpace: "nowrap" }}>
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
  <span className="inline-flex align-items-center gap-2" style={{ whiteSpace: "nowrap" }}>
    <Tag value={antes} severity="danger" />
    <i className="pi pi-arrow-right" style={{ color: "#546e7a" }} />
    <Tag value={despues} severity="success" />
  </span>
);

/** Lista de avisos o bloqueos con su emoji; `color` define el tono del recuadro. */
export const CajaMensajes = ({ emoji, titulo, mensajes, color = "amarillo", pie }) => {
  const c = COLORES[color];
  return (
    <div className="mb-3 p-3 border-round" style={{ background: c.fondo, border: `1px solid ${c.borde}` }}>
      <div style={{ fontWeight: 800, color: c.texto, marginBottom: 6 }}>
        <span style={{ marginRight: 8 }}>{emoji}</span>
        {titulo}
      </div>
      <ul className="m-0 pl-4" style={{ color: c.texto }}>
        {mensajes.map((m) => (
          <li key={m} className="mb-1">{m}</li>
        ))}
      </ul>
      {pie && <div className="mt-2" style={{ color: c.texto, fontStyle: "italic" }}>{pie}</div>}
    </div>
  );
};

/** Los tres pasos de toda reversión, para que el usuario sepa qué pasará al confirmar. */
export const PasosReversion = ({ pasos }) => (
  <div className="flex flex-wrap align-items-stretch gap-2 mb-3">
    {pasos.map((p, i) => (
      <React.Fragment key={p.titulo}>
        <div className="flex align-items-center gap-2 p-2 border-round" style={{ background: COLORES[p.color].fondo, border: `1px solid ${COLORES[p.color].suave}`, flex: "1 1 12rem" }}>
          <span style={{ background: COLORES[p.color].borde, color: "#fff", borderRadius: "50%", width: 26, height: 26, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>{i + 1}</span>
          <div style={{ color: COLORES[p.color].texto, fontSize: "0.88rem" }}>
            <b>{p.emoji} {p.titulo}</b>
            <div>{p.detalle}</div>
          </div>
        </div>
        {i < pasos.length - 1 && <i className="pi pi-angle-right align-self-center" style={{ color: "#90a4ae" }} />}
      </React.Fragment>
    ))}
  </div>
);
