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
}

/** Variación determinista de superficie: bioma, relieve, caminos y costa. */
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
