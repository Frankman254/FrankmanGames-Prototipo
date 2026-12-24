import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { World } from '../../src/sim/world';
import { dist } from '../../src/core/vec2';

describe('JL-482: separación de perseguidores bajo carga', () => {
    it('no deja solapes mayores de 5 cm en el escenario de 200 perseguidores', () => {
        const world = new World(loadGameData(), { encounter: false });
        world.spawnChasers(200);
        const waypoints = [
            { x: 10, y: 10 },
            { x: 70, y: 10 },
            { x: 70, y: 70 },
            { x: 10, y: 70 },
        ];
        let waypoint = 0;
        for (let i = 0; i < 20 * 60; i++) {
            if (world.player.path.length === 0) world.commandMove(waypoints[waypoint++ % waypoints.length]!);
            world.tick(1 / 60);
        }

        const chasers = world.chasers.list;
        let overlaps = 0;
        for (let i = 0; i < chasers.length; i++) {
            for (let j = i + 1; j < chasers.length; j++) {
                const overlap = chasers[i]!.radius + chasers[j]!.radius - dist(chasers[i]!.pos, chasers[j]!.pos);
                if (overlap > 0.05) overlaps++;
            }
        }
        expect(overlaps).toBe(0);
    });
});