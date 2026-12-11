/**
 * reportesNovedadConsumo.js
 * Definición de los reportes de la NOVEDAD de pesca consumo (el patrón es el de Industrial: una tarjeta de botones, cada uno en PDF o Excel).
 * Cada reporte carga sus datos del servidor y los arma como secciones de tabla para los generadores genéricos (generarReporteTablas*).
 * La liquidación de tripulantes de UNA embarcación tiene su propio formato (generarLiquidacionEmbarcacion*).
 */
import { getResumenLiquidacionesNovedad, getDatosReportesNovedad } from "../../../api/liquidacionPescaConsumo";
import { dinero, fechaCompleta, fechaCorta } from "./formatoLiquidacion";

const sumar = (lista, campo) => lista.reduce((s, x) => s + Number(x[campo] || 0), 0);
const hora = (f) => (f ? `${fechaCompleta(f)} ${new Date(f).toTimeString().slice(0, 5)}` : "");

const base = (novedad, titulo) => ({
  titulo,
  subtitulo: `${novedad?.nombre || ""}${novedad?.numeroResolucion ? ` - Res. ${novedad.numeroResolucion}` : ""}`,
  empresa: novedad?.empresa,
});

const armarResumen = (r) => {
  const l = r.liquidaciones;
  return {
    ...base(r.novedad, "RESUMEN DE LIQUIDACIONES POR EMBARCACION"),
    secciones: [
      {
        titulo: "Liquidación de tripulantes por embarcación",
        columnas: [
          { titulo: "EMBARCACION", ancho: 2 },
          { titulo: "PATRON", ancho: 3 },
          { titulo: "MOTORISTA", ancho: 3 },
          { titulo: "TM", ancho: 1.2, alinear: "der" },
          { titulo: "INGRESOS", ancho: 1.6, alinear: "der" },
          { titulo: "EGRESOS", ancho: 1.6, alinear: "der" },
          { titulo: "UTILIDAD", ancho: 1.6, alinear: "der" },
          { titulo: "BASE TRIP.", ancho: 1.5, alinear: "der" },
          { titulo: "ADELANTOS", ancho: 1.4, alinear: "der" },
          { titulo: "POR COBRAR", ancho: 1.5, alinear: "der" },
          { titulo: "MOTORISTA", ancho: 1.4, alinear: "der" },
          { titulo: "PATRON", ancho: 1.4, alinear: "der" },
          { titulo: "KATANA", ancho: 1.3, alinear: "der" },
          { titulo: "TOTAL", ancho: 1.6, alinear: "der" },
        ],
        filas: l.map((x) => [
          x.embarcacion.nombre, x.patron, x.motorista, dinero(x.ingresos.totalTm, 3), dinero(x.resumen.totalIngresos), dinero(x.resumen.totalEgresos),
          dinero(x.resumen.utilidad), dinero(x.resumen.baseTripulantes), dinero(x.resumen.totalAdelantos), dinero(x.resumen.totalPorCobrar),
          dinero(x.resumen.motorista), dinero(x.resumen.patron), dinero(x.resumen.katana.total), dinero(x.resumen.totalFinal),
        ]),
        totales: ["TOTAL", "", "", dinero(sumar(l.map((x) => x.ingresos), "totalTm"), 3), dinero(r.totales.totalIngresos), dinero(r.totales.totalEgresos), dinero(r.totales.utilidad),
          dinero(r.totales.baseTripulantes), dinero(r.totales.totalAdelantos), dinero(r.totales.totalPorCobrar), dinero(r.totales.motorista), dinero(r.totales.patron), dinero(r.totales.katana), dinero(r.totales.totalFinal)],
      },
    ],
  };
};

// Saldo informativo para la empresa: utilidad menos lo que se reparte a la tripulación (base, comisiones y katana)
const saldoEmpresa = (x) => x.resumen.utilidad - x.resumen.baseTripulantes - x.resumen.patron - x.resumen.motorista - x.resumen.katana.total;

const armarDistribucion = (r) => {
  const l = r.liquidaciones;
  const total = (f) => l.reduce((s, x) => s + f(x), 0);
  return {
    ...base(r.novedad, "DISTRIBUCION DE LA NOVEDAD"),
    subtitulo: `${base(r.novedad).subtitulo} | Saldo empresa = utilidad - base de tripulantes - patron - motorista - katana`,
    secciones: [
      {
        titulo: "Distribución de los ingresos por embarcación",
        columnas: [
          { titulo: "EMBARCACION", ancho: 2.4 },
          { titulo: "INGRESOS", ancho: 1.6, alinear: "der" },
          { titulo: "EGRESOS", ancho: 1.6, alinear: "der" },
          { titulo: "UTILIDAD", ancho: 1.6, alinear: "der" },
          { titulo: "TRIPULANTES (BASE)", ancho: 1.8, alinear: "der" },
          { titulo: "PATRON", ancho: 1.4, alinear: "der" },
          { titulo: "MOTORISTA", ancho: 1.4, alinear: "der" },
          { titulo: "KATANA", ancho: 1.4, alinear: "der" },
          { titulo: "SALDO EMPRESA", ancho: 1.8, alinear: "der" },
        ],
        filas: l.map((x) => [
          x.embarcacion.nombre, dinero(x.resumen.totalIngresos), dinero(x.resumen.totalEgresos), dinero(x.resumen.utilidad), dinero(x.resumen.baseTripulantes),
          dinero(x.resumen.patron), dinero(x.resumen.motorista), dinero(x.resumen.katana.total), dinero(saldoEmpresa(x)),
        ]),
        totales: ["TOTAL", dinero(r.totales.totalIngresos), dinero(r.totales.totalEgresos), dinero(r.totales.utilidad), dinero(r.totales.baseTripulantes), dinero(r.totales.patron),
          dinero(r.totales.motorista), dinero(r.totales.katana), dinero(total(saldoEmpresa))],
      },
    ],
  };
};

