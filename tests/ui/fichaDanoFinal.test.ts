import { describe, expect, it } from 'vitest';
import { spellTooltip } from '../../src/ui/menus/format';
import { FAKE_CONTENT } from '../../src/ui/menus/fake/content';

const sp = FAKE_CONTENT.spells['ignite_slash']!;
const texts = (final?: { min: number; max: number; critMin: number; critMax: number }): string[] =>
    spellTooltip({ ...sp, critChance: 0.1 }, 1, FAKE_CONTENT, 'Vigor', {
        level: 1,
        classId: sp.classId ?? '',
        known: true,
        ...(final ? { final } : {}),
    }).map((l) => ('text' in l ? l.text : ''));

describe('ficha del hechizo: daño base y final (creador, 2026-12-29: «deberia decir daño final y daño base»)', () => {
    it('con las características del jugador enseña el final y nombra el base', () => {
        const t = texts({ min: 700, max: 730, critMin: 1000, critMax: 1100 });
        expect(t).toContain('Daño final: 700–730 de fuego');
        expect(t.some((l) => /^Daño base: \d+–\d+ de /.test(l))).toBe(true);
        expect(t).toContain('Daño final: 1000–1100 de fuego');
        // Lo que suman las características, ya calculado y sin % (creador, 2026-12-29).
        expect(t.some((l) => /^\s*\+\d+ por tus características$/.test(l))).toBe(true);
        expect(t.some((l) => /% de tu/.test(l))).toBe(false);
    });

    it('sin jugador (creación de personaje) solo enseña el del hechizo, sin llamarlo final', () => {
        const t = texts();
        expect(t.some((l) => /final/i.test(l))).toBe(false);
        expect(t.some((l) => /^Daño base:/.test(l))).toBe(false);
    });
});
