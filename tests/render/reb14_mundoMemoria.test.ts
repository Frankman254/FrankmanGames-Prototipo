// REB-14 · RAM del mundo (2026-12-20). Medido en Electron (work/claude-reb14/perf/): el detalle del
// suelo, los bancos de peces y el terreno guardaban copias de sus vértices que nadie volvía a leer.
import { Mesh, NullEngine, Scene, Vector3, type AbstractMesh } from '@babylonjs/core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadWorldData } from '../../src/data/worldData';
import { AmbientView } from '../../src/render/ambientView';
import { registerStaticGlb } from '../../src/render/staticModels';
import { terrainIndices, terrainVertexCount } from '../../src/render/terrainViewLogic';
import { WaterView } from '../../src/render/waterView';
import { World } from '../../src/sim/world';
import { buildOverworld, withOverworldZone } from '../../src/world/overworld';

beforeAll(() => {
    const raw = readFileSync(join(__dirname, '..', '..', 'assets', 'models', 'objetos.glb'));
    registerStaticGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
});

afterEach(() => vi.unstubAllGlobals());

describe('terreno: índices por detalle', () => {
    /** Los índices tal como se armaban trozo a trozo antes de compartirlos. */
    const before = (n: number): number[] => {
        const at = (q: number, r: number): number => r * (n + 1) + q;
        const out: number[] = [];
        for (let r = 0; r < n; r++)
            for (let q = 0; q < n; q++)
                out.push(at(q, r), at(q + 1, r), at(q + 1, r + 1), at(q, r), at(q + 1, r + 1), at(q, r + 1));
        let low = (n + 1) * (n + 1);
        const edge = (p: (i: number) => number): void => {
            for (let i = 0; i < n; i++, low += 2) {
                const a = p(i);
                const b = p(i + 1);
                out.push(a, b, low + 1, a, low + 1, low, a, low + 1, b, a, low, low + 1);
            }
        };
        edge((i) => at(i, 0));
        edge((i) => at(i, n));
        edge((i) => at(0, i));
        edge((i) => at(n, i));
        return out;
    };

    it('son los mismos triángulos que antes y un solo arreglo por detalle', () => {
        for (const n of [1, 2, 8, 32, 64]) {
            const idx = terrainIndices(n);
            expect(Array.from(idx)).toEqual(before(n));
            expect(Math.max(...idx)).toBe(terrainVertexCount(n) - 1);
            expect(terrainIndices(n)).toBe(idx);
        }
    });
});

describe('mundo: memoria de las mallas', () => {
    const ow = buildOverworld(loadWorldData());

    it('los bancos de peces comparten geometría y quitar uno no estropea a los demás', () => {
        const scene = new Scene(new NullEngine());
        const world = new World(withOverworldZone(loadGameData(), ow), { encounter: false, seed: 5 });
        const water = new WaterView(scene, ow.def, ow.heights);
        const list = world.shoals!.list;
        expect(list.length).toBeGreaterThan(2);
        for (const s of list) s.respawn = 0;
        water.sync(world, Vector3.Zero(), 0.1);
        const uniq = (re: RegExp): number =>
            new Set(scene.meshes.filter((m) => re.test(m.name)).map((m) => (m as Mesh).geometry!.uniqueId)).size;
        const radii = new Set(list.map((s) => s.radius)).size;
        expect(scene.meshes.filter((m) => /^shoalRing/.test(m.name))).toHaveLength(list.length);
        expect(uniq(/^shoalRing/)).toBe(radii);
        expect(uniq(/^shoalRipple/)).toBe(radii);
        expect(uniq(/^shoalFish/)).toBe(1);

        const geometries = scene.geometries.length;
        for (const s of list) s.respawn = 10;
        water.sync(world, Vector3.Zero(), 0.1);
        expect(scene.meshes.some((m) => /^shoal/.test(m.name))).toBe(false);
        for (const s of list) s.respawn = 0;
        water.sync(world, Vector3.Zero(), 0.1);
        const ring = scene.meshes.find((m) => /^shoalRing/.test(m.name)) as Mesh;
        expect(ring.isEnabled()).toBe(true);
        expect(ring.getTotalVertices()).toBeGreaterThan(0);
        expect(scene.geometries.length).toBe(geometries);
    });

    it('el detalle del suelo no guarda copia en memoria y se rehace si se reinicia la tarjeta gráfica', async () => {
        vi.stubGlobal('fetch', async (url: string) => {
            const raw = readFileSync(join(__dirname, '..', '..', url.split('?')[0]!));
            return new Response(new Uint8Array(raw));
        });
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const view = new AmbientView(scene, ow, {
            addCasters: (_: readonly AbstractMesh[]) => undefined,
            removeCasters: (_: readonly AbstractMesh[]) => undefined,
        });
        const { x, y } = ow.def.playerStart;
        const meshes = (): Mesh[] => scene.meshes.filter((m) => m.name.startsWith('ambiente:')) as Mesh[];
        const bake = (): void => {
            for (let i = 0; i < 40; i++) view.update(1, x, y);
        };
        await vi.waitFor(() => {
            view.update(1, x, y);
            expect(meshes().length).toBeGreaterThan(0);
        }, 20000);
        bake();
        const first = meshes();
        for (const m of first) {
            const kept = m.getVerticesDataKinds().filter((k) => m.getVertexBuffer(k)!.getData());
            expect(kept, m.name).toEqual([]);
            expect(m.geometry!.getIndices()!.length, m.name).toBe(0);
            expect(m.getTotalVertices(), m.name).toBeGreaterThan(0);
            expect(m.getTotalIndices(), m.name).toBeGreaterThan(0);
        }
        expect(view.stats.triangles).toBeGreaterThan(0);
        const stats = view.stats;

        engine.onContextRestoredObservable.notifyObservers(engine);
        expect(meshes()).toHaveLength(0);
        bake();
        expect(meshes().map((m) => m.name).sort()).toEqual(first.map((m) => m.name).sort());
        expect(view.stats).toEqual(stats);
    }, 60000);
});
