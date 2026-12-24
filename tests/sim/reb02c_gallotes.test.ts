import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { EnemyContext } from '../../src/sim/enemies';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import { FIELD_CENTER, openField } from '../../scripts/balance/data';

function setup(): { world: World; context: (players: ReturnType<typeof participant>[]) => EnemyContext } {
    const world = new World(openField(loadGameData()), { encounter: false });
    const context = (players: ReturnType<typeof participant>[]): EnemyContext =>
        ({ grid: world.grid, player: players[0]!, players } as unknown as EnemyContext);
    return { world, context };
}

function participant(id: number, x: number, health: number, maxHealth: number) {
    return { id, pos: { x, y: FIELD_CENTER.y }, radius: 0.4, alive: true, health, maxHealth };
}

function groupWorld(): { world: World; companionId: number } {
    const data = openField(loadGameData());
    const character = (name: string, seed: number): Character =>
        Character.create(data.rpg, 'storm_weaver', name, new Rng(seed));
    const world = new World(data, { encounter: false, character: character('Principal', 1), seed: 1, lab: { companions: true } });
    const companionId = world.addCompanion(character('Compañero', 2), { x: FIELD_CENTER.x + 6, y: FIELD_CENTER.y });
    return { world, companionId };
}

describe('REB-02c · objetivo de Gallotes', () => {
    it('copia cifras de arquetipos del mismo nivel y papel', () => {
        const data = loadGameData();
        const origins = {
            gallote_pelon: 'melee',
            talingo_carterista: 'melee',
            tijereta_ladrona: 'melee',
            gallote_rey: 'alpha_wolf',
        } as const;

        for (const [id, originId] of Object.entries(origins)) {
            const enemy = data.enemies.archetypes[id]!;
            const origin = data.enemies.archetypes[originId]!;
            const info = data.rpg.enemies[id]!;
            const originInfo = data.rpg.enemies[originId]!;

            expect(enemy.maxHealth).toBe(origin.maxHealth);
            expect(enemy.radius).toBe(origin.radius);
            expect(enemy.speed).toBe(origin.speed);
            expect(enemy.attack).toEqual(origin.attack);
            expect(info.level).toBe(originInfo.level);
            expect(info.xp).toBe(originInfo.xp);
            expect(info.stats).toEqual(originInfo.stats);
        }
    });

    it('elige al de menor vida relativa y cambia cuando se cura por encima del otro', () => {
        const { world, context } = setup();
        const enemy = world.spawnEnemy('melee', { x: FIELD_CENTER.x + 9, y: FIELD_CENTER.y });
        Object.assign(enemy, { targeting: 'weakest' });
        const farther = participant(101, FIELD_CENTER.x + 4, 40, 100);
        const nearer = participant(102, FIELD_CENTER.x + 6, 60, 200);
        enemy.targetId = farther.id;

        expect(world.enemies.targetOf(enemy, context([farther, nearer])).id).toBe(nearer.id);

        nearer.health = 90;
        expect(world.enemies.targetOf(enemy, context([farther, nearer])).id).toBe(farther.id);
    });

    it('si empatan en vida relativa, elige al más cercano', () => {
        const { world, context } = setup();
        const enemy = world.spawnEnemy('melee', { x: FIELD_CENTER.x + 9, y: FIELD_CENTER.y });
        Object.assign(enemy, { targeting: 'weakest' });
        const farther = participant(101, FIELD_CENTER.x + 4, 25, 100);
        const nearer = participant(102, FIELD_CENTER.x + 6, 50, 200);

        expect(world.enemies.targetOf(enemy, context([farther, nearer])).id).toBe(nearer.id);
    });

    it('solo compara blancos vivos y visibles dentro del alcance', () => {
        const { world } = setup();
        const enemy = world.spawnEnemy('melee', { x: FIELD_CENTER.x + 9, y: FIELD_CENTER.y });
        Object.assign(enemy, { targeting: 'weakest' });
        const blocked = participant(101, FIELD_CENTER.x + 8, 1, 100);
        const outOfRange = participant(102, FIELD_CENTER.x - 20, 1, 100);
        const visible = participant(103, FIELD_CENTER.x + 7, 80, 100);
        const context = {
            player: blocked,
            players: [blocked, outOfRange, visible],
            grid: { lineOfSight: (_from: unknown, to: { x: number }) => to.x !== blocked.pos.x },
        } as unknown as EnemyContext;

        expect(world.enemies.targetOf(enemy, context).id).toBe(visible.id);
    });

    it('activa el dato del arquetipo y vuelve a elegir al compañero tras una curación', () => {
        const { world, companionId } = groupWorld();
        const companion = world.participant(companionId)!;
        world.player.pos = { x: FIELD_CENTER.x + 4, y: FIELD_CENTER.y };
        world.player.prevPos = { ...world.player.pos };
        companion.player.pos = { x: FIELD_CENTER.x + 6, y: FIELD_CENTER.y };
        companion.player.prevPos = { ...companion.player.pos };
        world.player.health = Math.floor(world.player.maxHealth * 0.4);
        companion.character.health = Math.floor(companion.character.maxHealth * 0.3);
        const enemies = [
            'gallote_pelon',
            'talingo_carterista',
            'tijereta_ladrona',
            'gallote_rey',
        ].map((id, i) => world.spawnEnemy(id, { x: FIELD_CENTER.x + 9, y: FIELD_CENTER.y + i * 0.1 }));
        const enemy = enemies[0]!;

        expect(enemies.map((e) => e.targeting)).toEqual(['weakest', 'weakest', 'weakest', 'weakest']);
        world.tick(1 / 60);
        expect(enemy.targetId).toBe(companionId);

        companion.character.health = Math.floor(companion.character.maxHealth * 0.9);
        world.tick(1 / 60);
        expect(enemy.targetId).toBe(world.player.id);
    });

    it('sin el dato conserva la elección actual por cercanía', () => {
        const { world, context } = setup();
        const enemy = world.spawnEnemy('melee', { x: FIELD_CENTER.x + 9, y: FIELD_CENTER.y });
        const moreInjured = participant(101, FIELD_CENTER.x + 4, 10, 100);
        const nearer = participant(102, FIELD_CENTER.x + 6, 90, 100);

        expect(world.enemies.targetOf(enemy, context([moreInjured, nearer])).id).toBe(nearer.id);
    });
});