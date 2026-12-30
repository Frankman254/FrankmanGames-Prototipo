// RD-05 (creador, 2026-12-04: «Ocultar de verdad»; 2026-12-30: «un hechizo que dice que nos vuelve
// invisibles en una zona pero aun asi los enemigos nos ven»): Velo de bajareque y Nube de carbón.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Rng } from '../../src/core/rng';
import { Character } from '../../src/rpg/character';
import { World } from '../../src/sim/world';

const DT = 1 / 60;
const data = loadGameData();
const CLOUDS = [
    ['storm_weaver', 'mist_veil'],
    ['mangrove_hunter', 'charcoal_cloud'],
] as const;

function arena(classId: string): World {
    const character = Character.create(data.rpg, classId, 'Prueba', new Rng(1));
    character.level = 200;
    character.spellbook.level = 200;
    character.spellbook.learn(CLOUDS.find((x) => x[0] === classId)![1]);
    const w = new World(data, { encounter: false, character });
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    w.player.invulnerable = 1e9;
    return w;
}
const run = (w: World, s: number): void => {
    for (let i = 0; i < Math.round(s / DT); i++) w.tick(DT);
};
const duration = (id: string): number => {
    const e = data.rpg.spells[id]!.effects[0]!;
    return e.type === 'zone' ? e.duration : 0;
};

describe.each(CLOUDS)('%s: %s oculta de verdad', (classId, spell) => {
    const cast = (w: World): void => {
        expect(w.commandCast(spell, { point: { ...w.player.pos }, targetId: null })).toBeNull();
        run(w, 0.1);
        expect(w.player.concealed).toBe(true);
    };

    it('el que te perseguía te pierde y deja de atacarte', () => {
        const w = arena(classId);
        const e = w.spawnEnemy('melee', { x: 14, y: 10 });
        run(w, 0.5);
        expect(['acquire', 'pursue']).toContain(e.state);
        cast(w);
        run(w, 0.3);
        expect(e.state).toBe('idle');
        expect(w.inCombat).toBe(false);
    });

    it('el que está quieto no te ve hasta que la nube se va', () => {
        const w = arena(classId);
        cast(w);
        const e = w.spawnEnemy('melee', { x: 14.5, y: 10 });
        run(w, duration(spell) - 0.5);
        expect(e.state).toBe('idle');
        run(w, 1.5);
        expect(w.player.concealed).toBe(false);
        expect(e.state).not.toBe('idle');
    });

    it('salir de la nube te descubre', () => {
        const w = arena(classId);
        cast(w);
        w.player.pos = { x: 10, y: 14 };
        run(w, 0.05);
        expect(w.player.concealed).toBe(false);
    });

    it('atacar desde dentro te delata un momento', () => {
        const w = arena(classId);
        cast(w);
        const far = w.spawnEnemy('melee', { x: 14.5, y: 10 });
        const near = w.spawnEnemy('melee', { x: 11.6, y: 10 });
        run(w, 0.5);
        expect([far.state, near.state]).toEqual(['idle', 'idle']);
        w.commandAttack(near.id);
        run(w, 0.6);
        expect(far.state).not.toBe('idle');
    });
});
