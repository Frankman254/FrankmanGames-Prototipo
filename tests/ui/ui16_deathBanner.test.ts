import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {
    BANNER_DURATION,
    BANNER_DURATION_COMBAT,
    BANNER_PRIORITY,
    BannerQueue,
    deathContextText,
} from '../../src/ui/menus/banners';
import { setLanguage } from '../../src/i18n';
/**
 * UI-16: Pantalla de muerte y de subir de nivel — textos claros y que no tapen el combate.
 *
 * ARQ-05: antes la prueba copiaba la cola y el texto de contexto; ahora usa
 * `BannerQueue` y `deathContextText`, lo mismo que pinta `menus/index.ts`.
 */
type Entry = { name: string; priority: number };

function harness(inCombat = false) {
    const shown: string[] = [];
    let hidden = 0;
    const q = new BannerQueue<Entry>(
        (e) => {
            shown.push(e.name);
            return { inCombat };
        },
        () => hidden++,
    );
    const push = (name: keyof typeof BANNER_PRIORITY) => q.push({ name, priority: BANNER_PRIORITY[name] });
    return { q, shown, push, hidden: () => hidden };
}

describe('UI-16: death screen context y banner queue', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    describe('banner queue priorities', () => {
        it('levelUp tiene la prioridad más alta y el orden es el acordado', () => {
            const order = Object.entries(BANNER_PRIORITY)
                .sort((a, b) => b[1] - a[1])
                .map(([k]) => k);
            expect(order).toEqual([
                'levelUp',
                'guardianDefeated',
                'rankUpBatch',
                'rankUp',
                'zoneEnter',
                'pulseLow',
                'questCompleted',
            ]);
        });

        it('un banner de mayor prioridad interrumpe al de menor y vacía la cola', () => {
            const h = harness();
            h.push('pulseLow');
            h.push('questCompleted'); // menor: espera
            h.push('zoneEnter'); // mayor: interrumpe
            expect(h.shown).toEqual(['pulseLow', 'zoneEnter']);
            expect(h.q.pending).toEqual([]);
            h.push('rankUpBatch');
            expect(h.shown).toEqual(['pulseLow', 'zoneEnter', 'rankUpBatch']);
            expect(h.q.visible?.name).toBe('rankUpBatch');
        });

        it('un banner de igual o menor prioridad se encola y sale al terminar el actual', () => {
            const h = harness();
            h.push('levelUp');
            h.push('rankUpBatch');
            h.push('guardianDefeated');
            expect(h.shown).toEqual(['levelUp']);
            expect(h.q.pending.map((e) => e.name)).toEqual(['rankUpBatch', 'guardianDefeated']);
            vi.advanceTimersByTime(BANNER_DURATION);
            expect(h.shown).toEqual(['levelUp', 'rankUpBatch']);
            vi.advanceTimersByTime(BANNER_DURATION);
            expect(h.shown).toEqual(['levelUp', 'rankUpBatch', 'guardianDefeated']);
            vi.advanceTimersByTime(BANNER_DURATION);
            expect(h.q.visible).toBeNull();
            expect(h.hidden()).toBe(3);
        });
    });

    describe('death screen context', () => {
        it('construye el texto de contexto con zona, piso y nivel del personaje', () => {
            expect(deathContextText({ zone: 'Llanos de Azuero', floor: 5, level: 3 }, 12)).toBe(
                ' — Llanos de Azuero, piso 6, nivel 12',
            );
        });

        it('sin contexto no añade texto extra', () => {
            expect(deathContextText(undefined, 12)).toBe('');
            setLanguage('en');
            expect(deathContextText({ floor: 12, level: 3 }, 12)).toBe(' — floor 13, level 12');
            setLanguage('es');
        });

        it('solo con piso de cripta', () => {
            expect(deathContextText({ floor: 99 }, 12)).toBe(' — piso 100');
        });

        it('solo con zona; sin nivel del personaje no se escribe nivel', () => {
            expect(deathContextText({ zone: 'Cerro Punta' }, 12)).toBe(' — Cerro Punta');
            expect(deathContextText({ zone: 'Cerro Punta', level: 4 }, undefined)).toBe(' — Cerro Punta');
        });
    });

    describe('banner duration', () => {
        it('fuera de combate dura 3200 ms', () => {
            const h = harness(false);
            h.push('zoneEnter');
            vi.advanceTimersByTime(BANNER_DURATION - 1);
            expect(h.q.visible?.name).toBe('zoneEnter');
            vi.advanceTimersByTime(1);
            expect(h.q.visible).toBeNull();
            expect(BANNER_DURATION).toBe(3200);
        });

        it('durante combate dura 1800 ms (más corto)', () => {
            const h = harness(true);
            h.push('zoneEnter');
            vi.advanceTimersByTime(BANNER_DURATION_COMBAT - 1);
            expect(h.q.visible?.name).toBe('zoneEnter');
            vi.advanceTimersByTime(1);
            expect(h.q.visible).toBeNull();
            expect(BANNER_DURATION_COMBAT).toBe(1800);
        });
    });
});
