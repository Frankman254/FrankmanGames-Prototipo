// Escaleras altas de la cripta (CDX-MAZ-00, Codex; integración pedida por el creador el 2026-12-09):
// el personaje camina hasta el primer peldaño, recorre la escalera y cambia de piso al entrar en la
// penumbra del final. Medidas de `work/codex-cdxmaz00/geometria.json` y de las mallas de
// `assets/models/mazmorra.glb`, pasadas al eje del juego: x hacia el primer peldaño, z lateral
// (el «y» de Blender), h = altura.
//
// Sólo los dos diseños rectos: su planta es un rectángulo que se ajusta a la rejilla, de modo que
// el hueco de una bajada coincide con baldosas enteras. Las espirales esperan a que Codex fije por
// dónde se entra a su tambor.

import type { Vec2 } from '../core/vec2';

export type TallStairKind = 'up' | 'down';

export interface TallStairDesign {
    id: string;
    /** Malla de la escalera y fondo oscuro del arco, en mazmorra.glb. */
    node: string;
    backdrop: string;
    /** Largo total del modelo con el fondo (m, sin escalar) y semiancho lateral. */
    length: number;
    halfWidth: number;
    /** Recorrido del pie: [x, z, h] sin escalar. */
    path: ReadonlyArray<readonly [number, number, number]>;
    /** Fracción del recorrido donde empieza la penumbra (se cambia de piso). */
    darkFrom: number;
}

function straightPath(run: number, steps: number, rise: number, sign: 1 | -1): Array<[number, number, number]> {
    const tread = run / steps;
    const pts: Array<[number, number, number]> = [[0, 0, 0]];
    for (let i = 0; i < steps; i++) pts.push([tread * (i + 0.5), 0, sign * rise * (i + 1)]);
    pts.push([run, 0, sign * rise * steps]);
    return pts;
}

const RISE = 0.18;

/** Diseños por tipo; el piso n usa el (n mod 2). */
export const TALL_STAIR_DESIGNS: Record<TallStairKind, readonly TallStairDesign[]> = {
    up: [
        {
            id: 'recta_caliza',
            node: 'd_escalera_recta_caliza_subida',
            backdrop: 'd_escalera_recta_caliza_subida_fondo',
            length: 5.11,
            halfWidth: 1.23,
            path: straightPath(4.2, 15, RISE, 1),
            darkFrom: 0.57,
        },
        {
            id: 'recta_terracota',
            node: 'd_escalera_recta_terracota_subida',
            backdrop: 'd_escalera_recta_terracota_subida_fondo',
            length: 6.47,
            halfWidth: 1.23,
            path: straightPath(5.56, 16, RISE, 1),
            darkFrom: 0.57,
        },
    ],
    down: [
        {
            id: 'recta_caliza',
            node: 'd_escalera_recta_caliza_bajada',
            backdrop: 'd_escalera_recta_caliza_bajada_fondo',
            length: 5.11,
            halfWidth: 1.23,
            path: straightPath(4.2, 15, RISE, -1),
            darkFrom: 0.57,
        },
        {
            id: 'recta_terracota',
            node: 'd_escalera_recta_terracota_bajada',
            backdrop: 'd_escalera_recta_terracota_bajada_fondo',
            length: 6.47,
            halfWidth: 1.23,
            path: straightPath(5.56, 16, RISE, -1),
            darkFrom: 0.57,
        },
    ],
};

/** Baldosas que ocupa: `TALL_STAIR_CELLS_LONG` hacia delante y `TALL_STAIR_CELLS_WIDE` de ancho. */
export const TALL_STAIR_CELLS_LONG = 4;
export const TALL_STAIR_CELLS_WIDE = 3;

