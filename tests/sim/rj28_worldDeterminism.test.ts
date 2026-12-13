import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import type { Actor } from '../../src/rpg/actor';
import type { GameEvent } from '../../src/sim/events';
import { World } from '../../src/sim/world';

const SEED = 28;
const DT = 1 / 60;
const TICKS = 600;

function actorState(actor: Actor) {
    return {
        id: actor.id,
        health: actor.health,
        maxHealth: actor.maxHealth,
        level: actor.level,
        stats: actor.stats.lines(),
        statuses: actor.statuses.list.map((status) => ({
            id: status.def.id,
            remaining: status.remaining,
            duration: status.duration,
            stacks: status.stacks,
            tickTimer: status.tickTimer,
            shield: status.shield,
            sharePercent: status.sharePercent,
        })),
    };
}

function simulate() {
    const world = new World(loadGameData(), { seed: SEED });
    const targetIds = [world.enemies.list[0]!.id, world.enemies.list.at(-1)!.id];
    const orders: [number, (world: World) => void][] = [
        [0, (w) => w.commandMove({ x: 24, y: 16 })],
        [120, (w) => w.commandAttack(targetIds[0]!)],
        [240, (w) => w.commandMove({ x: 34, y: 26 })],
        [360, (w) => w.commandAttack(targetIds[1]!)],
        [480, (w) => w.commandMove({ x: 18, y: 16 })],
    ];
    const events: GameEvent[] = [];
    let orderIndex = 0;

    for (let tick = 0; tick < TICKS; tick++) {
        if (orders[orderIndex]?.[0] === tick) orders[orderIndex++]![1](world);
        world.tick(DT);
        events.push(...world.drainEvents());
    }

    return {
        tickCount: world.tickCount,
        time: world.time,
        timeOfDay: world.timeOfDay,
        outcome: world.outcome,
        endTime: world.endTime,
        player: { ...world.player },
        character: {
            ...actorState(world.character),
            level: world.character.level,
            xp: world.character.xp,
            gold: world.character.gold,
            allocated: { ...world.character.allocated },
            inventory: world.character.inventory.slots,
            equipment: world.character.equipment.slots,
            hotbar: world.character.spellbook.hotbar,
        },
        enemies: world.enemies.list.map((enemy) => ({ ...enemy, def: enemy.def.id })),
        enemyActors: [...world.enemyActors.values()].map((actor) => ({
            ...actorState(actor),
            rewarded: actor.rewarded,
        })),
        pets: world.pets.map((pet) => ({
            ...actorState(pet),
            pos: pet.pos,
            prevPos: pet.prevPos,
            facing: pet.facing,
            path: pet.path,
            ttl: pet.ttl,
            attackCooldown: pet.attackCooldown,
            auraTimer: pet.auraTimer,
        })),
        loot: world.loot,
        missiles: world.missiles,
        traps: world.traps,
        shoals: world.shoals?.list,
        gatheringNodes: world.gatherField?.nodes,
        weather: world.data.zones.zones.map((zone) => ({
            zoneId: zone.id,
            state: world.weather?.at(zone.id),
        })),
        events,
        nextRandomValue: world.rng.next(),
    };
}

describe('RJ-28: determinismo general de World', () => {
    it('repite el mismo estado tras 600 ticks con la misma semilla y órdenes', () => {
        const first = simulate();
        const second = simulate();

        expect(first.tickCount).toBe(TICKS);
        expect(first.events.some((event) => event.type === 'damage' || event.type === 'telegraph')).toBe(true);
        expect(first).toEqual(second);
    });
});
