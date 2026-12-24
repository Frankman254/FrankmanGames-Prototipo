import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { dist } from '../../src/core/vec2';
import { World } from '../../src/sim/world';
import { prepareSpells } from '../levels';

const DT = 1 / 60;
const data = loadGameData();
const openFieldData = { ...data, zone: { ...data.zone, obstacles: [] } };
const petIds = Object.keys(data.rpg.pets);

function arena(): { world: World; session: GameSession } {
    const rng = new Rng(9);
    const character = Character.create(data.rpg, 'storm_weaver', 'Prueba', rng);
    const session = new GameSession(data.rpg, character, rng);
    const world = new World(openFieldData, { encounter: false, character, seed: 9 });
    session.attach(world);
    world.player.pos = { x: 10, y: 10 };
    world.player.prevPos = { x: 10, y: 10 };
    return { world, session };
}

function run(world: World, seconds: number): void {
    for (let i = 0; i < Math.round(seconds / DT); i++) world.tick(DT);
}

function invoke(world: World, session: GameSession, petId: string): void {
    const charm = Object.entries(data.rpg.items).find(
        ([, item]) => item.use?.kind === 'summonPet' && item.use.petId === petId,
    );
    if (charm) {
        const [itemId] = charm;
        session.character.give(itemId);
        const item = session.character.inventory.slots.find((slot) => slot?.itemId === itemId)!;
        expect(session.useItem(item.uid).ok, `usar el amuleto ${itemId}`).toBe(true);
        world.tick(DT);
        return;
    }

    const spell = Object.entries(data.rpg.spells).find(([, def]) =>
        def.effects.some((effect) => effect.type === 'summon' && effect.archetype === petId),
    );
    expect(spell, `invocación declarada para ${petId}`).toBeDefined();
    if (!spell) throw new Error(`No hay una vía de invocación para ${petId}`);

    const [spellId, def] = spell;
    prepareSpells(session.character, spellId);
    expect(world.commandCast(spellId, { point: { ...world.player.pos }, targetId: null })).toBeNull();
    run(world, (def.castTime ?? 0) + DT);
}

describe('RJ-09: seguimiento de todas las mascotas en campo abierto', () => {
    it.each(petIds)('%s se invoca y sigue al jugador durante 10 s sin atascarse', (petId) => {
        const { world, session } = arena();
        invoke(world, session, petId);

        const pet = world.pets.find((candidate) => candidate.def.id === petId);
        expect(pet, `invocación de ${petId}`).toBeDefined();
        expect(pet!.alive).toBe(true);

        const startPlayer = { ...world.player.pos };
        const startPet = { ...pet!.pos };
        const startedAt = world.time;
        world.commandMove({ x: 70, y: 10 });
        expect(world.player.path.length, 'ruta despejada en campo abierto').toBeGreaterThan(0);

        let maxDistance = 0;
        for (let second = 1; second <= 10; second++) {
            run(world, 1);
            expect(world.pets).toContain(pet);
            expect(pet!.alive, `mascota viva a los ${second} s`).toBe(true);
            const separation = dist(world.player.pos, pet!.pos);
            maxDistance = Math.max(maxDistance, separation);
            expect(separation, `distancia al jugador a los ${second} s`).toBeLessThan(10);
        }

        expect(world.time - startedAt).toBeCloseTo(10, 5);
        expect(dist(startPlayer, world.player.pos)).toBeGreaterThan(30);
        expect(dist(startPet, pet!.pos)).toBeGreaterThan(25);
        expect(maxDistance).toBeLessThan(10);
    });
});