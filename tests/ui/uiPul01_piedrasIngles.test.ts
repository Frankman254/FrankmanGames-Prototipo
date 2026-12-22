// UI-PUL-01 (tarea lateral): en inglés, el mapa grande enseñaba en español los nombres de las
// Piedras Pintadas; el nombre viaja del juego al mapa sin pasar por la traducción.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../../src/i18n';
import { mapStones } from '../../src/ui/map/mapFeedLogic';

const stone = { id: 'iguanera', name: 'Piedra Pintada de Iguanera', x: 10, y: 20, known: true };

describe('UI-PUL-01 · Piedras Pintadas en el mapa, traducidas', () => {
    afterEach(() => setLanguage('es'));

    it('en español no cambia nada', () => {
        expect(mapStones([stone])).toEqual([stone]);
    });

    it('en inglés sale el nombre inglés, y el resto de la piedra intacto', () => {
        setLanguage('en');
        expect(mapStones([stone])).toEqual([{ ...stone, name: 'Iguanera Painted Stone' }]);
    });

    it('el mapa usa esa traducción', () => {
        const feed = readFileSync(new URL('../../src/ui/map/mapFeed.ts', import.meta.url), 'utf-8');
        expect(feed).toContain('stones: mapStones(i.stones)');
    });
});
