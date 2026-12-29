// Neblina de las fronteras (creador, 2026-12-28: «la zona fuera de los mapas no jugable debería estar
// cubierta por una neblina espesa»). Aquí, sin dibujar nada: cuánto se adentra cada punto en lo que no se pisa.

/** Metros entre puntos del banco de niebla, y puntos por lado del cuadro que acompaña al jugador. */
export const LIMIT_STEP = 4;
export const LIMIT_POINTS = 49;
/** Metros que tiene que andar el jugador para volver a colocar el cuadro. */
export const LIMIT_SNAP = 24;

/**
 * Capas del banco: altura sobre el suelo y metros dentro del límite en los que empieza y termina de
 * cerrarse. Las altas empiezan más adentro: el banco sube como una ladera y no tapa al jugador.
 */
export const LIMIT_LAYERS: readonly { up: number; from: number; to: number }[] = [
    { up: 0.7, from: 0.5, to: 4 },
    { up: 2.4, from: 3, to: 8 },
    { up: 4.8, from: 6.5, to: 13 },
    { up: 8, from: 11, to: 19 },
    { up: 12, from: 17, to: 27 },
];

export interface LimitField {
    x0: number;
    z0: number;
    /** Metros dentro de lo que no se pisa (0 = se pisa), fila a fila hacia el norte. */
    depth: Float32Array;
}

/** Esquina del cuadro para un jugador en (x, z): salta de `LIMIT_SNAP` en `LIMIT_SNAP`. */
export function limitOrigin(x: number, z: number): { x0: number; z0: number } {
    const half = ((LIMIT_POINTS - 1) * LIMIT_STEP) / 2;
    return {
        x0: Math.round(x / LIMIT_SNAP) * LIMIT_SNAP - half,
        z0: Math.round(z / LIMIT_SNAP) * LIMIT_SNAP - half,
    };
}

/** Profundidad de cada punto del cuadro; null si no hay ningún límite a la vista. */
export function limitField(outside: (x: number, z: number) => boolean, x0: number, z0: number): LimitField | null {
    const n = LIMIT_POINTS;
    const depth = new Float32Array(n * n);
    let any = false;
    for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++)
            if (outside(x0 + c * LIMIT_STEP, z0 + r * LIMIT_STEP)) {
                depth[r * n + c] = 1e3;
                any = true;
            }
    if (!any) return null;
    const pull = (c: number, r: number, dc: number, dr: number): void => {
        const cc = c + dc;
        const rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= n || rr >= n) return;
        const i = r * n + c;
        depth[i] = Math.min(depth[i]!, depth[rr * n + cc]! + LIMIT_STEP * Math.hypot(dc, dr));
    };
    for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++)
            for (const [dc, dr] of [
                [-1, 0],
                [0, -1],
                [-1, -1],
                [1, -1],
            ] as const)
                pull(c, r, dc, dr);
    for (let r = n - 1; r >= 0; r--)
        for (let c = n - 1; c >= 0; c--)
            for (const [dc, dr] of [
                [1, 0],
                [0, 1],
                [1, 1],
                [-1, 1],
            ] as const)
                pull(c, r, dc, dr);
    return { x0, z0, depth };
}

/** Desde este cierre el ruido ya no abre huecos: ahí el banco es macizo y tapa hasta el contorno de tinta. */
export const LIMIT_SOLID = 1.5;

/**
 * Vértices del banco y sus triángulos: `veil` deja ver a través y `solid` no. Solo los cuadros que
 * alguna capa tapa. `fade` es el cierre de cada vértice (0 abierto, 1 cerrado).
 */
export function limitBank(
    f: LimitField,
    height: (x: number, z: number) => number,
): { positions: number[]; fade: number[]; veil: number[]; solid: number[] } {
    const n = LIMIT_POINTS;
    const ground = Float32Array.from(f.depth, (_, i) =>
        height(f.x0 + (i % n) * LIMIT_STEP, f.z0 + Math.floor(i / n) * LIMIT_STEP),
    );
    const positions: number[] = [];
    const veil: number[] = [];
    const solid: number[] = [];
    const fade: number[] = [];
    for (const layer of LIMIT_LAYERS) {
        const at = new Int32Array(n * n).fill(-1);
        const vertex = (i: number): number => {
            if (at[i]! < 0) {
                at[i] = fade.length;
                positions.push(
                    f.x0 + (i % n) * LIMIT_STEP,
                    ground[i]! + layer.up,
                    f.z0 + Math.floor(i / n) * LIMIT_STEP,
                );
                fade.push((f.depth[i]! - layer.from) / (layer.to - layer.from));
            }
            return at[i]!;
        };
        for (let r = 0; r + 1 < n; r++)
            for (let c = 0; c + 1 < n; c++) {
                const q = [r * n + c, r * n + c + 1, (r + 1) * n + c + 1, (r + 1) * n + c];
                if (q.every((i) => f.depth[i]! <= layer.from)) continue;
                const [a, b, d, e] = q.map(vertex) as [number, number, number, number];
                const list = [a, b, d, e].every((i) => fade[i]! >= LIMIT_SOLID) ? solid : veil;
                list.push(a, b, d, a, d, e);
            }
    }
    return { positions, fade, veil, solid };
}
