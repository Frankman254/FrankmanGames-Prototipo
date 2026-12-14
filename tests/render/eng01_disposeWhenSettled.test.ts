// ENG-01 (Babylon 9.39): al cerrar una vista previa 3D (creación de personaje, compendio),
// un modelo que termina de cargar después crea su material PBR sobre la escena cerrada.
// Ese material pedía la textura BRDF y Babylon la preparaba con el motor ya destruido:
// «Cannot read properties of null (reading 'program')» en cada partida nueva.
// `disposeWhenSettled` crea la BRDF antes de cerrar; el material tardío la reutiliza.
import { GetEnvironmentBRDFTexture, NullEngine, PBRMaterial, Scene } from '@babylonjs/core';
import { describe, expect, it, vi } from 'vitest';
import { disposeWhenSettled } from '../../src/render/disposeWhenSettled';

function preview() {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    return { engine, scene };
}

describe('ENG-01: cierre de vistas previas sin preparar la BRDF en un motor destruido', () => {
    it('crea la textura BRDF antes de cerrar, aunque nadie la hubiera pedido', () => {
        vi.useFakeTimers();
        const { engine, scene } = preview();
        expect(scene.environmentBRDFTexture).toBeFalsy();
        disposeWhenSettled(scene, engine, 100);
        expect(scene.environmentBRDFTexture).toBeTruthy();
        vi.advanceTimersByTime(200);
        expect(engine.isDisposed).toBe(true);
        vi.useRealTimers();
    });

    it('un material PBR creado después del cierre reutiliza la BRDF y no prepara otra', () => {
        vi.useFakeTimers();
        const { engine, scene } = preview();
        disposeWhenSettled(scene, engine, 100);
        const brdf = scene.environmentBRDFTexture;
        vi.advanceTimersByTime(200);
        expect(engine.isDisposed).toBe(true);
        // El modelo de la vista previa termina de cargar tarde.
        new PBRMaterial('tardío', scene);
        expect(scene.environmentBRDFTexture).toBe(brdf);
        expect(GetEnvironmentBRDFTexture(scene)).toBe(brdf);
        vi.useRealTimers();
    });
});
