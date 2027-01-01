// WIN-05: el pasto se descarta por cuadros de 8 m y no se dibuja en el pase de profundidad.
import { describe, expect, it } from 'vitest';
import type { AbstractMesh } from '@babylonjs/core';
import { depthList, skipDepthPass } from '../../src/render/depthPass';
import { splitForCulling } from '../../src/render/grassBlocksView';

describe('WIN-05', () => {
    it('repartir el pasto no pierde ni repite matas, y cada cuadro mide 8 m', () => {
        const all = Array.from({ length: 400 }, (_, i) => ({
            x: 32 + ((i * 7) % 161) / 10,
            z: -16 + ((i * 13) % 161) / 10,
        }));
        const parts = splitForCulling(all, 32, -16);
        expect(parts).toHaveLength(4);
        expect(new Set(parts.flat()).size).toBe(all.length);
        for (const p of parts) {
            expect(Math.max(...p.map((t) => t.x)) - Math.min(...p.map((t) => t.x))).toBeLessThanOrEqual(8.11);
            expect(Math.max(...p.map((t) => t.z)) - Math.min(...p.map((t) => t.z))).toBeLessThanOrEqual(8.11);
        }
        expect(splitForCulling(all.slice(0, 1), 32, -16)).toHaveLength(1);
    });

    it('la profundidad salta lo marcado, respeta la longitud y conserva el orden', () => {
        const [a, pasto, b, viejo] = ['a', 'pasto', 'b', 'viejo'].map((name) => ({ name }) as unknown as AbstractMesh);
        skipDepthPass(pasto!);
        const pick = depthList();
        expect(pick(0, [a!, pasto!, b!, viejo!], 3)).toEqual([a, b]);
        expect(pick(0, [b!], 1)).toEqual([b]);
        expect(pick(0, null, 0)).toBeNull();
    });
});
