// Pisos de mazmorra generados con semilla (`data/dungeon.json`): salas
// de varias formas unidas por pasillos en L sobre una rejilla de baldosas, con
// escaleras, cofres, antorchas y la lista de monstruos con su nivel. Sólo datos;
// nada de DOM ni de render, para poder probarlo y reconstruir el `World`.
//   · Un piso es siempre el mismo: semilla = seed + índice × 7919.
//   · Coordenadas en metros del plano XZ, como el resto de la simulación
//     (`Vec2.y` es la Z del render).
import type { GameData } from '../data';
import { loadDungeonFloorMap, type DungeonFloorMapDef } from '../data/dungeonFloorMap';
import type { ArenaSceneryDef, DungeonDef, DungeonFloorDef, DungeonThemeDef } from '../data/dungeonSchema';
import type { LootTableDef } from '../rpg/contracts';
import type { FishingSpotDef } from '../rpg/content';
import { waterDistance, type NavGrid, type RectObstacle } from '../sim/navGrid';
import { fineRock, wallOutline, type WallOutline } from './dungeonContour';
import { placeDecor, type DungeonDecor } from './dungeonDecor';
import { arenaMask, roomMask, shapesFor, type Mask } from './dungeonShapes';
import { placeTallStair, tallStairDesign, type TallStairPlacement } from './tallStairs';
import { Rng } from '../core/rng';
import type { Vec2 } from '../core/vec2';
import designedDungeonJson from '../../data/dungeons/cripta-tulivieja.json';
import {
    parseRows,
    shouldSpawnRare,
    tileToWorld,
    upscaleDesignedFloor,
    validateDesignedFloor,
    type DesignedDungeonDef,
    type DesignedFloorDef,
} from './designedDungeon';

/** Sala en baldosas: [x0, x0 + w) × [y0, y0 + h). */
export interface Room {
    x0: number;
    y0: number;
    w: number;
    h: number;
}

export interface DungeonChest {
    /** Id estable dentro del piso (para recordar los cofres ya abiertos). */
    id: string;
    pos: Vec2;
}

/** Antorcha en una pared: posición junto a la cara y normal hacia la sala. */
export interface DungeonTorch {
    x: number;
    y: number;
    nx: number;
    ny: number;
}

/** Escalera con posición y rotación (radianes, eje Y). */
export interface DungeonStairs {
    x: number;
    y: number;
    /** Rotación Y: el arco de la escalera apunta en la dirección del muro más cercano. */
    rotation: number;
    /** Escalera alta que se recorre (CDX-MAZ-00); sin ella, la escalera corta de siempre. */
    tall?: TallStairPlacement;
}

export interface DungeonSpawn {
    archetype: string;
    pos: Vec2;
    level: number;
    guardian: boolean;
    /** Cuánto más grande que en el mundo (guardianes). */
    size?: number;
    rare?: boolean;
}

/**
 * Puerta en la boca de una sala: tapa `cells` (baldosas de suelo del anillo de fuera de la sala)
 * mientras está cerrada. `horizontal` = la hoja va a lo largo de X (pared de arriba o de abajo).
 */
export interface DungeonDoor {
    id: string;
    /** Interacción manual o apertura automática exclusiva del jugador. */
    activation: 'click' | 'proximity';
    activationRadius?: number;
    room: number;
    x: number;
    y: number;
    /** Ancho del hueco en metros. */
    span: number;
    horizontal: boolean;
    cells: Array<{ c: number; r: number }>;
}

/** Jarra o barril junto a una pared de sala: se rompe con un clic. */
export interface DungeonBreakable {
    id: string;
    kind: 'jar' | 'barrel';
    pos: Vec2;
}

/** Bichos escondidos en una sala que salen cuando el jugador entra en ella. */
export interface DungeonAmbush {
    id: string;
    room: number;
    spawns: DungeonSpawn[];
}

/** Pieza decorativa de utilería en un piso de mazmorra. */
export interface DungeonProp {
    /** Nombre del nodo en el GLB (p. ej. `crip_altar_huaca`). */
    piece: string;
    pos: Vec2;
    /** Giro en radianes alrededor de Y. */
    rotation: number;
    /** Escala relativa (1 = tamaño del modelo). */
    scale: number;
}

/** Pieza de fondo de la sala del guardián, ya en metros del piso. */
export interface DungeonScenery {
    model: string;
    x: number;
    y: number;
    /** Giro en radianes. */
    rotation: number;
    /** Estorba el paso: su huella está en `obstacles`. */
    solid: boolean;
}

export interface DungeonFloor {
    /** 0 = primer piso. */
    index: number;
    /** Documento aislado y editable de este piso. */
    map: DungeonFloorMapDef;
    def: DungeonFloorDef;
    theme: DungeonThemeDef;
    cols: number;
    rows: number;
    tileSize: number;
    width: number;
    depth: number;
    /** 1 = suelo, 0 = roca. */
    cells: Uint8Array;
    rooms: Room[];
    startRoom: number;
    /** Sala más lejana (por los pasillos) de la de llegada: escalera de bajada o guardián. */
    exitRoom: number;
    /** Pares de salas unidas por un pasillo. */
    links: Array<[number, number]>;
    upStairs: DungeonStairs;
    downStairs: DungeonStairs | null;
    /** Dónde aparece el jugador al bajar desde arriba (junto al primer escalón). */
    arrivalFromAbove: Vec2;
    /** Dónde aparece al subir desde el piso de abajo (junto al primer escalón). */
    arrivalFromBelow: Vec2;
    chests: DungeonChest[];
    torches: DungeonTorch[];
    spawns: DungeonSpawn[];
    /** Estanques de pesca (agua en el centro de salas grandes). */
    pools: FishingSpotDef[];
    doors: DungeonDoor[];
    breakables: DungeonBreakable[];
    ambushes: DungeonAmbush[];
    /** Piezas decorativas de utilería (crip_* de utileria_cripta.glb). */
    props: DungeonProp[];
    /** Roca como rectángulos fusionados (rejilla de colisión). */
    /** Obstáculos y adornos del kit base repartidos con semilla (DUN-OBST-01). */
    decor: DungeonDecor[];
    obstacles: RectObstacle[];
    /** Baldosas de roca que tocan suelo (las únicas que se dibujan como muro). */
    wallTiles: Array<{ c: number; r: number }>;
    /** Muros fusionados en rectángulos (cámara). */
    wallRects: RectObstacle[];
    /** Piezas de la sala del guardián (CDX-ARENA-01). */
    scenery?: DungeonScenery[];
    /** Contorno con las esquinas redondeadas: lo que se dibuja y contra lo que se choca (MAZ-DISENO-01). */
    outline?: WallOutline;
}

const FLOOR_SEED_STEP = 7919;

/**
 * Agua no redonda (creador, 2026-11-25) dentro de una caja de semiancho `halfW`×`halfH` (m)
 * centrada en (x, y): un círculo principal y de 2 a 3 lóbulos solapados, todos dentro de la caja.
 */
function irregularWater(
    x: number,
    y: number,
    halfW: number,
    halfH: number,
    rng: Rng,
): { radius: number; lobes: Array<{ x: number; y: number; radius: number }> } {
    const radius = Math.min(halfW, halfH) * 0.62;
    const lobes: Array<{ x: number; y: number; radius: number }> = [];
    const n = rng.int(2, 3);
    const a0 = rng.next() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
        const a = a0 + (k * 2 * Math.PI) / n + rng.range(-0.5, 0.5);
        const d = radius * rng.range(0.6, 0.85);
        const lx = x + Math.cos(a) * d;
        const ly = y + Math.sin(a) * d;
        const r = Math.min(radius * rng.range(0.55, 0.85), halfW - Math.abs(lx - x), halfH - Math.abs(ly - y));
        // Solapa con el principal (d < radius) y no sale de la caja; si queda muy chico, no va.
        if (r >= 0.6) lobes.push({ x: lx, y: ly, radius: r });
    }
    return { radius, lobes };
}
/** Lado mínimo (baldosas) de una sala con estanque, y margen seco (m) alrededor del agua. */
const POOL_MIN_ROOM = 8;
const POOL_MARGIN = 1.2;
/** Pasillos en diagonal: baldosas de diferencia que hacen falta en los dos ejes, y probabilidad. */
const SLANT_MIN = 5;
const SLANT_CHANCE = 0.35;
/** Nada de jarras junto a las escaleras ni donde aparece el jugador (m). */
const STAIRS_CLEARANCE = 2.5;
/** Una boca más ancha que esto (baldosas) es un pasillo que pasa rozando: no lleva puerta. */
const DOOR_MAX_SPAN = 3;
/** Ninguna puerta ni boca más estrecha que esto (DUN-ANCHO-01, creador 2026-12-09). */
export const MIN_PASSAGE_TILES = 3;
/** Los pisos manuales se diseñaron con pasos de una baldosa: se amplían ×3 al generarse. */
export const HAND_FLOOR_SCALE = 3;
/** Una puerta de proximidad debe tener al menos este ancho (baldosas). */
const DOOR_PROXIMITY_MIN_SPAN = 3;
const DESIGNED_DUNGEON = designedDungeonJson as unknown as DesignedDungeonDef;

export function floorSeed(def: DungeonDef, index: number): number {
    return (def.seed + index * FLOOR_SEED_STEP) >>> 0;
}

/** Centro de la baldosa (c, r) en metros. */
export function tileCenter(tileSize: number, c: number, r: number): Vec2 {
    return { x: (c + 0.5) * tileSize, y: (r + 0.5) * tileSize };
}

/**
 * Si una puerta de proximidad tiene menos de `DOOR_PROXIMITY_MIN_SPAN` baldosas,
 * expande `cells` hacia los vecinos del mismo lado (horizontal/vertical) que sean
 * suelo caminable. Recalcula `span` y `x`/`y` (centro del hueco).
 */
function expandProximityDoor(
    door: DungeonDoor,
    cells: Uint8Array,
    cols: number,
    rows: number,
    ts: number,
): void {
    const cellCount = door.cells.length;
    if (cellCount >= DOOR_PROXIMITY_MIN_SPAN) return;
    const needed = DOOR_PROXIMITY_MIN_SPAN - cellCount;
    const added: Array<{ c: number; r: number }> = [];
    const isFloor = (c: number, r: number): boolean =>
        c >= 0 && r >= 0 && c < cols && r < rows && cells[r * cols + c] === 1;
    const isOccupied = (c: number, r: number): boolean =>
        door.cells.some((t) => t.c === c && t.r === r) || added.some((t) => t.c === c && t.r === r);
    if (door.horizontal) {
        // Puerta horizontal: expandir en X (izquierda y derecha).
        const first = door.cells[0]!;
        const last = door.cells[door.cells.length - 1]!;
        // Izquierda.
        for (let i = 1; i <= needed + 1; i++) {
            const nc = first.c - i;
            if (!isFloor(nc, first.r) || isOccupied(nc, first.r)) break;
            added.push({ c: nc, r: first.r });
            if (added.length >= needed) break;
        }
        // Derecha (si falta).
        if (added.length < needed) {
            for (let i = 1; i <= needed + 1; i++) {
                const nc = last.c + i;
                if (!isFloor(nc, last.r) || isOccupied(nc, last.r)) break;
                added.push({ c: nc, r: last.r });
                if (added.length >= needed) break;
            }
        }
    } else {
        // Puerta vertical: expandir en Y (arriba y abajo).
        const first = door.cells[0]!;
        const last = door.cells[door.cells.length - 1]!;
        // Arriba.
        for (let i = 1; i <= needed + 1; i++) {
            const nr = first.r - i;
            if (!isFloor(first.c, nr) || isOccupied(first.c, nr)) break;
            added.push({ c: first.c, r: nr });
            if (added.length >= needed) break;
        }
        // Abajo (si falta).
        if (added.length < needed) {
            for (let i = 1; i <= needed + 1; i++) {
                const nr = last.r + i;
                if (!isFloor(last.c, nr) || isOccupied(last.c, nr)) break;
                added.push({ c: last.c, r: nr });
                if (added.length >= needed) break;
            }
        }
    }
    if (added.length === 0) return;
    // Insertar al inicio y al final según corresponda.
    const allCells = [...door.cells];
    if (door.horizontal) {
        // Separar izquierda (c < first.c) y derecha (c > last.c).
        const left = added.filter((t) => t.c < door.cells[0]!.c).sort((a, b) => b.c - a.c);
        const right = added.filter((t) => t.c > door.cells[door.cells.length - 1]!.c).sort((a, b) => a.c - b.c);
        allCells.unshift(...left);
        allCells.push(...right);
    } else {
        const top = added.filter((t) => t.r < door.cells[0]!.r).sort((a, b) => b.r - a.r);
        const bottom = added.filter((t) => t.r > door.cells[door.cells.length - 1]!.r).sort((a, b) => a.r - b.r);
        allCells.unshift(...top);
        allCells.push(...bottom);
    }
    door.cells = allCells;
    const a = allCells[0]!;
    const b = allCells[allCells.length - 1]!;
    door.span = allCells.length * ts;
    door.x = ((a.c + b.c) / 2 + 0.5) * ts;
    door.y = ((a.r + b.r) / 2 + 0.5) * ts;
}

