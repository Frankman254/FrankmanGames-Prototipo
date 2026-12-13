import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import ambientJson from '../../data/ambient.json';
import { parseAmbient } from '../../src/data/ambientSchema';
import { parseCatalogGlb } from '../../src/render/catalogGeometry';

// REB-20: catálogos de flora y piedra con color por vértice (COLOR_0). El motor debe leerlo
// y cada pieza debe salir con variación de color, no con un tono plano.
const load = (model: string) => {
    const file = readFileSync(`assets/models/${model}.glb`);
    return parseCatalogGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
};
const pieces = parseAmbient(ambientJson).pieces;

describe('REB-20 · flora y piedra de la rebanada', () => {
    for (const model of ['flora_rebanada', 'piedra_rebanada']) {
        it(`${model}: cada pieza trae color por vértice con variación`, () => {
            const lib = load(model);
            expect(lib.size).toBeGreaterThanOrEqual(20);
            for (const [name, g] of lib) {
                expect(g.colors.length, name).toBe(g.positions.length);
                let lo = Infinity;
                let hi = -Infinity;
                for (let k = 0; k < g.colors.length; k += 3) {
                    const lum = 0.3 * g.colors[k]! + 0.59 * g.colors[k + 1]! + 0.11 * g.colors[k + 2]!;
                    expect(lum, name).toBeGreaterThanOrEqual(0);
                    expect(lum, name).toBeLessThanOrEqual(1);
                    lo = Math.min(lo, lum);
                    hi = Math.max(hi, lum);
                }
                expect(hi - lo, `${name}: color plano`).toBeGreaterThan(0.08);
                expect(g.triangles, `${name}: presupuesto de escenario`).toBeLessThanOrEqual(5000);
                expect(pieces[name]?.model, `${name}: falta en data/ambient.json`).toBe(model);
            }
        });
    }

    it('cada familia tiene al menos tres variantes y el total pasa de 40', () => {
        const names = [...load('flora_rebanada').keys(), ...load('piedra_rebanada').keys()];
        expect(names.length).toBeGreaterThanOrEqual(40);
        const families = new Map<string, number>();
        for (const n of names) {
            const f = n.replace(/_[a-c]$/, '').replace(/^(flores|pasto|roca|matorral|cactus|piedrita|piedras)_.*/, '$1');
            families.set(f, (families.get(f) ?? 0) + 1);
        }
        for (const f of ['pasto', 'flores', 'helecho', 'heliconia', 'matorral', 'cactus', 'uvero', 'palma_joven', 'roca', 'piedras', 'piedrita', 'raiz_suelo'])
            expect(families.get(f) ?? 0, f).toBeGreaterThanOrEqual(3);
    });
});
