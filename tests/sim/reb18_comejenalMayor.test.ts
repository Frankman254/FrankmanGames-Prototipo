// REB-18 · El Comejenal mayor: cada fase suma un ataque avisado (`minPhase`), no es un saco de vida.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { loadWorldData } from '../../src/data/worldData';
import { bossIsImmune, COMEJENAL_MAYOR_BOSS, COMEJENAL_MAYOR_LAIR, createBossState, updateBoss } from '../../src/sim/bossPhases';
import type { Enemy } from '../../src/sim/enemies';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import { buildOverworld, withOverworldZone } from '../../src/world/overworld';

const DT = 1 / 60;
const BOSS = { x: 10, y: 10 };

function arena(): World {
    const data = loadGameData();
    const character = Character.create(data.rpg, 'mangrove_hunter', 'Prueba', new Rng(1));
    const world = new World(data, { encounter: false, character, seed: 3 });
    world.player.invulnerable = 1e9;
    return world;
}

function at(world: World, x: number, y: number): void {
    world.player.pos = { x, y };
    world.player.prevPos = { x, y };
}

/** Lleva al jefe a una fracción de vida y deja que el mundo note la fase. */
function toHealth(world: World, boss: Enemy, fraction: number): void {
    world.enemies.damage(boss, Math.max(0, boss.health - boss.def.maxHealth * fraction), () => {});
    world.tick(DT);
}

/** Avisos que empieza el jefe en `seconds`, con el centro del área y dónde estaba el jugador. */
function warnings(world: World, boss: Enemy, seconds: number): { name: string; origin: { x: number; y: number }; player: { x: number; y: number } }[] {
    const out: { name: string; origin: { x: number; y: number }; player: { x: number; y: number } }[] = [];
    let was = boss.state;
    for (let i = 0; i < Math.round(seconds / DT); i++) {
        world.tick(DT);
        if (boss.state === 'telegraph' && was !== 'telegraph' && boss.telegraph)
            out.push({ name: boss.current.name, origin: { ...boss.telegraph.origin }, player: { ...world.player.pos } });
        was = boss.state;
    }
    return out;
}

const names = (ws: { name: string }[]): Set<string> => new Set(ws.map((w) => w.name));

describe('REB-18 · Comejenal mayor', () => {
    it('los datos dan a cada fase su ataque avisado', () => {
        const def = loadGameData().enemies.archetypes[COMEJENAL_MAYOR_BOSS.id]!;
        const byPhase = def.spells.map((s) => [s.name, s.minPhase, s.effect, s.telegraphSeconds] as const);
        expect(byPhase).toEqual([
            ['Derrumbe del comejenal', 2, 'damage', 1.5],
            ['Galería', 1, 'damage', 1.2],
            ['Temblor del comejenal', 0, 'damage', 1.1],
            ['Llamado del comejenal', 0, 'summon', 1.2],
        ]);
        // Todos avisan antes de golpear: ninguno pega sin telegraph.
        for (const s of def.spells) expect(s.telegraphSeconds).toBeGreaterThanOrEqual(1);
    });

    it('fase «tres bocas»: invoca y tiembla si te pegas, pero no abre galerías ni derrumba', () => {
        const w = arena();
        const boss = w.spawnEnemy(COMEJENAL_MAYOR_BOSS.id, BOSS, 10);
        at(w, BOSS.x + 6, BOSS.y);
        const lejos = names(warnings(w, boss, 25));
        expect(lejos.has('Llamado del comejenal')).toBe(true);
        expect(lejos.has('Galería')).toBe(false);
        expect(lejos.has('Derrumbe del comejenal')).toBe(false);

        at(w, BOSS.x + 1.6, BOSS.y);
        expect(names(warnings(w, boss, 15)).has('Temblor del comejenal')).toBe(true);
        expect(boss.bossPhaseIndex).toBe(0);
    });

    it('fase «dos bocas»: a distancia abre una galería en línea hacia el jugador', () => {
        const w = arena();
        const boss = w.spawnEnemy(COMEJENAL_MAYOR_BOSS.id, BOSS, 10);
        toHealth(w, boss, 0.6);
        expect(boss.bossPhaseIndex).toBe(1);
        at(w, BOSS.x + 6, BOSS.y);
        const ws = names(warnings(w, boss, 25));
        expect(ws.has('Galería')).toBe(true);
        expect(ws.has('Derrumbe del comejenal')).toBe(false);
    });

    it('fase «una boca»: el derrumbe cae donde estaba el jugador al empezar el aviso', () => {
        const w = arena();
        const boss = w.spawnEnemy(COMEJENAL_MAYOR_BOSS.id, BOSS, 10);
        toHealth(w, boss, 0.3);
        expect(boss.bossPhaseIndex).toBe(2);
        at(w, BOSS.x + 8, BOSS.y + 1);
        const d = warnings(w, boss, 30).filter((x) => x.name === 'Derrumbe del comejenal');
        expect(d.length).toBeGreaterThan(0);
        expect(d[0]!.origin).toEqual(d[0]!.player);
    });

    it('salir del área del derrumbe a tiempo lo esquiva', () => {
        const w = arena();
        const boss = w.spawnEnemy(COMEJENAL_MAYOR_BOSS.id, BOSS, 10);
        toHealth(w, boss, 0.3);
        // La fase «una boca» saca guardianes que matarían al personaje de nivel 1 de la prueba antes del
        // derrumbe: aquí se mide solo el derrumbe (el escudo tiene sus propias pruebas, abajo).
        for (const m of w.enemies.list.filter((e) => e.summonerId === boss.id)) w.enemies.remove(m.id);
        at(w, BOSS.x + 8, BOSS.y);
        w.player.invulnerable = 0;
        // Sin galería ni llamado listos, lo único que alcanza a 8 m es el derrumbe.
        boss.spellCooldowns[1] = 1e9;
        boss.spellCooldowns[3] = 1e9;
        boss.attackCooldown = 1e9;
        for (let i = 0; i < 60 * 30 && !(boss.state === 'telegraph' && boss.current.name === 'Derrumbe del comejenal'); i++) w.tick(DT);
        expect(boss.current.name).toBe('Derrumbe del comejenal');
        const hp = w.character.health;
        at(w, BOSS.x + 8, BOSS.y + 6); // fuera del círculo de 3,2 m
        for (let i = 0; i < 60 * 2; i++) w.tick(DT);
        expect(w.character.health).toBe(hp);
    });

    it('un enemigo que no es jefe ignora los hechizos con fase (siempre fase 0)', () => {
        const data = loadGameData();
        for (const [id, a] of Object.entries(data.enemies.archetypes)) {
            if (id === COMEJENAL_MAYOR_BOSS.id) continue;
            for (const s of a.spells) expect(s.minPhase, `${id}: ${s.name}`).toBe(0);
        }
    });
});

