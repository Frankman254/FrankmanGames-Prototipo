// MAPA-RUTA-03: el aviso grande usa su versión corta en combate. Antes miraba una clase de CSS
// (`.combatant`) que la barra de combate no usa, así que nunca se acortaba.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bannerDuration, BANNER_DURATION_COMBAT, inCombatFrom } from '../../src/ui/menus/banners';

describe('MAPA-RUTA-03 · aviso en combate', () => {
    it('hay combate si algún enemigo te tiene en el punto de mira', () => {
        expect(inCombatFrom([])).toBe(false);
        expect(inCombatFrom([{ id: 1 }])).toBe(true);
        expect(bannerDuration(inCombatFrom([{ id: 1 }]))).toBe(BANNER_DURATION_COMBAT);
    });

    it('el aviso lee el estado de combate del mundo, no una clase de la barra', () => {
        const src = readFileSync(new URL('../../src/ui/menus/index.ts', import.meta.url), 'utf-8');
        expect(src).not.toContain("querySelectorAll('.combatant')");
        expect(src).toContain('inCombatFrom(list)');
    });
});
