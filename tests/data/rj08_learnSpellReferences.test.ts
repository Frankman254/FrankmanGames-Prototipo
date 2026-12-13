import { describe, expect, it } from 'vitest';
import classesRaw from '../../data/rpg/classes.json' with { type: 'json' };
import itemsRaw from '../../data/rpg/items.json' with { type: 'json' };
import spellsRaw from '../../data/rpg/spells.json' with { type: 'json' };

function asRecord(value: unknown): Record<string, unknown> | null {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
}

function learnSpellProblems(
    items: Record<string, unknown>,
    spells: Record<string, unknown>,
    classIds: ReadonlySet<string>,
): string[] {
    const spellIds = new Set(Object.keys(spells).filter((id) => !id.startsWith('_')));
    const problems: string[] = [];

    for (const [itemId, rawItem] of Object.entries(items)) {
        if (itemId.startsWith('_')) continue;

        const use = asRecord(asRecord(rawItem)?.use);
        if (use?.kind !== 'learnSpell') continue;

        const spellId = use.spellId;
        if (typeof spellId !== 'string' || !spellIds.has(spellId)) {
            problems.push(`${itemId}: spellId "${String(spellId)}" no existe`);
            continue;
        }

        const classId = asRecord(spells[spellId])?.classId;
        if (classId !== null && (typeof classId !== 'string' || !classIds.has(classId))) {
            problems.push(`${itemId}: classId "${String(classId)}" no es una clase existente ni universal`);
        }
    }

    return problems;
}

describe('RJ-08: referencias de objetos que enseñan hechizos', () => {
    it('cada learnSpell apunta a un hechizo existente de clase o universal', () => {
        const items = itemsRaw.items as Record<string, unknown>;
        const spells = spellsRaw.spells as Record<string, unknown>;
        const classIds = new Set(Object.keys(classesRaw.classes).filter((id) => !id.startsWith('_')));
        const learnSpellItems = Object.entries(items).filter(([, rawItem]) => {
            return asRecord(asRecord(rawItem)?.use)?.kind === 'learnSpell';
        });
        const problems = learnSpellProblems(items, spells, classIds);

        expect(learnSpellItems.length, 'items.json debe contener objetos learnSpell').toBeGreaterThan(0);
        expect(problems, `referencias inválidas en items.json:\n${problems.join('\n')}`).toEqual([]);
    });

    it('detecta hechizos inexistentes y hechizos sin clase válida ni condición universal', () => {
        const problems = learnSpellProblems(
            {
                pergamino_ausente: { use: { kind: 'learnSpell', spellId: 'hechizo_ausente' } },
                pergamino_clase_ausente: { use: { kind: 'learnSpell', spellId: 'hechizo_sin_clase' } },
                pergamino_clase_valida: { use: { kind: 'learnSpell', spellId: 'hechizo_de_clase' } },
                pergamino_universal: { use: { kind: 'learnSpell', spellId: 'hechizo_universal' } },
            },
            {
                hechizo_sin_clase: { classId: 'clase_ausente' },
                hechizo_de_clase: { classId: 'vanguardia' },
                hechizo_universal: { classId: null },
            },
            new Set(['vanguardia']),
        );

        expect(problems).toEqual([
            'pergamino_ausente: spellId "hechizo_ausente" no existe',
            'pergamino_clase_ausente: classId "clase_ausente" no es una clase existente ni universal',
        ]);
    });
});