/**
 * Calcular la rotación de una escalera para que el arco apunte hacia el muro
 * y los peldaños bajen hacia la sala caminable.
 *
 * La geometría `d_subida` tiene el arco en -X local y los peldaños bajando hacia +X local.
 * La rotación Y devuelve el ángulo que alinea +X local con la dirección del suelo más cercano.
 */
function stairsRotation(cells: Uint8Array, cols: number, rows: number, c: number, r: number): number {
    // Buscar la dirección (dx, dz) hacia el suelo caminable más cercano en 4 direcciones.
    // La escalera está en una baldosa de suelo; buscamos hacia dónde hay más suelo
    // para orientar los peldaños en esa dirección.
    let bestDir: { dx: number; dz: number } | null = null;
    let bestScore = -1;
    for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ] as const) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        if (!cells[nr * cols + nc]) continue; // no es suelo
        // Contar cuántas baldosas de suelo hay en esta dirección (para elegir la más abierta).
        let score = 0;
        for (let step = 1; step <= 3; step++) {
            const sc = c + dc * step;
            const sr = r + dr * step;
            if (sc < 0 || sr < 0 || sc >= cols || sr >= rows) break;
            if (cells[sr * cols + sc]) score++;
            else break;
        }
        if (score > bestScore) {
            bestScore = score;
            bestDir = { dx: dc, dz: dr };
        }
    }
    // Si no se encontró dirección, usar el centro de las salas como fallback.
    if (!bestDir) return 0;
    // +X local de la escalera debe apuntar hacia bestDir (los peldaños bajan hacia la sala).
    // Math.atan2(-dz, dx) da el yaw que alinea +X con (dx, dz).
    // Pero como dz es Y en coordenadas del juego, usamos atan2(-bestDir.dz, bestDir.dx).
    // El signo de dz se invierte porque en Babylon Y del juego = Z del mundo.
    return Math.atan2(-bestDir.dz, bestDir.dx);
}

/**
 * Calcular la posición de llegada junto al primer escalón (lado bajo),
 * no junto al arco (lado alto).
 *
 * La escalera tiene el arco en -X local y los peldaños bajando hacia +X local.
 * El jugador debe aparecer en el lado +X local (primer escalón), desplazado
 * perpendicularmente para no solaparse con la escalera.
 */
/** Baldosas del centro de la arena a la entrada de la bajada: los peldaños siguen hacia el muro. */
const BEHIND_BOSS = 5;

/** Sitio de la bajada de una arena: al otro lado de la boca por la que se entra. */
function behindBoss(
    cells: Uint8Array,
    cols: number,
    rows: number,
    rm: Room,
    mid: { c: number; r: number },
): { c: number; r: number; rotation: number } {
    const open = (c: number, r: number): boolean =>
        c >= 0 && r >= 0 && c < cols && r < rows && cells[r * cols + c] === 1;
    const sides = [
        { dc: -1, dr: 0, n: 0 },
        { dc: 1, dr: 0, n: 0 },
        { dc: 0, dr: -1, n: 0 },
        { dc: 0, dr: 1, n: 0 },
    ];
    for (let r = rm.y0; r < rm.y0 + rm.h; r++) {
        if (open(rm.x0 - 1, r)) sides[0]!.n++;
        if (open(rm.x0 + rm.w, r)) sides[1]!.n++;
    }
    for (let c = rm.x0; c < rm.x0 + rm.w; c++) {
        if (open(c, rm.y0 - 1)) sides[2]!.n++;
        if (open(c, rm.y0 + rm.h)) sides[3]!.n++;
    }
    const mouth = sides.reduce((a, b) => (b.n > a.n ? b : a));
    const reachOf = (dc: number): number => Math.min(BEHIND_BOSS, Math.floor((dc ? rm.w : rm.h) / 2) - 4);
    let dc = -mouth.dc;
    let dr = -mouth.dr;
    // En un salón estrecho no cabe enfrente de la boca: va en una punta.
    if (reachOf(dc) < BEHIND_BOSS && reachOf(dr) > reachOf(dc)) [dc, dr] = [Math.abs(dr), Math.abs(dc)];
    let k = Math.max(2, reachOf(dc));
    while (k > 1 && !open(mid.c + dc * k, mid.r + dr * k)) k--;
    return { c: mid.c + dc * k, r: mid.r + dr * k, rotation: Math.atan2(-dr, dc) };
}

function arrivalBesideStairs(stairs: DungeonStairs, cells: Uint8Array, cols: number, ts: number): Vec2 {
    // Dirección del primer escalón: +X local rotado por la rotación de la escalera.
    const cos = Math.cos(stairs.rotation);
    const sin = Math.sin(stairs.rotation);
    // +X local en coordenadas del mundo: (cos, -sin)
    // Perpendicular (a la derecha de la escalera): (sin, cos)
    // Probar posiciones a 1-2 baldosas del lado bajo (+X local) con offset perpendicular.
    const offsets = [
        { dx: cos * 1.5 + sin * 0.8, dy: -sin * 1.5 + cos * 0.8 },
        { dx: cos * 1.5 - sin * 0.8, dy: -sin * 1.5 - cos * 0.8 },
        { dx: cos * 2.0 + sin * 0.5, dy: -sin * 2.0 + cos * 0.5 },
        { dx: cos * 2.0 - sin * 0.5, dy: -sin * 2.0 - cos * 0.5 },
        { dx: cos * 1.0, dy: -sin * 1.0 },
    ];
    for (const o of offsets) {
        const px = stairs.x + o.dx;
        const py = stairs.y + o.dy;
        const tc = Math.floor(px / ts - 0.5);
        const tr = Math.floor(py / ts - 0.5);
        if (tc >= 0 && tr >= 0 && tc < cols && cells[tr * cols + tc]) {
            return tileCenter(ts, tc, tr);
        }
    }
    // Fallback: 2 baldosas en cualquier dirección caminable desde la escalera.
    const sc = Math.floor(stairs.x / ts - 0.5);
    const sr = Math.floor(stairs.y / ts - 0.5);
    for (const [dc, dr] of [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2],
    ] as const) {
        const nc = sc + dc,
            nr = sr + dr;
        if (nc >= 0 && nr >= 0 && nc < cols && cells[nr * cols + nc]) {
            return tileCenter(ts, nc, nr);
        }
    }
    return { x: stairs.x, y: stairs.y };
}

function roomCenterTile(rm: Room): { c: number; r: number } {
    return { c: rm.x0 + Math.floor(rm.w / 2), r: rm.y0 + Math.floor(rm.h / 2) };
}

function overlaps(a: Room, b: Room, gap: number): boolean {
    return a.x0 - gap < b.x0 + b.w && b.x0 - gap < a.x0 + a.w && a.y0 - gap < b.y0 + b.h && b.y0 - gap < a.y0 + a.h;
}

function pickWeighted<T extends { weight: number }>(rng: Rng, list: readonly T[]): T {
    const total = list.reduce((s, e) => s + e.weight, 0);
    let x = rng.next() * total;
    for (const e of list) {
        x -= e.weight;
        if (x < 0) return e;
    }
    return list[list.length - 1]!;
}

/** Fusiona las baldosas marcadas en rectángulos (tiras por fila que se alargan hacia abajo). */
export function mergeRects(mask: Uint8Array, cols: number, rows: number, tileSize: number): RectObstacle[] {
    const used = new Uint8Array(mask.length);
    const out: RectObstacle[] = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const i = r * cols + c;
            if (!mask[i] || used[i]) continue;
            let w = 1;
            while (c + w < cols && mask[i + w] && !used[i + w]) w++;
            let h = 1;
            grow: while (r + h < rows) {
                for (let k = 0; k < w; k++) {
                    const j = (r + h) * cols + c + k;
                    if (!mask[j] || used[j]) break grow;
                }
                h++;
            }
            for (let dy = 0; dy < h; dy++) for (let k = 0; k < w; k++) used[(r + dy) * cols + c + k] = 1;
            out.push({ x: (c + w / 2) * tileSize, y: (r + h / 2) * tileSize, w: w * tileSize, d: h * tileSize });
        }
    }
    return out;
}

/** Distancia en baldosas de suelo desde (c, r) a todas (BFS en 4 direcciones); -1 = inalcanzable. */
export function floodDistances(cells: Uint8Array, cols: number, rows: number, c: number, r: number): Int32Array {
    const dist = new Int32Array(cells.length).fill(-1);
    const start = r * cols + c;
    if (!cells[start]) return dist;
    const queue = new Int32Array(cells.length);
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    dist[start] = 0;
    while (head < tail) {
        const i = queue[head++]!;
        const x = i % cols;
        const y = (i - x) / cols;
        const next = [
            x > 0 ? i - 1 : -1,
            x < cols - 1 ? i + 1 : -1,
            y > 0 ? i - cols : -1,
            y < rows - 1 ? i + cols : -1,
        ];
        for (const j of next) {
            if (j < 0 || !cells[j] || dist[j]! >= 0) continue;
            dist[j] = (dist[i] ?? 0) + 1;
            queue[tail++] = j;
        }
    }
    return dist;
}

