// SRV-03 (creador, 2026-12-24: «revisa si los sistemas de combate están preparados para peleas
// grupales y el juego no se vaya a romper»): mucha gente de todas las clases lanza todo lo que
// sabe contra monstruos de todas las familias, y se revisa el mundo entero mientras tanto.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { FightMode } from '../../src/sim/fights';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import { FIELD_CENTER, openField } from '../../scripts/balance/data';

const DT = 1 / 60;
const data = openField(loadGameData());
const CLASSES = Object.keys(data.rpg.classes);
const FOES = Object.keys(data.enemies.archetypes);

/** Todo número del mundo tiene que ser finito, y nadie puede tener vida negativa ni de más. */
function check(w: World, ids: readonly number[]): void {
    const bad: string[] = [];
    const num = (what: string, ...v: number[]): void => {
        if (!v.every(Number.isFinite)) bad.push(`${what}: ${v.join(', ')}`);
    };
    for (const id of ids) {
        const { player: p, character: c } = w.participant(id)!;
        num(`jugador ${id}`, p.pos.x, p.pos.y, p.facing, c.health, c.resource, c.maxHealth, c.xp, c.gold);
        if (c.health < 0 || c.health > c.maxHealth + 1e-6) bad.push(`vida ${c.health}/${c.maxHealth} de ${id}`);
        if (p.alive !== c.health > 0) bad.push(`jugador ${id}: vivo=${p.alive} con ${c.health} de vida`);
    }
    for (const e of w.enemies.list) {
        num(`${e.def.id} ${e.id}`, e.pos.x, e.pos.y, e.facing, e.health);
        if (e.health < 0) bad.push(`vida ${e.health} de ${e.def.id}`);
    }
    for (const f of w.sharedPlay!.fights.fights.values())
        for (const id of f.enemies) if (!w.enemies.get(id)) bad.push(`pelea ${f.id} con el enemigo ${id}, que ya no existe`);
    expect(bad).toEqual([]);
}

function brawl(mode: FightMode, players: number, level: number, seconds: number, seed: number) {
    const rng = new Rng(seed);
    const w = new World(data, {
        encounter: false,
        seed,
        shared: { maxPlayers: players, fights: mode, shareRadius: 60, leaveRadius: 60 },
    });
    const spot = (r: number) => ({ x: FIELD_CENTER.x + rng.range(-r, r), y: FIELD_CENTER.y + rng.range(-r, r) });
    const ids: number[] = [];
    const enter = (k: number): void => {
        const ch = Character.create(data.rpg, CLASSES[k % CLASSES.length]!, `J${k}`, new Rng(seed + k));
        while (ch.level < level) ch.gainXp(1e7);
        for (const [id, s] of Object.entries(data.rpg.spells))
            if (s.classId === null || s.classId === ch.classDef.id) ch.spellbook.known.set(id, 1);
        ch.restore();
        // Grupos de cuatro.
        ids.push(w.joinPlayer(ch, spot(12), `g${Math.floor(k / 4)}`)!);
    };
    for (let k = 0; k < players; k++) enter(k);
    const used = new Set<string>();
    const events = new Map<string, number>();
    let worst = 0;
    let total = 0;
    let foe = 0;
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) {
        // Siempre hay una horda, y van pasando todas las familias.
        while (w.enemies.aliveCount() < players) w.spawnEnemy(FOES[foe++ % FOES.length]!, spot(14), level);
        const alive = w.enemies.list.filter((e) => e.state !== 'dead');
        if (i % 6 === 0)
            for (const id of ids) {
                const { player: p, character: c } = w.participant(id)!;
                if (!p.alive) {
                    if (rng.chance(0.05)) w.revivePlayer(id, spot(12));
                    continue;
                }
                const target = alive[rng.int(0, alive.length - 1)]!;
                w.as(id, () => {
                    if (rng.chance(0.15)) return w.commandMove(spot(14));
                    if (rng.chance(0.3)) return w.commandAttack(target.id);
                    const spells = [...c.spellbook.known.keys()];
                    const s = spells[rng.int(0, spells.length - 1)]!;
                    c.resource = c.maxResource;
                    if (w.commandCast(s, { point: { ...target.pos }, targetId: target.id }) === null) used.add(s);
                });
            }
        // Gente que se va en mitad de todo y gente que llega.
        if (i % 300 === 299) {
            w.leavePlayer(ids.splice(rng.int(0, ids.length - 1), 1)[0]!);
            enter(players + i);
        }
        const t = performance.now();
        w.tick(DT);
        const ms = performance.now() - t;
        total += ms;
        worst = Math.max(worst, ms);
        for (const e of w.drainEvents()) events.set(e.type, (events.get(e.type) ?? 0) + 1);
        if (i % 30 === 0) check(w, ids);
    }
    check(w, ids);
    return { w, ids, used, events, mean: total / steps, worst };
}

describe('SRV-03: peleas multitudinarias', () => {
    for (const [mode, players, level, seed] of [
        ['bubble', 16, 60, 11],
        ['open', 16, 60, 12],
        ['open', 24, 3, 13],
    ] as const)
        it(`${players} jugadores de nivel ${level}, peleas «${mode}»: nada se rompe`, () => {
            const r = brawl(mode, players, level, 20, seed);
            if (process.env.SRV03_LOG)
                console.log(mode, players, level, `medio ${r.mean.toFixed(2)} ms, peor ${r.worst.toFixed(1)} ms`, r.used.size, Object.fromEntries(r.events));
            expect(r.w.participantIds()).toHaveLength(players);
            expect(r.used.size).toBeGreaterThan(40);
            expect(r.events.get('enemyDeath') ?? 0).toBeGreaterThan(0);
            // Con miles de placajes por segundo (fallo ya visto) esto se dispara.
            expect(r.events.get('lock') ?? 0).toBeLessThan(players * 100);
        }, 60_000);

    it('con la misma semilla sale la misma pelea', () => {
        const sum = (): string => {
            const r = brawl('open', 8, 30, 6, 21);
            return JSON.stringify([
                r.ids.map((id) => [r.w.participant(id)!.player.pos, r.w.participant(id)!.character.health]),
                r.w.enemies.list.map((e) => [e.def.id, e.health]),
            ]);
        };
        expect(sum()).toBe(sum());
    }, 60_000);
});
