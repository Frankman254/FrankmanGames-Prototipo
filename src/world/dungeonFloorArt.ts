/**
 * MAZ-DISENO-01 (creador, 2026-12-28): «los pisos de la mazmorra están siendo muy repetitivos y sin gracia
 * ni diseño». Aquí se decide el dibujo de cada piso: baldosas en patrón, cenefa que sigue el muro, un
 * medallón por sala, la pista del jefe y manchas de humedad o tierra. Todo sale de la semilla del piso.
 * Lógica pura: da triángulos en el plano; el color y la malla los pone `render/dungeonFloorArtView.ts`.
 */
import { Rng } from '../core/rng';
import type { Vec2 } from '../core/vec2';
import type { FloorMotif } from '../data/dungeonSchema';
import type { DungeonFloor, Room } from './dungeon';
import type { WallCut, WallRun } from './dungeonContour';

/** 0 y 1: los dos colores del dibujo; 2: mancha oscura; 3: mancha del color del tema. */
export type FloorTone = 0 | 1 | 2 | 3;

/** Triángulos del dibujo: 3 vértices [x, y, opacidad] por triángulo y un tono por triángulo. */
export interface FloorArt {
    vertices: number[];
    tones: FloorTone[];
}

/** Baldosa del patrón: qué losa usa (0 = la de siempre, 1 = la segunda) y su brillo. */
export interface TileStyle {
    second: boolean;
    shade: number;
}

type FloorLike = Pick<
    DungeonFloor,
    | 'cells'
    | 'cols'
    | 'rows'
    | 'tileSize'
    | 'rooms'
    | 'exitRoom'
    | 'startRoom'
    | 'index'
    | 'pools'
    | 'outline'
    | 'theme'
    | 'def'
    | 'upStairs'
    | 'downStairs'
>;

const PATTERNS = ['damero', 'marcos', 'diagonal', 'cruz', 'liso', 'rombo'] as const;
type Pattern = (typeof PATTERNS)[number];
/** Contraste entre las dos losas del patrón. */
const LIGHT = 1.1;
const DARK = 0.82;

const roomSeed = (f: FloorLike, i: number): Rng => new Rng((f.index * 7919 + i * 104729 + f.cols * 31) ^ 0x5a1a);

/** Patrón de losas de las salas; los pasillos y las cuevas dan `null` (cada losa a su aire). */
export function tilePattern(f: FloorLike): (c: number, r: number) => TileStyle | null {
    const styles = new Array<TileStyle | null>(f.cells.length).fill(null);
    if (f.theme.natural) return () => null;
    f.rooms.forEach((rm, i) => {
        const pattern: Pattern =
            i === f.exitRoom && f.def.arena ? 'marcos' : PATTERNS[roomSeed(f, i).int(0, PATTERNS.length - 1)]!;
        // En la arena manda el dibujo del jefe: las losas apenas contrastan.
        const calm = i === f.exitRoom && f.def.arena ? 0.4 : 1;
        const cx = rm.x0 + (rm.w - 1) / 2;
        const cy = rm.y0 + (rm.h - 1) / 2;
        for (let r = rm.y0; r < rm.y0 + rm.h; r++)
            for (let c = rm.x0; c < rm.x0 + rm.w; c++) {
                const dx = Math.abs(c - cx);
                const dy = Math.abs(r - cy);
                const second =
                    pattern === 'damero'
                        ? (c + r) % 2 === 0
                        : pattern === 'marcos'
                          ? Math.floor(Math.max(dx - rm.w / 2, dy - rm.h / 2) + 32) % 2 === 0
                          : pattern === 'diagonal'
                            ? (c + r) % 4 < 2
                            : pattern === 'cruz'
                              ? dx < 1.1 || dy < 1.1
                              : pattern === 'rombo' && Math.floor(dx + dy) % 3 === 0;
                styles[r * f.cols + c] = {
                    second,
                    shade: pattern === 'liso' ? 1 : 1 + ((second ? DARK : LIGHT) - 1) * calm,
                };
            }
    });
    return (c, r) => styles[r * f.cols + c] ?? null;
}

/** Dibuja formas en metros alrededor de un centro. */
class Pen {
    constructor(
        private readonly out: FloorArt,
        private readonly at: Vec2,
        private readonly radius: number,
        private readonly turn: number,
        private readonly swap: boolean,
    ) {}

