import { describe, expect, it } from 'vitest';
import { farVertexHeight, nearFloor } from '../../src/render/farWorldView';

// La malla lejana (cada 24 m) tapaba Iguanera como una bruma: quedaba por encima del suelo
// de las páginas. Su suelo de referencia es el mínimo del terreno de cerca bajo sus triángulos.
describe('nearFloor', () => {
    const bounds = { x0: 0, z0: 0, x1: 240, z1: 240 };

    it('toma el punto más bajo que tocan los triángulos del vértice', () => {
        // Un hoyo a 20 m del vértice (48, 48): entre vértices, no sobre ninguno.
        const height = (x: number, z: number): number => (x === 60 && z === 36 ? -5 : 1);
        const floor = nearFloor({ bounds, height }, 0, 0);
        expect(floor(2, 2)).toBe(-5);
        // A más de un paso del hoyo, no cuenta.
        expect(floor(5, 5)).toBe(1);
    });

    it('no hay suelo de cerca lejos de las páginas', () => {
        const floor = nearFloor({ bounds, height: () => 0 }, -480, -480);
        expect(floor(0, 0)).toBeNull();
        // Vértice a un paso del borde: sus triángulos llegan a las páginas.
        expect(floor(19, 19)).toBe(0);
    });
});

// ISLA-03: la costa lejana de enfrente era una placa plana a «mar + 1 m» con espuma en el borde.
describe('farVertexHeight', () => {
    it('en tierra sigue el suelo de cerca, siempre por debajo', () => {
        expect(farVertexHeight(1, false, 30)).toBe(28);
        expect(farVertexHeight(1, false, 5)).toBe(3);
        // En la orilla el mínimo cae bajo el mar y la malla también.
        expect(farVertexHeight(1, false, -4)).toBe(-6);
    });

    it('nunca sube por encima del suelo de cerca (no tapa Iguanera)', () => {
        for (const [h, low] of [[40, 10], [12, 12], [-3, 0]] as const) {
            expect(farVertexHeight(h, false, low)).toBeLessThan(low);
            expect(farVertexHeight(h, true, low)).toBeLessThan(low);
        }
    });

    it('en el mar o fuera de las páginas no cambia', () => {
        expect(farVertexHeight(-14, true, 5)).toBe(-14);
        expect(farVertexHeight(7, false, null)).toBe(7);
    });
});
