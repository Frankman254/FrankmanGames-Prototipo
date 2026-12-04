import { describe, expect, it } from 'vitest';
import {
    LOADING_TIPS,
    loadingProgressPercent,
    nextLoadingTipIndex,
    selectLoadingBackground,
} from '../../src/ui/loadingScreenLogic';

describe('selectLoadingBackground', () => {
    const images = ['iguanera.jpg', 'pedasol.jpg', 'sabanas.jpg'];

    it('reparte todo el intervalo aleatorio entre las imágenes disponibles', () => {
        expect(selectLoadingBackground(images, 0)).toBe('iguanera.jpg');
        expect(selectLoadingBackground(images, 0.34)).toBe('pedasol.jpg');
        expect(selectLoadingBackground(images, 0.67)).toBe('sabanas.jpg');
        expect(selectLoadingBackground(images, 0.9999)).toBe('sabanas.jpg');
    });

    it('tolera catálogos vacíos y valores fuera del intervalo', () => {
        expect(selectLoadingBackground([], 0.5)).toBeNull();
        expect(selectLoadingBackground(images, -1)).toBe('iguanera.jpg');
        expect(selectLoadingBackground(images, 2)).toBe('sabanas.jpg');
        expect(selectLoadingBackground(images, Number.NaN)).toBe('iguanera.jpg');
    });
});

describe('loadingProgressPercent', () => {
    it('acota y redondea el progreso a porcentaje entero', () => {
        expect(loadingProgressPercent(-0.2)).toBe(0);
        expect(loadingProgressPercent(0)).toBe(0);
        expect(loadingProgressPercent(0.126)).toBe(13);
        expect(loadingProgressPercent(1)).toBe(100);
        expect(loadingProgressPercent(1.2)).toBe(100);
    });
});

describe('nextLoadingTipIndex', () => {
    it('recorre cada consejo una vez y vuelve al primero', () => {
        expect(LOADING_TIPS).toHaveLength(9);
        expect(LOADING_TIPS.map((_, index) => nextLoadingTipIndex(index))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 0]);
    });
});
