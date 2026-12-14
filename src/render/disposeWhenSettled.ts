// Cierre seguro de una escena y su motor propios (vistas previas 3D).
import { GetEnvironmentBRDFTexture, type AbstractEngine, type Scene } from '@babylonjs/core';
// Babylon importa este shader bajo demanda al preparar la textura BRDF; en desarrollo ese
// import tarda segundos y la preparación terminaba con la escena ya cerrada. Cargado aquí, llega al instante.
import '@babylonjs/core/Shaders/rgbdDecode.fragment';

/**
 * Destruye `scene` y `engine` cuando Babylon ha terminado de preparar la textura BRDF de los
 * materiales PBR. Esa preparación es asíncrona: si la escena se destruye antes, al terminar
 * lee `getScene().postProcessManager` de una escena ya cerrada y lanza «Cannot read
 * properties of null (reading 'postProcessManager')». Espera como mucho `maxMs`.
 *
 * ENG-01 (Babylon 9): la textura se crea aquí si aún no existe. Si no, un modelo que termina
 * de cargar después del cierre (la creación de personaje se cierra al pulsar «Empezar»)
 * crea su material PBR sobre la escena cerrada; ese material pide la BRDF y Babylon la
 * prepara con el motor ya destruido: `Effect.isReady()` responde `true` en un motor
 * destruido y el pase lanza «Cannot read properties of null (reading 'program')». Con la
 * textura ya creada, el material tardío la reutiliza y no se prepara nada más.
 */
export function disposeWhenSettled(scene: Scene, engine: AbstractEngine, maxMs = 15000): void {
    const start = performance.now();
    const brdf = GetEnvironmentBRDFTexture(scene).getInternalTexture();
    const step = (): void => {
        if (brdf && !brdf.isReady && performance.now() - start < maxMs) {
            setTimeout(step, 50);
            return;
        }
        scene.dispose();
        engine.dispose();
    };
    step();
}
