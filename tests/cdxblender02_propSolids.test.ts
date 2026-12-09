// CDX-BLENDER-02: la Piedra Pintada tallada se camina por dentro; bloquean pilares y altar.
import { describe, expect, it } from 'vitest';
import vegJson from '../data/vegetation.json';
import { parseVegetation } from '../src/data/worldSchema';
import { propObstacles } from '../src/world/scatter';

const inside = (o: { x: number; y: number; w: number; d: number }, x: number, y: number): boolean =>
    Math.abs(x - o.x) <= o.w / 2 && Math.abs(y - o.y) <= o.d / 2;

describe('solids de un prop', () => {
    it('sin solids bloquea la huella entera', () => {
        expect(propObstacles({ x: 10, y: 20, w: 4, d: 2, rotDeg: 90 })).toEqual([{ x: 10, y: 20, w: 4, d: 2 }]);
    });

    it('gira las cajas con el prop, como los grupos', () => {
        const [o] = propObstacles({ x: 0, y: 0, w: 9, d: 9, rotDeg: 90, solids: [{ x: 3, y: 0, w: 1, d: 2 }] });
        expect(o!.x).toBeCloseTo(0);
        expect(o!.y).toBeCloseTo(-3);
        expect([o!.w, o!.d]).toEqual([2, 1]);
    });

    it('la Piedra tallada de Iguanera deja el piso libre y los pilares sólidos', () => {
        const veg = parseVegetation(vegJson);
        const p = veg.props.find((q) => q.model === 'piedra_candidata_3')!;
        expect(p.w).toBeGreaterThanOrEqual(8.9);
        const obs = propObstacles(p);
        const blocked = (dx: number, dy: number): boolean => obs.some((o) => inside(o, p.x + dx, p.y + dy));
        // Pilares a 3,55 m en los cuatro ejes y el altar del centro.
        for (const [dx, dy] of [[3.55, 0], [-3.55, 0], [0, 3.55], [0, -3.55], [0, 0]]) expect(blocked(dx!, dy!)).toBe(true);
        // Piso entre el altar y los pilares, y entre pilares hacia fuera.
        for (const [dx, dy] of [[2.2, 0], [0, -2.2], [2.5, 2.5], [-3, -3], [4, 4]]) expect(blocked(dx!, dy!)).toBe(false);
    });
});
