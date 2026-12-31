// Ritmo de los gestos de hechizo (creador, 2026-12-30: «los mas potentes deberian castearse y los mas
// debiles tener animaciones mas rapidas»). Solo aspecto: no cambia cuándo pega nada.

/** Velocidad de un clip de hechizo para que su impacto (`t` de `seconds`) caiga al final del aviso. */
export function spellSpeed(t: number, seconds: number, telegraphSeconds: number): number {
    return Math.min(3, Math.max(0.25, (t * seconds) / Math.max(0.05, telegraphSeconds)));
}

/** Velocidad del gesto de un hechizo sin preparación: cuanto más barato, más suelto. */
export function castPace(resourceCost: number, castTime: number): number {
    if (castTime > 0) return 1;
    return resourceCost <= 16 ? 1.5 : resourceCost <= 24 ? 1.25 : 1;
}
