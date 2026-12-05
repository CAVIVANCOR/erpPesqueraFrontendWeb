// src/components/planilla/reports/generarCierreMensualExcel.js
import ExcelJS from "exceljs";

/**
 * Excel del CIERRE MENSUAL DE PLANILLAS: exporta lo mismo que muestra el diálogo (planillas del mes, avisos que impiden cerrar,
 * asiento consolidado, asientos independientes de provisión, provisiones acumuladas por trabajador y deudas tributarias).
 * Una hoja por tema para que cada tabla conserve sus propias columnas, anchos y alineación.
 */

// Paleta única del documento: azul oscuro en encabezados y títulos, franja suave en filas alternas, ámbar para avisos
const COLOR = {
  titulo: "FF1F3864",
  encabezado: "FF2F5597",
  franja: "FFEAF0FA",
  total: "FFD9E2F3",
  aviso: "FFFFF2CC",
  textoAviso: "FF7F6000",
  borde: "FFB4C6E7",
  blanco: "FFFFFFFF",
  verde: "FFE2EFDA",
};
const FORMATO_MONEDA = "#,##0.00;[Red]-#,##0.00;-";
const borde = { style: "thin", color: { argb: COLOR.borde } };
const BORDES = { top: borde, left: borde, bottom: borde, right: borde };

const NOMBRE_MES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];

/** Título de la hoja (fila combinada a todo el ancho de la tabla) y subtítulo con el periodo */
const titulo = (hoja, texto, subtitulo, columnas) => {
  hoja.mergeCells(1, 1, 1, columnas);
  const t = hoja.getCell(1, 1);
  t.value = texto;
  t.font = { bold: true, size: 15, color: { argb: COLOR.blanco } };
  t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.titulo } };
  t.alignment = { horizontal: "center", vertical: "middle" };
  hoja.getRow(1).height = 30;
  hoja.mergeCells(2, 1, 2, columnas);
  const s = hoja.getCell(2, 1);
  s.value = subtitulo;
  s.font = { italic: true, size: 10, color: { argb: COLOR.titulo } };
  s.alignment = { horizontal: "center" };
};

/**
 * Tabla con encabezado coloreado, filas alternas, bordes y alineación por columna.
 * columnas: [{ titulo, campo|valor(fila), ancho, tipo: "texto"|"moneda"|"centro" }]; totales: { campo: valor } opcional (fila final).
 * Devuelve la fila siguiente libre.
 */
const tabla = (hoja, filaInicial, columnas, filas, totales = null, etiquetaTotal = "TOTAL") => {
  columnas.forEach((c, i) => {
    hoja.getColumn(i + 1).width = Math.max(hoja.getColumn(i + 1).width || 0, c.ancho);
  });
  const encabezado = hoja.getRow(filaInicial);
  columnas.forEach((c, i) => {
    const celda = encabezado.getCell(i + 1);
    celda.value = c.titulo;
    celda.font = { bold: true, color: { argb: COLOR.blanco } };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.encabezado } };
    celda.alignment = { horizontal: c.tipo === "moneda" ? "right" : "center", vertical: "middle", wrapText: true };
    celda.border = BORDES;
  });
  encabezado.height = 22;

  filas.forEach((fila, indice) => {
    const r = hoja.getRow(filaInicial + 1 + indice);
    columnas.forEach((c, i) => {
      const celda = r.getCell(i + 1);
      const valor = c.valor ? c.valor(fila) : fila[c.campo];
      celda.value = c.tipo === "moneda" ? Number(valor || 0) : (valor ?? "");
      if (c.tipo === "moneda") celda.numFmt = FORMATO_MONEDA;
      celda.alignment = { horizontal: c.tipo === "moneda" ? "right" : c.tipo === "centro" ? "center" : "left", vertical: "middle", wrapText: true };
      celda.border = BORDES;
      if (indice % 2 === 1) celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.franja } };
    });
  });

  let siguiente = filaInicial + 1 + filas.length;
  if (totales) {
    const r = hoja.getRow(siguiente);
    columnas.forEach((c, i) => {
      const celda = r.getCell(i + 1);
      celda.value = i === 0 ? etiquetaTotal : c.campo in totales ? Number(totales[c.campo]) : "";
      if (c.tipo === "moneda") celda.numFmt = FORMATO_MONEDA;
      celda.font = { bold: true, color: { argb: COLOR.titulo } };
      celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.total } };
      celda.alignment = { horizontal: c.tipo === "moneda" ? "right" : "left", vertical: "middle" };
      celda.border = BORDES;
    });
    siguiente += 1;
  }
  return siguiente + 1;
};

