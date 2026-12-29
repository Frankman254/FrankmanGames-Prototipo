// GUARDADO-01 (2026-12-29): `enter` monta el piso antes de `restoreState`. Lo que el guardado traía
// (puertas abiertas, vasijas rotas, cofre del guardián sin abrir) tiene que verse y dejar pasar.
import { NullEngine, Scene, TransformNode, type AssetContainer } from '@babylonjs/core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, expect, it, vi } from 'vitest';
import { loadDungeons } from '../../src/data/dungeonSchema';
import type { ArenaView } from '../../src/render/arenaView';
import { registerStaticGlb } from '../../src/render/staticModels';
import { CryptScene } from '../../src/scenes/cryptScene';
import { World } from '../../src/sim/world';
import { generateFloor, type DungeonFloor } from '../../src/world/dungeon';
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

it('cargar dentro de un piso devuelve puertas abiertas, vasijas rotas y el cofre del guardián', () => {
    const data = withOverworldGameData();
    const def = loadDungeons(data)['crypt']!;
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
    const piso = () => (crypt as unknown as { floorData: DungeonFloor }).floorData;
    try {
        const index = def.floors.findIndex((_, i) => {
            const f = generateFloor(def, i);
            return f.doors.length > 0 && f.breakables.length > 0 && f.spawns.some((s) => s.guardian);
        });
        expect(index).toBeGreaterThanOrEqual(0);
        expect(crypt.enter(index, 'above')).toBe(true);
        const floor = piso();
        const door = floor.doors[0]!;
        const chest = `guardian:${index}`;
        const hasChest = (): boolean => piso().chests.some((c) => c.id === chest);
        const canPass = (): boolean => active.grid.walkable({ x: door.x, y: door.y });
        expect(canPass()).toBe(false);
        expect(hasChest()).toBe(false);

        const saved = {
            dungeon: def.id,
            floor: index,
            opened: [] as string[],
            openedDoors: [door.id],
            broken: [floor.breakables[0]!.id],
            sprung: [],
            defeatedGuardians: [index],
        };
        crypt.restoreState(saved);
        expect(canPass()).toBe(true);
        expect(hasChest()).toBe(true);

        // Subir o bajar y volver tampoco lo pierde, y no sale dos veces.
        const other = index === 0 ? 1 : index - 1;
        expect(crypt.enter(other, 'above')).toBe(true);
        expect(crypt.enter(index, 'above')).toBe(true);
        expect(piso().chests.filter((c) => c.id === chest)).toHaveLength(1);

        // Ya abierto no vuelve a salir.
        crypt.restoreState({ ...saved, opened: [chest] });
        crypt.enter(other, 'above');
        crypt.enter(index, 'above');
        expect(hasChest()).toBe(false);
    } finally {
        if (crypt.inside) crypt.leave();
        active.dispose();
        scene.dispose();
        engine.dispose();
    }
});