    /** Polígono convexo en unidades del radio. */
    poly(points: ReadonlyArray<readonly [number, number]>, tone: 0 | 1): void {
        const cos = Math.cos(this.turn) * this.radius;
        const sin = Math.sin(this.turn) * this.radius;
        const p = points.map(([x, y]) => [this.at.x + x * cos - y * sin, this.at.y + x * sin + y * cos] as const);
        for (let i = 1; i + 1 < p.length; i++)
            triangle(this.out, p[0]!, p[i]!, p[i + 1]!, this.swap ? ((1 - tone) as 0 | 1) : tone);
    }

    /** Lo mismo repetido `n` veces alrededor del centro. */
    around(n: number, points: ReadonlyArray<readonly [number, number]>, tone: 0 | 1, offset = 0): void {
        for (let i = 0; i < n; i++) {
            const a = ((i + offset) / n) * Math.PI * 2;
            this.poly(
                points.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]),
                tone,
            );
        }
    }

    ring(r0: number, r1: number, tone: 0 | 1, sides = 48): void {
        const h = Math.PI / sides;
        const p = (r: number, a: number): readonly [number, number] => [r * Math.cos(a), r * Math.sin(a)];
        this.around(sides, [p(r0, -h), p(r1, -h), p(r1, h), p(r0, h)], tone);
    }

    /** Trazo de ancho `w` por una línea quebrada. */
    line(points: ReadonlyArray<readonly [number, number]>, w: number, tone: 0 | 1, n = 1): void {
        for (let i = 0; i + 1 < points.length; i++) {
            const [ax, ay] = points[i]!;
            const [bx, by] = points[i + 1]!;
            const len = Math.hypot(bx - ax, by - ay) || 1;
            const ux = ((bx - ax) / len) * w * 0.5;
            const uy = ((by - ay) / len) * w * 0.5;
            // Cada tramo se alarga medio ancho: las esquinas cierran.
            this.around(
                n,
                [
                    [ax - ux - uy, ay - uy + ux],
                    [ax - ux + uy, ay - uy - ux],
                    [bx + ux + uy, by + uy - ux],
                    [bx + ux - uy, by + uy + ux],
                ],
                tone,
            );
        }
    }
}

function triangle(
    out: FloorArt,
    a: readonly [number, number],
    b: readonly [number, number],
    c: readonly [number, number],
    tone: FloorTone,
    alpha: readonly [number, number, number] = [1, 1, 1],
): void {
    // Siempre el mismo giro, para que la cara mire hacia arriba.
    const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(cross) < 1e-9) return;
    const flip = cross > 0;
    out.vertices.push(a[0], a[1], alpha[0]);
    if (flip) out.vertices.push(c[0], c[1], alpha[2], b[0], b[1], alpha[1]);
    else out.vertices.push(b[0], b[1], alpha[1], c[0], c[1], alpha[2]);
    out.tones.push(tone);
}