/** Subtítulo de sección dentro de una hoja (varias tablas en la misma hoja) */
const seccion = (hoja, fila, texto, columnas) => {
  hoja.mergeCells(fila, 1, fila, columnas);
  const celda = hoja.getCell(fila, 1);
  celda.value = texto;
  celda.font = { bold: true, size: 12, color: { argb: COLOR.titulo } };
  celda.border = { bottom: { style: "medium", color: { argb: COLOR.encabezado } } };
  hoja.getRow(fila).height = 20;
  return fila + 1;
};

const COLUMNAS_ASIENTO = [
  { titulo: "Cuenta", campo: "codigoCuenta", ancho: 14, tipo: "centro" },
  { titulo: "Descripción", campo: "nombreCuenta", ancho: 46 },
  { titulo: "Debe", campo: "debe", ancho: 16, tipo: "moneda" },
  { titulo: "Haber", campo: "haber", ancho: 16, tipo: "moneda" },
];

const relleno = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
// Colores por grupo en la matriz: azul para las cuentas del Debe y verde para las del Haber (encabezado fuerte, cuerpo suave)
const GRUPO = {
  debe: { fuerte: "FF2F5597", suave: "FFEAF0FA", total: "FFD9E2F3" },
  haber: { fuerte: "FF548235", suave: "FFEDF5E6", total: "FFD5E8C8" },
};
const letraColumna = (n) => {
  let s = "";
  for (let i = n; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
};

/**
 * Matriz del detalle del asiento consolidado: una fila por trabajador y una columna por cuenta (primero las del Debe, luego las del Haber),
 * como la planilla de control de la contadora. La fila TOTAL suma cada columna con fórmula y se compara con la línea del asiento
 * (diferencia 0.00 = el detalle explica exactamente el total). El Haber se muestra en positivo.
 */
const matrizDetalleAsiento = (libro, vista, subtitulo) => {
  const lineas = vista.lineas || [];
  const origenes = vista.origenes || [];
  const columnasCuenta = [
    ...lineas.filter((l) => l.debe > 0).map((l) => ({ ...l, lado: "debe" })),
    ...lineas.filter((l) => l.haber > 0 && !(l.debe > 0)).map((l) => ({ ...l, lado: "haber" })),
  ];
  // Cuenta con Debe y Haber (provisión aplicada en bruto): la columna del Debe toma solo lo aplicado y la del Haber solo la obligación; las demás, todo
  const montoDeCuenta = (trabajador, cuenta) => {
    const dual = lineas.filter((l) => l.codigoCuenta === cuenta.codigoCuenta).length > 1;
    const A = trabajador.montos.get(`${cuenta.codigoCuenta}|A`) || 0;
    const N = trabajador.montos.get(`${cuenta.codigoCuenta}|N`) || 0;
    return dual ? (cuenta.lado === "debe" ? A : N) : A + N;
  };
  const hoja = libro.addWorksheet("Detalle del asiento", { views: [{ showGridLines: false, state: "frozen", xSplit: 2, ySplit: 6 }] });
  const totalColumnas = 2 + columnasCuenta.length;
  titulo(hoja, "DETALLE DEL ASIENTO CONSOLIDADO POR TRABAJADOR", subtitulo, Math.max(totalColumnas, 4));
  hoja.getColumn(1).width = 6;
  hoja.getColumn(2).width = 42;

  // Fila 4: grupos DEBE / HABER; fila 5: código de cuenta; fila 6: nombre de la cuenta
  const nDebe = columnasCuenta.filter((c) => c.lado === "debe").length;
  const grupo = (desde, hasta, texto, colores) => {
    if (hasta < desde) return;
    hoja.mergeCells(4, desde, 4, hasta);
    const celda = hoja.getCell(4, desde);
    celda.value = texto;
    celda.font = { bold: true, size: 12, color: { argb: COLOR.blanco } };
    celda.fill = relleno(colores.fuerte);
    celda.alignment = { horizontal: "center", vertical: "middle" };
  };
  grupo(3, 2 + nDebe, "DEBE", GRUPO.debe);
  grupo(3 + nDebe, totalColumnas, "HABER", GRUPO.haber);
  ["N.º", "NOMBRES Y APELLIDOS"].forEach((t, i) => {
    hoja.mergeCells(4, i + 1, 6, i + 1);
    const celda = hoja.getCell(4, i + 1);
    celda.value = t;
    celda.font = { bold: true, color: { argb: COLOR.blanco } };
    celda.fill = relleno(COLOR.titulo);
    celda.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    celda.border = BORDES;
  });
  columnasCuenta.forEach((c, i) => {
    const col = i + 3;
    hoja.getColumn(col).width = 15;
    const colores = GRUPO[c.lado];
    [[5, c.codigoCuenta, true], [6, c.nombreCuenta, false]].forEach(([f, valor, negrita]) => {
      const celda = hoja.getCell(f, col);
      celda.value = valor;
      celda.font = { bold: negrita, size: negrita ? 11 : 9, color: { argb: COLOR.blanco } };
      celda.fill = relleno(colores.fuerte);
      celda.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      celda.border = BORDES;
    });
  });
  hoja.getRow(6).height = 42;

  // Filas por trabajador (orden alfabético); el valor de cada cuenta es el neto de su lado
  const porTrabajador = new Map();
  origenes.forEach((o) => {
    const fila = porTrabajador.get(o.personalId) || { personalId: o.personalId, trabajador: o.trabajador, montos: new Map() };
    // Se separa la provisión aplicada (A) de lo demás (N): una cuenta con Debe y Haber en el asiento (ej. 411501) tiene dos columnas
    const clave = `${o.codigoCuenta}|${o.aplicada ? "A" : "N"}`;
    fila.montos.set(clave, (fila.montos.get(clave) || 0) + o.monto);
    porTrabajador.set(o.personalId, fila);
  });
  const trabajadores = [...porTrabajador.values()].sort((a, b) => a.trabajador.localeCompare(b.trabajador, "es"));
  const primera = 7;
  trabajadores.forEach((t, indice) => {
    const r = hoja.getRow(primera + indice);
    r.getCell(1).value = indice + 1;
    r.getCell(1).alignment = { horizontal: "center" };
    r.getCell(2).value = t.trabajador;
    for (let c = 1; c <= 2; c += 1) r.getCell(c).border = BORDES;
    columnasCuenta.forEach((cuenta, i) => {
      const bruto = montoDeCuenta(t, cuenta);
      const celda = r.getCell(i + 3);
      celda.value = cuenta.lado === "debe" ? bruto : -bruto;
      celda.numFmt = FORMATO_MONEDA;
      celda.alignment = { horizontal: "right" };
      celda.fill = relleno(indice % 2 === 1 ? GRUPO[cuenta.lado].total : GRUPO[cuenta.lado].suave);
      celda.border = BORDES;
    });
    // Conciliación contra las boletas: el Debe del trabajador debe ser igual a sus ingresos de boleta más los aportes del empleador
    const concil = (vista.conciliacion || []).find((c) => c.personalId === t.personalId) || { ingresos: 0, aportes: 0 };
    const columnaPrimera = letraColumna(3);
    const columnaDebeUltima = letraColumna(2 + nDebe);
    const debeDetalle = columnasCuenta.reduce((s, c) => s + (c.lado === "debe" ? montoDeCuenta(t, c) : 0), 0);
    const fila_ = primera + indice;
    const valores = [
      concil.ingresos,
      concil.aportes,
      { formula: `${letraColumna(totalColumnas + 1)}${fila_}+${letraColumna(totalColumnas + 2)}${fila_}`, result: concil.ingresos + concil.aportes },
      { formula: `SUM(${columnaPrimera}${fila_}:${columnaDebeUltima}${fila_})`, result: debeDetalle },
      { formula: `ROUND(${letraColumna(totalColumnas + 4)}${fila_}-${letraColumna(totalColumnas + 3)}${fila_},2)`, result: Math.round((debeDetalle - concil.ingresos - concil.aportes) * 100) / 100 },
    ];
    valores.forEach((valor, k) => {
      const celda = r.getCell(totalColumnas + 1 + k);
      celda.value = valor;
      celda.numFmt = FORMATO_MONEDA;
      celda.alignment = { horizontal: "right" };
      celda.fill = relleno(indice % 2 === 1 ? "FFE7E6E6" : "FFF2F2F2");
      celda.border = BORDES;
    });
  });
  // Encabezado de la conciliación (agrupa las 5 columnas bajo "CONCILIACIÓN CON BOLETAS")
  hoja.mergeCells(4, totalColumnas + 1, 4, totalColumnas + 5);
  const encabezadoConcil = hoja.getCell(4, totalColumnas + 1);
  encabezadoConcil.value = "CONCILIACIÓN CON BOLETAS";
  encabezadoConcil.font = { bold: true, size: 12, color: { argb: COLOR.blanco } };
  encabezadoConcil.fill = relleno("FF595959");
  encabezadoConcil.alignment = { horizontal: "center", vertical: "middle" };
  ["Ingresos de boletas", "Aportes empleador", "Total esperado", "Debe del detalle", "Diferencia"].forEach((t, k) => {
    hoja.mergeCells(5, totalColumnas + 1 + k, 6, totalColumnas + 1 + k);
    const celda = hoja.getCell(5, totalColumnas + 1 + k);
    celda.value = t;
    celda.font = { bold: true, color: { argb: COLOR.blanco } };
    celda.fill = relleno("FF595959");
    celda.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    celda.border = BORDES;
    hoja.getColumn(totalColumnas + 1 + k).width = 16;
  });

  // Totales: suma del detalle (fórmula), total de la línea del asiento y diferencia
  const ultima = primera + trabajadores.length - 1;
  const filaSuma = ultima + 1;
  const filaAsiento = ultima + 2;
  const filaDiferencia = ultima + 3;
  [[filaSuma, "TOTAL DEL DETALLE"], [filaAsiento, "TOTAL DEL ASIENTO"], [filaDiferencia, "DIFERENCIA"]].forEach(([f, texto]) => {
    hoja.mergeCells(f, 1, f, 2);
    const celda = hoja.getCell(f, 1);
    celda.value = texto;
    celda.font = { bold: true, color: { argb: COLOR.blanco } };
    celda.fill = relleno(COLOR.titulo);
    celda.alignment = { horizontal: "right" };
    celda.border = BORDES;
  });
  columnasCuenta.forEach((cuenta, i) => {
    const col = i + 3;
    const letra = letraColumna(col);
    const suma = trabajadores.reduce((s, t) => s + (cuenta.lado === "debe" ? 1 : -1) * montoDeCuenta(t, cuenta), 0);
    const totalLinea = cuenta.lado === "debe" ? cuenta.debe : cuenta.haber;
    const diferencia = Math.round((suma - totalLinea) * 100) / 100;
    const colores = GRUPO[cuenta.lado];
    const escribir = (fila, valor, relleno_, negrita = true, color = COLOR.titulo) => {
      const celda = hoja.getCell(fila, col);
      celda.value = valor;
      celda.numFmt = FORMATO_MONEDA;
      celda.font = { bold: negrita, color: { argb: color } };
      celda.fill = relleno(relleno_);
      celda.alignment = { horizontal: "right" };
      celda.border = BORDES;
    };
    escribir(filaSuma, trabajadores.length ? { formula: `SUM(${letra}${primera}:${letra}${ultima})`, result: suma } : 0, colores.total);
    escribir(filaAsiento, totalLinea, colores.total);
    // Verde si el detalle explica el total; rojo si no cuadra
    escribir(filaDiferencia, { formula: `ROUND(${letra}${filaSuma}-${letra}${filaAsiento},2)`, result: diferencia }, diferencia === 0 ? "FFE2EFDA" : "FFF8CBAD", true, diferencia === 0 ? "FF375623" : "FFC00000");
  });
  hoja.getRow(filaSuma).height = 20;
};

/**
 * Detalle de las provisiones del mes por trabajador: base y monto de cada beneficio (gratificación, bonificación, CTS, vacaciones).
 */
const hojaDetalleProvisiones = (libro, vista, subtitulo) => {
  const filas = vista.provisiones?.detalle || [];
  if (!filas.length) return;
  const beneficios = [["GRATIFICACION", "Gratificación"], ["BONIFICACION", "Bonificación"], ["CTS", "CTS"], ["VACACIONES", "Vacaciones"]];
  const hoja = libro.addWorksheet("Detalle de provisiones", { views: [{ showGridLines: false, state: "frozen", xSplit: 2, ySplit: 5 }] });
  const columnas = 2 + beneficios.length * 2;
  titulo(hoja, "DETALLE DE LAS PROVISIONES DEL MES POR TRABAJADOR", subtitulo, columnas);
  hoja.getColumn(1).width = 6;
  hoja.getColumn(2).width = 42;
  [["N.º", 1], ["NOMBRES Y APELLIDOS", 2]].forEach(([t, c]) => {
    hoja.mergeCells(4, c, 5, c);
    const celda = hoja.getCell(4, c);
    celda.value = t;
    celda.font = { bold: true, color: { argb: COLOR.blanco } };
    celda.fill = relleno(COLOR.titulo);
    celda.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    celda.border = BORDES;
  });
  const paleta = [GRUPO.debe, GRUPO.haber, GRUPO.debe, GRUPO.haber];
  beneficios.forEach(([, etiqueta], i) => {
    const col = 3 + i * 2;
    hoja.mergeCells(4, col, 4, col + 1);
    const g = hoja.getCell(4, col);
    g.value = etiqueta.toUpperCase();
    g.font = { bold: true, color: { argb: COLOR.blanco } };
    g.fill = relleno(paleta[i].fuerte);
    g.alignment = { horizontal: "center" };
    ["Base", "Provisión"].forEach((t, k) => {
      hoja.getColumn(col + k).width = 15;
      const celda = hoja.getCell(5, col + k);
      celda.value = t;
      celda.font = { bold: true, color: { argb: COLOR.blanco } };
      celda.fill = relleno(paleta[i].fuerte);
      celda.alignment = { horizontal: "center" };
      celda.border = BORDES;
    });
  });
  const personas = new Map();
  filas.forEach((f) => {
    const p = personas.get(f.personalId) || { nombre: f.nombre };
    p[f.tipoBeneficio] = { base: f.base, monto: f.monto };
    personas.set(f.personalId, p);
  });
  const lista = [...personas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const primera = 6;
  lista.forEach((p, indice) => {
    const r = hoja.getRow(primera + indice);
    r.getCell(1).value = indice + 1;
    r.getCell(1).alignment = { horizontal: "center" };
    r.getCell(2).value = p.nombre;
    for (let c = 1; c <= 2; c += 1) r.getCell(c).border = BORDES;
    beneficios.forEach(([clave], i) => {
      ["base", "monto"].forEach((campo, k) => {
        const celda = r.getCell(3 + i * 2 + k);
        celda.value = Number(p[clave]?.[campo] || 0);
        celda.numFmt = FORMATO_MONEDA;
        celda.alignment = { horizontal: "right" };
        celda.fill = relleno(indice % 2 === 1 ? paleta[i].total : paleta[i].suave);
        celda.border = BORDES;
      });
    });
  });
  const filaTotal = primera + lista.length;
  hoja.mergeCells(filaTotal, 1, filaTotal, 2);
  const etiqueta = hoja.getCell(filaTotal, 1);
  etiqueta.value = "TOTAL";
  etiqueta.font = { bold: true, color: { argb: COLOR.blanco } };
  etiqueta.fill = relleno(COLOR.titulo);
  etiqueta.alignment = { horizontal: "right" };
  etiqueta.border = BORDES;
  for (let c = 3; c <= columnas; c += 1) {
    const letra = letraColumna(c);
    const suma = lista.reduce((s, p) => s + Number(p[beneficios[Math.floor((c - 3) / 2)][0]]?.[(c - 3) % 2 === 0 ? "base" : "monto"] || 0), 0);
    const celda = hoja.getCell(filaTotal, c);
    celda.value = { formula: `SUM(${letra}${primera}:${letra}${filaTotal - 1})`, result: suma };
    celda.numFmt = FORMATO_MONEDA;
    celda.font = { bold: true, color: { argb: COLOR.titulo } };
    celda.fill = relleno(paleta[Math.floor((c - 3) / 2)].total);
    celda.alignment = { horizontal: "right" };
    celda.border = BORDES;
  }
};

const sumar = (lineas, campo) => (lineas || []).reduce((s, l) => s + Number(l[campo] || 0), 0);

/**
 * @param {object} vista Vista previa o cierre devuelto por el servicio (lo que muestra el diálogo)
 * @param {Array} provisiones Provisiones acumuladas por trabajador
 * @returns {Promise<Blob>} Excel generado
 */
export async function generarCierreMensualExcel(vista, provisiones = []) {
  const periodo = `${NOMBRE_MES[(vista.mes || 1) - 1]} ${vista.anio}`;
  const subtitulo = `Periodo: ${periodo}  |  Generado el ${new Date().toLocaleString("es-PE")}`;
  const libro = new ExcelJS.Workbook();
  libro.creator = "ERP Megui";
  libro.created = new Date();

  // ── Hoja 1: resumen (planillas del mes, estado del cierre y avisos que impiden contabilizar) ──
  const resumen = libro.addWorksheet("Resumen", { views: [{ showGridLines: false }] });
  titulo(resumen, "CIERRE MENSUAL DE PLANILLAS", subtitulo, 3);
  let fila = 4;
  fila = seccion(resumen, fila, "Planillas del mes", 3);
  fila = tabla(
    resumen,
    fila,
    [
      { titulo: "N.º", campo: "__n", ancho: 14, tipo: "centro" },
      { titulo: "Planilla", campo: "descripcion", ancho: 60 },
      { titulo: "Estado", valor: (p) => (p.estadoId === 149 ? "Aprobada por gerencia" : "Pendiente de aprobación"), ancho: 28, tipo: "centro" },
    ],
    (vista.planillas || []).map((p, i) => ({ ...p, __n: i + 1 })),
  );

  fila = seccion(resumen, fila, "Estado del cierre", 3);
  const estado = vista.cierre ? "Mes contabilizado" : vista.puedeContabilizar ? "Listo para contabilizar" : "Con avisos: no se puede contabilizar";
  fila = tabla(
    resumen,
    fila,
    [
      { titulo: "Concepto", campo: "concepto", ancho: 14, tipo: "texto" },
      { titulo: "Detalle", campo: "detalle", ancho: 60 },
      { titulo: "", campo: "vacio", ancho: 28 },
    ],
    [
      { concepto: "Estado", detalle: estado },
      { concepto: "Total debe", detalle: sumar(vista.lineas, "debe").toLocaleString("es-PE", { minimumFractionDigits: 2 }) },
      { concepto: "Total haber", detalle: sumar(vista.lineas, "haber").toLocaleString("es-PE", { minimumFractionDigits: 2 }) },
    ],
  );

  if ((vista.bloqueos || []).length) {
    fila = seccion(resumen, fila, "Avisos que impiden contabilizar", 3);
    vista.bloqueos.forEach((aviso) => {
      resumen.mergeCells(fila, 1, fila, 3);
      const celda = resumen.getCell(fila, 1);
      celda.value = aviso;
      celda.font = { color: { argb: COLOR.textoAviso } };
      celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.aviso } };
      celda.alignment = { wrapText: true, vertical: "middle" };
      celda.border = BORDES;
      resumen.getRow(fila).height = 32;
      fila += 1;
    });
  }

  // ── Hoja 2: asiento consolidado del mes ──
  const asiento = libro.addWorksheet("Asiento consolidado", { views: [{ showGridLines: false, state: "frozen", ySplit: 4 }] });
  titulo(asiento, "ASIENTO CONSOLIDADO DEL MES", subtitulo, 4);
  tabla(asiento, 4, COLUMNAS_ASIENTO, vista.lineas || [], { debe: sumar(vista.lineas, "debe"), haber: sumar(vista.lineas, "haber") });

  // ── Hoja 3: detalle del asiento por trabajador (matriz trabajador x cuenta) para corroborar de dónde sale cada total ──
  matrizDetalleAsiento(libro, vista, subtitulo);

  hojaDetalleProvisiones(libro, vista, subtitulo);

  // ── Hoja: asientos independientes de provisión (uno por beneficio) ──
  const asientosProvision = vista.provisiones?.asientos || [];
  if (asientosProvision.length) {
    const hojaProv = libro.addWorksheet("Asientos de provisión", { views: [{ showGridLines: false }] });
    titulo(hojaProv, "ASIENTOS INDEPENDIENTES DE PROVISIÓN", subtitulo, 4);
    let f = 4;
    asientosProvision.forEach((a) => {
      f = seccion(hojaProv, f, a.glosa, 4);
      f = tabla(hojaProv, f, COLUMNAS_ASIENTO, a.lineas || [], { debe: sumar(a.lineas, "debe"), haber: sumar(a.lineas, "haber") });
    });
  }

  // ── Hoja 4: provisiones acumuladas por trabajador ──
  const hojaTrab = libro.addWorksheet("Provisiones por trabajador", { views: [{ showGridLines: false, state: "frozen", ySplit: 4 }] });
  titulo(hojaTrab, "PROVISIONES ACUMULADAS POR TRABAJADOR (RESPALDAN LAS LIQUIDACIONES)", subtitulo, 5);
  tabla(
    hojaTrab,
    4,
    [
      { titulo: "Trabajador", campo: "trabajador", ancho: 48 },
      { titulo: "Gratificación", campo: "GRATIFICACION", ancho: 16, tipo: "moneda" },
      { titulo: "Bonificación", campo: "BONIFICACION", ancho: 16, tipo: "moneda" },
      { titulo: "CTS", campo: "CTS", ancho: 16, tipo: "moneda" },
      { titulo: "Vacaciones", campo: "VACACIONES", ancho: 16, tipo: "moneda" },
    ],
    provisiones,
    {
      GRATIFICACION: sumar(provisiones, "GRATIFICACION"),
      BONIFICACION: sumar(provisiones, "BONIFICACION"),
      CTS: sumar(provisiones, "CTS"),
      VACACIONES: sumar(provisiones, "VACACIONES"),
    },
  );

  // ── Hoja 5: deudas tributarias que se generan ──
  const hojaDeudas = libro.addWorksheet("Deudas tributarias", { views: [{ showGridLines: false, state: "frozen", ySplit: 4 }] });
  titulo(hojaDeudas, "DEUDAS TRIBUTARIAS QUE SE GENERAN (SE PAGAN EN TESORERÍA)", subtitulo, 4);
  tabla(
    hojaDeudas,
    4,
    [
      { titulo: "Tipo de deuda", campo: "tipo", ancho: 44 },
      { titulo: "Cuenta", campo: "codigoCuenta", ancho: 14, tipo: "centro" },
      { titulo: "Monto", campo: "monto", ancho: 16, tipo: "moneda" },
      {
        titulo: "Vencimiento",
        valor: (d) => (d.fechaVencimiento ? new Date(d.fechaVencimiento).toLocaleDateString("es-PE") : "Falta vencimiento"),
        ancho: 20,
        tipo: "centro",
      },
    ],
    vista.deudas || [],
    { monto: sumar(vista.deudas, "monto") },
  );

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
