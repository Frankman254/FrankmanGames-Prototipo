import { afterEach, describe, expect, it } from 'vitest';
import { language, setLanguage, tr } from '../../src/i18n';
import { loadGameData } from '../../src/data';
import { EQUIP_SLOTS, type EquipmentView } from '../../src/rpg/contracts';
import { ItemFactory } from '../../src/rpg/items';
import { Rng } from '../../src/core/rng';
import { itemTooltip, type TipLine } from '../../src/ui/menus/format';

const rpg = loadGameData().rpg;
const factory = new ItemFactory(rpg, new Rng(2701));
const equipment = Object.fromEntries(EQUIP_SLOTS.map((slot) => [slot, null])) as EquipmentView;
const spanishTooltipText =
    /\b(?:briznas|en esta pila|requiere nivel|resistencia a|piezas|velocidad|agilidad|probabilidad de crítico|radio de recogida|valor de venta|monedas|enseña|se aprende|vida máxima|golpes\/s|rayo)\b/i;

function renderedText(lines: TipLine[]): string[] {
    return lines.flatMap((line) => {
        if (line.kind === 'sep') return [];
        if (line.kind === 'fact') return [tr(line.label), tr(line.value)];
        return [tr(line.text)];
    });
}

describe('RJ-27: tooltips de objetos en inglés', () => {
    const previousLanguage = language();

    afterEach(() => setLanguage(previousLanguage));

    it('traduce las líneas dinámicas de cinco objetos variados', () => {
        setLanguage('en');
        const samples = [
            ['explorer_jerkin', 1],
            ['explorer_boots', 1],
            ['straw_cape', 1],
            ['scroll_light_bandage', 1],
            ['scroll_still_aegis', 1],
        ] as const;
        const text = samples.flatMap(([itemId, quantity]) =>
            renderedText(
                itemTooltip(factory.create(itemId, quantity), {
                    content: rpg,
                    equipment,
                    equipped: false,
                    compare: [{ stat: 'maxHealth', before: 80, after: 102 }],
                    sellValue: 6,
                    playerLevel: 1,
                }),
            ),
        );

        expect(text.join('\n')).not.toMatch(spanishTooltipText);
        expect(text).toContain('18 wisps · 18 in this stack');
        expect(text).toContain('1 wisp · 1 in this stack');
        expect(text).toContain('Requires level 2');
        expect(text).toContain("Explorer's Set (0/4)");
        expect(text).toContain('(2 pieces)');
        expect(text).toContain('Teaches «Light Bandage» (or improves its rank)');
        expect(text).toContain('Can be learned at any level; it goes on the bar starting at level 3');
        expect(text).toContain('Sale value: 6 coins');
        expect(tr('Valor de venta: 1 monedas')).toBe('Sale value: 1 coin');
        expect(text).toContain('▲ Max health: 80 → 102');
    });

    it('traduce también la línea dinámica de un arma', () => {
        setLanguage('en');
        const sword = factory.create('short_sword');
        const text = renderedText(
            itemTooltip(sword, {
                content: rpg,
                equipment,
                equipped: false,
                compare: [],
                sellValue: 12,
                playerLevel: 1,
            }),
        );

        expect(text.find((line) => line.startsWith('Damage '))).toBe('Damage 3–5 of earth · 1,4 hits/s · range 1,3 m');
    });
});
