// Superficie bajo los pies del jugador, para elegir el sonido de sus pasos
// (AUD-PUL-01), y el reparto de variaciones sin repetir la misma dos veces
// seguidas. Puro: recibe lo que necesita del mundo en `SurfaceProbe`.
import type { PathDef } from '../sim/paths';
import { pathEdgeDistance } from '../sim/paths';
import type { Rng } from '../core/rng';
import { pondReach, type PondShape } from '../world/pondShape';

export const SURFACES = ['grass', 'path', 'sand', 'wood', 'stone', 'water'] as const;
export type Surface = (typeof SURFACES)[number];

export interface SurfaceProbe {
    /** Piso de mazmorra: losas de piedra. */
    interior: boolean;
    paths: readonly PathDef[];
    ponds: ReadonlyArray<PondShape>;
    /** Muelles (donde se sube a la lancha): tablas de madera. */
    docks: ReadonlyArray<{ x: number; y: number }>;
    seaLevel: number;
    height(x: number, z: number): number;
}

/** Metros alrededor del punto de un muelle que suenan a tablas. */
export const DOCK_RADIUS = 3.5;
/** Por debajo de nivel del mar + esto, la orilla es arena (el terreno la pinta hasta +2,6 y del todo hasta +1,2). */
export const SAND_ABOVE_SEA = 1.9;
/** Distancia al borde de un camino que aún suena a camino (igual que antes de AUD-PUL-01). */
export const PATH_EDGE = 0.4;

/**
 * Separación mínima entre dos pasos que suenan (s). La cadencia sale de la animación, pero si un clip va
 * demasiado acelerado (p. ej. `runSpeed` mal calibrado) no se dispara una ráfaga: como mucho ~4,5 pasos/s.
 */
export const MIN_STEP_GAP = 0.22;

/** ¿Suena este paso? `last` es el instante del anterior que sonó (o -Infinity). */
export function stepAllowed(now: number, last: number): boolean {
    return now - last >= MIN_STEP_GAP;
}

/** Superficie en (x, y). El orden decide los solapes: un muelle sobre la arena suena a madera. */
export function footstepSurface(s: SurfaceProbe, x: number, y: number): Surface {
    if (s.interior) return 'stone';
    for (const d of s.docks) if (Math.hypot(x - d.x, y - d.y) <= DOCK_RADIUS) return 'wood';
    for (const p of s.ponds) if (pondReach(p, x, y) <= p.radius) return 'water';
    if (pathEdgeDistance(s.paths, x, y) < PATH_EDGE) return 'path';
    if (s.height(x, y) < s.seaLevel + SAND_ABOVE_SEA) return 'sand';
    return 'grass';
}

/**
 * Elige una de `n` variaciones al azar sin repetir la anterior (con dos o más).
 * `last` es el índice anterior (-1 al empezar); devuelve el nuevo.
 */
export function pickVariant(rng: Pick<Rng, 'next'>, n: number, last: number): number {
    if (n <= 1) return 0;
    if (last < 0 || last >= n) return Math.min(n - 1, Math.floor(rng.next() * n));
    const k = Math.min(n - 2, Math.floor(rng.next() * (n - 1)));
    return k >= last ? k + 1 : k;
}
