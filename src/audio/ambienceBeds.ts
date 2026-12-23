/**
 * AUD-COCUYERA (creador, 2026-12-23, «A y C»): qué capas de ambiente suenan según el sitio.
 *
 * Lógica pura, sin Web Audio. La receta en vivo (pájaros, grillos, viento) es el ambiente de
 * fuera; un lecho de zona la sustituye según su peso (de noche en La Cocuyera), agua incluida,
 * porque el lecho ya la trae; en los pisos de mazmorra la receta de fuera calla y suena el
 * lecho de esa mazmorra, si tiene. Los cambios de sitio se funden con `approachLayers`.
 */
import type { AmbienceBedDef, AmbienceDef } from './data';

/** Dónde está el jugador: zona del mundo abierto y, en un piso de mazmorra, su id. */
export interface AmbiencePlace {
    zone: string | null;
    dungeon: string | null;
}

/** Pesos 0–1 de la receta en vivo y de cada lecho por id (el lecho los multiplica por su `gain`). */
export interface AmbienceLayers {
    /** Pájaros, grillos y viento de la receta en vivo. */
    outdoor: number;
    /** Capa de agua de la receta en vivo (estanques y charcas). */
    water: number;
    beds: Record<string, number>;
}

function timeWeight(bed: AmbienceBedDef, day: number): number {
    if (bed.time === 'night') return 1 - day;
    if (bed.time === 'day') return day;
    return 1;
}

/** Capas objetivo para un sitio y una hora (`day`: 0 noche, 1 día). */
export function ambienceLayers(def: AmbienceDef, place: AmbiencePlace, day: number): AmbienceLayers {
    const beds: Record<string, number> = {};
    for (const bed of def.beds) beds[bed.id] = 0;
    if (place.dungeon !== null) {
        for (const bed of def.beds) if (bed.dungeon === place.dungeon) beds[bed.id] = 1;
        // Bajo tierra no hay pájaros ni grillos de fuera; las pozas del piso sí suenan.
        return { outdoor: 0, water: 1, beds };
    }
    let cover = 0;
    for (const bed of def.beds) {
        if (bed.zone === null || bed.zone !== place.zone) continue;
        const w = Math.max(0, Math.min(1, timeWeight(bed, day)));
        beds[bed.id] = w;
        cover = Math.max(cover, w);
    }
    return { outdoor: 1 - cover, water: 1 - cover, beds };
}

/** Acerca `from` a `to` como mucho `dt / fadeSeconds` por capa (fundido lineal). */
export function approachLayers(
    from: AmbienceLayers,
    to: AmbienceLayers,
    dt: number,
    fadeSeconds: number,
): AmbienceLayers {
    const step = fadeSeconds > 0 ? dt / fadeSeconds : 1;
    const go = (a: number, b: number): number => (Math.abs(b - a) <= step ? b : a + Math.sign(b - a) * step);
    const beds: Record<string, number> = {};
    for (const id of new Set([...Object.keys(from.beds), ...Object.keys(to.beds)]))
        beds[id] = go(from.beds[id] ?? 0, to.beds[id] ?? 0);
    return { outdoor: go(from.outdoor, to.outdoor), water: go(from.water, to.water), beds };
}

/** Distancia a la orilla de la charca más cercana (`ponds`); Infinity si no hay. */
export function pondDistance(def: AmbienceDef, p: { x: number; y: number }): number {
    let best = Infinity;
    for (const c of def.ponds) best = Math.min(best, Math.hypot(p.x - c.x, p.y - c.y) - c.radius);
    return best;
}
