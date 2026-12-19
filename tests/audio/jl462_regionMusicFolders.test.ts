import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { musicContext, REGION_TRACK } from '../../src/audio/contextMusic';

const { zones } = JSON.parse(readFileSync('data/zones.json', 'utf8')) as {
    zones: { id: string; safe?: boolean }[];
};
// Estas franjas locales comparten región; la auditoría solo cubre pistas regionales.
const localSubzones = new Set(['pedasol_loma', 'sabanas_cocuyera', 'sabanas_comejenal', 'sabanas_gallotes']);

describe('JL-462: carpetas de música para regiones', () => {
    it('cada región tiene un contexto y una pista dentro de una carpeta existente', () => {
        const regions = zones.filter((zone) => !zone.safe && !localSubzones.has(zone.id));
        expect(regions.length).toBeGreaterThan(0);

        for (const { id } of regions) {
            const track = REGION_TRACK[id];
            const context = musicContext('game', null, false, false, false, id);
            const directory = 'assets/audio/music/region';
            const path = `${directory}/${track}.ogg`;

            expect(context, `${id}: contexto de música`).toBe(`region:${track}`);
            expect(statSync(directory, { throwIfNoEntry: false })?.isDirectory(), `${id}: ${directory}`).toBe(true);
            expect(statSync(path, { throwIfNoEntry: false })?.isFile(), `${id}: ${path}`).toBe(true);
        }
    });
});
