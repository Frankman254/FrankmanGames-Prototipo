// CREADOR-02 (creador, 2026-12-24): la introducción ilustrada tiene un plano por frase.
import { describe, expect, it } from 'vitest';
import { RUMBO } from '../../src/rpg/rumbo';
import { shotFor } from '../../src/ui/menus/shipwreckArt';

describe('CREADOR-02 · planos del naufragio', () => {
    it('cada frase del naufragio tiene su plano, sin repetir', () => {
        const n = RUMBO.naufragio.lines.length;
        const shots = RUMBO.naufragio.lines.map((_, i) => shotFor(i, n));
        expect(shots).toEqual(['sea', 'reef', 'sinking', 'voice', 'shore']);
    });

    it('la última frase siempre es el despertar, haya las que haya', () => {
        for (const n of [1, 2, 3, 8]) expect(shotFor(n - 1, n)).toBe('shore');
        expect(shotFor(5, 8)).toBe('voice');
    });
});
