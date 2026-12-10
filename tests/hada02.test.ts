// HADA-02: skins y color del hada guía (creador, 2026-12-10).
import { describe, expect, it } from 'vitest';
import fairyJson from '../data/fairy.json';
import { fairyColor, type FairyDef } from '../src/render/fairyFollow';
import {
    FAIRY_DEFAULT_COLOR,
    fairySkinOptions,
    hexToRgb,
    normalizeFairyColor,
    resolveFairySkin,
    rgbToHex,
} from '../src/render/fairyLook';
import { DEFAULT_OPTIONS, normalizeOptions } from '../src/ui/menus/saveStore';
import { existsSync } from 'node:fs';

const DEF = fairyJson as unknown as FairyDef;
const onDisk = (m: string): boolean => existsSync(`assets/models/${m}.glb`);

describe('HADA-02: skins y color del hada', () => {
    it('las tres variantes de la lámina son skins; el cocuyo ya tiene modelo', () => {
        expect(DEF.skins.map((s) => s.id)).toEqual(['cocuyo', 'vela', 'semilla']);
        const opts = fairySkinOptions(DEF.skins, onDisk);
        expect(opts.find((o) => o.id === 'cocuyo')?.available).toBe(true);
    });

    it('una skin sin modelo no se usa: se queda la primera que lo tenga', () => {
        const only = (m: string): boolean => m === 'hada_guia';
        expect(resolveFairySkin(DEF.skins, 'vela', only)?.id).toBe('cocuyo');
        expect(resolveFairySkin(DEF.skins, 'cocuyo', only)?.id).toBe('cocuyo');
        expect(resolveFairySkin(DEF.skins, 'vela', () => true)?.id).toBe('vela');
        expect(resolveFairySkin(DEF.skins, 'vela', () => false)).toBeNull();
    });

    it('el color se lee y se guarda como #rrggbb; lo inválido vuelve al blanco', () => {
        expect(hexToRgb('#ff0000')).toEqual([1, 0, 0]);
        expect(hexToRgb('#0f0')).toEqual([0, 1, 0]);
        expect(hexToRgb('rojo')).toBeNull();
        expect(rgbToHex([1, 0.5, 0])).toBe('#ff8000');
        expect(normalizeFairyColor('#ABC')).toBe('#aabbcc');
        expect(normalizeFairyColor(42)).toBe(FAIRY_DEFAULT_COLOR);
        expect(FAIRY_DEFAULT_COLOR).toBe('#ffffff');
        for (const c of DEF.palette) expect(normalizeFairyColor(c)).toBe(c);
    });

    it('el color elegido tiñe el brillo en reposo; al fijar objetivo sigue el color de objetivo', () => {
        const chosen = hexToRgb('#7ab8ff')!;
        expect(fairyColor(DEF, 0, chosen)).toEqual(chosen);
        expect(fairyColor(DEF, 1, chosen)).toEqual(DEF.colors.target);
    });

    it('la luz no depende del color elegido: sigue blanca', () => {
        expect(DEF.light.color).toEqual([1, 1, 1]);
    });

    it('las opciones guardan skin y color, y corrigen lo que no vale', () => {
        expect(DEFAULT_OPTIONS.fairySkin).toBe('cocuyo');
        expect(DEFAULT_OPTIONS.fairyColor).toBe('#ffffff');
        const o = normalizeOptions({ fairySkin: 'semilla', fairyColor: '#B9A2FF' });
        expect(o.fairySkin).toBe('semilla');
        expect(o.fairyColor).toBe('#b9a2ff');
        const bad = normalizeOptions({ fairySkin: 'dragón', fairyColor: 'azul' });
        expect(bad.fairySkin).toBe('cocuyo');
        expect(bad.fairyColor).toBe('#ffffff');
    });
});
