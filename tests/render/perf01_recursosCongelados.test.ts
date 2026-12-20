// PERF-01: los recursos del mapa no se mueven. Antes, sus ~240 mallas (piezas y envolturas para el
// clic) recalculaban la matriz en cada fotograma y en cada pase (work/claude-perf01/sonda-congelar.json).
// Aquí: quedan congeladas en su sitio, y al agotarse o volver se recalculan con el tamaño nuevo.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FreeCamera, NullEngine, Scene, Vector3, type AbstractMesh } from '@babylonjs/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { registerStaticGlb } from '../../src/render/staticModels';
import { GatherView } from '../../src/render/gatherView';
import type { ProfessionsDef } from '../../src/rpg/professions';
import type { World } from '../../src/sim/world';
import type { HeightField } from '../../src/world/terrain';

beforeAll(() => {
    const raw = readFileSync(join(__dirname, '..', '..', 'assets', 'models', 'objetos.glb'));
    registerStaticGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
});

let engines: NullEngine[] = [];
afterEach(() => {
    for (const e of engines) e.dispose();
    engines = [];
});

const node = (shape: 'tree' | 'rock' | 'plant') => ({
    id: shape,
    name: shape,
    profession: 'p',
    level: 1,
    xp: 1,
    itemId: 'x',
    min: 1,
    max: 1,
    gatherSeconds: 1,
    respawnSeconds: 60,
    shape,
    color: '#557744',
});

function setup() {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    new FreeCamera('cam', new Vector3(0, 5, -10), scene);
    const def = { nodes: { tree: node('tree'), rock: node('rock'), plant: node('plant') }, stations: {} };
    const ground = { sample: (x: number, z: number) => 0.1 * x + 0.05 * z } as unknown as HeightField;
    const view = new GatherView(scene, ground, def as unknown as ProfessionsDef, { addCasters: () => {} });
    const nodes = [
        { id: 3, kind: 'tree', x: 10, y: 4, respawn: 0 },
        { id: 4, kind: 'rock', x: -6, y: 12, respawn: 0 },
        { id: 5, kind: 'plant', x: 2, y: -8, respawn: 0 },
    ];
    const world = { gatherField: { nodes } } as unknown as World;
    return { scene, view, nodes, world };
}

const gatherMeshes = (scene: Scene): AbstractMesh[] =>
    scene.meshes.filter((m) => (m.metadata as { gather?: { kind: string } } | null)?.gather?.kind === 'node');

/** Matriz de mundo que tendría la malla si se calculara ahora desde cero. */
function fresh(m: AbstractMesh): number[] {
    m.parent?.computeWorldMatrix(true);
    const was = m.isWorldMatrixFrozen;
    if (was) m.unfreezeWorldMatrix();
    const out = Array.from(m.computeWorldMatrix(true).m);
    if (was) m.freezeWorldMatrix();
    return out;
}

const close = (a: ArrayLike<number>, b: ArrayLike<number>) => Array.from(a).every((v, i) => Math.abs(v - b[i]!) < 1e-5);

describe('PERF-01: los recursos del mapa quedan congelados', () => {
    it('todas las mallas de recurso (también las envolturas invisibles) quedan congeladas en su sitio', () => {
        const { scene, view, world } = setup();
        view.sync(world);
        const ms = gatherMeshes(scene);
        expect(ms.length).toBe(4 + 3 + 2); // árbol 2+2, roca 2+1, planta 1+1
        for (const m of ms) {
            expect(m.isWorldMatrixFrozen, m.name).toBe(true);
            expect(close(m.getWorldMatrix().m, fresh(m)), m.name).toBe(true);
        }
        // En su sitio de verdad: la raíz está sobre el suelo del recurso.
        const trunk = ms.find((m) => m.name === 'gr_arbol_tronco3')!;
        const p = trunk.getAbsolutePosition();
        expect([p.x, p.z]).toEqual([10, 4]);
        expect(p.y).toBeCloseTo(0.1 * 10 + 0.05 * 4, 5);
    });

    it('al agotarse encoge y se vuelve a congelar con el tamaño nuevo; al volver, igual', () => {
        const { scene, view, nodes, world } = setup();
        view.sync(world);
        const trunk = gatherMeshes(scene).find((m) => m.name === 'gr_arbol_tronco3')!;
        const full = trunk.getBoundingInfo().boundingBox.extendSizeWorld.y;

        nodes[0]!.respawn = 30;
        view.sync(world);
        expect(trunk.isWorldMatrixFrozen).toBe(true);
        expect(close(trunk.getWorldMatrix().m, fresh(trunk))).toBe(true);
        expect(trunk.getBoundingInfo().boundingBox.extendSizeWorld.y).toBeCloseTo(full * 0.35, 4);

        nodes[0]!.respawn = 0;
        view.sync(world);
        expect(trunk.isWorldMatrixFrozen).toBe(true);
        expect(trunk.getBoundingInfo().boundingBox.extendSizeWorld.y).toBeCloseTo(full, 4);
    });

    it('un fotograma no mueve nada', () => {
        const { scene, view, world } = setup();
        view.sync(world);
        const before = gatherMeshes(scene).map((m) => Array.from(m.getWorldMatrix().m));
        scene.render();
        view.sync(world);
        scene.render();
        const after = gatherMeshes(scene).map((m) => Array.from(m.getWorldMatrix().m));
        expect(after).toEqual(before);
    });
});
