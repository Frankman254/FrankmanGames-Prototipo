// Única puerta de carga de modelos GLB/glTF.
import { LoadAssetContainerAsync, type AssetContainer, type Scene } from '@babylonjs/core';
import { GLTFLoaderAnimationStartMode } from '@babylonjs/loaders/glTF';

/**
 * ANIM-CARGA: al abrir el juego se piden cientos de modelos del mundo a la vez y el personaje del
 * título hacía cola con ellos (unos 3 s con el procesador parado). Con el turno guardado, las
 * demás escenas esperan a que él esté puesto.
 */
let turn: { done: Promise<void>; end: () => void } | null = null;
const firstScenes = new WeakSet<Scene>();

/** Guarda el turno hasta `giveTurn` o, como mucho, `maxMs`: el mundo nunca se queda sin cargar. */
export function holdTurn(maxMs: number): void {
    if (turn) return;
    let end!: () => void;
    const done = new Promise<void>((r) => (end = r));
    const t = setTimeout(giveTurn, maxMs);
    turn = {
        done,
        end: () => {
            clearTimeout(t);
            end();
        },
    };
}

/** Suelta el turno: carga todo lo que esperaba. */
export function giveTurn(): void {
    turn?.end();
    turn = null;
}

/** Se cumple cuando nadie guarda el turno. */
export const turnFree = (): Promise<void> => turn?.done ?? Promise.resolve();

/** Los modelos de esta escena no esperan turno. */
export function loadsFirst(scene: Scene): void {
    firstScenes.add(scene);
}

/**
 * WIN-01: por defecto Babylon arranca la primera animación de cada archivo. Aquí el archivo es la
 * plantilla de la que salen las copias y nunca se dibuja: movía unas 2.400 pistas por fotograma
 * para nada, y cada copia nacía con la pose que tuviera la plantilla en ese instante.
 */
export function loadModelContainer(
    url: string,
    scene: Scene,
    pluginExtension: '.glb' | '.gltf' = '.glb',
): Promise<AssetContainer> {
    const load = (): Promise<AssetContainer> =>
        LoadAssetContainerAsync(url, scene, {
            pluginExtension,
            pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } },
        });
    if (!turn || firstScenes.has(scene)) return load();
    // Una escena cerrada mientras esperaba no termina nunca, igual que cuando Babylon aborta (REB-06).
    return turn.done.then(() => (scene.isDisposed ? new Promise<AssetContainer>(() => {}) : load()));
}
