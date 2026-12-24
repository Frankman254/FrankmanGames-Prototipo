// PN1-28 (creador, 2026-12-16): «errores con los botones de 1,2,3 de la barra de hechizos. esos
// podemos usar un + y - para agregar barras o para quitar /desactivar si el modo de la interfaz es
// el separado entonces cada barra debe tener sus controles».
//
// Lógica pura de qué filas de la barra de hechizos se ven. Cada fila tiene un estado:
//   0 = quitada por el jugador (−),
//   1 = de serie: se ve si tiene hechizos o los tiene alguna de después (UI-PUL-04). BAR-02 (creador,
//       2026-12-24): todas las filas empiezan así; un hechizo no se queda escondido en una fila oculta,
//   2 = añadida por el jugador (+): se ve aunque esté vacía.
// La fila 1 siempre se ve. Antes los botones 1, 2 y 3 subían un contador, pero una fila vacía
// seguía escondida por UI-PUL-04 y el botón parecía no hacer nada.

export type RowState = 0 | 1 | 2;

/** Lo guardado: «2» (número de filas, versión anterior) o una cifra por fila («120»). */
export function parseRowStates(raw: string | null, rows: number): RowState[] {
    const out: RowState[] = Array.from({ length: rows }, () => 1);
    if (raw === null) return out;
    if (/^[1-9]$/.test(raw)) {
        const n = Number(raw);
        return out.map((_, r) => (r < n ? 1 : 0));
    }
    if (!/^[012]+$/.test(raw)) return out;
    for (let r = 0; r < rows && r < raw.length; r++) out[r] = Number(raw[r]) as RowState;
    if (rows > 0 && out[0] === 0) out[0] = 1;
    return out;
}

export function serializeRowStates(states: readonly RowState[]): string {
    return states.join('');
}

/** Si la fila `r` se ve, con `unused` de `unusedHotbarRows`. */
export function rowVisible(states: readonly RowState[], unused: readonly boolean[], r: number): boolean {
    if (r === 0) return true;
    const s = states[r] ?? 0;
    return s === 2 || (s === 1 && unused[r] !== true);
}

export function canAddRow(states: readonly RowState[], unused: readonly boolean[]): boolean {
    return states.some((_, r) => !rowVisible(states, unused, r));
}

/** «+»: la primera fila que no se ve pasa a verse, aunque esté vacía. Null si ya se ven todas. */
export function addRow(states: readonly RowState[], unused: readonly boolean[]): RowState[] | null {
    const r = states.findIndex((_, i) => !rowVisible(states, unused, i));
    if (r < 0) return null;
    const out = [...states];
    out[r] = 2;
    return out;
}

export function canRemoveRow(states: readonly RowState[], unused: readonly boolean[], r?: number): boolean {
    return removeTarget(states, unused, r) !== null;
}

/**
 * «−»: quita la fila `r` (el control de esa fila, con la barra separada) o, sin `r`, la última que
 * se ve (el control único de la barra unida). La fila 1 no se quita. Null si no hay nada que quitar.
 */
export function removeRow(states: readonly RowState[], unused: readonly boolean[], r?: number): RowState[] | null {
    const target = removeTarget(states, unused, r);
    if (target === null) return null;
    const out = [...states];
    out[target] = 0;
    return out;
}

function removeTarget(states: readonly RowState[], unused: readonly boolean[], r?: number): number | null {
    if (r !== undefined) return r > 0 && r < states.length && rowVisible(states, unused, r) ? r : null;
    for (let i = states.length - 1; i > 0; i--) if (rowVisible(states, unused, i)) return i;
    return null;
}
