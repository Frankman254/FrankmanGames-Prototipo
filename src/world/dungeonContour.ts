/**
 * MAZ-DISENO-01 (creador, 2026-12-28): «las esquinas de los muros están en ángulos de 90 y también
 * deberían haber esquinas como circulares». El piso sigue siendo de baldosas; aquí se redondea su
 * contorno: cada rincón se rellena y cada canto se rebaja con un arco, y los escalones de una sala
 * redonda se vuelven tramos en diagonal. La roca de la rejilla de paso sale de este mismo contorno,
 * así que se choca con lo que se ve. Lógica pura, sin Babylon.
 */
import type { Vec2 } from '../core/vec2';

/** Tramo recto de muro. `n`: normal hacia el suelo. */
export interface WallRun {
    a: Vec2;
    b: Vec2;
    n: Vec2;
}

/** Esquina: `u` y `v` salen del vértice por los dos muros; el arco los toca a `du` y `dv` (m). */
export interface WallCut {
    p: Vec2;
    u: Vec2;
    v: Vec2;
    du: number;
    dv: number;
    /** Rincón (se rellena con roca) o canto de roca (se rebaja). */
    kind: 'rincon' | 'canto';
    /** Arco de círculo (`du === dv`) o tramo recto en diagonal. */
    round: boolean;
}

export interface WallOutline {
    runs: WallRun[];
    cuts: WallCut[];
    /** Esquinas que se quedan en ángulo recto (junto a una puerta o un objeto). */
    square: Array<Omit<WallCut, 'du' | 'dv' | 'round'>>;
}

export interface OutlineInput {
    cells: Uint8Array;
    cols: number;
    rows: number;
    tileSize: number;
    /** Tramos de muro que no se tocan: el punto del muro y lo que reserva a cada lado (m). */
    pins: ReadonlyArray<{ x: number; y: number; reach: number }>;
    /** Lo que está en el suelo y no puede quedar dentro de la roca de un rincón. */
    keep: readonly Vec2[];
}

/** Radio máximo del arco (en baldosas). */
const RINCON_MAX = 2.5;
const CANTO_MAX = 1;
/** Un muro así de corto (en baldosas) entre dos esquinas de giro contrario es un escalón. */
const STEP_MAX = 2;
/** Hueco entre un objeto y la roca del rincón, medido a lo largo de los muros (m). */
const KEEP_GAP = 1.5;
/** Radios de arco en cuartos de baldosa: pocas medidas distintas, para reutilizar las piezas curvas. */
const RADIUS_STEP = 0.25;

interface Corner {
    c: number;
    r: number;
    kind: 'rincon' | 'canto';
    /** Dirección del muro que llega y del que sale. */
    from: readonly [number, number];
    to: readonly [number, number];
}

/** Contornos cerrados del suelo, con el suelo a la izquierda: sólo las esquinas, en baldosas. */
function loops(cells: Uint8Array, cols: number, rows: number): Corner[][] {
    const open = (c: number, r: number): boolean =>
        c >= 0 && r >= 0 && c < cols && r < rows && cells[r * cols + c] === 1;
    // Un lado se nombra por su vértice de salida y su dirección (0 = +x, 1 = +y, 2 = −x, 3 = −y).
    const DIR = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
    ] as const;
    // Baldosa a la izquierda y a la derecha del lado que sale de (c, r).
    const left = [
        [0, 0],
        [-1, 0],
        [-1, -1],
        [0, -1],
    ] as const;
    const right = [
        [0, -1],
        [0, 0],
        [-1, 0],
        [-1, -1],
    ] as const;
    const isSide = (c: number, r: number, d: number): boolean =>
        open(c + left[d]![0], r + left[d]![1]) && !open(c + right[d]![0], r + right[d]![1]);
    const seen = new Uint8Array((cols + 1) * (rows + 1) * 4);
    const key = (c: number, r: number, d: number): number => (r * (cols + 1) + c) * 4 + d;
    const out: Corner[][] = [];
    for (let r0 = 0; r0 <= rows; r0++)
        for (let c0 = 0; c0 <= cols; c0++)
            for (let d0 = 0; d0 < 4; d0++) {
                if (!isSide(c0, r0, d0) || seen[key(c0, r0, d0)]) continue;
                const loop: Corner[] = [];
                let c = c0;
                let r = r0;
                let d = d0;
                do {
                    seen[key(c, r, d)] = 1;
                    c += DIR[d]![0];
                    r += DIR[d]![1];
                    // Con dos suelos en diagonal se gira hacia el propio: no se unen por la punta.
                    const turn = isSide(c, r, (d + 1) % 4) ? 1 : isSide(c, r, d) ? 0 : 3;
                    const next = (d + turn) % 4;
                    if (turn !== 0)
                        loop.push({ c, r, kind: turn === 1 ? 'rincon' : 'canto', from: DIR[d]!, to: DIR[next]! });
                    d = next;
                } while (c !== c0 || r !== r0 || d !== d0);
                if (loop.length >= 4) out.push(loop);
            }
    return out;
}

/** ¿Cae `p` en lo que la esquina cambia? `grow` agranda la zona (m, medido por los muros). */
export function insideCut(
    k: Pick<WallCut, 'p' | 'u' | 'v' | 'du' | 'dv' | 'round'>,
    x: number,
    y: number,
    grow = 0,
): boolean {
    const a = (x - k.p.x) * k.u.x + (y - k.p.y) * k.u.y;
    const b = (x - k.p.x) * k.v.x + (y - k.p.y) * k.v.y;
    if (a < 0 || b < 0 || a > k.du + grow || b > k.dv + grow) return false;
    if (!k.round || grow > 0) return a / (k.du + grow) + b / (k.dv + grow) < 1;
    return Math.hypot(k.du - a, k.dv - b) > k.du;
}

