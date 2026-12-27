// MAPA-MAZ-01: la boca de cada mazmorra sale en el mapa grande y en el minimapa, desde el
// registro de mazmorras (no desde una lista fija), con su nombre traducido al pasar el ratón.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { setLanguage } from '../../src/i18n';
import { dungeonLandmarks } from '../../src/ui/map/mapFeedLogic';

const dungeons = loadDungeons(loadGameData());

describe('MAPA-MAZ-01 · bocas de mazmorra en el mapa', () => {
    afterEach(() => setLanguage('es'));

    it('una marca por mazmorra del mundo abierto, en su entrada y siempre a la vista', () => {
        const marks = dungeonLandmarks(dungeons);
        // Las de un mapa aparte (Navidad) no están en el mundo: sin marca en él.
        const outdoor = Object.values(dungeons).filter((d) => !d.mapa);
        expect(outdoor).toHaveLength(2);
        expect(marks).toHaveLength(outdoor.length);
        for (const d of outdoor)
            expect(marks).toContainEqual({
                kind: 'dungeon',
                x: d.entrance.x,
                y: d.entrance.y,
                name: d.name,
                known: true,
            });
        expect(marks).toContainEqual(expect.objectContaining({ x: 272, y: 40, name: 'Cueva de los Cocuyos' }));
    });

    it('el nombre sale en inglés', () => {
        setLanguage('en');
        const names = dungeonLandmarks(dungeons).map((m) => m.name);
        expect(names).toContain('Cocuyo Cave');
        expect(names).toContain('Tulivieja Crypt');
    });

    it('el juego pasa el registro al mapa, y el mapa no esconde una boca conocida en la niebla', () => {
        const main = readFileSync(new URL('../../src/main.ts', import.meta.url), 'utf-8');
        expect(main).toContain('...dungeonLandmarks(dungeons)');
        for (const f of ['worldMap.ts', 'minimap.ts']) {
            const src = readFileSync(new URL(`../../src/ui/map/${f}`, import.meta.url), 'utf-8');
            expect(src, f).toContain('lm.known || seen(lm)');
        }
    });
});
