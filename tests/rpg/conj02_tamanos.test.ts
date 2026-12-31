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
        expect(total(id, 3, 'maxResource')).toBe(60);
        expect(total(id, 3, 'resourceRegen')).toBe(1);
    });

    it('ningún conjunto de equipo da recurso antes de completarse, y las parejas nunca', () => {
        for (const s of fresh)
            for (const b of s.bonuses) {
                if (!b.modifiers.some((m) => m.stat === 'maxResource')) continue;
                expect(b.pieces, s.id).toBe(setSize(rpg, s.id));
                expect(b.pieces, s.id).toBeGreaterThanOrEqual(3);
            }
    });

    // Creador, 2026-12-31: «que los sets completos den el equivalente en recurso a los 12pa 6pm… un personaje full
    // optimizado».
    it('completar cualquier conjunto da recurso y regeneración, más cuanto más grande y más nivel', () => {
        for (const s of Object.values(rpg.sets)) {
            const size = s.bonuses.at(-1)?.pieces ?? 0;
            const level = Math.min(...members(s.id).map((i) => i.level));
            if (size < 3 || level < 10 || s.id.startsWith('learning_')) continue;
            expect(total(s.id, size, 'maxResource'), s.id).toBeGreaterThan(0);
            expect(total(s.id, size, 'resourceRegen'), s.id).toBeGreaterThan(0);
            expect(total(s.id, size, 'maxResource') % 10, s.id).toBe(0);
            if (size >= 5) expect(total(s.id, size, 'moveSpeed'), s.id).toBeGreaterThan(0);
        }
        const of = (id: string, n: number) => total(id, n, 'maxResource');
        expect(of('mid_145_fire_faena', 5)).toBeGreaterThan(of('mid_105_fire_faena', 3));
        expect(of('mid_185_fire_gala', 8)).toBeGreaterThan(of('mid_165_fire_faena', 5));
        expect(of('route_10_fire', 8)).toBeGreaterThan(of('route_05_fire', 8));
    });

    it('un conjunto entero de 8 añade entre la mitad y el 85 % de la reserva de su nivel, para las tres clases', () => {
        for (const id of ['route_03_fire', 'route_05_fire', 'route_07_fire', 'route_10_fire', 'mid_185_fire_gala']) {
            const level = Math.min(...members(id).map((i) => i.level));
            for (const c of Object.values(rpg.classes)) {
                const pool = c.resource.max + c.statsPerLevel.maxResource! * (level - 1);
                const share = total(id, 8, 'maxResource') / pool;
                expect(share, `${id} ${c.id}`).toBeGreaterThan(0.5);
                expect(share, `${id} ${c.id}`).toBeLessThan(0.85);
            }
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
            '+110 Intelecto',
            '+16 % Probabilidad de crítico',
            '+45 % Daño crítico',
            '+200 Vida máxima',
            '+8 Resistencia fija',
            '+55 Daño a todos los elementos',
            '+450 Recurso máximo',
            '+9 Regeneración de recurso',
            '+25 % Velocidad',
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