/** Dibujos propios: soles, flores, grecas y espirales de aire canalero; nada copiado. */
const MOTIFS: Record<FloorMotif, (p: Pen) => void> = {
    sol: (p) => {
        p.ring(0.95, 1, 0);
        p.ring(0.9, 0.92, 1);
        p.around(
            16,
            [
                [0.46, -0.07],
                [0.86, 0],
                [0.46, 0.07],
            ],
            0,
        );
        p.around(
            16,
            [
                [0.5, -0.03],
                [0.68, 0],
                [0.5, 0.03],
            ],
            1,
            0.5,
        );
        p.ring(0.38, 0.43, 1);
        p.around(
            8,
            [
                [0.06, 0],
                [0.2, -0.07],
                [0.34, 0],
                [0.2, 0.07],
            ],
            0,
        );
        p.around(
            8,
            [
                [0, 0],
                [0.12, -0.03],
                [0.16, 0],
                [0.12, 0.03],
            ],
            1,
            0.5,
        );
    },
    flor: (p) => {
        p.ring(0.96, 1, 1);
        p.around(
            8,
            [
                [0.2, 0],
                [0.42, -0.16],
                [0.68, -0.15],
                [0.88, 0],
                [0.68, 0.15],
                [0.42, 0.16],
            ],
            0,
        );
        p.around(
            8,
            [
                [0.34, 0],
                [0.52, -0.05],
                [0.74, 0],
                [0.52, 0.05],
            ],
            1,
        );
        p.around(
            8,
            [
                [0.62, 0],
                [0.8, -0.06],
                [0.93, 0],
                [0.8, 0.06],
            ],
            1,
            0.5,
        );
        p.ring(0, 0.13, 1, 16);
        p.ring(0.16, 0.19, 0, 24);
    },
    anillos: (p) => {
        p.ring(0.93, 1, 0);
        for (const [r, n] of [
            [0.8, 24],
            [0.6, 18],
            [0.4, 12],
        ] as const)
            p.around(
                n,
                [
                    [r - 0.05, -0.07],
                    [r + 0.05, -0.07],
                    [r + 0.05, 0.07],
                    [r - 0.05, 0.07],
                ],
                r === 0.6 ? 1 : 0,
            );
        p.ring(0.69, 0.71, 1);
        p.ring(0.49, 0.51, 1);
        p.ring(0.1, 0.24, 0, 24);
    },
    greca: (p) => {
        p.ring(0.96, 1, 0);
        p.ring(0.62, 0.65, 0);
        // Escalera y gancho, doce veces alrededor.
        p.line(
            [
                [0.7, -0.17],
                [0.7, 0.1],
                [0.9, 0.1],
                [0.9, -0.06],
                [0.79, -0.06],
            ],
            0.045,
            1,
            12,
        );
        p.around(
            4,
            [
                [0.1, -0.1],
                [0.5, -0.1],
                [0.5, 0.1],
                [0.1, 0.1],
            ],
            0,
        );
        p.around(
            4,
            [
                [0.16, -0.05],
                [0.44, -0.05],
                [0.44, 0.05],
                [0.16, 0.05],
            ],
            1,
        );
        p.around(
            4,
            [
                [0.2, 0],
                [0.3, -0.1],
                [0.4, 0],
                [0.3, 0.1],
            ],
            1,
            0.5,
        );
    },
    rombos: (p) => {
        const s = 0.19;
        for (let j = -4; j <= 4; j++)
            for (let i = -4; i <= 4; i++) {
                const x = (i + j) * s * 0.72;
                const y = (i - j) * s * 0.72;
                if (Math.hypot(x, y) > 0.78) continue;
                const h = s * 0.62;
                p.poly(
                    [
                        [x - h, y],
                        [x, y - h],
                        [x + h, y],
                        [x, y + h],
                    ],
                    (i + j) % 2 === 0 ? 0 : 1,
                );
            }
        p.ring(0.95, 1, 0);
        p.ring(0.9, 0.92, 1);
    },
    estrella: (p) => {
        p.ring(0.96, 1, 0);
        for (const [n, r, off] of [
            [8, 0.62, 0.5],
            [8, 0.92, 0],
        ] as const) {
            p.around(
                n,
                [
                    [0, 0],
                    [0.24, -0.1],
                    [r, 0],
                ],
                0,
                off,
            );
            p.around(
                n,
                [
                    [0, 0],
                    [r, 0],
                    [0.24, 0.1],
                ],
                1,
                off,
            );
        }
        p.ring(0.7, 0.725, 1);
    },
    pista: (p) => {
        const h = Math.PI / 16;
        const wedge = [
            [0.42 * Math.cos(h), -0.42 * Math.sin(h)],
            [0.84 * Math.cos(h), -0.84 * Math.sin(h)],
            [0.84 * Math.cos(h), 0.84 * Math.sin(h)],
            [0.42 * Math.cos(h), 0.42 * Math.sin(h)],
        ] as const;
        p.around(8, wedge, 0);
        p.around(8, wedge, 1, 0.5);
        p.ring(0.93, 1, 0);
        p.around(
            24,
            [
                [0.865, -0.03],
                [0.905, -0.03],
                [0.905, 0.03],
                [0.865, 0.03],
            ],
            1,
        );
        p.around(
            5,
            [
                [0, 0],
                [0.13, -0.094],
                [0.36, 0],
                [0.13, 0.094],
            ],
            1,
        );
    },
    copo: (p) => {
        p.ring(0.96, 1, 1);
        p.line(
            [
                [0, 0],
                [0.88, 0],
            ],
            0.05,
            1,
            6,
        );
        for (const r of [0.34, 0.54, 0.72]) {
            const b = 0.2 * (1.15 - r * 0.5);
            p.line(
                [
                    [r, 0],
                    [r + b, b],
                ],
                0.035,
                1,
                6,
            );
            p.line(
                [
                    [r, 0],
                    [r + b, -b],
                ],
                0.035,
                1,
                6,
            );
        }
        p.around(
            6,
            [
                [0.16, 0],
                [0.3, -0.09],
                [0.5, 0],
                [0.3, 0.09],
            ],
            0,
            0.5,
        );
        p.around(
            6,
            [
                [0.62, 0],
                [0.76, -0.07],
                [0.9, 0],
                [0.76, 0.07],
            ],
            0,
            0.5,
        );
        p.ring(0.1, 0.15, 0, 6);
    },
    ajedrez: (p) => {
        const s = 0.16;
        for (let j = 0; j < 8; j++)
            for (let i = 0; i < 8; i++) {
                const x = (i - 4) * s;
                const y = (j - 4) * s;
                p.poly(
                    [
                        [x, y],
                        [x + s, y],
                        [x + s, y + s],
                        [x, y + s],
                    ],
                    ((i + j) % 2) as 0 | 1,
                );
            }
        p.around(
            4,
            [
                [0.67, -0.72],
                [0.72, -0.72],
                [0.72, 0.72],
                [0.67, 0.72],
            ],
            0,
        );
        p.around(
            4,
            [
                [0.78, -0.12],
                [0.9, 0],
                [0.78, 0.12],
            ],
            1,
        );
    },
    huaca: (p) => {
        p.ring(0.95, 1, 0);
        const spiral = Array.from({ length: 22 }, (_, i) => {
            const a = i * 0.46;
            const r = 0.03 + i * 0.0098;
            return [0.5 + r * Math.cos(a), r * Math.sin(a)] as const;
        });
        p.line(spiral, 0.036, 1, 4);
        p.around(
            24,
            [
                [0.8, -0.09],
                [0.91, 0],
                [0.8, 0.09],
            ],
            0,
        );
        p.ring(0.75, 0.78, 1);
        p.around(
            4,
            [
                [0.24, 0],
                [0.44, -0.12],
                [0.66, 0],
                [0.44, 0.12],
            ],
            0,
            0.5,
        );
        p.ring(0.08, 0.16, 0, 4);
    },
};

