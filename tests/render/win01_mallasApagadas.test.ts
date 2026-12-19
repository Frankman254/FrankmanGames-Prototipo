// WIN-01: saltarse las piezas apagadas no cambia lo que se dibuja.
import { describe, expect, it } from 'vitest';
import { FreeCamera, MeshBuilder, NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core';
import { skipDisabledMeshes } from '../../src/render/meshCandidates';

function world() {
    const scene = new Scene(new NullEngine());
    const camera = new FreeCamera('c', new Vector3(0, 0, -20), scene);
    camera.setTarget(Vector3.Zero());
    const group = new TransformNode('grupo', scene);
    const meshes = Array.from({ length: 12 }, (_, i) => {
        const m = MeshBuilder.CreateBox(`m${i}`, {}, scene);
        m.position.x = i === 11 ? 5000 : i - 5;
        if (i % 3 === 0) m.parent = group;
        return m;
    });
    const drawn = () => {
        scene.render();
        const active = scene.getActiveMeshes();
        return active.data.slice(0, active.length).map((m) => m.name);
    };
    return { scene, group, meshes, drawn };
}

describe('skipDisabledMeshes', () => {
    it('dibuja las mismas piezas y en el mismo orden al encender, apagar y destruir', () => {
        const [a, b] = [world(), world()];
        skipDisabledMeshes(b.scene);
        const steps: ((w: ReturnType<typeof world>) => void)[] = [
            () => {},
            (w) => w.meshes[1]!.setEnabled(false),
            (w) => w.group.setEnabled(false),
            (w) => w.meshes[4]!.dispose(),
            (w) => w.group.setEnabled(true),
            (w) => w.meshes[1]!.setEnabled(true),
            (w) => w.meshes.forEach((m) => m.dispose()),
        ];
        const counts = steps.map((step) => {
            step(a);
            step(b);
            const expected = a.drawn();
            expect(b.drawn()).toEqual(expected);
            return expected.length;
        });
        expect(counts).toEqual([11, 10, 6, 5, 9, 10, 0]);
    });

    it('sigue preparando por turnos las apagadas', () => {
        const { scene, meshes } = world();
        skipDisabledMeshes(scene);
        meshes[2]!.setEnabled(false);
        let checks = 0;
        const isReady = meshes[2]!.isReady.bind(meshes[2]);
        meshes[2]!.isReady = (...args) => {
            checks++;
            return isReady(...args);
        };
        scene.render();
        expect(checks).toBeGreaterThan(0);
    });
});
