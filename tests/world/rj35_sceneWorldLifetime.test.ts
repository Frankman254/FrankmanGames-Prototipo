import { NullEngine, Scene, TransformNode } from '@babylonjs/core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AssetContainer } from '@babylonjs/core';
import { loadDungeon } from '../../src/data/dungeonSchema';
import type { GameData } from '../../src/data';
import type { ArenaView } from '../../src/render/arenaView';
import { registerStaticGlb } from '../../src/render/staticModels';
import { BankScene } from '../../src/scenes/bankScene';
import { CryptScene } from '../../src/scenes/cryptScene';
import { HouseScene } from '../../src/scenes/houseScene';
import { World } from '../../src/sim/world';
import type { SwitchableHeightField } from '../../src/world/switchableGround';
import { withOverworldGameData } from '../fixtures/overworld';

vi.mock('@babylonjs/core', async (importOriginal) => {
    const core = await importOriginal<typeof import('@babylonjs/core')>();
    return {
        ...core,
        LoadAssetContainerAsync: vi.fn().mockResolvedValue({
            instantiateModelsToScene: () => ({ rootNodes: [], animationGroups: [] }),
            dispose: vi.fn(),
        } as unknown as AssetContainer),
    };
});

beforeAll(() => {
    for (const file of ['interiores.glb', 'mazmorra.glb']) {
        const raw = readFileSync(join(__dirname, '..', '..', 'assets', 'models', file));
        registerStaticGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
    }
});

function worldOwner(data: GameData) {
    let active = new World(data, { encounter: false });
    const worlds = new Set([active]);
    return {
        world: () => active,
        install(next: World) {
            if (active !== next) active.dispose();
            active = next;
            worlds.add(next);
        },
        dispose() {
            for (const world of worlds) world.dispose();
        },
    };
}

function expectOneWorld(baseline: number): void {
    expect(World.liveInstanceCount, 'solo debe quedar instalado un World').toBe(baseline + 1);
}

describe('RJ-35: ciclo de vida de escenas y World', () => {
    it('crea y destruye la escena del banco sin acumular mundos', () => {
        const baseline = World.liveInstanceCount;
        const data = withOverworldGameData();
        const owner = worldOwner(data);
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const rig = { zoom: 28, jumpTo: vi.fn() };
        let bank: BankScene | undefined;

        try {
            bank = new BankScene({
                data,
                view: { scene, rig } as unknown as ArenaView,
                world: owner.world,
                install: owner.install,
                switchInside: vi.fn(),
                onBank: vi.fn(),
            });
            expectOneWorld(baseline);
            expect(bank.enter()).toBe(true);
            expectOneWorld(baseline);
            bank.leave();
            expectOneWorld(baseline);
        } finally {
            bank?.dispose();
            owner.dispose();
            scene.dispose();
            engine.dispose();
        }

        expect(World.liveInstanceCount).toBe(baseline);
    });

    it('crea y destruye la escena de cripta sin acumular mundos', () => {
        const baseline = World.liveInstanceCount;
        const data = withOverworldGameData();
        const owner = worldOwner(data);
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const ground = { flatHeight: null as number | null, sample: () => 0 };
        const view = {
            scene,
            ground: new TransformNode('ground', scene),
            rig: { zoom: 28, jumpTo: vi.fn(), blockers: [], blockerMode: 'ray', distanceCap: null },
            vegetation: { solids: [], setVisible: vi.fn() },
            grassBlocks: { solids: [], setVisible: vi.fn() },
            ambient: { setVisible: vi.fn() },
            atmosphere: { setInterior: vi.fn() },
        };
        const crypt = new CryptScene({
            data,
            def: loadDungeon(data),
            view: view as unknown as ArenaView,
            ground: ground as unknown as SwitchableHeightField,
            water: { setVisible: vi.fn() } as never,
            npcs: { setVisible: vi.fn(), forget: vi.fn() } as never,
            landmarks: { setVisible: vi.fn() },
            world: owner.world,
            install: owner.install,
            nextSeed: () => 35,
        });

        try {
            expectOneWorld(baseline);
            expect(crypt.enter(0, 'above')).toBe(true);
            expectOneWorld(baseline);
            crypt.leave();
            expectOneWorld(baseline);
        } finally {
            if (crypt.inside) crypt.leave();
            owner.dispose();
            scene.dispose();
            engine.dispose();
        }

        expect(World.liveInstanceCount).toBe(baseline);
    });

    it('crea y destruye la escena de interiores sin acumular mundos', () => {
        const baseline = World.liveInstanceCount;
        const data = withOverworldGameData();
        const owner = worldOwner(data);
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const rig = { zoom: 28, jumpTo: vi.fn() };
        const houses = new HouseScene(
            {
                data,
                view: {
                    scene,
                    rig,
                    groundExact: { sample: () => 0 },
                } as unknown as ArenaView,
                world: owner.world,
                install: owner.install,
                switchInside: vi.fn(),
            },
            [],
        );

        try {
            expectOneWorld(baseline);
            expect(houses.enter({ door: { x: 1, y: 1 }, outside: { x: 2, y: 2 }, rotDeg: 0 })).toBe(true);
            expectOneWorld(baseline);
            houses.leave();
            expectOneWorld(baseline);
        } finally {
            if (houses.inside) houses.leave();
            owner.dispose();
            scene.dispose();
            engine.dispose();
        }

        expect(World.liveInstanceCount).toBe(baseline);
    });
});