function generateHandFloor(def: DungeonDef, index: number, designed: DesignedFloorDef): DungeonFloor {
    const hand = upscaleDesignedFloor(designed, HAND_FLOOR_SCALE);
    const checked = validateDesignedFloor(hand);
    if (!checked.ok) throw new Error(`[dungeon] piso manual ${hand.id}: ${checked.errors.join('; ')}`);
    const fd = def.floors[index]!;
    const theme = def.themes[fd.theme]!;
    const grid = parseRows(hand.rows ?? []);
    const cells = new Uint8Array(grid.cells.map((tile) => (tile === '#' ? 0 : 1)));
    const tiles = (symbol?: string): Array<[number, number]> => {
        const out: Array<[number, number]> = [];
        for (let r = 0; r < grid.rows; r++)
            for (let c = 0; c < grid.cols; c++)
                if (symbol ? grid.cells[r * grid.cols + c] === symbol : cells[r * grid.cols + c]) out.push([c, r]);
        return out;
    };
    const up = tiles('U')[0]!;
    const down = tiles('N')[0] ?? null;
    const boss = hand.spawns?.find((s) => s.guardian)?.tile ?? null;
    const exit = down ?? boss ?? tiles().at(-1)!;
    const roomTiles = [
        up,
        ...tiles()
            .filter(([c, r]) => (c !== up[0] || r !== up[1]) && (c !== exit[0] || r !== exit[1]))
            .slice(0, Math.max(0, fd.rooms.min - 2)),
        exit,
    ];
    const rooms: Room[] = roomTiles.map(([c, r]) => ({ x0: c, y0: r, w: 1, h: 1 }));
    const links: Array<[number, number]> = rooms.slice(1).map((_, i) => [i, i + 1]);
    const ts = DESIGNED_DUNGEON.tileSize || def.tileSize;
    const at = (tile: readonly [number, number]): Vec2 => tileToWorld(tile, ts);
    const _beside = ([c, r]: readonly [number, number]): Vec2 => {
        for (const [dc, dr] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
        ] as const)
            if (cells[(r + dr) * grid.cols + c + dc]) return at([c + dc, r + dr]);
        return at([c, r]);
    };
    const spawns: DungeonSpawn[] = (hand.spawns ?? []).map((spawn) => ({
        archetype: spawn.archetype,
        pos: at(spawn.tile),
        level: spawn.level,
        guardian: !!spawn.guardian,
    }));
    if (hand.rareSpawn) {
        const rng = new Rng(floorSeed(def, index));
        if (shouldSpawnRare(hand, rng.next()))
            spawns.push({
                archetype: hand.rareSpawn.archetype,
                pos: at(hand.rareSpawn.tile),
                level: fd.levelMax + 2,
                guardian: false,
                rare: true,
            });
    }
    const chestTiles = tiles('C');
    const extraChestTiles = tiles().filter(
        ([c, r]) => !chestTiles.some((p) => p[0] === c && p[1] === r) && !(c === up[0] && r === up[1]),
    );
    while (chestTiles.length < fd.chests && extraChestTiles.length)
        chestTiles.push(extraChestTiles.splice(Math.floor(extraChestTiles.length / 2), 1)[0]!);
    const chests: DungeonChest[] = chestTiles
        .slice(0, fd.chests)
        .map((tile, i) => ({ id: `${index}:hand:${i}`, pos: at(tile) }));
    const floorMap = loadDungeonFloorMap(def.maps, index, floorSeed(def, index), def.tileSize / 3, 'hand');
    const doors: DungeonDoor[] = (hand.doors ?? []).map((door) => {
        const [c, r] = door.tile;
        const verticalPassage = !!cells[(r - 1) * grid.cols + c] && !!cells[(r + 1) * grid.cols + c];
        let room = 0;
        let best = Number.POSITIVE_INFINITY;
        roomTiles.forEach(([rc, rr], i) => {
            const d = (rc - c) ** 2 + (rr - r) ** 2;
            if (d < best) {
                best = d;
                room = i;
            }
        });
        const pos = at(door.tile);
        return {
            id: door.id,
            activation: floorMap.doors[door.id]?.activation ?? door.activation ?? 'click',
            ...(floorMap.doors[door.id]?.radius === undefined
                ? {}
                : { activationRadius: floorMap.doors[door.id]!.radius }),
            room,
            x: pos.x,
            y: pos.y,
            // La puerta cierra todo el ancho del paso ampliado (HAND_FLOOR_SCALE baldosas).
            span: ts * HAND_FLOOR_SCALE,
            horizontal: verticalPassage,
            cells: Array.from({ length: HAND_FLOOR_SCALE }, (_, k) => {
                const d = k - Math.floor(HAND_FLOOR_SCALE / 2);
                return verticalPassage ? { c: c + d, r } : { c, r: r + d };
            }),
        };
    });
    // Las puertas de proximidad deben tener al menos DOOR_PROXIMITY_MIN_SPAN baldosas.
    for (const door of doors) {
        if (door.activation === 'proximity') {
            expandProximityDoor(door, cells, grid.cols, grid.rows, ts);
        }
    }
    const wallTiles: Array<{ c: number; r: number }> = [];
    const wallMask = new Uint8Array(cells.length);
    for (let r = 0; r < grid.rows; r++)
        for (let c = 0; c < grid.cols; c++) {
            if (cells[r * grid.cols + c]) continue;
            const touches = (
                [
                    [1, 0],
                    [-1, 0],
                    [0, 1],
                    [0, -1],
                ] as const
            ).some(([dc, dr]) => cells[(r + dr) * grid.cols + c + dc]);
            if (touches) {
                wallTiles.push({ c, r });
                wallMask[r * grid.cols + c] = 1;
            }
        }
    // Antorchas: una cada `torchEvery` baldosas de muro, con la normal hacia el suelo.
    // Filtrar las que quedan cerca de escaleras o sobre puertas.
    // Calcular primero los puntos a evitar (escaleras y llegadas).
    const upRot = stairsRotation(cells, grid.cols, grid.rows, up[0], up[1]);
    const handUpStairs = { ...at(up), rotation: upRot };
    const downRot = down ? stairsRotation(cells, grid.cols, grid.rows, down[0], down[1]) : 0;
    const handDownStairs = down ? { ...at(down), rotation: downRot } : null;
    const handArrivalFromAbove = arrivalBesideStairs(handUpStairs, cells, grid.cols, ts);
    const handArrivalFromBelow = arrivalBesideStairs(
        { x: at(exit).x, y: at(exit).y, rotation: downRot || upRot },
        cells,
        grid.cols,
        ts,
    );
    const handTorches: DungeonTorch[] = [];
    // Las antorchas que declara el piso van primero. Como las plantas a mano se
    // agrandan HAND_FLOOR_SCALE veces (DUN-ANCHO-01), la generación automática
    // completa los muros que quedan lejos de las declaradas.
    if (hand.torches && hand.torches.length > 0) {
        for (const t of hand.torches) {
            const [tc, tr] = t.tile;
            const [tnx, tny] = t.dir;
            // Validar que la baldosa es roca y la normal apunta a suelo.
            if (tc < 0 || tr < 0 || tc >= grid.cols || tr >= grid.rows) continue;
            if (cells[tr * grid.cols + tc]) continue; // no es roca
            const nc = tc + tnx,
                nr = tr + tny;
            if (nc < 0 || nr < 0 || nc >= grid.cols || nr >= grid.rows || !cells[nr * grid.cols + nc]) continue;
            const pos = { x: (tc + 0.5) * ts, y: (tr + 0.5) * ts };
            const edgeX = pos.x + tnx * (ts * 0.5);
            const edgeY = pos.y + tny * (ts * 0.5);
            handTorches.push({ x: edgeX, y: edgeY, nx: tnx, ny: tny });
        }
    }
    {
        const declared = handTorches.slice();
        const nearDeclared = (x: number, y: number): boolean =>
            declared.some((t) => Math.hypot(t.x - x, t.y - y) < def.light.torchEvery * ts);
        // Generación automática: una cada `torchEvery` baldosas de muro, con la normal hacia el suelo.
        const avoidPoints: Vec2[] = [handUpStairs, handDownStairs, handArrivalFromAbove, handArrivalFromBelow].filter(
            Boolean,
        ) as Vec2[];
        // Baldosas de puerta (en coordenadas de grid).
        const doorTileSet = new Set<string>();
        for (const d of doors) {
            for (const cell of d.cells) doorTileSet.add(`${cell.c},${cell.r}`);
        }
        let wallIndex = 0;
        for (const { c, r } of wallTiles) {
            if (wallIndex % def.light.torchEvery !== 0) {
                wallIndex++;
                continue;
            }
            wallIndex++;
            // No sobre puertas.
            if (doorTileSet.has(`${c},${r}`)) continue;
            // No cerca de escaleras.
            const pos = { x: (c + 0.5) * ts, y: (r + 0.5) * ts };
            if (avoidPoints.some((q) => Math.hypot(pos.x - q.x, pos.y - q.y) <= STAIRS_CLEARANCE)) continue;
            // Calcular la normal hacia el suelo más cercano (4 direcciones).
            let nx = 0,
                ny = 0,
                bestDist = Infinity;
            for (const [dc, dr] of [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ] as const) {
                const nc = c + dc,
                    nr = r + dr;
                if (nc >= 0 && nr >= 0 && nc < grid.cols && nr < grid.rows && cells[nr * grid.cols + nc]) {
                    // Esta cara separa roca y suelo: la normal apunta al suelo.
                    nx = dc;
                    ny = dr;
                    bestDist = 0;
                    break;
                }
            }
            // Si no hay suelo en las 4 direcciones adyacentes (esquina aislada), no poner antorcha.
            if (bestDist === Infinity) continue;
            // Posición: plano de pared exacto (borde roca/suelo). El modelo O9 ya no
            // penetra, así que no hay que "asomarlo" con rellenos.
            const edgeX = pos.x + nx * (ts * 0.5);
            const edgeY = pos.y + ny * (ts * 0.5);
            if (nearDeclared(edgeX, edgeY)) continue;
            // Ni pegada al marco de una puerta (las puertas de las plantas a mano miden 3 baldosas).
            const byDoor = doors.some((d) =>
                d.cells.some((cell) => Math.hypot((cell.c + 0.5) * ts - edgeX, (cell.r + 0.5) * ts - edgeY) < ts * 1.5),
            );
            if (byDoor) continue;
            handTorches.push({ x: edgeX, y: edgeY, nx, ny });
        }
    }
    const solid = new Uint8Array(cells.length);
    for (let i = 0; i < cells.length; i++) solid[i] = cells[i] ? 0 : 1;
    const handProps = (hand.props ?? []).map((p) => ({ ...p, pos: at(p.tile) }));
    const symbols: Vec2[] = [];
    for (let r = 0; r < grid.rows; r++)
        for (let c = 0; c < grid.cols; c++) {
            const ch = grid.cells[r * grid.cols + c];
            if (ch !== '#' && ch !== '.') symbols.push(at([c, r]));
        }
    const handDecor = decorate(
        def,
        index,
        cells,
        grid.cols,
        grid.rows,
        ts,
        [
            handUpStairs,
            ...(handDownStairs ? [handDownStairs] : []),
            handArrivalFromAbove,
            handArrivalFromBelow,
            ...chests.map((ch) => ch.pos),
            ...spawns.map((sp) => sp.pos),
            ...symbols,
            ...handProps.map((p) => p.pos),
            ...rooms.flatMap((rm) => roomKeepPoints(rm, ts)),
        ],
        doors,
        () => true,
        handProps.filter((p) => /altar|sarcofago|mesa/.test(p.piece)).map((p) => p.pos),
    );
    return roundWalls(withTallStairs(
        {
            index,
            map: floorMap,
            def: fd,
            theme,
            cols: grid.cols,
            rows: grid.rows,
            tileSize: ts,
            width: grid.cols * ts,
            depth: grid.rows * ts,
            cells,
            rooms,
            startRoom: 0,
            exitRoom: rooms.length - 1,
            links,
            upStairs: handUpStairs,
            downStairs: handDownStairs,
            arrivalFromAbove: handArrivalFromAbove,
            arrivalFromBelow: handArrivalFromBelow,
            chests,
            torches: handTorches,
            spawns,
            pools: [],
            doors,
            breakables: [],
            ambushes: [],
            props: handProps.map((p) => ({
                piece: p.piece,
                pos: p.pos,
                rotation: ((p.rotDeg ?? 0) * Math.PI) / 180,
                scale: p.scale ?? 1,
            })),
            decor: handDecor.decor,
            obstacles: [...mergeRects(solid, grid.cols, grid.rows, ts), ...handDecor.obstacles],
            wallTiles,
            wallRects: mergeRects(wallMask, grid.cols, grid.rows, ts),
        },
        true,
    ));
}

