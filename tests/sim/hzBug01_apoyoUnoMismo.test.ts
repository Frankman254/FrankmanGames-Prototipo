// HZ-BUG-01. Creador (2026-11-28): «hay un bug molesto en hechizos de bosteo que funcionan tanto
// para mi como para algun aliado, no me dejan lanzarlos siempre dice fuera de alcance y deberia
// poder detectarme a mi mismo como objetivo aunque tenga alcance modificable».
// Los hechizos de apoyo (`allyTargetable`) se lanzan sobre uno mismo o un aliado, nunca sobre un
// enemigo; uno mismo siempre está al alcance, valga lo que valga el alcance.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { PetDef } from '../../src/rpg/contracts';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import { prepareSpells } from '../levels';

const DT = 1 / 60;
const data = loadGameData();
const aim = (x: number, y: number, targetId: number | null = null) => ({ point: { x, y }, targetId });

function arena(classId: string, spell: string): World {
    const character = Character.create(data.rpg, classId, 'Prueba', new Rng(1));
    prepareSpells(character, spell);
    const w = new World(data, { encounter: false, character });
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    w.player.resource = 1000;
    return w;
}
function run(w: World, s: number): void {
    for (let i = 0; i < Math.round(s / DT); i++) w.tick(DT);
}
function pet(w: World, at: { x: number; y: number }) {
    const def = Object.values(data.rpg.pets)[0] as PetDef;
    (w as unknown as { summon(d: PetDef, n: number, t: number): void }).summon(def, 1, 60);
    const p = w.pets[w.pets.length - 1]!;
    p.pos = { ...at };
    return p;
}

describe('HZ-BUG-01: apoyos sobre uno mismo o un aliado', () => {
    it('todos los apoyos de los datos son de un blanco y el cargador conserva la marca', () => {
        const ally = Object.entries(data.rpg.spells).filter(([, s]) => s.allyTargetable);
        expect(ally.length).toBeGreaterThanOrEqual(7);
        for (const [id, s] of ally) expect(s.area.type, id).toBe('single');
    });

    it('apuntando al suelo lejos de todo, Fervor de fragua cae en uno mismo (no «fuera de alcance»)', () => {
        const w = arena('ember_vanguard', 'forge_fervor');
        const s = w.spell('forge_fervor');
        const far = aim(10 + s.range + 20, 10);
        expect(w.targetFor(s, far)).toBe(w.player.id);
        expect(w.checkCast(s, w.targetFor(s, far), far.point)).toBeNull();
        expect(w.commandCast('forge_fervor', far)).toBeNull();
        run(w, 0.5);
        expect(w.character.statuses.has('forge_fervor')).toBe(true);
    });

    it('sobre uno mismo también con el cursor encima de un enemigo, y el enemigo no recibe la mejora', () => {
        const w = arena('ember_vanguard', 'forge_fervor');
        const e = w.spawnEnemy('melee', { x: 12, y: 10 });
        expect(w.commandCast('forge_fervor', aim(e.pos.x, e.pos.y, e.id))).toBeNull();
        run(w, 0.5);
        expect(w.character.statuses.has('forge_fervor')).toBe(true);
        expect(w.enemyActor(e).statuses.has('forge_fervor')).toBe(false);
        expect(w.player.lastTarget).not.toBe(w.player.id);
    });

    it('uno mismo está al alcance aunque el alcance sea 0 (alcance modificable)', () => {
        const w = arena('ember_vanguard', 'forge_fervor');
        const s = { ...w.spell('forge_fervor'), range: 0 };
        expect(w.inRange(s, w.player.id)).toBe(true);
        expect(w.checkCast(s, w.player.id)).toBeNull();
    });

    it('la barra no marca en rojo un apoyo con el cursor lejos', () => {
        const w = arena('mangrove_hunter', 'hunt_drum');
        const i = 1;
        w.character.spellbook.assign(i, 'hunt_drum');
        expect(w.character.spellbook.hotbar[i]).toBe('hunt_drum');
        w.aimProvider = () => aim(60, 60);
        expect(w.hotbarState()[i]!.inRange).toBe(true);
        expect(w.previewSpell('hunt_drum', aim(60, 60)).inRange).toBe(true);
    });

    it('un aliado bajo el cursor recibe la mejora; fuera de alcance, no se lanza', () => {
        const w = arena('ember_vanguard', 'forge_fervor');
        const s = w.spell('forge_fervor');
        const near = pet(w, { x: 12, y: 10 });
        expect(w.targetFor(s, aim(12.3, 10))).toBe(near.id);
        expect(w.commandCast('forge_fervor', aim(12, 10, near.id))).toBeNull();
        run(w, 0.5);
        expect(near.statuses.has('forge_fervor')).toBe(true);
        expect(w.character.statuses.has('forge_fervor')).toBe(false);

        const w2 = arena('ember_vanguard', 'forge_fervor');
        w2.approachToCast = false;
        const lejos = pet(w2, { x: 10 + s.range + 6, y: 10 });
        expect(w2.checkCast(w2.spell('forge_fervor'), lejos.id, lejos.pos)).toBe('range');
    });

    it('Pluma de enlace (va al objetivo) no se enlaza con uno mismo: pide un aliado', () => {
        const w = arena('mangrove_hunter', 'tether_feather');
        const s = w.spell('tether_feather');
        expect(w.targetFor(s, aim(60, 60))).toBeNull();
        expect(w.checkCast(s, w.player.id)).toBe('target');
        const p = pet(w, { x: 13, y: 10 });
        expect(w.targetFor(s, aim(13, 10))).toBe(p.id);
        expect(w.checkCast(s, p.id, p.pos)).toBeNull();
    });
});
