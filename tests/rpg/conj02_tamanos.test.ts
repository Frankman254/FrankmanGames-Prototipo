// EQ-CONJ-02. Creador, 2026-12-30: «al tener las 3 partes da el bono maximo… si tienes 2 partes ya no da pa y da [la
// mitad]… con 1 pieza no da nada», «hay veces que se pueden poner 3 conjuntos a la vez», «tambien las armas pueden
// formar parte de un conjunto». Cifras: PROPUESTA.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { setBonusLines } from '../../src/ui/menus/format';
import { setCounts, setSize, setTiers } from '../../src/rpg/items';

const { rpg } = loadGameData();
const members = (id: string) => Object.values(rpg.items).filter((i) => i.setId === id);
const fresh = Object.values(rpg.sets).filter((s) => /^(mid|pot|tetra|penta)_/.test(s.id));
const total = (id: string, worn: number, stat: string) =>
    setTiers(rpg.sets[id]!, worn)
        .filter((t) => t.active)
        .flatMap((t) => t.modifiers)
        .filter((m) => m.stat === stat)
        .at(-1)?.value ?? 0;

describe('tamaños de conjunto', () => {
    it('hay conjuntos nuevos de 2, 3, 4, 5 y 8 partes, y algunos llevan el arma', () => {
        const sizes = new Set(fresh.map((s) => setSize(rpg, s.id)));
        expect([...sizes].sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 8]);
        expect(fresh.filter((s) => members(s.id).some((i) => i.weapon)).length).toBe(18);
    });

    it('el último escalón pide todas las partes y con una sola no hay nada', () => {
        for (const s of fresh) {
            expect(s.bonuses.at(-1)!.pieces, s.id).toBe(setSize(rpg, s.id));
            expect(
                setTiers(s, 1).some((t) => t.active),
                s.id,
            ).toBe(false);
        }
    });

    it('un trío da la mitad con dos partes y el recurso solo con las tres', () => {
        const id = 'mid_105_fire_faena';
        for (const stat of ['critChance', 'critBonus'])
            expect(total(id, 2, stat) * 2, stat).toBeCloseTo(total(id, 3, stat));
        expect(total(id, 2, 'maxResource')).toBe(0);
        expect(total(id, 3, 'maxResource')).toBe(50);
    });

    it('ningún conjunto de equipo da recurso antes de completarse, y las parejas nunca', () => {
        for (const s of fresh)
            for (const b of s.bonuses) {
                if (!b.modifiers.some((m) => m.stat === 'maxResource')) continue;
                expect(b.pieces, s.id).toBe(setSize(rpg, s.id));
                expect(b.pieces, s.id).toBeGreaterThanOrEqual(3);
            }
    });

    it('los tríos del bloque 105 no se pisan: caben los tres a la vez', () => {
        const slots = ['faena', 'camino', 'fiesta'].flatMap((r) => [
            ...new Set(members(`mid_105_fire_${r}`).map((i) => i.slot)),
        ]);
        expect(slots).toHaveLength(9);
        expect(new Set(slots).size).toBe(9);
    });

    it('dos armas del mismo conjunto valen por una parte', () => {
        const [a, b] = members('mid_105_earth_faena').filter((i) => i.weapon);
        expect(setCounts(rpg, { weapon: { itemId: a!.id }, offhand: { itemId: b!.id } }).get(a!.setId!)).toBe(1);
    });

    it('la ficha dice en cada escalón solo lo que cambia y junta los elementos con la misma cifra', () => {
        const last = (id: string) => setBonusLines(setTiers(rpg.sets[id]!).at(-1)!.modifiers).map((l) => l.text);
        expect(last('mid_185_fire_gala')).toEqual([
            '+100 Recurso máximo',
            '+200 Vida máxima',
            '+8 Resistencia fija',
            '+5 % Velocidad',
        ]);
        const gala = setTiers(rpg.sets['mid_185_fire_gala']!);
        expect(setBonusLines(gala[2]!.modifiers).map((l) => l.text)).toEqual([
            '+5 % Daño crítico',
            '+2 % Resistencia a todos los elementos',
        ]);
        const penta = setTiers(rpg.sets['penta_200_tambores']!);
        for (const t of penta) expect(setBonusLines(t.modifiers).length, `${t.pieces}`).toBeLessThanOrEqual(5);
    });
});
