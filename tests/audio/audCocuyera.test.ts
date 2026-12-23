import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import ambienceJson from '../../data/audio/ambience.json';
import terrainJson from '../../data/terrain.json';
import { ambienceLayers, approachLayers, pondDistance } from '../../src/audio/ambienceBeds';
import { AMBIENCE_BED_FILES, loadAudioData, parseAmbience } from '../../src/audio/data';
import { ambienceMix } from '../../src/audio/score';

// AUD-COCUYERA (creador, 2026-12-23, «A y C»): A de noche en La Cocuyera, C en la Cueva de los
// Cocuyos; de día la receta de siempre; la charca suena a agua; bajo tierra calla el ambiente de fuera.
const amb = loadAudioData().ambience;
const NIGHT = 0;
const DAY = 1;
const cocuyera = { zone: 'sabanas_cocuyera', dungeon: null };

describe('AUD-COCUYERA: capas de ambiente por sitio', () => {
    it('de noche en La Cocuyera suena el lecho A y calla la receta, agua incluida (A ya la trae)', () => {
        const l = ambienceLayers(amb, cocuyera, NIGHT);
        expect(l.beds['cocuyera_noche']).toBe(1);
        expect(l.beds['cueva_cocuyos']).toBe(0);
        expect(l.outdoor).toBe(0);
        expect(l.water).toBe(0);
    });

    it('de día en La Cocuyera vuelve la receta de siempre, sin lecho', () => {
        const l = ambienceLayers(amb, cocuyera, DAY);
        expect(l.beds['cocuyera_noche']).toBe(0);
        expect(l.outdoor).toBe(1);
        expect(l.water).toBe(1);
    });

    it('al atardecer se reparten: la mitad de lecho y la mitad de receta', () => {
        const l = ambienceLayers(amb, cocuyera, 0.5);
        expect(l.beds['cocuyera_noche']).toBeCloseTo(0.5);
        expect(l.outdoor).toBeCloseTo(0.5);
    });

    it('otra zona de noche no lleva lecho', () => {
        const l = ambienceLayers(amb, { zone: 'azuero', dungeon: null }, NIGHT);
        expect(Object.values(l.beds).every((g) => g === 0)).toBe(true);
        expect(l.outdoor).toBe(1);
    });

    it('en la Cueva suena C y calla el ambiente de fuera, de día y de noche', () => {
        for (const day of [DAY, NIGHT]) {
            const l = ambienceLayers(amb, { zone: null, dungeon: 'cueva_cocuyos' }, day);
            expect(l.beds['cueva_cocuyos']).toBe(1);
            expect(l.beds['cocuyera_noche']).toBe(0);
            expect(l.outdoor).toBe(0);
        }
    });

    it('en la Cripta calla el ambiente de fuera y no suena ningún lecho', () => {
        const l = ambienceLayers(amb, { zone: null, dungeon: 'crypt' }, DAY);
        expect(l.outdoor).toBe(0);
        expect(Object.values(l.beds).every((g) => g === 0)).toBe(true);
    });

    it('el cambio de sitio se funde en fadeSeconds, sin saltos', () => {
        const fade = amb.fadeSeconds;
        let l = ambienceLayers(amb, cocuyera, DAY);
        const target = ambienceLayers(amb, { zone: null, dungeon: 'cueva_cocuyos' }, DAY);
        const dt = 1 / 60;
        let maxStep = 0;
        let t = 0;
        while (l.outdoor > 0 || l.beds['cueva_cocuyos'] !== target.beds['cueva_cocuyos']) {
            const next = approachLayers(l, target, dt, fade);
            maxStep = Math.max(
                maxStep,
                Math.abs(next.outdoor - l.outdoor),
                Math.abs(next.beds['cueva_cocuyos']! - l.beds['cueva_cocuyos']!),
            );
            l = next;
            t += dt;
            expect(t).toBeLessThan(fade + 0.1);
        }
        expect(t).toBeGreaterThan(fade - 0.1);
        expect(maxStep).toBeLessThanOrEqual(dt / fade + 1e-9);
        expect(l).toEqual(target);
    });
});

describe('AUD-COCUYERA: la charca suena a agua', () => {
    it('las charcas de ambience.json son la charca de los cocuyos de terrain.json', () => {
        const charca = (
            terrainJson.ponds as Array<{
                x: number;
                y: number;
                radius: number;
                _nota?: string;
                lobes?: Array<{ x: number; y: number; radius: number }>;
            }>
        ).find((p) => p._nota?.includes('charca de los cocuyos'))!;
        const circles = [charca, ...(charca.lobes ?? [])].map(({ x, y, radius }) => ({ x, y, radius }));
        expect(amb.ponds).toEqual(circles);
    });

    it('al acercarse de día el agua sube; lejos, nada', () => {
        const near = ambienceMix(amb, 0.5, pondDistance(amb, { x: 240, y: 39 }));
        const far = ambienceMix(amb, 0.5, pondDistance(amb, { x: 150, y: 150 }));
        expect(near.water).toBeGreaterThan(0.2);
        expect(far.water).toBe(0);
        expect(near.water * ambienceLayers(amb, cocuyera, DAY).water).toBeGreaterThan(0.2);
    });
});

describe('AUD-COCUYERA: datos y archivos', () => {
    it('cada lecho tiene su Ogg Opus empaquetado', () => {
        for (const file of AMBIENCE_BED_FILES) {
            const bytes = readFileSync(new URL(`../../assets/audio/ambience/${file}.ogg`, import.meta.url));
            expect(bytes.subarray(0, 4).toString('latin1'), file).toBe('OggS');
            expect(bytes.subarray(28, 36).toString('latin1'), file).toBe('OpusHead');
        }
    });

    it('rechaza un lecho con zona y mazmorra a la vez, o con un archivo desconocido', () => {
        const raw = (): Record<string, unknown> & { beds: Array<Record<string, unknown>> } =>
            structuredClone(ambienceJson) as never;
        let bad = raw();
        bad.beds[0]!['dungeon'] = 'cueva_cocuyos';
        expect(() => parseAmbience(bad)).toThrow(/zone/);
        bad = raw();
        bad.beds[0]!['file'] = 'otro';
        expect(() => parseAmbience(bad)).toThrow(/file/);
    });
});
