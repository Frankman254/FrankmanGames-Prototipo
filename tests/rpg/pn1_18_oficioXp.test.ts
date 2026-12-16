// PN1-18 (creador, 2026-12-15): un recurso o receta 60 niveles o más por debajo
// del nivel del oficio da 0 XP. Debajo de ese corte manda la cercanía de nivel de siempre.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { professionRewardXp } from '../../src/rpg/professions';
import { rewardXp } from '../../src/rpg/progression';

const data = loadGameData().rpg;
const rules = data.professions.rules;
const prox = data.progression.rewardProximity;

describe('PN1-18 · XP de oficio con corte a 60 niveles', () => {
    it('la cifra del creador está en los datos', () => {
        expect(rules.noXpGap).toBe(60);
    });

    // El ejemplo del creador dice «desde el 60» para el cedro de nivel 1 (59 por debajo),
    // pero la regla y el otro ejemplo dicen 60 o más: se sigue la regla y se pregunta (ACCIONES_CREADOR).
    it('un cedro de nivel 1 no da nada a 60 niveles o más por debajo', () => {
        expect(professionRewardXp(rules, prox, 8, 60, 1)).toBeGreaterThan(0);
        expect(professionRewardXp(rules, prox, 8, 61, 1)).toBe(0);
        expect(professionRewardXp(rules, prox, 8, 200, 1)).toBe(0);
    });

    it('un recurso de nivel 10 deja de dar a partir del 70', () => {
        expect(professionRewardXp(rules, prox, 14, 69, 10)).toBeGreaterThan(0);
        expect(professionRewardXp(rules, prox, 14, 70, 10)).toBe(0);
    });

    it('antes del corte coincide con la cercanía de nivel de siempre', () => {
        for (const [lvl, target] of [
            [1, 1],
            [5, 1],
            [10, 5],
            [20, 8],
            [3, 10],
        ] as const)
            expect(professionRewardXp(rules, prox, 12, lvl, target)).toBe(rewardXp(12, lvl, target, prox));
    });

    it('la curva no sube al alejarse por debajo y llega a 0 en el corte', () => {
        let prev = Infinity;
        for (let lvl = 1; lvl <= 80; lvl++) {
            const xp = professionRewardXp(rules, prox, 14, lvl, 5);
            expect(xp).toBeLessThanOrEqual(prev);
            prev = xp;
            expect(xp === 0).toBe(lvl - 5 >= 60);
        }
    });

    it('todas las recetas y recursos de los datos dan XP a su propio nivel', () => {
        const all = [...Object.values(data.professions.nodes), ...Object.values(data.professions.recipes)];
        for (const r of all) expect(professionRewardXp(rules, prox, r.xp, r.level, r.level)).toBe(r.xp);
    });
});
