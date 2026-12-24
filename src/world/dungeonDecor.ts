/**
 * DUN-OBST-01 (creador, 2026-12-09): obstáculos y adornos del kit base de la mazmorra repartidos con
 * semilla junto a los muros. Las piezas sólidas bloquean su baldosa y nunca cortan el paso: sólo se
 * pone una si las baldosas caminables que la rodean siguen unidas entre sí (así el piso entero sigue
 * conectado). Lógica pura, sin Babylon.
 */
import type { DungeonDecorDef, DungeonDecorPieceDef } from '../data/dungeonSchema';
import { Rng } from '../core/rng';
import type { Vec2 } from '../core/vec2';

export interface DungeonDecor {
    /** Nodo de mazmorra.glb (`d_caja`, `d_velas`…). */
    piece: string;
    pos: Vec2;
    /** Altura sobre el suelo (m). */
    y: number;
    /** Giro en radianes alrededor de Y. */
    rotation: number;
    solid: boolean;
    /** Huella ya girada [x, z] en metros (para el obstáculo). */
    size: [number, number];
    /** Baldosa que ocupa. */
    c: number;
    r: number;
}

export interface DecorInput {
    seed: number;
    cells: Uint8Array;
    cols: number;
    rows: number;
    tileSize: number;
    decor: DungeonDecorDef;
    /** ¿Se puede poner algo en esta baldosa? (salas, lejos de escaleras, cofres, puertas, agua…). */
    allowed: (c: number, r: number) => boolean;
    /** Piezas de mesa o altar junto a las que van velas. */
    tables?: readonly Vec2[];
}

const RING: ReadonlyArray<readonly [number, number]> = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
];

/**
 * ¿Bloquear (c, r) deja unidas las baldosas libres de su anillo? Si el anillo libre forma un solo
 * tramo seguido, todo lo que pasaba por (c, r) puede rodearla.
 */
export function blockKeepsLinked(free: (c: number, r: number) => boolean, c: number, r: number): boolean {
    const ring = RING.map(([dc, dr]) => free(c + dc, r + dr));
    let runs = 0;
    for (let i = 0; i < ring.length; i++) if (ring[i] && !ring[(i + ring.length - 1) % ring.length]) runs++;
    if (ring.every(Boolean)) runs = 1;
    // Las esquinas del anillo sólo unen si una de sus dos aristas vecinas está libre (paso en cruz).
    for (let i = 0; i < ring.length; i += 2)
        if (ring[i] && !ring[(i + 1) % 8] && !ring[(i + 7) % 8]) return false;
    return runs <= 1;
}

function pick(rng: Rng, list: readonly DungeonDecorPieceDef[]): DungeonDecorPieceDef | null {
    const total = list.reduce((s, e) => s + e.weight, 0);
    if (total <= 0) return null;
    let x = rng.next() * total;
    for (const e of list) {
        x -= e.weight;
        if (x < 0) return e;
    }
    return list[list.length - 1]!;
}

export function placeDecor(input: DecorInput): DungeonDecor[] {
    const { cells, cols, rows, tileSize: ts, decor } = input;
    const out: DungeonDecor[] = [];
    if (decor.per100Cells <= 0 || decor.pieces.length === 0) return out;
    const rng = new Rng(input.seed);
    const isFloor = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && cells[r * cols + c] === 1;
    const blocked = new Uint8Array(cells.length);
    const used = new Uint8Array(cells.length);
    const free = (c: number, r: number): boolean => isFloor(c, r) && !blocked[r * cols + c];
    let floorCount = 0;
    for (let i = 0; i < cells.length; i++) floorCount += cells[i]!;
    const target = Math.round((decor.per100Cells * floorCount) / 100);

    // Baldosas junto a un muro: normal (hacia el suelo) del muro y si es rincón.
    const spots: Array<{ c: number; r: number; nx: number; ny: number; corner: boolean }> = [];
    for (let r = 1; r < rows - 1; r++)
        for (let c = 1; c < cols - 1; c++) {
            if (!isFloor(c, r) || !input.allowed(c, r)) continue;
            const wl = !isFloor(c - 1, r);
            const wr = !isFloor(c + 1, r);
            const wu = !isFloor(c, r - 1);
            const wd = !isFloor(c, r + 1);
            if (!(wl || wr || wu || wd)) continue;
            const nx = wl ? 1 : wr ? -1 : 0;
            const ny = wu ? 1 : wd ? -1 : 0;
            spots.push({ c, r, nx, ny, corner: (wl || wr) && (wu || wd) });
        }
    // Barajado determinista.
    for (let i = spots.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        [spots[i], spots[j]] = [spots[j]!, spots[i]!];
    }
    const corners = decor.pieces.filter((p) => p.corner);
    const walls = decor.pieces.filter((p) => !p.corner);
    const near = (c: number, r: number): boolean => {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (used[(r + dr) * cols + c + dc]) return true;
        return false;
    };
    const put = (piece: DungeonDecorPieceDef, c: number, r: number, nx: number, ny: number): void => {
        // De espaldas al muro: el ancho corre a lo largo de la pared.
        const alongX = ny !== 0;
        const rotation = alongX ? (ny < 0 ? Math.PI : 0) : nx > 0 ? -Math.PI / 2 : Math.PI / 2;
        const [w, d] = piece.footprint;
        const size: [number, number] = alongX ? [w, d] : [d, w];
        const inset = Math.max(0, ts / 2 - d / 2 - 0.06);
        const cx = (c + 0.5) * ts;
        const cy = (r + 0.5) * ts;
        // Contra la pared; la pieza de rincón, contra las dos.
        const pos = piece.corner
            ? { x: cx - nx * inset, y: cy - ny * inset }
            : alongX
              ? { x: cx, y: cy - ny * inset }
              : { x: cx - nx * inset, y: cy };
        out.push({ piece: piece.piece, pos, y: piece.lift, rotation, solid: piece.solid, size, c, r });
        used[r * cols + c] = 1;
        if (piece.solid) blocked[r * cols + c] = 1;
    };
    for (const s of spots) {
        if (out.length >= target) break;
        if (near(s.c, s.r)) continue;
        const piece = pick(rng, s.corner && corners.length && rng.chance(0.5) ? corners : walls);
        if (!piece) continue;
        if (piece.solid && !blockKeepsLinked(free, s.c, s.r)) continue;
        put(piece, s.c, s.r, s.nx, s.ny);
    }
    // Velas junto a mesas y altares (no bloquean).
    const candles = decor.pieces.find((p) => p.piece === 'd_velas') ?? decor.pieces.find((p) => !p.solid && !p.corner);
    if (candles)
        for (const t of input.tables ?? []) {
            const c0 = Math.floor(t.x / ts);
            const r0 = Math.floor(t.y / ts);
            for (const [dc, dr] of [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ] as const) {
                const c = c0 + dc;
                const r = r0 + dr;
                if (!isFloor(c, r) || used[r * cols + c] || !input.allowed(c, r)) continue;
                out.push({ piece: candles.piece, pos: { x: t.x + dc * ts * 0.75, y: t.y + dr * ts * 0.75 }, y: 0, rotation: 0, solid: false, size: candles.footprint, c, r });
                used[r * cols + c] = 1;
                break;
            }
        }
    return out;
}
