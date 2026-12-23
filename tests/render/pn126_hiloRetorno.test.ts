// PN1-26 (recorrido 2026-12-23): el hilo de retorno se puede pulsar sin acertar al poste de 8 cm.
import { FreeCamera, NullEngine, Scene, Vector3, type AbstractMesh } from '@babylonjs/core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { DungeonFloorView } from '../../src/render/dungeonView';
import { registerStaticGlb } from '../../src/render/staticModels';
import { generateFloor } from '../../src/world/dungeon';

beforeAll(() => {
    const raw = readFileSync(join(__dirname, '..', '..', 'assets', 'models', 'mazmorra.glb'));
    registerStaticGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
});

const def = loadDungeons(loadGameData())['cueva_cocuyos']!;

/** Vista del último piso con el hilo del guardián en `at` y la cámara mirándolo a 13 m. */
function view(at: { x: number; y: number }): { scene: Scene; floorView: DungeonFloorView; engine: NullEngine } {
    const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 4 });
    const scene = new Scene(engine);
    const cam = new FreeCamera('cam', new Vector3(at.x, 10, at.y - 8.3), scene);
    cam.setTarget(new Vector3(at.x, 0.7, at.y));
    const floor = generateFloor(def, def.floors.length - 1);
    const floorView = new DungeonFloorView(scene, def, floor, new Set(), new Set(), new Set());
    floorView.addReturn(at, at);
    scene.updateTransformMatrix(true);
    for (const m of scene.meshes as AbstractMesh[]) m.computeWorldMatrix(true);
    return { scene, floorView, engine };
}

describe('hilo de retorno', () => {
    const guardian = generateFloor(def, def.floors.length - 1).spawns.find((s) => s.guardian)!.pos;
    const at = { x: guardian.x, y: guardian.y };

    it('responde al clic hasta 30 px a cada lado del poste, con el punto del guardián', () => {
        const { scene, floorView, engine } = view(at);
        for (const dx of [-30, -15, 0, 15, 30])
            expect(floorView.pick(960 + dx, 540), `dx ${dx}`).toEqual({ kind: 'return', at });
        expect(floorView.pick(960 + 160, 540)?.kind).not.toBe('return');
        scene.dispose();
        engine.dispose();
    });

    it('la caja de clic no se dibuja y el aro queda tumbado en el suelo', () => {
        const { scene, engine } = view(at);
        expect(scene.getMeshesById('d_returnRing').length).toBe(2);
        expect(scene.getMeshesById('d_returnHit').every((m) => !m.isVisible && m.isPickable)).toBe(true);
        // Sólo el del guardián: el de la llegada nace a los pies del jugador y se saldría sin querer.
        expect(scene.getMeshesById('d_returnHit').length).toBe(1);
        for (const ring of scene.getMeshesById('d_returnRing')) {
            const box = ring.getBoundingInfo().boundingBox;
            expect(box.maximumWorld.y - box.minimumWorld.y).toBeLessThan(0.1);
        }
        scene.dispose();
        engine.dispose();
    });
});
