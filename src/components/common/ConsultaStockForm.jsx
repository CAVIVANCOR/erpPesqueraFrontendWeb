// src/components/common/ConsultaStockForm.jsx
// Componente independiente para consulta de stock con dos tabs
import React, { useState, useEffect, useRef, useMemo } from "react";
import { Dialog } from "primereact/dialog";
import { TabView, TabPanel } from "primereact/tabview";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { Toast } from "primereact/toast";
import { getSaldosProductoCliente } from "../../api/saldosProductoCliente";
import { getSaldosDetProductoCliente } from "../../api/saldosDetProductoCliente";
import { getResponsiveFontSize } from "../../utils/utils";
import KardexProductoDialog from "../movimientoAlmacen/KardexProductoDialog";
import EmpresaSelector from "./EmpresaSelector";
import EntidadComercialSelector from "./EntidadComercialSelector";
import ProductoSelector from "./ProductoSelector";
import BooleanToggleButton from "./BooleanToggleButton";

const normalizar = (t) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const opcionesDistintas = (datos, obtenerId, obtenerEtiqueta) => {
  const mapa = new Map();
  datos.forEach((r) => {
    const id = obtenerId(r);
    if (id !== null && id !== undefined && id !== "" && id !== "-" && !mapa.has(id)) mapa.set(id, obtenerEtiqueta(r));
  });
  return [...mapa.entries()].map(([value, label]) => ({ label: String(label), value })).sort((a, b) => a.label.localeCompare(b.label));
};
const formatoNumero = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Piezas de la barra de filtros (estilos propios: el proyecto no usa librería de clases utilitarias)
// La mercadería PROPIA no se separa por cliente (solo la de custodia tiene propietario externo). Si hay filas antiguas partidas por proveedor se unifican por
// almacén y producto, con el costo promedio ponderado por cantidad.
const agruparPropia = (datos) => {
  const grupos = new Map();
  datos.forEach((r) => {
    const clave = `${r.empresaId}|${r.almacenId}|${r.productoId}`;
    const g = grupos.get(clave);
    if (!g) {
      grupos.set(clave, { ...r, clienteId: null, cliente: null, saldoCantidad: Number(r.saldoCantidad) || 0, saldoPeso: Number(r.saldoPeso) || 0, _costo: (Number(r.saldoCantidad) || 0) * (Number(r.costoUnitarioPromedio) || 0) });
      return;
    }
    g.saldoCantidad += Number(r.saldoCantidad) || 0;
    g.saldoPeso += Number(r.saldoPeso) || 0;
    g._costo += (Number(r.saldoCantidad) || 0) * (Number(r.costoUnitarioPromedio) || 0);
  });
  return [...grupos.values()].map(({ _costo, ...g }) => ({ ...g, costoUnitarioPromedio: g.saldoCantidad > 0 ? _costo / g.saldoCantidad : 0 }));
};

// Cuadro guía: dice qué se está consultando y qué falta para ver datos
const GuiaTipoMercaderia = ({ custodia, hayCliente }) => {
  const estilos = !custodia
    ? { fondo: "#e8f5e9", borde: "#43a047", texto: "#1b5e20" }
    : hayCliente
      ? { fondo: "#fff3e0", borde: "#fb8c00", texto: "#e65100" }
      : { fondo: "#fffde7", borde: "#f9a825", texto: "#7a5a00" };
  const mensaje = !custodia
    ? "Mercadería PROPIA de la empresa: el stock es de la empresa y no se separa por cliente. Para ver mercadería de terceros elija EN CUSTODIA."
    : hayCliente
      ? "Mercadería EN CUSTODIA del cliente elegido: solo se muestra lo que esta empresa guarda por cuenta de ese cliente."
      : "Mercadería EN CUSTODIA: elija primero el cliente dueño de la mercadería. Sin cliente no se muestra stock en custodia.";
  return (
    <div style={{ background: estilos.fondo, border: `1px solid ${estilos.borde}`, borderLeft: `6px solid ${estilos.borde}`, borderRadius: 8, padding: "8px 14px", marginBottom: 10, color: estilos.texto, fontSize: "0.9rem" }}>
      <i className={custodia ? "pi pi-users" : "pi pi-home"} style={{ marginRight: 8 }} />
      {mensaje}
    </div>
  );
};

// Dropdown de filtro: siempre con buscador y mensajes claros cuando no hay nada que elegir
const DropdownFiltro = ({ value, options, onChange, placeholder, disabled, limpiable = true }) => (
  <Dropdown
    value={value}
    options={options}
    onChange={(e) => onChange(e.value)}
    placeholder={placeholder}
    optionLabel="label"
    optionValue="value"
    filter
    showClear={limpiable}
    emptyMessage="No hay opciones con los filtros actuales"
    emptyFilterMessage="Sin coincidencias"
    disabled={disabled}
  />
);

