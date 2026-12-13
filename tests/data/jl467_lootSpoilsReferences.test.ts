import { describe, expect, it } from 'vitest';
import { rpgRawFiles } from '../../src/data';

type ItemReference = { path: string; itemId: string };

function itemReferences(value: unknown, path = ''): ItemReference[] {
    if (Array.isArray(value)) return value.flatMap((entry, index) => itemReferences(entry, `${path}[${index}]`));
    if (value === null || typeof value !== 'object') return [];

    return Object.entries(value).flatMap(([key, entry]) => {
        const entryPath = path ? `${path}.${key}` : key;
        const direct =
            key === 'itemId' && typeof entry === 'string'
                ? [{ path: entryPath, itemId: entry }]
                : key === 'itemIds' && Array.isArray(entry)
                  ? entry.flatMap((itemId, index) =>
                        typeof itemId === 'string' ? [{ path: `${entryPath}[${index}]`, itemId }] : [],
                    )
                  : [];
        return [...direct, ...itemReferences(entry, entryPath)];
    });
}

function missingItemReferences(sources: { name: string; data: unknown }[], itemIds: ReadonlySet<string>): string[] {
    return sources.flatMap(({ name, data }) =>
        itemReferences(data)
            .filter(({ itemId }) => !itemIds.has(itemId))
            .map(({ path, itemId }) => `${name}:${path} → ${itemId}`),
    );
}

describe('JL-467: referencias de objetos en loot y spoils', () => {
    it('cada referencia de loot.json y spoils.json apunta a un objeto existente', () => {
        const raw = rpgRawFiles();
        const items = (raw.items as { items: Record<string, unknown> }).items;
        const tables = (raw.loot as { tables: Record<string, unknown> }).tables;
        const itemIds = new Set(Object.keys(items).filter((id) => !id.startsWith('_')));
        const sources = [
            { name: 'loot.json', data: raw.loot },
            { name: 'spoils.json', data: raw.spoils },
        ];

        expect(Object.keys(tables), 'no se encontraron tablas de botín').not.toHaveLength(0);
        expect(itemReferences(raw.loot), 'no se encontraron referencias de objetos en loot.json').not.toHaveLength(0);
        expect(missingItemReferences(sources, itemIds)).toEqual([]);
    });

    it('detecta referencias rotas tanto en itemId como en itemIds', () => {
        const sources = [
            {
                name: 'loot.json',
                data: { tables: { lobo: { entries: [{ itemId: 'objeto_ausente' }] } } },
            },
            { name: 'spoils.json', data: { rewards: { itemIds: ['otro_ausente'] } } },
        ];

        expect(missingItemReferences(sources, new Set(['objeto_existente']))).toEqual([
            'loot.json:tables.lobo.entries[0].itemId → objeto_ausente',
            'spoils.json:rewards.itemIds[0] → otro_ausente',
        ]);
    });
});
