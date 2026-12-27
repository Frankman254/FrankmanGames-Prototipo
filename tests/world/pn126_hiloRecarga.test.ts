// PN1-26 (recorrido 2026-12-23): cargar una partida con el guardián ya vencido debe volver a poner
// el hilo de retorno. `enter` monta el piso antes de `restoreState`, y el hilo no salía.
import { NullEngine, Scene, TransformNode, type AssetContainer } from '@babylonjs/core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, expect, it, vi } from 'vitest';
import { loadDungeons } from '../../src/data/dungeonSchema';
import type { ArenaView } from '../../src/render/arenaView';
import { registerStaticGlb } from '../../src/render/staticModels';
import { CryptScene } from '../../src/scenes/cryptScene';
import { World } from '../../src/sim/world';
import type { SwitchableHeightField } from '../../src/world/switchableGround';
import { withOverworldGameData } from '../fixtures/overworld';

vi.mock('@babylonjs/core', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@babylonjs/core')>()),
    LoadAssetContainerAsync: vi.fn().mockResolvedValue({
        instantiateModelsToScene: () => ({ rootNodes: [], animationGroups: [] }),
        dispose: vi.fn(),
    } as unknown as AssetContainer),
}));

beforeAll(() => {
    const raw = readFileSync(join(__dirname, '..', '..', 'assets', 'models', 'mazmorra.glb'));
    registerStaticGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
});

it('cargar con el guardián vencido pone un hilo de retorno; con él vivo, ninguno', () => {
    const data = withOverworldGameData();
    const def = loadDungeons(data)['cueva_cocuyos']!;
    const last = def.floors.length - 1;
    let active = new World(data, { encounter: false });
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const crypt = new CryptScene({
        data,
        def,
        view: {
            scene,
            ground: new TransformNode('ground', scene),
            rig: { zoom: 28, jumpTo: vi.fn(), blockers: [], blockerMode: 'ray', distanceCap: null },
            vegetation: { solids: [], setVisible: vi.fn() },
            grassBlocks: { solids: [], setVisible: vi.fn() },
            ambient: { setVisible: vi.fn() },
            atmosphere: { setInterior: vi.fn() },
        } as unknown as ArenaView,
        ground: { flatHeight: null, sample: () => 0 } as unknown as SwitchableHeightField,
        water: { setVisible: vi.fn() } as never,
        npcs: { setVisible: vi.fn(), forget: vi.fn() } as never,
        landmarks: { setVisible: vi.fn() },
        world: () => active,
        install: (next: World) => {
            if (active !== next) active.dispose();
            active = next;
        },
        nextSeed: () => 26,
    });
    const threads = (): number => scene.getMeshesById('d_returnHit').length;
    const saved = { dungeon: def.id, floor: last, opened: [], openedDoors: [], broken: [], sprung: [] };
    try {
        expect(crypt.enter(last, 'above')).toBe(true);
        crypt.restoreState({ ...saved, defeatedGuardians: [] });
        expect(threads()).toBe(0);

        crypt.restoreState({ ...saved, defeatedGuardians: [last] });
        expect(threads()).toBe(1);
    } finally {
        if (crypt.inside) crypt.leave();
        active.dispose();
        scene.dispose();
        engine.dispose();
    }
});
