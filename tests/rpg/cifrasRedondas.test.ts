// Creador, 2026-12-29: «los maximos que dan los items son cifras redondas ejemplo 350 de vida, o 270 de
// vida pero nunca unos 257». La tirada sí puede caer en 347. 2026-12-30: «cifras redondas como maximos y minimos».
import { describe, expect, it } from 'vitest';
import items from '../../data/rpg/items.json';

interface Roll {
    stat: string;
    min: number;
    max: number;
}

describe('cifras de los objetos', () => {
    it('los máximos y los mínimos, de 20 en adelante, van de 5 en 5, y la vida desde 100 de 10 en 10', () => {
        const ugly: string[] = [];
        for (const [id, item] of Object.entries(items.items as unknown as Record<string, { rolls?: Roll[] }>))
            for (const r of item.rolls ?? []) {
                for (const value of [r.min, r.max]) {
                    const step = value < 20 ? 0 : r.stat === 'maxHealth' && value >= 100 ? 10 : 5;
                    if (step && value % step) ugly.push(`${id} ${r.stat} ${value}`);
                }
                expect(r.min, id).toBeLessThanOrEqual(r.max);
            }
        expect(ugly).toEqual([]);
    });
});