describe('REB-18 · el nido se cierra al romperse una boca', () => {
    const guardianes = (w: World, boss: Enemy): Enemy[] =>
        w.enemies.list.filter((e) => e.summonerId === boss.id && e.def.id === 'comejen_soldado' && e.state !== 'dead');
    // `strike` mira `isImmune` antes de cualquier daño: inmune = ningún golpe le quita vida.
    const inmune = (w: World, boss: Enemy): boolean => w.isImmune(w.enemyActor(boss));

    it('updateBoss: al entrar en una fase con escudo lo anuncia y lo cuenta hacia atrás', () => {
        const r = updateBoss(COMEJENAL_MAYOR_BOSS, createBossState(false), 0.1, 0.6, 0);
        expect(r.events).toContainEqual({ type: 'shield', archetype: 'comejen_soldado', count: 2 });
        expect(r.state.shieldSeconds).toBe(20);
        // Antes de que el mundo ponga a los guardianes ya es inmune (cuenta los que van a salir).
        expect(bossIsImmune(COMEJENAL_MAYOR_BOSS, r.state)).toBe(true);
        const muertos = updateBoss(COMEJENAL_MAYOR_BOSS, r.state, 0.1, 0.6, 0);
        expect(bossIsImmune(COMEJENAL_MAYOR_BOSS, muertos.state)).toBe(false);
        const tarde = updateBoss(COMEJENAL_MAYOR_BOSS, r.state, 21, 0.6, 2);
        expect(tarde.state.shieldSeconds).toBe(0);
        expect(bossIsImmune(COMEJENAL_MAYOR_BOSS, tarde.state)).toBe(false);
    });

    it('a dos tercios salen 2 soldados y a un tercio 3; mientras viven, el jefe no recibe daño', () => {
        const w = arena();
        const boss = w.spawnEnemy(COMEJENAL_MAYOR_BOSS.id, BOSS, 10);
        expect(inmune(w, boss)).toBe(false);
        toHealth(w, boss, 0.6);
        expect(guardianes(w, boss)).toHaveLength(2);
        expect(inmune(w, boss)).toBe(true);
        for (const g of guardianes(w, boss)) w.enemies.damage(g, g.health, () => {});
        w.tick(DT);
        expect(inmune(w, boss)).toBe(false);
        toHealth(w, boss, 0.3);
        expect(guardianes(w, boss)).toHaveLength(3);
        expect(inmune(w, boss)).toBe(true);
    });

    it('al cerrarse el nido los rasos vuelven a él y no sale ninguno mientras está cerrado', () => {
        const w = arena();
        const boss = w.spawnEnemy(COMEJENAL_MAYOR_BOSS.id, BOSS, 10);
        at(w, BOSS.x + 6, BOSS.y);
        const rasos = (): Enemy[] =>
            w.enemies.list.filter((e) => e.summonerId === boss.id && e.def.id === 'comejen_raso' && e.state !== 'dead');
        for (let i = 0; i < Math.round(8 / DT) && rasos().length === 0; i++) w.tick(DT);
        expect(rasos().length).toBeGreaterThan(0);
        toHealth(w, boss, 0.6);
        expect(rasos()).toHaveLength(0);
        for (let i = 0; i < Math.round(12 / DT); i++) w.tick(DT);
        expect(inmune(w, boss)).toBe(true);
        expect(rasos()).toHaveLength(0);
        // Guardianes al nivel del jefe y anotados como suyos.
        expect(guardianes(w, boss).every((g) => g.level === boss.level)).toBe(true);
        expect([...w.bossGuards(boss.id)].sort()).toEqual(guardianes(w, boss).map((g) => g.id).sort());
    });

    it('el escudo se abre solo al acabar su tiempo aunque vivan guardianes', () => {
        const w = arena();
        const boss = w.spawnEnemy(COMEJENAL_MAYOR_BOSS.id, BOSS, 10);
        toHealth(w, boss, 0.6);
        const max = COMEJENAL_MAYOR_BOSS.phases[1]!.shield!.maxSeconds;
        for (let i = 0; i < Math.round((max - 1) / DT); i++) w.tick(DT);
        expect(inmune(w, boss)).toBe(true);
        for (let i = 0; i < Math.round(2 / DT); i++) w.tick(DT);
        expect(guardianes(w, boss).length).toBeGreaterThan(0);
        expect(inmune(w, boss)).toBe(false);
    });
});

