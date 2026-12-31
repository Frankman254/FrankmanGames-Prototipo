// Hechizos generales para todas las clases (creador, 2026-12-29: «debemos tener mas hechizos generales para todas las clases»).
import { describe, expect, it } from 'vitest';
import assetsJson from '../../data/assets.json';
import { loadGameData } from '../../src/data';
import { Rng } from '../../src/core/rng';
import { Character } from '../../src/rpg/character';
import { spellCooldown, spellCost } from '../../src/rpg/spells';
import { World } from '../../src/sim/world';

const data = loadGameData();
const { rpg } = data;
const ASSETS = assetsJson.assets as Record<string, unknown>;
const NUEVOS = ['hearth_ring', 'make_way', 'hearth_ember', 'wind_pestle', 'trick_totuma', 'call_diablico', 'call_crab', 'call_heron'];

describe('hechizos generales', () => {
    it.each(NUEVOS)('%s es de todas las clases y su pergamino está a la venta', (id) => {
        expect(rpg.spells[id]!.classId).toBeNull();
        const scroll = Object.values(rpg.items).find((i) => i.use?.kind === 'learnSpell' && i.use.spellId === id)!;
        expect(JSON.stringify(rpg.merchants)).toContain(`"${scroll.id}"`);
    });

    it('las tres clases los lanzan: gastan recurso, esperan, y los invocadores traen a su aliado', () => {
        for (const classId of Object.keys(rpg.classes))
            for (const id of NUEVOS) {
                const c = Character.create(rpg, classId, 'General', new Rng(1));
                c.spellbook.level = 200;
                c.spellbook.known.set(id, 1);
                c.spellbook.assign(0, id);
                const w = new World(data, { encounter: false, character: c, seed: 3 });
                const e = w.spawnEnemy('melee', { x: w.player.pos.x + 2, y: w.player.pos.y }, 1);
                e.health = 1e6;
                const before = c.resource;
                const pets = w.pets.length;
                expect(w.commandCast(id, { point: { ...e.pos }, targetId: e.id }), `${classId} ${id}`).toBeNull();
                // Se mira al salir el hechizo: con el coste a la mitad (creador, 2026-12-30) en segundo y medio ya se ha repuesto.
                let least = c.resource;
                for (let i = 0; i < 90; i++) {
                    w.tick(1 / 60);
                    least = Math.min(least, c.resource);
                }
                expect(least, id).toBeLessThan(before);
                const summon = rpg.spells[id]!.effects.find((x) => x.type === 'summon');
                if (summon?.type === 'summon') {
                    expect(w.pets.length, id).toBe(pets + 1);
                    expect(ASSETS[`pet.${summon.archetype}`], id).toBeDefined();
                } else expect(e.health, id).toBeLessThan(1e6);
            }
    });
});

describe('coste y espera por rango (creador, 2026-12-29)', () => {
    it('cada rango cuesta igual o más y espera igual o menos, y al máximo siempre se nota', () => {
        for (const s of Object.values(rpg.spells)) {
            if (s.devOnly) continue;
            for (let r = 2; r <= s.maxRank; r++) {
                expect(spellCost(rpg, s, r, 200), s.id).toBeGreaterThanOrEqual(spellCost(rpg, s, r - 1, 200));
                expect(spellCooldown(s, r), s.id).toBeLessThanOrEqual(spellCooldown(s, r - 1));
            }
            expect(spellCost(rpg, s, s.maxRank, 200), s.id).toBeGreaterThan(spellCost(rpg, s, 1, 200));
            // Chispa es la de relleno: sus 0,8 s no bajan con el rango (antes eran su enfriamiento global).
            if (s.id !== 'spark') expect(spellCooldown(s, s.maxRank), s.id).toBeLessThan(s.cooldown);
        }
    });
});
