/**
 * EntidadComercialSelector.jsx
 * 
 * Componente reutilizable para selección de Entidad Comercial con búsqueda avanzada
 * Muestra una tabla con Empresa, Tipo de Entidad y Razón Social para facilitar la búsqueda
 * Incluye carrusel de filtros por empresa y tipo de entidad con colores dinámicos
 * 
 * PATRÓN: Replica exactamente ProductoSelector.jsx
 * - CARGA INTERNAMENTE todas las empresas y entidades comerciales
 * - Filtra dinámicamente por empresa y tipo
 * - Permite preseleccionar empresa desde props
 * - Excluye entidades inactivas automáticamente
 * 
 * IMPORTANTE: EntidadComercial NO tiene relación 'empresa' en el schema
 * Solo tiene empresaId, por lo que se debe buscar MANUALMENTE en el array de empresas
 * 
 * CORRECCIÓN v1.2.0: Layout de 3 columnas verticales
 * - Columna 1: Botones de empresas (vertical)
 * - Columna 2: Botones de tipos (vertical)
 * - Columna 3: DataTable de entidades
 * 
 * @author ERP Megui
 * @version 1.2.0
 */

import React, { useState, useRef, useMemo, useEffect } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { classNames } from "primereact/utils";
import { getEntidadesComerciales } from "../../api/entidadComercial";
import { getAllEmpresas } from "../../api/empresa";
import { getResponsiveFontSize } from "../../utils/utils";

/**
 * Paleta de colores infinita para empresas y tipos de entidad
 * Se repite cíclicamente si hay más categorías que colores
 */
const COLORES_CATEGORIAS = [
  { bg: '#4CAF50', text: '#FFFFFF', border: '#4CAF50' }, // Verde
  { bg: '#00BCD4', text: '#FFFFFF', border: '#00BCD4' }, // Cyan
  { bg: '#FF9800', text: '#FFFFFF', border: '#FF9800' }, // Naranja
  { bg: '#009688', text: '#FFFFFF', border: '#009688' }, // Teal
  { bg: '#9C27B0', text: '#FFFFFF', border: '#9C27B0' }, // Morado
  { bg: '#3F51B5', text: '#FFFFFF', border: '#3F51B5' }, // Índigo
  { bg: '#E91E63', text: '#FFFFFF', border: '#E91E63' }, // Rosa
  { bg: '#FFC107', text: '#000000', border: '#FFC107' }, // Ámbar
  { bg: '#8BC34A', text: '#000000', border: '#8BC34A' }, // Lima
  { bg: '#607D8B', text: '#FFFFFF', border: '#607D8B' }, // Azul Gris
  { bg: '#795548', text: '#FFFFFF', border: '#795548' }, // Café
  { bg: '#F44336', text: '#FFFFFF', border: '#F44336' }, // Rojo
  { bg: '#673AB7', text: '#FFFFFF', border: '#673AB7' }, // Púrpura
  { bg: '#03A9F4', text: '#FFFFFF', border: '#03A9F4' }, // Azul claro
  { bg: '#CDDC39', text: '#000000', border: '#CDDC39' }, // Lima amarillo
  { bg: '#FF5722', text: '#FFFFFF', border: '#FF5722' }, // Rojo naranja
];

// Color para el botón "TODAS/TODOS"
const COLOR_TODAS = { bg: '#2196F3', text: '#FFFFFF', border: '#2196F3' }; // Azul

// Colores específicos para Empresa, Tipo y Entidad
const COLORES_TEXTO = {
  empresa: '#1976D2',      // 🔵 Azul
  tipo: '#2E7D32',         // 🟢 Verde
  entidad: '#D32F2F',      // 🔴 Rojo
  separador: '#666'        // Gris para los guiones
};

/**
 * Obtiene el color para una categoría basado en su índice
 * Usa módulo para repetir colores si hay más categorías que colores
 */
const getColorCategoria = (index) => {
  return COLORES_CATEGORIAS[index % COLORES_CATEGORIAS.length];
};

/**
 * Helper: Obtiene el nombre de la empresa dado un empresaId
 * BUSCA MANUALMENTE en el array de empresas
 */
