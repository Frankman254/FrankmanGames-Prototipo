// PERF-01: copias de una malla que comparten sus búferes de vértices e índices con el original.
// Cada copia tiene su propia `Geometry` (las instancias finas guardan su búfer de matrices en la
// geometría, así que dos mallas con la misma geometría se pisarían las matrices), pero posiciones,
// normales, UV y colores viven una sola vez en la CPU y en la GPU. Antes, `makeGeometryUnique`
// duplicaba el modelo entero por cada trozo de vegetación: unos 450 MB en el pueblo.
import { Geometry, VertexBuffer, type Mesh } from '@babylonjs/core';

/**
 * Da a `target` una geometría nueva que reutiliza los búferes de `source`.
 * Devuelve false (y no toca nada) si `source` no se puede compartir: sin índices,
 * con varias submallas o con búferes de instancia propios.
 */
export function shareStaticGeometry(source: Mesh, target: Mesh): boolean {
    const src = source.geometry;
    const indexBuffer = src?.getIndexBuffer();
    if (!src || !indexBuffer || !src.isReady() || source.subMeshes?.length !== 1) return false;
    const kinds = src.getVerticesDataKinds();
    if (kinds.some((k) => src.getVertexBuffer(k)?.getIsInstanced())) return false;
    const engine = source.getEngine();
    const total = src.getTotalVertices();
    const geo = new Geometry(`${target.name}:geo`, source.getScene());
    for (const kind of kinds) {
        const vb = src.getVertexBuffer(kind)!;
        geo.setVerticesBuffer(
            new VertexBuffer(engine, vb.getWrapperBuffer(), kind, {
                updatable: false,
                stride: vb.byteStride,
                offset: vb.byteOffset,
                size: vb.getSize(),
                type: vb.type,
                normalized: vb.normalized,
                useBytes: true,
                // El búfer es del original: soltar la copia no lo borra.
                takeBufferOwnership: false,
            }),
            total,
        );
    }
    // El índice se cuenta por referencias en el motor: la copia suma una y la suelta al liberarse.
    indexBuffer.references++;
    geo.setIndexBuffer(indexBuffer, total, src.getTotalIndices(), indexBuffer.is32Bits);
    geo.applyToMesh(target);
    // Si la tarjeta gráfica se reinicia, Babylon rehace el índice del original desde sus datos, pero
    // a la copia, que no tiene índices propios, le deja uno vacío: toma el nuevo. Los vértices
    // no hacen falta, porque la copia los lee del mismo `Buffer` que el original rehace.
    const restored = engine.onContextRestoredObservable.add(() => {
        const fresh = src.getIndexBuffer();
        if (!fresh || target.geometry !== geo || fresh === geo.getIndexBuffer()) return;
        fresh.references++;
        geo.setIndexBuffer(fresh, total, src.getTotalIndices(), fresh.is32Bits);
    });
    target.onDisposeObservable.addOnce(() => engine.onContextRestoredObservable.remove(restored));
    return true;
}
