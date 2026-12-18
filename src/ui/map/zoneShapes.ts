// PN1-16 (creador, 2026-12-15): los límites de zona del mapa grande siguen el relieve y la
// forma de la isla, no círculos. Las zonas de `data/zones.json` siguen definidas por círculos
// y rectángulos (eso no cambia); aquí solo se calcula, para dibujar, qué tierra cuenta como
// de cada zona:
//  - el mar nunca es de ninguna zona: el contorno se pega a la costa;
//  - cerca del borde geométrico (una franja de `band` metros) decide el relieve: la tierra a la
//    altura de la zona se queda dentro y la de otra altura (una loma, una hondonada) queda
//    fuera, así que el borde corre por las curvas de nivel;
//  - si dos zonas se pisan, gana la más pequeña (el pueblo dentro de la comarca).
// Puro (sin lienzo): el mapa dibuja las polilíneas que devuelve.
import type { Vec } from './mapLogic';
import type { MapZone } from './mapState';

export interface ZoneTerrain {
    /** Altura del terreno (m) en (x, y) del mundo. */
    relief(x: number, y: number): number;
    /** ¿Es tierra? (fuera del mar). */
    land(x: number, y: number): boolean;
}

export interface ZoneShape {
    id: string;
    /** Contornos: polilíneas (x, y, x, y…) en metros del mundo, suavizadas. */
    lines: Float32Array[];
    /** Dónde va el nombre: dentro de su tierra, cerca de su centro. Null si no tiene tierra. */
    label: Vec | null;
    /** Celdas de tierra de la zona. */
    cells: number;
}

export interface ZoneShapes {
    x0: number;
    y0: number;
    cell: number;
    nx: number;
    ny: number;
    /** Índice en `shapes` de la zona de cada celda (fila j = y creciente), −1 si ninguna. */
    owner: Int16Array;
    shapes: ZoneShape[];
}

type Area = MapZone['areas'][number];

/** Distancia con signo al borde de un área: positiva dentro. */
export function areaDepth(a: Area, x: number, y: number): number {
    if (a.type === 'circle') return a.radius - Math.hypot(x - a.x, y - a.y);
    const dx = Math.min(x - a.x0, a.x1 - x);
    const dy = Math.min(y - a.y0, a.y1 - y);
    if (dx >= 0 && dy >= 0) return Math.min(dx, dy);
    // Fuera: distancia a la caja, en negativo.
    return -Math.hypot(Math.min(0, dx), Math.min(0, dy));
}

function zoneDepth(z: MapZone, x: number, y: number): number {
    let d = -Infinity;
    for (const a of z.areas) d = Math.max(d, areaDepth(a, x, y));
    return d;
}

function zoneSize(z: MapZone): number {
    let s = 0;
    for (const a of z.areas) s += a.type === 'circle' ? Math.PI * a.radius ** 2 : (a.x1 - a.x0) * (a.y1 - a.y0);
    return s;
}

/** Medida más estrecha de una zona: la franja de relieve no puede comérsela entera. */
function zoneNarrow(z: MapZone): number {
    let m = Infinity;
    for (const a of z.areas) m = Math.min(m, a.type === 'circle' ? a.radius : Math.min(a.x1 - a.x0, a.y1 - a.y0) / 2);
    return m;
}

export interface ZoneShapeOptions {
    /** Metros por celda de la rejilla. */
    cell: number;
    /** Ancho máximo (m) de la franja en la que el relieve mueve el borde. */
    band: number;
    /** Pasadas de suavizado del contorno. */
    smooth: number;
}

export const ZONE_SHAPE_DEFAULTS: ZoneShapeOptions = { cell: 4, band: 16, smooth: 2 };