/**
 * Cambia las escaleras cortas por las altas de Codex (CDX-MAZ-00) donde caben: 4×3 baldosas de
 * suelo libres delante de una baldosa de entrada, sin puertas, agua, cofres ni utilería, y sin
 * partir el piso. Lo que quedara encima (monstruos, cofres, jarras, llegadas) se aparta a la
 * baldosa libre más cercana. Si no cabe en ningún sitio, queda la escalera corta.
 */
/** Distancia mínima entre una antorcha y la entrada de una escalera alta (J16). */
const TALL_STAIR_TORCH_CLEARANCE = 2.2;
/** Baldosas que se aleja del centro de su sala la entrada de una bajada alta, o de una subida (PN1-26b). */
const TALL_STAIR_REACH = 8;

function withTallStairs(f: DungeonFloor, keepPlace = false): DungeonFloor {
    const { cols, rows, cells, tileSize: ts } = f;
    const idx = (c: number, r: number): number => r * cols + c;
    const inGrid = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows;
    const cellOf = (p: Vec2): { c: number; r: number } => ({ c: Math.floor(p.x / ts), r: Math.floor(p.y / ts) });
    const taken = new Uint8Array(cells.length);
    for (const d of f.decor) if (d.solid) taken[idx(d.c, d.r)] = 1;
    for (const p of f.props) {
        const k = cellOf(p.pos);
        if (inGrid(k.c, k.r)) taken[idx(k.c, k.r)] = 1;
    }
    const doorNear = new Set<number>();
    for (const d of f.doors)
        for (const cell of d.cells)
            for (let dr = -1; dr <= 1; dr++)
                for (let dc = -1; dc <= 1; dc++) doorNear.add(idx(cell.c + dc, cell.r + dr));
    const wet = (c: number, r: number): boolean =>
        f.pools.some((o) => waterDistance(o, { x: (c + 0.5) * ts, y: (r + 0.5) * ts }) <= POOL_MARGIN);
    const blocked = new Uint8Array(cells.length);
    const free = (c: number, r: number): boolean =>
        inGrid(c, r) && cells[idx(c, r)] === 1 && !taken[idx(c, r)] && !blocked[idx(c, r)];
    const component = (c: number, r: number, extra: Set<number>): number => {
        const seen = new Uint8Array(cells.length);
        const stack = [idx(c, r)];
        seen[idx(c, r)] = 1;
        let n = 0;
        while (stack.length) {
            const i = stack.pop()!;
            n++;
            const cc = i % cols;
            const rr = (i - cc) / cols;
            for (const [dc, dr] of [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ] as const) {
                const nc = cc + dc;
                const nr = rr + dr;
                if (!free(nc, nr) || extra.has(idx(nc, nr)) || seen[idx(nc, nr)]) continue;
                seen[idx(nc, nr)] = 1;
                stack.push(idx(nc, nr));
            }
        }
        return n;
    };
    // Centros de sala y su borde de entrada (RJ-13) quedan libres; las antorchas, a más de 2 m.
    const keepWithout = (skip?: { c: number; r: number }): Set<number> => {
        const out = new Set<number>();
        for (const rm of f.rooms) {
            const own = !!skip && skip.c >= rm.x0 && skip.c < rm.x0 + rm.w && skip.r >= rm.y0 && skip.r < rm.y0 + rm.h;
            // En la sala de la bajada solo quedan libres las baldosas que tocan su centro (RJ-13).
            const spread = own ? [-0.3, 0, 0.3] : [-0.8, 0, 0.8];
            for (const q of own ? roomKeepPoints(rm, ts).slice(0, 1) : roomKeepPoints(rm, ts))
                for (const dx of spread)
                    for (const dy of spread) {
                        const k = cellOf({ x: q.x + dx, y: q.y + dy });
                        out.add(idx(k.c, k.r));
                    }
        }
        return out;
    };
    const keep = keepWithout();
    const nearTorch = (c: number, r: number): boolean =>
        f.torches.some((t) => Math.hypot(t.x - (c + 0.5) * ts, t.y - (r + 0.5) * ts) <= TALL_STAIR_TORCH_CLEARANCE);
    const fit = (s: DungeonStairs, kind: 'up' | 'down', avoid: Set<number>): DungeonStairs => {
        // La bajada usa el diseño de la subida del piso de abajo: se sale y se llega por la misma pieza (PN1-26b).
        const design = tallStairDesign(kind, kind === 'down' ? f.index + 1 : f.index);
        const home = cellOf(s);
        // La bajada estaba en el centro de su sala: puede ocupar el borde de entrada que esa sala reservaba.
        const keepHere = kind === 'down' ? keepWithout(home) : keep;
        const prefer = { dc: Math.round(Math.cos(s.rotation)), dr: Math.round(-Math.sin(s.rotation)) };
        const dirs = [
            prefer,
            { dc: -prefer.dr, dr: prefer.dc },
            { dc: prefer.dr, dr: -prefer.dc },
            { dc: -prefer.dc, dr: -prefer.dr },
        ];
        const anchors: Array<{ c: number; r: number }> = [];
        // En los pisos hechos a mano la escalera no se mueve de su baldosa.
        // La bajada busca más lejos: en las salas pequeñas de la Cueva de los Cocuyos no cabía a 3 baldosas.
        for (let rad = 0; rad <= (keepPlace ? 0 : TALL_STAIR_REACH); rad++)
            for (let dr = -rad; dr <= rad; dr++)
                for (let dc = -rad; dc <= rad; dc++)
                    if (Math.max(Math.abs(dc), Math.abs(dr)) === rad) anchors.push({ c: home.c + dc, r: home.r + dr });
        for (const anchor of anchors) {
            if (!free(anchor.c, anchor.r) || avoid.has(idx(anchor.c, anchor.r)) || wet(anchor.c, anchor.r)) continue;
            if (nearTorch(anchor.c, anchor.r)) continue;
            for (const dir of dirs) {
                const back = { c: anchor.c - dir.dc, r: anchor.r - dir.dr };
                if (free(back.c, back.r) && nearTorch(back.c, back.r)) continue;
                // La llegada (detrás de la entrada) necesita sitio alrededor para Chalo y Nina (JL-362).
                // En una bajada se llega de vuelta desde abajo: basta un margen de una baldosa (PN1-26b).
                let roomy = true;
                const room = kind === 'down' ? 1 : 2;
                for (let dr = -room; dr <= room && roomy; dr++)
                    for (let dc = -room; dc <= room && roomy; dc++) {
                        const c = back.c + dc;
                        const r = back.r + dr;
                        // Sólo cuenta lo que queda detrás de la entrada; delante está la escalera.
                        if ((c - anchor.c) * dir.dc + (r - anchor.r) * dir.dr > 0) continue;
                        if (!free(c, r) || wet(c, r)) roomy = false;
                    }
                if (!roomy) continue;
                const p = placeTallStair(design, kind, anchor, dir, ts);
                const ok = p.cells.every(
                    (k) =>
                        free(k.c, k.r) &&
                        !doorNear.has(idx(k.c, k.r)) &&
                        !wet(k.c, k.r) &&
                        !avoid.has(idx(k.c, k.r)) &&
                        !keepHere.has(idx(k.c, k.r)),
                );
                if (!ok) continue;
                const set = new Set(p.cells.map((k) => idx(k.c, k.r)));
                if (component(anchor.c, anchor.r, set) !== component(anchor.c, anchor.r, new Set()) - set.size)
                    continue;
                for (const k of p.cells) blocked[idx(k.c, k.r)] = 1;
                return { x: (anchor.c + 0.5) * ts, y: (anchor.r + 0.5) * ts, rotation: p.rotation, tall: p };
            }
        }
        return s;
    };
    const downAvoid = new Set<number>();
    const upStairs = fit(f.upStairs, 'up', new Set());
    if (upStairs.tall) {
        const a = upStairs.tall.anchor;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) downAvoid.add(idx(a.c + dc, a.r + dr));
    }
    const downStairs = f.downStairs ? fit(f.downStairs, 'down', downAvoid) : null;
    if (!upStairs.tall && !downStairs?.tall) return f;

    // Apartar lo que quede sobre las baldosas ocupadas.
    const anchorsSet = new Set<number>();
    for (const s of [upStairs, downStairs]) if (s?.tall) anchorsSet.add(idx(s.tall.anchor.c, s.tall.anchor.r));
    const nearestFree = (p: Vec2, allowAnchor: boolean): Vec2 => {
        const k = cellOf(p);
        if (inGrid(k.c, k.r) && !blocked[idx(k.c, k.r)]) return p;
        for (let rad = 1; rad < Math.max(cols, rows); rad++)
            for (let dr = -rad; dr <= rad; dr++)
                for (let dc = -rad; dc <= rad; dc++) {
                    if (Math.max(Math.abs(dc), Math.abs(dr)) !== rad) continue;
                    const c = k.c + dc;
                    const r = k.r + dr;
                    if (free(c, r) && !wet(c, r) && (allowAnchor || !anchorsSet.has(idx(c, r))))
                        return { x: (c + 0.5) * ts, y: (r + 0.5) * ts };
                }
        return p;
    };
    const onStair = (p: Vec2): boolean => {
        const k = cellOf(p);
        return inGrid(k.c, k.r) && blocked[idx(k.c, k.r)] === 1;
    };
    const arrival = (s: DungeonStairs, old: Vec2): Vec2 => {
        if (!s.tall) return nearestFree(old, false);
        // Junto a la baldosa de entrada, del lado contrario a los peldaños.
        const a = s.tall.anchor;
        const back = { c: a.c - s.tall.dir.dc, r: a.r - s.tall.dir.dr };
        if (free(back.c, back.r) && !wet(back.c, back.r)) return { x: (back.c + 0.5) * ts, y: (back.r + 0.5) * ts };
        return { x: (a.c + 0.5) * ts, y: (a.r + 0.5) * ts };
    };
    const solidMask = new Uint8Array(cells.length);
    for (let i = 0; i < cells.length; i++) solidMask[i] = cells[i] ? 0 : 1;
    const decor = f.decor.filter((d) => !blocked[idx(d.c, d.r)]);
    const decorObstacles: RectObstacle[] = decor
        .filter((d) => d.solid)
        .map((d) => ({ x: d.pos.x, y: d.pos.y, w: d.size[0], d: d.size[1] }));
    const moveSpawn = (s: DungeonSpawn): DungeonSpawn =>
        onStair(s.pos) ? { ...s, pos: nearestFree(s.pos, false) } : s;
    return {
        ...f,
        upStairs,
        downStairs,
        arrivalFromAbove: arrival(upStairs, f.arrivalFromAbove),
        arrivalFromBelow: downStairs ? arrival(downStairs, f.arrivalFromBelow) : nearestFree(f.arrivalFromBelow, false),
        spawns: f.spawns.map(moveSpawn),
        ambushes: f.ambushes.map((a) => ({ ...a, spawns: a.spawns.map(moveSpawn) })),
        chests: f.chests.map((c) => (onStair(c.pos) ? { ...c, pos: nearestFree(c.pos, false) } : c)),
        breakables: f.breakables.map((b) => (onStair(b.pos) ? { ...b, pos: nearestFree(b.pos, false) } : b)),
        decor,
        obstacles: [
            ...mergeRects(solidMask, cols, rows, ts),
            ...decorObstacles,
            ...mergeRects(blocked, cols, rows, ts),
        ],
    };
}

