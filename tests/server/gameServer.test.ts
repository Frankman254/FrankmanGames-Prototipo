import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { distSq } from '../../src/core/vec2';
import { Bot } from '../../server/bot';
import { loadServerConfig, type ServerConfig } from '../../server/config';
import { GameServer } from '../../server/gameServer';
import { arenaLand } from '../../server/maps';
import { encodeClient, KIND, PROTOCOL_VERSION, REFUSE } from '../../server/protocol';
import { connectLocal, listenLocal, memoryPair } from '../../server/transport';

const data = loadGameData();

function start(change: (c: ServerConfig) => void = () => {}) {
    const config = loadServerConfig();
    change(config);
    const server = new GameServer(config, () => arenaLand(data), 3);
    const join = (name: string, party = '', fights = false, classId = 'ember_vanguard'): Bot => {
        const p = memoryPair();
        server.accept(p.server);
        return new Bot(p.client, { name, classId, party, fights, seed: name.length, thinkEvery: 0.2 });
    };
    const run = (seconds: number, bots: Bot[] = []): void => {
        for (let i = 0; i < seconds * config.tickHz; i++) {
            for (const b of bots) b.update(1 / config.tickHz);
            server.step();
        }
    };
    return { server, config, join, run };
}

describe('SRV-02 — servidor con varios jugadores', () => {
    it('dos clientes en el mismo mapa se ven, con nombre y clase, y ven moverse al otro', () => {
        const t = start();
        const a = t.join('Ana');
        const b = t.join('Beto', '', false, 'storm_weaver');
        t.run(0.2);
        expect(a.about.get(b.entityId!)).toMatchObject({ kind: KIND.avatar, name: 'Beto', model: 'storm_weaver' });
        const before = { ...b.position! };
        b.send({ type: 'move', seq: 1, x: before.x + 5, y: before.y + 3 });
        t.run(1);
        const seen = a.entities.get(b.entityId!)!;
        expect(Math.hypot(seen.x / 100 - before.x, seen.y / 100 - before.y)).toBeGreaterThan(1);
        const real = t.server.find('Beto')!;
        const pos = real.map.world.participant(real.id)!.player.pos;
        expect(distSq(pos, { x: seen.x / 100, y: seen.y / 100 })).toBeLessThan(0.01);
    });

    it('quien se va desaparece para los demás, y su sitio queda libre', () => {
        const t = start();
        const a = t.join('Ana');
        const b = t.join('Beto');
        t.run(0.2);
        const id = b.entityId!;
        b.conn.close();
        t.run(0.2);
        expect(a.entities.has(id)).toBe(false);
        expect(t.server.clientCount).toBe(1);
        expect(t.server.maps.copies[0]!.players).toBe(1);
    });

    it('un cliente pelea solo con mensajes: pega, mata y cobra', () => {
        const t = start((c) => (c.interestRadius = 200));
        const a = t.join('Ana', '', true);
        const w = t.server.maps.copies[0]!.world;
        const me = w.participant(a.entityId!)!.player.pos;
        const e = w.spawnEnemy(Object.keys(data.enemies.archetypes)[0]!, { x: me.x + 3, y: me.y });
        e.health = 5;
        t.run(6, [a]);
        expect(a.count.hits).toBeGreaterThan(0);
        expect(a.count.kills).toBe(1);
        expect(a.count.xp).toBeGreaterThan(0);
        expect(t.server.find('Ana')!.character.xp).toBeGreaterThan(0);
    });

    it('no deja atacar lo que no ve, lanzar lo que no sabe, repetir una orden ni ir fuera del mapa', () => {
        const t = start();
        const a = t.join('Ana');
        t.run(0.2);
        const p = a.position!;
        const bad = [
            { type: 'attack', seq: 1, targetId: 999_999 },
            { type: 'attack', seq: 2, targetId: a.entityId! },
            { type: 'cast', seq: 3, spellId: 'no_existe', targetId: null, ...p },
            { type: 'cast', seq: 4, spellId: '__proto__', targetId: null, ...p },
            { type: 'move', seq: 5, x: -50, y: p.y },
            { type: 'move', seq: 6, x: p.x + 1e6, y: p.y },
        ] as const;
        for (const m of bad) a.send(m);
        expect(a.rejects).toBe(bad.length);
        a.send({ type: 'move', seq: 10, x: p.x + 1, y: p.y });
        a.send({ type: 'move', seq: 10, x: p.x + 2, y: p.y });
        expect(a.rejects).toBe(bad.length + 1);
    });

    it('frena a quien manda demasiadas órdenes y corta a quien solo manda basura', () => {
        const t = start();
        const a = t.join('Ana');
        t.run(0.2);
        const p = a.position!;
        for (let s = 1; s <= 30; s++) a.send({ type: 'move', seq: s, x: p.x + (s % 3), y: p.y });
        expect(a.rejects).toBe(30 - t.config.limits.burst);
        for (let i = 0; i < t.config.limits.badMessages; i++) a.conn.send(new Uint8Array([0x7f, i]));
        expect(t.server.clientCount).toBe(0);
    });

    it('no entra una versión distinta, una clase inventada ni un quinto en el grupo', () => {
        const t = start();
        const old = memoryPair();
        t.server.accept(old.server);
        let first: Uint8Array | null = null;
        old.client.onMessage((b) => (first ??= b));
        old.client.send(
            encodeClient({ type: 'hello', version: PROTOCOL_VERSION - 1, name: 'V', classId: 'ember_vanguard', party: '' }),
        );
        expect(first![1]).toBe(REFUSE.version);
        expect(t.join('Mala', '', false, 'constructor').refused).toBe(REFUSE.invalid);
        for (let i = 0; i < 4; i++) expect(t.join(`M${i}`, 'g').refused).toBeNull();
        expect(t.join('M5', 'g').refused).toBe(REFUSE.full);
    });

    it('un jugador caído vuelve solo a los segundos fijados', () => {
        const t = start((c) => (c.respawnSeconds = 2));
        const a = t.join('Ana');
        t.run(0.2);
        const { map, id, character } = t.server.find('Ana')!;
        character.takeDamage(1e9);
        t.run(1);
        expect(map.world.participant(id)!.player.alive).toBe(false);
        t.run(2);
        expect(map.world.participant(id)!.player.alive).toBe(true);
        expect(character.health).toBeGreaterThan(0);
        expect(a.count.deaths).toBe(1);
    });
});

