// VENTANAS-01, AJUSTES-01 y DANO-02 (creador, 2026-12-28): texturas de las ventanas, canales que se callan
// con un clic y números de daño con volumen.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    CRIT_MARKS,
    CRIT_MOTIONS,
    DAMAGE_STYLES,
    damageTiltOf,
    DEV_VISUAL_DEFAULTS,
    DEV_VISUAL_LIMITS,
    normalizeDevVisual,
    UI_HEAD_TEXTURES,
    UI_TEXTURES,
} from '../../src/render/devVisual';
import { critPose, critSparkPose } from '../../src/render/fx/critArt';
import { CRIT_SOUNDS, DEFAULT_OPTIONS, normalizeOptions, soundLevels } from '../../src/ui/menus/saveStore';

const origin = readFileSync('PROCEDENCIA.md', 'utf8');

describe('VENTANAS-01: texturas', () => {
    it('cada textura tiene su imagen y su fila de procedencia', () => {
        const ids = new Set<string>([...UI_TEXTURES, ...UI_HEAD_TEXTURES]);
        ids.delete('ninguna');
        ids.delete('igual');
        for (const id of ids) {
            expect(existsSync(`assets/art/texturas-ui/${id}.webp`), id).toBe(true);
            expect(origin, id).toContain(`${id}.webp`);
        }
    });
});

describe('AJUSTES-01: callar un canal', () => {
    it('calla solo ese canal y conserva su nivel', () => {
        const o = normalizeOptions({ ...DEFAULT_OPTIONS, musicVolume: 0.6, muted: ['musicVolume'] });
        expect(o.musicVolume).toBe(0.6);
        expect(soundLevels(o).musicVolume).toBe(0);
        expect(soundLevels(o).sfxVolume).toBe(o.sfxVolume);
    });
    it('una partida vieja o un valor inventado no calla nada', () => {
        expect(normalizeOptions({}).muted).toEqual([]);
        expect(normalizeOptions({ muted: ['nada', 3] }).muted).toEqual([]);
    });
    it('cada timbre del crítico suena de algo', () => {
        const sfx = JSON.parse(readFileSync('data/audio/sfx.json', 'utf8'));
        for (const id of CRIT_SOUNDS) if (id !== 'clasico') expect(sfx.samples[`crit_ring_${id}`], id).toBeDefined();
    });
});

describe('DANO-02: volumen y giro', () => {
    it('lo de antes sigue estando y sigue siendo lo propuesto', () => {
        for (const s of ['limpio', 'resplandor', 'relieve', 'bloque', 'plano']) expect(DAMAGE_STYLES).toContain(s);
        for (const s of ['filo', 'sol', 'sello', 'letrero', 'clasico', 'ninguno']) expect(CRIT_MARKS).toContain(s);
        expect(DEV_VISUAL_DEFAULTS).toMatchObject({ damageStyle: 'limpio', damageTilt: 0, damageTurn: 0 });
    });
    it('giros acotados, y con balanceo cada lado se inclina al suyo', () => {
        const v = normalizeDevVisual({ damageTilt: 999, damageTurn: -999, damageSway: true });
        expect(v.damageTilt).toBe(DEV_VISUAL_LIMITS.damageTilt.max);
        expect(v.damageTurn).toBe(DEV_VISUAL_LIMITS.damageTurn.min);
        expect(damageTiltOf(v, -1)).toBeCloseTo(-damageTiltOf(v, 1));
        expect(damageTiltOf({ ...v, damageSway: false }, -1)).toBeGreaterThan(0);
    });
    it('todas las entradas del aviso acaban quietas, de frente y se apagan', () => {
        for (const m of CRIT_MOTIONS) {
            expect(critPose(0.5, m), m).toEqual({ scale: 1, alpha: 1, lift: 0, squash: 1, turn: 0, side: 0 });
            expect(critPose(1, m).alpha).toBeCloseTo(0);
            // Sin salto al asentarse.
            expect(critPose(0.449, m).scale, m).toBeCloseTo(1, 1);
            expect(critPose(0.449, m).squash, m).toBeCloseTo(1, 1);
        }
        expect([critSparkPose(0), critSparkPose(1)]).toEqual([null, null]);
    });
});
