// PN1-06: muelles de tablas sobre el agua. Un muelle es un rectángulo (x0..x1, y0..y1) con su
// tablado a `deck` m sobre el mar en reposo. De él salen tres cosas: las celdas de la rejilla que
// se vuelven pisables aunque haya agua debajo (`pages.ts`), la altura a la que se pisa
// (`SwitchableHeightField`) y los tramos de muelle de Codex que se dibujan (`main.ts`).
// Puro: sin DOM ni render.

export interface PierDef {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    /** Altura del tablado sobre el nivel del mar en reposo (m). */
    deck: number;
}

/** Tramo `escena_muelle_tramo` de `escenografia_regional.glb` (CDX-VIEJO-02), medido sobre el GLB. */
export const PIER_SECTION = {
    node: 'escena_muelle_tramo',
    /** Largo (X del modelo) y ancho (Z) de un tramo. */
    length: 3.52,
    width: 2.8,
    /** Cara de arriba de las tablas sobre el origen del modelo. */
    deckTop: 0.9,
} as const;

/** ¿Cae (x, y) sobre el tablado? */
export function onPier(p: PierDef, x: number, y: number, margin = 0): boolean {
    return x >= p.x0 - margin && x <= p.x1 + margin && y >= p.y0 - margin && y <= p.y1 + margin;
}

/** El muelle bajo (x, y), o null. */
export function pierAt(piers: readonly PierDef[], x: number, y: number): PierDef | null {
    for (const p of piers) if (onPier(p, x, y)) return p;
    return null;
}

/**
 * Tramos que cubren el muelle a lo largo de su lado mayor, sin pasarse de los extremos (el último
 * se solapa con el anterior si el largo no es múltiplo del tramo). `rotDeg` gira el largo del
 * modelo (su X) hacia el lado mayor.
 */
export function pierSections(p: PierDef): Array<{ x: number; y: number; rotDeg: number }> {
    const alongX = p.x1 - p.x0 >= p.y1 - p.y0;
    const a0 = alongX ? p.x0 : p.y0;
    const a1 = alongX ? p.x1 : p.y1;
    const mid = alongX ? (p.y0 + p.y1) / 2 : (p.x0 + p.x1) / 2;
    const L = PIER_SECTION.length;
    const n = Math.max(1, Math.ceil((a1 - a0) / L - 1e-6));
    const out: Array<{ x: number; y: number; rotDeg: number }> = [];
    for (let i = 0; i < n; i++) {
        const c = Math.min(a0 + L / 2 + i * L, a1 - L / 2);
        out.push(alongX ? { x: c, y: mid, rotDeg: 0 } : { x: mid, y: c, rotDeg: 90 });
    }
    return out;
}
