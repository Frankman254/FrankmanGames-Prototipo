import { Plane } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import { boxInFrustum, packGroups, type PlantGroup } from '../../src/render/plantStand';

/** Trozo con `total` plantas; la planta i lleva el número `id + i` en su primera casilla. */
function group(id: number, total: number, count: number, near = false): PlantGroup {
    const mats = new Float32Array(total * 16);
    const cols = new Float32Array(total * 4);
    for (let i = 0; i < total; i++) mats[i * 16] = cols[i * 4] = id + i;
    return {
        ...{ x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 },
        ...{ mats, cols, total, count, near, ring: 'trees' as never, decorative: false, distance: 0, inView: true },
    };
}

describe('WIN-02 · una malla por especie', () => {
    it('copia seguidas solo las plantas que se dibujan de cada trozo', () => {
        const mats = new Float32Array(5 * 16);
        const cols = new Float32Array(5 * 4);
        const packed = packGroups([group(10, 3, 3, true), group(50, 4, 2)], mats, cols);
        expect(packed).toEqual({ count: 5, near: 3 });
        expect([0, 1, 2, 3, 4].map((i) => mats[i * 16])).toEqual([10, 11, 12, 50, 51]);
        expect([0, 1, 2, 3, 4].map((i) => cols[i * 4])).toEqual([10, 11, 12, 50, 51]);
    });

    it('un trozo fuera de cuadro no se dibuja, con su holgura', () => {
        // Un solo plano: se ve lo que está en x ≥ 0.
        const planes = [new Plane(1, 0, 0, 0)];
        const box = (x0: number) => ({ x0, y0: 0, z0: 0, x1: x0 + 10, y1: 5, z1: 10 });
        expect(boxInFrustum(box(5), planes, 0)).toBe(true);
        expect(boxInFrustum(box(-5), planes, 0)).toBe(true);
        expect(boxInFrustum(box(-15), planes, 2)).toBe(false);
        expect(boxInFrustum(box(-15), planes, 14)).toBe(true);
    });
});
