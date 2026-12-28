// Los avisos y fichas con cifras dentro también salen en inglés: no están en la tabla, sino en patrones.
import { afterEach, describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { coins, setLanguage, tr } from '../../src/i18n';
import { effectText } from '../../src/ui/menus/format';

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
});
