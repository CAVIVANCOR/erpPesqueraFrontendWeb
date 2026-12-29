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
  const [soloConSaldo1, setSoloConSaldo1] = useState(false);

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
  const [soloConSaldo2, setSoloConSaldo2] = useState(false);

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
    setFiltroCliente1(null);
    setFiltroAlmacen1(null);
    setFiltroProducto1(null);
  }, [filtroEmpresa1]);

  useEffect(() => {
    setFiltroCliente2(null);
    setFiltroAlmacen2(null);
    setFiltroUbicacionFisica2(null);
    setFiltroProducto2(null);
    setFiltroEstado2(null);
    setFiltroCalidad2(null);
  }, [filtroEmpresa2]);

  // Empresa y tipo de mercadería (propia / en custodia) son los únicos filtros que consultan al servidor: se recarga solo al cambiarlos
  useEffect(() => {
    if (filtroEmpresa1) {
      cargarSaldosGenerales();
    }
  }, [filtroEmpresa1, filtroCustodia1]);

  useEffect(() => {
    if (filtroEmpresa2) {
      cargarSaldosDetallados();
    }
  }, [filtroEmpresa2, filtroCustodia2]);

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
    if (!filtroEmpresa1) return;

    setLoading(true);
    try {
      const params = {
        empresaId: filtroEmpresa1,
        custodia: filtroCustodia1,
      };
      const data = await getSaldosProductoCliente(params);
      setSaldosGenerales(data);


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
    if (!filtroEmpresa2) return;

    setLoading(true);
    try {
      const params = {
        empresaId: filtroEmpresa2,
        esCustodia: filtroCustodia2,
      };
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
    setSoloConSaldo1(false);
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
    setSoloConSaldo2(false);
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

  const { filas: saldosGeneralesFiltrados, opCliente: opcionesCliente1, opAlmacen: opcionesAlmacen1, opProducto: opcionesProducto1 } = useMemo(() => {
    const q = normalizar(busqueda1);
    const cumple = (r, omitir) =>
      (omitir === "cliente" || !filtroCliente1 || Number(r.clienteId) === Number(filtroCliente1)) &&
      (omitir === "almacen" || !filtroAlmacen1 || Number(r.almacenId) === Number(filtroAlmacen1)) &&
      (omitir === "producto" || !filtroProducto1 || Number(r.productoId) === Number(filtroProducto1)) &&
      (!soloConSaldo1 || Number(r.saldoCantidad) > 0) &&
      (!q || normalizar(productoTemplate(r)).includes(q));
    const sin = (omitir) => saldosGenerales.filter((r) => cumple(r, omitir));
    return {
      filas: saldosGenerales.filter((r) => cumple(r, null)),
      opCliente: opcionesDistintas(sin("cliente"), (r) => idONulo(r.clienteId), clienteTemplate),
      opAlmacen: opcionesDistintas(sin("almacen"), (r) => idONulo(r.almacenId), almacenTemplate),
      opProducto: opcionesDistintas(sin("producto"), (r) => idONulo(r.productoId), productoTemplate),
    };
  }, [saldosGenerales, filtroCliente1, filtroAlmacen1, filtroProducto1, soloConSaldo1, busqueda1]);

  const {
    filas: saldosDetalladosFiltrados,
    opCliente: opcionesCliente2,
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
      (omitir === "cliente" || !filtroCliente2 || Number(r.clienteId) === Number(filtroCliente2)) &&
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
      opCliente: opcionesDistintas(sin("cliente"), (r) => idONulo(r.clienteId), clienteTemplate),
      opAlmacen: opcionesDistintas(sin("almacen"), (r) => idONulo(r.almacenId), almacenTemplate),
      opUbicacion: opcionesDistintas(sin("ubicacion"), idUbicacion, (r) => (r.ubicacionFisicaId ? ubicacionFisicaTemplate(r) : "Sin ubicación")),
      opProducto: opcionesDistintas(sin("producto"), (r) => idONulo(r.productoId), productoTemplate),
      opEstado: opcionesDistintas(sin("estado"), (r) => r.estado?.descripcion, (r) => r.estado?.descripcion),
      opCalidad: opcionesDistintas(sin("calidad"), (r) => r.estadoCalidad?.descripcion, (r) => r.estadoCalidad?.descripcion),
      opVence,
    };
  }, [saldosDetallados, filtroCliente2, filtroAlmacen2, filtroUbicacionFisica2, filtroProducto2, filtroEstado2, filtroCalidad2, soloConSaldo2, filtroVence2, busqueda2]);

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
                <Campo etiqueta="Cliente (propietario de la mercadería)">
                  <Dropdown
                    value={filtroCliente1}
                    options={opcionesCliente1}
                    onChange={(e) => setFiltroCliente1(e.value)}
                    placeholder="Todos los clientes"
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    showClear
                    disabled={loading}
                  />
                </Campo>
                <Campo etiqueta="Almacén">
                  <Dropdown
                    value={filtroAlmacen1}
                    options={opcionesAlmacen1}
                    onChange={(e) => setFiltroAlmacen1(e.value)}
                    placeholder="Todos los almacenes"
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    showClear
                    disabled={loading}
                  />
                </Campo>
                <Campo etiqueta="Producto">
                  <Dropdown
                    value={filtroProducto1}
                    options={opcionesProducto1}
                    onChange={(e) => setFiltroProducto1(e.value)}
                    placeholder="Todos los productos"
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    showClear
                    disabled={loading}
                  />
                </Campo>
              </div>
              <div style={FILA}>
                <Campo etiqueta="Buscar producto" ancho={260}>
                  <InputText value={busqueda1} onChange={(e) => setBusqueda1(e.target.value)} placeholder="Parte del nombre del producto" />
                </Campo>
                <Campo etiqueta="Mercadería" ancho={160}>
                  <Button
                    label={filtroCustodia1 ? "EN CUSTODIA" : "PROPIA"}
                    icon={filtroCustodia1 ? "pi pi-users" : "pi pi-home"}
                    className={filtroCustodia1 ? "p-button-warning" : "p-button-success"}
                    onClick={() => setFiltroCustodia1(!filtroCustodia1)}
                    disabled={loading}
                    style={{ width: "100%" }}
                  />
                </Campo>
                <Campo etiqueta="Saldo" ancho={200}>
                  {botonSaldo(soloConSaldo1, () => setSoloConSaldo1(!soloConSaldo1))}
                </Campo>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button label="Actualizar" icon="pi pi-refresh" onClick={cargarSaldosGenerales} disabled={loading || !filtroEmpresa1} />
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
                emptyMessage="No hay datos para mostrar"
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
                  field="cliente"
                  header="Cliente"
                  body={clienteTemplate}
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
                <Campo etiqueta="Cliente (propietario de la mercadería)">
                  <Dropdown
                    value={filtroCliente2}
                    options={opcionesCliente2}
                    onChange={(e) => setFiltroCliente2(e.value)}
                    placeholder="Todos los clientes"
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    showClear
                    disabled={loading}
                  />
                </Campo>
                <Campo etiqueta="Almacén">
                  <Dropdown
                    value={filtroAlmacen2}
                    options={opcionesAlmacen2}
                    onChange={(e) => setFiltroAlmacen2(e.value)}
                    placeholder="Todos los almacenes"
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    showClear
                    disabled={loading}
                  />
                </Campo>
                <Campo etiqueta="Ubicación física">
                  <Dropdown
                    value={filtroUbicacionFisica2}
                    options={opcionesUbicacion2}
                    onChange={(e) => setFiltroUbicacionFisica2(e.value)}
                    placeholder="Todas las ubicaciones"
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    showClear
                    disabled={loading}
                  />
                </Campo>
              </div>
              <div style={FILA}>
                <Campo etiqueta="Producto">
                  <Dropdown
                    value={filtroProducto2}
                    options={opcionesProducto2}
                    onChange={(e) => setFiltroProducto2(e.value)}
                    placeholder="Todos los productos"
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    showClear
                    disabled={loading}
                  />
                </Campo>
                <Campo etiqueta="Estado" ancho={180}>
                  <Dropdown
                    value={filtroEstado2}
                    options={opcionesEstado2}
                    onChange={(e) => setFiltroEstado2(e.value)}
                    placeholder="Todos"
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    showClear
                    disabled={loading}
                  />
                </Campo>
                <Campo etiqueta="Estado de calidad" ancho={180}>
                  <Dropdown
                    value={filtroCalidad2}
                    options={opcionesCalidad2}
                    onChange={(e) => setFiltroCalidad2(e.value)}
                    placeholder="Todos"
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    showClear
                    disabled={loading}
                  />
                </Campo>
                <Campo etiqueta="Vencimiento" ancho={180}>
                  <Dropdown
                    value={filtroVence2}
                    options={opcionesVence2}
                    onChange={(e) => setFiltroVence2(e.value || "TODOS")}
                    optionLabel="label"
                    optionValue="value"
                    filter
                    emptyMessage="No hay opciones con los filtros actuales"
                    emptyFilterMessage="Sin coincidencias"
                    disabled={loading}
                  />
                </Campo>
              </div>
              <div style={FILA}>
                <Campo etiqueta="Buscar producto, lote, contenedor o serie" ancho={300}>
                  <InputText value={busqueda2} onChange={(e) => setBusqueda2(e.target.value)} placeholder="Texto a buscar" />
                </Campo>
                <Campo etiqueta="Mercadería" ancho={160}>
                  <Button
                    label={filtroCustodia2 ? "EN CUSTODIA" : "PROPIA"}
                    icon={filtroCustodia2 ? "pi pi-users" : "pi pi-home"}
                    className={filtroCustodia2 ? "p-button-warning" : "p-button-success"}
                    onClick={() => setFiltroCustodia2(!filtroCustodia2)}
                    disabled={loading}
                    style={{ width: "100%" }}
                  />
                </Campo>
                <Campo etiqueta="Saldo" ancho={200}>
                  {botonSaldo(soloConSaldo2, () => setSoloConSaldo2(!soloConSaldo2))}
                </Campo>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button label="Actualizar" icon="pi pi-refresh" onClick={cargarSaldosDetallados} disabled={loading || !filtroEmpresa2} />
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
                emptyMessage="No hay datos para mostrar"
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
                  field="cliente"
                  header="Cliente"
                  body={clienteTemplate}
                  sortable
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