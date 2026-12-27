import { describe, expect, it } from 'vitest';
import { Residents } from '../../src/world/residents';

describe('criaturas fijas de un mapa aparte', () => {
    it('vuelve a su sitio pasado el tiempo y sólo si el jugador no está encima', () => {
        let next = 0;
        const alive = new Set<number>();
        let far = 3;
        const spawned: string[] = [];
        const r = new Residents([{ archetype: 'a', at: { x: 1, y: 2 }, level: 3, respawn: 10 }], {
            spawn: (a) => {
                spawned.push(a);
                alive.add(++next);
                return next;
            },
            alive: (id) => alive.has(id),
            playerDistance: () => far,
        });
        expect(spawned).toHaveLength(1);
        r.update(100);
        expect(spawned).toHaveLength(1);
        alive.clear();
        r.update(9);
        r.update(2);
        expect(spawned).toHaveLength(1);
        far = 20;
        r.update(0.1);
        expect(spawned).toHaveLength(2);
    });
});