/** Pone las piezas propias de la sala del guardián, con su huella cerrada al paso. */
function withScenery(f: DungeonFloor): DungeonFloor {
    const list = f.def.arena?.scenery;
    const boss = f.spawns.find((s) => s.guardian);
    if (!list || !boss) return f;
    const at = (p: ArenaSceneryDef): Vec2 => ({ x: boss.pos.x + p.dx, y: boss.pos.y + p.dy });
    return {
        ...f,
        scenery: list.map((p) => ({ model: p.model, ...at(p), rotation: (p.rotDeg * Math.PI) / 180, solid: !!p.size })),
        obstacles: [
            ...f.obstacles,
            ...list.flatMap((p) => {
                if (!p.size) return [];
                const [w, d] = p.rotDeg % 180 === 0 ? p.size : [p.size[1], p.size[0]];
                return [{ ...at(p), w, d }];
            }),
        ],
    };
}

/** Subdivisiones de la baldosa en la roca de la rejilla de paso (0,375 m). */
const ROCK_SUB = 4;

/**
 * Redondea los muros del piso ya terminado: no mueve nada de lo colocado (cada esquina se recorta lo
 * que dejen los objetos, las antorchas y las puertas) y rehace la roca de los obstáculos.
 */
function roundWalls(f: DungeonFloor): DungeonFloor {
    const { cells, cols, rows, tileSize: ts } = f;
    // Rodear una escalera o un obstáculo puede costar un paso de una baldosa: la roca no lo pisa.
    const around = (k: { c: number; r: number }): Vec2[] =>
        [-1, 0, 1].flatMap((dr) =>
            [-1, 0, 1].filter((dc) => cells[(k.r + dr) * cols + k.c + dc]).map((dc) => tileCenter(ts, k.c + dc, k.r + dr)),
        );
    const outline = wallOutline({
        cells,
        cols,
        rows,
        tileSize: ts,
        pins: [
            ...f.torches.map((t) => ({ x: t.x, y: t.y, reach: TORCH_WALL_REACH })),
            ...f.doors.flatMap((d) =>
                [-1, 1].map((s) => ({
                    x: d.x + (d.horizontal ? (s * d.span) / 2 : 0),
                    y: d.y + (d.horizontal ? 0 : (s * d.span) / 2),
                    reach: ts / 2,
                })),
            ),
        ],
        keep: [
            f.upStairs,
            ...(f.downStairs ? [f.downStairs] : []),
            ...[f.upStairs, f.downStairs].flatMap((s) => (s?.tall?.cells ?? []).flatMap(around)),
            f.arrivalFromAbove,
            f.arrivalFromBelow,
            ...f.chests.map((c) => c.pos),
            ...f.breakables.map((b) => b.pos),
            ...f.spawns.map((s) => s.pos),
            ...f.ambushes.flatMap((a) => a.spawns.map((s) => s.pos)),
            ...f.props.map((p) => p.pos),
            ...f.decor.flatMap((d) => (d.solid ? around(d) : [d.pos])),
        ],
    });
    // La roca de baldosas enteras va siempre la primera en `obstacles`.
    const square = new Uint8Array(cells.length);
    for (let i = 0; i < cells.length; i++) square[i] = cells[i] ? 0 : 1;
    const rest = f.obstacles.slice(mergeRects(square, cols, rows, ts).length);
    const rock = fineRock(cells, cols, rows, ts, outline, ROCK_SUB);
    return {
        ...f,
        outline,
        obstacles: [...mergeRects(rock, cols * ROCK_SUB, rows * ROCK_SUB, ts / ROCK_SUB), ...rest],
    };
}

/** Muro recto que necesita una antorcha a cada lado (m). */
const TORCH_WALL_REACH = 0.8;

/** Distancia libre (m) entre un adorno y una escalera, llegada, cofre o pieza a evitar. */
const DECOR_CLEARANCE = 2.4;

/** Reparte la utilería de `def.decor` y devuelve también sus obstáculos (las piezas sólidas). */
/** Centro de la sala y su orilla oeste (la que se usa si el centro es agua): la utilería no los tapa. */
function roomKeepPoints(rm: Room, ts: number): Vec2[] {
    const cy = (rm.y0 + rm.h / 2) * ts;
    return [
        { x: (rm.x0 + rm.w / 2) * ts, y: cy },
        { x: (rm.x0 + 1) * ts, y: cy },
    ];
}

function decorate(
    def: DungeonDef,
    index: number,
    cells: Uint8Array,
    cols: number,
    rows: number,
    ts: number,
    keep: readonly Vec2[],
    doors: readonly DungeonDoor[],
    extra: (c: number, r: number) => boolean,
    tables: readonly Vec2[] = [],
): { decor: DungeonDecor[]; obstacles: RectObstacle[] } {
    const doorNear = new Set<number>();
    for (const d of doors)
        for (const cell of d.cells)
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) doorNear.add((cell.r + dr) * cols + cell.c + dc);
    const decor = placeDecor({
        seed: floorSeed(def, index) ^ 0xdec0,
        cells,
        cols,
        rows,
        tileSize: ts,
        decor: { ...def.decor, pieces: def.decor.byTheme[def.floors[index]?.theme ?? ''] ?? def.decor.pieces },
        tables,
        allowed: (c, r) => {
            if (doorNear.has(r * cols + c) || !extra(c, r)) return false;
            const p = tileCenter(ts, c, r);
            return keep.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > DECOR_CLEARANCE);
        },
    });
    const obstacles: RectObstacle[] = decor
        .filter((d) => d.solid)
        .map((d) => ({ x: d.pos.x, y: d.pos.y, w: d.size[0], d: d.size[1] }));
    return { decor, obstacles };
}

/** ¿Cabe la baldosa (c, r) en algún cuadrado k×k todo de suelo? */
export function inWideSquare(cells: Uint8Array, cols: number, rows: number, c: number, r: number, k: number): boolean {
    for (let y0 = r - k + 1; y0 <= r; y0++)
        for (let x0 = c - k + 1; x0 <= c; x0++) {
            if (x0 < 0 || y0 < 0 || x0 + k > cols || y0 + k > rows) continue;
            let ok = true;
            for (let y = y0; y < y0 + k && ok; y++) for (let x = x0; x < x0 + k && ok; x++) ok = cells[y * cols + x] === 1;
            if (ok) return true;
        }
    return false;
}

/**
 * Ensancha cada baldosa de suelo que no cabe en un cuadrado k×k de suelo: talla el cuadrado que la
 * contiene con menos roca, sin tocar el borde del mapa. Así no queda paso más estrecho que k.
 */
export function widenNarrowPassages(cells: Uint8Array, cols: number, rows: number, k: number): void {
    for (let r = 1; r < rows - 1; r++)
        for (let c = 1; c < cols - 1; c++) {
            if (!cells[r * cols + c] || inWideSquare(cells, cols, rows, c, r, k)) continue;
            let best: [number, number] | null = null;
            let bestRock = Infinity;
            for (let y0 = r - k + 1; y0 <= r; y0++)
                for (let x0 = c - k + 1; x0 <= c; x0++) {
                    if (x0 < 1 || y0 < 1 || x0 + k > cols - 1 || y0 + k > rows - 1) continue;
                    let rock = 0;
                    for (let y = y0; y < y0 + k; y++) for (let x = x0; x < x0 + k; x++) rock += cells[y * cols + x] ? 0 : 1;
                    if (rock < bestRock) {
                        bestRock = rock;
                        best = [x0, y0];
                    }
                }
            if (!best) continue;
            for (let y = best[1]; y < best[1] + k; y++) for (let x = best[0]; x < best[0] + k; x++) cells[y * cols + x] = 1;
        }
}

