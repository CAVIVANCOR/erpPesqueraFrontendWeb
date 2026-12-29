import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import { Toast } from "primereact/toast";
import { FilterMatchMode } from "primereact/api";
import EmpresaSelector from "../../common/EmpresaSelector";
import { listarOperaciones } from "../../../api/tesoreria/operaciones";
import { formatearNumero } from "../../../utils/utils";
import RevertirOperacionDialog from "./RevertirOperacionDialog";
import RevertirCruceDialog from "./RevertirCruceDialog";

const hace30Dias = () => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() - 30);
  return fecha;
};

const FILTROS_VACIOS = {
  tipo: { value: null, matchMode: FilterMatchMode.EQUALS },
  empresa: { value: null, matchMode: FilterMatchMode.CONTAINS },
  detalle: { value: null, matchMode: FilterMatchMode.CONTAINS },
};

// Color de la etiqueta según la naturaleza de la operación (cobros en verde, pagos en naranja, préstamos en azul...)
const severidadTipo = (tipo = "") => {
  const t = tipo.toLowerCase();
  if (t.includes("cruce") || t.includes("sin caja")) return "secondary";
  if (t.includes("cobr") || t.includes("devolución")) return "success";
  if (t.includes("pago") || t.includes("gastos")) return "warning";
  if (t.includes("desembolso") || t.includes("préstamo")) return "info";
  if (t.includes("transferencia") || t.includes("entrega")) return "help";
  return "contrast";
};

const fechaCorta = (fecha) => (fecha ? new Date(fecha).toLocaleDateString("es-PE") : "");

/**
 * Lista de operaciones realizadas para revertirlas: las de caja (agrupadas por número de operación), las que no mueven caja
 * (factoring indirecto) y los cobros de préstamos al personal por cruce. La empresa del filtro solo filtra la lista: la reversión
 * actúa sobre toda la operación. Una sola barra de filtros arriba (empresa, fechas, texto) y filtros por columna en la cabecera de la
 * tabla; todas las columnas se ordenan.
 */
