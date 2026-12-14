// J15: nombres completos de monstruos sin recorte — tamaño de la placa de nombre.
// ARQ-05: antes la prueba estimaba anchos a mano y comparaba constantes copiadas;
// ahora llama a `plateSize`, la función que usa enemyView.ts, con una medida de
// texto fija (cada carácter mide 0,6 × tamaño de fuente, como una fuente sans).
import { describe, it, expect } from 'vitest';
import {
    FONT_SIZE_DEFAULT,
    FONT_SIZE_MIN,
    PLANE_WIDTH_DEFAULT,
    PLANE_WIDTH_MAX,
    PLATE_MARGIN,
    PLATE_W_MAX,
    PLATE_W_MIN,
    plateSize,
} from '../../src/render/plateSize';

const measure = (text: string, fontSize: number) => text.length * fontSize * 0.6;

describe('J15: plateSize — el nombre siempre cabe entero', () => {
    it('nombres cortos usan la textura mínima, la fuente por defecto y el plano por defecto', () => {
        expect(plateSize('Rata', measure)).toEqual({
            width: PLATE_W_MIN,
            fontSize: FONT_SIZE_DEFAULT,
            planeWidth: PLANE_WIDTH_DEFAULT,
        });
    });

    it('nombres largos amplían la textura a un múltiplo de 64 sin reducir la fuente', () => {
        const name = 'Duende Tirapiedras Veterano · niv. 50';
        const s = plateSize(name, measure);
        expect(s.fontSize).toBe(FONT_SIZE_DEFAULT);
        expect(s.width % 64).toBe(0);
        expect(s.width).toBeGreaterThan(PLATE_W_MIN);
        expect(s.width).toBeGreaterThanOrEqual(measure(name, s.fontSize) + PLATE_MARGIN * 2);
    });

    it('el plano crece en proporción a la textura', () => {
        // 20 caracteres × 24 px + 28 = 508 → textura de 512 (2× la mínima) → plano 2×.
        const s = plateSize('x'.repeat(20), measure);
        expect(s.width).toBe(512);
        expect(s.planeWidth).toBeCloseTo(PLANE_WIDTH_DEFAULT * 2);
    });

    it('el plano no supera el ancho máximo', () => {
        // 84 × 24 + 28 = 2044 → textura de 2048; 2,4 × 8 = 19,2 m se recorta a 8.
        const s = plateSize('x'.repeat(84), measure);
        expect(s.width).toBe(PLATE_W_MAX);
        expect(s.planeWidth).toBe(PLANE_WIDTH_MAX);
    });

    it('en la textura máxima reduce la fuente hasta que el texto cabe', () => {
        // A 40 px no cabe (100 × 24 + 28 > 2048); a 33 px sí (100 × 19,8 + 28 ≤ 2048).
        const text = 'x'.repeat(100);
        const s = plateSize(text, measure);
        expect(s.width).toBe(PLATE_W_MAX);
        expect(s.fontSize).toBeLessThan(FONT_SIZE_DEFAULT);
        expect(s.fontSize).toBeGreaterThanOrEqual(FONT_SIZE_MIN);
        expect(measure(text, s.fontSize) + PLATE_MARGIN * 2).toBeLessThanOrEqual(PLATE_W_MAX);
        expect(measure(text, s.fontSize + 1) + PLATE_MARGIN * 2).toBeGreaterThan(PLATE_W_MAX);
    });

    it('el margen deja sitio al trazo de 7 px a ambos lados', () => {
        // Un texto que mide justo la textura mínima sin margen ya necesita textura mayor.
        const s = plateSize('m', () => PLATE_W_MIN - PLATE_MARGIN);
        expect(s.width).toBeGreaterThan(PLATE_W_MIN);
    });

    it('si ni con la fuente mínima cabe, usa fuente mínima, textura y plano máximos', () => {
        expect(plateSize('x'.repeat(500), measure)).toEqual({
            width: PLATE_W_MAX,
            fontSize: FONT_SIZE_MIN,
            planeWidth: PLANE_WIDTH_MAX,
        });
    });
});
