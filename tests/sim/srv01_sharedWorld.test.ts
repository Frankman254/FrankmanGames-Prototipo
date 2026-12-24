// SRV-01 y SRV-02 (creador, 2026-12-24): varios jugadores en un mismo mapa, peleas separadas y
// reparto de premios. Semillas fijas.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { FightMode } from '../../src/sim/fights';
import { Rng } from '../../src/core/rng';
import { splitXp, xpFractions } from '../../src/sim/sharing';
import type { GameEvent } from '../../src/sim/events';
import { World, type Aim } from '../../src/sim/world';
import { prepareSpells } from '../levels';
import { FIELD_CENTER, openField } from '../../scripts/balance/data';

const DT = 1 / 60;
const data = openField(loadGameData());
const hero = (k: number, cls = 'ember_vanguard'): Character => Character.create(data.rpg, cls, `J${k}`, new Rng(50 + k));
const at = (dx: number, dy = 0) => ({ x: FIELD_CENTER.x + dx, y: FIELD_CENTER.y + dy });

function map(fights: FightMode = 'bubble', maxPlayers = 8): World {
    return new World(data, {
        encounter: false,
        seed: 5,
        shared: { maxPlayers, fights, shareRadius: 60, leaveRadius: 60 },
    });
}
const run = (w: World, seconds: number, each?: () => void): GameEvent[] => {
    const out: GameEvent[] = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) {
        each?.();
        w.tick(DT);
        out.push(...w.drainEvents());
    }
    return out;
};
const hit = (w: World, id: number, enemy: number): void => {
    const e = w.enemies.get(enemy);
    if (!e || e.state === 'dead') return;
    const aim: Aim = { point: { ...e.pos }, targetId: enemy };
    w.as(id, () => w.commandAttack(aim.targetId!));
};

describe('SRV-01: mapa compartido', () => {
    it('entran hasta el máximo, se ven, y salir deja el hueco libre', () => {
        const w = map('bubble', 2);
        const a = w.joinPlayer(hero(1), at(0))!;
        const b = w.joinPlayer(hero(2), at(3))!;
        expect(w.joinPlayer(hero(3), at(5))).toBeNull();
        expect(w.participantIds()).toEqual([a, b]);
        w.leavePlayer(a);
        expect(w.participantIds()).toEqual([b]);
        expect(w.joinPlayer(hero(3), at(5))).not.toBeNull();
        run(w, 1);
        expect(w.outcome).toBe('playing');
    });

    it('fuera de un mapa compartido no se puede entrar', () => {
        const w = new World(data, { encounter: false, seed: 1 });
        expect(() => w.joinPlayer(hero(1), at(0))).toThrow(/compartido/);
    });

    it('cada uno cae y vuelve por su cuenta; el mundo sigue', () => {
        const w = map();
        const a = w.joinPlayer(hero(1), at(0))!;
        const b = w.joinPlayer(hero(2), at(20))!;
        w.participant(a)!.character.takeDamage(1e9);
        const ev = run(w, 0.5);
        expect(ev.filter((e) => e.type === 'playerDeath').map((e) => e.actor)).toEqual([a]);
        expect(w.outcome).toBe('playing');
        expect(w.participant(b)!.player.alive).toBe(true);
        expect(w.revivePlayer(a, at(1))).toBe(true);
        run(w, 0.2);
        expect(w.participant(a)!.player.alive).toBe(true);
        expect(w.participant(a)!.character.health).toBe(w.participant(a)!.character.maxHealth);
    });

    it('irse a mitad de una pelea no rompe nada', () => {
        const w = map();
        const a = w.joinPlayer(hero(1, 'storm_weaver'), at(0))!;
        const b = w.joinPlayer(hero(2, 'mangrove_hunter'), at(2), null)!;
        for (let i = 0; i < 6; i++) w.spawnEnemy(i % 2 ? 'ranged' : 'melee', at(6 + i, i));
        const foes = w.enemies.list.map((e) => e.id);
        run(w, 3, () => {
            hit(w, a, foes[0]!);
            hit(w, b, foes[1]!);
        });
        w.leavePlayer(a);
        run(w, 3, () => hit(w, b, foes[1]!));
        for (const e of w.enemies.list) expect(e.targetId).not.toBe(a);
        w.leavePlayer(b);
        run(w, 3);
        expect(w.participantIds()).toEqual([]);
        expect(w.sharedPlay!.fights.fights.size).toBe(0);
    });
});

