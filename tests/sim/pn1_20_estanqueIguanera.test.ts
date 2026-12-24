// PN1-20: el estanque irregular de Iguanera (REB-14, cff54e90) es sitio de pesca y sus bancos de
// peces se reparten también por los lóbulos, no sólo por el círculo principal.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadWorldData } from '../../src/data/worldData';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { waterDistance } from '../../src/sim/navGrid';
import { Rng } from '../../src/core/rng';
import { ShoalField } from '../../src/sim/shoals';
import { World } from '../../src/sim/world';

const data = loadGameData();
const spot = data.rpg.fishing.spots['estanque_iguanera']!;
const rules = data.rpg.fishing.rules.shoals!;

describe('PN1-20 · estanque de Iguanera', () => {
    it('el sitio de pesca tiene la misma forma que el estanque del terreno', () => {
        expect(spot).toBeDefined();
        const pond = loadWorldData().terrain.ponds.find((p) => p.x === spot.x && p.y === spot.y);
        expect(pond).toBeDefined();
        expect(spot.radius).toBe(pond!.radius);
        expect(spot.lobes).toEqual(pond!.lobes);
    });

    it('los bancos quedan enteros dentro del agua y algunos nadan en los lóbulos', () => {
        let inLobes = 0;
        for (let seed = 1; seed <= 20; seed++) {
            const f = new ShoalField([spot], rules, seed);
            for (const s of f.list) {
                expect(waterDistance(spot, s) + s.radius, `semilla ${seed}`).toBeLessThanOrEqual(-spot.radius * 0.2 + 1e-9);
                if (Math.hypot(s.x - spot.x, s.y - spot.y) > spot.radius * 0.8) inLobes++;
            }
            for (const fish of f.fish) expect(waterDistance(spot, fish)).toBeLessThan(0);
        }
        expect(inLobes).toBeGreaterThan(0);
    });

    it('al pescar en un banco de un lóbulo el corcho cae en ese banco', () => {
        for (let seed = 1; seed <= 40; seed++) {
            const rng = new Rng(seed);
            const s = new GameSession(data.rpg, Character.create(data.rpg, 'storm_weaver', 'Prueba', rng), rng);
            const w = new World(data, { encounter: false, character: s.character, seed });
            s.attach(w);
            const shoal = w.shoals!.list.find(
                (x) => x.spotId === spot.id && Math.hypot(x.x - spot.x, x.y - spot.y) > spot.radius * 0.8,
            );
            if (!shoal) continue;
            // De pie en la orilla, a 2 m del agua más cercana al banco.
            const dx = shoal.x - spot.x;
            const dy = shoal.y - spot.y;
            const d = Math.hypot(dx, dy);
            let k = d;
            while (waterDistance(spot, { x: spot.x + (dx / d) * k, y: spot.y + (dy / d) * k }) < 2) k += 0.25;
            w.player.pos = { x: spot.x + (dx / d) * k, y: spot.y + (dy / d) * k };
            w.player.prevPos = { ...w.player.pos };
            expect(w.commandFish({ x: shoal.x, y: shoal.y })).toBe(true);
            expect(w.fishing?.spotId).toBe(spot.id);
            expect(w.fishing!.shoalId).toBe(shoal.id);
            expect(Math.hypot(w.fishing!.bobber.x - shoal.x, w.fishing!.bobber.y - shoal.y)).toBeLessThan(1e-9);
            return;
        }
        throw new Error('ninguna semilla puso un banco en un lóbulo');
    });
});
