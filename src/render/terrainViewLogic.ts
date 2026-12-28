import { terrainLevel, type TerrainDetailDef } from '../world/detail';
import { fbm, type FbmDef } from '../world/noise';
import { smoothstep } from '../world/terrain';

const TERRAIN_MACRO_NOISE: FbmDef = { scale: 28, octaves: 2, persistence: 0.55 };
const TERRAIN_GRAIN_NOISE: FbmDef = { scale: 4.5, octaves: 2, persistence: 0.5 };
const PEBBLE_NOISE: FbmDef = { scale: 1.7, octaves: 1, persistence: 1 };

export interface TerrainSurfaceTintInput {
    x: number;
    z: number;
    seed: number;
    biomeTint: readonly [number, number, number];
    slope: number;
    pathEdgeDistance: number;
    coastDistance: number;
    height: number;
    seaLevel: number;
    /** Parte del suelo cubierta de pasto (0–1). */
    grass?: number;
}

/** Lo que multiplica al color de la tierra que queda debajo del pasto. */
const TURF_SOIL = [0.4, 0.68, 0.56] as const;

/** Variación determinista de superficie: bioma, pasto, relieve, caminos y costa. */
export function terrainSurfaceTint(input: TerrainSurfaceTintInput): [number, number, number] {
    const { x, z, seed } = input;
    const macro = fbm(x, z, TERRAIN_MACRO_NOISE, seed + 401);
    const grain = fbm(x, z, TERRAIN_GRAIN_NOISE, seed + 809);
    const pebbles = fbm(x, z, PEBBLE_NOISE, seed + 1201);
    const variation = 0.86 + macro * 0.16 + grain * 0.12;
    let color: [number, number, number] = [
        input.biomeTint[0] * variation,
        input.biomeTint[1] * variation,
        input.biomeTint[2] * variation,
    ];
    const mix = (target: readonly [number, number, number], amount: number): void => {
        color = [
            color[0] + (target[0] - color[0]) * amount,
            color[1] + (target[1] - color[1]) * amount,
            color[2] + (target[2] - color[2]) * amount,
        ];
    };

    // PASTO-BLOQUES-02: bajo el pasto la tierra es húmeda y oscura, no naranja (como en la lámina de Codex).
    const turf = (input.grass ?? 0) * smoothstep(0.1, 1.1, input.pathEdgeDistance + (grain - 0.5) * 0.8);
    mix([color[0] * TURF_SOIL[0], color[1] * TURF_SOIL[1], color[2] * TURF_SOIL[2]], turf);

    const slope = smoothstep(0.16, 0.78, input.slope) * 0.3;
    mix([0.78, 0.74, 0.66], slope);

    const noisyEdge = input.pathEdgeDistance + (grain - 0.5) * 0.8;
    const pathBand = smoothstep(-0.15, 0.3, noisyEdge) * (1 - smoothstep(0.85, 2.4, noisyEdge));
    mix([0.78, 0.67, 0.51], pathBand * 0.38);
    mix([0.92, 0.9, 0.84], pathBand * (0.12 + pebbles * 0.28));

    const shoreBand = smoothstep(-40, -8, input.coastDistance) * (1 - smoothstep(60, 85, input.coastDistance));
    const dampSand = 1 - smoothstep(input.seaLevel + 0.3, input.seaLevel + 2.4, input.height);
    mix([0.65, 0.54, 0.41], shoreBand * dampSand * 0.68);

    return [
        Math.min(1.5, Math.max(0, color[0])),
        Math.min(1.5, Math.max(0, color[1])),
        Math.min(1.5, Math.max(0, color[2])),
    ];
}

export interface TerrainChunkBounds {
    x0: number;
    z0: number;
    size: number;
}

export interface TerrainChunkUpdateInput {
    detail: TerrainDetailDef;
    chunk: TerrainChunkBounds;
    playerX: number;
    playerZ: number;
    currentLevel: number;
    hasMesh: boolean;
    budget: number;
}

export interface TerrainChunkUpdate {
    level: number;
    build: boolean;
    budget: number;
}

export function terrainChunkUpdate(input: TerrainChunkUpdateInput): TerrainChunkUpdate {
    const { chunk, playerX, playerZ } = input;
    const dx = Math.max(chunk.x0 - playerX, 0, playerX - (chunk.x0 + chunk.size));
    const dz = Math.max(chunk.z0 - playerZ, 0, playerZ - (chunk.z0 + chunk.size));
    const level = terrainLevel(input.detail, Math.hypot(dx, dz), input.currentLevel);

    if (level === input.currentLevel) return { level, build: false, budget: input.budget };
    if (input.budget <= 0 && (input.hasMesh || input.budget <= -2)) {
        return { level, build: false, budget: input.budget };
    }
    return { level, build: true, budget: input.budget - 1 };
}

/** Vértices de un trozo de `n × n` celdas: la rejilla más dos por cada arista del faldón. */
export function terrainVertexCount(n: number): number {
    return (n + 1) * (n + 1) + 8 * n;
}

const indexCache = new Map<number, Uint16Array | Uint32Array>();

/**
 * Índices de un trozo de `n × n` celdas con su faldón. Solo dependen del detalle, así que todos los
 * trozos del mismo detalle usan el mismo arreglo (PERF-01). Bordes, en orden: abajo, arriba,
 * izquierda y derecha; cada arista añade dos vértices bajados y se ve por los dos lados.
 */
export function terrainIndices(n: number): Uint16Array | Uint32Array {
    const cached = indexCache.get(n);
    if (cached) return cached;
    const line = n + 1;
    const total = terrainVertexCount(n);
    const out = total > 0xffff ? new Uint32Array(n * n * 6 + n * 48) : new Uint16Array(n * n * 6 + n * 48);
    let i = 0;
    const push = (...v: number[]): void => {
        for (const k of v) out[i++] = k;
    };
    for (let r = 0; r < n; r++) {
        for (let q = 0; q < n; q++) {
            const a = r * line + q;
            push(a, a + 1, a + line + 1, a, a + line + 1, a + line);
        }
    }
    let low = line * line;
    for (const [first, stride] of [
        [0, 1],
        [n * line, 1],
        [0, line],
        [n, line],
    ] as const) {
        for (let k = 0; k < n; k++, low += 2) {
            const a = first + k * stride;
            const b = a + stride;
            push(a, b, low + 1, a, low + 1, low, a, low + 1, b, a, low, low + 1);
        }
    }
    indexCache.set(n, out);
    return out;
}
