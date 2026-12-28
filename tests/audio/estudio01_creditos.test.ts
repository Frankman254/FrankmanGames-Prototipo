// ESTUDIO-01: el coro de «Oro de los hondos» (rápida) es CC BY 4.0; su crédito tiene que verse en el juego.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SOUND_CREDITS } from '../../src/audio/credits';

describe('ESTUDIO-01', () => {
    it('Opciones › Sonido muestra el crédito del coro y PROCEDENCIA lo registra', () => {
        const all = SOUND_CREDITS.join(' ');
        for (const part of ['VocalSet', 'Wilkins', 'CC BY 4.0', 'https://doi.org/10.5281/zenodo.1442513'])
            expect(all).toContain(part);
        expect(readFileSync('src/ui/menus/screens/modals.ts', 'utf8')).toContain('SOUND_CREDITS.map(');
        expect(readFileSync('PROCEDENCIA.md', 'utf8')).toContain('zenodo.1442513');
    });
});
