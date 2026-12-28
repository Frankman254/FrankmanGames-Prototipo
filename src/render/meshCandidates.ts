// Qué piezas mira Babylon en cada fotograma para decidir cuáles dibuja.
import type { AbstractMesh, Scene } from '@babylonjs/core';

/** Piezas que se repasan por fotograma, por turnos. */
const WARM_PER_FRAME = 32;

/**
 * WIN-01: por defecto Babylon comprueba los materiales de TODAS las piezas antes de mirar si están
 * encendidas, y casi la mitad está apagada. Aquí se descartan primero, junto con las cajas
 * invisibles de clic y lo quieto que no mira la cámara: ninguna se dibujaba.
 *
 * Aquella comprobación también compila sus sombreados antes de que aparezcan. Se conserva por
 * turnos, para que encender una pieza no dé un tirón.
 */
export function skipDisabledMeshes(scene: Scene): void {
    const enabled: { data: AbstractMesh[]; length: number } = { data: [], length: 0 };
    let turn = 0;
    scene.getActiveMeshCandidates = () => {
        const { meshes } = scene;
        const { data } = enabled;
        let n = 0;
        for (const mesh of meshes) {
            if (!mesh.isVisible || !mesh.isEnabled()) continue;
            // WIN-02: lo quieto y fuera de cámara se descarta ya; Babylon lo hacía tras preparar cada pieza.
            if (mesh.isWorldMatrixFrozen && !mesh.alwaysSelectAsActiveMesh && !mesh.isInFrustum(scene.frustumPlanes))
                continue;
            data[n++] = mesh;
        }
        data.length = n; // sin restos: no retiene piezas ya destruidas
        enabled.length = n;
        for (let k = Math.min(WARM_PER_FRAME, meshes.length); k > 0; k--) {
            turn = (turn + 1) % meshes.length;
            const mesh = meshes[turn]!;
            if (!mesh.isBlocked) mesh.isReady();
        }
        return enabled;
    };
}