/** Contorno redondeado del piso. */
export function wallOutline(input: OutlineInput): WallOutline {
    const { tileSize: ts } = input;
    const out: WallOutline = { runs: [], cuts: [], square: [] };
    for (const loop of loops(input.cells, input.cols, input.rows)) {
        const n = loop.length;
        const pos = loop.map((k) => ({ x: k.c * ts, y: k.r * ts }));
        const length = (i: number): number => {
            const a = pos[i]!;
            const b = pos[(i + 1) % n]!;
            return Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
        };
        // Lado i: de la esquina i a la i + 1. Tramo libre desde cada punta hasta lo primero que lo fija.
        const freeStart: number[] = [];
        const freeEnd: number[] = [];
        for (let i = 0; i < n; i++) {
            const a = pos[i]!;
            const d = loop[i]!.to;
            const len = length(i);
            let lo = len / 2;
            let hi = len / 2;
            for (const p of input.pins) {
                const t = (p.x - a.x) * d[0] + (p.y - a.y) * d[1];
                const off = Math.abs((p.x - a.x) * d[1] - (p.y - a.y) * d[0]);
                if (off > 0.1 || t < -p.reach || t > len + p.reach) continue;
                lo = Math.min(lo, Math.max(0, t - p.reach));
                hi = Math.min(hi, Math.max(0, len - t - p.reach));
            }
            freeStart.push(lo);
            freeEnd.push(hi);
        }
        const step = (i: number): boolean =>
            loop[i]!.kind !== loop[(i + 1) % n]!.kind && length(i) <= STEP_MAX * ts + 1e-6;
        const before: number[] = [];
        const after: number[] = [];
        loop.forEach((k, i) => {
            const prev = (i + n - 1) % n;
            const p = pos[i]!;
            const u = { x: -k.from[0], y: -k.from[1] };
            const v = { x: k.to[0], y: k.to[1] };
            let du = freeEnd[prev]!;
            let dv = freeStart[i]!;
            const round = !step(prev) && !step(i);
            const max = (k.kind === 'rincon' ? RINCON_MAX : CANTO_MAX) * ts;
            const snap = (d: number): number => Math.floor(d / (ts * RADIUS_STEP) + 1e-6) * ts * RADIUS_STEP;
            if (round) du = dv = snap(Math.min(du, dv, max));
            else {
                du = Math.min(du, 2 * dv, max);
                dv = Math.min(dv, 2 * du, max);
            }
            const clear = (): boolean =>
                k.kind === 'canto' ||
                input.keep.every((q) => !insideCut({ p, u, v, du, dv, round }, q.x, q.y, KEEP_GAP));
            while (Math.min(du, dv) >= ts * RADIUS_STEP && !clear()) {
                du = round ? snap(du - ts * RADIUS_STEP) : du * 0.75;
                dv = round ? du : dv * 0.75;
            }
            if (Math.min(du, dv) < ts * RADIUS_STEP) {
                du = dv = 0;
                out.square.push({ p, u, v, kind: k.kind });
            } else out.cuts.push({ p, u, v, du, dv, kind: k.kind, round });
            before.push(du);
            after.push(dv);
        });
        for (let i = 0; i < n; i++) {
            const d = loop[i]!.to;
            const a = pos[i]!;
            const t0 = after[i]!;
            const t1 = length(i) - before[(i + 1) % n]!;
            if (t1 - t0 < 1e-3) continue;
            out.runs.push({
                a: { x: a.x + d[0] * t0, y: a.y + d[1] * t0 },
                b: { x: a.x + d[0] * t1, y: a.y + d[1] * t1 },
                n: { x: -d[1], y: d[0] },
            });
        }
    }
    return out;
}

/** Baldosas que toca una esquina (su cuadro du × dv). */
export function cutTiles(k: WallCut, ts: number): Array<{ c: number; r: number }> {
    const x1 = k.p.x + k.u.x * k.du + k.v.x * k.dv;
    const y1 = k.p.y + k.u.y * k.du + k.v.y * k.dv;
    const lo = (a: number, b: number): number => Math.floor(Math.min(a, b) / ts + 1e-6);
    const hi = (a: number, b: number): number => Math.ceil(Math.max(a, b) / ts - 1e-6);
    const out: Array<{ c: number; r: number }> = [];
    for (let r = lo(k.p.y, y1); r < hi(k.p.y, y1); r++)
        for (let c = lo(k.p.x, x1); c < hi(k.p.x, x1); c++) out.push({ c, r });
    return out;
}

/** Roca del piso en una rejilla `sub` veces más fina que las baldosas, con el contorno redondeado. */
export function fineRock(
    cells: Uint8Array,
    cols: number,
    rows: number,
    ts: number,
    outline: WallOutline,
    sub: number,
): Uint8Array {
    const fc = cols * sub;
    const mask = new Uint8Array(fc * rows * sub);
    for (let r = 0; r < rows * sub; r++)
        for (let c = 0; c < fc; c++) mask[r * fc + c] = cells[Math.floor(r / sub) * cols + Math.floor(c / sub)] ? 0 : 1;
    const s = ts / sub;
    for (const k of outline.cuts)
        for (const t of cutTiles(k, ts))
            for (let r = t.r * sub; r < (t.r + 1) * sub; r++)
                for (let c = t.c * sub; c < (t.c + 1) * sub; c++)
                    if (insideCut(k, (c + 0.5) * s, (r + 0.5) * s)) mask[r * fc + c] = k.kind === 'rincon' ? 1 : 0;
    return mask;
}
