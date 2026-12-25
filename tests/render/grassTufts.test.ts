import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GRASS_CLUMPS, mergeTufts } from '../../src/render/grassTufts';
import { parseStaticGlb } from '../../src/render/staticModels';

const file = readFileSync('assets/models/grama_matas.glb');
const lib = parseStaticGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);

describe('macollas de pasto (CDX-GRAMA-01)', () => {
    it('cada macolla une sus matas sin perder triángulos, con las raíces en el suelo y ligera', () => {
        for (const places of Object.values(GRASS_CLUMPS)) {
            const g = mergeTufts(places, (n) => lib.get(n));
            const want = places.reduce((n, p) => n + lib.get(p[0])!.indices.length, 0);
            expect(g.indices.length).toBe(want);
            expect(want / 3).toBeLessThanOrEqual(170);
            expect(Math.max(...g.indices)).toBeLessThan(g.positions.length / 3);
            expect(g.colors!.length / 4).toBe(g.positions.length / 3);
            const ys = g.positions.filter((_, i) => i % 3 === 1);
            expect(Math.min(...ys)).toBeGreaterThan(-0.05);
            expect(Math.max(...ys)).toBeLessThan(0.6);
            for (let i = 0; i < g.normals.length; i += 3)
                expect(Math.hypot(g.normals[i]!, g.normals[i + 1]!, g.normals[i + 2]!)).toBeCloseTo(1, 2);
        }
    });

    it('avisa si falta una mata', () => {
        expect(() => mergeTufts([['mata_99', 0, 0, 0, 1]], (n) => lib.get(n))).toThrow(/mata_99/);
    });
});
