// PN1-21 (creador, 2026-12-15): Forjatodo y Confeccionatodo usan recursos de otros oficios,
// con recetas de objetos de nivel 1 a 10 que permiten subir el oficio.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';

const data = loadGameData().rpg;
const recipes = Object.values(data.professions.recipes);
const crafters = ['smith', 'tailor'] as const;

describe('PN1-21 · recetas de nivel 1 a 10', () => {
    for (const job of crafters) {
        const mine = recipes.filter((r) => r.profession === job);

        it(`${job}: a cada nivel del 1 al 10 hay una receta de su nivel o del anterior`, () => {
            for (let level = 1; level <= 10; level++) {
                const best = Math.max(0, ...mine.filter((r) => r.level <= level).map((r) => r.level));
                expect(level - best, `${job} nivel ${level}`).toBeLessThanOrEqual(1);
            }
        });

        it(`${job}: hay al menos dos recetas de nivel 1`, () => {
            expect(mine.filter((r) => r.level === 1).length).toBeGreaterThanOrEqual(2);
        });

        it(`${job}: usa recursos de otros oficios`, () => {
            const inputs = new Set(mine.flatMap((r) => r.inputs.map((i) => i.itemId)));
            const kinds = new Set([...inputs].map((id) => data.items[id]?.kind));
            expect(inputs.size).toBeGreaterThanOrEqual(5);
            expect(kinds.size).toBeGreaterThanOrEqual(2);
        });
    }

    it('cada receta fabrica un objeto que existe con entradas que existen', () => {
        for (const r of recipes) {
            expect(data.items[r.output], r.id).toBeDefined();
            for (const i of r.inputs) expect(data.items[i.itemId], `${r.id} ← ${i.itemId}`).toBeDefined();
        }
    });
});
