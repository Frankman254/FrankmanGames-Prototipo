// EQ-HUECOS-01. Creador, 2026-12-30: «hay suficientes items cada 5 lvl? y de cada elemento? … hay sets de potencia?
// hay sets bi, tri, cuadra y quintuple elemento?» y «Sí, créalos». Cifras y nombres: PROPUESTA.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';

const { rpg } = loadGameData();
const items = Object.values(rpg.items);
const ofSet = (id: string) => items.filter((i) => i.setId === id);
// Desde EQ-CONJ-02 un bloque se reparte en varios conjuntos: sus piezas se buscan por id.
const ofBlock = (id: string) => items.filter((i) => i.id.startsWith(`${id}_`));
const PRIMARIES = {
    earth: 'strength',
    fire: 'intellect',
    air: 'agility',
    water: 'flow',
    frost: 'calm',
    lightning: 'will',
};
const top = (i: (typeof items)[number], stat: string) => i.rolls.find((r) => r.stat === stat)?.max ?? 0;

describe('huecos del catálogo de equipo', () => {
    it.each([105, 125, 145, 165, 185])('nivel %i: los diez huecos y los seis elementos', (level) => {
        const block = items.filter((i) => i.id.startsWith(`mid_${level}_`));
        expect(new Set(block.map((i) => i.slot)).size).toBe(10);
        for (const el of Object.keys(PRIMARIES)) expect(ofBlock(`mid_${level}_${el}`), el).toHaveLength(8);
        expect(block.every((i) => i.level === level)).toBe(true);
    });

    it('un bloque intermedio no supera en primaria, daño ni vida a la ruta siguiente', () => {
        for (const [level, next] of Object.entries({ 105: '06', 125: '07', 145: '08', 165: '09', 185: '10' }))
            for (const [el, primary] of Object.entries(PRIMARIES))
                for (const piece of ofBlock(`mid_${level}_${el}`)) {
                    const above = ofSet(`route_${next}_${el}`).find((i) => i.slot === piece.slot)!;
                    for (const stat of [primary, `damage.${el}`, 'maxHealth'])
                        expect(top(piece, stat), `${piece.id} ${stat}`).toBeLessThanOrEqual(top(above, stat));
                }
    });

    it('hay un conjunto de potencia cada 20 niveles desde el 65: sin primaria y con daño a todos los elementos', () => {
        const sets = Object.keys(rpg.sets).filter((id) => id.startsWith('pot_'));
        expect([...new Set(sets.map((id) => ofSet(id)[0]!.level))].sort((a, b) => a - b)).toEqual([
            65, 85, 105, 125, 145, 165, 185,
        ]);
        for (const id of sets)
            for (const piece of ofSet(id)) {
                const stats = piece.rolls.map((r) => r.stat as string);
                expect(stats, piece.id).toContain('power');
                expect(stats, piece.id).toContain('elementalDamage');
                expect(stats.filter((s) => s.startsWith('damage.') || Object.values(PRIMARIES).includes(s))).toEqual(
                    [],
                );
            }
    });

    it('hay conjuntos de cuatro y de cinco elementos al 160 y al 200: ceden primaria, no daño fijo', () => {
        for (const [prefix, count, share] of [
            ['tetra', 4, 0.6],
            ['penta', 5, 0.5],
        ] as const) {
            const sets = Object.keys(rpg.sets).filter((id) => id.startsWith(`${prefix}_`));
            expect(sets.map((id) => ofSet(id)[0]!.level).sort()).toEqual([160, 200]);
            for (const id of sets) {
                const mono = id.includes('200') ? '10' : '09';
                for (const piece of ofSet(id)) {
                    const els = Object.entries(PRIMARIES).filter(([, p]) => top(piece, p) > 0);
                    expect(els, piece.id).toHaveLength(count);
                    for (const [el, p] of els) {
                        const ref = ofSet(`route_${mono}_${el}`).find((i) => i.slot === piece.slot)!;
                        expect(top(piece, p), `${piece.id} ${p}`).toBeLessThanOrEqual(top(ref, p) * share);
                        expect(top(piece, `damage.${el}`), piece.id).toBeGreaterThanOrEqual(
                            Math.floor(top(ref, `damage.${el}`) * 0.9),
                        );
                    }
                }
            }
        }
    });

    it('las piezas de recurso ceden potencia frente al conjunto de potencia de su nivel', () => {
        for (const [id, set] of [
            ['aguatero_belt', 'pot_125_power'],
            ['campanario_cape', 'pot_185_power'],
        ] as const) {
            const piece = rpg.items[id]!;
            const ref = ofSet(set).find((i) => i.slot === piece.slot)!;
            expect(top(piece, 'power')).toBeLessThan(top(ref, 'power') * 0.7);
        }
    });

    it('todas se consiguen: el herrero las vende y las de nivel 105 o más también caen', () => {
        const mine = items.filter(
            (i) => /^(mid|pot|tetra|penta)_\d/.test(i.id) || /^(aguatero|campanario)_/.test(i.id),
        );
        expect(mine).toHaveLength(355);
        const sold = new Set(rpg.merchants['smith']!.stock.map((s) => s.itemId));
        const drops = new Set(Object.values(rpg.lootTables).flatMap((t) => t.entries.map((e) => e.itemId)));
        expect(mine.filter((i) => !sold.has(i.id)).map((i) => i.id)).toEqual([]);
        expect(mine.filter((i) => i.level >= 105 && !drops.has(i.id)).map((i) => i.id)).toEqual([]);
    });
});
