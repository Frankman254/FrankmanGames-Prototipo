import { describe, expect, it } from 'vitest';

import { parseDensityRadius } from '../../scripts/audit/densityOptions';

describe('parámetro de radio de audit:density', () => {
    it('mantiene el radio actual de 6 m si no se indica uno', () => {
        expect(parseDensityRadius([])).toBe(6);
    });

    it('acepta un radio explícito con --radius', () => {
        expect(parseDensityRadius(['--radius', '12'])).toBe(12);
        expect(parseDensityRadius(['--radius=12'])).toBe(12);
    });

    it('rechaza radios no positivos o no numéricos', () => {
        expect(() => parseDensityRadius(['--radius', '0'])).toThrow(/radio/i);
        expect(() => parseDensityRadius(['--radius=abc'])).toThrow(/radio/i);
        expect(() => parseDensityRadius(['--radius'])).toThrow(/radio/i);
        expect(() => parseDensityRadius(['--radius', '6', '--radius=12'])).toThrow(/un solo radio/i);
    });
});