/** Los que valen para una sala cualquiera (los demás son de arena). */
const ROOM_MOTIFS: readonly FloorMotif[] = ['sol', 'flor', 'anillos', 'greca', 'rombos', 'estrella', 'huaca'];

/** Medallón (sirve también para las pruebas): `radius` en metros. */
export function drawMotif(out: FloorArt, motif: FloorMotif, at: Vec2, radius: number, turn = 0, swap = false): void {
    MOTIFS[motif](new Pen(out, at, radius, turn, swap));
}

const CLEAR = 0.9;
const MEDAL_MAX = 4.4;
const MEDAL_MIN = 1.5;

/** Radio libre alrededor de `p` (m), sin contar pilares sueltos: el dibujo pasa por debajo de ellos. */
function freeRadius(f: FloorLike, p: Vec2, max: number): number {
    const ts = f.tileSize;
    const open = (c: number, r: number): boolean => f.cells[r * f.cols + c] === 1;
    let best = max;
    const c0 = Math.floor(p.x / ts);
    const r0 = Math.floor(p.y / ts);
    const reach = Math.ceil(max / ts) + 1;
    for (let r = Math.max(1, r0 - reach); r <= Math.min(f.rows - 2, r0 + reach); r++)
        for (let c = Math.max(1, c0 - reach); c <= Math.min(f.cols - 2, c0 + reach); c++) {
            if (open(c, r)) continue;
            // Pilar de hasta 2×2: se llega a suelo enseguida por lados opuestos.
            const thin = (dc: number, dr: number): boolean =>
                (open(c + dc, r + dr) || open(c + 2 * dc, r + 2 * dr)) &&
                (open(c - dc, r - dr) || open(c - 2 * dc, r - 2 * dr));
            if (c > 1 && r > 1 && c < f.cols - 2 && r < f.rows - 2 && thin(1, 0) && thin(0, 1)) continue;
            const dx = Math.max(c * ts - p.x, 0, p.x - (c + 1) * ts);
            const dy = Math.max(r * ts - p.y, 0, p.y - (r + 1) * ts);
            best = Math.min(best, Math.hypot(dx, dy));
        }
    return best;
}

