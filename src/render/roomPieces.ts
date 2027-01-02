// Los muebles de una sala van unidos por material en un solo GLB. Para que el editor pueda mover, girar, copiar
// o quitar uno (EDITOR-INT-01), se apuntan los vértices cuyos triángulos caben enteros en su hueco del suelo.
// El suelo, los muros y las alfombras grandes no caben, así que se quedan donde están.
import { Matrix, Mesh, Vector3, VertexBuffer, type AbstractMesh, type TransformNode } from '@babylonjs/core';
import { esCopia, muebleId, mueblesDe, originalDe, type InteriorEdit } from '../world/interiorEdit';
import type { RoomSolid } from '../world/interioresVilla';

/** Lo que un mueble sobresale de la caja que bloquea el paso (telas, hojas, tiradores). */
const MARGEN = 0.32;

interface Parte {
    de: RoomSolid;
    verts: number[];
    /** Sus triángulos, para poder dibujar copias. */
    tris: number[];
}

interface Trozo {
    mesh: Mesh;
    /** Posiciones y normales en el espacio de la sala. */
    pos: Float32Array;
    nor: Float32Array | null;
    /** Lo que trae el modelo, para copiar colores y texturas y para volver atrás. */
    datos: Array<{ kind: string; paso: number; v: Float32Array }>;
    indices: number[];
    aMalla: Matrix;
    porMueble: Map<string, Parte>;
    copias: string;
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

const r = Math.PI / 180;

export class RoomPieces {
    private readonly trozos: Trozo[] = [];
    /** Altura de la que arranca cada mueble: crece desde ahí, no desde el suelo de la sala. */
    private readonly pie = new Map<string, number>();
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
            const pos = new Float32Array(local.length);
            const v = new Vector3();
            for (let i = 0; i < local.length; i += 3) {
                Vector3.TransformCoordinatesFromFloatsToRef(local[i]!, local[i + 1]!, local[i + 2]!, w, v);
                v.toArray(pos, i);
            }
            const partes = repartir((i) => [pos[i * 3]!, pos[i * 3 + 2]!], indices, this.solids);
            if (partes.size === 0) continue;
            const porMueble = new Map<string, Parte>();
            for (const [id, p] of partes) {
                const suyos = new Set(p.verts);
                const tris: number[] = [];
                for (let t = 0; t < indices.length; t += 3)
                    if (suyos.has(indices[t]!) && suyos.has(indices[t + 1]!) && suyos.has(indices[t + 2]!))
                        tris.push(indices[t]!, indices[t + 1]!, indices[t + 2]!);
                porMueble.set(id, { ...p, tris });
                let y = this.pie.get(id) ?? Infinity;
                for (const i of p.verts) y = Math.min(y, pos[i * 3 + 1]!);
                this.pie.set(id, y);
            }
            const n = m.getVerticesData(VertexBuffer.NormalKind);
            const nor = n && new Float32Array(n.length);
            if (n && nor)
                for (let i = 0; i < n.length; i += 3) {
                    Vector3.TransformNormalFromFloatsToRef(n[i]!, n[i + 1]!, n[i + 2]!, w, v);
                    v.toArray(nor, i);
                }
            m.makeGeometryUnique();
            this.trozos.push({
                mesh: m,
                pos,
                nor,
                datos: m.getVerticesDataKinds().map((kind) => ({
                    kind,
                    paso: m.getVertexBuffer(kind)!.getSize(),
                    v: new Float32Array(m.getVerticesData(kind, true)!),
                })),
                indices: [...indices],
                aMalla: Matrix.Invert(w),
                porMueble,
                copias: '',
            });
        }
    }

    /** Añade a la malla los vértices y triángulos de las copias que hay. */
    private crecer(t: Trozo, copias: readonly string[]): void {
        const extra: number[] = [];
        const indices = [...t.indices];
        const total = t.pos.length / 3;
        for (const id of copias) {
            const p = t.porMueble.get(originalDe(id))!;
            const nuevo = new Map(p.verts.map((v, i) => [v, total + extra.length + i]));
            extra.push(...p.verts);
            for (const i of p.tris) indices.push(nuevo.get(i)!);
        }
        for (const { kind, paso, v } of t.datos) {
            const out = new Float32Array(v.length + extra.length * paso);
            out.set(v);
            extra.forEach((i, n) => out.set(v.subarray(i * paso, (i + 1) * paso), v.length + n * paso));
            t.mesh.setVerticesData(kind, out, true, paso);
        }
        t.mesh.setIndices(indices, null, true);
    }

    /** Deja la sala como dice `edit`; sin cambios no toca ni una malla. */
    aplicar(edit: InteriorEdit | null): void {
        const cambios = edit ? Object.keys(edit.muebles).length : 0;
        if (cambios === 0 && !this.tocados) return;
        if (this.trozos.length === 0) this.preparar();
        this.tocados = cambios > 0;
        const puestos = new Map(mueblesDe(this.solids, edit).map((m) => [m.id, m]));
        const v = new Vector3();
        for (const t of this.trozos) {
            const copias = [...puestos.keys()].filter((id) => esCopia(id) && t.porMueble.has(originalDe(id)));
            if (copias.join() !== t.copias) {
                this.crecer(t, copias);
                t.copias = copias.join();
            }
            const datoDe = (kind: string): Float32Array | undefined => t.datos.find((d) => d.kind === kind)?.v;
            let extra = 0;
            for (const id of copias) extra += t.porMueble.get(originalDe(id))!.verts.length * 3;
            const pos = new Float32Array(t.pos.length + extra);
            pos.set(datoDe(VertexBuffer.PositionKind)!);
            const nor = t.nor && new Float32Array(t.nor.length + extra);
            nor?.set(datoDe(VertexBuffer.NormalKind)!);
            const poner = (id: string, p: Parte, destino: (n: number) => number): void => {
                const m = puestos.get(id);
                const pie = this.pie.get(originalDe(id))!;
                const c = Math.cos((m?.giro ?? 0) * r);
                const s = Math.sin((m?.giro ?? 0) * r);
                p.verts.forEach((i, n) => {
                    const a = destino(n) * 3;
                    // Quitado: todos sus vértices al mismo punto, y no se dibuja nada.
                    if (!m) return void pos.fill(0, a, a + 3);
                    const x = (t.pos[i * 3]! - p.de.x) * m.tam;
                    const y = pie + (t.pos[i * 3 + 1]! - pie) * m.tam;
                    const z = (t.pos[i * 3 + 2]! - p.de.z) * m.tam;
                    Vector3.TransformCoordinatesFromFloatsToRef(
                        m.x + x * c + z * s,
                        y,
                        m.z - x * s + z * c,
                        t.aMalla,
                        v,
                    );
                    v.toArray(pos, a);
                    if (!nor) return;
                    const nx = t.nor![i * 3]!;
                    const nz = t.nor![i * 3 + 2]!;
                    Vector3.TransformNormalFromFloatsToRef(
                        nx * c + nz * s,
                        t.nor![i * 3 + 1]!,
                        nz * c - nx * s,
                        t.aMalla,
                        v,
                    );
                    v.normalize().toArray(nor, a);
                });
            };
            for (const [id, p] of t.porMueble) if (edit?.muebles[id] !== undefined) poner(id, p, (n) => p.verts[n]!);
            let desde = t.pos.length / 3;
            for (const id of copias) {
                const p = t.porMueble.get(originalDe(id))!;
                const base = desde;
                poner(id, p, (n) => base + n);
                desde += p.verts.length;
            }
            t.mesh.setVerticesData(VertexBuffer.PositionKind, pos, true);
            if (nor) t.mesh.setVerticesData(VertexBuffer.NormalKind, nor, true);
            t.mesh.refreshBoundingInfo();
        }
    }
}
