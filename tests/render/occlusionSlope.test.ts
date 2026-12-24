import { FreeCamera, NullEngine, Scene, Vector3, Vector4, Matrix } from '@babylonjs/core';
import { afterAll, describe, expect, it } from 'vitest';
import { OcclusionController, readOcclusionCircles, readOcclusionSlope } from '../../src/render/occlusion';

// La pared a la espalda del personaje queda por arriba más cerca de la cámara que él: no se recorta.
describe('recorte de oclusión: solo lo que está entre la cámara y el personaje', () => {
    const engine = new NullEngine({ renderWidth: 1000, renderHeight: 1000, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 });
    const scene = new Scene(engine);
    const camera = new FreeCamera('c', new Vector3(0, 14, -12), scene);
    camera.setTarget(new Vector3(0, 0.9, 0));
    camera.computeWorldMatrix();
    new OcclusionController(engine, 0).update(camera, [{ x: 0, y: 0.9, z: 0, radius: 2.5 }], 1);
    afterAll(() => engine.dispose());

    /** La misma cuenta del shader para un punto del mundo. */
    const cuts = (x: number, y: number, z: number): boolean => {
        const vp: Matrix = camera.getViewMatrix().multiply(camera.getProjectionMatrix());
        const p = Vector4.TransformCoordinates(new Vector3(x, y, z), vp);
        const depth = (p.z / p.w) * 0.5 + 0.5;
        const fy = ((p.y / p.w) * 0.5 + 0.5) * 1000;
        const c = readOcclusionCircles()[0]!;
        return depth < c.w && depth < c.w + readOcclusionSlope().x * Math.max(0, fy - c.y);
    };

    it('no recorta la pared de detrás, ni su parte alta', () => {
        expect(cuts(0, 1.5, 0.5)).toBe(false);
        expect(cuts(0, 2.6, 0.5)).toBe(false);
    });
    it('sí recorta lo que tapa: pared o copa delante', () => {
        expect(cuts(0, 2, -0.8)).toBe(true);
        expect(cuts(0, 3, -1.5)).toBe(true);
    });
    it('no recorta el suelo a sus pies', () => {
        expect(cuts(0, 0, 0)).toBe(false);
        expect(cuts(0, 0, -0.5)).toBe(false);
    });
});
