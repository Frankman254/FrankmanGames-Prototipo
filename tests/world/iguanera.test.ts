import { describe, expect, it } from 'vitest';
import stonesJson from '../../data/stones.json';
import { loadGameData } from '../../src/data';
import { ZoneMap } from '../../src/sim/zones';
import { regionAt } from '../../src/world/atlas';
import { overworld, worldData } from '../fixtures/overworld';
import { BOAT_CLICK_RADIUS, boatAt, canBoard, parseBoats } from '../../src/world/boats';
import { StoneBook, parseStones } from '../../src/world/stones';

const def = parseStones(stonesJson);
const boats = parseBoats(stonesJson);
const atlas = worldData().atlas;

describe('Iguanera, la isla de inicio', () => {
    it('un personaje nuevo empieza en la isla y solo conoce su Piedra', () => {
        expect(def.start).toBe('iguanera');
        const b = new StoneBook(def);
        expect(b.progress).toEqual({ known: ['iguanera'], respawn: 'iguanera' });
    });

    it('un guardado de antes sigue conociendo Villa Raspadura', () => {
        const b = new StoneBook(def, { known: ['garza'], respawn: 'garza' });
        expect(b.progress.known).toEqual(['raspadura', 'garza']);
        expect(new StoneBook(def, { known: [], respawn: 'x' }).progress.respawn).toBe('raspadura');
    });

    it('la isla es de Los Santos, está separada de la costa y su zona va del 1 al 3', () => {
        const island = def.stones.find((s) => s.id === 'iguanera')!;
        expect(regionAt(atlas, island.x, island.y)?.id).toBe('los_santos');
        for (let x = 500; x <= 530; x += 5) expect(regionAt(atlas, x, island.y), `${x}`).toBeNull();
        const z = new ZoneMap(loadGameData().zones).zoneAt({ x: 700, y: 230 })!; // el centro de la isla (la Piedra está en el campamento seguro)
        expect([z.id, z.levelMin, z.levelMax]).toEqual(['iguanera', 1, 3]);
    });

    it('ningún monstruo nace a menos de 40 m de la Piedra ni del muelle (QA Q01)', () => {
        // Los puntos de aparición salen de la zona de cada muestra: en zona segura no nace nada.
        const map = new ZoneMap(loadGameData().zones);
        const island = def.stones.find((s) => s.id === 'iguanera')!;
        const dock = boats.find((b) => b.id === 'iguanera_pedasol')!;
        for (const c of [island, dock]) {
            for (let dy = -40; dy <= 40; dy += 2) {
                for (let dx = -40; dx <= 40; dx += 2) {
                    if (Math.hypot(dx, dy) > 40) continue;
                    const z = map.zoneAt({ x: c.x + dx, y: c.y + dy });
                    if (z) expect(z.safe, `${c.x + dx},${c.y + dy} en ${z.id}`).toBe(true);
                }
            }
        }
    });

    it('las lanchas van y vuelven entre la isla y Pedasol', () => {
        const go = boats.find((b) => b.id === 'iguanera_pedasol')!;
        const back = boats.find((b) => b.id === 'pedasol_iguanera')!;
        // PN1-06: cada una deja en el muelle de la otra, pero lejos del punto donde se embarca.
        for (const [a, b] of [[go, back], [back, go]] as const) {
            const d = Math.hypot(a.to.x - b.x, a.to.y - b.y);
            expect(d, a.id).toBeGreaterThan(BOAT_CLICK_RADIUS);
            expect(d, a.id).toBeLessThan(12);
        }
        expect(boatAt(boats, { x: go.x + 3, y: go.y })?.id).toBe(go.id);
        expect(boatAt(boats, { x: go.x + 6, y: go.y })).toBeNull();
        expect(canBoard(go, { x: go.x + 1, y: go.y })).toBe(true);
        expect(canBoard(go, { x: go.x + 3, y: go.y })).toBe(false);
    });

    it('cada muelle y desembarco tiene una casilla transitable', () => {
        const ow = overworld();
        for (const boat of boats) {
            for (const point of [boat, boat.to]) {
                ow.stream.ensure(point.x - 3, point.y - 3, point.x + 3, point.y + 3);
                expect(ow.grid.walkable(point), `${boat.id}: ${point.x},${point.y}`).toBe(true);
            }
        }
    });
});