describe('SRV-03 — copias del mapa cuando hay mucha gente', () => {
    const small = (c: ServerConfig): void => {
        c.map = { comfortPlayers: 2, maxPlayers: 3, maxCopies: 2, emptySeconds: 5 };
    };

    it('abre otra copia al llenarse, y quien está en una no ve a la otra', () => {
        const t = start(small);
        const bots = ['a', 'bb', 'ccc'].map((n) => t.join(n));
        t.run(0.2);
        expect(bots.map((b) => b.mapId)).toEqual([1, 1, 2]);
        expect(bots[0]!.entities.has(bots[1]!.entityId!)).toBe(true);
        expect([...bots[2]!.about.values()].filter((e) => e.kind === KIND.avatar).map((e) => e.name)).toEqual(['ccc']);
    });

    it('un amigo entra con su grupo aunque la copia ya no esté cómoda', () => {
        const t = start(small);
        t.join('a', 'g');
        t.join('bb');
        expect(t.join('ccc', 'g').mapId).toBe(1);
        expect(t.join('dddd').mapId).toBe(2);
    });

    it('con todo lleno no entra nadie más, y nadie se cae', () => {
        const t = start(small);
        const bots = Array.from({ length: 7 }, (_, i) => t.join('x'.repeat(i + 1)));
        expect(bots.filter((b) => b.refused === REFUSE.full)).toHaveLength(1);
        expect(t.server.maps.copies.map((c) => c.players)).toEqual([3, 3]);
    });

    it('la copia vacía se cierra al rato; la primera, nunca', () => {
        const t = start(small);
        const bots = ['a', 'bb', 'ccc'].map((n) => t.join(n));
        for (const b of bots) b.conn.close();
        t.run(4);
        expect(t.server.maps.copies).toHaveLength(2);
        t.run(2);
        expect(t.server.maps.copies.map((c) => c.id)).toEqual([1]);
    });
});

describe('SRV-04 — por WebSocket real en 127.0.0.1', () => {
    it('dos clientes entran y se ven', async () => {
        const t = start();
        const listener = await listenLocal(0, (c) => t.server.accept(c));
        try {
            const mk = async (name: string): Promise<Bot> =>
                new Bot(await connectLocal(listener.port), { name, classId: 'ember_vanguard', seed: 1 });
            const a = await mk('Ana');
            const b = await mk('Beto');
            const until = Date.now() + 5000;
            while (Date.now() < until && !(b.entityId !== null && a.entities.has(b.entityId))) {
                t.server.step();
                await new Promise((r) => setTimeout(r, 4));
            }
            expect(a.entities.has(b.entityId!)).toBe(true);
            a.conn.close();
            b.conn.close();
        } finally {
            await listener.close();
        }
    });
});
