import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import { fillInventory } from '../rpg/helpers';

const DT = 1 / 60;

describe('RJ-33: botín con inventario lleno', () => {
    it('avisa y conserva en el suelo el objeto que no cabe', () => {
        const data = loadGameData();
        const rng = new Rng(1);
        const character = Character.create(data.rpg, 'ember_vanguard', 'Prueba', rng);
        const session = new GameSession(data.rpg, character, rng);
        const world = new World(data, { encounter: false, character, seed: 1 });
        session.attach(world);
        world.player.pos = { x: 10, y: 10 };
        world.player.prevPos = { x: 10, y: 10 };

        const messages: string[] = [];
        session.on((event) => {
            if (event.type === 'message') messages.push(event.text);
        });

        fillInventory(character);
        const item = character.items.create('short_sword', 1);
        expect(character.inventory.capacityFor(item)).toBe(0);

        world.dropLoot({ x: 10, y: 10 }, item);
        const loot = world.loot[0]!;
        world.commandPickup(loot.id);
        world.tick(DT);
        world.drainEvents();

        expect(messages).toEqual(['Límite de peso de la mochila']);
        expect(character.inventory.find(item.uid)).toBeNull();
        expect(world.loot).toHaveLength(1);
        expect(world.loot[0]).toMatchObject({
            id: loot.id,
            item: { uid: item.uid, itemId: 'short_sword', quantity: 1 },
        });
    });
});