function medallions(f: FloorLike, out: FloorArt): void {
    const ts = f.tileSize;
    const stairs = [f.upStairs, f.downStairs].filter((s) => s !== null);
    // Lo que tapa o corta el dibujo: escaleras y agua.
    const busy = (p: Vec2, radius: number): boolean =>
        stairs.some(
            (s) =>
                Math.hypot(s.x - p.x, s.y - p.y) < radius + 0.8 ||
                (s.tall?.cells ?? []).some(
                    (k) => Math.hypot((k.c + 0.5) * ts - p.x, (k.r + 0.5) * ts - p.y) < radius + 1,
                ),
        ) || f.pools.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < radius + o.radius);
    f.rooms.forEach((rm, i) => {
        const rng = roomSeed(f, i + 1000);
        const mid = { x: (rm.x0 + rm.w / 2) * ts, y: (rm.y0 + rm.h / 2) * ts };
        const arena = i === f.exitRoom ? f.def.arena : undefined;
        if (arena) {
            const radius = freeRadius(f, mid, (Math.min(rm.w, rm.h) * ts) / 2) - CLEAR;
            if (radius >= MEDAL_MIN) drawMotif(out, arena.motif, mid, radius);
            // La nave larga repite un medallón menor a cada lado.
            const long = Math.abs(rm.w - rm.h) * ts * 0.5;
            if (long > 3)
                for (const s of [-1, 1]) {
                    const p =
                        rm.w > rm.h
                            ? { x: mid.x + s * (radius + 2.6), y: mid.y }
                            : { x: mid.x, y: mid.y + s * (radius + 2.6) };
                    drawMotif(out, 'rombos', p, 2, Math.PI / 4);
                }
            return;
        }
        // Una cueva no lleva mosaicos; en las demás, una de cada seis salas se queda lisa.
        if (f.theme.natural || rng.chance(1 / 6)) return;
        const motif = ROOM_MOTIFS[rng.int(0, ROOM_MOTIFS.length - 1)]!;
        const swap = rng.chance(0.5);
        // En una sala alargada, varios seguidos.
        const long = Math.max(rm.w, rm.h) / Math.min(rm.w, rm.h);
        const spots = long > 1.45 ? [-0.25, 0.25] : [0];
        for (const s of spots) {
            const p = rm.w > rm.h ? { x: mid.x + s * rm.w * ts, y: mid.y } : { x: mid.x, y: mid.y + s * rm.h * ts };
            const radius = Math.min(MEDAL_MAX, freeRadius(f, p, MEDAL_MAX + CLEAR) - CLEAR);
            if (radius >= MEDAL_MIN && !busy(p, radius)) drawMotif(out, motif, p, radius, 0, swap);
        }
    });
}

/** Distancia (m) de un punto a un tramo de muro o al arco de una esquina. */
function runDistance(w: WallRun, x: number, y: number): number {
    const dx = w.b.x - w.a.x;
    const dy = w.b.y - w.a.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - w.a.x) * dx + (y - w.a.y) * dy) / len2));
    return Math.hypot(x - w.a.x - dx * t, y - w.a.y - dy * t);
}

function cutDistance(k: WallCut, x: number, y: number): number {
    const a = (x - k.p.x) * k.u.x + (y - k.p.y) * k.u.y;
    const b = (x - k.p.x) * k.v.x + (y - k.p.y) * k.v.y;
    if (k.round) {
        // Cuarto de círculo con centro en (du, dv); fuera de su cuarto manda el muro vecino.
        if (a > k.du || b > k.dv) return Math.min(Math.hypot(a - k.du, b), Math.hypot(a, b - k.dv));
        return Math.abs(Math.hypot(k.du - a, k.dv - b) - k.du);
    }
    return runDistance({ a: { x: k.du, y: 0 }, b: { x: 0, y: k.dv }, n: { x: 0, y: 0 } }, a, b);
}

const BAND_SUB = 5;
const BAND_REACH = 1.3;

