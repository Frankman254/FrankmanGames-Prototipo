// UI-PUL-04 (creador, 2026-12-07): el minimapa era «casi un degradado liso». Sombreado del
// relieve alrededor del jugador, sacado de las alturas del terreno: las laderas al noroeste
// se aclaran y las del sureste se oscurecen; lo llano (agua, playas, llanos) queda intacto.

/** Altura del terreno en metros del mundo (x, z). */
export type HeightSampler = (x: number, z: number) => number;

export interface ReliefTile {
    /** Esquina suroeste del recorte, en metros del mundo. */
    x0: number;
    z0: number;
    /** Lado del recorte en celdas y metros por celda. */
    cells: number;
    cell: number;
    /** RGBA por celda, fila 0 = norte (lista para `putImageData`). */
    rgba: Uint8ClampedArray;
}

/** Recuadro que no se sombrea (la parcela, que ya trae su relieve en la imagen base). */
export interface ReliefSkip {
    x0: number;
    z0: number;
    x1: number;
    z1: number;
}

/**
 * Sombreado de un recorte cuadrado centrado en (cx, cz). Cada celda es negra o blanca
 * translúcida según cuánto mira su ladera a la luz del noroeste; con pendiente cero, alfa 0.
 */
export function reliefTile(
    height: HeightSampler,
    cx: number,
    cz: number,
    cells: number,
    cell: number,
    skip?: ReliefSkip,
    strength = 1,
): ReliefTile {
    const x0 = Math.floor((cx - (cells * cell) / 2) / cell) * cell;
    const z0 = Math.floor((cz - (cells * cell) / 2) / cell) * cell;
    const n = cells + 2;
    const h = new Float32Array(n * n);
    for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) h[j * n + i] = height(x0 + (i - 0.5) * cell, z0 + (j - 0.5) * cell);
    const rgba = new Uint8ClampedArray(cells * cells * 4);
    // Luz del noroeste (x−, z+), algo alta.
    const lx = -Math.SQRT1_2;
    const lz = Math.SQRT1_2;
    for (let j = 0; j < cells; j++) {
        const wz = z0 + (j + 0.5) * cell;
        for (let i = 0; i < cells; i++) {
            const wx = x0 + (i + 0.5) * cell;
            if (skip && wx >= skip.x0 && wx <= skip.x1 && wz >= skip.z0 && wz <= skip.z1) continue;
            const c = (j + 1) * n + (i + 1);
            const dx = (h[c + 1]! - h[c - 1]!) / (2 * cell);
            const dz = (h[c + n]! - h[c - n]!) / (2 * cell);
            // Pendiente hacia la luz: positiva si el terreno sube alejándose de ella (cara iluminada).
            const lit = -(dx * lx + dz * lz);
            const a = Math.min(0.5, Math.abs(lit) * 2.6 * strength);
            if (a < 0.02) continue;
            // Fila 0 = norte: la fila del lienzo crece hacia el sur.
            const o = ((cells - 1 - j) * cells + i) * 4;
            const v = lit > 0 ? 255 : 0;
            rgba[o] = v;
            rgba[o + 1] = v;
            rgba[o + 2] = lit > 0 ? 235 : 10;
            rgba[o + 3] = Math.round(a * (lit > 0 ? 0.6 : 1) * 255);
        }
    }
    return { x0, z0, cells, cell, rgba };
}

/** ¿Hay que rehacer el recorte? Cuando el jugador se aleja más de un cuarto del lado del centro. */
export function reliefNeedsUpdate(tile: ReliefTile | null, x: number, z: number): boolean {
    if (!tile) return true;
    const side = tile.cells * tile.cell;
    const cx = tile.x0 + side / 2;
    const cz = tile.z0 + side / 2;
    return Math.abs(x - cx) > side / 4 || Math.abs(z - cz) > side / 4;
}
