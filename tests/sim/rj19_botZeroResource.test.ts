import { describe, expect, it } from 'vitest';
import { PlayerBot } from '../../scripts/balance/bot';
import { buildData, FIELD_CENTER, openField, rawData } from '../../scripts/balance/data';
import { makeSession } from '../../scripts/balance/scenarios';
import { World } from '../../src/sim/world';

const data = buildData(rawData());

describe('RJ-19: bot con cero de recurso', () => {
    it.each(Object.keys(data.rpg.classes))('no lanza hechizos con coste y ataca con el básico (%s)', (classId) => {
        const d = openField(data);
        const session = makeSession(d, classId, 'inicial', 19);
        const world = new World(d, { encounter: false, character: session.character, seed: 19 });
        session.attach(world);
        world.player.pos = { ...FIELD_CENTER };
        world.player.prevPos = { ...FIELD_CENTER };

        const target = world.spawnEnemy('melee', { x: FIELD_CENTER.x + 2, y: FIELD_CENTER.y });
        target.state = 'stagger';
        target.stateTime = -1e9;
        const costlySpells = new Set(
            session.character.spellbook.hotbar.filter((id): id is string => id !== null && world.spell(id).cost > 0),
        );
        expect(costlySpells.size, classId).toBeGreaterThan(0);

        world.player.resource = 0;
        const bot = new PlayerBot(world, session, { dodge: 0, seed: 19, tonicAt: 0 });
        bot.think();

        expect(bot.counters.starved, classId).toBeGreaterThan(0);
        expect(world.player.attackTarget, classId).toBe(target.id);

        world.tick(1 / 60);
        const casts = world.drainEvents().filter((event) => event.type === 'cast');

        expect(
            casts.filter((event) => costlySpells.has(event.ability)),
            classId,
        ).toHaveLength(0);
        expect(
            casts.filter((event) => event.ability === 'basic'),
            classId,
        ).toHaveLength(1);
    });
});
