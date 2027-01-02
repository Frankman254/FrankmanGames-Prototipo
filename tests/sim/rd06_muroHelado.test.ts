// RD-06 (creador, 2026-12-04, experimental): Retroceso helado deja un muro rectangular sólido y
// temporal donde estaba el lanzador. Bloquea el paso, los enemigos lo rodean y caduca.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { NavGrid } from '../../src/sim/navGrid';
import { Pathfinder } from '../../src/sim/pathfinder';
import { Rng } from '../../src/core/rng';
import { dist } from '../../src/core/vec2';
import { wallDistance, WallSystem } from '../../src/sim/walls';
import { World } from '../../src/sim/world';
import { prepareSpells } from '../levels';

const DT = 1 / 60;
const SPEC = { length: 4, thickness: 0.8, duration: 4 };

function open(): NavGrid {
    return NavGrid.fromObstacles(40, 40, 0.5, [{ x: 30, y: 30, w: 2, d: 2 }], 0.4);
}

describe('RD-06: muro temporal en la rejilla', () => {
    it('bloquea sus celdas mientras dura y las suelta al caducar', () => {
        const g = open();
        const walls = new WallSystem(g, 0.4);
        walls.add({ x: 20, y: 20 }, 0, SPEC);
        expect(g.walkable({ x: 20, y: 20 })).toBe(false);
        expect(g.walkable({ x: 20, y: 21.9 })).toBe(false);
        expect(g.walkable({ x: 20, y: 23.5 })).toBe(true);
        walls.tick(SPEC.duration - 0.1);
        expect(walls.list).toHaveLength(1);
        expect(g.walkable({ x: 20, y: 20 })).toBe(false);
        walls.tick(0.2);
        expect(walls.list).toHaveLength(0);
        expect(g.walkable({ x: 20, y: 20 })).toBe(true);
    });

    it('ningún punto libre queda a menos del radio de navegación del muro (también girado)', () => {
        const g = open();
        const walls = new WallSystem(g, 0.4);
        const w = walls.add({ x: 20, y: 20 }, Math.PI / 5, SPEC);
        for (let x = 15; x <= 25; x += 0.1)
            for (let y = 15; y <= 25; y += 0.1)
                if (g.walkable({ x, y })) expect(wallDistance(w, { x, y })).toBeGreaterThanOrEqual(0.4 - 1e-9);
    });

    it('dos muros que se pisan no se borran entre sí, y no tocan los obstáculos fijos', () => {
        const g = open();
        const walls = new WallSystem(g, 0.4);
        walls.add({ x: 20, y: 20 }, 0, SPEC);
        walls.tick(2);
        walls.add({ x: 20, y: 20 }, Math.PI / 2, SPEC);
        walls.tick(2.1); // caduca el primero
        expect(walls.list).toHaveLength(1);
        expect(g.walkable({ x: 20, y: 20 })).toBe(false);
        walls.clear();
        expect(g.walkable({ x: 20, y: 20 })).toBe(true);
        expect(g.walkable({ x: 30, y: 30 })).toBe(false);
    });

    it('el A* lo rodea y la línea de visión no lo cruza', () => {
        const g = open();
        const pf = new Pathfinder(g);
        const walls = new WallSystem(g, 0.4);
        const w = walls.add({ x: 20, y: 20 }, 0, SPEC);
        expect(g.lineOfSight({ x: 17, y: 20 }, { x: 23, y: 20 })).toBe(false);
        const path = pf.findPath({ x: 17, y: 20 }, { x: 23, y: 20 });
        expect(path.length).toBeGreaterThan(0);
        let prev = { x: 17, y: 20 };
        for (const p of path) {
            for (let t = 0; t <= 1; t += 0.05) {
                const q = { x: prev.x + (p.x - prev.x) * t, y: prev.y + (p.y - prev.y) * t };
                expect(wallDistance(w, q)).toBeGreaterThan(0);
            }
            prev = p;
        }
    });
});

function arena(): World {
    const data = loadGameData();
    const rng = new Rng(1);
    const s = new GameSession(data.rpg, Character.create(data.rpg, 'storm_weaver', 'Prueba', rng), rng);
    const w = new World(data, { encounter: false, character: s.character, seed: 1 });
    s.attach(w);
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    prepareSpells(w.character, 'frost_recoil');
    return w;
}

const aim = (x: number, y: number) => ({ point: { x, y }, targetId: null });

describe('RD-06: Retroceso helado deja el muro', () => {
    it('el muro queda donde estaba el lanzador, de cara al cursor, y el lanzador salta detrás', () => {
        const w = arena();
        expect(w.commandCast('frost_recoil', aim(14, 10))).toBeNull();
        expect(w.walls.list).toHaveLength(1);
        const wall = w.walls.list[0]!;
        expect(dist(wall.center, { x: 10, y: 10 })).toBeLessThan(1e-6);
        expect(Math.cos(wall.dir)).toBeCloseTo(1, 6);
        expect(wall.length).toBe(4);
        expect(w.grid.walkable({ x: 10, y: 10 })).toBe(false);
        expect(w.player.pos.x).toBeCloseTo(5, 1);
    });

    it('un enemigo dentro del muro sale por su lado, el del cursor', () => {
        const w = arena();
        const e = w.spawnEnemy('melee', { x: 10.3, y: 10 });
        w.commandCast('frost_recoil', aim(14, 10));
        expect(w.grid.walkable(e.pos)).toBe(true);
        expect(e.pos.x).toBeGreaterThan(10.4);
    });

    it('el enemigo no lo atraviesa: lo rodea para llegar al lanzador', () => {
        const w = arena();
        const e = w.spawnEnemy('melee', { x: 12.5, y: 10 });
        w.commandCast('frost_recoil', aim(14, 10));
        const wall = w.walls.list[0]!;
        let maxSide = 0;
        let closest = Infinity;
        for (let i = 0; i < Math.round(3.5 / DT); i++) {
            w.tick(DT);
            w.drainEvents();
            expect(wallDistance(wall, e.pos)).toBeGreaterThan(0);
            maxSide = Math.max(maxSide, Math.abs(e.pos.y - 10));
            closest = Math.min(closest, dist(e.pos, w.player.pos));
        }
        expect(maxSide).toBeGreaterThan(SPEC.length / 2);
        expect(closest).toBeLessThan(2.5);
    });

    it('caduca a los 4 s y la celda vuelve a pisarse', () => {
        const w = arena();
        w.commandCast('frost_recoil', aim(14, 10));
        for (let i = 0; i < Math.round(3.9 / DT); i++) w.tick(DT);
        expect(w.walls.list).toHaveLength(1);
        for (let i = 0; i < Math.round(0.2 / DT); i++) w.tick(DT);
        expect(w.walls.list).toHaveLength(0);
        expect(w.grid.walkable({ x: 10, y: 10 })).toBe(true);
    });

    it('el muro no cambia el daño ni el coste del hechizo', () => {
        const data = loadGameData();
        const s = data.rpg.spells['frost_recoil']!;
        // Cifra del sistema de puntos (creador, 2027-01-01): cuesta lo mismo a cualquier nivel.
        expect(s.resourceCost).toBe(45);
        const dmg = s.effects.find((x) => x.type === 'damage');
        expect(dmg).toMatchObject({ min: 9, max: 12 });
        expect(s.effects.find((x) => x.type === 'wall')).toEqual({ type: 'wall', ...SPEC });
    });
});
