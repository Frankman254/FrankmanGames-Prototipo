// REVISION-09: el Ovillo de regreso solo se gasta en un piso de mazmorra.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Rng } from '../../src/core/rng';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { World } from '../../src/sim/world';

const data = loadGameData();

function conOvillo(interior: boolean): { s: GameSession; h: Character; uid: string; eventos: string[] } {
    const rng = new Rng(9);
    const h = Character.create(data.rpg, 'storm_weaver', 'Prueba', rng);
    const s = new GameSession(data.rpg, h, rng);
    s.attach(new World(data, { seed: 9, encounter: false, interior, character: h }));
    h.give('ovillo_de_regreso', 1);
    const uid = h.inventory.slots.find((i) => i?.itemId === 'ovillo_de_regreso')!.uid;
    const eventos: string[] = [];
    h.on((e) => eventos.push(e.type));
    return { s, h, uid, eventos };
}

describe('Ovillo de regreso', () => {
    it('al aire libre avisa y no se gasta', () => {
        const { s, h, uid, eventos } = conOvillo(false);
        const r = s.useItem(uid);
        expect(r.ok).toBe(false);
        expect(h.inventory.count('ovillo_de_regreso')).toBe(1);
        expect(eventos).not.toContain('dungeonReturn');
    });

    it('en un piso de mazmorra saca de ella y se gasta', () => {
        const { s, h, uid, eventos } = conOvillo(true);
        expect(s.useItem(uid).ok).toBe(true);
        expect(h.inventory.count('ovillo_de_regreso')).toBe(0);
        expect(eventos).toContain('dungeonReturn');
    });
});
