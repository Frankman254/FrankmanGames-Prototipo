// REB-14: si la tarjeta gráfica se reinicia, Babylon rehace búferes, texturas y sombreadores de lo que
// está en la escena. Las mallas de origen de las instancias de los modelos (`instantiateModelsToScene`)
// viven en su contenedor, fuera de la escena, y las piezas del mundo (rocas, casas, muelles) dejaban
// de dibujarse para siempre:
// - su búfer de instancias seguía siendo del contexto perdido: `_rebuild` lo suelta para rehacerlo;
// - el fotograma en que se perdió el contexto las activó sin llegar a dibujarlas, y `_isActive` se
//   quedó en verdadero. Babylon solo lo baja al dibujarlas, y solo las manda a dibujar si está bajo.
import type { AbstractMesh, InstancedMesh, Mesh, Scene } from '@babylonjs/core';

function isInstance(m: AbstractMesh): m is InstancedMesh {
    return m.getClassName() === 'InstancedMesh';
}

export function rebuildInstanceSources(scene: Scene): void {
    const inScene = new Set(scene.meshes);
    const sources = new Set<Mesh>();
    for (const m of scene.meshes) if (isInstance(m) && !inScene.has(m.sourceMesh)) sources.add(m.sourceMesh);
    for (const s of sources) {
        s._rebuild();
        s._internalAbstractMeshDataInfo._isActive = false;
        s._internalAbstractMeshDataInfo._isActiveIntermediate = false;
    }
}

export function rebuildOnContextRestore(scene: Scene): void {
    scene.getEngine().onContextRestoredObservable.add(() => rebuildInstanceSources(scene));
}
