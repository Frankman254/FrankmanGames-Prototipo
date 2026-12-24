// Empujes suaves (creador, 2026-12-24): el modelo recorre el camino; la simulación ya está allí.
import { describe, expect, it } from 'vitest';
import { VisualSlide } from '../../src/render/visualSlide';

const DT = 1 / 60;
const still = (x: number, y = 0) => ({ pos: { x, y }, prevPos: { x, y } });

describe('VisualSlide', () => {
    it('un empujón de 4 m se recorre avanzando siempre, sin saltos, y acaba en el sitio real', () => {
        const s = new VisualSlide();
        const out = { x: 0, y: 0 };
        s.at(1, still(0), 1, DT, out);
        // El paso del empujón, y después el cuerpo quieto.
        const xs = [s.at(1, { pos: { x: 4, y: 0 }, prevPos: { x: 0, y: 0 } }, 0.3, DT, out).x];
        for (let i = 0; i < 30; i++) xs.push(s.at(1, still(4), 0.5, DT, out).x);
        expect(xs[0]).toBeLessThan(0.7);
        for (let i = 1; i < xs.length; i++) {
            expect(xs[i]!).toBeGreaterThanOrEqual(xs[i - 1]! - 1e-9);
            expect(xs[i]! - xs[i - 1]!).toBeLessThan(0.7);
        }
        expect(xs.at(-1)).toBeCloseTo(4, 6);
        expect(s.shown(1)).toBeNull();
    });

    it('correr se dibuja igual que antes: interpolado y sin retraso', () => {
        const s = new VisualSlide();
        const out = { x: 0, y: 0 };
        for (let i = 0; i < 60; i++) {
            const a = i * 0.15;
            const p = s.at(1, { prevPos: { x: a, y: 0 }, pos: { x: a + 0.15, y: 0 } }, 0.5, DT, out);
            expect(p.x).toBeCloseTo(a + 0.075, 6);
        }
    });

    it('un teletransporte y un cambio de sitio lejano se ven de golpe', () => {
        const s = new VisualSlide();
        const out = { x: 0, y: 0 };
        s.at(1, still(0), 1, DT, out);
        s.teleported(1);
        expect(s.at(1, still(8), 1, DT, out).x).toBe(8);
        expect(s.at(1, still(60), 1, DT, out).x).toBe(60);
    });

    it('dos empujones seguidos parten de donde se le ve, no del sitio real', () => {
        const s = new VisualSlide();
        const out = { x: 0, y: 0 };
        s.at(1, still(0), 1, DT, out);
        let last = s.at(1, still(3), 1, DT, out).x;
        for (let i = 0; i < 4; i++) last = s.at(1, still(3), 1, DT, out).x;
        expect(last).toBeLessThan(3);
        expect(Math.abs(s.at(1, still(6), 1, DT, out).x - last)).toBeLessThan(0.8);
    });
});
