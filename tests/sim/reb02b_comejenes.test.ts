import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { GameEvent } from '../../src/sim/events';
import {
    COMEJENAL_MAYOR_BOSS,
    createBossState,
    updateBoss,
    validateBossDef,
} from '../../src/sim/bossPhases';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';

const DT = 1 / 60;

function arena() {
    const data = loadGameData();
    const character = Character.create(data.rpg, 'storm_weaver', 'Prueba', new Rng(1));
    const world = new World(data, { encounter: false, character });
    world.player.pos = { x: 12, y: 10 };
    world.player.prevPos = { x: 12, y: 10 };
    world.player.invulnerable = 1e9;
    return world;
}

function tick(world: World, seconds: number): void {
    for (let i = 0; i < Math.round(seconds / DT); i++) world.tick(DT);
}

describe('REB-02b: comejenes y el nido', () => {
    it('registra los cuatro arquetipos de la familia con sus ids y papeles', () => {
        const data = loadGameData();
        const inherited = [
            { id: 'comejen_raso', source: 'night_sato', name: 'Comején Raso' },
            { id: 'comejen_soldado', source: 'cripta_bruto', name: 'Comején Soldado' },
            { id: 'comejen_nido', source: 'crypt_warden', name: 'Nido de Comején' },
            { id: 'comejenal_mayor', source: 'crypt_warden', name: 'Comejenal Mayor' },
        ];

        for (const { id, source, name } of inherited) {
            const info = data.rpg.enemies[id]!;
            const origin = data.rpg.enemies[source]!;
            expect(data.enemies.archetypes[id], id).toBeDefined();
            expect(info.family, id).toBe('comejenes');
            expect(info.name, id).toBe(name);
            expect(info.level, id).toBe(origin.level);
            expect(info.xp, id).toBe(origin.xp);
            expect(info.lootTable, id).toBe(origin.lootTable);
            expect(info.element, id).toBe(origin.element);
            expect(info.stats, id).toEqual(origin.stats);
        }
        expect(data.enemies.archetypes['comejen_nido']?.speed).toBe(0);
        expect(data.enemies.archetypes['comejen_nido']?.attack.summon?.archetype).toBe('comejen_raso');
    });

    it('el nido permanece en su sitio al perseguir y al recibir un empujón', () => {
        const world = arena();
        const nest = world.spawnEnemy('comejen_nido', { x: 10, y: 10 });
        const home = { ...nest.pos };
        world.player.pos = { ...home };
        world.player.prevPos = { ...home };
        nest.state = 'pursue';

        world.effectContext('gust').knockback(world.enemyActor(nest), { x: 8, y: 10 }, 4);
        tick(world, 4);

        expect(nest.pos).toEqual(home);
        expect(Math.hypot(world.player.pos.x - nest.pos.x, world.player.pos.y - nest.pos.y)).toBeGreaterThanOrEqual(
            world.player.radius + nest.radius - 0.01,
        );
    });

    it('repone comejenes rasos sin superar el tope de vivos', () => {
        const world = arena();
        const nest = world.spawnEnemy('comejen_nido', { x: 10, y: 10 });
        const summon = nest.def.attack.summon!;
        nest.state = 'pursue';
        let peak = 0;
        for (let i = 0; i < 30 / DT; i++) {
            world.tick(DT);
            peak = Math.max(peak, world.enemies.minionsOf(nest.id));
        }
        expect(peak).toBe(summon.maxAlive);

        const first = world.enemies.list.find((enemy) => enemy.summonerId === nest.id && enemy.state !== 'dead');
        expect(first).toBeDefined();
        world.enemies.damage(first!, first!.health, () => {});
        tick(world, 8);

        const alive = world.enemies.minionsOf(nest.id);
        expect(alive).toBeGreaterThan(0);
        expect(alive).toBeLessThanOrEqual(summon.maxAlive);
    });

    it('al romper el nido mueren sus invocaciones sin XP', () => {
        const world = arena();
        const nest = world.spawnEnemy('comejen_nido', { x: 10, y: 10 });
        const child = world.spawnEnemy('comejen_raso', { x: 11, y: 10 });
        child.summonerId = nest.id;
        const nestXp = world.enemyActor(nest).xp;

        world.enemies.damage(nest, nest.health, () => {});
        tick(world, DT);
        const events: GameEvent[] = world.drainEvents();

        expect(child.state).toBe('dead');
        expect(events.filter((event) => event.type === 'xp')).toHaveLength(nestXp > 0 ? 1 : 0);
    });

    it('cada boca rota hace avanzar una fase del comejenal mayor', () => {
        expect(() => validateBossDef(COMEJENAL_MAYOR_BOSS)).not.toThrow();
        let state = createBossState(false);
        const breaks = [
            { health: 0.65, phase: 'dos-bocas' },
            { health: 0.32, phase: 'una-boca' },
            { health: 0, phase: 'sin-bocas' },
        ];

        for (const [index, mouth] of breaks.entries()) {
            const result = updateBoss(COMEJENAL_MAYOR_BOSS, state, 0, mouth.health);
            expect(result.state.phaseIndex).toBe(index + 1);
            expect(result.events).toContainEqual({
                type: 'phase',
                phase: mouth.phase,
                requestCameraPauseMs: 850,
            });
            state = result.state;
        }
    });

    it('World conecta el daño del comejenal mayor con sus fases de boca', () => {
        const world = arena();
        const boss = world.spawnEnemy(COMEJENAL_MAYOR_BOSS.id, { x: 10, y: 10 });
        const breaks = [0.65, 0.32, 0];

        expect(boss.bossPhaseIndex).toBe(0);
        for (const [index, healthFraction] of breaks.entries()) {
            const targetHealth = boss.def.maxHealth * healthFraction;
            world.enemies.damage(boss, Math.max(0, boss.health - targetHealth), () => {});
            world.tick(DT);
            expect(boss.bossPhaseIndex).toBe(index + 1);
        }
    });
});