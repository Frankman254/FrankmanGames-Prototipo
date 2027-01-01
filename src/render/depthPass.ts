// WIN-05: qué mallas se dibujan otra vez para la profundidad (la que da el contorno de la pintura).
// El pasto no: son dos tercios de los triángulos del mundo y su contorno no se aprecia.
import type { AbstractMesh } from '@babylonjs/core';

const skipped = new WeakSet<AbstractMesh>();

export function skipDepthPass(mesh: AbstractMesh): void {
    skipped.add(mesh);
}

/** Lista del pase de profundidad; reutiliza siempre el mismo arreglo para no dejar basura por fotograma. */
export function depthList(): (
    layer: number,
    list: readonly AbstractMesh[] | null,
    length: number,
) => AbstractMesh[] | null {
    const out: AbstractMesh[] = [];
    return (_layer, list, length) => {
        if (!list) return null;
        let n = 0;
        for (let i = 0; i < length; i++) {
            const mesh = list[i]!;
            if (!skipped.has(mesh)) out[n++] = mesh;
        }
        out.length = n;
        return out;
    };
}
