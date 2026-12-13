import { describe, expect, it } from 'vitest';
import itemsRaw from '../../data/rpg/items.json' with { type: 'json' };
import setsRaw from '../../data/rpg/sets.json' with { type: 'json' };

type SetDefinition = { bonuses: { pieces: number }[] };
type ItemDefinition = { setId?: string; [key: string]: unknown };

function setBonusIssues(sets: Record<string, SetDefinition>, items: Record<string, ItemDefinition>): string[] {
    const pieceCounts = new Map<string, number>();
    for (const item of Object.values(items)) {
        if (item.setId) pieceCounts.set(item.setId, (pieceCounts.get(item.setId) ?? 0) + 1);
    }

    return Object.entries(sets).flatMap(([setId, set]) => {
        const pieceCount = pieceCounts.get(setId) ?? 0;
        return set.bonuses.flatMap(({ pieces }, index) =>
            pieces <= pieceCount ? [] : [`${setId}.bonuses[${index}].pieces: ${pieces} > ${pieceCount}`],
        );
    });
}

describe('JL-470: umbrales de bonificación frente a piezas del set', () => {
    it('cada umbral del catálogo cabe en el número de piezas asignadas al set', () => {
        const sets = setsRaw.sets;
        const items = itemsRaw.items;

        expect(Object.keys(sets), 'sets definidos').not.toHaveLength(0);
        expect(
            Object.values(sets).reduce((count, set) => count + set.bonuses.length, 0),
            'umbrales de bonificación',
        ).toBeGreaterThan(0);

        const issues = setBonusIssues(sets, items);
        expect(issues, `umbrales superiores al tamaño del set:\n${issues.join('\n')}`).toEqual([]);
    });

    it('acepta el umbral igual al número de piezas y detecta el que lo supera', () => {
        const issues = setBonusIssues(
            {
                set_prueba: { bonuses: [{ pieces: 2 }, { pieces: 3 }, { pieces: 4 }] },
            },
            {
                pieza_uno: { setId: 'set_prueba' },
                pieza_dos: { setId: 'set_prueba' },
                pieza_tres: { setId: 'set_prueba' },
            },
        );

        expect(issues).toEqual(['set_prueba.bonuses[2].pieces: 4 > 3']);
    });
});
