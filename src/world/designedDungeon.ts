import type { Vec2 } from '../core/vec2';

export type DesignedTile = '#' | '.' | 'U' | 'N' | 'D' | 'B' | 'C' | 'L' | 'P' | 'T' | 'K' | 'S';

export interface DesignedSpawn {
    id: string;
    archetype: string;
    level: number;
    tile: [number, number];
    guardian?: boolean;
}

export interface DesignedDoor {
    id: string;
    tile: [number, number];
    /** `click` conserva la interacción manual; `proximity` la abre al acercarse el jugador. */
    activation?: 'click' | 'proximity';
    openedBy?: string;
    closesUntilClear?: string;
    shortcut?: boolean;
}

export interface DesignedTrigger {
    id: string;
    kind: 'lever' | 'pressure-plate' | 'timed-trap' | 'clear-room';
    tile: [number, number];
    targets: string[];
    durationSeconds?: number;
}

export interface DesignedTorch {
    /** Posición en coordenadas de baldosa (centro de la baldosa de roca). */
    tile: [number, number];
    /** Normal hacia el suelo: `[1,0]` (derecha), `[-1,0]` (izquierda), `[0,1]` (abajo), `[0,-1]` (arriba). */
    dir: [number, number];
}

export interface DesignedProp {
    /** Nombre del nodo en el GLB (p. ej. `crip_altar_huaca`). */
    piece: string;
    /** Posición en coordenadas de baldosa (centro de la baldosa caminable). */
    tile: [number, number];
    /** Giro en grados alrededor de Y (0 = norte). */
    rotDeg?: number;
    /** Escala relativa (1 = tamaño del modelo). */
    scale?: number;
}

export interface DesignedFloorDef {
    id: string;
    mode: 'hand' | 'seed';
    rows?: string[];
    spawns?: DesignedSpawn[];
    doors?: DesignedDoor[];
    triggers?: DesignedTrigger[];
    /** Antorchas declaradas explícitamente. Si existen, el generador automático no pone ninguna. */
    torches?: DesignedTorch[];
    /** Piezas decorativas de utileria_cripta.glb. */
    props?: DesignedProp[];
    rareSpawn?: {
        id: string;
        archetype: string;
        chance: number;
        tile: [number, number];
        sign: { message: string; sound: string; light: string };
    };
}

export interface DesignedDungeonDef {
    id: string;
    tileSize: number;
    floors: DesignedFloorDef[];
}

export interface FloorValidation {
    ok: boolean;
    errors: string[];
    reachable: Set<string>;
}

const WALKABLE = new Set<DesignedTile>(['.', 'U', 'N', 'D', 'B', 'C', 'L', 'P', 'T', 'K', 'S']);

export function parseRows(rows: readonly string[]): { cols: number; rows: number; cells: string[] } {
    if (rows.length < 3) throw new Error('el piso diseñado necesita al menos 3 filas');
    const cols = rows[0]?.length ?? 0;
    if (cols < 3 || rows.some((r) => r.length !== cols))
        throw new Error('todas las filas del piso diseñado deben tener el mismo ancho');
    const cells = rows.flatMap((r) => [...r]);
    for (const tile of cells)
        if (!WALKABLE.has(tile as DesignedTile) && tile !== '#') throw new Error(`baldosa desconocida: ${tile}`);
    return { cols, rows: rows.length, cells };
}

export function tileToWorld(tile: readonly [number, number], tileSize: number): Vec2 {
    return { x: (tile[0] + 0.5) * tileSize, y: (tile[1] + 0.5) * tileSize };
}

function key(x: number, y: number): string {
    return `${x},${y}`;
}

/**
 * Amplía un piso manual `k` veces (DUN-ANCHO-01, creador 2026-12-09): cada baldosa pasa a ser un bloque
 * k×k, así una puerta o un pasillo de una baldosa mide k baldosas. El símbolo queda en el centro del
 * bloque y las coordenadas de puertas, monstruos, palancas, antorchas y utilería se llevan a ese centro.
 */
export function upscaleDesignedFloor(floor: DesignedFloorDef, k: number): DesignedFloorDef {
    if (k === 1 || floor.mode !== 'hand' || !floor.rows) return floor;
    const mid = Math.floor(k / 2);
    const at = (t: readonly [number, number]): [number, number] => [t[0] * k + mid, t[1] * k + mid];
    const rows: string[] = [];
    for (const row of floor.rows)
        for (let i = 0; i < k; i++)
            rows.push(
                [...row]
                    .map((ch) => {
                        const fill = ch === '#' ? '#' : '.';
                        return Array.from({ length: k }, (_, j) => (i === mid && j === mid ? ch : fill)).join('');
                    })
                    .join(''),
            );
    return {
        ...floor,
        rows,
        ...(floor.spawns ? { spawns: floor.spawns.map((s) => ({ ...s, tile: at(s.tile) })) } : {}),
        ...(floor.doors ? { doors: floor.doors.map((d) => ({ ...d, tile: at(d.tile) })) } : {}),
        ...(floor.triggers ? { triggers: floor.triggers.map((t) => ({ ...t, tile: at(t.tile) })) } : {}),
        ...(floor.torches
            ? {
                  // La antorcha va en la cara de roca que toca el suelo: el borde del bloque hacia `dir`.
                  torches: floor.torches.map((t) => {
                      const [c, r] = at(t.tile);
                      return { ...t, tile: [c + t.dir[0] * mid, r + t.dir[1] * mid] as [number, number] };
                  }),
              }
            : {}),
        ...(floor.props ? { props: floor.props.map((p) => ({ ...p, tile: at(p.tile) })) } : {}),
        ...(floor.rareSpawn ? { rareSpawn: { ...floor.rareSpawn, tile: at(floor.rareSpawn.tile) } } : {}),
    };
}