/** Cenefa: franjas a distancia fija del muro (rectas o curvas). */
function borders(f: FloorLike, out: FloorArt, skip: (c: number, r: number) => boolean, roomOf: Int16Array): void {
    const outline = f.outline;
    if (!outline) return;
    const { tileSize: ts, cols, rows } = f;
    const near = new Map<number, Array<(x: number, y: number) => number>>();
    const reach = (x0: number, y0: number, x1: number, y1: number, d: (x: number, y: number) => number): void => {
        for (
            let r = Math.max(0, Math.floor((Math.min(y0, y1) - BAND_REACH) / ts));
            r <= Math.min(rows - 1, Math.floor((Math.max(y0, y1) + BAND_REACH) / ts));
            r++
        )
            for (
                let c = Math.max(0, Math.floor((Math.min(x0, x1) - BAND_REACH) / ts));
                c <= Math.min(cols - 1, Math.floor((Math.max(x0, x1) + BAND_REACH) / ts));
                c++
            ) {
                const i = r * cols + c;
                if (!f.cells[i] || skip(c, r)) continue;
                near.set(i, [...(near.get(i) ?? []), d]);
            }
    };
    for (const w of outline.runs) reach(w.a.x, w.a.y, w.b.x, w.b.y, (x, y) => runDistance(w, x, y));
    for (const k of outline.cuts)
        reach(k.p.x, k.p.y, k.p.x + k.u.x * k.du + k.v.x * k.dv, k.p.y + k.u.y * k.du + k.v.y * k.dv, (x, y) =>
            cutDistance(k, x, y),
        );
    const h = ts / BAND_SUB;
    const n = BAND_SUB + 1;
    for (const [i, list] of near) {
        const c = i % cols;
        const r = (i - c) / cols;
        const room = roomOf[i]!;
        const bands: Array<readonly [number, number, 0 | 1]> =
            room < 0
                ? [[0.42, 0.5, 0]]
                : room === f.exitRoom && f.def.arena
                  ? [[0.45, 0.6, 0]]
                  : [
                        [0.4, 0.64, room % 2 ? 1 : 0],
                        [0.72, 0.79, room % 2 ? 0 : 1],
                    ];
        const field: number[] = [];
        for (let y = 0; y < n; y++)
            for (let x = 0; x < n; x++) {
                let d = Infinity;
                for (const g of list) d = Math.min(d, g(c * ts + x * h, r * ts + y * h));
                field.push(d);
            }
        for (let y = 0; y < BAND_SUB; y++)
            for (let x = 0; x < BAND_SUB; x++) {
                const quad = [
                    [x, y],
                    [x + 1, y],
                    [x + 1, y + 1],
                    [x, y + 1],
                ].map(([a, b]) => [c * ts + a! * h, r * ts + b! * h, field[b! * n + a!]!] as const);
                for (const [lo, hi, tone] of bands) {
                    const p = clip(clip(quad, lo, 1), hi, -1);
                    for (let t = 1; t + 1 < p.length; t++)
                        triangle(out, [p[0]![0], p[0]![1]], [p[t]![0], p[t]![1]], [p[t + 1]![0], p[t + 1]![1]], tone);
                }
            }
    }
}

type P3 = readonly [number, number, number];
/** Recorta un polígono donde `sign · (d − at)` es positivo. */
function clip(poly: readonly P3[], at: number, sign: 1 | -1): P3[] {
    const out: P3[] = [];
    poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length]!;
        const da = sign * (a[2] - at);
        const db = sign * (b[2] - at);
        if (da >= 0) out.push(a);
        if (da >= 0 === db >= 0) return;
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, at]);
    });
    return out;
}

const STAIN_SUB = 3;

