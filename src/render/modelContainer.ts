// Única puerta de carga de modelos GLB/glTF.
import { LoadAssetContainerAsync, type AssetContainer, type Scene } from '@babylonjs/core';
import { GLTFLoaderAnimationStartMode } from '@babylonjs/loaders/glTF';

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
    return LoadAssetContainerAsync(url, scene, {
        pluginExtension,
        pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } },
    });
}
