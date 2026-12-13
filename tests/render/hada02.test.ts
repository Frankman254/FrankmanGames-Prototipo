// HADA-02: skins y color del hada guía (creador, 2026-12-10).
import { describe, expect, it } from 'vitest';
import fairyJson from '../../data/fairy.json';
import { fairyColor, type FairyDef } from '../../src/render/fairyFollow';
import {
    FAIRY_DEFAULT_COLOR,
    fairySkinOptions,
    hexToRgb,
    normalizeFairyColor,
    resolveFairySkin,
    rgbToHex,
} from '../../src/render/fairyLook';
import { loadGameData } from '../../src/data';
import { normalizeFairyLookSave } from '../../src/rpg/contracts';
import { RpgSessionFactory } from '../../src/rpg/session';
import { existsSync } from 'node:fs';

const data = loadGameData();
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

    it('cada personaje guarda su skin y su color; lo que no vale vuelve al cocuyo blanco', () => {
        const f = new RpgSessionFactory(data.rpg);
        const ana = f.newGame('storm_weaver', 'Ana', 3, 'femenino');
        const lia = f.newGame('mangrove_hunter', 'Lía', 5, 'femenino');
        expect(ana.fairyLook()).toBeNull();
        expect(ana.setFairyLook({ skin: 'semilla', color: '#B9A2FF' }).ok).toBe(true);
        expect(ana.fairyLook()).toEqual({ skin: 'semilla', color: '#b9a2ff' });
        expect(lia.fairyLook()).toBeNull();
        const saved = ana.save();
        expect(saved.fairy).toEqual({ skin: 'semilla', color: '#b9a2ff' });
        expect(f.load(saved, 3).fairyLook()).toEqual({ skin: 'semilla', color: '#b9a2ff' });
        expect(lia.save().fairy).toBeUndefined();
        expect(f.load({ ...saved, fairy: { skin: 'Dragón!', color: 'azul' } }, 3).fairyLook()).toBeNull();
        expect(ana.setFairyLook({ skin: 'vela', color: 'rojo' }).ok).toBe(false);
        expect(normalizeFairyLookSave({ skin: 'vela', color: '#7AB8FF' })).toEqual({ skin: 'vela', color: '#7ab8ff' });
    });

    it('las tres skins tienen su modelo en assets/models (CDX-HADA-02 integrada)', () => {
        for (const s of DEF.skins) expect(onDisk(s.model), s.model).toBe(true);
    });
});