const armarComisionesPMM = (r) => ({
  ...base(r.novedad, "COMISIONES DE PATRON Y MOTORISTA"),
  secciones: [
    {
      titulo: "Patrón: kg descargados x precio por kg",
      columnas: [
        { titulo: "EMBARCACION", ancho: 2 },
        { titulo: "PATRON", ancho: 3.5 },
        { titulo: "KG", ancho: 1.5, alinear: "der" },
        { titulo: "PRECIO POR KG", ancho: 1.5, alinear: "der" },
        { titulo: "COMISION", ancho: 1.6, alinear: "der" },
      ],
      filas: r.liquidaciones.map((x) => [x.embarcacion.nombre, x.patron, dinero(x.ingresos.totalKg, 1), dinero(x.parametros.precioxKgCalculoComisionPatron), dinero(x.resumen.patron)]),
      totales: ["TOTAL", "", dinero(r.totales.totalKg, 1), "", dinero(r.totales.patron)],
    },
    {
      titulo: "Motorista: base de tripulantes / cantidad de personal / divisor",
      columnas: [
        { titulo: "EMBARCACION", ancho: 2 },
        { titulo: "MOTORISTA", ancho: 3.5 },
        { titulo: "BASE TRIPULANTES", ancho: 1.6, alinear: "der" },
        { titulo: "PERSONAL", ancho: 1.1, alinear: "der" },
        { titulo: "DIVISOR", ancho: 1.1, alinear: "der" },
        { titulo: "COMISION", ancho: 1.6, alinear: "der" },
      ],
      filas: r.liquidaciones.map((x) => [x.embarcacion.nombre, x.motorista, dinero(x.resumen.baseTripulantes), dinero(x.parametros.cantPersonalCalcComisionMotorista), dinero(x.parametros.cantDivisoriaCalcComisionMotorista), dinero(x.resumen.motorista)]),
      totales: ["TOTAL", "", dinero(r.totales.baseTripulantes), "", "", dinero(r.totales.motorista)],
    },
  ],
});

const seccionDescargas = (faenas) => {
  const filas = faenas.filter((f) => f.descarga).map((f) => [f.embarcacion, fechaCorta(f.descarga.inicio || f.fechaDescarga), f.descarga.especie, dinero(f.descarga.cubetas), dinero(f.descarga.toneladas, 3), dinero(f.descarga.precioPorKg), dinero(f.descarga.precioTotal)]);
  return {
    titulo: "Descargas",
    columnas: [
      { titulo: "EMBARCACION", ancho: 2 },
      { titulo: "FECHA", ancho: 1 },
      { titulo: "ESPECIE", ancho: 1.6 },
      { titulo: "CUBETAS", ancho: 1.2, alinear: "der" },
      { titulo: "TM", ancho: 1.2, alinear: "der" },
      { titulo: "PRECIO POR KG", ancho: 1.3, alinear: "der" },
      { titulo: "TOTAL", ancho: 1.5, alinear: "der" },
    ],
    filas,
    totales: ["TOTAL", "", "", dinero(faenas.reduce((s, f) => s + (f.descarga?.cubetas || 0), 0)), dinero(faenas.reduce((s, f) => s + (f.descarga?.toneladas || 0), 0), 3), "", dinero(faenas.reduce((s, f) => s + (f.descarga?.precioTotal || 0), 0))],
  };
};

const armarReportePesca = (d) => ({
  ...base(d.novedad, "REPORTE DE PESCA"),
  secciones: [
    {
      titulo: "Calas por faena",
      columnas: [
        { titulo: "EMBARCACION", ancho: 2 },
        { titulo: "FAENA", ancho: 0.8 },
        { titulo: "INICIO", ancho: 1.7 },
        { titulo: "FIN", ancho: 1.7 },
        { titulo: "LUGAR", ancho: 2.2 },
        { titulo: "ESPECIE", ancho: 1.5 },
        { titulo: "TM", ancho: 1, alinear: "der" },
        { titulo: "% JUV.", ancho: 0.9, alinear: "der" },
      ],
      filas: d.faenas.flatMap((f) =>
        f.calas.flatMap((c) =>
          (c.especies.length ? c.especies : [{ especie: "", toneladas: c.toneladas, juveniles: 0 }]).map((e) => [f.embarcacion, String(f.id), hora(c.inicio), hora(c.fin), c.lugar, e.especie, dinero(e.toneladas, 3), dinero(e.juveniles)]),
        ),
      ),
    },
    seccionDescargas(d.faenas),
  ],
});

