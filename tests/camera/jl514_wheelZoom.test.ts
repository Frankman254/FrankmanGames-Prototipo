import { describe, expect, it } from 'vitest';
import { wheelNotches, zoomDistance } from '../../src/camera/feel';

describe('JL-514: rueda y distancia de zoom', () => {
    describe('wheelNotches', () => {
        it('normaliza la rueda del ratón y acumula los eventos pequeños del trackpad', () => {
            expect(wheelNotches(100)).toBeCloseTo(1);
            expect(wheelNotches(-100)).toBeCloseTo(-1);

            const trackpadNotches = Array.from({ length: 25 }, () => wheelNotches(4)).reduce(
                (sum, notches) => sum + notches,
                0,
            );
            expect(trackpadNotches).toBeCloseTo(1);
        });

        it('interpreta los modos línea y página y limita cada evento', () => {
            expect(wheelNotches(3, 1)).toBeCloseTo(1);
            expect(wheelNotches(-3, 1)).toBeCloseTo(-1);
            expect(wheelNotches(1, 2)).toBe(1);
            expect(wheelNotches(5000)).toBe(1.5);
            expect(wheelNotches(-5000)).toBe(-1.5);
        });

        it('devuelve cero para deltas nulos o no finitos', () => {
            expect(wheelNotches(0)).toBe(0);
            expect(wheelNotches(Number.NaN)).toBe(0);
            expect(wheelNotches(Number.POSITIVE_INFINITY)).toBe(0);
            expect(wheelNotches(Number.NEGATIVE_INFINITY)).toBe(0);
        });
    });

    describe('zoomDistance', () => {
        it('escala la distancia multiplicativamente en ambas direcciones', () => {
            expect(zoomDistance(20, 1, 1.12, 2.5, 70)).toBeCloseTo(22.4);
            expect(zoomDistance(20, -1, 1.12, 2.5, 70)).toBeCloseTo(20 / 1.12);
        });

        it('respeta los límites mínimo y máximo, incluso si la distancia actual ya los excede', () => {
            expect(zoomDistance(3, -10, 1.12, 2.5, 70)).toBe(2.5);
            expect(zoomDistance(60, 10, 1.12, 2.5, 70)).toBe(70);
            expect(zoomDistance(2.5, -1, 1.12, 2.5, 70)).toBe(2.5);
            expect(zoomDistance(70, 1, 1.12, 2.5, 70)).toBe(70);
            expect(zoomDistance(1, 0, 1.12, 2.5, 70)).toBe(2.5);
            expect(zoomDistance(80, 0, 1.12, 2.5, 70)).toBe(70);
        });
    });
});