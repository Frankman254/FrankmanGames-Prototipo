// Los avisos y fichas con cifras dentro también salen en inglés: no están en la tabla, sino en patrones.
import { afterEach, describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { coins, setLanguage, tr } from '../../src/i18n';
import { effectText, itemTooltip, spellTooltip, type TipLine } from '../../src/ui/menus/format';

const rpg = loadGameData().rpg;
afterEach(() => setLanguage('es'));

describe('frases con cifras', () => {
    it('una moneda, en singular; las cifras grandes, con puntos', () => {
        expect(coins(1)).toBe('1 moneda');
        expect(coins(4500)).toMatch(/^4\.?500 monedas$/);
        expect(coins(1626000)).toBe('1.626.000 monedas');
    });

    it.each([
        ['+ 45.000 monedas', '+45.000 coins'],
        ['Valor de venta: 1 moneda (×3)', 'Sale value: 1 coin (×3)'],
        ['Precio: 30 monedas cada uno', 'Price: 30 coins each'],
        ['¿Venderlo por 9 monedas? Es un objeto raro.', 'Sell it for 9 coins? It is a rare item.'],
        ['30 monedas cada uno (tienes 1.200). ¿Cuántos?', '30 coins each (you have 1.200). How many?'],
        ['Nueva misión: El pasaje de Nena', "New quest: Nena's Fare"],
        ['Embestida sube a rango 3', 'Charge rises to rank 3'],
        ['Guardado en la ranura 2', 'Saved in slot 2'],
        ['«El pasaje de Nena» lista', "«Nena's Fare» ready"],
        ['Golpe 2 de 5 · precisión hasta ahora 80 %', 'Strike 2 of 5 · accuracy so far 80 %'],
    ])('%s', (es, en) => {
        setLanguage('en');
        expect(tr(es)).toBe(en);
    });

    it('ningún efecto de hechizo se queda en español', () => {
        const left = new Set<string>();
        for (const s of Object.values(rpg.spells))
            for (const e of s.effects) {
                const es = effectText(e, rpg, 1);
                setLanguage('en');
                const out = tr(es);
                setLanguage('es');
                if (/ (de|durante|hasta|daño|del|cada|dentro|hacia|por) /.test(` ${out} `)) left.add(`${es} => ${out}`);
            }
        expect([...left]).toEqual([]);
    });

    it('las fichas de todos los hechizos y objetos salen enteras en inglés', () => {
        setLanguage('en');
        const texts = new Set<string>();
        const add = (lines: TipLine[]): void => {
            for (const l of lines)
                for (const t of Object.values(l)) if (typeof t === 'string' && !t.startsWith('#')) texts.add(t);
        };
        const final = { min: 3, max: 5, critMin: 6, critMax: 9 };
        for (const s of Object.values(rpg.spells))
            for (const classId of Object.keys(rpg.classes)) {
                add(spellTooltip(s, 1, rpg, 'Puntería', { level: 1, classId, known: false }));
                add(spellTooltip(s, s.maxRank, rpg, 'Vigor', { level: 1, classId, known: true }));
                add(spellTooltip(s, 2, rpg, 'Maná', { level: 200, classId, known: true, critChance: 0.05, final }));
            }
        const compare = [{ stat: 'strength', before: 3, after: 5 }];
        const ctx = { content: rpg, sellValue: 5, equipped: false, equipment: {}, inShop: false, compare };
        for (const i of Object.values(rpg.items))
            for (const playerLevel of [1, 200])
                add(
                    itemTooltip(
                        { uid: 'a', itemId: i.id, quantity: 3, rolled: [] } as unknown as Parameters<
                            typeof itemTooltip
                        >[0],
                        { ...ctx, playerLevel } as unknown as Parameters<typeof itemTooltip>[1],
                    ),
                );
        expect(texts.size).toBeGreaterThan(1000);
        const spanish =
            /[¿¡]|(^|[ (·])(de|del|el|los|las|un|una|que|con|para|por|en|al|durante|hasta|cada|dentro|hacia|nivel|golpe|cura|escudo|rango|siguiente|daño|zona|coste|efectos|ninguno|ya|su|tu|más|sin|maná|puntería|línea|círculo)(?=[ .,:)·]|$)/i;
        expect([...texts].map(tr).filter((t) => spanish.test(t))).toEqual([]);
    });
});
