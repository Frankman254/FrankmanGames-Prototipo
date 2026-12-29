// REVISION-04: dónde viven las criaturas que no salen en ninguna zona del mapa. Puro: sin DOM.
import type { GameData } from '../../data';
import type { DungeonDef } from '../../data/dungeonSchema';
import type { CompendiumPlace } from '../../rpg/compendium';
import { NAVIDAD, navidadHabitat } from '../../world/navidad';

/** Rincones de la isla, mazmorras (de sala y guardianes), misiones y quien la invoca, por arquetipo. */
export function creaturePlaces(
    data: GameData,
    dungeons: Record<string, DungeonDef>,
): (archetype: string) => CompendiumPlace[] {
    const island = navidadHabitat();
    const inDungeon = new Map<string, Set<string>>();
    for (const d of Object.values(dungeons))
        for (const f of d.floors)
            for (const id of [...f.spawns.map((s) => s.archetype), ...(f.guardian ? [f.guardian.archetype] : [])])
                inDungeon.set(id, (inDungeon.get(id) ?? new Set()).add(d.name));
    const { enemies, quests } = data.rpg;
    const inQuest = (id: string): string[] =>
        Object.values(quests)
            .filter((q) => q.objectives.some((o) => o.type === 'kill' && !!o.spawn && o.archetypes?.includes(id)))
            .map((q) => q.name);
    const callers = (id: string): string[] =>
        Object.entries(data.enemies.archetypes)
            .filter(([, a]) => [a.attack, ...a.spells].some((s) => s.summon?.archetype === id))
            .flatMap(([by]) => enemies[by]?.name ?? []);
    return (id) => [
        ...(island.get(id) ?? []).map((name) => ({ name, kind: NAVIDAD.nombre })),
        ...[...(inDungeon.get(id) ?? [])].map((name) => ({ name, kind: 'Mazmorra' })),
        ...inQuest(id).map((name) => ({ name, kind: 'Misión' })),
        ...[...new Set(callers(id))].map((name) => ({ name, kind: 'La invoca' })),
    ];
}

/** Oficios, pesca, cofres de mazmorra y misiones que dan cada objeto. */
export function itemPlaces(
    data: GameData,
    dungeons: Record<string, DungeonDef>,
): (itemId: string) => CompendiumPlace[] {
    const out = new Map<string, CompendiumPlace[]>();
    const add = (itemId: string, name: string, kind: string): void => {
        const list = out.get(itemId) ?? [];
        if (!list.some((p) => p.name === name)) list.push({ name, kind });
        out.set(itemId, list);
    };
    const { professions, fishing, lootTables, quests } = data.rpg;
    for (const n of Object.values(professions.nodes)) add(n.itemId, n.name, 'Se recoge');
    for (const r of Object.values(professions.recipes))
        add(r.output, professions.professions[r.profession]?.name ?? r.profession, 'Se fabrica');
    const addTable = (table: string | null | undefined, name: string, kind: string): void => {
        for (const e of (table && lootTables[table]?.entries) || []) add(e.itemId, name, kind);
    };
    for (const s of Object.values(fishing.spots)) {
        addTable(s.lootTable, s.name, 'Pesca');
        addTable(s.nightLootTable, s.name, 'Pesca de noche');
    }
    for (const d of Object.values(dungeons)) for (const f of d.floors) addTable(f.chestTable, d.name, 'Cofre');
    for (const q of Object.values(quests)) {
        for (const r of q.rewards?.items ?? []) add(r.itemId, q.name, 'Recompensa');
        for (const g of q.grants ?? []) add(g.itemId, q.name, 'Misión');
    }
    return (itemId) => out.get(itemId) ?? [];
}
