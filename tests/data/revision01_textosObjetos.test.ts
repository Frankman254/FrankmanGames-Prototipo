// REVISION-01 (creador, 2026-12-28): lo que lee el jugador en un objeto no son notas de diseño,
// y dos objetos distintos no se llaman igual.
import { describe, expect, it } from 'vitest';
import itemsDoc from '../../data/rpg/items.json';
import en from '../../data/i18n/en.content.json';
import enBase from '../../data/i18n/en.json';

const items = Object.entries(itemsDoc.items as unknown as Record<string, { name: string; description: string }>);
const NOTE = /(bi|tri|mono)elemental|progresi[oó]n|franja|pieza de prueba|PROPUESTA|provisional|mundo propio|propi[oa] del juego/i;

describe('REVISION-01: textos de los objetos', () => {
    it('ninguna descripción es una nota de diseño', () => {
        expect(items.filter(([, i]) => NOTE.test(i.description)).map(([id]) => id)).toEqual([]);
    });

    it('cada objeto tiene un nombre distinto', () => {
        const seen = new Map<string, string>();
        const repeated = items.filter(([id, i]) => {
            const again = seen.has(i.name);
            seen.set(i.name, id);
            return again;
        });
        expect(repeated.map(([id]) => id)).toEqual([]);
    });

    it('nombre y descripción tienen su inglés', () => {
        const dict = { ...enBase, ...en } as Record<string, string>;
        expect(items.flatMap(([, i]) => [i.name, i.description]).filter((t) => t && !dict[t])).toEqual([]);
    });
});