/** Escalera alta ya colocada en un piso. */
export interface TallStairPlacement {
    design: TallStairDesign;
    kind: TallStairKind;
    /** Baldosa desde la que se entra (queda libre); el jugador va hasta su centro. */
    anchor: { c: number; r: number };
    /** Dirección hacia los peldaños, en baldosas (una de las cuatro). */
    dir: { dc: number; dr: number };
    /** Borde de entrada (m): el origen del modelo. */
    origin: Vec2;
    /** Giro Y del modelo (radianes), con el mismo convenio que `DungeonStairs.rotation`. */
    rotation: number;
    /** Escala del modelo para llenar las baldosas: [largo, ancho]. */
    scale: [number, number];
    /** Baldosas ocupadas (sólidas; en una bajada, sin suelo). */
    cells: Array<{ c: number; r: number }>;
}

export function tallStairDesign(kind: TallStairKind, floorIndex: number): TallStairDesign {
    const list = TALL_STAIR_DESIGNS[kind];
    return list[floorIndex % list.length]!;
}

/** Baldosas que ocuparía la escalera entrando desde `anchor` en la dirección `dir`. */
export function tallStairCells(
    anchor: { c: number; r: number },
    dir: { dc: number; dr: number },
): Array<{ c: number; r: number }> {
    const out: Array<{ c: number; r: number }> = [];
    const side = { dc: -dir.dr, dr: dir.dc };
    const half = (TALL_STAIR_CELLS_WIDE - 1) / 2;
    for (let k = 1; k <= TALL_STAIR_CELLS_LONG; k++)
        for (let s = -half; s <= half; s++)
            out.push({ c: anchor.c + dir.dc * k + side.dc * s, r: anchor.r + dir.dr * k + side.dr * s });
    return out;
}

export function placeTallStair(
    design: TallStairDesign,
    kind: TallStairKind,
    anchor: { c: number; r: number },
    dir: { dc: number; dr: number },
    ts: number,
): TallStairPlacement {
    const origin = { x: (anchor.c + 0.5 + dir.dc * 0.5) * ts, y: (anchor.r + 0.5 + dir.dr * 0.5) * ts };
    return {
        design,
        kind,
        anchor,
        dir,
        origin,
        rotation: Math.atan2(-dir.dr, dir.dc),
        scale: [(TALL_STAIR_CELLS_LONG * ts) / design.length, (TALL_STAIR_CELLS_WIDE * ts) / (2 * design.halfWidth)],
        cells: tallStairCells(anchor, dir),
    };
}

/** Recorrido del pie en el mundo: puntos {x, y, h} desde el centro de la baldosa de entrada. */
export function tallStairWalk(p: TallStairPlacement, ts: number): Array<{ x: number; y: number; h: number }> {
    const start = { x: (p.anchor.c + 0.5) * ts, y: (p.anchor.r + 0.5) * ts, h: 0 };
    const pts = p.design.path.map(([x, z, h]) => {
        const lx = x * p.scale[0];
        const lz = z * p.scale[1];
        // Eje del juego: delante = dir, lado = (−dr, dc).
        return { x: p.origin.x + p.dir.dc * lx - p.dir.dr * lz, y: p.origin.y + p.dir.dr * lx + p.dir.dc * lz, h };
    });
    return [start, ...pts];
}

/** Punto a la distancia `t` (0–1) del recorrido. */
export function walkAt(
    pts: ReadonlyArray<{ x: number; y: number; h: number }>,
    t: number,
): { x: number; y: number; h: number } {
    const seg: number[] = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
        const d = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
        seg.push(d);
        total += d;
    }
    let want = Math.max(0, Math.min(1, t)) * total;
    for (let i = 1; i < pts.length; i++) {
        const d = seg[i - 1]!;
        if (want <= d || i === pts.length - 1) {
            const k = d > 0 ? Math.min(1, want / d) : 1;
            const a = pts[i - 1]!;
            const b = pts[i]!;
            return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, h: a.h + (b.h - a.h) * k };
        }
        want -= d;
    }
    return pts[pts.length - 1]!;
}

export function walkLength(pts: ReadonlyArray<{ x: number; y: number }>): number {
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
    return total;
}
