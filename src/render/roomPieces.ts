// Los muebles de una sala van unidos por material en un solo GLB. Para que el editor pueda mover o quitar
// uno (EDITOR-INT-01), se apuntan los vértices cuyos triángulos caben enteros en su hueco del suelo.
// El suelo, los muros y las alfombras grandes no caben, así que se quedan donde están.
import { Matrix, Mesh, Vector3, VertexBuffer, type AbstractMesh, type TransformNode } from '@babylonjs/core';
import { muebleId, type InteriorEdit } from '../world/interiorEdit';
import type { RoomSolid } from '../world/interioresVilla';

/** Lo que un mueble sobresale de la caja que bloquea el paso (telas, hojas, tiradores). */
const MARGEN = 0.32;

interface Trozo {
    mesh: Mesh;
    base: Float32Array;
    /** Del espacio de la sala al de la malla, sin traslación. */
    inv: Matrix;
    porMueble: Map<string, { de: RoomSolid; verts: number[] }>;
}

/** Para cada triángulo, el mueble que lo contiene entero (puro: posiciones ya en metros de la sala). */
export function repartir(
    xz: (i: number) => [number, number],
    indices: ArrayLike<number>,
    solids: readonly RoomSolid[],
): Map<string, { de: RoomSolid; verts: number[] }> {
    const libres = solids.filter((s) => !s.fijo);
    const dentro = (s: RoomSolid, [x, z]: [number, number]): boolean =>
        Math.abs(x - s.x) <= s.w / 2 + MARGEN && Math.abs(z - s.z) <= s.d / 2 + MARGEN;
    const sets = new Map<string, { de: RoomSolid; verts: Set<number> }>();
    for (let t = 0; t < indices.length; t += 3) {
        const v = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
        const p = v.map(xz);
        let mejor: RoomSolid | null = null;
        let cerca = Infinity;
        for (const s of libres) {
            if (!p.every((q) => dentro(s, q))) continue;
            // Entre dos muebles pegados, el triángulo es del que tiene el centro más cerca según su tamaño.
            const d = Math.max(Math.abs(p[0]![0] - s.x) / s.w, Math.abs(p[0]![1] - s.z) / s.d);
            if (d < cerca) [mejor, cerca] = [s, d];
        }
        if (!mejor) continue;
        const id = muebleId(mejor);
        if (!sets.has(id)) sets.set(id, { de: mejor, verts: new Set() });
        for (const i of v) sets.get(id)!.verts.add(i);
    }
    return new Map([...sets].map(([id, s]) => [id, { de: s.de, verts: [...s.verts] }]));
}

export class RoomPieces {
    private readonly trozos: Trozo[] = [];
    private tocados = false;

    constructor(
        private readonly root: TransformNode,
        private readonly meshes: readonly AbstractMesh[],
        private readonly solids: readonly RoomSolid[],
    ) {}

    private preparar(): void {
        const aSala = Matrix.Invert(this.root.computeWorldMatrix(true));
        for (const m of this.meshes) {
            if (!(m instanceof Mesh) || !m.name.includes('sala@')) continue;
            const local = m.getVerticesData(VertexBuffer.PositionKind);
            const indices = m.getIndices();
            if (!local || !indices) continue;
            const w = m.computeWorldMatrix(true).multiply(aSala);
            const sala = new Float32Array(local.length);
            const v = new Vector3();
            for (let i = 0; i < local.length; i += 3) {
                Vector3.TransformCoordinatesFromFloatsToRef(local[i]!, local[i + 1]!, local[i + 2]!, w, v);
                v.toArray(sala, i);
            }
            const porMueble = repartir((i) => [sala[i * 3]!, sala[i * 3 + 2]!], indices, this.solids);
            if (porMueble.size === 0) continue;
            m.makeGeometryUnique();
            this.trozos.push({ mesh: m, base: new Float32Array(local), inv: Matrix.Invert(w), porMueble });
        }
    }

    /** Deja la sala como dice `edit`; sin cambios no toca ni una malla. */
    aplicar(edit: InteriorEdit | null): void {
        const cambios = edit ? Object.keys(edit.muebles).length : 0;
        if (cambios === 0 && !this.tocados) return;
        if (this.trozos.length === 0) this.preparar();
        this.tocados = cambios > 0;
        const d = new Vector3();
        for (const t of this.trozos) {
            const pos = new Float32Array(t.base);
            for (const [id, { de, verts }] of t.porMueble) {
                const to = edit?.muebles[id];
                if (to === undefined) continue;
                if (to) Vector3.TransformNormalFromFloatsToRef(to[0] - de.x, 0, to[1] - de.z, t.inv, d);
                for (const i of verts) {
                    // Quitado: todos sus vértices al mismo punto, y no se dibuja nada.
                    pos[i * 3] = to ? pos[i * 3]! + d.x : 0;
                    pos[i * 3 + 1] = to ? pos[i * 3 + 1]! + d.y : 0;
                    pos[i * 3 + 2] = to ? pos[i * 3 + 2]! + d.z : 0;
                }
            }
            t.mesh.setVerticesData(VertexBuffer.PositionKind, pos, true);
            t.mesh.refreshBoundingInfo();
        }
    }
}
