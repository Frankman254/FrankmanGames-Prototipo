import { describe, expect, it } from 'vitest';
import { cordClipFor, cordRotations, eulerXYZ, flareScale, panelForward, panelOffset, panelScale } from '../src/render/characters/setCordsMath';
import { pieceItemId, skinnedSetUrl } from '../src/render/characters/skinnedSet';

const len = (q: readonly number[]) => Math.hypot(...q);

describe('CDX-PJ-02: controles del ajuar con piel', () => {
    it('Euler XYZ de Blender: un solo eje da el cuaternión de ese eje', () => {
        const q = eulerXYZ(Math.PI / 2, 0, 0);
        expect(q[0]).toBeCloseTo(Math.SQRT1_2);
        expect(q[3]).toBeCloseTo(Math.SQRT1_2);
        expect(len(eulerXYZ(0.3, -0.7, 1.1))).toBeCloseTo(1);
    });
    it('nueve eslabones; correr se mueve más que caminar y el reposo apenas', () => {
        const ang = (c: 'Reposo' | 'Caminar' | 'Correr') =>
            Math.max(...cordRotations(c, 0.3).map(([, q]) => 2 * Math.acos(Math.min(1, Math.abs(q[3])))));
        expect(cordRotations('Correr', 0)).toHaveLength(9);
        expect(ang('Correr')).toBeGreaterThan(ang('Caminar'));
        expect(ang('Caminar')).toBeGreaterThan(ang('Reposo'));
        expect(ang('Correr')).toBeLessThan((6 * Math.PI) / 180);
    });
    it('la falda vuela al correr y los paneles se alzan', () => {
        expect(flareScale('Reposo')).toEqual([1, 1, 1]);
        expect(flareScale('Correr')[2]).toBeGreaterThan(1.3);
        expect(panelScale('Reposo', 0.5, 0)).toEqual([1, 1, 1]);
        expect(panelScale('Correr', 0.5, 0)[1]).toBeLessThan(0.7);
    });
    it('el panel delantero solo se adelanta al correr con la rodilla alta', () => {
        expect(panelForward('Caminar', 0)).toBe(0);
        expect(panelForward('Correr', -0.5)).toBe(0);
        expect(panelForward('Correr', 0)).toBeCloseTo(0.33);
        expect(panelOffset(0, 0.33)[0]).toBeGreaterThan(0);
        expect(panelOffset(1, 0.33)[0]).toBeLessThan(0);
    });
    it('clips del juego y piezas por objeto', () => {
        expect(cordClipFor('run')).toBe('Correr');
        expect(cordClipFor('attack')).toBeNull();
        expect(pieceItemId('player:obj_diablica_espeja_feet__medias')).toBe('diablica_espeja_feet');
        expect(pieceItemId('player:Cara_0')).toBeNull();
    });
    it('cada héroe tiene su archivo del ajuar', () => {
        for (const k of ['cazador', 'centinela', 'oraculo', 'cazador_f', 'centinela_f', 'oraculo_f'])
            expect(skinnedSetUrl('diablica_espeja', k), k).toBeTruthy();
    });
});
