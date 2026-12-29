// PN1-16 (creador, 2026-12-15): en el mapa grande, los iconos que caen en el mismo sitio o
// muy cerca se separan con una animación suave al pasar el ratón por encima y vuelven a su
// sitio al quitarlo. Puro: recibe posiciones en píxeles de pantalla y devuelve desplazamientos.
import type { Vec } from './mapLogic';

/** Un icono del mapa en píxeles de pantalla. `id` lo identifica entre fotogramas. */
export interface SpreadPoint extends Vec {
    id: string;
}

export interface SpreadOptions {
    /** Dos iconos a menos de esta distancia (px) forman un montón. */
    near: number;
    /** El ratón «toca» un montón si está a menos de esta distancia (px) de alguno de sus iconos. */
    reach: number;
    /** Separación mínima entre iconos ya abiertos (px): el corro crece con el número de iconos. */
    gap: number;
}

export const SPREAD_DEFAULTS: SpreadOptions = { near: 14, reach: 20, gap: 30 };

/**
 * Umbrales a la medida del icono (`icon` = radio en px con que se dibuja): dos iconos forman
 * montón cuando se pisan (menos de ~2 radios entre centros) y el corro deja aire entre ellos.
 */
export function spreadOptionsFor(icon: number): SpreadOptions {
    return { near: icon * 1.8, reach: icon * 2.4, gap: icon * 3.2 };
}

/** Montones: grupos de iconos unidos por distancias menores que `near` (componentes conexas). */
export function clusterPoints(points: readonly SpreadPoint[], near: number): number[][] {
    const n = points.length;
    const parent = points.map((_, i) => i);
    const find = (i: number): number => {
        while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
        return i;
    };
    const near2 = near * near;
    for (let i = 0; i < n; i++) {
        const a = points[i]!;
        for (let j = i + 1; j < n; j++) {
            const b = points[j]!;
            if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < near2) parent[find(i)] = find(j);
        }
    }
    const groups = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
        const r = find(i);
        let g = groups.get(r);
        if (!g) groups.set(r, (g = []));
        g.push(i);
    }
    return [...groups.values()];
}

/**
 * Desplazamiento de destino de cada icono: el montón que toca el ratón se abre en corro
 * alrededor de su centro (el primero arriba, en el sentido de las agujas del reloj, en el orden
 * de `id` para que no salte entre fotogramas); los demás iconos se quedan en su sitio.
 */
export function spreadTargets(
    points: readonly SpreadPoint[],
    hover: Vec | null,
    o: SpreadOptions = SPREAD_DEFAULTS,
): Map<string, Vec> {
    const out = new Map<string, Vec>();
    for (const p of points) out.set(p.id, { x: 0, y: 0 });
    if (!hover) return out;
    let best: number[] | null = null;
    let bestD = o.reach;
    for (const g of clusterPoints(points, o.near)) {
        if (g.length < 2) continue;
        for (const i of g) {
            const p = points[i]!;
            const d = Math.hypot(p.x - hover.x, p.y - hover.y);
            if (d <= bestD) {
                bestD = d;
                best = g;
            }
        }
    }
    if (!best) return out;
    const members = best.map((i) => points[i]!).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const cx = members.reduce((s, p) => s + p.x, 0) / members.length;
    const cy = members.reduce((s, p) => s + p.y, 0) / members.length;
    // Radio del corro: que entre `gap` entre vecinos, y nunca menos que el propio `gap`.
    const r = Math.max(o.gap, (o.gap * members.length) / (2 * Math.PI));
    members.forEach((p, k) => {
        const a = -Math.PI / 2 + (k * 2 * Math.PI) / members.length;
        out.set(p.id, { x: cx + Math.cos(a) * r - p.x, y: cy + Math.sin(a) * r - p.y });
    });
    return out;
}

/**
 * Acerca los desplazamientos actuales a los de destino (suavizado exponencial, `rate` por
 * segundo). Devuelve los nuevos y si todavía se están moviendo.
 */
export function easeOffsets(
    current: ReadonlyMap<string, Vec>,
    target: ReadonlyMap<string, Vec>,
    dt: number,
    rate = 14,
): { offsets: Map<string, Vec>; moving: boolean } {
    const k = 1 - Math.exp(-rate * Math.max(0, dt));
    const offsets = new Map<string, Vec>();
    let moving = false;
    for (const [id, t] of target) {
        const c = current.get(id) ?? { x: 0, y: 0 };
        let x = c.x + (t.x - c.x) * k;
        let y = c.y + (t.y - c.y) * k;
        if (Math.abs(t.x - x) < 0.2 && Math.abs(t.y - y) < 0.2) {
            x = t.x;
            y = t.y;
        } else moving = true;
        offsets.set(id, { x, y });
    }
    return { offsets, moving };
}

/**
 * MAPA-04: iconos del minimapa que se pisan. Queda dibujado el primero de cada corro (el orden de la
 * lista no cambia entre fotogramas, así que no salta) con cuántos representa.
 */
export function thinPoints<T extends Vec>(points: readonly T[], near: number): { at: T; count: number }[] {
    const kept: { at: T; count: number }[] = [];
    const near2 = near * near;
    for (const p of points) {
        const host = kept.find((k) => (k.at.x - p.x) ** 2 + (k.at.y - p.y) ** 2 < near2);
        if (host) host.count++;
        else kept.push({ at: p, count: 1 });
    }
    return kept;
}
