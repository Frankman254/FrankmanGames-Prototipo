// VEG-VIENTO-01: «Los árboles se mueven como que fuesen gelatina». La fase del viento es la del
// ejemplar (no la de cada vértice), la base queda firme, por encima de la altura de curva la pieza
// solo se inclina y los troncos no tiemblan. Tronco y copa comparten flexión: encajan.
import { describe, expect, it } from 'vitest';
import vegetation from '../../data/vegetation.json';
import { WIND_SWAY_GLSL, windBend, windFlexFor, isWoodyPiece } from '../../src/render/windPlugin';

type Kind = { shape: string; wind: number; pieces: Array<{ piece: string; wind?: number }> };
const kinds = vegetation.kinds as unknown as Record<string, Kind>;

/** Desplazamiento máximo del viejo balanceo (sin temblor ni ráfaga): 0.06·h·(0.5+h). */
const viejo = (h: number, amp: number): number => amp * 0.06 * h * (0.5 + h);
/** El nuevo, con la misma ráfaga y dirección: amplitud × rigidez × curva. */
const nuevo = (h: number, amp: number, kind: string, piece: string): number => {
    const f = windFlexFor(kinds[kind]!.shape, kind, piece);
    return amp * f.stiffness * windBend(h, f.bendHeight);
};

describe('VEG-VIENTO-01: viento por ejemplar', () => {
    it('la fase y la ráfaga salen de la base del ejemplar, no del vértice', () => {
        expect(WIND_SWAY_GLSL).toContain('vec3 windRoot = finalWorld[3].xyz;');
        expect(WIND_SWAY_GLSL).toContain('float phase = windRoot.x * 0.21 + windRoot.z * 0.17;');
        expect(WIND_SWAY_GLSL).toContain('sin(t * 0.31 + windRoot.x * 0.02)');
        expect(WIND_SWAY_GLSL).not.toMatch(/phase = worldPos/);
    });

    it('la curva es firme en la base, continua y recta por encima de la altura de curva', () => {
        expect(windBend(0, 4)).toBe(0);
        expect(windBend(-1, 4)).toBe(0);
        expect(windBend(0.5, 4)).toBeLessThan(0.05);
        const H = 4,
            e = 1e-4;
        expect(windBend(H - e, H)).toBeCloseTo(windBend(H + e, H), 3);
        // Pendiente 1 a ambos lados de la unión: sin codo.
        expect((windBend(H, H) - windBend(H - e, H)) / e).toBeCloseTo(1, 2);
        expect(windBend(H + 2, H) - windBend(H + 1, H)).toBeCloseTo(1, 6);
    });

    it('tronco y copa de cada árbol se doblan igual; solo la copa tiembla', () => {
        for (const [id, k] of Object.entries(kinds)) {
            if (k.shape !== 'tree') continue;
            const flexes = k.pieces.map((p) => windFlexFor(k.shape, id, p.piece));
            for (const f of flexes) {
                expect(f.stiffness, id).toBe(flexes[0]!.stiffness);
                expect(f.bendHeight, id).toBe(flexes[0]!.bendHeight);
            }
            for (const p of k.pieces) {
                const f = windFlexFor(k.shape, id, p.piece);
                expect(f.flutter, `${id}:${p.piece}`).toBe(isWoodyPiece(p.piece) ? 0 : 1);
            }
            expect(
                flexes.some((f) => f.flutter === 0),
                `${id} tiene pieza leñosa`,
            ).toBe(true);
        }
    });

    it('un corotú, un guayacán y una palma de 10 m se inclinan centímetros, no metros', () => {
        for (const [id, piece] of [
            ['corotu', 'v_corotu_copa'],
            ['guayacan', 'v_guayacan_copa'],
            ['palma', 'v_palma_copa'],
        ] as const) {
            const amp = kinds[id]!.wind;
            expect(viejo(10, amp), id).toBeGreaterThan(1.5);
            const d = nuevo(10, amp, id, piece);
            expect(d, id).toBeGreaterThan(0.1);
            expect(d, id).toBeLessThan(0.6);
            // A metro y medio del suelo apenas se mueve.
            expect(nuevo(1.5, amp, id, piece.replace('copa', 'tronco')), id).toBeLessThan(0.02);
        }
        // La palma, más flexible que el corotú.
        expect(nuevo(10, kinds.palma!.wind, 'palma', 'v_palma_copa')).toBeGreaterThan(
            nuevo(10, kinds.corotu!.wind, 'corotu', 'v_corotu_copa'),
        );
    });

    it('la hierba conserva su vaivén', () => {
        const amp = kinds.hierba!.wind;
        expect(nuevo(0.5, amp, 'hierba', 'v_hierba')).toBeCloseTo(viejo(0.5, amp), 6);
    });
});
