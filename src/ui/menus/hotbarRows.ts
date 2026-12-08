// UI-PUL-04 (creador, 2026-12-07): la barra de hechizos no enseña filas vacías que el personaje aún
// no usa. Lógica pura: qué filas de la barra están «sin usar» (vacías y sin nada debajo).

/**
 * Para cada fila, si está sin usar: no es la primera y ni ella ni las que vienen después tienen
 * ningún hechizo. Una fila vacía entre dos con hechizos sí se enseña (el jugador la dejó así).
 */
export function unusedHotbarRows(spellIds: readonly (string | null | undefined)[], rowSize: number): boolean[] {
    const rows = Math.max(1, Math.ceil(spellIds.length / Math.max(1, rowSize)));
    let lastUsed = 0;
    for (let r = 0; r < rows; r++)
        if (spellIds.slice(r * rowSize, (r + 1) * rowSize).some((id) => !!id)) lastUsed = r;
    return Array.from({ length: rows }, (_, r) => r > lastUsed);
}
