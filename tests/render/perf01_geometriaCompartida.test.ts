// PERF-01. Cada trozo de vegetación clonaba la malla de la especie y duplicaba sus vértices
// (`makeGeometryUnique`) solo para tener su propio búfer de matrices de instancias. En el pueblo eran
// ~450 MB de vértices repetidos. `shareStaticGeometry` reutiliza los búferes de vértices e índices y
// deja que cada trozo guarde sus instancias aparte.
import { Matrix, MeshBuilder, NullEngine, Scene } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import { shareStaticGeometry } from '../../src/render/sharedGeometry';

function setup() {
    const scene = new Scene(new NullEngine());
    const base = MeshBuilder.CreateBox('base', { size: 1 }, scene);
    return { scene, base };
}

function matrices(n: number) {
    const m = new Float32Array(16 * n);
    for (let i = 0; i < n; i++) Matrix.Translation(i, 0, 0).copyToArray(m, i * 16);
    return m;
}

describe('PERF-01: geometría compartida entre trozos de vegetación', () => {
    it('reutiliza vértices e índices sin copiarlos', () => {
        const { base } = setup();
        const a = base.clone('a')!;
        const b = base.clone('b')!;
        expect(shareStaticGeometry(base, a)).toBe(true);
        expect(shareStaticGeometry(base, b)).toBe(true);
        expect(a.geometry).not.toBe(base.geometry);
        expect(a.geometry).not.toBe(b.geometry);
        const pos = (m: typeof a) => m.geometry!.getVertexBuffer('position')!.getBuffer();
        expect(pos(a)).toBe(pos(base));
        expect(pos(b)).toBe(pos(base));
        expect(a.geometry!.getIndexBuffer()).toBe(base.geometry!.getIndexBuffer());
        expect(a.getTotalVertices()).toBe(base.getTotalVertices());
        expect(a.getTotalIndices()).toBe(base.getTotalIndices());
    });

    it('tras reiniciarse la tarjeta gráfica, la copia usa el índice rehecho del original', () => {
        const { scene, base } = setup();
        const a = base.clone('a')!;
        shareStaticGeometry(base, a);
        const old = base.geometry!.getIndexBuffer();
        // Lo que hace Babylon al recuperar el contexto: rehace cada geometría y luego avisa.
        base.geometry!._rebuild();
        a.geometry!._rebuild();
        const fresh = base.geometry!.getIndexBuffer();
        expect(fresh).not.toBe(old);
        // La copia no tiene índices propios: Babylon le deja uno vacío.
        expect(a.geometry!.getIndexBuffer()).not.toBe(fresh);
        scene.getEngine().onContextRestoredObservable.notifyObservers(scene.getEngine());
        expect(a.geometry!.getIndexBuffer()).toBe(fresh);
        expect(a.getTotalIndices()).toBe(base.getTotalIndices());
        a.dispose();
        expect(scene.getEngine().onContextRestoredObservable.hasObservers()).toBe(false);
    });

    it('cada trozo guarda sus propias instancias', () => {
        const { base } = setup();
        const a = base.clone('a')!;
        const b = base.clone('b')!;
        shareStaticGeometry(base, a);
        shareStaticGeometry(base, b);
        a.thinInstanceSetBuffer('matrix', matrices(3), 16, true);
        b.thinInstanceSetBuffer('matrix', matrices(7), 16, true);
        expect(a.thinInstanceCount).toBe(3);
        expect(b.thinInstanceCount).toBe(7);
        expect(base.hasThinInstances).toBe(false);
        expect(a.geometry!.getVertexBuffer('world0')).not.toBe(b.geometry!.getVertexBuffer('world0'));
        expect(base.geometry!.getVertexBuffer('world0')).toBeFalsy();
    });

    it('liberar un trozo no rompe la especie ni los demás trozos', () => {
        const { base } = setup();
        const a = base.clone('a')!;
        const b = base.clone('b')!;
        shareStaticGeometry(base, a);
        shareStaticGeometry(base, b);
        a.thinInstanceSetBuffer('matrix', matrices(2), 16, true);
        const posBuf = base.geometry!.getVertexBuffer('position')!.getBuffer();
        const idx = base.geometry!.getIndexBuffer()!;
        a.dispose(false, false);
        expect(base.geometry!.getVertexBuffer('position')!.getBuffer()).toBe(posBuf);
        expect(base.geometry!.getIndexBuffer()).toBe(idx);
        expect(base.getVerticesData('position')?.length).toBeGreaterThan(0);
        expect(b.geometry!.getVertexBuffer('position')!.getBuffer()).toBe(posBuf);
        expect(b.getTotalVertices()).toBe(base.getTotalVertices());
    });

    it('rechaza mallas con varias submallas y deja el respaldo a quien llama', () => {
        const { scene, base } = setup();
        base.subMeshes.push(base.subMeshes[0]!);
        const a = base.clone('a')!;
        expect(shareStaticGeometry(base, a)).toBe(false);
        scene.dispose();
    });
});
