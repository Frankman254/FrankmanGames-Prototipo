// EQ-PUNTOS-01. Creador, 2026-12-29: «en vez de un pa seria algo como 50 de punteria, y seria algo escaso que no
// de cualquier parte». Una pieza con recurso da 50 (100 a nivel alto), fijo, y no da daño fijo.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';

const { rpg } = loadGameData();
const items = Object.values(rpg.items);
const giving = items.filter((i) => [...i.implicit, ...i.rolls].some((m) => m.stat === 'maxResource'));

describe('recurso máximo escaso', () => {
    it('ninguna regla derivada da recurso máximo', () => {
        expect(rpg.rules.derived.filter((d) => d.to === 'maxResource')).toEqual([]);
    });

    it('lo dan menos de 1 de cada 100 piezas, y nunca con dados', () => {
        const gear = items.filter((i) => i.slot);
        expect(giving.length).toBeGreaterThan(0);
        expect(giving.length / gear.length).toBeLessThan(0.01);
        expect(giving.filter((i) => i.rolls.some((r) => r.stat === 'maxResource')).map((i) => i.id)).toEqual([]);
    });

    it('cada una da 50 hasta el nivel 140 y 100 después, sin daño fijo', () => {
        for (const i of giving) {
            const given = i.implicit.find((m) => m.stat === 'maxResource')!.value;
            expect([50, 100], i.id).toContain(given);
            if (i.level <= 140) expect(given, i.id).toBe(50);
            const flat = [...i.implicit, ...i.rolls].filter((m) => m.stat.startsWith('damage.') || m.stat === 'elementalDamage');
            expect(flat, i.id).toEqual([]);
        }
    });
});
