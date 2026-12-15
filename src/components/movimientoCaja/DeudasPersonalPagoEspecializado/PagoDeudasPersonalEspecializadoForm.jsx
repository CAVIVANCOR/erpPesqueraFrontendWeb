import React, { useState, useEffect, useMemo, useRef } from "react";
import ConfirmarSinFondosDialog from "../../common/ConfirmarSinFondosDialog";
import { obtenerAvisoSinFondos } from "../../../utils/avisoSinFondos";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { Button } from "primereact/button";
import { Panel } from "primereact/panel";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Divider } from "primereact/divider";
import { Tag } from "primereact/tag";
import { formatearNumero, formatearFecha } from "../../../utils/utils";
import { consultarTipoCambioSunat } from "../../../api/consultaExterna";
import { actualizarUrlVoucherIndividual } from "../../../api/tesoreria/transferencias";
import { sincronizarAdjuntosPagoDeudaPersonal } from "../../../api/tesoreria/pagoDeudaPersonal";
import { useAuthStore } from "../../../shared/stores/useAuthStore";
import CuentaCorrienteSelector from "../../common/CuentaCorrienteSelector";
import TipoMovimientoSelector from "../../common/TipoMovimientoSelector";
import EntidadComercialSelector from "../../common/EntidadComercialSelector";
import { generarYSubirVoucherIndividual } from "../utils/VoucherIndividualMovimientoPDF";
import { generarYSubirVoucherConsolidado } from "./VoucherConsolidadoPagoDeudasPersonalPDF";
import ConfirmacionPagoDeudasPersonalDialog from "./ConfirmacionPagoDeudasPersonalDialog";
import AprobacionGerenteDialog from "../../common/AprobacionGerenteDialog";

/**
 * ════════════════════════════════════════════════════════════════════════════
 * PAGO MÚLTIPLE (ESPECIALIZADO) DE DEUDAS CON PERSONAL
 * ════════════════════════════════════════════════════════════════════════════
 *
 * Replica la estructura de EntregarFondosForm (secciones, validaciones, tipo de
 * cambio, vouchers y confirmación) con estas diferencias:
 *   - Paga N deudas (de una o varias personas) con UN solo egreso.
 *   - El usuario puede desmarcar ítems aquí; el footer suma solo los marcados.
 *   - El monto puede ser total o parcial: se reparte proporcionalmente al saldo
 *     (método del mayor resto, igual que el backend) y se muestra como vista previa.
 *   - Entidad destino SIEMPRE obligatoria: con una sola persona se preselecciona
 *     Personal.enlaceEntidadComercialId (si no lo tiene, no se preselecciona nada);
 *     con varias personas (p. ej. AFP) la elige el usuario.
 *   - La operación (FISCAL/GERENCIAL) no se elige: la define la propia deuda.
 */

// Tipo de movimiento SUELDOS: valor por defecto sugerido, buscado por su función en el sistema (nunca por id).
// El selector muestra todos los tipos, igual que el resto de implementaciones.
const ROL_TIPO_MOVIMIENTO_SUELDOS = "REMUN_SUELDOS";

const MESES = [
  "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
  "JULIO", "AGOSTO", "SETIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE",
];

const aCentimos = (valor) => BigInt(Math.round(Number(valor || 0) * 100));

/**
 * Reparto proporcional al saldo en céntimos (método del mayor resto).
 * Debe mantenerse idéntico al del backend (pagoDeudaPersonalMultiple.service.js).
 */
const repartirProporcional = (saldosCent, totalCent) => {
  const sumaSaldos = saldosCent.reduce((acc, s) => acc + s, 0n);
  if (sumaSaldos === 0n) return saldosCent.map(() => 0n);

  const partes = saldosCent.map((s) => (totalCent * s) / sumaSaldos);
  const restos = saldosCent.map((s) => (totalCent * s) % sumaSaldos);

  let faltante = totalCent - partes.reduce((acc, p) => acc + p, 0n);
  const orden = restos
    .map((resto, indice) => ({ resto, indice }))
    .sort((a, b) => (a.resto === b.resto ? a.indice - b.indice : a.resto > b.resto ? -1 : 1));

  for (const { indice } of orden) {
    if (faltante <= 0n) break;
    partes[indice] += 1n;
    faltante -= 1n;
  }
  return partes;
};

// Tope del ajuste por redondeo (mismo valor que valida el servidor)
const AJUSTE_REDONDEO_MAXIMO = 1;
// Conceptos sin deuda (bonificaciones): cuenta 621104 y monto desde el cual se pide la clave del Gerente General (mismo valor que valida el servidor)
const LIMITE_APROBACION_OTROS_CONCEPTOS = 100;
// Columna de la fila de montos: rótulo arriba y control debajo, para que todos queden alineados
const COLUMNA_MONTOS = { display: "flex", flexDirection: "column", gap: 4 };

