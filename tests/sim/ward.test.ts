// Resistencia fija. Creador, 2026-12-30: «como resistencias fijas y %». Tope de la mitad del golpe: PROPUESTA.
import { expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import type { StatId } from '../../src/rpg/contracts';
import { resolveHit } from '../../src/sim/damage';
import { loadGameData } from '../../src/data';

const rules = { elementStat: loadGameData().rpg.rules.elementStat, resistCap: 50 };
const taken = (amount: number, stats: Partial<Record<StatId, number>>) =>
    resolveHit(
        new Rng(1),
        { min: amount, max: amount, element: 'fire', scaling: 0, critChance: 0, critBonus: 0 },
        null,
        { get: (s) => stats[s] ?? 0 },
        rules,
    ).amount;

it('resta su cifra después del porcentaje', () => {
    expect(taken(200, { ward: 15 })).toBe(185);
    expect(taken(200, { ward: 15, 'resist.fire': 50 })).toBe(85);
});

it('nunca quita más de la mitad del golpe', () => {
    expect(taken(20, { ward: 100 })).toBe(10);
    expect(taken(1, { ward: 100 })).toBe(1);
});