describe('REB-18 · guarida del Comejenal mayor (apagada por defecto)', () => {
    const ow = buildOverworld(loadWorldData());
    const data = withOverworldZone(loadGameData(), ow);
    ow.stream.ensure(COMEJENAL_MAYOR_LAIR.x - 10, COMEJENAL_MAYOR_LAIR.y - 10, COMEJENAL_MAYOR_LAIR.x + 10, COMEJENAL_MAYOR_LAIR.y + 10);
    const mundo = (bossLairs?: boolean): World =>
        new World(data, { seed: 4, zones: true, ...(bossLairs === undefined ? {} : { bossLairs }) });
    const jefes = (w: World): Enemy[] => w.enemies.list.filter((e) => e.def.id === COMEJENAL_MAYOR_BOSS.id && e.state !== 'dead');

    it('los datos la dejan apagada, en el claro del Comejenal, a nivel 10', () => {
        expect(COMEJENAL_MAYOR_LAIR).toEqual({ archetype: 'comejenal_mayor', encendido: false, zona: 'sabanas_comejenal', x: 380, y: 90, nivel: 10 });
        expect(data.zones.zones.find((z) => z.id === COMEJENAL_MAYOR_LAIR.zona)).toBeDefined();
    });

    it('apagada: el jefe no sale aunque su claro esté cargado', () => {
        const w = mundo();
        for (let i = 0; i < 60; i++) w.tick(DT);
        expect(jefes(w)).toHaveLength(0);
        expect(w.lairBossId).toBeNull();
        w.dispose();
    });

    it('encendida: sale una vez en su claro, a su nivel y en su zona, y no vuelve en el mismo mundo', () => {
        const w = mundo(true);
        w.player.invulnerable = 1e9;
        w.tick(DT);
        const [boss, ...otros] = jefes(w);
        expect(otros).toHaveLength(0);
        expect(boss!.level).toBe(10);
        expect(boss!.zoneId).toBe('sabanas_comejenal');
        expect(Math.hypot(boss!.pos.x - 380, boss!.pos.y - 90)).toBeLessThan(4);
        expect(boss!.bossPhaseIndex).toBe(0);

        w.enemies.damage(boss!, boss!.health, () => {});
        for (let i = 0; i < 60 * 5; i++) w.tick(DT);
        expect(jefes(w)).toHaveLength(0);
        w.dispose();
    });
});
