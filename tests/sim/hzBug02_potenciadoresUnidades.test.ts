// HZ-BUG-02. Creador (2026-11-28): «toca pulir algunos hechizos que dice que da 0% y en rango
// maximo». Pulso firme mostraba «+0 % de daño crítico» y «+0 de daño fijo». Además el crítico
// de las mejoras sumaba 15 (no 0,15) a una estadística de 0 a 1: 100 % de crítico.
// Diseño (docs/diseno/03_HECHIZOS_Y_RANGOS.md): critChance +15 %, critDamage +0,15 de critBonus.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import { spellTooltip } from '../../src/ui/menus/format';
import { prepareSpells } from '../levels';

const DT = 1 / 60;
const data = loadGameData();

describe('HZ-BUG-02: potenciadores con sus unidades', () => {
    it('Pulso firme rango 1 da +0,25 de crítico, +0,3 de daño crítico y daño fijo por nivel', () => {
        const character = Character.create(data.rpg, 'mangrove_hunter', 'Prueba', new Rng(1));
        prepareSpells(character, 'steady_aim');
        const w = new World(data, { encounter: false, character });
        w.player.resource = 1000;
        const before = { cc: character.stats.get('critChance'), cb: character.stats.get('critBonus') };
        expect(w.commandCast('steady_aim', { point: { ...w.player.pos }, targetId: null })).toBeNull();
        for (let i = 0; i < 20; i++) w.tick(DT);
        const s = w.spell('steady_aim');
        expect(character.stats.get('critChance') - before.cc).toBeCloseTo(0.25 * s.power, 3);
        expect(character.stats.get('critBonus') - before.cb).toBeCloseTo(0.3 * s.power, 3);
        // el daño fijo se redondea a la décima (FixedDamageEffect)
        expect(character.stats.get('elementalDamage')).toBeCloseTo(Math.round(0.12 * character.level * s.power * 10) / 10, 5);
    });

    it('el texto de rango máximo no dice «+0» en ningún potenciador', () => {
        for (const [id, sp] of Object.entries(data.rpg.spells)) {
            if (!sp.effects.some((e) => ['critChance', 'critDamage', 'fixedDamage', 'power'].includes(e.type))) continue;
            const tip = spellTooltip(sp, sp.maxRank, data.rpg, 'recurso', { level: 100, classId: sp.classId ?? '', known: true });
            for (const l of tip) if ('text' in l && typeof l.text === 'string') expect(l.text, id).not.toMatch(/^\+0\b/);
        }
        const sp = data.rpg.spells['steady_aim']!;
        const txt = spellTooltip(sp, 6, data.rpg, 'puntería', { level: 100, classId: 'mangrove_hunter', known: true })
            .map((l) => ('text' in l ? l.text : ''))
            .join('\n');
        // rango 6: ×1,6 → 40 % de crítico y 48 % de daño crítico; daño fijo 0,12 × 100 × 1,6 = 19,2 → 19
        expect(txt).toContain('+40 % de crítico');
        expect(txt).toContain('+48 % de daño crítico');
        expect(txt).toContain('+19 de daño fijo');
    });
});
