// Hechizos con preparación (creador, 2026-12-30: «los mas potentes deberian castearse y los mas debiles tener animaciones mas rapidas»).
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Rng } from '../../src/core/rng';
import { castPace } from '../../src/render/characters/castPace';
import { legWeight, nextPhase } from '../../src/render/characters/runningLegs';
import { castPart } from '../../src/ui/menus/castBar';
import { Character } from '../../src/rpg/character';
import { World } from '../../src/sim/world';
import { prepareSpells } from '../levels';

const data = loadGameData();
const DT = 1 / 60;

function arena(classId: string, spell: string): World {
    const w = new World(data, { encounter: false, character: Character.create(data.rpg, classId, 'Prueba', new Rng(1)) });
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    prepareSpells(w.character, spell);
    w.player.resource = w.player.maxResource;
    return w;
}

describe('hechizos con preparación', () => {
    it('el recurso y el enfriamiento se pagan al salir, no al empezar', () => {
        const w = arena('storm_weaver', 'glacial_lance');
        const before = w.player.resource;
        expect(w.commandCast('glacial_lance', { point: { x: 15, y: 10 }, targetId: null })).toBeNull();
        expect(w.player.casting!.total).toBe(w.spell('glacial_lance').castTime);
        w.tick(DT);
        expect(w.player.resource).toBe(before);
        expect(w.player.cooldowns['glacial_lance'] ?? 0).toBe(0);
        while (w.player.casting) w.tick(DT);
        expect(w.player.resource).toBeLessThan(before);
        expect(w.player.cooldowns['glacial_lance']).toBeGreaterThan(0);
    });

    it('si quien lanza se mueve mientras prepara, sale desde donde está hacia el punto elegido', () => {
        const w = arena('storm_weaver', 'glacial_lance');
        w.commandCast('glacial_lance', { point: { x: 15, y: 10 }, targetId: null });
        w.player.pos = { x: 15, y: 6 };
        while (w.player.casting) w.tick(DT);
        expect(w.player.facing).toBeCloseTo(Math.PI / 2, 1);
    });

    it('los hechizos de clase preparados se lanzan andando y ninguno pasa de 1,2 s', () => {
        const prepared = Object.values(data.rpg.spells).filter((s) => s.classId && s.castTime > 0);
        expect(prepared.length).toBeGreaterThanOrEqual(25);
        for (const s of prepared) {
            expect(s.castWhileMoving, s.id).toBe(true);
            expect(s.castTime, s.id).toBeLessThanOrEqual(1.2);
        }
        // La salida de emergencia de la Tejedora no espera.
        expect(data.rpg.spells['frost_nova']!.castTime).toBe(0);
    });

    it('el gesto va más suelto cuanto más barato es el hechizo; el preparado dura lo que su preparación', () => {
        expect(castPace(10, 0)).toBeGreaterThan(castPace(20, 0));
        expect(castPace(20, 0)).toBeGreaterThan(castPace(40, 0));
        expect(castPace(10, 0.8)).toBe(1);
    });

    it('al lanzar andando las piernas entran y salen poco a poco, y el paso da la vuelta', () => {
        expect(legWeight(0, true, 0.06)).toBeCloseTo(0.5);
        expect(legWeight(0.9, true, 1)).toBe(1);
        expect(legWeight(0.5, false, 1)).toBe(0);
        expect(nextPhase(0.9, 0.1, 1, 0.5)).toBeCloseTo(0.1);
    });

    it('la barrita se llena de 0 a 1', () => {
        expect(castPart(1, 1)).toBe(0);
        expect(castPart(0.25, 1)).toBe(0.75);
        expect(castPart(0, 1)).toBe(1);
    });
});
