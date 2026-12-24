import { describe, expect, it } from 'vitest';
import { fitZoom, floorView } from '../../src/ui/map/floorView';

const grid = { cols: 100, rows: 50, cellSize: 0.5 };
const size = { w: 400, h: 300 };

describe('mapa del piso: encuadre (creador, 2026-12-24)', () => {
    it('el jugador sale en el centro sin arrastrar y el norte queda arriba', () => {
        const v = floorView(grid, { x: 10, y: 10 }, size, 1, { x: 0, y: 0 });
        expect(v.toScreen({ x: 10, y: 10 })).toEqual({ x: 200, y: 150 });
        expect(v.toScreen({ x: 10, y: 12 }).y).toBeLessThan(150);
        expect(v.toScreen({ x: 12, y: 10 }).x).toBeGreaterThan(200);
    });

    it('al arrastrar, el jugador se mueve lo mismo que el suelo y los iconos', () => {
        const at = { x: 10, y: 10 };
        const chest = { x: 17, y: 4 };
        const a = floorView(grid, at, size, 2, { x: 0, y: 0 });
        const b = floorView(grid, at, size, 2, { x: 35, y: -20 });
        for (const p of [at, chest, { x: 0, y: 0 }]) {
            expect(b.toScreen(p).x - a.toScreen(p).x).toBeCloseTo(35);
            expect(b.toScreen(p).y - a.toScreen(p).y).toBeCloseTo(-20);
        }
    });

    it('con zoom 1 cabe el piso entero', () => {
        const v = floorView(grid, { x: 0, y: 0 }, size, 1, { x: 0, y: 0 });
        expect(v.pixelsPerMeter * 50).toBeLessThanOrEqual(400);
        expect(v.pixelsPerMeter * 25).toBeLessThanOrEqual(300);
    });

    it('al abrir cabe todo lo descubierto, y se acerca si es poco', () => {
        const g = { ...grid, originX: 0, originY: 0 };
        const at = { x: 10, y: 10 };
        const near = fitZoom(g, (c, r) => c === 24 && r === 20, at, size);
        const all = fitZoom(g, () => true, at, size);
        expect(near).toBeGreaterThan(all);
        const v = floorView(grid, at, size, all, { x: 0, y: 0 });
        for (const p of [{ x: 0, y: 0 }, { x: 50, y: 25 }]) {
            const q = v.toScreen(p);
            expect(q.x).toBeGreaterThanOrEqual(0);
            expect(q.x).toBeLessThanOrEqual(400);
            expect(q.y).toBeGreaterThanOrEqual(0);
            expect(q.y).toBeLessThanOrEqual(300);
        }
    });
});
