// Tabla de rangos del libro de hechizos (creador, 2026-12-24).
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { rankRow, rankTable } from '../../src/ui/menus/spellRanks';

const rpg = loadGameData().rpg;
const table = (id: string) => rankTable(rpg.spells[id]!, rpg, 'Puntería', { level: 200, classId: 'mangrove_hunter' });

describe('rankRow', () => {
    it('separa la cifra que cambia del texto', () => {
        expect(rankRow(['6–9 de daño de aire', '8–12 de daño de aire'])).toEqual({ label: 'Daño de aire', cells: ['6–9', '8–12'] });
        expect(rankRow(['Empuja 2 m', 'Empuja 3 m'])).toEqual({ label: 'Empuja', cells: ['2 m', '3 m'] });
    });
    it('una línea igual en todos los rangos no gasta columnas', () => {
        expect(rankRow(['  Duración: 6 s', '  Duración: 6 s'])).toEqual({ label: 'Duración: 6 s', cells: [] });
    });
    it('conserva la cifra que no cambia', () => {
        expect(rankRow(['Zona de 2 m cada 1 s', 'Zona de 3 m cada 1 s']).label).toBe('Zona de … cada 1 s');
    });
});

describe('rankTable', () => {
    it('Ojo de halcón: 50 → 350 de potencia, y con crítico 100 → 400', () => {
        const t = table('hawk_eye');
        expect(t.effects.find((r) => r.label === 'Potencia')!.cells).toEqual(['+50', '+100', '+150', '+200', '+250', '+350']);
        expect(t.crit.find((r) => r.label === 'Potencia')!.cells).toEqual(['+100', '+150', '+200', '+250', '+300', '+400']);
    });
    it('todo hechizo del juego sale en tabla con una cifra por rango, sin rangos cojos', () => {
        for (const sp of Object.values(rpg.spells)) {
            const t = rankTable(sp, rpg, 'Puntería', { level: 200, classId: 'mangrove_hunter' });
            for (const r of [...t.facts, ...t.effects, ...t.crit]) {
                expect([0, sp.maxRank], `${sp.id}: ${r.label}`).toContain(r.cells.length);
                expect(r.label, sp.id).not.toBe('');
                expect(r.cells, `${sp.id}: ${r.label}`).not.toContain('—');
            }
        }
    });
});