/** Genera el piso `index` (0 = el primero) de forma determinista. */
export function generateFloor(def: DungeonDef, index: number): DungeonFloor {
    const fd = def.floors[index];
    if (!fd) throw new Error(`[dungeon] no hay piso ${index}`);
    // PN1-26: los pisos a mano son los de la Cripta; las demás mazmorras se generan enteras.
    const designed = def.maps === DESIGNED_DUNGEON.id ? DESIGNED_DUNGEON.floors[index] : undefined;
    if (designed?.mode === 'hand') return generateHandFloor(def, index, designed);
    const theme = def.themes[fd.theme]!;
    const floorMap = loadDungeonFloorMap(def.maps, index, floorSeed(def, index), def.tileSize / 3, 'seed');
    const rng = new Rng(floorSeed(def, index));
    const { cols, rows } = fd;
    const ts = def.tileSize;
    const cells = new Uint8Array(cols * rows);
    const set = (c: number, r: number): void => {
        if (c >= 1 && r >= 1 && c < cols - 1 && r < rows - 1) cells[r * cols + c] = 1;
    };

    // Salas: intentos al azar sin solaparse (con dos baldosas de roca entre medias).
    const target = rng.int(fd.rooms.min, fd.rooms.max);
    const rooms: Room[] = [];
    // Con arena, la llegada (sala 0) y la del jefe (sala 1) van primero, en esquinas opuestas.
    const arena = fd.arena;
    if (arena) {
        const right = rng.chance(0.5);
        const low = rng.chance(0.5);
        const side = Math.max(fd.roomSize.min, Math.min(10, fd.roomSize.max));
        const corner = (w: number, h: number, r: boolean, l: boolean, gap: number): Room => ({
            x0: r ? cols - w - gap : gap,
            y0: l ? rows - h - gap : gap,
            w,
            h,
        });
        // La llegada deja roca detrás para la escalera alta.
        rooms.push(corner(side, side, !right, !low, 7), corner(arena.w, arena.h, right, low, 2));
        if (overlaps(rooms[0]!, rooms[1]!, 2)) throw new Error(`[dungeon] piso ${index}: no cabe la arena`);
    }
    for (let tries = 0; tries < 600 && rooms.length < target; tries++) {
        const w = rng.int(fd.roomSize.min, fd.roomSize.max);
        const h = rng.int(fd.roomSize.min, fd.roomSize.max);
        if (w > cols - 4 || h > rows - 4) continue;
        const rm = { x0: rng.int(2, cols - w - 2), y0: rng.int(2, rows - h - 2), w, h };
        if (rooms.some((o) => overlaps(o, rm, 2))) continue;
        rooms.push(rm);
    }
    if (rooms.length < 2) throw new Error(`[dungeon] piso ${index}: no caben dos salas en ${cols}×${rows}`);
    // Las formas usan su propia semilla: no cambian el sitio de las salas ni lo que hay en ellas.
    const shapeRng = new Rng(floorSeed(def, index) ^ 0xf02a);
    const paint = (rm: Room, mask: Mask): void => {
        for (let r = 0; r < rm.h; r++)
            for (let c = 0; c < rm.w; c++) if (mask[r * rm.w + c]) set(rm.x0 + c, rm.y0 + r);
    };
    const bossMask = arena ? arenaMask(arena.shape, arena.w, arena.h, shapeRng) : null;
    rooms.forEach((rm, i) => {
        if (i === 1 && bossMask) return paint(rm, bossMask);
        const plain = i === 0 || (fd.pools > 0 && Math.min(rm.w, rm.h) >= POOL_MIN_ROOM);
        const shapes = shapesFor(rm.w, rm.h, theme.natural === true, plain);
        paint(rm, roomMask(shapes[shapeRng.int(0, shapes.length - 1)]!, rm.w, rm.h, shapeRng));
    });

    // Pasillos: árbol de expansión mínima (Prim, distancia Manhattan entre centros) y algún bucle.
    const centers = rooms.map(roomCenterTile);
    const md = (a: number, b: number): number =>
        Math.abs(centers[a]!.c - centers[b]!.c) + Math.abs(centers[a]!.r - centers[b]!.r);
    const links: Array<[number, number]> = [];
    const inTree = new Set<number>([0]);
    while (inTree.size < rooms.length) {
        let best: [number, number] | null = null;
        for (const a of inTree)
            for (let b = 0; b < rooms.length; b++)
                // A la arena se llega por una sola boca, y nunca directo desde la entrada.
                if (!inTree.has(b) && (!arena || (b === 1 ? inTree.size === rooms.length - 1 && (a !== 0 || rooms.length < 3) : a !== 1)) && (!best || md(a, b) < md(best[0], best[1]))) best = [a, b];
        links.push(best!);
        inTree.add(best![1]);
    }
    const linked = (a: number, b: number): boolean =>
        links.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
    const extra: Array<[number, number]> = [];
    for (let a = 0; a < rooms.length; a++)
        for (let b = a + 1; b < rooms.length; b++) if (!linked(a, b) && !(arena && (a === 1 || b === 1))) extra.push([a, b]);
    extra.sort((p, q) => md(p[0], p[1]) - md(q[0], q[1]));
    const pool = extra.slice(0, fd.extraLinks * 3);
    for (let k = 0; k < fd.extraLinks && pool.length > 0; k++)
        links.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]!);

    const cw = def.corridorWidth;
    const lo = Math.floor((cw - 1) / 2);
    const carveH = (r: number, c0: number, c1: number): void => {
        for (let c = Math.min(c0, c1) - lo; c <= Math.max(c0, c1) - lo + cw - 1; c++)
            for (let k = 0; k < cw; k++) set(c, r - lo + k);
    };
    const carveV = (c: number, r0: number, r1: number): void => {
        for (let r = Math.min(r0, r1) - lo; r <= Math.max(r0, r1) - lo + cw - 1; r++)
            for (let k = 0; k < cw; k++) set(c - lo + k, r);
    };
    /** Pasillo en diagonal: el contorno lo convierte en un tramo recto al bies. */
    const carveSlant = (p: { c: number; r: number }, q: { c: number; r: number }): void => {
        const n = Math.max(Math.abs(q.c - p.c), Math.abs(q.r - p.r));
        for (let i = 0; i <= n; i++) {
            const c = Math.round(p.c + ((q.c - p.c) * i) / n);
            const r = Math.round(p.r + ((q.r - p.r) * i) / n);
            for (let dr = 0; dr < cw; dr++) for (let dc = 0; dc < cw; dc++) set(c - lo + dc, r - lo + dr);
        }
    };
    /** ¿Pasa por la arena (con dos baldosas de margen) el pasillo en L que dobla en (c, r)? */
    const crossesArena = (p: { c: number; r: number }, bend: { c: number; r: number }, q: { c: number; r: number }): boolean => {
        const rm = rooms[1]!;
        const hits = (a: { c: number; r: number }, b: { c: number; r: number }): boolean =>
            Math.max(a.c, b.c) >= rm.x0 - 3 &&
            Math.min(a.c, b.c) < rm.x0 + rm.w + 3 &&
            Math.max(a.r, b.r) >= rm.y0 - 3 &&
            Math.min(a.r, b.r) < rm.y0 + rm.h + 3;
        return hits(p, bend) || hits(bend, q);
    };
    for (const [a, b] of links) {
        const p = centers[a]!;
        const q = centers[b]!;
        let across = rng.chance(0.5);
        if (arena) {
            // El último tramo entra por el eje de la arena; los demás pasillos la rodean.
            const rm = rooms[1]!;
            if (b === 1) across = p.r < rm.y0 - 2 || p.r >= rm.y0 + rm.h + 2;
            else if (crossesArena(p, { c: across ? q.c : p.c, r: across ? p.r : q.r }, q)) across = !across;
        } else if (Math.min(Math.abs(p.c - q.c), Math.abs(p.r - q.r)) >= SLANT_MIN && shapeRng.chance(SLANT_CHANCE)) {
            carveSlant(p, q);
            continue;
        }
        if (across) {
            carveH(p.r, p.c, q.c);
            carveV(q.c, p.r, q.r);
        } else {
            carveV(p.c, p.r, q.r);
            carveH(q.r, p.c, q.c);
        }
    }

    // Los pasillos llegan al centro de las salas: en la arena se rehace la planta fuera de los dos ejes.
    if (bossMask) {
        const rm = rooms[1]!;
        const mid = centers[1]!;
        const before = cells.slice();
        for (let r = 0; r < rm.h; r++)
            for (let c = 0; c < rm.w; c++)
                if (Math.abs(rm.x0 + c - mid.c) > 1 && Math.abs(rm.y0 + r - mid.r) > 1)
                    cells[(rm.y0 + r) * cols + rm.x0 + c] = bossMask[r * rm.w + c]!;
        const reach = floodDistances(cells, cols, rows, centers[0]!.c, centers[0]!.r);
        if (centers.some((k) => reach[k.r * cols + k.c]! < 0)) cells.set(before);
    }

    // Ningún paso más estrecho que MIN_PASSAGE_TILES (recortes junto al borde o cruces raros).
    widenNarrowPassages(cells, cols, rows, MIN_PASSAGE_TILES);

    // Llegada en la primera sala; salida en la más lejana por los pasillos.
    const startRoom = 0;
    const s0 = centers[startRoom]!;
    const dist = floodDistances(cells, cols, rows, s0.c, s0.r);
    let exitRoom = 1;
    for (let i = 1; i < rooms.length; i++) {
        const c = centers[i]!;
        if (dist[c.r * cols + c.c]! > dist[centers[exitRoom]!.r * cols + centers[exitRoom]!.c]!) exitRoom = i;
    }
    if (arena) exitRoom = 1;
    // La escalera de bajada necesita un muro recto: la sala de salida vuelve a ser ochavada.
    else {
        const rm = rooms[exitRoom]!;
        paint(rm, roomMask(Math.min(rm.w, rm.h) >= 6 ? 'ochavada' : 'recta', rm.w, rm.h, shapeRng));
    }
    const isLast = index === def.floors.length - 1;
    const at = (t: { c: number; r: number }): Vec2 => tileCenter(ts, t.c, t.r);
    const startCenter = centers[startRoom]!;
    const exitCenter = centers[exitRoom]!;
    const upRot = stairsRotation(cells, cols, rows, startCenter.c, startCenter.r);
    const upStairsPos = at(startCenter);
    const upStairs = { x: upStairsPos.x, y: upStairsPos.y, rotation: upRot };
    // En una arena la bajada va detrás del jefe, al fondo: el centro es para pelear.
    const deep = arena && !isLast ? behindBoss(cells, cols, rows, rooms[exitRoom]!, exitCenter) : null;
    const downRot = isLast ? 0 : (deep?.rotation ?? stairsRotation(cells, cols, rows, exitCenter.c, exitCenter.r));
    const downStairsPos = isLast ? null : at(deep ?? exitCenter);
    const downStairs = isLast ? null : { x: downStairsPos!.x, y: downStairsPos!.y, rotation: downRot };
    const arrivalFromAbove = arrivalBesideStairs(upStairs, cells, cols, ts);
    const arrivalFromBelow = arrivalBesideStairs(
        downStairs ?? { x: at(exitCenter).x, y: at(exitCenter).y, rotation: 0 },
        cells,
        cols,
        ts,
    );

    // Estanques: agua en el centro de salas grandes (ni la de llegada ni la de salida), con dos
    // baldosas de orilla alrededor para rodearla.
    const pools: FishingSpotDef[] = [];
    const poolRooms = rooms
        .map((_, i) => i)
        .filter((i) => i !== startRoom && i !== exitRoom && Math.min(rooms[i]!.w, rooms[i]!.h) >= POOL_MIN_ROOM);
    // Los lóbulos usan su propia semilla: así no cambian los monstruos, cofres ni jarras del piso.
    const lobeRng = new Rng(floorSeed(def, index) ^ 0x5eed);
    for (let k = 0; k < fd.pools && poolRooms.length > 0; k++) {
        const ri = poolRooms.splice(rng.int(0, poolRooms.length - 1), 1)[0]!;
        const rm = rooms[ri]!;
        const x = (rm.x0 + rm.w / 2) * ts;
        const y = (rm.y0 + rm.h / 2) * ts;
        pools.push({
            id: `pool:${index}:${ri}`,
            name: 'Estanque de la cripta',
            x,
            y,
            ...irregularWater(x, y, ((rm.w - 4) * ts) / 2, ((rm.h - 4) * ts) / 2, lobeRng),
            lootTable: fd.poolLootTable,
            nightLootTable: fd.poolNightLootTable,
        });
    }
    /** Lejos del agua (con margen para el cuerpo del monstruo o el objeto). */
    const dry = (p: Vec2): boolean => pools.every((o) => waterDistance(o, p) > POOL_MARGIN);

    // Monstruos: por sala (no en la de llegada), lejos del borde de la sala y del agua.
    const spawns: DungeonSpawn[] = [];
    const open = (c: number, r: number): boolean => {
        for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) if (!cells[(r + dr) * cols + c + dc]) return false;
        return true;
    };
    /** Baldosa despejada de la sala más cercana a (c, r): fuera de los rincones que quita la forma. */
    const settle = (rm: Room, c: number, r: number): Vec2 => {
        let best = { c, r };
        let far = open(c, r) ? 0 : Infinity;
        for (let y = rm.y0 + 1; y < rm.y0 + rm.h - 1 && far > 0; y++)
            for (let x = rm.x0 + 1; x < rm.x0 + rm.w - 1; x++) {
                const d = Math.hypot(x - c, y - r);
                if (d < far && open(x, y)) {
                    far = d;
                    best = { c: x, r: y };
                }
            }
        return tileCenter(ts, best.c, best.r);
    };
    const inside = (rm: Room): Vec2 => {
        const pick = (): Vec2 => settle(rm, rng.int(rm.x0 + 1, rm.x0 + rm.w - 2), rng.int(rm.y0 + 1, rm.y0 + rm.h - 2));
        let p = pick();
        for (let t = 0; t < 30 && !dry(p); t++) p = pick();
        return p;
    };
    rooms.forEach((rm, i) => {
        if (i === startRoom) return;
        const n = rng.int(fd.enemiesPerRoom.min, fd.enemiesPerRoom.max);
        for (let k = 0; k < n; k++) {
            const s = pickWeighted(rng, fd.spawns);
            spawns.push({
                archetype: s.archetype,
                pos: inside(rm),
                level: rng.int(fd.levelMin, fd.levelMax) + s.levelBonus,
                guardian: false,
            });
        }
    });
    // El guardián espera junto a la bajada (o en el centro de la última sala).
    if (fd.guardian)
        spawns.push({
            archetype: fd.guardian.archetype,
            pos: downStairs && !arena ? arrivalFromBelow : at(centers[exitRoom]!),
            level: fd.guardian.level,
            guardian: true,
            ...(fd.guardian.size ? { size: fd.guardian.size } : {}),
        });

    // Cofres: en una esquina de salas al azar (ni la de llegada ni, si se puede, la de salida).
    const candidates = rooms.map((_, i) => i).filter((i) => i !== startRoom && i !== exitRoom);
    if (candidates.length < fd.chests) candidates.push(exitRoom);
    const chests: DungeonChest[] = [];
    for (let k = 0; k < fd.chests && candidates.length > 0; k++) {
        const ri = candidates.splice(rng.int(0, candidates.length - 1), 1)[0]!;
        const rm = rooms[ri]!;
        const c = rng.chance(0.5) ? rm.x0 + 1 : rm.x0 + rm.w - 2;
        const r = rng.chance(0.5) ? rm.y0 + 1 : rm.y0 + rm.h - 2;
        chests.push({ id: `${index}:${ri}`, pos: settle(rm, c, r) });
    }

    // Muros visibles: roca con algún vecino (8 direcciones) de suelo.
    const wallMask = new Uint8Array(cells.length);
    const wallTiles: Array<{ c: number; r: number }> = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (cells[r * cols + c]) continue;
            let touches = false;
            for (let dr = -1; dr <= 1 && !touches; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    const x = c + dc;
                    const y = r + dr;
                    if (x >= 0 && y >= 0 && x < cols && y < rows && cells[y * cols + x]) {
                        touches = true;
                        break;
                    }
                }
            }
            if (touches) {
                wallMask[r * cols + c] = 1;
                wallTiles.push({ c, r });
            }
        }
    }

    // Puertas primero: las antorchas necesitan saber dónde están para no solaparse.
    const doors = placeDoors(rng, fd, rooms, cells, cols, rows, ts, index);
    for (const door of doors) {
        const override = floorMap.doors[door.id];
        door.activation = override?.activation ?? door.activation;
        if (override?.radius !== undefined) door.activationRadius = override.radius;
    }
    // Las puertas de proximidad deben tener al menos DOOR_PROXIMITY_MIN_SPAN baldosas.
    for (const door of doors) {
        if (door.activation === 'proximity') {
            expandProximityDoor(door, cells, cols, rows, ts);
        }
    }

    // Antorchas: después de puertas y escaleras, para excluir huecos y accesos.
    // Una cada `torchEvery` baldosas de muro del contorno de cada sala.
    // La posición es el centro de la baldosa de roca; la normal apunta al suelo.
    const torches: DungeonTorch[] = [];
    // Baldosas ocupadas por puertas (no poner antorcha encima).
    const doorTiles = new Set<string>();
    for (const d of doors) {
        for (const cell of d.cells) doorTiles.add(`${cell.c},${cell.r}`);
    }
    // Distancia mínima a escaleras (en baldosas).
    const stairsClearTile = (c: number, r: number): boolean => {
        const p = tileCenter(ts, c, r);
        const points: { x: number; y: number }[] = [
            upStairs,
            downStairs ?? null,
            arrivalFromAbove,
            arrivalFromBelow,
        ].filter(Boolean) as { x: number; y: number }[];
        return points.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > STAIRS_CLEARANCE);
    };
    for (const rm of rooms) {
        const ring: Array<{ c: number; r: number; nx: number; ny: number }> = [];
        for (let c = rm.x0; c < rm.x0 + rm.w; c++) ring.push({ c, r: rm.y0 - 1, nx: 0, ny: 1 });
        for (let r = rm.y0; r < rm.y0 + rm.h; r++) ring.push({ c: rm.x0 + rm.w, r, nx: -1, ny: 0 });
        for (let c = rm.x0 + rm.w - 1; c >= rm.x0; c--) ring.push({ c, r: rm.y0 + rm.h, nx: 0, ny: -1 });
        for (let r = rm.y0 + rm.h - 1; r >= rm.y0; r--) ring.push({ c: rm.x0 - 1, r, nx: 1, ny: 0 });
        const offset = rng.int(0, def.light.torchEvery - 1);
        /** Tramo recto de muro: así la antorcha no obliga a dejar una esquina en ángulo recto. */
        const flat = (t: { c: number; r: number; nx: number; ny: number }): boolean =>
            [-1, 0, 1].every((s) => {
                const c = t.c + (t.ny ? s : 0);
                const r = t.r + (t.nx ? s : 0);
                return !cells[r * cols + c] && !!cells[(r + t.ny) * cols + c + t.nx];
            });
        const taken = new Set<string>();
        ring.forEach((_, k) => {
            if ((k + offset) % def.light.torchEvery !== 0) return;
            const t = [0, 1, -1, 2, -2].map((s) => ring[k + s]).find((o) => o && flat(o) && !taken.has(`${o.c},${o.r}`)) ?? ring[k]!;
            if (taken.has(`${t.c},${t.r}`)) return;
            taken.add(`${t.c},${t.r}`);
            // La baldosa debe ser roca (no suelo).
            if (cells[t.r * cols + t.c]) return;
            // No sobre puertas.
            if (doorTiles.has(`${t.c},${t.r}`)) return;
            // No cerca de escaleras.
            if (!stairsClearTile(t.c, t.r)) return;
            // La normal debe apuntar a suelo (la cara separa roca y suelo).
            const floorSide = cells[(t.r + t.ny) * cols + t.c + t.nx];
            if (!floorSide) return;
            // Posición: plano de pared exacto (borde roca/suelo). El modelo O9 ya no
            // penetra, así que no hay que "asomarlo" con rellenos.
            const p = tileCenter(ts, t.c, t.r);
            const edgeX = p.x + t.nx * (ts * 0.5);
            const edgeY = p.y + t.ny * (ts * 0.5);
            torches.push({ x: edgeX, y: edgeY, nx: t.nx, ny: t.ny });
        });
    }

    const stairsClear = (p: Vec2): boolean => {
        const points: { x: number; y: number }[] = [
            upStairs,
            downStairs ?? null,
            arrivalFromAbove,
            arrivalFromBelow,
        ].filter(Boolean) as { x: number; y: number }[];
        return points.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > STAIRS_CLEARANCE);
    };
    const breakables = placeBreakables(
        rng,
        fd,
        rooms,
        cells,
        cols,
        ts,
        index,
        (p) => dry(p) && stairsClear(p) && chests.every((c) => Math.hypot(p.x - c.pos.x, p.y - c.pos.y) > 1),
    );

    // Emboscadas: salas (ni la de llegada ni la de salida) con bichos escondidos de más nivel.
    const ambushes: DungeonAmbush[] = [];
    rooms.forEach((rm, ri) => {
        if (ri === startRoom || ri === exitRoom || !rng.chance(fd.ambushChance)) return;
        const n = rng.int(fd.enemiesPerRoom.min, fd.enemiesPerRoom.max) + 1;
        const list: DungeonSpawn[] = [];
        for (let k = 0; k < n; k++) {
            const s = pickWeighted(rng, fd.spawns);
            list.push({
                archetype: s.archetype,
                pos: inside(rm),
                level: Math.min(Math.max(100, fd.levelMax), fd.levelMax + 1 + s.levelBonus),
                guardian: false,
            });
        }
        ambushes.push({ id: `${index}:amb:${ri}`, room: ri, spawns: list });
    });

    const solid = new Uint8Array(cells.length);
    for (let i = 0; i < cells.length; i++) solid[i] = cells[i] ? 0 : 1;
    const roomOf = new Uint8Array(cells.length);
    for (const rm of rooms)
        for (let r = rm.y0; r < rm.y0 + rm.h; r++) for (let c = rm.x0; c < rm.x0 + rm.w; c++) roomOf[r * cols + c] = 1;
    const floorDecor = decorate(
        def,
        index,
        cells,
        cols,
        rows,
        ts,
        [
            upStairs,
            ...(downStairs ? [downStairs] : []),
            arrivalFromAbove,
            arrivalFromBelow,
            ...chests.map((ch) => ch.pos),
            ...breakables.map((b) => b.pos),
            ...rooms.flatMap((rm) => roomKeepPoints(rm, ts)),
        ],
        doors,
        (c, r) => roomOf[r * cols + c] === 1 && dry(tileCenter(ts, c, r)),
    );

    return withScenery(roundWalls(withTallStairs({
        index,
        map: floorMap,
        def: fd,
        theme,
        cols,
        rows,
        tileSize: ts,
        width: cols * ts,
        depth: rows * ts,
        cells,
        rooms,
        startRoom,
        exitRoom,
        links,
        upStairs,
        downStairs,
        arrivalFromAbove,
        arrivalFromBelow,
        chests,
        torches,
        spawns,
        pools,
        doors,
        breakables,
        ambushes,
        props: [],
        decor: floorDecor.decor,
        obstacles: [...mergeRects(solid, cols, rows, ts), ...floorDecor.obstacles],
        wallTiles,
        wallRects: mergeRects(wallMask, cols, rows, ts),
    })));
}

