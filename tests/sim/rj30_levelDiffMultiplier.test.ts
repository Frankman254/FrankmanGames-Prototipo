import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { levelDiffMultiplier } from '../../src/sim/zones';

const levelDifference = loadGameData().zones.levelDifference;

describe('RJ-30: topes del multiplicador de daño por nivel', () => {
    it('alcanza los topes configurados a ±50 niveles', () => {
        expect(levelDiffMultiplier(51, 1, levelDifference)).toBeCloseTo(1 + levelDifference.maxBonus);
        expect(levelDiffMultiplier(1, 51, levelDifference)).toBeCloseTo(1 - levelDifference.maxPenalty);
    });

    it('alcanza el tope exactamente en ±50 niveles y no lo rebasa', () => {
        const limits = { perLevel: 0.01, maxBonus: 0.5, maxPenalty: 0.5 };

        expect(levelDiffMultiplier(50, 1, limits)).toBeCloseTo(1 + 49 * limits.perLevel);
        expect(levelDiffMultiplier(1, 50, limits)).toBeCloseTo(1 - 49 * limits.perLevel);
        expect(levelDiffMultiplier(51, 1, limits)).toBeCloseTo(1 + limits.maxBonus);
        expect(levelDiffMultiplier(1, 51, limits)).toBeCloseTo(1 - limits.maxPenalty);
        expect(levelDiffMultiplier(101, 1, limits)).toBeCloseTo(1 + limits.maxBonus);
        expect(levelDiffMultiplier(1, 101, limits)).toBeCloseTo(1 - limits.maxPenalty);
    });
});
