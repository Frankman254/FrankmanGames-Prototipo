// Mapas aparte con su propio dibujo: la barriada (JL-217) y la isla de Navidad (NAV-VIDA-01). Lo
// comparten el minimapa y el mapa grande.
import { NAVIDAD, navidadBounds, navidadPiedra } from '../../world/navidad';
import { barriadaStoneWorldPos, barriadaWorldBounds, drawBarriadaMinimap } from './barriadaMap';
import type { Vec } from './mapLogic';
import { drawNavidadMinimap } from './navidadMap';

/** Interior sin rejilla de mapa, pero con su propio dibujo de calles (JL-217). */
export const BARRIADA_NAME = 'Praderas del Norte';

export interface ApartMap {
    draw: typeof drawBarriadaMinimap;
    /** Piedra de viaje que devuelve al mundo. */
    stone: () => Vec;
    bounds: () => { x0: number; y0: number; x1: number; y1: number };
}

const APART: Readonly<Record<string, ApartMap>> = {
    [BARRIADA_NAME]: { draw: drawBarriadaMinimap, stone: barriadaStoneWorldPos, bounds: barriadaWorldBounds },
    [NAVIDAD.nombre]: { draw: drawNavidadMinimap, stone: () => navidadPiedra(), bounds: () => navidadBounds() },
};

export function apartMap(inside: string | null | undefined): ApartMap | null {
    return (inside && APART[inside]) || null;
}

/** ¿Está el punto dentro de ese mapa aparte? */
export function inApart(m: ApartMap, p: Vec): boolean {
    const b = m.bounds();
    return p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1;
}
