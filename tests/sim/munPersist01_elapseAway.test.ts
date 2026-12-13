import { describe, expect, it } from 'vitest';
import { World, ELAPSE_AWAY_MAX_SECONDS } from '../../src/sim/world';
import { withOverworldGameData } from '../fixtures/overworld';

/**
 * MUN-PERSIST-01 (creador 2026-12-13): entrar y salir de un interior no reinicia el mundo de fuera.
 * Mientras el jugador no está, corren los relojes de reaparición; nadie revive antes de su tiempo.
 */
const DT = 1 / 60;
const big = withOverworldGameData();

function killFirstGroup(w: World): { ids: number[]; respawnSeconds: number; target: number } {
    const zs = w.population!.zones[0]!;
    const ids = [...zs.groups[0]!.members];
    for (const id of ids) w.enemyActor(w.enemies.get(id)!).takeDamage(1e9);
    w.tick(DT);
    return { ids, respawnSeconds: zs.def.respawnSeconds, target: w.population!.totalTarget };
}

describe('MUN-PERSIST-01: el mundo de fuera sigue mientras el jugador está dentro', () => {
    it('los vivos siguen vivos y en su sitio, y los muertos siguen muertos antes de su tiempo', () => {
        const w = new World(big, { zones: true, seed: 11 });
        const { ids, respawnSeconds, target } = killFirstGroup(w);
        const alive = w.enemies.list.filter((e) => e.state !== 'dead').map((e) => ({ id: e.id, x: e.pos.x, y: e.pos.y }));
        w.dispose();
        w.reopen();
        w.elapseAway(respawnSeconds / 2);
        expect(w.enemies.aliveCount()).toBe(target - ids.length);
        for (const a of alive) {
            const e = w.enemies.get(a.id)!;
            expect(e.state).not.toBe('dead');
            expect(e.pos).toEqual({ x: a.x, y: a.y });
        }
        // Los cadáveres ya se retiraron mientras tanto.
        for (const id of ids) expect(w.enemies.get(id)).toBeUndefined();
    });

    it('el grupo caído vuelve cuando su reloj se cumple estando fuera', () => {
        const w = new World(big, { zones: true, seed: 11 });
        const { ids, respawnSeconds, target } = killFirstGroup(w);
        w.elapseAway(respawnSeconds + 2);
        expect(w.enemies.aliveCount()).toBeGreaterThan(target - ids.length);
        expect(w.enemies.aliveCount()).toBeLessThanOrEqual(target);
    });

    it('el tiempo fuera cuenta igual en un solo trozo que en varios', () => {
        const w = new World(big, { zones: true, seed: 11 });
        const { respawnSeconds } = killFirstGroup(w);
        const half = respawnSeconds / 2 + 1;
        w.elapseAway(half);
        const before = w.enemies.aliveCount();
        w.elapseAway(half);
        expect(w.enemies.aliveCount()).toBeGreaterThan(before);
    });

    it('avanza la hora del día y tiene un tope', () => {
        const w = new World(big, { zones: true, seed: 11 });
        const t0 = w.time;
        w.elapseAway(ELAPSE_AWAY_MAX_SECONDS * 10);
        expect(w.time - t0).toBeCloseTo(ELAPSE_AWAY_MAX_SECONDS, 5);
        w.elapseAway(-5);
        expect(w.time - t0).toBeCloseTo(ELAPSE_AWAY_MAX_SECONDS, 5);
    });

    it('al volver, el jugador aparece en la salida sin órdenes pendientes y el personaje apunta a su cuerpo', () => {
        const w = new World(big, { zones: true, seed: 11 });
        const ch = w.character;
        const inside = new World(big, { seed: 12, encounter: false, interior: true, zones: false, character: ch });
        expect(ch.body).toBe(inside.player);
        w.player.path = [{ x: 1, y: 1 }];
        const exit = { x: w.player.pos.x + 3, y: w.player.pos.y + 1 };
        w.reopen();
        w.placePlayer(exit);
        expect(ch.body).toBe(w.player);
        expect(ch.id).toBe(w.player.id);
        expect(w.player.path).toEqual([]);
        expect(Math.hypot(w.player.pos.x - exit.x, w.player.pos.y - exit.y)).toBeLessThan(2);
    });
});