/** Manchas suaves: ruido de dos tamaños; en las cuevas ocupan mucho más. */
function stains(f: FloorLike, out: FloorArt, skip: (c: number, r: number) => boolean): void {
    const { tileSize: ts, cols, rows } = f;
    const rng = new Rng(f.index * 613 + cols);
    const size = 32;
    const make = (): number[] => Array.from({ length: size * size }, () => rng.next());
    const tables = [make(), make()] as const;
    const smooth = (t: number): number => t * t * (3 - 2 * t);
    const noise = (table: readonly number[], x: number, y: number): number => {
        const xi = Math.floor(x);
        const yi = Math.floor(y);
        const g = (a: number, b: number): number =>
            table[(((b % size) + size) % size) * size + (((a % size) + size) % size)]!;
        const u = smooth(x - xi);
        const v = smooth(y - yi);
        return (
            (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v
        );
    };
    const natural = f.theme.natural === true;
    const layers: Array<{ tone: 2 | 3; from: number; table: readonly number[]; strength: number }> = [
        { tone: 2, from: natural ? 0.46 : 0.62, table: tables[0], strength: natural ? 0.55 : 0.34 },
        { tone: 3, from: natural ? 0.52 : 0.72, table: tables[1], strength: natural ? 0.5 : 0.24 },
    ];
    const h = ts / STAIN_SUB;
    for (const { tone, from, table, strength } of layers) {
        const alpha = (x: number, y: number): number => {
            const v = noise(table, x / 3.1, y / 3.1) * 0.7 + noise(table, x / 1.1 + 9, y / 1.1 + 5) * 0.3;
            return smooth(Math.max(0, Math.min(1, (v - from) / 0.16))) * strength;
        };
        for (let r = 0; r < rows; r++)
            for (let c = 0; c < cols; c++) {
                if (!f.cells[r * cols + c] || skip(c, r)) continue;
                for (let y = 0; y < STAIN_SUB; y++)
                    for (let x = 0; x < STAIN_SUB; x++) {
                        const p = [
                            [0, 0],
                            [1, 0],
                            [1, 1],
                            [0, 1],
                        ].map(([a, b]) => [c * ts + (x + a!) * h, r * ts + (y + b!) * h] as const);
                        const a = p.map((q) => alpha(q[0], q[1]));
                        if (Math.max(...a) < 0.02) continue;
                        triangle(out, p[0]!, p[1]!, p[2]!, tone, [a[0]!, a[1]!, a[2]!]);
                        triangle(out, p[0]!, p[2]!, p[3]!, tone, [a[0]!, a[2]!, a[3]!]);
                    }
            }
    }
}

/** Sala de cada baldosa (−1 = pasillo). */
function roomIndex(rooms: readonly Room[], cols: number, size: number): Int16Array {
    const out = new Int16Array(size).fill(-1);
    rooms.forEach((rm, i) => {
        for (let r = rm.y0; r < rm.y0 + rm.h; r++) for (let c = rm.x0; c < rm.x0 + rm.w; c++) out[r * cols + c] = i;
    });
    return out;
}

/** Quita del dibujo lo que cae en una baldosa sin losa: los triángulos que la pisan se parten por baldosas. */
function cutHoles(art: FloorArt, ts: number, skip: (c: number, r: number) => boolean): FloorArt {
    const out: FloorArt = { vertices: [], tones: [] };
    art.tones.forEach((tone, i) => {
        const v = art.vertices.slice(i * 9, i * 9 + 9);
        const xs = [v[0]!, v[3]!, v[6]!];
        const ys = [v[1]!, v[4]!, v[7]!];
        const c0 = Math.floor(Math.min(...xs) / ts);
        const c1 = Math.floor(Math.max(...xs) / ts);
        const r0 = Math.floor(Math.min(...ys) / ts);
        const r1 = Math.floor(Math.max(...ys) / ts);
        let hit = false;
        for (let r = r0; r <= r1 && !hit; r++) for (let c = c0; c <= c1 && !hit; c++) hit = skip(c, r);
        if (!hit) {
            out.vertices.push(...v);
            out.tones.push(tone);
            return;
        }
        for (let r = r0; r <= r1; r++)
            for (let c = c0; c <= c1; c++) {
                if (skip(c, r)) continue;
                // `clip` compara la tercera coordenada: se le pasa cada lado de la baldosa por turno.
                let poly: Array<readonly [number, number]> = [0, 1, 2].map((k) => [xs[k]!, ys[k]!] as const);
                for (const [axis, at, sign] of [
                    [0, c * ts, 1],
                    [0, (c + 1) * ts, -1],
                    [1, r * ts, 1],
                    [1, (r + 1) * ts, -1],
                ] as const)
                    poly = clip(
                        poly.map((q) => [q[0], q[1], q[axis]] as const),
                        at,
                        sign,
                    ).map((q) => [q[0], q[1]] as const);
                for (let t = 1; t + 1 < poly.length; t++) triangle(out, poly[0]!, poly[t]!, poly[t + 1]!, tone);
            }
    });
    return out;
}

/** Todo el dibujo del suelo de un piso. `skip`: baldosas sin losa (agua, hueco de una escalera). */
export function floorArt(f: FloorLike, skip: (c: number, r: number) => boolean): FloorArt {
    const out: FloorArt = { vertices: [], tones: [] };
    stains(f, out, skip);
    const medals: FloorArt = { vertices: [], tones: [] };
    medallions(f, medals);
    const whole = cutHoles(medals, f.tileSize, skip);
    // De uno en uno: son demasiados para un solo `push(...)`.
    for (const v of whole.vertices) out.vertices.push(v);
    for (const t of whole.tones) out.tones.push(t);
    // Las cuevas no llevan cenefa.
    if (!f.theme.natural) borders(f, out, skip, roomIndex(f.rooms, f.cols, f.cells.length));
    return out;
}
