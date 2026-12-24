// LUZ-04: de noche los faroles alumbran a los personajes igual que al suelo.
import { NullEngine, PBRMaterial, Scene, StandardMaterial } from '@babylonjs/core';
import { afterEach, describe, expect, it } from 'vitest';
import { Atmosphere } from '../../src/render/atmosphere';
import type { LightingDef } from '../../src/world/dayNight';
import lighting from '../../data/lighting.json';

const engine = new NullEngine();
let scene: Scene;
afterEach(() => scene.dispose());

describe('LUZ-04 caída de la luz', () => {
    it('los PBR usan la caída por alcance, los que ya estaban, los que llegan después y sus copias', async () => {
        scene = new Scene(engine);
        const before = new PBRMaterial('antes', scene);
        new Atmosphere(scene, lighting as unknown as LightingDef, [], new StandardMaterial('farol', scene));
        const after = new PBRMaterial('despues', scene);
        const copy = after.clone('copia');
        // Babylon avisa de los materiales nuevos en el siguiente turno.
        await new Promise((done) => setTimeout(done, 5));
        for (const m of [before, after, copy]) expect(m.usePhysicalLightFalloff, m.name).toBe(false);
    });
});