export function validateDesignedFloor(floor: DesignedFloorDef): FloorValidation {
    if (floor.mode === 'seed') return { ok: true, errors: [], reachable: new Set() };
    const errors: string[] = [];
    let grid: ReturnType<typeof parseRows>;
    try {
        grid = parseRows(floor.rows ?? []);
    } catch (error) {
        return { ok: false, errors: [error instanceof Error ? error.message : String(error)], reachable: new Set() };
    }
    const at = (x: number, y: number): string | undefined => grid.cells[y * grid.cols + x];
    const starts: Array<[number, number]> = [];
    for (let y = 0; y < grid.rows; y++) for (let x = 0; x < grid.cols; x++) if (at(x, y) === 'U') starts.push([x, y]);
    if (starts.length !== 1) errors.push('cada piso manual necesita exactamente una escalera U');
    const ids = new Set<string>();
    for (const door of floor.doors ?? []) {
        if (ids.has(door.id)) errors.push(`puerta duplicada: ${door.id}`);
        ids.add(door.id);
        if (door.activation !== undefined && door.activation !== 'click' && door.activation !== 'proximity')
            errors.push(`${door.id} tiene activación desconocida: ${String(door.activation)}`);
        const [x, y] = door.tile;
        if (!WALKABLE.has((at(x, y) ?? '') as DesignedTile))
            errors.push(`${door.id} no está sobre una baldosa caminable en ${x},${y}`);
    }
    for (const trigger of floor.triggers ?? []) {
        if (ids.has(trigger.id)) errors.push(`id duplicado: ${trigger.id}`);
        ids.add(trigger.id);
        for (const target of trigger.targets)
            if (!(floor.doors ?? []).some((d) => d.id === target))
                errors.push(`${trigger.id} apunta a una puerta inexistente: ${target}`);
    }
    for (const door of floor.doors ?? [])
        if (door.openedBy && !(floor.triggers ?? []).some((t) => t.id === door.openedBy))
            errors.push(`${door.id} no tiene activador ${door.openedBy}`);
    const reachable = new Set<string>();
    const queue: Array<[number, number]> = starts.length ? [starts[0]!] : [];
    while (queue.length) {
        const [x, y] = queue.shift()!;
        const k = key(x, y);
        if (reachable.has(k)) continue;
        const tile = at(x, y);
        if (!tile || !WALKABLE.has(tile as DesignedTile)) continue;
        reachable.add(k);
        for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
        ] as const)
            queue.push([x + dx, y + dy]);
    }
    const required: Array<[string, [number, number]]> = [];
    for (let y = 0; y < grid.rows; y++)
        for (let x = 0; x < grid.cols; x++)
            if ('UNDBCLKSPT'.includes(at(x, y) ?? '')) required.push([at(x, y)!, [x, y]]);
    for (const spawn of floor.spawns ?? []) required.push([`spawn ${spawn.id}`, spawn.tile]);
    for (const [label, [x, y]] of required)
        if (!reachable.has(key(x, y))) errors.push(`${label} no es alcanzable en ${x},${y}`);
    if (!(floor.spawns ?? []).some((s) => s.guardian) && (floor.rows ?? []).some((r) => r.includes('B')))
        errors.push('la baldosa B necesita un spawn guardian');
    return { ok: errors.length === 0, errors, reachable };
}

export interface DungeonPuzzleState {
    openedDoors: Set<string>;
    activeTriggers: Map<string, number>;
    clearedRooms: Set<string>;
    shortcuts: Set<string>;
}

export function createPuzzleState(): DungeonPuzzleState {
    return { openedDoors: new Set(), activeTriggers: new Map(), clearedRooms: new Set(), shortcuts: new Set() };
}

export function activateTrigger(
    floor: DesignedFloorDef,
    state: DungeonPuzzleState,
    triggerId: string,
    nowSeconds: number,
): DungeonPuzzleState {
    const trigger = floor.triggers?.find((t) => t.id === triggerId);
    if (!trigger) return state;
    const next: DungeonPuzzleState = {
        openedDoors: new Set(state.openedDoors),
        activeTriggers: new Map(state.activeTriggers),
        clearedRooms: new Set(state.clearedRooms),
        shortcuts: new Set(state.shortcuts),
    };
    next.activeTriggers.set(
        trigger.id,
        trigger.durationSeconds ? nowSeconds + trigger.durationSeconds : Number.POSITIVE_INFINITY,
    );
    for (const target of trigger.targets) {
        next.openedDoors.add(target);
        if (floor.doors?.find((d) => d.id === target)?.shortcut) next.shortcuts.add(target);
    }
    return next;
}

export function tickPuzzle(floor: DesignedFloorDef, state: DungeonPuzzleState, nowSeconds: number): DungeonPuzzleState {
    const next = createPuzzleState();
    for (const room of state.clearedRooms) next.clearedRooms.add(room);
    for (const shortcut of state.shortcuts) next.shortcuts.add(shortcut);
    for (const [id, expires] of state.activeTriggers) {
        if (expires <= nowSeconds) continue;
        next.activeTriggers.set(id, expires);
        const trigger = floor.triggers?.find((t) => t.id === id);
        for (const target of trigger?.targets ?? []) next.openedDoors.add(target);
    }
    for (const shortcut of next.shortcuts) next.openedDoors.add(shortcut);
    return next;
}

export function shouldSpawnRare(floor: DesignedFloorDef, roll: number): boolean {
    return !!floor.rareSpawn && roll >= 0 && roll < floor.rareSpawn.chance;
}
