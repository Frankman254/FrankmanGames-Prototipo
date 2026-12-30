import { describe, expect, it } from 'vitest';
import { cordClipFor, cordLevels, cordRotations, dampLevels, eulerXYZ, flareScale, panelForward, panelOffset, panelScale } from '../../src/render/characters/setCordsMath';
import { COMPAS_PIECES, coversPart, inSkinnedSet, ISTMO_PIECES, pieceItemId, skinnedSetUrl } from '../../src/render/characters/skinnedSet';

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
    it('la falda se abre al correr sin estirarse como chicle (creador, 2026-12-10)', () => {
        expect(flareScale('Reposo')).toEqual([1, 1, 1]);
        expect(flareScale('Correr')[2]).toBeGreaterThan(1.1);
        expect(flareScale('Correr')[2]).toBeLessThanOrEqual(1.2);
        for (const c of ['Reposo', 'Caminar', 'Correr'] as const) expect(flareScale(c)[0], c).toBe(flareScale(c)[2]);
        expect(panelScale('Reposo', 0.5, 0)).toEqual([1, 1, 1]);
        const y = panelScale('Correr', 0.5, 0)[1];
        expect(y).toBeLessThan(0.95);
        expect(y).toBeGreaterThan(0.8);
    });
    it('al cambiar de clip la intensidad llega poco a poco, igual con pasos grandes o pequeños', () => {
        const from = cordLevels('Reposo');
        const to = cordLevels('Correr');
        const one = dampLevels(from, to, 1 / 60);
        expect(one.lift).toBeGreaterThan(0);
        expect(one.lift).toBeLessThan(to.lift * 0.1);
        let a = from;
        for (let i = 0; i < 4; i++) a = dampLevels(a, to, 1 / 120);
        const b = dampLevels(dampLevels(from, to, 1 / 60), to, 1 / 60);
        expect(a.flare[2]).toBeCloseTo(b.flare[2], 6);
        let c = from;
        for (let i = 0; i < 120; i++) c = dampLevels(c, to, 1 / 60);
        expect(c.run).toBeCloseTo(1, 2);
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
    it('CDX-ICO-12: velo, sayo, sombrero y mochilas ajustados, con archivo para cada héroe', async () => {
        for (const k of ['cazador', 'centinela', 'oraculo', 'cazador_f', 'centinela_f', 'oraculo_f'])
            expect(skinnedSetUrl('istmo', k), k).toBeTruthy();
        const { items } = (await import('../../data/rpg/items.json')).default as unknown as { items: Record<string, unknown> };
        for (const id of Object.keys(ISTMO_PIECES)) expect(items[id], id).toBeTruthy();
        expect(inSkinnedSet('istmo', 'tulivieja_robe')).toBe(true);
        expect(inSkinnedSet('istmo', 'bi_perla_coiba_chest')).toBe(false);
        expect(inSkinnedSet('iguanera', 'iguanera_head')).toBe(true);
        // El sayo tapa la ropa y los emblemas; la mochila, solo el carcaj y su correaje.
        expect(ISTMO_PIECES['tulivieja_robe']!.test('Ropa2')).toBe(true);
        expect(ISTMO_PIECES['tulivieja_robe']!.test('Botas')).toBe(false);
        expect(ISTMO_PIECES['bi_perla_coiba_back']!.test('Identidad_arco_insignia')).toBe(false);
    });
    it('CDX-ICO-12: sombrero, casaca y mochila del Compás, con archivo para cada héroe', async () => {
        for (const k of ['cazador', 'centinela', 'oraculo', 'cazador_f', 'centinela_f', 'oraculo_f'])
            expect(skinnedSetUrl('compas', k), k).toBeTruthy();
        const { items } = (await import('../../data/rpg/items.json')).default as unknown as { items: Record<string, unknown> };
        expect(Object.keys(COMPAS_PIECES)).toHaveLength(9);
        for (const id of Object.keys(COMPAS_PIECES)) expect(items[id], id).toBeTruthy();
        expect(inSkinnedSet('compas', 'tri_compas_aire_hielo_rayo_chest')).toBe(true);
        expect(inSkinnedSet('compas', 'tri_compas_aire_hielo_rayo_hands')).toBe(false);
        expect(coversPart('tri_compas_aire_hielo_rayo_chest', 'Mangas')).toBe(true);
        // El cinto del héroe asomaba a trozos por la casaca.
        expect(coversPart('tri_compas_aire_hielo_rayo_chest', 'Cinto_1')).toBe(true);
        expect(coversPart('tri_compas_aire_hielo_rayo_chest', 'Ropa2')).toBe(false);
        expect(coversPart('tri_compas_aire_hielo_rayo_back', 'Capa')).toBe(true);
    });
});

describe('Bastón de la Diablica Espeja', () => {
    it('es de una mano: cabe en la mano izquierda para llevar dos armas (creador, 2026-12-10)', async () => {
        const { fitsEquipSlot } = await import('../../src/rpg/items');
        const items = (await import('../../data/rpg/items.json')).default as unknown as { items: Record<string, Parameters<typeof fitsEquipSlot>[0]> };
        const staff = items.items['diablica_espeja_staff']!;
        expect(fitsEquipSlot(staff, 'weapon')).toBe(true);
        expect(fitsEquipSlot(staff, 'offhand')).toBe(true);
    });
});
