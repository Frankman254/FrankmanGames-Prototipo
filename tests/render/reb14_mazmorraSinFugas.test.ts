// REB-14 · RAM (2026-12-19): entrar y salir de una mazmorra no deja nada vivo.
// Medido en Electron (work/claude-reb14/perf/): cada visita dejaba materiales y texturas
// huérfanos (el contorno dorado sustituía el material y el borrado sólo alcanzaba al clon),
// los `OcclusionPlugin` de los materiales borrados y las mallas de los PNJ en la lista de sombras.
import { MeshBuilder, NullEngine, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { loadWorldData } from '../../src/data/worldData';
import { Atmosphere } from '../../src/render/atmosphere';
import { DungeonFloorView } from '../../src/render/dungeonView';
import { OcclusionPlugin } from '../../src/render/occlusion';
import { registerStaticGlb } from '../../src/render/staticModels';
import { generateFloor } from '../../src/world/dungeon';

beforeAll(() => {
    const raw = readFileSync(join(__dirname, '..', '..', 'assets', 'models', 'mazmorra.glb'));
    registerStaticGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
});

const data = loadGameData();
const dungeons = loadDungeons(data);

describe('mazmorras sin fugas al salir', () => {
    for (const [id, def] of Object.entries(dungeons)) {
        it(`${id}: tres visitas a todos los pisos dejan la escena como la primera`, () => {
            const engine = new NullEngine();
            const scene = new Scene(engine);
            const floors = def.floors.map((_, i) => generateFloor(def, i));
            const visit = (): void => {
                for (const f of floors) new DungeonFloorView(scene, def, f, new Set(), new Set(), new Set()).dispose();
            };
            const count = () => ({
                meshes: scene.meshes.length,
                materials: scene.materials.length,
                textures: scene.textures.length,
                plugins: OcclusionPlugin.liveCount,
            });
            // La primera visita crea lo compartido (texturas estáticas en caché).
            visit();
            const after1 = count();
            visit();
            visit();
            expect(count()).toEqual(after1);
            scene.dispose();
            engine.dispose();
        });
    }

    it('la lista de sombras suelta las mallas borradas aunque nadie llame a removeCasters', () => {
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const atm = new Atmosphere(scene, loadWorldData().lighting, [], new StandardMaterial('lantern', scene));
        const keep = MeshBuilder.CreateBox('keep', { size: 1 }, scene);
        const gone = MeshBuilder.CreateBox('gone', { size: 1 }, scene);
        atm.addCasters([keep, gone]);
        gone.dispose();
        atm.update(1 / 60, Vector3.Zero(), 0.5);
        const casters = (atm as unknown as { casters: Array<{ name: string }> }).casters;
        expect(casters.map((m) => m.name)).toEqual([keep.name]);
        scene.dispose();
        engine.dispose();
    });
});
