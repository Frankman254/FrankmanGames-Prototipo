// PASTO-BLOQUES-01: bloques de pasto de 4 × 4 m en Villa Raspadura e Iguanera, y como pieza del editor.
import { describe, expect, it } from 'vitest';
import overworldJson from '../../data/vegetation.json';
import type { PathDef } from '../../src/sim/paths';
import {
    areaCover,
    blockAt,
    BLOCK_METERS,
    BLOCK_STYLES,
    GRASS_BLOCKS,
    grassTile,
    TILE_METERS,
    tileHasGrass,
    TUFT_KINDS,
    type GrassSite,
} from '../../src/world/grassBlocks';
import { GRASS_BLOCK_MODEL, isGrassBlock, propObstacles, type FlatProp } from '../../src/world/scatter';

const block = (x: number, y: number, node = 'grama_densa'): FlatProp => ({
    kind: 'landmark', model: GRASS_BLOCK_MODEL, node, x, y, w: 4, d: 4, rotDeg: 0,
});
const site = (o: { paths?: PathDef[]; props?: FlatProp[]; height?: number; ponds?: unknown[]; pads?: unknown[] } = {}): GrassSite =>
    ({
        terrain: { paths: o.paths ?? [], ponds: o.ponds ?? [], pads: o.pads ?? [] },
        padMargin: 0.5,
        vegetation: { seed: 7, biomes: [], props: o.props ?? [] },
        seaLevel: 0,
        height: () => o.height ?? 10,
    }) as unknown as GrassSite;
// Trozo dentro de Iguanera, sin borde que lo aclare.
const X = 720;
const Z = 224;

describe('bloques de pasto', () => {
    it('cada bloque trae matas que existen y caben en 4 × 4 m', () => {
        for (const s of BLOCK_STYLES)
            for (const [kind, x, z, , scale] of GRASS_BLOCKS.bloques[s]) {
                expect(kind >= 1 && kind <= TUFT_KINDS).toBe(true);
                expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(BLOCK_METERS / 2);
                expect(scale).toBeGreaterThan(0);
            }
        const n = (s: (typeof BLOCK_STYLES)[number]): number => GRASS_BLOCKS.bloques[s].length;
        expect(n('grama_densa')).toBeGreaterThan(n('grama_borde'));
    });

    it('los trozos llenan Iguanera, son estables y apoyan cada mata en el terreno', () => {
        const a = grassTile(site(), X, Z);
        expect(a.length / TILE_METERS ** 2).toBeGreaterThan(5);
        expect(grassTile(site(), X, Z)).toEqual(a);
        expect(a.every((t) => t.y === 10)).toBe(true);
    });

    it('lejos de las áreas no hay nada, y el borde del pueblo se aclara', () => {
        expect(tileHasGrass([], 3000, 3000)).toBe(false);
        expect(grassTile(site(), 3200, 3200)).toEqual([]);
        expect(areaCover(127, 131)).toBe(1);
        const edge = areaCover(127 + 42, 131);
        expect(edge > 0 && edge < 1).toBe(true);
    });

    it('no crece en senderos, casas, construcciones, charcas ni arena', () => {
        const path = { id: 'p', width: 3, points: [{ x: X, y: Z + 8 }, { x: X + 16, y: Z + 8 }] } as unknown as PathDef;
        expect(grassTile(site({ paths: [path] }), X, Z).filter((t) => Math.abs(t.z - Z - 8) < 1)).toEqual([]);
        const free = (o: Parameters<typeof site>[0]): number =>
            grassTile(site(o), X, Z).filter((t) => Math.abs(t.x - X - 8) < 2 && Math.abs(t.z - Z - 8) < 2).length;
        expect(free({})).toBeGreaterThan(0);
        expect(free({ props: [{ kind: 'house', x: X + 8, y: Z + 8, w: 4, d: 4, rotDeg: 0 }] })).toBe(0);
        expect(free({ pads: [{ x: X + 8, y: Z + 8, hw: 3, hd: 3 }] })).toBe(0);
        expect(free({ ponds: [{ x: X + 8, y: Z + 8, radius: 3, shore: 1 }] })).toBe(0);
        expect(grassTile(site({ height: 1 }), X, Z)).toEqual([]);
    });

    it('junto a un sendero va el bloque de orilla, abierto hacia él', () => {
        const at = (points: Array<{ x: number; y: number }>) => blockAt([{ id: 'p', width: 2, points } as unknown as PathDef], 7, 0, 0);
        expect(at([{ x: -9, y: 3 }, { x: 9, y: 3 }])).toEqual({ style: 'grama_borde', turns: 0 });
        expect(at([{ x: 3, y: -9 }, { x: 3, y: 9 }])).toEqual({ style: 'grama_borde', turns: 1 });
    });

    it('un bloque puesto a mano sale en cualquier sitio y se pisa', () => {
        const p = block(3208, 3208);
        expect(tileHasGrass([p], 3200, 3200)).toBe(true);
        expect(grassTile(site({ props: [p] }), 3200, 3200)).toHaveLength(GRASS_BLOCKS.bloques.grama_densa.length);
        // A caballo de dos trozos: entre los dos, todas las matas y ninguna repetida.
        const q = site({ props: [block(3216, 3208)] });
        expect(grassTile(q, 3200, 3200).length + grassTile(q, 3216, 3200).length).toBe(GRASS_BLOCKS.bloques.grama_densa.length);
        expect(isGrassBlock(p)).toBe(true);
        expect(propObstacles(p)).toEqual([]);
    });

    it('donde hay bloques no sale además el pasto suelto', () => {
        const biomes = overworldJson.biomes as unknown as Array<{ id: string; weights: Record<string, number> }>;
        for (const id of ['raspadura', 'iguanera', 'iguanera_muelle', 'iguanera_faro'])
            expect(biomes.find((b) => b.id === id)!.weights['hierba']).toBe(0);
    });
});