const armarConsolidado = (d, r) => ({
  ...base(d.novedad, "CONSOLIDADO DE FAENAS, CALAS Y DESCARGAS"),
  secciones: [
    {
      titulo: "Faenas",
      columnas: [
        { titulo: "EMBARCACION", ancho: 1.8 },
        { titulo: "PATRON", ancho: 2.4 },
        { titulo: "MOTORISTA", ancho: 2.4 },
        { titulo: "SALIDA", ancho: 1.1 },
        { titulo: "DESCARGA", ancho: 1.1 },
        { titulo: "PUERTO SALIDA", ancho: 1.5 },
        { titulo: "PUERTO DESCARGA", ancho: 1.5 },
        { titulo: "CALAS", ancho: 0.7, alinear: "der" },
        { titulo: "TM", ancho: 1, alinear: "der" },
        { titulo: "GAL. CONSUMO", ancho: 1.1, alinear: "der" },
        { titulo: "MILLAS", ancho: 0.9, alinear: "der" },
      ],
      filas: d.faenas.map((f) => [f.embarcacion, f.patron, f.motorista, fechaCompleta(f.fechaSalida), fechaCompleta(f.fechaDescarga), f.puertoSalida, f.puertoDescarga, String(f.calas.length), dinero(f.toneladasCapturadas, 3), dinero(f.combustibleConsumido), dinero(f.recorridoMillasNauticas)]),
      totales: ["TOTAL", "", "", "", "", "", "", String(d.faenas.reduce((s, f) => s + f.calas.length, 0)), dinero(sumar(d.faenas, "toneladasCapturadas"), 3), dinero(sumar(d.faenas, "combustibleConsumido")), dinero(sumar(d.faenas, "recorridoMillasNauticas"))],
    },
    seccionDescargas(d.faenas),
    {
      titulo: "Liquidación por embarcación",
      columnas: [
        { titulo: "EMBARCACION", ancho: 2.4 },
        { titulo: "N° LIQUIDACION", ancho: 1.4 },
        { titulo: "INGRESOS", ancho: 1.6, alinear: "der" },
        { titulo: "EGRESOS", ancho: 1.6, alinear: "der" },
        { titulo: "UTILIDAD", ancho: 1.6, alinear: "der" },
        { titulo: "TOTAL A PAGAR", ancho: 1.6, alinear: "der" },
      ],
      filas: r.liquidaciones.map((x) => [x.embarcacion.nombre, x.liquidacion.numeroLiquidacion || "-", dinero(x.resumen.totalIngresos), dinero(x.resumen.totalEgresos), dinero(x.resumen.utilidad), dinero(x.resumen.totalFinal)]),
      totales: ["TOTAL", "", dinero(r.totales.totalIngresos), dinero(r.totales.totalEgresos), dinero(r.totales.utilidad), dinero(r.totales.totalFinal)],
    },
  ],
});

/** Reportes de la tarjeta de la novedad. `cargar(novedadId)` trae los datos del servidor y devuelve la definición para los generadores. */
export const REPORTES_NOVEDAD_CONSUMO = [
  { id: "resumen", label: "Resumen de Liquidaciones", icon: "pi pi-table", severity: "info", tooltip: "Todas las embarcaciones de la novedad lado a lado", cargar: async (id) => armarResumen(await getResumenLiquidacionesNovedad(id)) },
  { id: "pesca", label: "Reporte de Pesca", icon: "pi pi-chart-bar", severity: "success", tooltip: "Calas y descargas de la novedad", cargar: async (id) => armarReportePesca(await getDatosReportesNovedad(id)) },
  { id: "distribucion", label: "Distribución", icon: "pi pi-chart-pie", severity: "help", tooltip: "Ingresos, egresos y reparto por embarcación", cargar: async (id) => armarDistribucion(await getResumenLiquidacionesNovedad(id)) },
  { id: "comisionesPMM", label: "Comisiones Patrón y Motorista", icon: "pi pi-star", severity: "warning", tooltip: "Comisión del patrón y del motorista de cada embarcación", cargar: async (id) => armarComisionesPMM(await getResumenLiquidacionesNovedad(id)) },
  {
    id: "consolidado",
    label: "Consolidado",
    icon: "pi pi-file-excel",
    severity: "secondary",
    tooltip: "Faenas, calas, descargas y liquidación en un solo reporte",
    cargar: async (id) => {
      const [datos, resumen] = await Promise.all([getDatosReportesNovedad(id), getResumenLiquidacionesNovedad(id)]);
      return armarConsolidado(datos, resumen);
    },
  },
];
