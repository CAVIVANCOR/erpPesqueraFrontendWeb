import React from "react";
import { Card } from "primereact/card";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { Skeleton } from "primereact/skeleton";
import { formatearNumero } from "../../../utils/utils";
import { getResponsiveFontSize } from "../../../utils/utils";
import {
  TIPO_FILTRO_TESORERIA,
  TIPO_DEUDA_TESORERIA,
  TIPO_ENTREGA_TESORERIA,
  TIPO_OPERACION_TESORERIA,
  LABELS_TIPO_FILTRO,
  LABELS_TIPO_DEUDA,
  LABELS_TIPO_ENTREGA,
  LABELS_TIPO_OPERACION,
  LABELS_TEXTO_ENTREGAS,
} from "../../../utils/tesoreria.constants";
import BotonFiltrosAvanzados from "./BotonFiltrosAvanzados";

const PendientesHeader = ({
  filtros,
  onFiltroChange,
  onLimpiarFiltros,
  resumen,
  loading,
  permisos,
  onOperacion, // ✅ Callback para operaciones
  opcionesFiltros, // ✅ NUEVO: Opciones para filtros avanzados
  onOpenFiltrosDialog, // ✅ NUEVO: Callback para abrir diálogo de filtros
  onGastosDirectosClick, // ✅ NUEVO: Callback para abrir diálogo de gastos directos
  onRevertirOperacion, // Callback para abrir la lista de operaciones a revertir
}) => {
  // Función para obtener el estilo de tag según la moneda
  const getMonedaTagStyle = (codigoMoneda) => {
    const styles = {
      PEN: {
        backgroundColor: "#FFF9C4", // Amarillo muy claro
        color: "#000000",
        border: "1px solid #F9A825",
      },
      USD: {
        backgroundColor: "#C8E6C9", // Verde muy claro
        color: "#000000",
        border: "1px solid #66BB6A",
      },
      EUR: {
        backgroundColor: "#BBDEFB", // Azul muy claro
        color: "#000000",
        border: "1px solid #42A5F5",
      },
    };
    return styles[codigoMoneda] || styles.PEN;
  };

  // Función para renderizar tags de moneda
  const renderMonedaTags = (items) => {
    if (!items || items.length === 0) return null;

    return items.map((item, idx) => {
      const style = getMonedaTagStyle(item.moneda?.codigoSunat);
      return (
        <Tag
          key={idx}
          value={`${item.moneda?.simbolo} ${formatearNumero(item.total)}`}
          style={{
            ...style,
            fontSize: "0.85rem",
            fontWeight: "600",
            padding: "0.4rem 0.75rem",
            borderRadius: "6px",
            marginBottom: "0.25rem",
            display: "block",
            textAlign: "center",
          }}
        />
      );
    });
  };

  // Función para obtener el label con datos del resumen para TIPO
  const getTipoLabel = (tipo) => {
    if (!resumen || loading) {
      return (
        <div className="text-center">
          <div className="font-bold">{tipo.label}</div>
        </div>
      );
    }

    if (tipo.value === TIPO_FILTRO_TESORERIA.TODOS) {
      // Todos - mostrar total combinado
      const totalCobrar =
        resumen.porCobrar?.reduce((sum, item) => sum + item.cantidad, 0) || 0;
      const totalPagar =
        resumen.porPagar?.reduce((sum, item) => sum + item.cantidad, 0) || 0;

      // Combinar todas las monedas
      const monedasCombinadas = {};

      resumen.porCobrar?.forEach((item) => {
        const codigo = item.moneda?.codigoSunat;
        if (!monedasCombinadas[codigo]) {
          monedasCombinadas[codigo] = {
            moneda: item.moneda,
            total: 0,
          };
        }
        monedasCombinadas[codigo].total += Number(item.total);
      });

      resumen.porPagar?.forEach((item) => {
        const codigo = item.moneda?.codigoSunat;
        if (!monedasCombinadas[codigo]) {
          monedasCombinadas[codigo] = {
            moneda: item.moneda,
            total: 0,
          };
        }
        monedasCombinadas[codigo].total += Number(item.total);
      });

      return (
        <div className="text-center" style={{ padding: "0.25rem 0" }}>
          <div className="font-bold mb-2" style={{ fontSize: "0.85rem" }}>
            {tipo.label}
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}
          >
            {Object.values(monedasCombinadas).map((item, idx) => {
              const style = getMonedaTagStyle(item.moneda?.codigoSunat);
              return (
                <Tag
                  key={idx}
                  value={`${item.moneda?.simbolo} ${formatearNumero(item.total)}`}
                  style={{
                    ...style,
                    fontSize: "0.75rem",
                    fontWeight: "600",
                    padding: "0.3rem 0.6rem",
                    borderRadius: "6px",
                  }}
                />
              );
            })}
          </div>
          <div
            className="text-xs mt-2"
            style={{ color: "#6c757d", fontWeight: "500", fontSize: "0.7rem" }}
          >
            ({totalCobrar + totalPagar} docs)
          </div>
        </div>
      );
    } else if (tipo.value === TIPO_FILTRO_TESORERIA.COBRAR) {
      // Por Cobrar
      const totalDocs =
        resumen.porCobrar?.reduce((sum, item) => sum + item.cantidad, 0) || 0;

      return (
        <div className="text-center" style={{ padding: "0.25rem 0" }}>
          <div className="font-bold mb-2" style={{ fontSize: "0.85rem" }}>
            {tipo.label}
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}
          >
            {resumen.porCobrar?.map((item, idx) => {
              const style = getMonedaTagStyle(item.moneda?.codigoSunat);
              return (
                <Tag
                  key={idx}
                  value={`${item.moneda?.simbolo} ${formatearNumero(item.total)}`}
                  style={{
                    ...style,
                    fontSize: "0.75rem",
                    fontWeight: "600",
                    padding: "0.3rem 0.6rem",
                    borderRadius: "6px",
                  }}
                />
              );
            })}
          </div>
          <div
            className="text-xs mt-2"
            style={{ color: "#6c757d", fontWeight: "500", fontSize: "0.7rem" }}
          >
            ({totalDocs} docs)
          </div>
        </div>
      );
    } else if (tipo.value === TIPO_FILTRO_TESORERIA.PAGAR) {
      // Por Pagar
      const totalDocs =
        resumen.porPagar?.reduce((sum, item) => sum + item.cantidad, 0) || 0;

      return (
        <div className="text-center" style={{ padding: "0.25rem 0" }}>
          <div className="font-bold mb-2" style={{ fontSize: "0.85rem" }}>
            {tipo.label}
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}
          >
            {resumen.porPagar?.map((item, idx) => {
              const style = getMonedaTagStyle(item.moneda?.codigoSunat);
              return (
                <Tag
                  key={idx}
                  value={`${item.moneda?.simbolo} ${formatearNumero(item.total)}`}
                  style={{
                    ...style,
                    fontSize: "0.75rem",
                    fontWeight: "600",
                    padding: "0.3rem 0.6rem",
                    borderRadius: "6px",
                  }}
                />
              );
            })}
          </div>
          <div
            className="text-xs mt-2"
            style={{ color: "#6c757d", fontWeight: "500", fontSize: "0.7rem" }}
          >
            ({totalDocs} docs)
          </div>
        </div>
      );

    } else if (tipo.value === TIPO_FILTRO_TESORERIA.ASIGNACIONES) {
      // Asignaciones
      const datos = resumen.asignaciones || [];
      const totalDocs = datos.reduce((sum, item) => sum + item.cantidad, 0);

      if (totalDocs === 0) {
        return (
          <div className="text-center" style={{ padding: "0.25rem 0" }}>
            <div className="font-bold mb-2" style={{ fontSize: "0.85rem" }}>
              {tipo.label}
            </div>
            <div className="text-xs" style={{ color: "#6c757d", fontSize: "0.7rem" }}>
              (0 docs)
            </div>
          </div>
        );
      }

      return (
        <div className="text-center" style={{ padding: "0.25rem 0" }}>
          <div className="font-bold mb-2" style={{ fontSize: "0.85rem" }}>
            {tipo.label}
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}
          >
            {datos.map((item, idx) => {
              const style = getMonedaTagStyle(item.moneda?.codigoSunat);
              return (
                <Tag
                  key={idx}
                  value={`${item.moneda?.simbolo} ${formatearNumero(item.total)}`}
                  style={{
                    ...style,
                    fontSize: "0.75rem",
                    fontWeight: "600",
                    padding: "0.3rem 0.6rem",
                    borderRadius: "6px",
                  }}
                />
              );
            })}
          </div>
          <div
            className="text-xs mt-2"
            style={{ color: "#6c757d", fontWeight: "500", fontSize: "0.7rem" }}
          >
            ({totalDocs} asig)
          </div>
        </div>
      );
    } else if (tipo.value === TIPO_FILTRO_TESORERIA.GASTOS_DIRECTOS) {
      // Gastos Directos
      const datos = resumen.gastosDirectos || [];
      const totalDocs = datos.reduce((sum, item) => sum + item.cantidad, 0);

      if (totalDocs === 0) {
        return (
          <div className="text-center" style={{ padding: "0.25rem 0" }}>
            <div className="font-bold mb-2" style={{ fontSize: "0.85rem" }}>
              {tipo.label}
            </div>
            <div className="text-xs" style={{ color: "#6c757d", fontSize: "0.7rem" }}>
              (0 docs)
            </div>
          </div>
        );
      }

      return (
        <div className="text-center" style={{ padding: "0.25rem 0" }}>
          <div className="font-bold mb-2" style={{ fontSize: "0.85rem" }}>
            {tipo.label}
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}
          >
            {datos.map((item, idx) => {
              const style = getMonedaTagStyle(item.moneda?.codigoSunat);
              return (
                <Tag
                  key={idx}
                  value={`${item.moneda?.simbolo} ${formatearNumero(item.total)}`}
                  style={{
                    ...style,
                    fontSize: "0.75rem",
                    fontWeight: "600",
                    padding: "0.3rem 0.6rem",
                    borderRadius: "6px",
                  }}
                />
              );
            })}
          </div>
          <div
            className="text-xs mt-2"
            style={{ color: "#6c757d", fontWeight: "500", fontSize: "0.7rem" }}
          >
            ({totalDocs} gastos)
          </div>
        </div>
      );

    }
  };

  // ELIMINADO: getVencimientoLabel - Ya no se usa, filtros de vencimiento movidos a Filtros Avanzados


  // 🆕 Función para obtener el label con datos del resumen para DEUDAS
  const getDeudasLabel = (tipo) => {
    if (!resumen || loading) {
      return (
        <div className="text-center">
          <div className="font-bold text-xs">{tipo.label}</div>
        </div>
      );
    }

    // Datos del resumen por botón (Personal, Tributarias y las dos secciones de Préstamos)
    const datos = {
      [TIPO_DEUDA_TESORERIA.DEUDAS_PERSONAL]: resumen.deudasPersonales,
      [TIPO_DEUDA_TESORERIA.DEUDAS_TRIBUTARIAS]: resumen.deudasTributarias,
      [TIPO_DEUDA_TESORERIA.PRESTAMOS_DESEMBOLSOS]: resumen.prestamosDesembolsos,
      [TIPO_DEUDA_TESORERIA.PRESTAMOS_CUOTAS]: resumen.prestamosCuotas,
    }[tipo.value];
    const unidadDocumentos = {
      [TIPO_DEUDA_TESORERIA.DEUDAS_PERSONAL]: "deudas",
      [TIPO_DEUDA_TESORERIA.DEUDAS_TRIBUTARIAS]: "tributos",
      [TIPO_DEUDA_TESORERIA.PRESTAMOS_DESEMBOLSOS]: "préstamos",
      [TIPO_DEUDA_TESORERIA.PRESTAMOS_CUOTAS]: "cuotas",
    }[tipo.value];

    // Los préstamos al personal no tienen totales en el resumen: el botón muestra solo su nombre
    if (tipo.value === TIPO_DEUDA_TESORERIA.PRESTAMOS_PERSONAL_DESEMBOLSOS || tipo.value === TIPO_DEUDA_TESORERIA.PRESTAMOS_PERSONAL_CUOTAS) {
      return (
        <div className="text-center">
          <div className="font-bold" style={{ fontSize: "0.75rem" }}>{tipo.label}</div>
        </div>
      );
    }

    if (!datos || datos.length === 0) {
      return (
        <div className="text-center" style={{ padding: "0.15rem 0" }}>
          <div className="font-bold mb-1" style={{ fontSize: "0.75rem" }}>
            {tipo.label}
          </div>
          <div className="text-xs" style={{ color: "#6c757d", fontSize: "0.65rem" }}>
            (0 docs)
          </div>
        </div>
      );
    }

    const totalDocs = datos.reduce((sum, item) => sum + item.cantidad, 0);

    return (
      <div className="text-center" style={{ padding: "0.15rem 0" }}>
        <div className="font-bold mb-1" style={{ fontSize: "0.75rem" }}>
          {tipo.label}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
          {datos.map((item, idx) => {
            const style = getMonedaTagStyle(item.moneda?.codigoSunat);
            return (
              <Tag
                key={idx}
                value={`${item.moneda?.simbolo} ${formatearNumero(item.total)}`}
                style={{
                  ...style,
                  fontSize: "0.7rem",
                  fontWeight: "600",
                  padding: "0.25rem 0.5rem",
                  borderRadius: "4px",
                }}
              />
            );
          })}
        </div>
        <div
          className="text-xs mt-1"
          style={{ color: "#6c757d", fontWeight: "500", fontSize: "0.65rem" }}
        >
          ({totalDocs} {unidadDocumentos})
        </div>
      </div>
    );
  };


  // Opciones de tipo con configuración de color
  // Opciones de tipo con configuración de color
  const tipoOptions = [
    {
      ...LABELS_TIPO_FILTRO[TIPO_FILTRO_TESORERIA.TODOS],
      value: TIPO_FILTRO_TESORERIA.TODOS,
    },
    {
      ...LABELS_TIPO_FILTRO[TIPO_FILTRO_TESORERIA.COBRAR],
      value: TIPO_FILTRO_TESORERIA.COBRAR,
    },
    {
      ...LABELS_TIPO_FILTRO[TIPO_FILTRO_TESORERIA.PAGAR],
      value: TIPO_FILTRO_TESORERIA.PAGAR,
    },
    {
      ...LABELS_TIPO_FILTRO[TIPO_FILTRO_TESORERIA.ASIGNACIONES],
      value: TIPO_FILTRO_TESORERIA.ASIGNACIONES,
    },
    {
      ...LABELS_TIPO_FILTRO[TIPO_FILTRO_TESORERIA.GASTOS_DIRECTOS],
      value: TIPO_FILTRO_TESORERIA.GASTOS_DIRECTOS,
    },
  ];


  // 🆕 Opciones de Deudas (Personal y Tributaria) y de Préstamos (desembolsos = ingreso, cuotas = egreso)
  const deudasOptions = [
    {
      ...LABELS_TIPO_DEUDA[TIPO_DEUDA_TESORERIA.DEUDAS_PERSONAL],
      value: TIPO_DEUDA_TESORERIA.DEUDAS_PERSONAL,
    },
    {
      ...LABELS_TIPO_DEUDA[TIPO_DEUDA_TESORERIA.DEUDAS_TRIBUTARIAS],
      value: TIPO_DEUDA_TESORERIA.DEUDAS_TRIBUTARIAS,
    },
    {
      ...LABELS_TIPO_DEUDA[TIPO_DEUDA_TESORERIA.PRESTAMOS_DESEMBOLSOS],
      value: TIPO_DEUDA_TESORERIA.PRESTAMOS_DESEMBOLSOS,
    },
    {
      ...LABELS_TIPO_DEUDA[TIPO_DEUDA_TESORERIA.PRESTAMOS_CUOTAS],
      value: TIPO_DEUDA_TESORERIA.PRESTAMOS_CUOTAS,
    },
  ];

  // Deudas Personal es un solo cajón con tres vistas: remuneraciones y beneficios, desembolsos de préstamos al personal y cuotas por cobrar.
  // Los desembolsos y las cuotas no tienen cajón propio: se eligen en la segunda fila que aparece al activar Deudas Personal.
  const subOpcionesDeudaPersonal = [
    { value: TIPO_DEUDA_TESORERIA.DEUDAS_PERSONAL, titulo: "Remuneraciones y beneficios", icon: "pi pi-users", severity: "help", datos: resumen?.deudasPersonales, unidad: "deudas", sentido: "SALE dinero: pago del neto" },
    { value: TIPO_DEUDA_TESORERIA.PRESTAMOS_PERSONAL_DESEMBOLSOS, titulo: "Desembolsos de préstamos", icon: "pi pi-user-minus", severity: "warning", datos: resumen?.prestamosPersonalDesembolsos, unidad: "préstamos", sentido: "SALE dinero: préstamos aprobados" },
    { value: TIPO_DEUDA_TESORERIA.PRESTAMOS_PERSONAL_CUOTAS, titulo: "Cuotas de préstamos", icon: "pi pi-user-plus", severity: "info", datos: resumen?.prestamosPersonalCuotas, unidad: "cuotas", sentido: "COBRO: cruce contra sueldo o banco" },
  ];
  const grupoDeudaPersonalActivo = subOpcionesDeudaPersonal.some((s) => s.value === filtros.tipoDeuda);

  const subOpcionLabel = (opcion) => {
    const datos = opcion.datos || [];
    const totalDocs = datos.reduce((suma, item) => suma + item.cantidad, 0);
    return (
      <div className="text-center" style={{ padding: "0.15rem 0" }}>
        <div className="font-bold mb-1" style={{ fontSize: "0.8rem" }}>{opcion.titulo}</div>
        {resumen && !loading && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.15rem", alignItems: "center" }}>
            {datos.map((item, idx) => (
              <Tag key={idx} value={`${item.moneda?.simbolo} ${formatearNumero(item.total)}`} style={{ ...getMonedaTagStyle(item.moneda?.codigoSunat), fontSize: "0.7rem", fontWeight: "600", padding: "0.2rem 0.5rem", borderRadius: "4px" }} />
            ))}
            <div style={{ color: "#6c757d", fontSize: "0.65rem" }}>({totalDocs} {opcion.unidad})</div>
          </div>
        )}
        <div style={{ color: "#6c757d", fontSize: "0.62rem", marginTop: 2 }}>{opcion.sentido}</div>
      </div>
    );
  };

  // 🆕 Opciones de Operaciones (Gasto Urgente ahora está dentro de Gastos Directos)
  const operacionesOptions = [
    {
      ...LABELS_TIPO_OPERACION[TIPO_OPERACION_TESORERIA.TRANSFERENCIA_INTERNA],
      value: TIPO_OPERACION_TESORERIA.TRANSFERENCIA_INTERNA,
    },
    {
      ...LABELS_TIPO_OPERACION[TIPO_OPERACION_TESORERIA.LETRAS_CAMBIO],
      value: TIPO_OPERACION_TESORERIA.LETRAS_CAMBIO,
    },
    {
      ...LABELS_TIPO_OPERACION[TIPO_OPERACION_TESORERIA.PRESTAMO_ENTIDAD],
      value: TIPO_OPERACION_TESORERIA.PRESTAMO_ENTIDAD,
    },
    {
      ...LABELS_TIPO_OPERACION[TIPO_OPERACION_TESORERIA.GASTOS_BANCARIOS],
      value: TIPO_OPERACION_TESORERIA.GASTOS_BANCARIOS,
    },
  ];
  // Función para manejar clic en operaciones
  const handleOperacionClick = (operacion) => {
    if (onOperacion) {
      onOperacion(operacion);
    }
  };

  // ELIMINADO: vencimientoOptions - Ya no se usa, filtros de vencimiento movidos a Filtros Avanzados

  return (
    <Card>
      {/* ========================================
          FILA 1: ATENCIONES
          ======================================== */}
      <div>
        <div
          style={{
            backgroundColor: "#e3f2fd",
            padding: "0.5rem 1rem",
            borderRadius: "6px",
          }}
        >
          <h3
            style={{
              margin: 0,
              fontSize: "0.95rem",
              fontWeight: "bold",
              color: "#1976d2",
            }}
          >
            📌 ATENCIONES
          </h3>
        </div>

        <div style={{ display: "flex", gap: 2, flexWrap: "nowrap" }}>
          {/* Botones de Tipo (Todos, Por Cobrar, Por Pagar) */}
          {tipoOptions.map((option) => {
            const seleccionado =
              filtros.tipoDeuda === TIPO_DEUDA_TESORERIA.NINGUNO &&
              filtros.tipo === option.value;
            return (
            <Button
              key={option.value || "todos"}
              icon={option.icon}
              severity={option.severity}
              outlined={!seleccionado}
              raised={seleccionado}
              onClick={() => {
                if (option.value === TIPO_FILTRO_TESORERIA.GASTOS_DIRECTOS) {
                  onGastosDirectosClick?.();
                } else {
                  onFiltroChange("tipo", option.value);
                }
              }}
              disabled={loading}
              style={{
                flex: "1 1 calc(12.5% - 8px)",
                minWidth: "90px",
                minHeight: "85px",
                padding: "0.4rem",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "0.75rem",
              }}
            >
              {getTipoLabel(option)}
            </Button>
            );
          })}
          {/* Botones de Deudas (Personal, Tributarias) */}
          {deudasOptions.map((option) => {
            // Deudas Personal queda marcado con cualquiera de sus tres vistas (remuneraciones, desembolsos o cuotas de préstamos)
            const seleccionado = option.value === TIPO_DEUDA_TESORERIA.DEUDAS_PERSONAL ? grupoDeudaPersonalActivo : filtros.tipoDeuda === option.value;
            return (
            <Button
              key={option.value}
              icon={option.icon}
              severity={option.severity}
              outlined={!seleccionado}
              raised={seleccionado}
              onClick={() => onFiltroChange("tipoDeuda", option.value)}
              disabled={loading}
              style={{
                flex: "1 1 calc(12.5% - 8px)",
                minWidth: "90px",
                minHeight: "85px",
                padding: "0.4rem",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "0.75rem",
              }}
            >
              {getDeudasLabel(option)}
            </Button>
            );
          })}
          {/* Los botones "Financ. Ingresos / Financ. Pagos" (próximamente) quedaron reemplazados por
              los botones de Préstamos (Desembolsos y Cuotas) de deudasOptions */}
        </div>

        {/* Segunda fila: vistas de Deudas Personal (remuneraciones, desembolsos y cuotas de préstamos al personal) */}
        {grupoDeudaPersonalActivo && (
          <div style={{ backgroundColor: "#f3e5f5", borderRadius: "6px", padding: "0.4rem 0.75rem", marginTop: "0.4rem" }}>
            <div style={{ fontSize: "0.75rem", fontWeight: "bold", color: "#7b1fa2", marginBottom: "0.3rem" }}>
              <i className="pi pi-users" style={{ marginRight: 6 }} />
              DEUDAS PERSONAL: elija qué desea atender
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {subOpcionesDeudaPersonal.map((opcion) => {
                const seleccionado = filtros.tipoDeuda === opcion.value;
                return (
                  <Button
                    key={opcion.value}
                    icon={opcion.icon}
                    severity={opcion.severity}
                    outlined={!seleccionado}
                    raised={seleccionado}
                    onClick={() => onFiltroChange("tipoDeuda", opcion.value)}
                    disabled={loading}
                    style={{ flex: "1 1 0", minWidth: "200px", minHeight: "85px", padding: "0.4rem", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontSize: "0.75rem" }}
                  >
                    {subOpcionLabel(opcion)}
                  </Button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ========================================
          FILA 2: OPERACIONES
          ======================================== */}
      <div
        style={{
          backgroundColor: "#fff3e0",
          padding: "0.5rem 1rem",
          borderRadius: "6px",
          marginBottom: "0.75rem",
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: "0.95rem",
            fontWeight: "bold",
            color: "#f57c00",
          }}
        >
          🔄 OPERACIONES
        </h3>
      </div>
      <div
        style={{
          alignItems: "end",
          display: "flex",
          gap: 10,
          flexDirection: window.innerWidth < 768 ? "column" : "row",
        }}
      >
          {/* Botones de Operaciones */}
          {operacionesOptions.map((option) => (
            <div key={option.value} style={{ flex: 1 }}>
              <Button
                icon={option.icon}
                severity={option.severity}
                outlined
                onClick={() => handleOperacionClick(option.value)}
                disabled={loading}
                tooltip={option.descripcion}
                tooltipOptions={{ position: "top" }}
                style={{
                  flex: "0 0 auto",
                  minWidth: "140px",
                  minHeight: "85px",
                  padding: "0.4rem",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "0.75rem",
                }}
              >
                <div className="text-center">
                  <div className="font-bold mb-1" style={{ fontSize: "0.75rem" }}>
                    {option.label}
                  </div>
                </div>
              </Button>
            </div>
          ))}

          {/* Revertir una operación ya realizada */}
          {onRevertirOperacion && permisos?.puedeCrear && (
            <div style={{ flex: 1 }}>
              <Button
                icon="pi pi-undo"
                severity="danger"
                outlined
                onClick={onRevertirOperacion}
                disabled={loading}
                tooltip="Deshacer una operación ya realizada (pagos, cobros, transferencias, entregas, préstamos)"
                tooltipOptions={{ position: "top" }}
                style={{
                  flex: "0 0 auto",
                  minWidth: "140px",
                  minHeight: "85px",
                  padding: "0.4rem",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "0.75rem",
                }}
              >
                <div className="text-center">
                  <div className="font-bold mb-1" style={{ fontSize: "0.75rem" }}>
                    Revertir Operación
                  </div>
                </div>
              </Button>
            </div>
          )}

          {/* Filtros Avanzados - ocupa el espacio restante */}
            <div style={{ flex: 3 }}>
            <BotonFiltrosAvanzados
              filtros={filtros}
              opciones={opcionesFiltros}
              onOpenDialog={onOpenFiltrosDialog}
            />
          </div>

      </div>
    </Card>
  );
};

export default PendientesHeader;