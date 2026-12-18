// PN1-06: salida de Iguanera en lancha. Muelles pisables sobre el agua y un viaje de atraque a
// atraque a velocidad constante, con Nena a bordo y el pasaje a partir del segundo viaje.
import { describe, expect, it } from 'vitest';
import stonesJson from '../../data/stones.json';
import terrainJson from '../../data/terrain.json';
import {
    BOAT_SPEED,
    BoatRide,
    boatClicked,
    boatFare,
    boatReturn,
    canBoard,
    parseBoatState,
    parseBoats,
    routeAt,
} from '../../src/world/boats';
import { onPier, pierAt, pierSections, PIER_SECTION, type PierDef } from '../../src/world/piers';
import { parseTerrain } from '../../src/data/worldSchema';

const boats = parseBoats(stonesJson);
const piers = parseTerrain(terrainJson).piers ?? [];
const ida = boats.find((b) => b.id === 'iguanera_pedasol')!;
const vuelta = boats.find((b) => b.id === 'pedasol_iguanera')!;

describe('PN1-06 · datos de la lancha y los muelles', () => {
    it('hay un muelle en cada orilla y cada punto de subida y de llegada cae en uno', () => {
        expect(piers.length).toBeGreaterThanOrEqual(2);
        for (const b of boats) {
            expect(pierAt(piers, b.x, b.y), `${b.id}: subida`).not.toBeNull();
            expect(pierAt(piers, b.to.x, b.to.y), `${b.id}: llegada`).not.toBeNull();
            expect(b.boatman && pierAt(piers, b.boatman.x, b.boatman.y), `${b.id}: Nena`).toBeTruthy();
        }
    });

    it('la lancha atraca al costado del muelle, no encima ni lejos', () => {
        for (const b of boats) {
            const pier = pierAt(piers, b.x, b.y)!;
            expect(onPier(pier, b.boat.x, b.boat.y)).toBe(false);
            expect(onPier(pier, b.boat.x, b.boat.y, 2)).toBe(true);
            expect(canBoard(b, { x: b.x, y: b.y })).toBe(true);
        }
    });

    it('ida y vuelta son pareja: cada una llega al muelle de la otra', () => {
        expect(boatReturn(boats, ida)?.id).toBe(vuelta.id);
        expect(boatReturn(boats, vuelta)?.id).toBe(ida.id);
    });

    it('un clic en la lancha misma cuenta como subir', () => {
        expect(boatClicked(boats, ida.boat)?.id).toBe(ida.id);
        expect(boatClicked(boats, vuelta.boat)?.id).toBe(vuelta.id);
        expect(boatClicked(boats, { x: 0, y: 0 })).toBeNull();
    });

    it('los tramos de muelle cubren el tablado de punta a punta', () => {
        const p: PierDef = { x0: 0, y0: 0, x1: 20, y1: 2.8, deck: 0.75 };
        const s = pierSections(p);
        expect(s.length).toBe(Math.ceil(20 / PIER_SECTION.length));
        expect(s[0]!.x - PIER_SECTION.length / 2).toBeCloseTo(0);
        expect(s.at(-1)!.x + PIER_SECTION.length / 2).toBeCloseTo(20);
        for (const t of s) expect(t.y).toBeCloseTo(1.4);
    });
});

describe('PN1-06 · el viaje', () => {
    it('sube Nena, navega a velocidad constante y deja al jugador en el borde del otro muelle', () => {
        const r = new BoatRide(ida, vuelta, ida.boatman, { x: ida.x, y: ida.y });
        expect(r.phase).toBe('embark');
        expect(r.boat).toMatchObject({ x: ida.boat.x, y: ida.boat.y });
        r.update(2);
        expect(r.phase).toBe('sail');
        const a = r.boat;
        r.update(1);
        const b = r.boat;
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(BOAT_SPEED, 0);
        // Jugador y Nena van subidos a la lancha, cerca de su centro.
        expect(Math.hypot(r.player.x - b.x, r.player.y - b.y)).toBeLessThan(2.5);
        expect(Math.hypot(r.boatman!.x - b.x, r.boatman!.y - b.y)).toBeLessThan(2.5);
        for (let i = 0; i < 200 && r.phase !== 'done'; i++) r.update(0.25);
        expect(r.phase).toBe('done');
        expect(r.player).toEqual(ida.to);
        expect(r.boatman).toEqual({ x: vuelta.boatman!.x, y: vuelta.boatman!.y });
        expect(r.boat).toMatchObject({ x: vuelta.boat.x, y: vuelta.boat.y });
    });

    it('se puede saltar', () => {
        const r = new BoatRide(ida, vuelta, ida.boatman, { x: ida.x, y: ida.y });
        r.update(5);
        r.skip();
        expect(r.phase).toBe('done');
        expect(r.player).toEqual(ida.to);
    });

    it('el cruce dura entre 15 y 45 s', () => {
        const r = new BoatRide(ida, vuelta, null, { x: ida.x, y: ida.y });
        expect(r.seconds).toBeGreaterThan(15);
        expect(r.seconds).toBeLessThan(45);
    });

    it('la ruta pasa por agua: ningún tramo atraviesa un muelle', () => {
        const r = new BoatRide(ida, vuelta, null, { x: ida.x, y: ida.y });
        for (let s = 0; s <= r.length; s += 1) {
            const p = routeAt(r.route, s);
            expect(pierAt(piers, p.x, p.y), `s=${s}`).toBeNull();
        }
    });
});

describe('PN1-06 · pasaje', () => {
    it('el primer cruce es el de la misión; los siguientes cuestan 10 monedas', () => {
        const fresh = parseBoatState(null, boats);
        expect(fresh).toEqual({ dock: ida.id, trips: 0 });
        expect(boatFare(ida, fresh)).toBe(0);
        expect(boatFare(vuelta, { dock: vuelta.id, trips: 1 })).toBe(10);
        expect(boatFare(ida, { dock: ida.id, trips: 2 })).toBe(10);
    });

    it('un estado guardado roto vuelve al muelle de la isla', () => {
        expect(parseBoatState({ dock: 'nada', trips: -3 }, boats)).toEqual({ dock: ida.id, trips: 0 });
        expect(parseBoatState({ dock: vuelta.id, trips: 4.7 }, boats)).toEqual({ dock: vuelta.id, trips: 4 });
    });
});

describe('PN1-06 · rumbo', () => {
    it('navega de proa: el motor (+X del modelo, donde va Nena) queda detrás', () => {
        const r = new BoatRide(ida, vuelta, ida.boatman, { x: ida.x, y: ida.y });
        r.update(2 + 5);
        const a = r.boat;
        r.update(0.5);
        const b = r.boat;
        const man = r.boatman!;
        // Nena queda al lado contrario del avance.
        expect((man.x - b.x) * (b.x - a.x) + (man.y - b.y) * (b.y - a.y)).toBeLessThan(0);
    });
});
