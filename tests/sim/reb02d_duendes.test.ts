import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { World } from '../../src/sim/world';
import { FIELD_CENTER, openField } from '../../scripts/balance/data';

const DT = 1 / 60;

function arena(): World {
    const world = new World(openField(loadGameData()), { encounter: false, seed: 1 });
    world.player.pos = { x: FIELD_CENTER.x - 10, y: FIELD_CENTER.y };
    world.player.prevPos = { ...world.player.pos };
    world.player.invulnerable = 1e9;
    return world;
}

function tick(world: World, seconds: number): void {
    for (let i = 0; i < Math.round(seconds / DT); i++) world.tick(DT);
}

describe('REB-02d · duendes', () => {
    it('añade los tres arquetipos heredando las cifras de origen y marca los valores como provisionales', () => {
        const data = loadGameData();
        const sources = {
            duende_tirapiedras: 'ranged',
            duende_escondedor: 'melee',
            duende_ladron: 'melee',
        } as const;

        for (const [id, sourceId] of Object.entries(sources)) {
            const archetype = data.enemies.archetypes[id]!;
            const source = data.enemies.archetypes[sourceId]!;
            const info = data.rpg.enemies[id]!;
            const sourceInfo = data.rpg.enemies[sourceId]!;

            expect(archetype.maxHealth, id).toBe(source.maxHealth);
            expect(archetype.radius, id).toBe(source.radius);
            expect(archetype.speed, id).toBe(source.speed);
            expect(archetype.attack, id).toEqual(source.attack);
            // HZ-CONTROL: puede llevar además habilidades propias, delante de las heredadas.
            // HZ-NOM-01: nombre, elemento y estado son de cada criatura; las cifras y los tiempos, los de origen.
            const figures = (list: typeof source.spells) =>
                list.map(({ name: _n, element: _e, status, ...s }) => ({
                    ...s,
                    status: status && { ...status, id: null },
                }));
            expect(figures(archetype.spells.slice(-source.spells.length)), id).toEqual(figures(source.spells));
            expect(info.level, id).toBe(sourceInfo.level);
            expect(info.xp, id).toBe(sourceInfo.xp);
            expect(info.lootTable, id).toBe(sourceInfo.lootTable);
            expect(info.stats, id).toEqual(sourceInfo.stats);
            expect(info.family, id).toBe('duendes');
        }

        expect(data.enemies.archetypes.duende_escondedor?.hide).toEqual({
            seconds: expect.any(Number),
            revealDistance: expect.any(Number),
        });
        expect(data.enemies.archetypes.duende_ladron?.stealLootRadius).toBeGreaterThan(0);
    });

    it('se esconde al resolver un ataque y reaparece al agotarse el tiempo', () => {
        const world = arena();
        const duende = world.spawnEnemy('duende_escondedor', { x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y });
        duende.state = 'telegraph';
        duende.stateTime = duende.current.telegraphSeconds;
        duende.telegraph = { def: duende.current.shape, origin: { ...duende.pos }, dir: 0 };

        world.tick(DT);

        expect((duende as typeof duende & { hidden?: boolean }).hidden).toBe(true);
        expect((duende as typeof duende & { hiddenSecondsRemaining?: number }).hiddenSecondsRemaining).toBeGreaterThan(0);

        tick(world, 4);
        expect((duende as typeof duende & { hidden?: boolean }).hidden).toBe(false);
    });

    it('reaparece antes si el jugador se acerca a la distancia declarada', () => {
        const world = arena();
        const duende = world.spawnEnemy('duende_escondedor', { x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y });
        const state = duende as typeof duende & { hidden?: boolean; hiddenSecondsRemaining?: number };
        state.hidden = true;
        state.hiddenSecondsRemaining = 20;
        world.player.pos = { x: duende.pos.x + duende.def.hide!.revealDistance / 2, y: duende.pos.y };
        world.player.prevPos = { ...world.player.pos };

        world.tick(DT);

        expect(state.hidden).toBe(false);
    });

    it('al morir oculto, revela el cadáver y cancela el temporizador', () => {
        const world = arena();
        const duende = world.spawnEnemy('duende_escondedor', { x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y });
        duende.hidden = true;
        duende.hiddenSecondsRemaining = 5;

        world.enemies.damage(duende, duende.health, () => {});

        expect(duende.state).toBe('dead');
        expect(duende.hidden).toBe(false);
        expect(duende.hiddenSecondsRemaining).toBe(0);
    });

    it('no se puede apuntar a un duende mientras está escondido', () => {
        const world = arena();
        const duende = world.spawnEnemy('duende_escondedor', { x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y });
        (duende as typeof duende & { hidden?: boolean }).hidden = true;

        world.commandAttack(duende.id);

        expect(world.player.attackTarget).toBeNull();
        expect(world.checkCast(world.basicAttack(), duende.id)).toBe('target');
        const actor = world.enemyActor(duende);
        expect(actor.alive).toBe(true);
        actor.takeDamage(10);
        expect(duende.health).toBeLessThan(duende.def.maxHealth);
    });

    it('un duende escondido sigue dentro del área de un golpe al suelo', () => {
        const world = arena();
        const duende = world.spawnEnemy('duende_escondedor', {
            x: world.player.pos.x + 1,
            y: world.player.pos.y,
        });
        duende.hidden = true;

        const preview = world.previewSpell('ember_whirl', { point: { ...world.player.pos }, targetId: null });

        expect(preview.targets.some((target) => target.id === duende.id)).toBe(true);
    });

    it('el ladrón recoge un objeto que ya está en el suelo y huye', () => {
        const world = arena();
        const item = world.character.items.create('short_sword');
        const groundLoot = world.dropLoot({ x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y }, item);
        groundLoot.pos = { x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y };
        const duende = world.spawnEnemy('duende_ladron', { ...groundLoot.pos });

        world.tick(DT);

        expect(world.loot).not.toContain(groundLoot);
        expect((duende as typeof duende & { fleeing?: boolean }).fleeing).toBe(true);
        expect(duende.pos.x).toBeGreaterThan(groundLoot.pos.x);
    });

    it('al morir el ladrón, devuelve el mismo objeto robado al suelo', () => {
        const world = arena();
        const item = world.character.items.create('short_sword');
        const groundLoot = world.dropLoot({ x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y }, item);
        groundLoot.pos = { x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y };
        const duende = world.spawnEnemy('duende_ladron', { ...groundLoot.pos });
        world.tick(DT);
        expect(world.loot).not.toContain(groundLoot);

        world.enemies.damage(duende, duende.health, () => {});
        world.tick(DT);

        expect(world.loot.some((loot) => loot.item?.uid === item.uid)).toBe(true);
    });

    it('también devuelve las monedas robadas al morir', () => {
        const world = arena();
        const groundLoot = world.dropLoot({ x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y }, null, 25);
        groundLoot.pos = { x: FIELD_CENTER.x + 10, y: FIELD_CENTER.y };
        const duende = world.spawnEnemy('duende_ladron', { ...groundLoot.pos });
        world.tick(DT);
        expect(world.loot).not.toContain(groundLoot);

        world.enemies.damage(duende, duende.health, () => {});
        world.tick(DT);

        expect(world.loot.some((loot) => loot.item === null && loot.gold === 25)).toBe(true);
    });
});