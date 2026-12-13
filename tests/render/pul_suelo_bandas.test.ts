import { describe, expect, it } from 'vitest';
import { PAINT_STYLE, PAINT_STYLE_FRAGMENT_SHADER, outlineNearFactor, paintBandLevel } from '../../src/render/paintStyle';

// PUL-SUELO-01: el escalón duro de las bandas de luz partía el suelo (que cambia de luz
// muy despacio) en manchas amarillas y naranjas de borde neto. El paso entre bandas
// ahora es una rampa suave.
describe('bandas de luz suaves', () => {
    const maxJump = (soft: number) => {
        let worst = 0;
        let prev = paintBandLevel(0, 4, soft);
        for (let i = 1; i <= 2000; i++) {
            const v = paintBandLevel(i / 2000, 4, soft);
            worst = Math.max(worst, Math.abs(v - prev));
            prev = v;
        }
        return worst;
    };

    it('sin suavizado reproduce el escalón de antes', () => {
        for (const lum of [0.1, 0.3, 0.49, 0.6, 0.9]) {
            expect(paintBandLevel(lum, 4, 0)).toBeCloseTo((Math.floor(lum * 4) + 0.5) / 4, 6);
        }
        expect(maxJump(0)).toBeGreaterThan(0.1);
    });

    it('con el suavizado vigente no hay saltos: la luz pasa de banda en rampa', () => {
        expect(PAINT_STYLE.bandSoftness).toBeGreaterThan(0.2);
        expect(PAINT_STYLE.bandSoftness).toBeLessThanOrEqual(0.5);
        expect(maxJump(PAINT_STYLE.bandSoftness)).toBeLessThan(0.002);
    });

    it('conserva el centro de cada banda', () => {
        for (const k of [0, 1, 2, 3]) {
            expect(paintBandLevel((k + 0.5) / 4, 4, PAINT_STYLE.bandSoftness)).toBeCloseTo((k + 0.5) / 4, 6);
        }
    });

    it('el shader usa la misma fórmula y recibe bandSoftness', () => {
        expect(PAINT_STYLE_FRAGMENT_SHADER).toContain('uniform float bandSoftness;');
        expect(PAINT_STYLE_FRAGMENT_SHADER).toContain('float stepped = (j - 0.5 + smoothstep(-w, w, g)) / bands;');
    });
});

// ISLA-03: el desvanecido del contorno era una fracción del plano lejano. Con el plano de
// la isla a 4200 m, árboles y casas a 500 m, ya del color de la niebla, seguían con tinta
// y se leían como recortes de papel. Ahora va en metros, sea cual sea el plano lejano.
describe('contorno que se desvanece en metros', () => {
    const at = (meters: number, maxZ: number) => outlineNearFactor(meters / (0.3 + maxZ), 0.3 + maxZ, PAINT_STYLE.outlineFade);

    it('no depende del plano lejano', () => {
        for (const m of [20, 90, 150, 400]) expect(at(m, 4200)).toBeCloseTo(at(m, 500), 9);
    });

    it('cerca hay contorno entero y donde la niebla ya lo tapó no queda nada', () => {
        expect(at(30, 4200)).toBe(1);
        expect(at(PAINT_STYLE.outlineFade * 3, 4200)).toBe(0);
        expect(at(500, 4200)).toBe(0);
    });

    it('el shader convierte la profundidad a metros', () => {
        expect(PAINT_STYLE_FRAGMENT_SHADER).toContain('uniform float depthRange;');
        expect(PAINT_STYLE_FRAGMENT_SHADER).toContain('smoothstep(outlineFade, outlineFade * 3.0, d * depthRange)');
    });
});