export function buildZoneShapes(
    zones: readonly MapZone[],
    terrain: ZoneTerrain,
    opts: Partial<ZoneShapeOptions> = {},
): ZoneShapes {
    const o = { ...ZONE_SHAPE_DEFAULTS, ...opts };
    const cell = o.cell;
    const withArea = zones.filter((z) => z.areas.length > 0);
    // Prioridad: la zona más pequeña primero.
    const order = withArea.map((_, i) => i).sort((a, b) => zoneSize(withArea[a]!) - zoneSize(withArea[b]!));
    const bands = withArea.map((z) => Math.min(o.band, zoneNarrow(z) * 0.35));
    let bx0 = Infinity;
    let by0 = Infinity;
    let bx1 = -Infinity;
    let by1 = -Infinity;
    withArea.forEach((z, k) => {
        const b = bands[k]!;
        for (const a of z.areas) {
            const [x0, y0, x1, y1] =
                a.type === 'circle'
                    ? [a.x - a.radius, a.y - a.radius, a.x + a.radius, a.y + a.radius]
                    : [a.x0, a.y0, a.x1, a.y1];
            bx0 = Math.min(bx0, x0 - b);
            by0 = Math.min(by0, y0 - b);
            bx1 = Math.max(bx1, x1 + b);
            by1 = Math.max(by1, y1 + b);
        }
    });
    if (!withArea.length) return { x0: 0, y0: 0, cell, nx: 0, ny: 0, owner: new Int16Array(0), shapes: [] };
    const x0 = Math.floor(bx0 / cell) * cell;
    const y0 = Math.floor(by0 / cell) * cell;
    const nx = Math.max(1, Math.ceil((bx1 - x0) / cell));
    const ny = Math.max(1, Math.ceil((by1 - y0) / cell));
    const n = nx * ny;
    const cx = (i: number): number => x0 + (i + 0.5) * cell;
    const cy = (j: number): number => y0 + (j + 0.5) * cell;

    // Tierra y alturas de cada celda.
    const land = new Uint8Array(n);
    const h = new Float32Array(n);
    for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
            const c = j * nx + i;
            if (terrain.land(cx(i), cy(j))) {
                land[c] = 1;
                h[c] = terrain.relief(cx(i), cy(j));
            }
        }

    // Altura propia de cada zona (mediana de su tierra) y cuánto varía (para la tolerancia).
    const ref = new Float32Array(withArea.length);
    const tol = new Float32Array(withArea.length);
    withArea.forEach((z, k) => {
        const hs: number[] = [];
        // Celdas dentro del área geométrica (recorre solo su caja).
        for (const a of z.areas) {
            const [ax0, ay0, ax1, ay1] =
                a.type === 'circle'
                    ? [a.x - a.radius, a.y - a.radius, a.x + a.radius, a.y + a.radius]
                    : [a.x0, a.y0, a.x1, a.y1];
            const i0 = Math.max(0, Math.floor((ax0 - x0) / cell));
            const i1 = Math.min(nx - 1, Math.floor((ax1 - x0) / cell));
            const j0 = Math.max(0, Math.floor((ay0 - y0) / cell));
            const j1 = Math.min(ny - 1, Math.floor((ay1 - y0) / cell));
            for (let j = j0; j <= j1; j++)
                for (let i = i0; i <= i1; i++) {
                    const c = j * nx + i;
                    if (land[c] && areaDepth(a, cx(i), cy(j)) >= 0) hs.push(h[c]!);
                }
        }
        hs.sort((a, b) => a - b);
        const med = hs.length ? hs[hs.length >> 1]! : 0;
        const q1 = hs.length ? hs[Math.floor(hs.length * 0.25)]! : 0;
        const q3 = hs.length ? hs[Math.floor(hs.length * 0.75)]! : 0;
        ref[k] = med;
        // La mitad del rango intercuartílico, con un mínimo de medio metro.
        tol[k] = Math.max(0.5, (q3 - q1) / 2);
    });

    // Dueño de cada celda: la zona más pequeña cuya puntuación sea positiva.
    const owner = new Int16Array(n).fill(-1);
    for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
            const c = j * nx + i;
            if (!land[c]) continue;
            const x = cx(i);
            const y = cy(j);
            for (const k of order) {
                const b = bands[k]!;
                const d = zoneDepth(withArea[k]!, x, y);
                if (d <= -b) continue;
                if (d >= b) {
                    owner[c] = k;
                    break;
                }
                // En la franja: a la altura de la zona empuja hacia fuera; lejos de ella, hacia dentro.
                const f = 1 - 2 * Math.min(1, Math.abs(h[c]! - ref[k]!) / (2 * tol[k]!));
                if (d + b * f > 0) {
                    owner[c] = k;
                    break;
                }
            }
        }
    // Una pasada de mayoría quita las celdas sueltas (ruido del relieve en la franja).
    const clean = owner.slice();
    for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
            const c = j * nx + i;
            if (!land[c]) continue;
            const me = owner[c]!;
            let same = 0;
            const count = new Map<number, number>();
            for (let dj = -1; dj <= 1; dj++)
                for (let di = -1; di <= 1; di++) {
                    if (!di && !dj) continue;
                    const v = owner[c + dj * nx + di]!;
                    if (v === me) same++;
                    else if (land[c + dj * nx + di]) count.set(v, (count.get(v) ?? 0) + 1);
                }
            if (same >= 2) continue;
            let best = me;
            let bestN = 0;
            for (const [v, k] of count)
                if (k > bestN) {
                    best = v;
                    bestN = k;
                }
            clean[c] = best;
        }

    const shapes: ZoneShape[] = withArea.map((z, k) => {
        let cells = 0;
        let sx = 0;
        let sy = 0;
        for (let c = 0; c < n; c++)
            if (clean[c] === k) {
                cells++;
                sx += c % nx;
                sy += Math.floor(c / nx);
            }
        let label: Vec | null = null;
        if (cells) {
            // La celda propia más cercana al centro de masas (el centro puede caer en un hueco).
            const mx = sx / cells;
            const my = sy / cells;
            let bd = Infinity;
            for (let c = 0; c < n; c++) {
                if (clean[c] !== k) continue;
                const d = (c % nx - mx) ** 2 + (Math.floor(c / nx) - my) ** 2;
                if (d < bd) {
                    bd = d;
                    label = { x: cx(c % nx), y: cy(Math.floor(c / nx)) };
                }
            }
        }
        const lines = cells ? contour(clean, nx, ny, k).map((l) => toWorld(chaikin(l, o.smooth), x0, y0, cell)) : [];
        return { id: z.id, lines, label, cells };
    });
    return { x0, y0, cell, nx, ny, owner: clean, shapes };
}

