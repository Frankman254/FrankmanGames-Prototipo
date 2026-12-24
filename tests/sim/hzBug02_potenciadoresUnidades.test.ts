// HZ-BUG-02. Creador (2026-11-28): «toca pulir algunos hechizos que dice que da 0% y en rango
// maximo». Pulso firme mostraba «+0 % de daño crítico» y «+0 de daño fijo». Además el crítico
// de las mejoras sumaba 15 (no 0,15) a una estadística de 0 a 1: 100 % de crítico.
// Diseño (docs/diseno/03_HECHIZOS_Y_RANGOS.md): critChance +15 %, critDamage +0,15 de critBonus.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import { spellTooltip, statusDetailLines } from '../../src/ui/menus/format';
import { prepareSpells } from '../levels';

const DT = 1 / 60;
const data = loadGameData();

describe('HZ-BUG-02: potenciadores con sus unidades', () => {
    it('Pulso firme aplica lo que dice su ficha: regeneración y enfriamiento, nada de daño', () => {
        const character = Character.create(data.rpg, 'mangrove_hunter', 'Prueba', new Rng(1));
        prepareSpells(character, 'steady_aim');
        const w = new World(data, { encounter: false, character });
        w.player.resource = 1000;
        w.rng.chance = () => false; // sin crítico
        const get = (s: 'resourceRegen' | 'cooldownReduction' | 'critChance' | 'power'): number => character.stats.get(s);
        const before = { regen: get('resourceRegen'), cdr: get('cooldownReduction'), cc: get('critChance'), pw: get('power') };
        expect(w.commandCast('steady_aim', { point: { ...w.player.pos }, targetId: null })).toBeNull();
        for (let i = 0; i < 20; i++) w.tick(DT);
        expect(get('resourceRegen') / before.regen).toBeCloseTo(1.6, 3);
        expect(get('cooldownReduction') - before.cdr).toBeCloseTo(0.05, 5);
        expect(get('critChance')).toBe(before.cc);
        expect(get('power')).toBe(before.pw);
    });

    const text = (id: string, rank: number): string =>
        spellTooltip(data.rpg.spells[id]!, rank, data.rpg, 'puntería', { level: 100, classId: 'mangrove_hunter', known: true })
            .map((l) => ('text' in l ? l.text : ''))
            .join('\n');

    it('ningún hechizo dice «+0» en su ficha, en ningún rango', () => {
        for (const [id, sp] of Object.entries(data.rpg.spells))
            for (let r = 1; r <= sp.maxRank; r++) expect(text(id, r), `${id} ${r}`).not.toMatch(/(^|\n)\s*\+0(?![,.\d])/);
    });

    it('Ojo de halcón enseña las cifras del creador, también lo que suma el crítico', () => {
        const r1 = text('hawk_eye', 1);
        expect(r1).toContain('+50 Potencia');
        expect(r1).toContain('+5 % Probabilidad de crítico');
        expect(r1).toContain('+100 Potencia');
        expect(r1).toContain('+7 % Probabilidad de crítico');
        const r6 = text('hawk_eye', 6);
        expect(r6).toContain('+350 Potencia');
        expect(r6).toContain('+400 Potencia');
        expect(r6).toContain('+12 % Probabilidad de crítico');
    });

    it('Guardia de espinas y Represalia dicen cuánto devuelven', () => {
        expect(text('thorn_ward', 1)).toContain('Devuelve 30 % del daño');
        expect(text('thorn_ward', 1)).toContain('Devuelve 40 % del daño');
        expect(text('thorn_ward', 6)).toContain('Devuelve 60 % del daño');
    });

    it('todo estado que pone un hechizo se explica con al menos una cifra o una regla', () => {
        for (const sp of Object.values(data.rpg.spells))
            for (const e of sp.effects)
                if (e.type === 'status')
                    expect(statusDetailLines(e, data.rpg, 1).length, `${sp.id}: ${e.statusId}`).toBeGreaterThanOrEqual(2);
    });
});
