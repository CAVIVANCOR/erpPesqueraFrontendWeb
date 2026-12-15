// src/utils/agruparDeudasPorTrabajador.js
// Pago de deudas del personal: cada rubro (sueldos, asignación familiar, movilidad...) es una deuda distinta porque cada uno tiene su cuenta contable,
// pero quien paga (la cajera) solo necesita ver UNA línea por trabajador con su neto. Esta función agrupa la distribución del pago por trabajador y deja
// el detalle por rubro para desplegarlo. Solo cambia la presentación: los pagos, saldos y asientos siguen siendo por deuda.

const aCentimos = (valor) => Math.round(Number(valor || 0) * 100);

/**
 * @param {Array<{personalId?, personal, tipoDeuda, montoAplicado, nuevoSaldo}>} distribucion - `distribucion` devuelta por el backend al pagar
 * @returns {Array<{clave, personalId, personal, montoAplicado, nuevoSaldo, detalle}>} una fila por trabajador, en el orden en que aparece
 */
export function agruparDistribucionPorTrabajador(distribucion = []) {
  const grupos = new Map();
  for (const fila of distribucion) {
    const clave = String(fila.personalId ?? fila.personal);
    if (!grupos.has(clave)) {
      grupos.set(clave, { clave, personalId: fila.personalId ?? null, personal: fila.personal, centimosAplicado: 0, centimosSaldo: 0, detalle: [] });
    }
    const grupo = grupos.get(clave);
    grupo.centimosAplicado += aCentimos(fila.montoAplicado);
    grupo.centimosSaldo += aCentimos(fila.nuevoSaldo);
    grupo.detalle.push(fila);
  }
  return [...grupos.values()].map(({ centimosAplicado, centimosSaldo, ...grupo }) => ({
    ...grupo,
    montoAplicado: centimosAplicado / 100,
    nuevoSaldo: centimosSaldo / 100,
  }));
}