describe('SRV-02: peleas separadas', () => {
    const duel = (mode: FightMode, party: string | null) => {
        const w = map(mode);
        const a = w.joinPlayer(hero(1), at(0), party)!;
        const b = w.joinPlayer(hero(2), at(0, 3), party)!;
        const e = w.spawnEnemy('melee', at(3));
        const foe = w.enemies.list[w.enemies.list.length - 1]!;
        void e;
        w.enemyActor(foe).takeDamage(0);
        run(w, 1.5, () => hit(w, a, foe.id));
        const mid = foe.health;
        return { w, a, b, foe, mid };
    };

    it('un extraño no puede dañar al enemigo de otro ni recibir sus golpes', () => {
        const { w, a, b, foe } = duel('bubble', null);
        expect(w.sharedPlay!.fights.fightOfEnemy(foe.id)!.members.has(a)).toBe(true);
        const ev = run(w, 3, () => hit(w, b, foe.id));
        expect(w.sharedPlay!.fights.fightOfPlayer(b)).toBeUndefined();
        expect(ev.some((x) => x.type === 'damage' && x.targetId === b)).toBe(false);
        expect(ev.some((x) => x.type === 'damage' && x.targetId === foe.id && x.actor === b)).toBe(false);
    });

    it('alguien del mismo grupo entra al pegar', () => {
        const { w, a, b, foe } = duel('bubble', 'g1');
        if (foe.state !== 'dead') run(w, 1.5, () => hit(w, b, foe.id));
        const f = w.sharedPlay!.fights.fightOfEnemy(foe.id);
        expect(foe.state === 'dead' || (f!.members.has(a) && f!.members.has(b))).toBe(true);
    });

    it('el enemigo de otra pelea no placa a quien pasa a su lado', () => {
        const { w, b, foe } = duel('bubble', null);
        const p = w.participant(b)!.player;
        let locks = 0;
        for (let i = 0; i < 120 && foe.state !== 'dead'; i++) {
            foe.health = 1e6;
            p.pos = { x: foe.pos.x + 1, y: foe.pos.y };
            w.as(b, () => w.commandMove({ x: foe.pos.x + 8, y: foe.pos.y }));
            w.tick(DT);
            locks += w.drainEvents().filter((e) => e.type === 'lock' && (e.targetId === b || e.sourceId === b)).length;
        }
        expect(locks).toBe(0);
    });

    it('en modo abierto entra cualquiera', () => {
        const { w, b, foe } = duel('open', null);
        const before = foe.health;
        if (foe.state !== 'dead') {
            run(w, 2, () => hit(w, b, foe.id));
            expect(foe.health).toBeLessThan(before);
        }
    });
});

describe('SRV-02: fuego amigo en un mapa compartido', () => {
    /** `static_field` y `glacial_lance` sobre un compañero y un desconocido, pegados al que lanza. */
    const burst = (spell: string): { caster: number; mate: number; stranger: number } => {
        const w = map();
        const mage = hero(1, 'storm_weaver');
        prepareSpells(mage, spell);
        const a = w.joinPlayer(mage, at(0), 'g')!;
        const mate = w.joinPlayer(hero(2), at(2), 'g')!;
        const stranger = w.joinPlayer(hero(3), at(2, 1.2))!;
        w.as(a, () => w.commandCast(spell, { point: at(2, 0.6), targetId: null }));
        const ev = run(w, 4);
        const hits = (id: number) => ev.filter((e) => e.type === 'damage' && e.targetId === id).length;
        return { caster: hits(a), mate: hits(mate), stranger: hits(stranger) };
    };

    for (const spell of ['static_field', 'glacial_lance'])
        it(`${spell}: alcanza al del grupo; ni al desconocido ni a quien lo lanza`, () => {
            const r = burst(spell);
            expect(r.mate).toBeGreaterThan(0);
            expect(r.stranger).toBe(0);
            expect(r.caster).toBe(0);
        });
});

describe('SRV-01: reparto', () => {
    it('la suma nunca pasa de la XP del monstruo', () => {
        const rules = data.rpg.spoils;
        for (const damages of [[100], [90, 10], [98, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1]]) {
            const parts = new Map(damages.map((d, i) => [i, { damage: d, healing: 0, time: 0 }]));
            const { xp } = xpFractions(parts, rules);
            const total = [...splitXp(37, xp).values()].reduce((n, x) => n + x, 0);
            expect(total).toBeLessThanOrEqual(37);
            expect(total).toBe(37);
        }
    });

    it('cobra quien ayudó, el botín es suyo y solo suyo, y quien mira no cobra', () => {
        const w = map();
        const ids = [w.joinPlayer(hero(1), at(0), 'g')!, w.joinPlayer(hero(2), at(1, 2), 'g')!];
        const watcher = w.joinPlayer(hero(3), at(2, -5))!;
        for (let i = 0; i < 6; i++) w.spawnEnemy('melee', at(4 + i));
        const foes = w.enemies.list.map((e) => e.id);
        const ev = run(w, 40, () => {
            for (const id of ids) {
                w.participant(id)!.character.restore();
                const t = foes.find((f) => (w.enemies.get(f)?.state ?? 'dead') !== 'dead');
                if (t !== undefined) hit(w, id, t);
            }
        });
        const xp = ev.filter((e) => e.type === 'xp');
        expect(xp.length).toBeGreaterThan(0);
        expect(new Set(xp.map((e) => e.actor))).toEqual(new Set(ids));
        expect(w.participant(watcher)!.character.xp).toBe(0);
        for (const l of w.loot) expect(ids).toContain(l.ownerId);
    });
});