/**
 * Puertas: las bocas de cada sala son tiras de suelo en el anillo de baldosas que la rodea. Solo
 * las estrechas (un pasillo que entra de frente) y sin esquinas abiertas; dos puertas no se tocan.
 */
function placeDoors(
    rng: Rng,
    fd: DungeonFloorDef,
    rooms: readonly Room[],
    cells: Uint8Array,
    cols: number,
    rows: number,
    ts: number,
    index: number,
): DungeonDoor[] {
    const doors: DungeonDoor[] = [];
    if (fd.doorChance <= 0) return doors;
    const floor = (c: number, r: number): boolean =>
        c >= 0 && r >= 0 && c < cols && r < rows && cells[r * cols + c] === 1;
    const taken = new Set<number>();
    rooms.forEach((rm, ri) => {
        // Esquina del anillo abierta junto al hueco = no se puede cerrar con una hoja.
        const tl = floor(rm.x0 - 1, rm.y0 - 1);
        const tr = floor(rm.x0 + rm.w, rm.y0 - 1);
        const bl = floor(rm.x0 - 1, rm.y0 + rm.h);
        const br = floor(rm.x0 + rm.w, rm.y0 + rm.h);
        const sides: Array<{
            horizontal: boolean;
            line: Array<{ c: number; r: number }>;
            startOpen: boolean;
            endOpen: boolean;
        }> = [
            {
                horizontal: true,
                line: Array.from({ length: rm.w }, (_, k) => ({ c: rm.x0 + k, r: rm.y0 - 1 })),
                startOpen: tl,
                endOpen: tr,
            },
            {
                horizontal: true,
                line: Array.from({ length: rm.w }, (_, k) => ({ c: rm.x0 + k, r: rm.y0 + rm.h })),
                startOpen: bl,
                endOpen: br,
            },
            {
                horizontal: false,
                line: Array.from({ length: rm.h }, (_, k) => ({ c: rm.x0 - 1, r: rm.y0 + k })),
                startOpen: tl,
                endOpen: bl,
            },
            {
                horizontal: false,
                line: Array.from({ length: rm.h }, (_, k) => ({ c: rm.x0 + rm.w, r: rm.y0 + k })),
                startOpen: tr,
                endOpen: br,
            },
        ];
        for (const side of sides) {
            const groups: Array<Array<{ c: number; r: number }>> = [];
            let cur: Array<{ c: number; r: number }> = [];
            for (const t of side.line) {
                if (floor(t.c, t.r)) cur.push(t);
                else if (cur.length) {
                    groups.push(cur);
                    cur = [];
                }
            }
            if (cur.length) groups.push(cur);
            for (const g of groups) {
                if (g.length > DOOR_MAX_SPAN || g.length < MIN_PASSAGE_TILES) continue;
                if (
                    (g[0] === side.line[0] && side.startOpen) ||
                    (g[g.length - 1] === side.line[side.line.length - 1] && side.endOpen)
                )
                    continue;
                const near = g.some((t) => NEIGHBOURS.some(([dc, dr]) => taken.has((t.r + dr) * cols + t.c + dc)));
                if (near || !rng.chance(fd.doorChance)) continue;
                for (const t of g) taken.add(t.r * cols + t.c);
                const a = g[0]!;
                const b = g[g.length - 1]!;
                doors.push({
                    id: `${index}:door:${doors.length}`,
                    activation: 'click',
                    room: ri,
                    x: ((a.c + b.c) / 2 + 0.5) * ts,
                    y: ((a.r + b.r) / 2 + 0.5) * ts,
                    span: g.length * ts,
                    horizontal: side.horizontal,
                    cells: g,
                });
            }
        }
    });
    return doors;
}

const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
];