const ListaOperacionesDialog = ({ visible, onHide, empresaIdInicial = null }) => {
  const toast = useRef(null);
  const [empresaId, setEmpresaId] = useState(empresaIdInicial);
  const [rango, setRango] = useState([hace30Dias(), new Date()]);
  const [busqueda, setBusqueda] = useState("");
  const [operaciones, setOperaciones] = useState([]);
  const [filtradas, setFiltradas] = useState([]);
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [cargando, setCargando] = useState(false);
  const [seleccion, setSeleccion] = useState(null);
  const [seleccionCruce, setSeleccionCruce] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const datos = await listarOperaciones({
        empresaId: empresaId || undefined,
        desde: rango?.[0] ? rango[0].toISOString() : undefined,
        hasta: rango?.[1] ? rango[1].toISOString() : rango?.[0] ? rango[0].toISOString() : undefined,
        busqueda: busqueda || undefined,
      });
      setOperaciones(datos || []);
    } catch (error) {
      toast.current?.show({
        severity: "error",
        summary: "No se pudieron cargar las operaciones",
        detail: error?.response?.data?.error || error?.response?.data?.mensaje || error?.message || "Intente nuevamente",
        life: 8000,
      });
    } finally {
      setCargando(false);
    }
  }, [empresaId, rango, busqueda]);

  useEffect(() => {
    if (visible) setEmpresaId(empresaIdInicial);
  }, [visible, empresaIdInicial]);

  useEffect(() => {
    if (visible) cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, empresaId]);

  const tiposDisponibles = useMemo(() => [...new Set(operaciones.map((o) => o.tipo))].sort(), [operaciones]);
  const lista = filtradas.length > 0 || Object.values(filtros).some((f) => f.value) ? filtradas : operaciones;
  const totalesPorMoneda = useMemo(() => {
    const suma = {};
    lista.forEach((o) => {
      suma[o.simbolo || "S/."] = (suma[o.simbolo || "S/."] || 0) + Number(o.monto || 0);
    });
    return Object.entries(suma);
  }, [lista]);
  const hayFiltros = Object.values(filtros).some((f) => f.value);

  const encabezadoTabla = (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <i className="pi pi-history" />
        <b>{lista.length}</b> operación(es)
        {hayFiltros && <span style={{ color: "#78909c" }}>de {operaciones.length}</span>}
        {totalesPorMoneda.map(([simbolo, total]) => (
          <Tag key={simbolo} value={`${simbolo} ${formatearNumero(total, 2)}`} severity="info" />
        ))}
      </div>
      <Button
        type="button"
        icon="pi pi-filter-slash"
        label="Limpiar filtros"
        size="small"
        outlined
        severity="secondary"
        disabled={!hayFiltros}
        onClick={() => setFiltros(FILTROS_VACIOS)}
      />
    </div>
  );

  const filtroTipo = (opciones) => (
    <Dropdown
      value={opciones.value}
      options={tiposDisponibles}
      onChange={(e) => opciones.filterApplyCallback(e.value)}
      placeholder="Todas"
      showClear
      className="p-column-filter"
      style={{ minWidth: "10rem" }}
      itemTemplate={(tipo) => <Tag value={tipo} severity={severidadTipo(tipo)} />}
    />
  );
  const filtroTexto = (placeholder) => (opciones) => (
    <InputText value={opciones.value || ""} onChange={(e) => opciones.filterApplyCallback(e.target.value)} placeholder={placeholder} className="p-column-filter" style={{ width: "100%" }} />
  );

  return (
    <>
      <Toast ref={toast} />
      <Dialog
        visible={visible}
        onHide={onHide}
        header={
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <i className="pi pi-undo" style={{ color: "#c62828" }} />
            <span>Revertir operación</span>
          </div>
        }
        style={{ width: "95vw", maxWidth: "1400px" }}
        modal
        maximizable
      >
        {/* Una sola barra: empresa, fechas y texto; los demás filtros están en la cabecera de la tabla */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 12, padding: 8, background: "#f1f3f5", borderRadius: 8 }}>
          <EmpresaSelector empresaId={empresaId} onEmpresaChange={(id) => setEmpresaId(id)} permitirLimpiar />
          <Calendar
            value={rango}
            onChange={(e) => setRango(e.value)}
            selectionMode="range"
            dateFormat="dd/mm/yy"
            showIcon
            showButtonBar
            readOnlyInput
            placeholder="Rango de fechas"
            style={{ width: "15rem" }}
          />
          <span className="p-input-icon-left" style={{ flex: "1 1 14rem" }}>
            <i className="pi pi-search" />
            <InputText
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && cargar()}
              placeholder="# operación, préstamo o texto de la glosa"
              style={{ width: "100%" }}
            />
          </span>
          <Button label="Buscar" icon="pi pi-search" onClick={cargar} loading={cargando} />
        </div>

        <DataTable
          value={operaciones}
          dataKey="claveFila"
          loading={cargando}
          size="small"
          stripedRows
          showGridlines
          removableSort
          sortField="fecha"
          sortOrder={-1}
          filterDisplay="row"
          filters={filtros}
          onFilter={(e) => setFiltros(e.filters)}
          onValueChange={(valor) => setFiltradas(valor)}
          header={encabezadoTabla}
          paginator
          rows={15}
          rowsPerPageOptions={[10, 15, 25, 50]}
          scrollable
          scrollHeight="52vh"
          emptyMessage="No hay operaciones para los filtros indicados"
        >
          <Column field="fecha" header="Fecha" sortable body={(o) => fechaCorta(o.fecha)} style={{ width: "7rem" }} />
          <Column
            field="correlativo"
            header="#"
            sortable
            body={(o) => (o.correlativo ? <b>#{o.correlativo}</b> : <Tag value="SIN CAJA" severity="secondary" />)}
            style={{ width: "6.5rem" }}
          />
          <Column
            field="tipo"
            header="Operación"
            sortable
            filter
            filterElement={filtroTipo}
            showFilterMenu={false}
            body={(o) => <Tag value={o.tipo} severity={severidadTipo(o.tipo)} />}
            style={{ minWidth: "15rem" }}
          />
          <Column field="empresa" header="Empresa" sortable filter filterElement={filtroTexto("Empresa")} showFilterMenu={false} style={{ minWidth: "11rem" }} />
          <Column field="detalle" header="Detalle" sortable filter filterElement={filtroTexto("Detalle")} showFilterMenu={false} style={{ minWidth: "16rem" }} />
          <Column
            field="monto"
            header="Monto"
            sortable
            body={(o) => <b>{o.simbolo} {formatearNumero(o.monto, 2)}</b>}
            align="right"
            alignHeader="right"
            style={{ width: "9rem" }}
          />
          <Column field="movimientos" header="Mov." sortable align="center" alignHeader="center" style={{ width: "5rem" }} />
          <Column
            header="Acciones"
            style={{ width: "8.5rem" }}
            body={(o) => (
              <Button
                label="Revertir"
                icon="pi pi-undo"
                size="small"
                severity="danger"
                outlined
                onClick={() => (o.cobroId ? setSeleccionCruce(o) : setSeleccion(o))}
              />
            )}
          />
        </DataTable>
      </Dialog>

      <RevertirOperacionDialog
        visible={!!seleccion}
        onHide={() => setSeleccion(null)}
        empresaId={seleccion?.empresaId}
        correlativo={seleccion?.correlativo}
        onRevertida={() => {
          setSeleccion(null);
          cargar();
        }}
      />
      <RevertirCruceDialog
        visible={!!seleccionCruce}
        onHide={() => setSeleccionCruce(null)}
        cobroId={seleccionCruce?.cobroId}
        onRevertida={() => {
          setSeleccionCruce(null);
          cargar();
        }}
      />
    </>
  );
};

export default ListaOperacionesDialog;
