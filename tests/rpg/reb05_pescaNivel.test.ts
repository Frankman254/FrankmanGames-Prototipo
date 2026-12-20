// REB-05 (atasco del bot): desde PN1-19 un pez por encima del nivel de Pescador no pica.
// «La apuesta de la anguila» pedía una anguila de tormenta (nivel 4) sin decirlo, y se quedaba
// sin poder cumplir. Toda misión de pescar un pez concreto tiene que nombrar el nivel que pide.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { fishTableForLevel } from '../../src/rpg/fishCatalog';

const data = loadGameData();
const { quests, items, lootTables } = data.rpg as unknown as {
    quests: Record<string, { objectives: Array<{ type: string; itemIds?: string[]; text?: string }> }>;
    items: Record<string, { kind?: string; level?: number }>;
    lootTables: Record<string, { entries: Array<{ itemId: string }> }>;
};

describe('misiones de pesca y nivel de Pescador (PN1-19)', () => {
    const casos = Object.entries(quests).flatMap(([id, q]) =>
        q.objectives
            .filter((o) => o.type === 'fish' && o.itemIds?.length)
            .flatMap((o) => o.itemIds!.map((fish) => ({ id, fish, text: o.text ?? '', level: items[fish]?.level ?? 1 }))),
    );

    it('hay al menos una (la anguila)', () => {
        expect(casos.some((c) => c.id === 's_igu_anguila' && c.fish === 'fish_storm_eel')).toBe(true);
    });

    it('si el pez pide más de nivel 1, el objetivo dice «Pescador de nivel N»', () => {
        for (const c of casos.filter((x) => x.level > 1)) {
            expect(c.text, `${c.id}: ${c.fish}`).toContain(`Pescador de nivel ${c.level}`);
        }
    });

    it('la anguila no sale por debajo de ese nivel y sí a partir de él', () => {
        const table = lootTables['fishing_meadow']!;
        const has = (lvl: number) =>
            fishTableForLevel(data.rpg as never, table as never, lvl).entries.some((e) => e.itemId === 'fish_storm_eel');
        expect(has(3)).toBe(false);
        expect(has(4)).toBe(true);
    });
});
