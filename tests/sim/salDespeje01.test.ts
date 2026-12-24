import { describe, expect, it } from 'vitest';
import { World } from '../../src/sim/world';
import type { Vec2 } from '../../src/core/vec2';
import { withOverworldGameData } from '../fixtures/overworld';

// SAL-DESPEJE-01 (creador, 2026-12-21, «Despejar la salida»): al salir de un interior,
// los grupos que no pelean junto a la salida se retiran y vuelven a nacer lejos.
const big = withOverworldGameData();
const minD = big.zones.minSpawnDistance;
const d = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

function groupsNear(w: World, at: Vec2): number[][] {
    return w.population!.zones.flatMap((z) =>
        z.groups.filter((g) => d(g.anchor, at) < minD).map((g) => [...g.members]),
    );
}

describe('SAL-DESPEJE-01: salida de un interior despejada', () => {
    it('retira los grupos quietos cerca de la salida y deja los lejanos', () => {
        const w = new World(big, { zones: true, seed: 7 });
        const pop = w.population!;
        const exit = { ...pop.zones[0]!.groups[0]!.anchor };
        w.placePlayer(exit);
        const near = groupsNear(w, w.player.pos);
        expect(near.length).toBeGreaterThan(0);
        const far = w.enemies.list.filter((e) => !near.flat().includes(e.id)).map((e) => e.id);

        expect(pop.clearAround(w.player.pos)).toBe(near.length);
        for (const id of near.flat()) expect(w.enemies.get(id)).toBeUndefined();
        for (const id of far) expect(w.enemies.get(id)).toBeDefined();
        expect(groupsNear(w, w.player.pos)).toEqual([]);
    });

    it('los retirados vuelven a nacer, siempre lejos de la salida', () => {
        const w = new World(big, { zones: true, seed: 7 });
        const pop = w.population!;
        const target = pop.totalTarget;
        w.placePlayer({ ...pop.zones[0]!.groups[0]!.anchor });
        const removed = groupsNear(w, w.player.pos).flat().length;
        pop.clearAround(w.player.pos);
        expect(w.enemies.aliveCount()).toBe(target - removed);
        for (let t = 0; t < 3; t += 1 / 60) {
            w.player.invulnerable = 1;
            w.tick(1 / 60);
        }
        expect(w.enemies.aliveCount()).toBeGreaterThan(target - removed);
        expect(groupsNear(w, w.player.pos)).toEqual([]);
    });

    it('no retira un grupo que ya pelea', () => {
        const w = new World(big, { zones: true, seed: 7 });
        const pop = w.population!;
        const group = pop.zones[0]!.groups[0]!;
        w.placePlayer({ ...group.anchor });
        const fighter = w.enemies.get(group.members[0]!)!;
        fighter.state = 'pursue';
        pop.clearAround(w.player.pos);
        for (const id of group.members) expect(w.enemies.get(id)).toBeDefined();
        expect(pop.zones[0]!.groups).toContain(group);
    });
});