/** Jarras y barriles: en baldosas de sala pegadas a una pared lisa (sin bocas al lado). */
function placeBreakables(
    rng: Rng,
    fd: DungeonFloorDef,
    rooms: readonly Room[],
    cells: Uint8Array,
    cols: number,
    ts: number,
    index: number,
    ok: (p: Vec2) => boolean,
): DungeonBreakable[] {
    const out: DungeonBreakable[] = [];
    if (fd.breakablesPerRoom.max <= 0) return out;
    const rock = (c: number, r: number): boolean => cells[r * cols + c] !== 1;
    const add = (list: Array<{ c: number; r: number }>, c: number, r: number): void => {
        if (!rock(c, r)) list.push({ c, r });
    };
    for (const rm of rooms) {
        const spots: Array<{ c: number; r: number }> = [];
        for (let c = rm.x0; c < rm.x0 + rm.w; c++) {
            if (rock(c - 1, rm.y0 - 1) && rock(c, rm.y0 - 1) && rock(c + 1, rm.y0 - 1)) add(spots, c, rm.y0);
            if (rock(c - 1, rm.y0 + rm.h) && rock(c, rm.y0 + rm.h) && rock(c + 1, rm.y0 + rm.h))
                add(spots, c, rm.y0 + rm.h - 1);
        }
        for (let r = rm.y0 + 1; r < rm.y0 + rm.h - 1; r++) {
            if (rock(rm.x0 - 1, r - 1) && rock(rm.x0 - 1, r) && rock(rm.x0 - 1, r + 1)) add(spots, rm.x0, r);
            if (rock(rm.x0 + rm.w, r - 1) && rock(rm.x0 + rm.w, r) && rock(rm.x0 + rm.w, r + 1))
                add(spots, rm.x0 + rm.w - 1, r);
        }
        const n = rng.int(fd.breakablesPerRoom.min, fd.breakablesPerRoom.max);
        for (let k = 0; k < n && spots.length > 0; k++) {
            const t = spots.splice(rng.int(0, spots.length - 1), 1)[0]!;
            const pos = tileCenter(ts, t.c, t.r);
            if (!ok(pos) || out.some((b) => Math.hypot(b.pos.x - pos.x, b.pos.y - pos.y) < ts * 0.9)) continue;
            out.push({ id: `${index}:brk:${out.length}`, kind: rng.chance(0.5) ? 'jar' : 'barrel', pos });
        }
    }
    return out;
}

/**
 * Rejilla con las puertas cerradas: parte de `base` (la rejilla del piso sin puertas) y tapa el
 * hueco de cada puerta que no esté en `open`.
 */
export function applyDoors(
    grid: NavGrid,
    base: Uint8Array,
    floor: DungeonFloor,
    open: ReadonlySet<string>,
    navRadius: number,
): void {
    grid.blocked.set(base);
    for (const d of floor.doors) {
        if (floor.map.overrides?.[`door:${d.id}`]?.visible === false) continue;
        if (!open.has(d.id)) grid.stamp(doorRect(d, floor.tileSize), navRadius);
    }
}

/** Puertas automáticas que debe abrir el jugador situado en `player`; los enemigos no participan. */
export function proximityDoors(floor: DungeonFloor, open: ReadonlySet<string>, player: Vec2, reach: number): string[] {
    return floor.doors
        .filter(
            (door) =>
                door.activation === 'proximity' &&
                !open.has(door.id) &&
                Math.hypot(player.x - door.x, player.y - door.y) <= (door.activationRadius ?? reach),
        )
        .map((door) => door.id);
}

/** Rectángulo que tapa una puerta cerrada (rejilla de colisión). */
export function doorRect(d: DungeonDoor, tileSize: number): RectObstacle {
    return d.horizontal ? { x: d.x, y: d.y, w: d.span, d: tileSize } : { x: d.x, y: d.y, w: tileSize, d: d.span };
}

/** Delante de la puerta, del lado de `from` (a una baldosa del hueco). */
export function doorApproach(d: DungeonDoor, tileSize: number, from: Vec2): Vec2 {
    const a = d.horizontal ? { x: d.x, y: d.y - tileSize } : { x: d.x - tileSize, y: d.y };
    const b = d.horizontal ? { x: d.x, y: d.y + tileSize } : { x: d.x + tileSize, y: d.y };
    return Math.hypot(from.x - a.x, from.y - a.y) <= Math.hypot(from.x - b.x, from.y - b.y) ? a : b;
}

/** Botín de una jarra o un barril del piso `index`: una fracción del de un cofre. */
export function breakableLootTable(base: LootTableDef, index: number, def: DungeonDef): LootTableDef {
    const chest = chestLootTable(base, index, def.chest);
    const b = def.breakable;
    return {
        ...base,
        rolls: b.rolls,
        gold: {
            min: Math.max(1, Math.round(chest.gold.min * b.goldScale)),
            max: Math.max(1, Math.round(chest.gold.max * b.goldScale)),
            chance: b.goldChance,
        },
    };
}

/** ¿Está el punto dentro de la sala (en metros)? */
export function inRoom(rm: Room, tileSize: number, p: Vec2): boolean {
    return (
        p.x >= rm.x0 * tileSize &&
        p.x <= (rm.x0 + rm.w) * tileSize &&
        p.y >= rm.y0 * tileSize &&
        p.y <= (rm.y0 + rm.h) * tileSize
    );
}

/** Lo que hace falta del inventario para la llave. */
export interface KeyRing {
    count(itemId: string): number;
    readonly slots: ReadonlyArray<{ uid: string; itemId: string } | null>;
    remove(uid: string, quantity: number): unknown;
}

export type KeyCheck = { ok: true; message: string } | { ok: false; message: string };

/**
 * ¿Se puede entrar desde el mundo abierto? Sin llave en los datos, siempre.
 * Con llave: hace falta una en el inventario y, si `consume`, se gasta una.
 * `keyName` = nombre del objeto para el aviso.
 */
export function useDungeonKey(def: DungeonDef, inv: KeyRing, keyName: string): KeyCheck {
    const k = def.key;
    if (!k) return { ok: true, message: '' };
    if (inv.count(k.itemId) <= 0)
        return {
            ok: false,
            message: `La reja de la ${def.name} está cerrada con candado: necesitas una ${keyName}.${k.hint ? ` ${k.hint}` : ''}`,
        };
    if (k.consume) {
        const slot = inv.slots.find((s) => s?.itemId === k.itemId);
        if (slot) inv.remove(slot.uid, 1);
        return { ok: true, message: `Usas una ${keyName}: la reja se abre chirriando (y se queda con la llave).` };
    }
    return { ok: true, message: `Abres la reja con tu ${keyName}.` };
}

/** Rótulo del piso para el aviso de entrada: «Cripta de la Tulivieja · piso 2». */
export function floorTitle(def: DungeonDef, index: number): string {
    return `${def.name} · piso ${index + 1}`;
}

/**
 * Datos de juego con la zona sustituida por el piso: tamaño, roca como
 * obstáculos y el jugador en `start`. El `World` se construye con esto.
 */
export function floorGameData(data: GameData, floor: DungeonFloor, start: Vec2): GameData {
    return {
        ...data,
        zone: {
            ...data.zone,
            shared: undefined,
            originX: 0,
            originY: 0,
            width: floor.width,
            depth: floor.depth,
            playerStart: { ...start },
            obstacles: floor.obstacles,
            navPaint: floor.map.navPaint,
        },
    };
}

/** Tabla de botín de un cofre del piso `index`: más monedas y tiradas cuanto más hondo. */
export function chestLootTable(base: LootTableDef, index: number, chest: DungeonDef['chest']): LootTableDef {
    const k = 1 + chest.goldPerFloor * index;
    return {
        ...base,
        rolls: base.rolls + chest.extraRollsPerFloor * index,
        // Un cofre siempre da monedas.
        gold: { min: Math.round(base.gold.min * k), max: Math.round(base.gold.max * k), chance: 1 },
    };
}

/**
 * Creador (2026-11-25): a la cripta solo se entra hablando con Berto Candado, el portero («berto
 * debe estar en la propia puerta de la mazmorra»). Un clic en la reja lleva a hablar con él.
 */
export const CRYPT_WARDEN_NPC = 'crypt_warden';

/** Metros libres que se buscan alrededor de cada PNJ de la cripta. */
const STAFF_ROOM = 1.6;

/**
 * CLA-CRIPTA2: sitios para los `n` PNJ de la cripta (`crypt: true`) cerca de `arrival`, en suelo
 * caminable, separados de los objetos reservados y sin pisarse entre ellos.
 */
export function cryptStaffSpots(
    arrival: Vec2,
    n: number,
    walkable: (p: Vec2) => boolean,
    reserved: readonly Vec2[] = [],
): Vec2[] {
    const radii = [2.5, 3.5, 4.5, 5.5];
    const out: Vec2[] = [];
    /** Con hueco alrededor: nadie se queda plantado en la boca de un pasillo ni entre un adorno y el muro. */
    const roomy = (p: Vec2): boolean => {
        for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            if (!walkable({ x: p.x + Math.cos(a) * STAFF_ROOM, y: p.y + Math.sin(a) * STAFF_ROOM })) return false;
        }
        return true;
    };
    // Primero los sitios holgados; si no alcanzan, cualquiera caminable.
    for (const fits of [roomy, () => true]) {
        for (const radius of radii) {
            for (let step = 0; step < 16; step++) {
                if (out.length >= n) return out;
                const angle = (step * Math.PI) / 8;
                const p = { x: arrival.x + Math.cos(angle) * radius, y: arrival.y + Math.sin(angle) * radius };
                if (
                    walkable(p) &&
                    fits(p) &&
                    reserved.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= 1) &&
                    out.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= 1.5)
                )
                    out.push(p);
            }
        }
    }
    return out;
}

/**
 * Punto del mundo abierto donde aparece el jugador al salir de la cripta:
 * delante de la boca, a `reach` + 1 m en la dirección a la que mira.
 */
export function entranceExit(def: DungeonDef): Vec2 {
    const a = (def.entrance.facingDeg * Math.PI) / 180;
    const d = def.entrance.reach + 1;
    return { x: def.entrance.x + Math.cos(a) * d, y: def.entrance.y + Math.sin(a) * d };
}

/**
 * PN1-26b (motor) · 2026-12-21: punto donde aparece el hilo de retorno al vencer al guardián.
 * Baldosa de suelo libre a 2–6 baldosas de `from` (donde cayó el guardián y sale su cofre),
 * sin obstáculos y a más de 1,5 m de cualquier cofre. Null si no hay sitio.
 */
export function guardianExitPoint(f: DungeonFloor, from: Vec2): Vec2 | null {
    const ts = f.tileSize;
    const c0 = Math.floor(from.x / ts);
    const r0 = Math.floor(from.y / ts);
    const blockedAt = (p: Vec2): boolean =>
        f.obstacles.some((o) =>
            o.round
                ? Math.hypot(p.x - o.x, p.y - o.y) < o.w / 2 + 0.5
                : Math.abs(p.x - o.x) < o.w / 2 + 0.5 && Math.abs(p.y - o.y) < o.d / 2 + 0.5,
        );
    for (let rad = 2; rad <= 6; rad++) {
        let best: Vec2 | null = null;
        let bestD = Infinity;
        for (let dr = -rad; dr <= rad; dr++)
            for (let dc = -rad; dc <= rad; dc++) {
                if (Math.max(Math.abs(dc), Math.abs(dr)) !== rad) continue;
                const c = c0 + dc;
                const r = r0 + dr;
                if (c < 0 || r < 0 || c >= f.cols || r >= f.rows || f.cells[r * f.cols + c] !== 1) continue;
                const p = tileCenter(ts, c, r);
                if (blockedAt(p) || f.chests.some((ch) => Math.hypot(ch.pos.x - p.x, ch.pos.y - p.y) < 1.5)) continue;
                const d = Math.hypot(p.x - from.x, p.y - from.y);
                if (d < bestD) {
                    best = p;
                    bestD = d;
                }
            }
        if (best) return best;
    }
    return null;
}