const getEmpresaNombre = (empresaId, empresas) => {
  if (!empresaId) {
    return "Sin empresa";
  }

  if (!empresas || empresas.length === 0) {
    return `ID: ${empresaId}`;
  }

  const empresa = empresas.find((e) => Number(e.id) === Number(empresaId));

  if (!empresa) {
    return `ID: ${empresaId}`;
  }

  return empresa.nombre || empresa.razonSocial || `ID: ${empresaId}`;
};

/**
 * Componente EntidadComercialSelector
 * @param {number|string} props.value - ID de la entidad seleccionada
 * @param {Function} props.onChange - Callback cuando se selecciona una entidad (recibe el ID)
 * @param {number|string} props.empresaIdPreseleccionada - ID de empresa a preseleccionar
 * @param {string} props.tipoEntidadFiltro - (Ya no restringe) Se conserva por compatibilidad con los formularios que lo envían: el selector
 *   siempre busca en TODAS las entidades y el usuario filtra por rol (Proveedores / Clientes / Ambos) desde el diálogo.
 * @param {string} props.label - Etiqueta personalizada (ej: "Cliente", "Proveedor", "Contratista")
 * @param {boolean} props.disabled - Si el selector está deshabilitado
 * @param {boolean} props.required - Si el campo es obligatorio
 * @param {boolean} props.error - Si hay error de validación
 * @param {string} props.errorMessage - Mensaje de error
 * @param {string} props.placeholder - Texto placeholder
* @param {boolean} props.mostrarInactivas - Si se deben mostrar entidades inactivas (por defecto false)
* @param {number} props.refreshTrigger - Timestamp para forzar recarga de datos
* @returns {JSX.Element}
*/
const EntidadComercialSelector = ({
  value = null,
  onChange,
  empresaIdPreseleccionada = null,
  tipoEntidadFiltro = null,
  label = "Entidad Comercial",
  disabled = false,
  soloLectura = false, // Solo muestra el valor, sin abrir el diálogo de selección
  required = false,
  error = false,
  errorMessage = "",
  placeholder = "Seleccione entidad comercial",
  mostrarInactivas = false,
  refreshTrigger = null,
  permitirLimpiar = false,
}) => {
  const [dialogVisible, setDialogVisible] = useState(false);
  const [globalFilterValue, setGlobalFilterValue] = useState("");
  // ✅ SIEMPRE usar empresaId = 1 (EntidadComercial.empresaId está DEPRECIADO)
  // Todas las entidades comerciales tienen empresaId = 1 después de la normalización
  const [empresaFiltro, setEmpresaFiltro] = useState(1);
  const [tipoFiltro, setTipoFiltro] = useState(null);
  // Filtro opcional por rol (null = todas las entidades, sin restricción)
  const [rolFiltro, setRolFiltro] = useState(null);
  const [entidades, setEntidades] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [loading, setLoading] = useState(false);
  const dt = useRef(null);

  // 🔄 CARGAR DATOS AL MONTAR EL COMPONENTE
  useEffect(() => {
    const cargarDatos = async () => {
      setLoading(true);
      try {
        const [entidadesData, empresasData] = await Promise.all([
          getEntidadesComerciales(),
          getAllEmpresas()
        ]);
        setEntidades(entidadesData || []);
        setEmpresas(empresasData || []);
      } catch (error) {
        console.error("❌ Error cargando datos:", error);
        setEntidades([]);
        setEmpresas([]);
      } finally {
        setLoading(false);
      }
    };
    cargarDatos();
  }, []);

  // 🔄 RECARGAR DATOS CUANDO SE ABRE EL DIÁLOGO
  useEffect(() => {
    if (dialogVisible) {
      const recargarDatos = async () => {
        try {
          const entidadesData = await getEntidadesComerciales();
          setEntidades(entidadesData || []);
        } catch (error) {
          console.error("❌ Error recargando entidades:", error);
        }
      };
      recargarDatos();
    }
  }, [dialogVisible]);

  // 🔄 RECARGAR DATOS CUANDO CAMBIA refreshTrigger
  useEffect(() => {
    if (refreshTrigger) {
      const recargarDatos = async () => {
        try {
          const entidadesData = await getEntidadesComerciales();
          setEntidades(entidadesData || []);
        } catch (error) {
          console.error("❌ Error recargando entidades:", error);
        }
      };
      recargarDatos();
    }
  }, [refreshTrigger]);

  // ✅ ELIMINADO: useEffect que actualizaba empresaFiltro
  // Ya no es necesario porque empresaFiltro siempre es 1 (hardcoded)
  // EntidadComercial.empresaId está DEPRECIADO y todas las entidades tienen empresaId = 1

  // Obtener la entidad seleccionada (buscar en array original completo)
  const entidadSeleccionada = useMemo(() => {
    if (!value) {
      return null;
    }

    const entidad = entidades.find((e) => Number(e.id) === Number(value));
    return entidad;
  }, [entidades, value]);

  // ⚠️ FILTRO ENTIDADES INACTIVAS
  // Excluimos entidades con estado=false por defecto
  const entidadesConFiltroEstado = useMemo(() => {
    if (mostrarInactivas) {
      return entidades;
    }
    const filtradas = entidades.filter((e) => e.estado === true);
    return filtradas;
  }, [entidades, mostrarInactivas]);

  // ✅ MOSTRAR TODAS LAS EMPRESAS - No filtrar por entidades
  const empresasUnicas = useMemo(() => {
    // Usar directamente el array de empresas recibido, ordenado alfabéticamente
    const empresasOrdenadas = [...empresas].sort((a, b) =>
      (a.nombre || a.razonSocial || "").localeCompare(b.nombre || b.razonSocial || "")
    );
    return empresasOrdenadas;
  }, [empresas]);

  // ⚠️ FILTRO POR EMPRESA PRIMERO (antes de aplicar filtro de tipo)
  // Esto permite que al seleccionar una empresa se muestren TODAS sus entidades
  const entidadesFiltradosPorEmpresa = useMemo(() => {
    // El filtro por tipo (CLIENTE / PROVEEDOR / AMBOS) se aplica siempre que el llamador lo indique;
    // antes se ignoraba cuando había empresa seleccionada, y como la empresa es siempre 1 nunca se aplicaba.
    // El selector muestra TODAS las entidades; solo se filtra por rol cuando el usuario lo elige en el diálogo (rolFiltro).
    // El rol se reconoce por la bandera de la entidad o, si no la tiene, por la de su tipo de entidad, para que una ficha sin
    // banderas (ej. importada) no quede fuera de la búsqueda.
    const esCliente = (e) => e.esCliente === true || e.tipoEntidad?.esCliente === true;
    const esProveedor = (e) => e.esProveedor === true || e.tipoEntidad?.esProveedor === true;
    const aplicarFiltroTipo = (lista) => {
      switch (rolFiltro) {
        case 'CLIENTE':
          return lista.filter(esCliente);
        case 'PROVEEDOR':
          return lista.filter(esProveedor);
        case 'AMBOS':
          return lista.filter((e) => esCliente(e) && esProveedor(e));
        default:
          return lista;
      }
    };

    if (!empresaFiltro) {
      return aplicarFiltroTipo(entidadesConFiltroEstado);
    }

    const filtradas = entidadesConFiltroEstado.filter(
      (entidad) => Number(entidad.empresaId) === Number(empresaFiltro)
    );
    return aplicarFiltroTipo(filtradas);
  }, [entidadesConFiltroEstado, empresaFiltro, rolFiltro]);

  // Verificar si la empresa seleccionada tiene entidades
  const empresaTieneEntidades = useMemo(() => {
    if (!empresaFiltro) return true;
    return entidadesFiltradosPorEmpresa.length > 0;
  }, [empresaFiltro, entidadesFiltradosPorEmpresa]);

  // Extraer tipos únicos desde las entidades filtradas por empresa
  const tiposUnicos = useMemo(() => {
    const tiposMap = new Map();
    entidadesFiltradosPorEmpresa.forEach((entidad) => {
      if (entidad.tipoEntidad && entidad.tipoEntidad.id) {
        tiposMap.set(Number(entidad.tipoEntidad.id), entidad.tipoEntidad);
      }
    });
    const tipos = Array.from(tiposMap.values()).sort((a, b) =>
      (a.nombre || "").localeCompare(b.nombre || "")
    );
    return tipos;
  }, [entidadesFiltradosPorEmpresa]);

  // Filtrar entidades por tipo seleccionado
  const entidadesFiltradosPorTipo = useMemo(() => {
    if (!tipoFiltro) {
      return entidadesFiltradosPorEmpresa;
    }
    const filtradas = entidadesFiltradosPorEmpresa.filter(
      (entidad) => Number(entidad.tipoEntidadId) === Number(tipoFiltro)
    );
    return filtradas;
  }, [entidadesFiltradosPorEmpresa, tipoFiltro]);

  // Ordenar entidades: primero por empresa, luego por tipo, luego por razón social
  const entidadesOrdenadas = useMemo(() => {
    return [...entidadesFiltradosPorTipo].sort((a, b) => {
      // Primero por empresa
      const empA = getEmpresaNombre(a.empresaId, empresas);
      const empB = getEmpresaNombre(b.empresaId, empresas);
      if (empA !== empB) {
        return empA.localeCompare(empB);
      }
      // Luego por tipo
      const tipoA = a.tipoEntidad?.nombre || "";
      const tipoB = b.tipoEntidad?.nombre || "";
      if (tipoA !== tipoB) {
        return tipoA.localeCompare(tipoB);
      }
      // Finalmente por razón social
      return (a.razonSocial || "").localeCompare(b.razonSocial || "");
    });
  }, [entidadesFiltradosPorTipo, empresas]);

  /**
   * Maneja el cambio de empresa
   * Reset automático de tipo al cambiar empresa
   */
  const handleEmpresaChange = (empresaId) => {
    setEmpresaFiltro(empresaId);
    setTipoFiltro(null); // Reset tipo
  };

  /**
   * Maneja la selección de una entidad
   */
  const handleSeleccion = (entidad) => {
    if (onChange) {
      onChange(Number(entidad.id));
    }

    setDialogVisible(false);
    setGlobalFilterValue("");
    // No resetear empresaFiltro para mantener la preselección
    setTipoFiltro(null);
    setRolFiltro(null);
  };

  /**
   * Maneja el cierre del dialog
   */
  const handleCloseDialog = () => {
    setDialogVisible(false);
    setGlobalFilterValue("");
    // ✅ Restaurar empresaFiltro a 1 (siempre)
    setEmpresaFiltro(1);
    setTipoFiltro(null);
    setRolFiltro(null);
  };

  /**
   * Template para la empresa
   */
  const empresaTemplate = (rowData) => {
    const nombreEmpresa = getEmpresaNombre(rowData.empresaId, empresas);
    return (
      <span style={{ color: COLORES_TEXTO.empresa, fontSize: "0.9rem", fontWeight: "bold" }}>
        {nombreEmpresa}
      </span>
    );
  };

  /**
   * Template para el tipo de entidad
   */
  const tipoTemplate = (rowData) => {
    return (
      <span style={{ color: COLORES_TEXTO.tipo, fontSize: "0.9rem", fontWeight: "bold" }}>
        {rowData.tipoEntidad?.nombre || "Sin tipo"}
      </span>
    );
  };

  /**
   * Template para la entidad (razón social)
   */
  const entidadTemplate = (rowData) => {
    return (
      <div>
        <span style={{ color: COLORES_TEXTO.entidad, fontWeight: "bold", display: "block" }}>
          {rowData.razonSocial}
        </span>
      </div>
    );
  };

  /**
   * Template para el documento
   * Muestra: TipoDoc + Número (ej: "RUC: 20512528458")
   */
  const documentoTemplate = (rowData) => {
    const tipoDoc = rowData.tipoDocumento?.codigo || rowData.tipoDocumento?.nombre || "";
    const numeroDoc = rowData.numeroDocumento || "N/A";

    return (
      <span style={{ fontSize: "0.9rem" }}>
        {tipoDoc && <span style={{ fontWeight: "bold", color: "#666" }}>{tipoDoc}: </span>}
        {numeroDoc}
      </span>
    );
  };

  /**
   * Función para determinar la clase CSS de la fila
   * Resalta la fila seleccionada actualmente
   */
  const rowClassName = (rowData) => {
    return Number(rowData.id) === Number(value) ? "row-selected" : "";
  };

  /**
   * Header de la tabla con búsqueda
   */
  const ROLES = [
    { valor: null, etiqueta: "Todos" },
    { valor: "PROVEEDOR", etiqueta: "Proveedores" },
    { valor: "CLIENTE", etiqueta: "Clientes" },
    { valor: "AMBOS", etiqueta: "Ambos" },
  ];

  const header = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem", gap: "0.5rem", flexWrap: "wrap" }}>
      <h4 style={{ margin: 0 }}>Entidades</h4>
      {/* Filtro opcional por rol: por defecto se buscan TODAS las entidades */}
      <div style={{ display: "flex", gap: "0.25rem" }}>
        {ROLES.map((r) => (
          <Button
            key={r.etiqueta}
            type="button"
            label={r.etiqueta}
            size="small"
            outlined={rolFiltro !== r.valor}
            onClick={() => setRolFiltro(r.valor)}
          />
        ))}
      </div>
      <span className="p-input-icon-left">
        <i className="pi pi-search" />
        <InputText
          value={globalFilterValue}
          onChange={(e) => {
            setGlobalFilterValue(e.target.value);
          }}
          placeholder="Buscar entidad..."
          style={{ width: "250px" }}
        />
      </span>
    </div>
  );

  /**
   * Footer de la tabla
   */
  const footer = (
    <div style={{ textAlign: "left", color: "#666", fontSize: "0.9rem" }}>
      Total: {entidadesOrdenadas.length} entidad(es)
      {empresas.length === 0 && (
        <span style={{ color: "red", marginLeft: "1rem" }}>
          ⚠️ No se cargaron empresas
        </span>
      )}
      {!empresaTieneEntidades && empresaFiltro && (
        <span style={{ color: "orange", marginLeft: "1rem" }}>
          ⚠️ La empresa seleccionada no tiene entidades
        </span>
      )}
    </div>
  );

  return (
    <div className="field">
      {/* Label */}
      <label className="block text-900 font-medium mb-2">
        {label} {required && <span style={{ color: "red" }}>*</span>}
      </label>

      {/* Botón selector */}
      <div style={permitirLimpiar ? { display: "flex", gap: 4 } : undefined}>
      <Button
        type="button"
        icon="pi pi-search"
        onClick={() => {
          if (!disabled && !soloLectura) {
            setDialogVisible(true);
          }
        }}
        disabled={disabled || loading}
        className={classNames("p-button-outlined w-full", {
          "p-invalid": error,
        })}
        style={{
          justifyContent: "flex-start",
          textAlign: "left",
        }}
      >
        {loading ? (
          <span style={{ color: "#999" }}>Cargando...</span>
        ) : entidadSeleccionada ? (
          <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
            <span style={{ color: COLORES_TEXTO.entidad, fontWeight: "bold" }}>
              {entidadSeleccionada.razonSocial || "Sin razón social"}
            </span>
            {entidadSeleccionada.numeroDocumento && (
              <>
                <span style={{ color: COLORES_TEXTO.separador }}> - </span>
                <span style={{ color: COLORES_TEXTO.separador, fontWeight: "bold" }}>
                  {entidadSeleccionada.tipoDocumento?.codigo || entidadSeleccionada.tipoDocumento?.nombre || "DOC"}:
                </span>
                <span style={{ color: "#333" }}>{entidadSeleccionada.numeroDocumento}</span>
              </>
            )}
          </span>
        ) : (
          <span style={{ color: "#999" }}>{placeholder}</span>
        )}
      </Button>
      {permitirLimpiar && entidadSeleccionada && (
        <Button
          type="button"
          icon="pi pi-times"
          className="p-button-outlined p-button-secondary"
          onClick={() => onChange?.(null)}
          disabled={disabled}
          tooltip="Quitar el filtro"
        />
      )}
      </div>

      {/* Mensaje de error */}
      {error && errorMessage && (
        <small className="p-error">{errorMessage}</small>
      )}

      {/* Dialog con layout de 3 columnas */}
      <Dialog
        visible={dialogVisible}
        style={{ width: "95vw", maxWidth: "1600px" }}
        header={`Seleccionar ${label}`}
        modal
        onHide={() => {
          handleCloseDialog();
        }}
        maximizable
      >
        {/* Layout de 3 columnas */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "180px 1fr",
          gap: "1rem",
          height: "600px"
        }}>
          {/* ========== COLUMNA 1: TIPOS DE ENTIDAD ========== */}
          <div style={{
            display: "flex",
            flexDirection: "column",
            borderRight: "1px solid #dee2e6"
          }}>
            <h4 style={{ margin: "0 0 0.5rem 0", fontSize: "0.9rem", fontWeight: "600" }}>
              Tipos de Entidad
            </h4>
            {empresaFiltro && tiposUnicos.length > 0 ? (
              <div style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.35rem",
                overflowY: "auto",
                paddingRight: "0.5rem"
              }}>
                {/* Botón TODOS */}
                <Button
                  type="button"
                  label="TODOS"
                  size="small"
                  onClick={() => setTipoFiltro(null)}
                  style={{
                    backgroundColor: !tipoFiltro ? COLOR_TODAS.bg : "#FFFFFF",
                    color: !tipoFiltro ? COLOR_TODAS.text : COLOR_TODAS.bg,
                    borderColor: COLOR_TODAS.border,
                    fontWeight: "500",
                    fontSize: "0.75rem",
                    padding: "0.35rem 0.5rem",
                    justifyContent: "flex-start",
                    textAlign: "left",
                  }}
                  className={!tipoFiltro ? "" : "p-button-outlined"}
                />

                {/* Botones de tipos */}
                {tiposUnicos.map((tipo, index) => {
                  const color = getColorCategoria(index);
                  const isActive = Number(tipoFiltro) === Number(tipo.id);

                  return (
                    <Button
                      key={tipo.id}
                      type="button"
                      label={tipo.nombre}
                      size="small"
                      onClick={() => setTipoFiltro(Number(tipo.id))}
                      style={{
                        backgroundColor: isActive ? color.bg : "#FFFFFF",
                        color: isActive ? color.text : color.bg,
                        borderColor: color.border,
                        fontWeight: "500",
                        fontSize: "0.75rem",
                        padding: "0.35rem 0.5rem",
                        justifyContent: "flex-start",
                        textAlign: "left",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                      className={isActive ? "" : "p-button-outlined"}
                      tooltip={tipo.nombre}
                      tooltipOptions={{ position: 'right' }}
                    />
                  );
                })}
              </div>
            ) : (
              <div style={{ color: "#999", fontSize: "0.85rem", fontStyle: "italic" }}>
                {empresaFiltro ? "No hay tipos disponibles" : "Seleccione una empresa"}
              </div>
            )}
          </div>

          {/* ========== COLUMNA 2: TABLA DE ENTIDADES ========== */}
          <div style={{ display: "flex", flexDirection: "column" }}>
            {header}

            <DataTable
              ref={dt}
              value={entidadesOrdenadas}
              selectionMode="single"
              onRowSelect={(e) => {
                handleSeleccion(e.data);
              }}
              dataKey="id"
              paginator
              rows={20}
              rowsPerPageOptions={[20, 40, 100]}
              globalFilter={globalFilterValue}
              globalFilterFields={['razonSocial', 'nombreComercial', 'numeroDocumento']}
              emptyMessage="No se encontraron entidades comerciales"
              stripedRows
              showGridlines
              size="small"
              scrollable
              scrollHeight="500px"
              rowClassName={rowClassName}
              loading={loading}
              style={{ fontSize: getResponsiveFontSize() }}
            >
              <Column
                field="tipoEntidad.nombre"
                header="Tipo"
                body={tipoTemplate}
                sortable
                style={{ minWidth: "120px" }}
              />
              <Column
                field="razonSocial"
                header="Razón Social"
                body={entidadTemplate}
                sortable
                filterField="razonSocial"
                style={{ minWidth: "300px" }}
              />
              <Column
                field="numeroDocumento"
                header="Documento"
                body={documentoTemplate}
                sortable
                filterField="numeroDocumento"
                style={{ minWidth: "150px" }}
              />
            </DataTable>

            {footer}

            {/* Estilos CSS inline para la fila seleccionada */}
            <style>{`
              .row-selected {
                background-color: #E3F2FD !important;
                border-left: 4px solid #2196F3 !important;
                font-weight: 500 !important;
              }
              .row-selected:hover {
                background-color: #BBDEFB !important;
              }
            `}</style>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

export default EntidadComercialSelector;