/** Zona dibujada bajo un punto del mundo, o null. */
export function zoneShapeAt(s: ZoneShapes, x: number, y: number): ZoneShape | null {
    const i = Math.floor((x - s.x0) / s.cell);
    const j = Math.floor((y - s.y0) / s.cell);
    if (i < 0 || j < 0 || i >= s.nx || j >= s.ny) return null;
    const k = s.owner[j * s.nx + i]!;
    return k >= 0 ? (s.shapes[k] ?? null) : null;
}

/**
 * Contorno de las celdas con `owner === k` (cuadrados en marcha sobre los centros de celda).
 * Devuelve polilíneas en coordenadas de rejilla (centro de la celda i = i), cerradas cuando
 * vuelven al punto de partida.
 */
export function contour(owner: ArrayLike<number>, nx: number, ny: number, k: number): number[][] {
    const at = (i: number, j: number): number => (i >= 0 && j >= 0 && i < nx && j < ny && owner[j * nx + i] === k ? 1 : 0);
    // Extremos en medias celdas: coordenadas dobladas, enteras.
    const segs: [number, number, number, number][] = [];
    const B = (i: number, j: number): [number, number] => [2 * i + 1, 2 * j];
    const R = (i: number, j: number): [number, number] => [2 * i + 2, 2 * j + 1];
    const T = (i: number, j: number): [number, number] => [2 * i + 1, 2 * j + 2];
    const L = (i: number, j: number): [number, number] => [2 * i, 2 * j + 1];
    for (let j = -1; j < ny; j++)
        for (let i = -1; i < nx; i++) {
            const m = at(i, j) | (at(i + 1, j) << 1) | (at(i + 1, j + 1) << 2) | (at(i, j + 1) << 3);
            if (m === 0 || m === 15) continue;
            const add = (a: [number, number], b: [number, number]): void => {
                segs.push([a[0], a[1], b[0], b[1]]);
            };
            const b = B(i, j);
            const r = R(i, j);
            const t = T(i, j);
            const l = L(i, j);
            switch (m) {
                case 1:
                case 14:
                    add(l, b);
                    break;
                case 2:
                case 13:
                    add(b, r);
                    break;
                case 3:
                case 12:
                    add(l, r);
                    break;
                case 4:
                case 11:
                    add(r, t);
                    break;
                case 6:
                case 9:
                    add(b, t);
                    break;
                case 7:
                case 8:
                    add(l, t);
                    break;
                case 5:
                    add(l, t);
                    add(b, r);
                    break;
                case 10:
                    add(l, b);
                    add(r, t);
                    break;
            }
        }
    // Encadenar segmentos por sus extremos.
    const key = (x: number, y: number): number => (y + 4) * (2 * nx + 8) + (x + 4);
    const ends = new Map<number, number[]>();
    segs.forEach((s, idx) => {
        for (const kk of [key(s[0], s[1]), key(s[2], s[3])]) {
            let l = ends.get(kk);
            if (!l) ends.set(kk, (l = []));
            l.push(idx);
        }
    });
    const used = new Uint8Array(segs.length);
    const lines: number[][] = [];
    for (let s0 = 0; s0 < segs.length; s0++) {
        if (used[s0]) continue;
        used[s0] = 1;
        const s = segs[s0]!;
        const pts = [s[0], s[1], s[2], s[3]];
        // Hacia delante desde el final, y luego hacia atrás desde el principio.
        for (const forward of [true, false]) {
            for (;;) {
                const x = forward ? pts[pts.length - 2]! : pts[0]!;
                const y = forward ? pts[pts.length - 1]! : pts[1]!;
                const next = ends.get(key(x, y))?.find((q) => !used[q]);
                if (next === undefined) break;
                used[next] = 1;
                const q = segs[next]!;
                const [nx2, ny2] = q[0] === x && q[1] === y ? [q[2], q[3]] : [q[0], q[1]];
                if (forward) pts.push(nx2, ny2);
                else pts.unshift(nx2, ny2);
            }
        }
        lines.push(pts.map((v) => v / 2));
    }
    return lines;
}

/** Suavizado de esquinas (Chaikin); respeta si la línea es cerrada. */
export function chaikin(pts: readonly number[], passes: number): number[] {
    let p = [...pts];
    for (let it = 0; it < passes; it++) {
        const n = p.length / 2;
        if (n < 3) return p;
        const closed = p[0] === p[p.length - 2] && p[1] === p[p.length - 1];
        const out: number[] = [];
        if (!closed) out.push(p[0]!, p[1]!);
        for (let i = 0; i < n - 1; i++) {
            const ax = p[i * 2]!;
            const ay = p[i * 2 + 1]!;
            const bx = p[i * 2 + 2]!;
            const by = p[i * 2 + 3]!;
            out.push(ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25, ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75);
        }
        if (closed) out.push(out[0]!, out[1]!);
        else out.push(p[p.length - 2]!, p[p.length - 1]!);
        p = out;
    }
    return p;
}

function toWorld(pts: readonly number[], x0: number, y0: number, cell: number): Float32Array {
    const out = new Float32Array(pts.length);
    for (let i = 0; i < pts.length; i += 2) {
        out[i] = x0 + (pts[i]! + 0.5) * cell;
        out[i + 1] = y0 + (pts[i + 1]! + 0.5) * cell;
    }
    return out;
}