const FILA = { display: "flex", flexWrap: "wrap", alignItems: "end", gap: 10, marginBottom: 10 };
const Campo = ({ etiqueta, ancho = 220, children }) => (
  <div style={{ flex: `1 1 ${ancho}px`, minWidth: 0 }}>
    <label style={{ display: "block", fontWeight: 600, fontSize: "0.85rem", marginBottom: 4 }}>{etiqueta}</label>
    {children}
  </div>
);
const Resumen = ({ filas, total, items }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "center", background: "#e3f2fd", border: "1px solid #bbdefb", borderRadius: 8, padding: "8px 14px", marginBottom: 10, color: "#0d47a1" }}>
    <span><b>{filas}</b> de {total} registro(s)</span>
    {items.map((it) => (
      <span key={it.etiqueta}>
        {it.etiqueta}: <b>{formatoNumero(it.valor)}</b>
      </span>
    ))}
    <span style={{ marginLeft: "auto", fontSize: "0.85rem", opacity: 0.85 }}>Haga clic en una fila para ver su Kardex</span>
  </div>
);

/**
 * Componente independiente para consulta de stock
 * Puede ser llamado desde cualquier módulo del sistema
 * @param {boolean} visible - Controla la visibilidad del diálogo
 * @param {function} onHide - Función para cerrar el diálogo
 * @param {number} empresaIdInicial - ID de empresa seleccionada por defecto
 */
