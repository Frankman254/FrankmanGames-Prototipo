import { describe, expect, it } from 'vitest';
import enemiesRaw from '../../data/enemies.json' with { type: 'json' };
import itemsRaw from '../../data/rpg/items.json' with { type: 'json' };
import npcsRaw from '../../data/rpg/npcs.json' with { type: 'json' };
import rpgEnemiesRaw from '../../data/rpg/enemies.json' with { type: 'json' };
import questsRaw from '../../data/rpg/quests.json' with { type: 'json' };
import { loadGameData } from '../../src/data';

type ReferenceKind = 'npc' | 'item' | 'enemy';

interface QuestReference {
    questId: string;
    path: string;
    kind: ReferenceKind;
    id: string;
}

interface Catalogs {
    npc: ReadonlySet<string>;
    item: ReadonlySet<string>;
    enemy: ReadonlySet<string>;
    rpgEnemy: ReadonlySet<string>;
}

function asRecord(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};
}

function ids(value: unknown): Set<string> {
    return new Set(Object.keys(asRecord(value)).filter((id) => !id.startsWith('_')));
}

function questReferences(quests: Record<string, unknown>): QuestReference[] {
    const references: QuestReference[] = [];
    const add = (questId: string, path: string, kind: ReferenceKind, id: unknown): void => {
        if (typeof id === 'string') references.push({ questId, path, kind, id });
    };

    for (const [questId, rawQuest] of Object.entries(quests)) {
        if (questId.startsWith('_')) continue;
        const quest = asRecord(rawQuest);
        add(questId, 'giver', 'npc', quest.giver);
        add(questId, 'turnIn', 'npc', quest.turnIn);

        const objectives = Array.isArray(quest.objectives) ? quest.objectives : [];
        objectives.forEach((rawObjective, index) => {
            const objective = asRecord(rawObjective);
            const path = `objectives[${index}]`;
            if (objective.type === 'talk') add(questId, `${path}.npcId`, 'npc', objective.npcId);
            if (objective.type === 'collect') add(questId, `${path}.itemId`, 'item', objective.itemId);
            if (objective.type === 'fish' && Array.isArray(objective.itemIds)) {
                objective.itemIds.forEach((itemId, itemIndex) =>
                    add(questId, `${path}.itemIds[${itemIndex}]`, 'item', itemId),
                );
            }
            if (objective.type === 'kill' && Array.isArray(objective.archetypes)) {
                objective.archetypes.forEach((enemyId, enemyIndex) =>
                    add(questId, `${path}.archetypes[${enemyIndex}]`, 'enemy', enemyId),
                );
            }
        });

        const rewardItems = asRecord(quest.rewards).items;
        if (Array.isArray(rewardItems)) {
            rewardItems.forEach((rawItem, index) =>
                add(questId, `rewards.items[${index}].itemId`, 'item', asRecord(rawItem).itemId),
            );
        }
    }

    return references;
}

function missingReferences(references: QuestReference[], catalogs: Catalogs): string[] {
    return references.flatMap(({ questId, path, kind, id }) => {
        const missing: string[] = [];
        if (!catalogs[kind].has(id)) missing.push(`${questId}.${path}: ${kind} "${id}" ausente`);
        if (kind === 'enemy' && !catalogs.rpgEnemy.has(id)) {
            missing.push(`${questId}.${path}: ficha RPG de enemigo "${id}" ausente`);
        }
        return missing;
    });
}

const catalogs: Catalogs = {
    npc: ids(npcsRaw.npcs),
    item: ids(itemsRaw.items),
    enemy: ids(enemiesRaw.archetypes),
    // REB-16: con las fichas que el contenido hereda al cargar (duendes y comejenes, REB-02).
    rpgEnemy: new Set([...ids(rpgEnemiesRaw.enemies), ...Object.keys(loadGameData().rpg.enemies)]),
};

describe('JL-468: referencias de misiones', () => {
    it('cada PNJ, objeto y enemigo referenciado existe en su catálogo', () => {
        const references = questReferences(questsRaw.quests);

        expect(Object.keys(questsRaw.quests).filter((id) => !id.startsWith('_')).length).toBeGreaterThan(0);
        expect(references.some(({ kind }) => kind === 'npc')).toBe(true);
        expect(references.some(({ kind }) => kind === 'item')).toBe(true);
        expect(references.some(({ kind }) => kind === 'enemy')).toBe(true);
        expect(missingReferences(references, catalogs), 'referencias rotas en quests.json').toEqual([]);
    });

    it('detecta referencias ausentes en dador, entrega, objetivos y recompensas', () => {
        const references = questReferences({
            q_test: {
                giver: 'npc_ausente',
                turnIn: 'npc_ausente',
                objectives: [
                    { type: 'talk', npcId: 'npc_ausente' },
                    { type: 'collect', itemId: 'item_ausente' },
                    { type: 'fish', itemIds: ['item_ausente'] },
                    { type: 'kill', archetypes: ['enemy_ausente'] },
                ],
                rewards: { items: [{ itemId: 'item_ausente' }] },
            },
        });
        const validCatalogs: Catalogs = {
            npc: new Set(['npc_valido']),
            item: new Set(['item_valido']),
            enemy: new Set(['enemy_valido']),
            rpgEnemy: new Set(['enemy_valido']),
        };

        expect(missingReferences(references, validCatalogs)).toEqual([
            'q_test.giver: npc "npc_ausente" ausente',
            'q_test.turnIn: npc "npc_ausente" ausente',
            'q_test.objectives[0].npcId: npc "npc_ausente" ausente',
            'q_test.objectives[1].itemId: item "item_ausente" ausente',
            'q_test.objectives[2].itemIds[0]: item "item_ausente" ausente',
            'q_test.objectives[3].archetypes[0]: enemy "enemy_ausente" ausente',
            'q_test.objectives[3].archetypes[0]: ficha RPG de enemigo "enemy_ausente" ausente',
            'q_test.rewards.items[0].itemId: item "item_ausente" ausente',
        ]);
    });
});
