// CDX-BLENDER-02: la Piedra Pintada tallada se camina por dentro; bloquean pilares y altar.
import { describe, expect, it } from 'vitest';
import { NavGrid } from '../../src/sim/navGrid';
import { Pathfinder } from '../../src/sim/pathfinder';
import { propObstacles } from '../../src/world/scatter';
import { prepareStoneArrival, stoneObstacles } from '../../src/world/stones';

const inside = (o: { x: number; y: number; w: number; d: number }, x: number, y: number): boolean =>
    Math.abs(x - o.x) <= o.w / 2 && Math.abs(y - o.y) <= o.d / 2;

describe('solids de un prop', () => {
    it('sin solids bloquea la huella entera', () => {
        expect(propObstacles({ x: 10, y: 20, w: 4, d: 2, rotDeg: 90 })).toEqual([{ x: 10, y: 20, w: 4, d: 2 }]);
    });

    it('con solids bloquea sólo sus cajas, giradas con el prop', () => {
        const [o] = propObstacles({ x: 0, y: 0, w: 9, d: 9, rotDeg: 90, solids: [{ x: 3, y: 0, w: 1, d: 2 }] });
        expect(o!.x).toBeCloseTo(0);
        expect(o!.y).toBeCloseTo(-3);
        expect([o!.w, o!.d]).toEqual([2, 1]);
    });
});

describe('Piedra de viaje tallada', () => {
    const at = { x: 50, y: 50 };
    const obs = stoneObstacles(at);
    const blocked = (dx: number, dy: number): boolean => obs.some((o) => inside(o, at.x + dx, at.y + dy));

    it('pilares y altar sólidos, piso libre', () => {
        for (const [dx, dy] of [[3.55, 0], [-3.55, 0], [0, 3.55], [0, -3.55], [0, 0]]) expect(blocked(dx!, dy!)).toBe(true);
        for (const [dx, dy] of [[2.2, 0], [0, -2.2], [2.5, 2.5], [-3, -3], [4, 4]]) expect(blocked(dx!, dy!)).toBe(false);
    });

    it('en la rejilla se llega al piso desde fuera y la llegada cae en él', () => {
        const grid = new NavGrid(100, 100, 0.5);
        for (const o of obs) grid.stamp(o);
        expect(grid.walkable({ x: at.x, y: at.y })).toBe(false);
        expect(grid.walkable({ x: at.x + 3.55, y: at.y })).toBe(false);
        expect(grid.walkable({ x: at.x + 2.3, y: at.y + 2.3 })).toBe(true);
        const nav = {
            ensure: () => {},
            nearestWalkable: (p: { x: number; y: number }) => grid.nearestWalkable(p),
            center: (c: number) => grid.center(c),
        };
        const r = prepareStoneArrival({ id: 'p', name: 'P', x: at.x, y: at.y }, at, nav, 4, true)!;
        expect(r.stone).toEqual(at);
        expect(Math.hypot(r.arrival.x - at.x, r.arrival.y - at.y)).toBeLessThan(4.4);
        expect(grid.walkable(r.arrival)).toBe(true);
        const cell = (p: { x: number; y: number }) => { const c = grid.cellOf(p); return grid.index(c.cx, c.cy); };
        expect(new Pathfinder(grid).searchCells(cell(r.arrival), cell({ x: at.x + 8, y: at.y + 8 }))).not.toBeNull();
    });
});
