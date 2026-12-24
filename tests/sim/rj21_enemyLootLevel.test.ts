import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';

const DT = 1 / 60;

describe('RJ-21: nivel de objetos del botín enemigo', () => {
    it('un enemigo de nivel 100 no suelta objetos de nivel superior', () => {
        const data = loadGameData();
        const rng = new Rng(21);
        const character = Character.create(data.rpg, 'ember_vanguard', 'Prueba', rng);
        const world = new World(data, { encounter: false, character, seed: 21 });
        world.content.spoils.lootMode = 'ground';
        world.player.pos = { x: 10, y: 10 };
        world.player.prevPos = { x: 10, y: 10 };

        const tableId = world.content.enemies['ancon_driver']!.lootTable;
        expect(tableId).not.toBeNull();
        const table = world.content.lootTables[tableId!];
        expect(table).toBeDefined();
        const possibleEntries = [...table!.entries];
        expect(possibleEntries.length).toBeGreaterThan(0);

        for (const entry of possibleEntries) {
            table!.rolls = 1;
            table!.chance = 1;
            table!.gold.chance = 0;
            table!.entries = [entry];

            const enemy = world.spawnEnemy('ancon_driver', { x: 30, y: 30 }, 100);
            expect(world.enemyActor(enemy).level).toBe(100);
            const previousLootCount = world.loot.length;
            world.enemies.damage(enemy, enemy.health, () => {});
            world.tick(DT);

            const droppedItems = world.loot.slice(previousLootCount).flatMap((drop) => (drop.item ? [drop.item] : []));
            expect(droppedItems.length).toBeGreaterThan(0);
            for (const item of droppedItems) {
                expect(item.itemId).toBe(entry.itemId);
                expect(world.content.items[item.itemId]!.level).toBeLessThanOrEqual(enemy.level);
            }
            world.drainEvents();
        }
    });
});
