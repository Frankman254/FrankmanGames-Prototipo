// BAL-RECURSO: un enemigo que muere al resolver su propio golpe (espinas,
// reflejo) se queda muerto. Antes pasaba a 'attack' con 0 de vida y, como
// `takeDamage` ignora a los que no están vivos, ya no se le podía matar.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { EnemySystem, type EnemyContext } from '../../src/sim/enemies';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';

describe('enemigo muerto por su propio golpe', () => {
    it('no vuelve a atacar ni a perseguir', () => {
        const data = loadGameData();
        const w = new World(data, { encounter: false });
        const sys = new EnemySystem(data.enemies);
        const player = { id: 0, pos: { x: 10, y: 10 }, radius: 0.4, alive: true, hidden: false };
        let hits = 0;
        const ctx: EnemyContext = {
            grid: w.grid,
            pathfinder: w.pathfinder,
            rng: new Rng(1),
            player,
            hitPlayer: (src) => {
                hits++;
                sys.damage(src, src.health, () => {}); // espinas que lo matan
            },
            launchHoming: () => {},
            newId: () => 99,
            emit: () => {},
        };
        const e = sys.spawn(1, 'melee', { x: 11, y: 10 });
        for (let i = 0; i < 60 * 10; i++) sys.tick(1 / 60, ctx);
        expect(hits).toBe(1);
        expect(e.health).toBe(0);
        expect(e.state).toBe('dead');
    });
});
