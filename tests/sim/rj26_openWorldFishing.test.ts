import { describe, expect, it } from 'vitest';
import { waterCircles, waterDistance } from '../../src/sim/navGrid';
import { World } from '../../src/sim/world';
import { overworld, withOverworldGameData } from '../fixtures/overworld';

const DT = 1 / 60;
const MAX_TICKS = 60 * 60;

describe('RJ-26: pesca en cada punto del mundo abierto', () => {
    const data = withOverworldGameData();
    const openWorld = overworld();
    const spots = Object.values(data.rpg.fishing.spots);

    it('obtiene algo de la tabla de cada punto dentro de 60 s simulados', () => {
        expect(spots.length).toBeGreaterThan(0);

        for (const spot of spots) {
            openWorld.stream.ensure(spot.x - 20, spot.y - 20, spot.x + 20, spot.y + 20);
            const world = new World(data, { encounter: false, seed: 26, timeOfDay: 0.5 });
            const approach = waterCircles(spot)
                .flatMap((circle) =>
                    Array.from({ length: 48 }, (_, index) => {
                        const angle = (index / 48) * Math.PI * 2;
                        const distance = circle.radius + 1;
                        return {
                            x: circle.x + Math.cos(angle) * distance,
                            y: circle.y + Math.sin(angle) * distance,
                        };
                    }),
                )
                .find(
                    (point) =>
                        waterDistance(spot, point) > 0 &&
                        waterDistance(spot, point) <= data.rpg.fishing.rules.castRange &&
                        world.grid.walkable(point),
                );

            expect(approach, `${spot.id}: orilla caminable dentro del alcance`).toBeDefined();
            world.player.pos = { ...approach! };
            world.player.prevPos = { ...approach! };

            const tableId = world.night && spot.nightLootTable ? spot.nightLootTable : spot.lootTable;
            const table = data.rpg.lootTables[tableId];
            expect(table, `${spot.id}: tabla ${tableId}`).toBeDefined();

            let reward: { itemId: string | null; gold: number } | null = null;
            for (let tick = 0; tick < MAX_TICKS && reward === null; tick++) {
                if (!world.fishing) {
                    const shoal = world.shoals?.nearest(spot.id, world.player.pos);
                    if (shoal) {
                        expect(world.commandFish({ x: shoal.x, y: shoal.y }), `${spot.id}: lanzar el sedal`).toBe(true);
                        const cast = world.drainEvents().find((event) => event.type === 'fishCast');
                        expect(cast, `${spot.id}: evento de lanzamiento`).toMatchObject({ spotId: spot.id });
                    }
                }

                world.tick(DT);
                world.drainEvents();
                if (world.fishing?.state !== 'bite') continue;

                expect(world.commandFish(null), `${spot.id}: sacar el pez al picar`).toBe(true);
                const caught = world.drainEvents().find((event) => event.type === 'fishCatch');
                expect(caught, `${spot.id}: evento de captura`).toBeDefined();
                if (caught?.type !== 'fishCatch') continue;

                if (caught.itemId !== null) {
                    expect(
                        table!.entries.some((entry) => entry.itemId === caught.itemId),
                        `${spot.id}: ${caught.itemId} pertenece a ${tableId}`,
                    ).toBe(true);
                }
                if (caught.gold > 0) {
                    expect(table!.gold.chance).toBeGreaterThan(0);
                    expect(caught.gold).toBeGreaterThanOrEqual(table!.gold.min);
                    expect(caught.gold).toBeLessThanOrEqual(table!.gold.max);
                }
                if (caught.itemId !== null || caught.gold > 0) reward = { itemId: caught.itemId, gold: caught.gold };
            }

            expect(reward, `${spot.id}: recompensa en 60 s simulados`).not.toBeNull();
        }
    });
});
