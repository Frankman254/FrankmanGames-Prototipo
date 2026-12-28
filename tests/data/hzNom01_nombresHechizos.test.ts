// HZ-NOM-01 (creador, 2026-12-28: «detecta bugs en incongruencias en hechizos»): cada criatura nombra sus
// hechizos y pega con su elemento. Cambiar el nombre no toca daño, forma ni tiempos.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { parseEnemies } from '../../src/data/schema';
import raw from '../../data/enemies.json';

const data = loadGameData();
const arch = data.enemies.archetypes;
type Raw = { base?: string; spells?: { name: string }[]; spellNames?: unknown[] };
const rawArch = raw.archetypes as unknown as Record<string, Raw>;

describe('HZ-NOM-01: hechizos de las criaturas', () => {
    it('ningún hechizo se comparte entre criaturas de familias distintas', () => {
        // Los satos y la gente de la cripta sí usan los de su base: son la misma familia.
        const family = new Set(['night_sato', 'comejen_raso', 'comejen_soldado', 'cripta_rata', 'cripta_bruto', 'duende_tirapiedras']);
        const generic = Object.entries(rawArch)
            .filter(([id, a]) => !id.startsWith('_') && a.base && !a.spells && !a.spellNames && !family.has(id))
            .map(([id]) => id);
        expect(generic).toEqual([]);
    });

    it('conserva daño, forma, control y tiempos: el nombre sólo cambia el nombre, el elemento y la quemadura', () => {
        const plain = structuredClone(raw) as unknown as { archetypes: Record<string, Raw> };
        for (const a of Object.values(plain.archetypes)) if (a && typeof a === 'object') delete a.spellNames;
        const before = parseEnemies(plain).archetypes;
        for (const [id, a] of Object.entries(rawArch)) {
            if (!a.spellNames) continue;
            const strip = (spells: (typeof arch)[string]['spells']) =>
                spells.map(({ name: _n, element: _e, status, ...rest }) => ({ ...rest, duration: status?.duration }));
            expect(strip(arch[id]!.spells), id).toEqual(strip(before[id]!.spells));
        }
    });

    it('sólo queman las criaturas de fuego', () => {
        for (const [id, a] of Object.entries(arch))
            for (const spell of a.spells)
                if (spell.status?.id === 'burn')
                    expect(spell.element ?? data.rpg.enemies[id]?.element, `${id}: ${spell.name}`).toBe('fire');
    });

    it('rechaza una lista de nombres que no cuadra con los hechizos', () => {
        const bad = structuredClone(raw) as unknown as { archetypes: Record<string, Raw> };
        bad.archetypes['chame_crab']!.spellNames = ['uno'];
        expect(() => parseEnemies(bad)).toThrow(/hacen falta 4 nombres/);
    });
});
