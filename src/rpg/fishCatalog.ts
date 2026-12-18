// PN1-19 (creador, 2026-12-15): los pescados son recursos y cada pez sale a su
// nivel. El nivel de un pez es el `level` de su objeto (`items.json`, kind
// `fish`). Puro: lo usan la pesca (`src/sim/fishing.ts`) y la ventana de oficios.
import type { ContentDb, LootTableDef } from './contracts';
import type { FishingSpotDef } from './content';

export interface FishCatalogEntry {
    itemId: string;
    name: string;
    level: number;
    /** Estanques donde pica (nombre visible). */
    spots: string[];
    /** Pica de día y de noche, o solo de noche. */
    time: 'always' | 'night';
}

/** ¿Es un pez (y no basura o un premio que sale del agua)? */
export function isFish(content: Pick<ContentDb, 'items'>, itemId: string): boolean {
    return content.items[itemId]?.kind === 'fish';
}

/**
 * La tabla de pesca sin los peces de nivel superior al del pescador. Lo demás
 * (basura, monedas, premios raros) se queda como estaba.
 */
export function fishTableForLevel(
    content: Pick<ContentDb, 'items'>,
    table: LootTableDef,
    fisherLevel: number,
): LootTableDef {
    const entries = table.entries.filter(
        (e) => !isFish(content, e.itemId) || (content.items[e.itemId]?.level ?? 1) <= fisherLevel,
    );
    return entries.length === table.entries.length ? table : { ...table, entries };
}

/** Todos los peces de los estanques, ordenados por nivel y nombre. */
export function fishCatalog(
    content: Pick<ContentDb, 'items' | 'lootTables'>,
    spots: Readonly<Record<string, FishingSpotDef>>,
): FishCatalogEntry[] {
    const byId = new Map<string, { day: boolean; night: boolean; spots: Set<string> }>();
    const add = (tableId: string | null | undefined, spot: string, when: 'day' | 'night'): void => {
        const table = tableId ? content.lootTables[tableId] : undefined;
        for (const e of table?.entries ?? []) {
            if (!isFish(content, e.itemId) || e.weight <= 0) continue;
            const f = byId.get(e.itemId) ?? { day: false, night: false, spots: new Set<string>() };
            f[when] = true;
            f.spots.add(spot);
            byId.set(e.itemId, f);
        }
    };
    for (const s of Object.values(spots)) {
        add(s.lootTable, s.name, 'day');
        add(s.nightLootTable ?? s.lootTable, s.name, 'night');
    }
    return [...byId]
        .map(([itemId, f]) => {
            const it = content.items[itemId]!;
            return {
                itemId,
                name: it.name,
                level: it.level,
                spots: [...f.spots].sort((a, b) => a.localeCompare(b, 'es')),
                time: f.day ? ('always' as const) : ('night' as const),
            };
        })
        .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
}