const PagoDeudasPersonalEspecializadoForm = ({
  deudas = [],
  cuentasCorrientes = [],
  mediosPago = [],
  tiposMovimiento = [],
  empresas = [],
  onSubmit,
  onCancel,
  loading = false,
  toast,
}) => {
  const usuario = useAuthStore((state) => state.usuario);
  const ultimaConsultaTC = useRef(null);

  // Ítems marcados para pagar (parten con todos los que llegan de la tabla de pendientes)
  const [seleccionados, setSeleccionados] = useState(deudas);
  // Trabajadores con sus rubros desplegados (por defecto plegados: la cajera ve una línea por trabajador con su neto)
  const [trabajadoresExpandidos, setTrabajadoresExpandidos] = useState(null);

  // Datos del pago (mismos nombres y semántica que EntregarFondosForm)
  const [fechaPago, setFechaPago] = useState(new Date());
  const [numeroOperacion, setNumeroOperacion] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [cuentaOrigenId, setCuentaOrigenId] = useState(null);
  const [monedaOrigenSelector, setMonedaOrigenSelector] = useState(null);
  const [medioPagoId, setMedioPagoId] = useState(null);
  const [numeroCheque, setNumeroCheque] = useState("");
  const [itf, setItf] = useState(0);
  const [comision, setComision] = useState(0);
  // Diferencia de céntimos entre lo que sale del banco y las deudas: + paga de más (gasto), - paga de menos (ingreso)
  const [ajusteRedondeo, setAjusteRedondeo] = useState(0);
  // Conceptos sin deuda que se pagan junto con las deudas (bonificaciones): { personalId, monto, motivo }
  const [otrosConceptos, setOtrosConceptos] = useState([]);
  const [aprobacionVisible, setAprobacionVisible] = useState(false);
  const [bloqueoEntidadVisible, setBloqueoEntidadVisible] = useState(false);
  const [tipoCambio, setTipoCambio] = useState(1);
  const [montoPago, setMontoPago] = useState(0);
  // Montos escritos a mano por deuda ({ [id de la fila]: monto }); null = reparto proporcional al saldo
  const [montosManuales, setMontosManuales] = useState(null);
  // Total que el usuario está escribiendo en "Monto a Pagar" y aún no confirma (null = ninguno);
  // sirve solo para mostrar el reparto proporcional en vivo en la tabla
  const [montoEscrito, setMontoEscrito] = useState(null);
  const [tipoMovimientoId, setTipoMovimientoId] = useState(null);
  const [entidadDestinoId, setEntidadDestinoId] = useState(null);

  // Evitan pisar lo que el usuario ya escribió/eligió al cambiar la selección
  const montoEditado = useRef(false);
  const glosaEditada = useRef(false);
  const entidadElegidaPorUsuario = useRef(false);

  const [procesando, setProcesando] = useState(false);
  const [showConfirmacion, setShowConfirmacion] = useState(false);
  const [resultadoPago, setResultadoPago] = useState(null);

  const cargando = loading || procesando;

  // ════════════════════════════════════════════════════════════
  // DATOS DERIVADOS DE LA SELECCIÓN
  // ════════════════════════════════════════════════════════════
  const base = seleccionados[0] || deudas[0] || null;
  const empresaId = base?.empresa?.id;
  const monedaDeuda = base?.moneda;
  const esMonedaNacional = monedaDeuda?.codigoSunat === "PEN";
  const simbolo = monedaDeuda?.simbolo || "";
  const esGerencial = Boolean(base?.esGerencial);

  // El backend exige misma empresa, moneda y tipo de libro: se valida también aquí
  const errorLote = useMemo(() => {
    if (seleccionados.length === 0) return null;
    const distintos = (fn) => new Set(seleccionados.map(fn)).size > 1;
    if (distintos((d) => Number(d.empresa?.id))) return "Las deudas deben ser de la misma empresa";
    if (distintos((d) => Number(d.moneda?.id))) return "Las deudas deben estar en la misma moneda";
    if (distintos((d) => Boolean(d.esGerencial))) {
      return "No se pueden mezclar deudas gerenciales con deudas formales en un mismo pago";
    }
    return null;
  }, [seleccionados]);

  const totalSaldos = useMemo(
    () => seleccionados.reduce((acc, d) => acc + Number(d.saldoPendiente || 0), 0),
    [seleccionados],
  );

  // Vista previa del reparto proporcional por ítem marcado
  const montoPorDeuda = useMemo(() => {
    if (seleccionados.length === 0) return {};
    const saldosCent = seleccionados.map((d) => aCentimos(d.saldoPendiente));
    const sumaCent = saldosCent.reduce((acc, s) => acc + s, 0n);
    // Mientras el usuario escribe el total se usa ese valor (vista previa en vivo)
    const totalCent = aCentimos(montoEscrito ?? montoPago);
    if (totalCent <= 0n || totalCent > sumaCent) return {};
    const partes = repartirProporcional(saldosCent, totalCent);
    const mapa = {};
    seleccionados.forEach((d, i) => {
      mapa[d.id] = Number(partes[i]) / 100;
    });
    return mapa;
  }, [seleccionados, montoPago, montoEscrito]);

  // Monto que se pagará por cada deuda marcada: el escrito a mano (acotado al saldo) o el proporcional
  const montoEfectivoPorDeuda = useMemo(() => {
    if (!montosManuales || montoEscrito !== null) return montoPorDeuda;
    const mapa = {};
    seleccionados.forEach((d) => {
      mapa[d.id] = Math.min(Number(montosManuales[d.id] || 0), Number(d.saldoPendiente || 0));
    });
    return mapa;
  }, [montosManuales, montoPorDeuda, seleccionados, montoEscrito]);

  // Una fila por trabajador: cada rubro (sueldos, asignación familiar, movilidad...) es una deuda distinta por su cuenta contable, pero quien paga solo necesita
  // ver el neto de cada trabajador. Marcar al trabajador marca todos sus rubros; el detalle desplegable permite marcar o editar cada rubro por separado.
  const claveTrabajador = (d) => String(d.personal?.id ?? d.personal?.nombreCompleto ?? d.id);
  const trabajadores = useMemo(() => {
    const mapa = new Map();
    deudas.forEach((d) => {
      const clave = claveTrabajador(d);
      if (!mapa.has(clave)) mapa.set(clave, { clave, personal: d.personal, deudas: [] });
      mapa.get(clave).deudas.push(d);
    });
    return [...mapa.values()];
  }, [deudas]);
  const trabajadoresMarcados = useMemo(() => {
    const ids = new Set(seleccionados.map((d) => d.id));
    return trabajadores.filter((t) => t.deudas.every((d) => ids.has(d.id)));
  }, [trabajadores, seleccionados]);

  const personas = useMemo(() => {
    const mapa = new Map();
    seleccionados.forEach((d) => {
      if (d.personal?.id) mapa.set(Number(d.personal.id), d.personal);
    });
    return [...mapa.values()];
  }, [seleccionados]);

  const unaSolaPersona = personas.length === 1;
  // PAGO DIRECTO A LOS TRABAJADORES (sin entidad destino elegida): cada trabajador debe tener su entidad comercial enlazada en Personal; si falta alguna,
  // la operación no se permite y se explica en un diálogo. Si se elige una entidad (p. ej. la AFP) no se exige.
  const trabajadoresSinEntidad = !entidadDestinoId ? personas.filter((p) => !p.enlaceEntidadComercialId) : [];
  const enlaceUnicaPersona = unaSolaPersona ? personas[0].enlaceEntidadComercialId : null;

  const cuentaOrigen =
    cuentasCorrientes.find((c) => Number(c.id) === Number(cuentaOrigenId)) || null;

  const esCheque = useMemo(() => {
    if (!medioPagoId || !mediosPago.length) return false;
    const medioPago = mediosPago.find((m) => Number(m.id) === Number(medioPagoId));
    return medioPago?.nombre?.toUpperCase().includes("CHEQUE") || false;
  }, [medioPagoId, mediosPago]);

  const totalOtros = otrosConceptos.reduce((acc, o) => acc + Number(o.monto || 0), 0);
  const requiereAprobacion = totalOtros >= LIMITE_APROBACION_OTROS_CONCEPTOS;
  const totalDebitado = Number(montoPago || 0) + Number(ajusteRedondeo || 0) + totalOtros + Number(itf || 0) + Number(comision || 0);

  // ════════════════════════════════════════════════════════════
  // EFECTOS
  // ════════════════════════════════════════════════════════════
  // Si la tabla de pendientes cambia de selección, el formulario parte de ella
  useEffect(() => {
    setSeleccionados(deudas);
  }, [deudas]);

  // Al marcar o desmarcar deudas se descartan los montos manuales: el reparto vuelve a ser proporcional
  useEffect(() => {
    setMontosManuales(null);
  }, [seleccionados]);

  // Monto por defecto = total de lo marcado (pago total). Un pago parcial escrito por el usuario
  // se conserva solo mientras siga siendo válido (mayor a cero y sin superar lo marcado); si no,
  // vuelve al total. Así, tras desmarcar y volver a marcar deudas, el monto nunca queda en cero.
  useEffect(() => {
    setMontoPago((prev) => {
      const actual = Number(prev || 0);
      if (montoEditado.current && actual > 0 && aCentimos(actual) <= aCentimos(totalSaldos)) {
        return actual;
      }
      montoEditado.current = false;
      return totalSaldos;
    });
  }, [totalSaldos]);

  // Tipo de movimiento por defecto: SUELDOS, solo si existe en el catálogo cargado
  useEffect(() => {
    if (tipoMovimientoId) return;
    const sueldos = tiposMovimiento.find((t) => t.codigoSistema === ROL_TIPO_MOVIMIENTO_SUELDOS);
    if (sueldos) setTipoMovimientoId(Number(sueldos.id));
  }, [tiposMovimiento]);

  // Glosa automática (misma regla que el backend) mientras el usuario no la edite
  useEffect(() => {
    if (glosaEditada.current || seleccionados.length === 0) return;
    const tipos = [...new Set(seleccionados.map((d) => d.tipoDeuda?.nombre?.toUpperCase()).filter(Boolean))];
    const meses = [
      ...new Set(
        seleccionados.map((d) => MESES[new Date(d.fechaEmision).getUTCMonth()]).filter(Boolean),
      ),
    ];
    setDescripcion(`PAGO DE ${tipos.join(" / ")} MES DE ${meses.join(" / ")}`);
  }, [seleccionados]);

  // Entidad destino: con UNA persona se preselecciona su entidad enlazada (si la tiene);
  // con varias no se preselecciona nada. Nunca se pisa una elección manual del usuario.
  useEffect(() => {
    if (entidadElegidaPorUsuario.current) return;
    setEntidadDestinoId(enlaceUnicaPersona ? Number(enlaceUnicaPersona) : null);
  }, [enlaceUnicaPersona, personas.length]);

  // Tipo de cambio SUNAT: solo si las deudas no son en soles.
  // Se usa TC de venta (sell_price) porque alimenta el asiento (igual que EntregarFondosForm).
  useEffect(() => {
    const consultarTipoCambio = async () => {
      if (!fechaPago || !monedaDeuda) return;

      const year = fechaPago.getFullYear();
      const month = String(fechaPago.getMonth() + 1).padStart(2, "0");
      const day = String(fechaPago.getDate()).padStart(2, "0");
      const fechaISO = `${year}-${month}-${day}`;

      if (ultimaConsultaTC.current === fechaISO) return;

      try {
        const tipoCambioData = await consultarTipoCambioSunat({ date: fechaISO });
        if (tipoCambioData && tipoCambioData.sell_price) {
          const tc = parseFloat(tipoCambioData.sell_price);
          setTipoCambio(tc);
          ultimaConsultaTC.current = fechaISO;
          toast?.current?.show({
            severity: "success",
            summary: "✅ Tipo de Cambio Actualizado",
            detail: `TC SUNAT ${fechaISO}: ${tc.toFixed(4)} (Venta)`,
            life: 3000,
          });
        }
      } catch (error) {
        console.error("Error al consultar tipo de cambio:", error);
        toast?.current?.show({
          severity: "error",
          summary: "Error",
          detail: "No se pudo obtener el tipo de cambio de SUNAT",
          life: 4000,
        });
      }
    };

    consultarTipoCambio();
  }, [fechaPago, esMonedaNacional, monedaDeuda?.id]);

  // ════════════════════════════════════════════════════════════
  // VALIDACIONES (mismos criterios que EntregarFondosForm)
  // ════════════════════════════════════════════════════════════
  const [avisoSinFondos, setAvisoSinFondos] = useState(null);
  const sinFondosConfirmadoRef = useRef(false);

  const validarFormulario = () => {
    const mostrarError = (detail) => {
      toast?.current?.show({ severity: "error", summary: "Error", detail, life: 3000 });
      return false;
    };

    if (seleccionados.length === 0) return mostrarError("Debe marcar al menos una deuda a pagar");
    if (errorLote) return mostrarError(errorLote);
    if (!fechaPago) return mostrarError("Debe ingresar la fecha de la operación");
    if (!descripcion || descripcion.trim() === "") {
      return mostrarError("Debe ingresar la glosa de la operación");
    }
    if (!numeroOperacion || numeroOperacion.trim() === "") {
      return mostrarError("Debe ingresar el número de operación");
    }
    if (trabajadoresSinEntidad.length > 0) {
      setBloqueoEntidadVisible(true);
      return false;
    }
    if (!cuentaOrigenId) return mostrarError("Debe seleccionar la cuenta de origen");
    if (!montoPago || montoPago <= 0) return mostrarError("El monto a pagar debe ser mayor a cero");
    if (aCentimos(montoPago) > aCentimos(totalSaldos)) {
      return mostrarError(
        `El monto a pagar no puede superar la suma de saldos (${simbolo} ${formatearNumero(totalSaldos)})`,
      );
    }
    if (Math.abs(Number(ajusteRedondeo || 0)) > AJUSTE_REDONDEO_MAXIMO) {
      return mostrarError(`El ajuste por redondeo es una diferencia de céntimos: máximo ${AJUSTE_REDONDEO_MAXIMO.toFixed(2)} en más o en menos`);
    }
    if (Number(montoPago) + Number(ajusteRedondeo || 0) <= 0) return mostrarError("El monto que sale del banco (pago más ajuste por redondeo) debe ser mayor a cero");
    for (const [i, o] of otrosConceptos.entries()) {
      if (!o.personalId) return mostrarError(`Concepto sin deuda ${i + 1}: seleccione el trabajador`);
      if (!(Number(o.monto) > 0)) return mostrarError(`Concepto sin deuda ${i + 1}: ingrese el monto`);
      if (!String(o.motivo || "").trim()) return mostrarError(`Concepto sin deuda ${i + 1}: ingrese el motivo (por ejemplo "Bonificación extraordinaria enero")`);
    }
    if (!medioPagoId) return mostrarError("Debe seleccionar el medio de pago");
    if (esCheque && (!numeroCheque || numeroCheque.trim() === "")) {
      return mostrarError("Debe ingresar el número de cheque");
    }
    if (!tipoMovimientoId) return mostrarError("Debe seleccionar el tipo de movimiento");
    if (monedaOrigenSelector && Number(monedaOrigenSelector.id) !== Number(monedaDeuda?.id)) {
      return mostrarError("La moneda de la cuenta no coincide con la de las deudas");
    }
    if (!(Number(tipoCambio) > 0)) {
      return mostrarError("Debe ingresar un tipo de cambio válido");
    }

    return true;
  };

  // Vouchers individuales (egreso, ITF y comisión), mismo mecanismo que EntregarFondosForm,
  // más el voucher consolidado de toda la operación (se guarda en el primer pago y se copia
  // a los demás). Un fallo aquí no interrumpe el flujo: la operación ya está registrada.
  const generarVouchers = async (resultado) => {
    try {
      const movimientos = resultado.movimientos;

      for (const clave of ["egreso", "itfOrigen", "comisionOrigen"]) {
        const movimiento = movimientos[clave];
        if (!movimiento) continue;

        try {
          const empresaMovimiento = empresas.find(
            (e) => Number(e.id) === Number(movimiento.empresaId),
          );
          // El egreso lleva el ajuste por redondeo para que su voucher explique la diferencia con las deudas
          const ajusteRedondeoVoucher = Number(resultado.resumen?.ajusteRedondeo || 0);
          const otrosVoucher = Number(resultado.resumen?.totalOtrosConceptos || 0);
          const movimientoVoucher =
            clave === "egreso" && (ajusteRedondeoVoucher !== 0 || otrosVoucher > 0)
              ? { ...movimiento, ajusteRedondeo: ajusteRedondeoVoucher, totalOtrosConceptos: otrosVoucher, montoDeudasCanceladas: resultado.resumen.montoPagado }
              : movimiento;
          const voucher = await generarYSubirVoucherIndividual(
            movimientoVoucher,
            null,
            empresaMovimiento,
            null,
            usuario,
          );

          if (voucher.success && voucher.urlPdf && voucher.urlPdf.trim() !== "") {
            await actualizarUrlVoucherIndividual(movimiento.id, voucher.urlPdf);
            movimientos[clave].urlOperacionIndividualOperacionCaja = voucher.urlPdf;
          }
        } catch (error) {
          console.error(`❌ Error voucher ${clave}:`, error);
        }
      }

      // Voucher consolidado: al subirlo, el backend guarda su URL en el primer pago de la
      // operación y luego se copia a los demás pagos para que todos muestren el mismo archivo
      try {
        const empresaPago = empresas.find(
          (e) => Number(e.id) === Number(movimientos.egreso?.empresaId),
        );
        const consolidado = await generarYSubirVoucherConsolidado(
          {
            correlativo: resultado.correlativo,
            fechaPago,
            numeroOperacion,
            descripcion,
            tipoCambio: Number(tipoCambio),
            esGerencial,
            numeroCheque,
          },
          resultado,
          empresaPago,
          usuario,
        );
        if (consolidado.success) {
          resultado.urlVoucherConsolidado = consolidado.urlPdf;
          await sincronizarAdjuntosPagoDeudaPersonal(consolidado.pagoId);
        } else {
          console.error("❌ Error voucher consolidado:", consolidado.error);
        }
      } catch (error) {
        console.error("❌ Error voucher consolidado:", error);
      }
    } catch (error) {
      console.error("❌ Error al generar vouchers:", error);
      toast?.current?.show({
        severity: "warn",
        summary: "Advertencia",
        detail: "El pago se procesó pero hubo un error al generar algunos vouchers",
        life: 5000,
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validarFormulario()) return;

    // Sin fondos: no se bloquea, pero se pide confirmación antes de procesar (saldo real de la cuenta elegida)
    if (!sinFondosConfirmadoRef.current) {
      const aviso = await obtenerAvisoSinFondos({ cuentaCorrienteId: cuentaOrigenId, totalRequerido: totalDebitado, simbolo });
      if (aviso) {
        setAvisoSinFondos(aviso);
        return;
      }
    }
    sinFondosConfirmadoRef.current = false;

    // Conceptos sin deuda por S/ 100 o más: antes de registrar se pide la clave del Gerente General
    if (requiereAprobacion) {
      setAprobacionVisible(true);
      return;
    }
    await ejecutarPago();
  };

  // Registra el pago. Con la clave del gerente (conceptos sin deuda desde S/ 100) relanza el error para que lo muestre el diálogo de aprobación
  const ejecutarPago = async (claveGerente = null) => {
    setProcesando(true);
    try {
      // El hook usePagarDeudasPersonalMultiple ejecuta el servicio y ya muestra los errores
      let descripcionFinal = descripcion.trim();
      if (numeroCheque) descripcionFinal += ` N° CHEQUE: ${numeroCheque}`;

      const resultado = await onSubmit({
        deudaIds: seleccionados.map((d) => Number(d.origenId)),
        montoPago: Number(montoPago),
        // Solo con montos escritos a mano; sin esto el backend reparte proporcionalmente al saldo
        ...(montosManuales && {
          montosPorDeuda: seleccionados.map((d) => ({
            deudaId: Number(d.origenId),
            monto: Number(montoEfectivoPorDeuda[d.id] || 0),
          })),
        }),
        fechaPago: fechaPago.toISOString(),
        cuentaCorrienteOrigenId: Number(cuentaOrigenId),
        medioPagoId: Number(medioPagoId),
        tipoMovimientoId: Number(tipoMovimientoId),
        // Sin entidad elegida el servidor usa la de cada trabajador (pago masivo: el encabezado queda sin entidad)
        entidadComercialId: entidadDestinoId ? Number(entidadDestinoId) : undefined,
        numeroOperacion,
        descripcion: descripcionFinal,
        itf: Number(itf || 0),
        comision: Number(comision || 0),
        ajusteRedondeo: Number(ajusteRedondeo || 0),
        ...(otrosConceptos.length > 0 && {
          otrosConceptos: otrosConceptos.map((o) => ({ personalId: Number(o.personalId), monto: Number(o.monto), motivo: String(o.motivo).trim() })),
          claveGerente: claveGerente || undefined,
        }),
        tipoCambio: Number(tipoCambio),
      });

      if (resultado?.data) {
        await generarVouchers(resultado.data);
        setResultadoPago(resultado.data);
        setShowConfirmacion(true);
      }
    } catch (error) {
      console.error("Error en handleSubmit:", error);
      if (claveGerente) throw error;
    } finally {
      setProcesando(false);
    }
  };

  // ════════════════════════════════════════════════════════════
  // TEMPLATES DE LA TABLA DE ÍTEMS
  // ════════════════════════════════════════════════════════════
  const estaMarcado = (row) => seleccionados.some((s) => s.id === row.id);

  // El usuario escribe el monto de una deuda: se parte del reparto vigente y solo cambia esa fila;
  // el monto total pasa a ser la suma de los montos por deuda
  const handleMontoFila = (row, valor) => {
    const base = {};
    seleccionados.forEach((d) => {
      base[d.id] = Number(montoEfectivoPorDeuda[d.id] || 0);
    });
    base[row.id] = Math.min(Number(valor || 0), Number(row.saldoPendiente || 0));
    const totalCent = seleccionados.reduce((acc, d) => acc + aCentimos(base[d.id]), 0n);
    montoEditado.current = true;
    setMontosManuales(base);
    setMontoPago(Number(totalCent) / 100);
  };

  const volverARepartoProporcional = () => {
    setMontosManuales(null);
    montoEditado.current = false;
    setMontoPago(totalSaldos);
  };

  const saldoTemplate = (row) => (
    <div className="text-right">
      {row.moneda?.simbolo} {formatearNumero(row.saldoPendiente)}
    </div>
  );

  const aPagarTemplate = (row) => {
    if (!estaMarcado(row)) return <div className="text-right text-500">—</div>;
    return (
      <InputNumber
        value={montoEfectivoPorDeuda[row.id] || 0}
        onValueChange={(e) => {
          // Solo la edición del usuario cambia el reparto (PrimeReact también emite ajustes internos);
          // si el valor no cambió (p. ej. al pasar el foco por la celda) no se toca nada
          if (!e.originalEvent) return;
          const nuevo = Number(e.value ?? 0);
          if (aCentimos(nuevo) === aCentimos(montoEfectivoPorDeuda[row.id] || 0)) return;
          handleMontoFila(row, nuevo);
        }}
        mode="decimal"
        minFractionDigits={2}
        maxFractionDigits={2}
        min={0}
        max={Number(row.saldoPendiente || 0)}
        disabled={cargando}
        inputClassName="text-right font-bold"
        inputStyle={{ color: "#2e7d32", width: "100%" }}
        style={{ width: "100%" }}
      />
    );
  };

  const quedaTemplate = (row) => {
    if (!estaMarcado(row)) return <div className="text-right text-500">—</div>;
    const resta = Number(row.saldoPendiente || 0) - Number(montoEfectivoPorDeuda[row.id] || 0);
    return (
      <div className="text-right">
        {row.moneda?.simbolo} {formatearNumero(resta)}
      </div>
    );
  };

  const totalAPagar = Object.values(montoEfectivoPorDeuda).reduce((acc, m) => acc + m, 0);

  // Casilla del trabajador: marca o desmarca todos sus rubros; los trabajadores con marcado parcial (desde el detalle) no cambian si no se tocan
  const cambiarMarcadosPorTrabajador = (nuevos) => {
    const marcadosAhora = new Set(nuevos.map((t) => t.clave));
    const marcadosAntes = new Set(trabajadoresMarcados.map((t) => t.clave));
    const idsActuales = new Set(seleccionados.map((d) => d.id));
    setSeleccionados(
      deudas.filter((d) => {
        const clave = claveTrabajador(d);
        if (marcadosAhora.has(clave)) return true;
        if (marcadosAntes.has(clave)) return false;
        return idsActuales.has(d.id);
      }),
    );
  };
  // Casillas de los rubros de un trabajador (detalle desplegado)
  const cambiarMarcadosDeTrabajador = (trabajador, nuevas) => {
    const propias = new Set(nuevas.map((d) => d.id));
    const ajenas = new Set(seleccionados.filter((d) => claveTrabajador(d) !== trabajador.clave).map((d) => d.id));
    setSeleccionados(deudas.filter((d) => propias.has(d.id) || ajenas.has(d.id)));
  };
  const simboloDe = (trabajador) => trabajador.deudas[0]?.moneda?.simbolo;
  const saldoDeTrabajador = (trabajador) => trabajador.deudas.reduce((acc, d) => acc + Number(d.saldoPendiente || 0), 0);
  const aPagarDeTrabajador = (trabajador) => trabajador.deudas.filter(estaMarcado).reduce((acc, d) => acc + Number(montoEfectivoPorDeuda[d.id] || 0), 0);

  return (
    <>
      <form onSubmit={handleSubmit} className="p-fluid">
        {/* SECCIÓN 1: Deudas a pagar (con casillas; el footer suma solo las marcadas) */}
        <Panel header="📋 Deudas a Pagar" className="mb-3">
          <DataTable
            value={trabajadores}
            selection={trabajadoresMarcados}
            onSelectionChange={(e) => cambiarMarcadosPorTrabajador(e.value)}
            dataKey="clave"
            expandedRows={trabajadoresExpandidos}
            onRowToggle={(e) => setTrabajadoresExpandidos(e.data)}
            rowExpansionTemplate={(trabajador) => (
              <DataTable
                value={trabajador.deudas}
                selection={seleccionados.filter((d) => claveTrabajador(d) === trabajador.clave)}
                onSelectionChange={(e) => cambiarMarcadosDeTrabajador(trabajador, e.value)}
                dataKey="id"
                cellMemo={false}
                size="small"
                showGridlines
              >
                <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} />
                <Column header="Rubro (Tipo de Deuda)" body={(row) => row.tipoDeuda?.nombre} />
                <Column header="F. Emisión" body={(row) => formatearFecha(row.fechaEmision)} />
                <Column header="F. Vencimiento" body={(row) => formatearFecha(row.fechaVencimiento)} />
                <Column
                  header="S. Inicial"
                  body={(row) => <Tag value={row.esSaldoInicial ? "SI" : "NO"} severity={row.esSaldoInicial ? "warning" : "secondary"} />}
                  style={{ textAlign: "center" }}
                />
                <Column header="Saldo Pendiente" body={saldoTemplate} />
                <Column header={`A Pagar (${simbolo})`} body={aPagarTemplate} style={{ minWidth: "10rem" }} />
                <Column header="Queda" body={quedaTemplate} />
              </DataTable>
            )}
            // Las columnas "A Pagar" y "Queda" dependen del monto escrito abajo (no de la fila):
            // sin esto PrimeReact memoriza las celdas y no las vuelve a calcular al cambiar el monto
            cellMemo={false}
            emptyMessage="No hay deudas para pagar"
            size="small"
            stripedRows
            showGridlines
          >
            <Column expander style={{ width: "3rem" }} />
            <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} footer="" />
            <Column
              header="Personal"
              body={(trabajador) => {
                const marcadas = trabajador.deudas.filter(estaMarcado).length;
                return (
                  <span>
                    <span className="font-bold">{trabajador.personal?.nombreCompleto}</span>
                    {marcadas > 0 && marcadas < trabajador.deudas.length && <Tag severity="warning" value={`${marcadas} de ${trabajador.deudas.length} rubros`} className="ml-2" />}
                  </span>
                );
              }}
              footer={`${trabajadoresMarcados.length} de ${trabajadores.length} trabajador(es) marcado(s)`}
            />
            <Column
              header="Neto Pendiente"
              body={(trabajador) => (
                <div className="text-right">
                  {simboloDe(trabajador)} {formatearNumero(saldoDeTrabajador(trabajador))}
                </div>
              )}
              footer={
                <div className="text-right">
                  {simbolo} {formatearNumero(totalSaldos)}
                </div>
              }
            />
            <Column
              header={`Neto a Pagar (${simbolo})`}
              body={(trabajador) => (
                <div className="text-right font-bold" style={{ color: "#2e7d32" }}>
                  {aPagarDeTrabajador(trabajador) > 0 ? `${simboloDe(trabajador)} ${formatearNumero(aPagarDeTrabajador(trabajador))}` : "—"}
                </div>
              )}
              footer={
                <div className="text-right" style={{ color: "#2e7d32" }}>
                  {simbolo} {formatearNumero(totalAPagar)}
                </div>
              }
            />
          </DataTable>
          {errorLote && <small className="p-error block mt-2">{errorLote}</small>}
          <small className="p-text-secondary block mt-2">
            Marque o desmarque las deudas que se pagarán. Puede escribir el monto de cada deuda en
            "A Pagar"; si escribe el monto total abajo, se reparte proporcionalmente al saldo de
            cada deuda marcada.
          </small>
          {montosManuales && (
            <div className="mt-2">
              <Button
                type="button"
                label="Volver al reparto proporcional"
                icon="pi pi-refresh"
                size="small"
                severity="secondary"
                outlined
                onClick={volverARepartoProporcional}
                disabled={cargando}
              />
            </div>
          )}
        </Panel>

        {/* Conceptos sin deuda: bonificaciones que se pagan junto con las deudas (DEBE 621104 en el mismo asiento y la misma transferencia) */}
        <Panel header="🎁 Conceptos sin deuda (bonificaciones)" className="mb-3" toggleable>
          <small className="p-text-secondary block mb-2">
            Bonificación o propina para un trabajador de este pago que no tiene deuda. Va en la misma transferencia y el mismo voucher y se contabiliza
            Debe <b>621104 Remuneraciones extraordinarias</b> / Haber banco. Desde S/ {LIMITE_APROBACION_OTROS_CONCEPTOS.toFixed(2)} se pide la clave del Gerente General.
          </small>
          {otrosConceptos.map((o, i) => (
            <div key={i} style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap", marginBottom: 8 }}>
              <div style={{ flex: 2, minWidth: 220 }}>
                <label className="font-bold block mb-1">Trabajador *</label>
                <Dropdown
                  value={o.personalId}
                  options={personas.map((p) => ({ label: p.nombreCompleto, value: Number(p.id) }))}
                  onChange={(e) => setOtrosConceptos((prev) => prev.map((x, k) => (k === i ? { ...x, personalId: e.value } : x)))}
                  placeholder="Seleccione"
                  style={{ width: "100%" }}
                  disabled={cargando}
                />
              </div>
              <div style={{ width: 150 }}>
                <label className="font-bold block mb-1">Monto ({simbolo}) *</label>
                <InputNumber
                  value={o.monto}
                  onValueChange={(e) => setOtrosConceptos((prev) => prev.map((x, k) => (k === i ? { ...x, monto: e.value } : x)))}
                  mode="decimal"
                  minFractionDigits={2}
                  maxFractionDigits={2}
                  min={0}
                  disabled={cargando}
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 3, minWidth: 240 }}>
                <label className="font-bold block mb-1">Motivo *</label>
                <InputText
                  value={o.motivo}
                  maxLength={150}
                  onChange={(e) => setOtrosConceptos((prev) => prev.map((x, k) => (k === i ? { ...x, motivo: e.target.value } : x)))}
                  placeholder="Ej: Bonificación extraordinaria enero"
                  style={{ width: "100%" }}
                  disabled={cargando}
                />
              </div>
              <Button type="button" icon="pi pi-trash" severity="danger" outlined onClick={() => setOtrosConceptos((prev) => prev.filter((_, k) => k !== i))} disabled={cargando} />
            </div>
          ))}
          <div className="flex align-items-center gap-3 flex-wrap">
            <Button
              type="button"
              label="Agregar concepto"
              icon="pi pi-plus"
              size="small"
              outlined
              onClick={() => setOtrosConceptos((prev) => [...prev, { personalId: personas.length === 1 ? Number(personas[0].id) : null, monto: null, motivo: "" }])}
              disabled={cargando || personas.length === 0}
            />
            {totalOtros > 0 && (
              <Tag
                severity={requiereAprobacion ? "warning" : "info"}
                value={`Total sin deuda ${simbolo} ${formatearNumero(totalOtros)}${requiereAprobacion ? " · requiere clave del Gerente General" : ""}`}
              />
            )}
          </div>
        </Panel>

        <Divider />

        {/* SECCIÓN 2: Datos del Pago (egreso, mismo layout que EntregarFondosForm) */}
        <Panel header="💳 Datos del Pago">
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {/* DATOS GENERALES */}
            <div
              style={{
                alignItems: "end",
                display: "flex",
                gap: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <div style={{ flex: 1 }}>
                <label htmlFor="fecha" className="font-bold">Fecha de Pago *</label>
                <Calendar
                  id="fecha"
                  value={fechaPago}
                  onChange={(e) => setFechaPago(e.value)}
                  dateFormat="dd/mm/yy"
                  showIcon
                  disabled={cargando}
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="numeroOperacion" className="font-bold">Nº Operación *</label>
                <InputText
                  id="numeroOperacion"
                  value={numeroOperacion}
                  onChange={(e) => setNumeroOperacion(e.target.value)}
                  placeholder="Ingrese número de operación"
                  disabled={cargando}
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 2 }}>
                <label htmlFor="descripcion" className="font-bold">Glosa *</label>
                <InputText
                  id="descripcion"
                  value={descripcion}
                  onChange={(e) => {
                    glosaEditada.current = true;
                    setDescripcion(e.target.value);
                  }}
                  placeholder="Ingrese glosa de la operación"
                  disabled={cargando}
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label className="font-bold block mb-2">Operación</label>
                <Tag
                  value={esGerencial ? "GERENCIAL" : "FISCAL"}
                  severity={esGerencial ? "help" : "success"}
                  icon={esGerencial ? "pi pi-eye-slash" : "pi pi-eye"}
                />
              </div>
            </div>

            {/* ENTIDAD DESTINO: siempre obligatoria */}
            <div
              style={{
                alignItems: "end",
                display: "flex",
                gap: 10,
                flexDirection: window.innerWidth < 768 ? "column" : "row",
              }}
            >
              <div style={{ flex: 1 }}>
                <EntidadComercialSelector
                  key={`entidad-${empresaId || 0}`}
                  value={entidadDestinoId}
                  onChange={(id) => {
                    entidadElegidaPorUsuario.current = true;
                    setEntidadDestinoId(id ? Number(id) : null);
                  }}
                  empresaIdPreseleccionada={empresaId}
                  label="Entidad que recibe el dinero (solo si se paga a una entidad, p. ej. la AFP)"
                  placeholder={personas.length > 1 ? `Pago masivo a ${personas.length} trabajadores: se identifican por su entidad de Personal` : "Se usa la entidad del trabajador"}
                  required={false}
                  disabled={cargando}
                />
                {trabajadoresSinEntidad.length > 0 && (
                  <small className="p-error block">
                    <i className="pi pi-exclamation-triangle mr-1" />
                    {trabajadoresSinEntidad.length === 1 ? "Este trabajador no tiene" : "Estos trabajadores no tienen"} entidad comercial enlazada en Personal y el pago no se podrá registrar:{" "}
                    {trabajadoresSinEntidad.map((p) => p.nombreCompleto).join("; ")}.
                  </small>
                )}
                {personas.length > 1 && trabajadoresSinEntidad.length === 0 && (
                  <Tag severity="info" value={`PAGO MASIVO A ${personas.length} TRABAJADORES`} style={{ marginTop: 6 }} />
                )}
                {personas.length > 1 && (
                  <small className="p-text-secondary block">
                    Cada trabajador queda identificado en el asiento con su entidad de Personal. Solo elija una entidad aquí si el dinero va a una entidad (por ejemplo, la AFP).
                  </small>
                )}
              </div>
            </div>

            {/* CUENTA ORIGEN */}
            <Panel header={<span>📤 Cuenta de Origen (EGRESO)</span>} toggleable>
              <div
                style={{
                  alignItems: "end",
                  display: "flex",
                  gap: 5,
                  marginBottom: 10,
                  flexDirection: window.innerWidth < 768 ? "column" : "row",
                }}
              >
                <div style={{ flex: 1 }}>
                  <label htmlFor="cuentaOrigen" className="font-bold">Cuenta Corriente *</label>
                  <CuentaCorrienteSelector
                    empresaIdPreseleccionada={empresaId}
                    value={cuentaOrigenId}
                    onChange={({ cuentaCorrienteId, moneda }) => {
                      setCuentaOrigenId(cuentaCorrienteId);
                      setMonedaOrigenSelector(moneda);
                    }}
                    label=""
                    placeholder="Seleccione cuenta de origen"
                    mostrarSaldo={true}
                    disabled={cargando}
                  />
                </div>
              </div>
              <div
                style={{
                  alignItems: "end",
                  display: "flex",
                  gap: 10,
                  marginBottom: 10,
                  flexDirection: window.innerWidth < 768 ? "column" : "row",
                }}
              >
                <div style={{ flex: 2 }}>
                  <label htmlFor="medioPagoOrigen" className="font-bold">Medio de Pago *</label>
                  <Dropdown
                    id="medioPagoOrigen"
                    value={medioPagoId}
                    options={mediosPago}
                    onChange={(e) => setMedioPagoId(e.value)}
                    optionLabel="nombre"
                    optionValue="id"
                    placeholder="Seleccione medio de pago"
                    disabled={cargando}
                    filter
                    style={{ width: "100%" }}
                  />
                </div>
                {esCheque && (
                  <div style={{ flex: 2 }}>
                    <label htmlFor="numeroChequeOrigen" className="font-bold">Nº Cheque *</label>
                    <InputText
                      id="numeroChequeOrigen"
                      value={numeroCheque}
                      onChange={(e) => setNumeroCheque(e.target.value)}
                      placeholder="Ingrese número de cheque"
                      disabled={cargando}
                      style={{ width: "100%" }}
                    />
                  </div>
                )}
                <div style={{ flex: 2 }}>
                  <TipoMovimientoSelector
                    tiposMovimiento={tiposMovimiento}
                    value={tipoMovimientoId}
                    onChange={setTipoMovimientoId}
                    esIngreso={false}
                    required={true}
                    disabled={cargando}
                  />
                </div>
              </div>
              <div
                style={{
                  display: "grid",
                  gap: 10,
                  gridTemplateColumns: window.innerWidth < 768 ? "1fr" : "minmax(0, 1.5fr) repeat(3, minmax(0, 1fr)) minmax(0, 1.4fr)",
                }}
              >
                <div style={COLUMNA_MONTOS}>
                  <label htmlFor="montoOrigen" className="font-bold">
                    Monto a Pagar ({simbolo}) *
                  </label>
                  <InputNumber
                    id="montoOrigen"
                    value={montoPago}
                    onChange={(e) => {
                      // Vista previa en vivo mientras se escribe (el valor se confirma al salir del campo)
                      const escrito = Math.min(Number(e.value ?? 0), totalSaldos);
                      setMontoEscrito(aCentimos(escrito) === aCentimos(montoPago) ? null : escrito);
                    }}
                    onBlur={() => setMontoEscrito(null)}
                    onValueChange={(e) => {
                      setMontoEscrito(null);
                      // Escribir el total descarta los montos manuales por deuda (vuelve el reparto proporcional)
                      // (solo si el valor cambió: PrimeReact también emite el evento al pasar el foco)
                      if (e.originalEvent && aCentimos(e.value) !== aCentimos(montoPago)) {
                        montoEditado.current = true;
                        setMontosManuales(null);
                      }
                      setMontoPago(e.value);
                    }}
                    mode="decimal"
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    min={0}
                    max={totalSaldos}
                    disabled={cargando}
                    style={{ width: "100%" }}
                  />
                </div>
                <div style={COLUMNA_MONTOS}>
                  <label htmlFor="itfOrigen" className="font-bold">ITF</label>
                  <InputNumber
                    id="itfOrigen"
                    value={itf}
                    onValueChange={(e) => setItf(e.value)}
                    mode="decimal"
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    disabled={cargando}
                    style={{ width: "100%" }}
                  />
                </div>
                <div style={COLUMNA_MONTOS}>
                  <label htmlFor="comisionOrigen" className="font-bold">Comisión</label>
                  <InputNumber
                    id="comisionOrigen"
                    value={comision}
                    onValueChange={(e) => setComision(e.value)}
                    mode="decimal"
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    disabled={cargando}
                    style={{ width: "100%" }}
                  />
                </div>
                <div style={COLUMNA_MONTOS}>
                  <div style={{ alignItems: "center", display: "flex", gap: 6, justifyContent: "space-between", minHeight: "1.5rem" }}>
                    <label htmlFor="ajusteRedondeo" className="font-bold" style={{ whiteSpace: "nowrap" }}>
                      Ajuste redondeo{" "}
                      <i
                        className="pi pi-info-circle"
                        style={{ color: "#64748b", cursor: "help", fontSize: "0.85rem" }}
                        title="Diferencia de céntimos entre lo que sale del banco y las deudas. Positivo (+): se paga de más, va al gasto 659306. Negativo (−): se paga de menos, va al ingreso 759902. Máximo 1.00."
                      />
                    </label>
                    {Number(ajusteRedondeo) > 0 && <Tag severity="danger" value="GASTO 659306" style={{ fontSize: "0.7rem" }} />}
                    {Number(ajusteRedondeo) < 0 && <Tag severity="success" value="INGRESO 759902" style={{ fontSize: "0.7rem" }} />}
                  </div>
                  <InputNumber
                    id="ajusteRedondeo"
                    value={ajusteRedondeo}
                    onValueChange={(e) => setAjusteRedondeo(e.value ?? 0)}
                    mode="decimal"
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    min={-AJUSTE_REDONDEO_MAXIMO}
                    max={AJUSTE_REDONDEO_MAXIMO}
                    disabled={cargando}
                    style={{ width: "100%" }}
                  />
                </div>
                {/* Total: misma altura que los campos y en una sola línea */}
                <div style={COLUMNA_MONTOS}>
                  <span className="font-bold" style={{ minHeight: "1.5rem", whiteSpace: "nowrap" }}>Total a Debitar</span>
                  <Tag
                    severity="danger"
                    value={`${simbolo} ${formatearNumero(totalDebitado)}`}
                    style={{ alignItems: "center", display: "flex", flex: 1, fontSize: "1.15rem", justifyContent: "center", whiteSpace: "nowrap" }}
                  />
                </div>
              </div>
              {aCentimos(montoPago) < aCentimos(totalSaldos) && (
                <small className="p-text-secondary" style={{ display: "block", marginTop: 4 }}>
                  {montosManuales
                    ? "Pago parcial: monto indicado por deuda en la tabla (suma de la columna A Pagar)."
                    : "Pago parcial: se reparte proporcionalmente entre las deudas marcadas."}
                </small>
              )}

              {/* TIPO DE CAMBIO: solo si las deudas no son en soles */}
              {(
                <div style={{ marginTop: 10 }}>
                  <label htmlFor="tipoCambio" className="font-bold">Tipo de Cambio *</label>
                  <InputNumber
                    id="tipoCambio"
                    value={tipoCambio}
                    onValueChange={(e) => setTipoCambio(e.value)}
                    mode="decimal"
                    minFractionDigits={4}
                    maxFractionDigits={4}
                    disabled={cargando}
                    style={{ width: "100%" }}
                    placeholder="Tipo de cambio SUNAT"
                  />
                  <small className="p-text-secondary">
                    Se aplicará para registrar el asiento en soles
                  </small>
                </div>
              )}
            </Panel>
          </div>
        </Panel>

        {/* Botones */}
        <div className="flex justify-content-end gap-2 mt-3">
          <Button
            label="Cancelar"
            icon="pi pi-times"
            severity="secondary"
            outlined
            onClick={onCancel}
            type="button"
            disabled={cargando}
          />
          <Button
            label="Pagar Deudas"
            icon="pi pi-check"
            severity="success"
            type="submit"
            loading={cargando}
            disabled={seleccionados.length === 0}
          />
        </div>
      </form>

      <Dialog
        header="No se puede registrar el pago"
        visible={bloqueoEntidadVisible}
        style={{ width: "min(620px, 95vw)" }}
        onHide={() => setBloqueoEntidadVisible(false)}
        modal
        footer={<Button type="button" label="Entendido" icon="pi pi-check" onClick={() => setBloqueoEntidadVisible(false)} />}
      >
        <p style={{ marginTop: 0 }}>
          {trabajadoresSinEntidad.length === 1 ? "El siguiente trabajador no tiene" : "Los siguientes trabajadores no tienen"} una <b>entidad comercial enlazada</b> en la ficha de Personal:
        </p>
        <ul>
          {trabajadoresSinEntidad.map((p) => (
            <li key={p.id}>
              <b>{p.nombreCompleto}</b>
            </li>
          ))}
        </ul>
        <p>
          <b>Por qué es obligatorio:</b> en un pago a trabajadores cada línea del asiento contable se identifica con la entidad comercial de su trabajador. Sin ella, ni la cuenta corriente
          por trabajador ni el voucher quedan correctos.
        </p>
        <p style={{ marginBottom: 0 }}>
          <b>Qué hacer:</b> abra el maestro de <b>Personal</b>, edite al trabajador y asígnele su entidad comercial (si aún no existe, créela con su DNI y nombre). Luego vuelva a
          registrar el pago. Si en realidad el dinero se paga a una entidad (por ejemplo, la AFP), elíjala en "Entidad que recibe el dinero".
        </p>
      </Dialog>

      <ConfirmarSinFondosDialog
        mensaje={avisoSinFondos}
        onCancelar={() => setAvisoSinFondos(null)}
        onConfirmar={() => {
          sinFondosConfirmadoRef.current = true;
          setAvisoSinFondos(null);
          handleSubmit({ preventDefault: () => {} });
        }}
      />

      {/* Conceptos sin deuda desde S/ 100: aprobación con la clave del Gerente General (la valida el servidor al registrar el pago) */}
      <AprobacionGerenteDialog
        visible={aprobacionVisible}
        empresaId={empresaId}
        titulo="Aprobar conceptos sin deuda"
        mensaje={`Bonificaciones sin deuda por ${simbolo} ${formatearNumero(totalOtros)} (Debe 621104): desde ${simbolo} ${LIMITE_APROBACION_OTROS_CONCEPTOS.toFixed(2)} las aprueba el Gerente General de la empresa.`}
        textoConfirmar="Aprobar y pagar"
        onConfirmar={async (clave) => {
          await ejecutarPago(clave);
          setAprobacionVisible(false);
        }}
        onHide={() => setAprobacionVisible(false)}
      />

      {/* Confirmación del pago: deudas pagadas, movimientos y asientos */}
      <ConfirmacionPagoDeudasPersonalDialog
        visible={showConfirmacion}
        onHide={() => {
          setShowConfirmacion(false);
          setResultadoPago(null);
          onCancel(); // Cierra el formulario principal
        }}
        resultadoPago={resultadoPago}
        simbolo={simbolo}
      />
    </>
  );
};

export default PagoDeudasPersonalEspecializadoForm;