export default function ConsultaStockForm({
  visible,
  onHide,
  empresaIdInicial,
}) {
  const toast = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  // Datos para filtros

  // Filtros Tab 1 - Saldos Generales
  const [filtroEmpresa1, setFiltroEmpresa1] = useState(
    empresaIdInicial || null
  );
  const [filtroCliente1, setFiltroCliente1] = useState(null);
  const [filtroAlmacen1, setFiltroAlmacen1] = useState(null);
  const [filtroCustodia1, setFiltroCustodia1] = useState(false);
  const [filtroProducto1, setFiltroProducto1] = useState(null);
  const [busqueda1, setBusqueda1] = useState("");
  // Por defecto solo se muestra la mercaderia con saldo: es lo que se consulta casi siempre; el boton permite ver tambien los saldos en cero
  const [soloConSaldo1, setSoloConSaldo1] = useState(true);

  // Filtros Tab 2 - Saldos Detallados
  const [filtroEmpresa2, setFiltroEmpresa2] = useState(
    empresaIdInicial || null
  );
  const [filtroCliente2, setFiltroCliente2] = useState(null);
  const [filtroAlmacen2, setFiltroAlmacen2] = useState(null);
  const [filtroUbicacionFisica2, setFiltroUbicacionFisica2] = useState(null);
  const [filtroCustodia2, setFiltroCustodia2] = useState(false);
  const [filtroProducto2, setFiltroProducto2] = useState(null);
  const [filtroEstado2, setFiltroEstado2] = useState(null);
  const [filtroCalidad2, setFiltroCalidad2] = useState(null);
  const [filtroVence2, setFiltroVence2] = useState("TODOS");
  const [busqueda2, setBusqueda2] = useState("");
  // Por defecto solo se muestra la mercaderia con saldo: es lo que se consulta casi siempre; el boton permite ver tambien los saldos en cero
  const [soloConSaldo2, setSoloConSaldo2] = useState(true);

  // Datos de las tablas
  const [saldosGenerales, setSaldosGenerales] = useState([]);
  const [saldosDetallados, setSaldosDetallados] = useState([]);

  // Estados para Kardex
  const [showKardex, setShowKardex] = useState(false);
  const [kardexData, setKardexData] = useState({
    empresaId: null,
    almacenId: null,
    productoId: null,
    esCustodia: false,
    clienteId: null,
    productoNombre: "",
  });

  useEffect(() => {
    if (visible) {
      cargarDatosIniciales();
    }
  }, [visible]);

  useEffect(() => {
    if (empresaIdInicial) {
      setFiltroEmpresa1(empresaIdInicial);
      setFiltroEmpresa2(empresaIdInicial);
    }
  }, [empresaIdInicial]);

  // Al cambiar de empresa se descartan los filtros locales: sus opciones pertenecían a la mercadería de la empresa anterior
  useEffect(() => {
    setFiltroAlmacen1(null);
    setFiltroProducto1(null);
  }, [filtroEmpresa1]);

  useEffect(() => {
    setFiltroAlmacen2(null);
    setFiltroUbicacionFisica2(null);
    setFiltroProducto2(null);
    setFiltroEstado2(null);
    setFiltroCalidad2(null);
  }, [filtroEmpresa2]);

  // Empresa, tipo de mercadería y cliente son los únicos filtros que consultan al servidor y recargan solos. La mercadería en custodia solo se consulta con
  // un cliente elegido: sin él la lista se vacía y la pantalla guía al usuario.
  useEffect(() => {
    if (!filtroEmpresa1) return;
    if (filtroCustodia1 && !filtroCliente1) {
      setSaldosGenerales([]);
      return;
    }
    cargarSaldosGenerales();
  }, [filtroEmpresa1, filtroCustodia1, filtroCliente1]);

  useEffect(() => {
    if (!filtroEmpresa2) return;
    if (filtroCustodia2 && !filtroCliente2) {
      setSaldosDetallados([]);
      return;
    }
    cargarSaldosDetallados();
  }, [filtroEmpresa2, filtroCustodia2, filtroCliente2]);

  const cargarDatosIniciales = async () => {
    try {
      // Cargar datos iniciales si hay empresa seleccionada
      if (empresaIdInicial) {
        await Promise.all([cargarSaldosGenerales(), cargarSaldosDetallados()]);
      }
    } catch (error) {
      console.error("Error al cargar datos iniciales:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudieron cargar los datos iniciales",
      });
    }
  };

  const cargarSaldosGenerales = async () => {
    if (!filtroEmpresa1 || (filtroCustodia1 && !filtroCliente1)) return;

    setLoading(true);
    try {
      const params = {
        empresaId: filtroEmpresa1,
        custodia: filtroCustodia1,
      };
      if (filtroCustodia1) params.clienteId = filtroCliente1;
      const data = await getSaldosProductoCliente(params);
      setSaldosGenerales(filtroCustodia1 ? data : agruparPropia(data));


    } catch (error) {
      console.error("Error al cargar saldos generales:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudieron cargar los saldos generales",
      });
    }
    setLoading(false);
  };

  const cargarSaldosDetallados = async () => {
    if (!filtroEmpresa2 || (filtroCustodia2 && !filtroCliente2)) return;

    setLoading(true);
    try {
      const params = {
        empresaId: filtroEmpresa2,
        esCustodia: filtroCustodia2,
      };
      if (filtroCustodia2) params.clienteId = filtroCliente2;
      const data = await getSaldosDetProductoCliente(params);
      setSaldosDetallados(data);


    } catch (error) {
      console.error("Error al cargar saldos detallados:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudieron cargar los saldos detallados",
      });
    }
    setLoading(false);
  };

  const limpiarFiltros1 = () => {
    setFiltroCliente1(null);
    setFiltroAlmacen1(null);
    setFiltroCustodia1(false);
    setFiltroProducto1(null);
    setBusqueda1("");
    setSoloConSaldo1(true);
  };

  const limpiarFiltros2 = () => {
    setFiltroCliente2(null);
    setFiltroAlmacen2(null);
    setFiltroUbicacionFisica2(null);
    setFiltroCustodia2(false);
    setFiltroProducto2(null);
    setFiltroEstado2(null);
    setFiltroCalidad2(null);
    setFiltroVence2("TODOS");
    setBusqueda2("");
    setSoloConSaldo2(true);
  };

  // Función para abrir el Kardex desde Saldos Generales
  const handleRowClickGenerales = (e) => {
    const rowData = e.data;
    setKardexData({
      empresaId: rowData.empresaId,
      almacenId: rowData.almacenId,
      productoId: rowData.productoId,
      esCustodia: rowData.custodia || false,
      clienteId: rowData.clienteId || null,
      productoNombre:
        rowData.producto?.descripcionArmada ||
        rowData.producto?.descripcion ||
        "Producto",
    });
    setShowKardex(true);
  };

  // Función para abrir el Kardex desde Saldos Detallados
  const handleRowClickDetallados = (e) => {
    const rowData = e.data;
    setKardexData({
      empresaId: rowData.empresaId,
      almacenId: rowData.almacenId,
      productoId: rowData.productoId,
      esCustodia: rowData.esCustodia || false,
      clienteId: rowData.clienteId || null,
      productoNombre:
        rowData.producto?.descripcionArmada ||
        rowData.producto?.descripcion ||
        "Producto",
    });
    setShowKardex(true);
  };

  // Templates para columnas - Acceso directo a las propiedades de las relaciones
  const empresaTemplate = (rowData) => {
    // Intentar diferentes formas de acceder a la empresa
    return (
      rowData.empresa?.razonSocial ||
      rowData.Empresa?.razonSocial ||
      rowData.empresaId ||
      "-"
    );
  };

  const clienteTemplate = (rowData) => {
    return (
      rowData.cliente?.razonSocial ||
      rowData.Cliente?.razonSocial ||
      rowData.clienteId ||
      "-"
    );
  };

  const almacenTemplate = (rowData) => {
    return (
      rowData.almacen?.nombre ||
      rowData.Almacen?.nombre ||
      rowData.almacenId ||
      "-"
    );
  };

  const productoTemplate = (rowData) => {
    return (
      rowData.producto?.descripcionArmada ||
      rowData.producto?.descripcion ||
      rowData.producto?.nombre ||
      rowData.Producto?.descripcionArmada ||
      rowData.Producto?.descripcion ||
      rowData.Producto?.nombre ||
      rowData.productoId ||
      "-"
    );
  };

  const unidadMedidaTemplate = (rowData) => {
    return (
      rowData.producto?.unidadMedida?.abreviatura ||
      rowData.producto?.unidadMedida?.simbolo ||
      rowData.Producto?.unidadMedida?.abreviatura ||
      rowData.Producto?.unidadMedida?.simbolo ||
      rowData.producto?.UnidadMedida?.abreviatura ||
      "-"
    );
  };

  const decimalTemplate = (rowData, field) => {
    const valor = Number(rowData[field]) || 0;
    return valor.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const fechaTemplate = (rowData, field) => {
    return rowData[field]
      ? new Date(rowData[field]).toLocaleDateString("es-PE")
      : "-";
  };

  const estadoTemplate = (rowData) => rowData.estado?.descripcion || "-";
  const estadoCalidadTemplate = (rowData) =>
    rowData.estadoCalidad?.descripcion || "-";

  const ubicacionFisicaTemplate = (rowData) => {
    return (
      rowData.ubicacionFisica?.nombre ||
      rowData.ubicacionFisica?.descripcion ||
      rowData.UbicacionFisica?.nombre ||
      rowData.UbicacionFisica?.descripcion ||
      (rowData.ubicacionFisicaId ? `Ubicación ${rowData.ubicacionFisicaId}` : "-")
    );
  };

  // Filtros locales y DINÁMICOS: se aplican sobre lo ya cargado y cada lista ofrece solo lo que existe en la mercadería, teniendo en cuenta los demás filtros
  // activos (p. ej. al elegir un almacén, los productos ofrecidos son únicamente los que hay en ese almacén). Cada lista omite su propio filtro para poder cambiarlo.
  const idONulo = (v) => (v === null || v === undefined || v === "" ? null : Number(v));

  const { filas: saldosGeneralesFiltrados, opAlmacen: opcionesAlmacen1, opProducto: opcionesProducto1 } = useMemo(() => {
    const q = normalizar(busqueda1);
    const cumple = (r, omitir) =>
      (omitir === "almacen" || !filtroAlmacen1 || Number(r.almacenId) === Number(filtroAlmacen1)) &&
      (omitir === "producto" || !filtroProducto1 || Number(r.productoId) === Number(filtroProducto1)) &&
      (!soloConSaldo1 || Number(r.saldoCantidad) > 0) &&
      (!q || normalizar(productoTemplate(r)).includes(q));
    const sin = (omitir) => saldosGenerales.filter((r) => cumple(r, omitir));
    return {
      filas: saldosGenerales.filter((r) => cumple(r, null)),
      opAlmacen: opcionesDistintas(sin("almacen"), (r) => idONulo(r.almacenId), almacenTemplate),
      opProducto: opcionesDistintas(sin("producto"), (r) => idONulo(r.productoId), productoTemplate),
    };
  }, [saldosGenerales, filtroAlmacen1, filtroProducto1, soloConSaldo1, busqueda1]);

  const {
    filas: saldosDetalladosFiltrados,
    opAlmacen: opcionesAlmacen2,
    opUbicacion: opcionesUbicacion2,
    opProducto: opcionesProducto2,
    opEstado: opcionesEstado2,
    opCalidad: opcionesCalidad2,
    opVence: opcionesVence2,
  } = useMemo(() => {
    const q = normalizar(busqueda2);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const MS_DIA = 86400000;
    // Días que faltan para vencer (negativo = ya vencido); null si el registro no tiene fecha de vencimiento
    const diasParaVencer = (r) => (r.fechaVencimiento ? Math.floor((new Date(r.fechaVencimiento) - hoy) / MS_DIA) : null);
    const cumpleVence = (r) => {
      if (filtroVence2 === "TODOS") return true;
      const d = diasParaVencer(r);
      if (d === null) return false;
      return filtroVence2 === "VENCIDOS" ? d < 0 : d >= 0 && d <= Number(filtroVence2);
    };
    const idUbicacion = (r) => (r.ubicacionFisicaId ? Number(r.ubicacionFisicaId) : 0);
    const cumple = (r, omitir) =>
      (omitir === "almacen" || !filtroAlmacen2 || Number(r.almacenId) === Number(filtroAlmacen2)) &&
      // El valor 0 es el centinela de "Sin ubicación"
      (omitir === "ubicacion" || filtroUbicacionFisica2 === null || filtroUbicacionFisica2 === undefined || idUbicacion(r) === Number(filtroUbicacionFisica2)) &&
      (omitir === "producto" || !filtroProducto2 || Number(r.productoId) === Number(filtroProducto2)) &&
      (omitir === "estado" || !filtroEstado2 || r.estado?.descripcion === filtroEstado2) &&
      (omitir === "calidad" || !filtroCalidad2 || r.estadoCalidad?.descripcion === filtroCalidad2) &&
      (omitir === "vence" || cumpleVence(r)) &&
      (!soloConSaldo2 || Number(r.saldoCantidad) > 0) &&
      (!q || [productoTemplate(r), r.lote, r.numContenedor, r.nroSerie].some((v) => normalizar(v).includes(q)));
    const sin = (omitir) => saldosDetallados.filter((r) => cumple(r, omitir));

    // Vencimiento: solo se ofrecen los tramos que tienen al menos un registro (con su cantidad); el elegido se conserva siempre
    const paraVence = sin("vence");
    const cuenta = (pred) => paraVence.filter((r) => {
      const d = diasParaVencer(r);
      return d !== null && pred(d);
    }).length;
    const tramos = [
      { value: "VENCIDOS", label: "Vencidos", n: cuenta((d) => d < 0) },
      { value: "30", label: "Vencen en 30 días", n: cuenta((d) => d >= 0 && d <= 30) },
      { value: "60", label: "Vencen en 60 días", n: cuenta((d) => d >= 0 && d <= 60) },
      { value: "90", label: "Vencen en 90 días", n: cuenta((d) => d >= 0 && d <= 90) },
    ];
    const opVence = [
      { value: "TODOS", label: "Todos" },
      ...tramos.filter((t) => t.n > 0 || t.value === filtroVence2).map((t) => ({ value: t.value, label: `${t.label} (${t.n})` })),
    ];

    return {
      filas: saldosDetallados.filter((r) => cumple(r, null)),
      opAlmacen: opcionesDistintas(sin("almacen"), (r) => idONulo(r.almacenId), almacenTemplate),
      opUbicacion: opcionesDistintas(sin("ubicacion"), idUbicacion, (r) => (r.ubicacionFisicaId ? ubicacionFisicaTemplate(r) : "Sin ubicación")),
      opProducto: opcionesDistintas(sin("producto"), (r) => idONulo(r.productoId), productoTemplate),
      opEstado: opcionesDistintas(sin("estado"), (r) => r.estado?.descripcion, (r) => r.estado?.descripcion),
      opCalidad: opcionesDistintas(sin("calidad"), (r) => r.estadoCalidad?.descripcion, (r) => r.estadoCalidad?.descripcion),
      opVence,
    };
  }, [saldosDetallados, filtroAlmacen2, filtroUbicacionFisica2, filtroProducto2, filtroEstado2, filtroCalidad2, soloConSaldo2, filtroVence2, busqueda2]);

  // Ids de los productos que existen con los demás filtros activos: el selector genérico de producto ofrece solo estos
  const idsProducto1 = useMemo(() => opcionesProducto1.map((o) => o.value), [opcionesProducto1]);
  const idsProducto2 = useMemo(() => opcionesProducto2.map((o) => o.value), [opcionesProducto2]);

  const sumar = (filas, f) => filas.reduce((a, r) => a + f(r), 0);
  const totales1 = {
    cantidad: sumar(saldosGeneralesFiltrados, (r) => Number(r.saldoCantidad) || 0),
    peso: sumar(saldosGeneralesFiltrados, (r) => Number(r.saldoPeso) || 0),
    costo: sumar(saldosGeneralesFiltrados, (r) => (Number(r.saldoCantidad) || 0) * (Number(r.costoUnitarioPromedio) || 0)),
  };
  const totales2 = {
    cantidad: sumar(saldosDetalladosFiltrados, (r) => Number(r.saldoCantidad) || 0),
    peso: sumar(saldosDetalladosFiltrados, (r) => Number(r.saldoPeso) || 0),
  };
  const botonSaldo = (activo, alternar) => (
    <Button
      label={activo ? "SOLO CON SALDO" : "TODOS (INCL. SALDO 0)"}
      icon={activo ? "pi pi-check-square" : "pi pi-square"}
      className={activo ? "p-button-info" : "p-button-outlined p-button-secondary"}
      onClick={alternar}
      style={{ width: "100%" }}
    />
  );

  return (
    <>
      <Toast ref={toast} />
      <Dialog
        visible={visible}
        onHide={onHide}
        header="Consulta de Stock"
        style={{ width: "1800px" }}
        maximizable
        modal
      >
        <TabView
          activeIndex={activeIndex}
          onTabChange={(e) => setActiveIndex(e.index)}
        >
          {/* TAB 1: SALDOS GENERALES */}
          <TabPanel header="Saldos Generales">
            <div className="p-fluid">
              {/* Filtros */}
              <div style={FILA}>
                <Campo etiqueta="Empresa*" ancho={260}>
                  <EmpresaSelector empresaId={filtroEmpresa1} onEmpresaChange={setFiltroEmpresa1} disabled={loading} />
                </Campo>
                <Campo etiqueta="Tipo de mercadería" ancho={280}>
                  <BooleanToggleButton
                    value={filtroCustodia1}
                    onChange={(c) => {
                      setFiltroCustodia1(c);
                      if (!c) setFiltroCliente1(null);
                    }}
                    labelTrue="EN CUSTODIA"
                    labelFalse="PROPIA"
                    severityTrue="warning"
                    severityFalse="success"
                    icon={filtroCustodia1 ? "pi pi-users" : "pi pi-home"}
                    disabled={loading}
                  />
                </Campo>
                {filtroCustodia1 && (
                  <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                    <EntidadComercialSelector
                      value={filtroCliente1}
                      onChange={(id) => setFiltroCliente1(id || null)}
                      label="Cliente dueño de la mercadería"
                      placeholder="Seleccione el cliente"
                      required
                      permitirLimpiar
                      disabled={loading}
                    />
                  </div>
                )}
              </div>
              <GuiaTipoMercaderia custodia={filtroCustodia1} hayCliente={!!filtroCliente1} />
              <div style={FILA}>
                <Campo etiqueta="Almacén">
                  <DropdownFiltro value={filtroAlmacen1} options={opcionesAlmacen1} onChange={setFiltroAlmacen1} placeholder="Todos los almacenes" disabled={loading} />
                </Campo>
                <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                  <ProductoSelector
                    value={filtroProducto1}
                    onChange={(id) => setFiltroProducto1(id || null)}
                    label="Producto"
                    placeholder="Todos los productos"
                    idsPermitidos={idsProducto1}
                    permitirLimpiar
                    disabled={loading}
                  />
                </div>
                <Campo etiqueta="Buscar producto" ancho={260}>
                  <InputText value={busqueda1} onChange={(e) => setBusqueda1(e.target.value)} placeholder="Parte del nombre del producto" />
                </Campo>
                <Campo etiqueta="Saldo" ancho={200}>
                  {botonSaldo(soloConSaldo1, () => setSoloConSaldo1(!soloConSaldo1))}
                </Campo>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button label="Actualizar" icon="pi pi-refresh" onClick={cargarSaldosGenerales} disabled={loading || !filtroEmpresa1 || (filtroCustodia1 && !filtroCliente1)} />
                  <Button label="Limpiar" icon="pi pi-times" className="p-button-secondary" onClick={limpiarFiltros1} disabled={loading} />
                </div>
              </div>

              <Resumen
                filas={saldosGeneralesFiltrados.length}
                total={saldosGenerales.length}
                items={[
                  { etiqueta: "Saldo total", valor: totales1.cantidad },
                  { etiqueta: "Peso total", valor: totales1.peso },
                  { etiqueta: "Costo total promedio", valor: totales1.costo },
                ]}
              />

              {/* Tabla de Saldos Generales */}
              <DataTable
                value={saldosGeneralesFiltrados}
                loading={loading}
                stripedRows
                showGridlines
                paginator
                rows={20}
                dataKey="id"
                style={{ fontSize: getResponsiveFontSize() }}
                emptyMessage={filtroCustodia1 && !filtroCliente1 ? "Elija un cliente para ver su mercadería en custodia" : "No hay mercadería con los filtros actuales"}
                onRowClick={handleRowClickGenerales}
                selectionMode="single"
              >
                <Column
                  field="empresa"
                  header="Empresa"
                  body={empresaTemplate}
                  sortable
                />
                <Column
                  field="almacen"
                  header="Almacén"
                  body={almacenTemplate}
                  sortable
                />
                <Column
                  field="producto"
                  header="Producto"
                  body={productoTemplate}
                  sortable
                />
                <Column
                  field="unidadMedida"
                  header="U.M."
                  body={unidadMedidaTemplate}
                />
                <Column
                  field="saldoCantidad"
                  header="Saldo Cantidad"
                  body={(rowData) => decimalTemplate(rowData, "saldoCantidad")}
                  sortable
                  align="right" alignHeader="right"
                />
                <Column
                  field="costoUnitarioPromedio"
                  header="Costo Unit. Promedio"
                  body={(rowData) =>
                    decimalTemplate(rowData, "costoUnitarioPromedio")
                  }
                  sortable
                  align="right" alignHeader="right"
                />
                <Column
                  field="costoTotalPromedio"
                  header="Costo Total Promedio"
                  body={(rowData) => {
                    const cantidad = Number(rowData.saldoCantidad) || 0;
                    const costoUnit =
                      Number(rowData.costoUnitarioPromedio) || 0;
                    const total = cantidad * costoUnit;
                    return total.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    });
                  }}
                  sortable
                  align="right" alignHeader="right"
                />
                <Column
                  field="saldoPeso"
                  header="Saldo Peso"
                  body={(rowData) => decimalTemplate(rowData, "saldoPeso")}
                  sortable
                  align="right" alignHeader="right"
                />
              </DataTable>
            </div>
          </TabPanel>

          {/* TAB 2: SALDOS DETALLADOS */}
          <TabPanel header="Saldos Detallados">
            <div className="p-fluid">
              {/* Filtros */}
              <div style={FILA}>
                <Campo etiqueta="Empresa*" ancho={260}>
                  <EmpresaSelector empresaId={filtroEmpresa2} onEmpresaChange={setFiltroEmpresa2} disabled={loading} />
                </Campo>
                <Campo etiqueta="Tipo de mercadería" ancho={280}>
                  <BooleanToggleButton
                    value={filtroCustodia2}
                    onChange={(c) => {
                      setFiltroCustodia2(c);
                      if (!c) setFiltroCliente2(null);
                    }}
                    labelTrue="EN CUSTODIA"
                    labelFalse="PROPIA"
                    severityTrue="warning"
                    severityFalse="success"
                    icon={filtroCustodia2 ? "pi pi-users" : "pi pi-home"}
                    disabled={loading}
                  />
                </Campo>
                {filtroCustodia2 && (
                  <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                    <EntidadComercialSelector
                      value={filtroCliente2}
                      onChange={(id) => setFiltroCliente2(id || null)}
                      label="Cliente dueño de la mercadería"
                      placeholder="Seleccione el cliente"
                      required
                      permitirLimpiar
                      disabled={loading}
                    />
                  </div>
                )}
              </div>
              <GuiaTipoMercaderia custodia={filtroCustodia2} hayCliente={!!filtroCliente2} />
              <div style={FILA}>
                <Campo etiqueta="Almacén">
                  <DropdownFiltro value={filtroAlmacen2} options={opcionesAlmacen2} onChange={setFiltroAlmacen2} placeholder="Todos los almacenes" disabled={loading} />
                </Campo>
                <Campo etiqueta="Ubicación física">
                  <DropdownFiltro value={filtroUbicacionFisica2} options={opcionesUbicacion2} onChange={setFiltroUbicacionFisica2} placeholder="Todas las ubicaciones" disabled={loading} />
                </Campo>
                <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                  <ProductoSelector
                    value={filtroProducto2}
                    onChange={(id) => setFiltroProducto2(id || null)}
                    label="Producto"
                    placeholder="Todos los productos"
                    idsPermitidos={idsProducto2}
                    permitirLimpiar
                    disabled={loading}
                  />
                </div>
                <Campo etiqueta="Estado" ancho={180}>
                  <DropdownFiltro value={filtroEstado2} options={opcionesEstado2} onChange={setFiltroEstado2} placeholder="Todos" disabled={loading} />
                </Campo>
                <Campo etiqueta="Estado de calidad" ancho={180}>
                  <DropdownFiltro value={filtroCalidad2} options={opcionesCalidad2} onChange={setFiltroCalidad2} placeholder="Todos" disabled={loading} />
                </Campo>
                <Campo etiqueta="Vencimiento" ancho={180}>
                  <DropdownFiltro value={filtroVence2} options={opcionesVence2} onChange={(v) => setFiltroVence2(v || "TODOS")} placeholder="Todos" disabled={loading} limpiable={false} />
                </Campo>
              </div>
              <div style={FILA}>
                <Campo etiqueta="Buscar producto, lote, contenedor o serie" ancho={300}>
                  <InputText value={busqueda2} onChange={(e) => setBusqueda2(e.target.value)} placeholder="Texto a buscar" />
                </Campo>
                <Campo etiqueta="Saldo" ancho={200}>
                  {botonSaldo(soloConSaldo2, () => setSoloConSaldo2(!soloConSaldo2))}
                </Campo>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button label="Actualizar" icon="pi pi-refresh" onClick={cargarSaldosDetallados} disabled={loading || !filtroEmpresa2 || (filtroCustodia2 && !filtroCliente2)} />
                  <Button label="Limpiar" icon="pi pi-times" className="p-button-secondary" onClick={limpiarFiltros2} disabled={loading} />
                </div>
              </div>

              <Resumen
                filas={saldosDetalladosFiltrados.length}
                total={saldosDetallados.length}
                items={[
                  { etiqueta: "Saldo total", valor: totales2.cantidad },
                  { etiqueta: "Peso total", valor: totales2.peso },
                ]}
              />

              {/* Tabla de Saldos Detallados */}
              <DataTable
                value={saldosDetalladosFiltrados}
                loading={loading}
                paginator
                rows={20}
                dataKey="id"
                stripedRows
                showGridlines
                style={{ fontSize: getResponsiveFontSize() }}
                emptyMessage={filtroCustodia2 && !filtroCliente2 ? "Elija un cliente para ver su mercadería en custodia" : "No hay mercadería con los filtros actuales"}
                scrollable
                scrollHeight="500px"
                onRowClick={handleRowClickDetallados}
                selectionMode="single"
              >
                <Column
                  field="empresa"
                  header="Empresa"
                  body={empresaTemplate}
                  sortable
                  frozen
                />
                <Column
                  field="almacen"
                  header="Almacén"
                  body={almacenTemplate}
                  sortable
                />
                <Column
                  field="ubicacionFisica"
                  header="Ubicación"
                  body={ubicacionFisicaTemplate}
                  sortable
                  style={{ minWidth: "150px" }}
                />
                <Column
                  field="producto"
                  header="Producto"
                  body={productoTemplate}
                  sortable
                  style={{ minWidth: "200px" }}
                />
                <Column
                  field="unidadMedida"
                  header="U.M."
                  body={unidadMedidaTemplate}
                />
                <Column field="lote" header="Lote" sortable />
                <Column
                  field="fechaVencimiento"
                  header="F. Vence"
                  body={(rowData) => fechaTemplate(rowData, "fechaVencimiento")}
                  sortable
                />
                <Column
                  field="fechaProduccion"
                  header="F. Prod."
                  body={(rowData) => fechaTemplate(rowData, "fechaProduccion")}
                  sortable
                />
                <Column
                  field="fechaIngreso"
                  header="F. Ingreso"
                  body={(rowData) => fechaTemplate(rowData, "fechaIngreso")}
                  sortable
                />
                <Column field="numContenedor" header="Contenedor" sortable />
                <Column field="nroSerie" header="Nº Serie" sortable />
                <Column
                  field="estado"
                  header="Estado"
                  body={estadoTemplate}
                  sortable
                />
                <Column
                  field="estadoCalidad"
                  header="Estado Calidad"
                  body={estadoCalidadTemplate}
                  sortable
                />
                <Column
                  field="saldoCantidad"
                  header="Saldo Cantidad"
                  body={(rowData) => decimalTemplate(rowData, "saldoCantidad")}
                  sortable
                  align="right" alignHeader="right"
                />
                <Column
                  field="saldoPeso"
                  header="Saldo Peso"
                  body={(rowData) => decimalTemplate(rowData, "saldoPeso")}
                  sortable
                  align="right" alignHeader="right"
                />
              </DataTable>
            </div>
          </TabPanel>
        </TabView>
      </Dialog>

      {/* Diálogo de Kardex */}
      <KardexProductoDialog
        visible={showKardex}
        onHide={() => setShowKardex(false)}
        empresaId={kardexData.empresaId}
        almacenId={kardexData.almacenId}
        productoId={kardexData.productoId}
        esCustodia={kardexData.esCustodia}
        clienteId={kardexData.clienteId}
        productoNombre={kardexData.productoNombre}
      />
    </>
  );
}