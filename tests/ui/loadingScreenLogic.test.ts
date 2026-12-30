import { describe, expect, it } from 'vitest';
import {
    CRYPT_ONLY_TIPS,
    LOADING_TIPS,
    loadingProgressPercent,
    nextLoadingTipIndex,
    nextLoadingTipIndexFor,
    resolveStage,
    selectLoadingBackground,
    STAGE_STYLES,
    stageStep,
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

describe('nextLoadingTipIndexFor (PN1-26: la Cueva no habla de la cripta)', () => {
    const walk = (zone: string | undefined) => {
        const seen = new Set<string>();
        let i = 0;
        for (let k = 0; k < LOADING_TIPS.length * 2; k++) {
            i = nextLoadingTipIndexFor(i, zone);
            seen.add(LOADING_TIPS[i]!);
        }
        return seen;
    };

    it('los consejos de la cripta son los que la nombran', () => {
        expect([...CRYPT_ONLY_TIPS]).toEqual(LOADING_TIPS.filter((t) => t.toLowerCase().includes('cripta')));
        expect(CRYPT_ONLY_TIPS.size).toBe(2);
    });

    it('fuera de la Cripta (la Cueva usa la zona de fuera) nunca sale un consejo de la cripta', () => {
        for (const zone of ['sabanas_cocuyera', 'iguanera', undefined]) {
            const seen = walk(zone);
            for (const t of CRYPT_ONLY_TIPS) expect(seen.has(t)).toBe(false);
            expect(seen.size).toBe(LOADING_TIPS.length - CRYPT_ONLY_TIPS.size);
        }
    });

    it('en la Cripta salen todos, en el mismo orden que antes', () => {
        expect(walk('crypt').size).toBe(LOADING_TIPS.length);
        expect(LOADING_TIPS.map((_, i) => nextLoadingTipIndexFor(i, 'crypt'))).toEqual(
            LOADING_TIPS.map((_, i) => nextLoadingTipIndex(i)),
        );
    });
});

describe('pantallas de carga de Codex', () => {
    it('«variada» reparte las seis sin repetir la última; un diseño elegido sale siempre', () => {
        const seen = new Set([0, 0.2, 0.4, 0.6, 0.8, 0.99].map((r) => resolveStage('variada', r)));
        expect(seen.size).toBe(STAGE_STYLES.length);
        for (const last of STAGE_STYLES)
            for (const r of [0, 0.5, 1]) expect(resolveStage('variada', r, last)).not.toBe(last);
        expect(resolveStage('faro', 0, 'faro')).toBe('faro');
        for (const old of ['clasico', 'postal', 'panoramico', undefined]) expect(resolveStage(old, 0)).toBeNull();
    });

    it('el número persigue el avance real, no se adelanta ni retrocede', () => {
        let shown = 0.03;
        for (let i = 0; i < 120; i++) {
            const next = stageStep(shown, 0.5, 1 / 60, false);
            expect(next).toBeGreaterThanOrEqual(shown);
            expect(next).toBeLessThanOrEqual(0.5);
            shown = next;
        }
        expect(shown).toBeGreaterThan(0.49);
        expect(stageStep(0.6, 0.5, 1, false)).toBe(0.6);
    });
});
