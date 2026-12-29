// PN1-14 (creador, 2026-12-15): el sato grande de «Lo que deja la marea» se ve más grande que los
// otros, con 5 veces la vida y 3 veces el daño de un sato normal (`melee`).
import { describe, expect, it } from 'vitest';
import assetsJson from '../../data/assets.json';
import { loadGameData } from '../../src/data';

const data = loadGameData();
const big = data.enemies.archetypes['sato_grande']!;
const small = data.enemies.archetypes['melee']!;
const assets = (assetsJson as unknown as { assets: Record<string, { model?: string; scale?: number }> }).assets;

describe('PN1-14 · sato grande', () => {
    it('5 veces la vida del sato', () => {
        expect(big.maxHealth).toBe(5 * small.maxHealth);
    });

    it('3 veces el daño, en el ataque y en cada hechizo que el sato usa a su nivel', () => {
        expect(big.attack.damageMin).toBe(3 * small.attack.damageMin);
        expect(big.attack.damageMax).toBe(3 * small.attack.damageMax);
        const level = data.rpg.enemies['sato_grande']!.level;
        const own = small.spells.filter((s) => (s.minLevel ?? 0) <= level);
        expect(big.spells.map((s) => s.name)).toEqual(own.map((s) => s.name));
        for (const s of own) {
            const b = big.spells.find((x) => x.name === s.name)!;
            expect(b.damageMin, s.name).toBe(3 * (s.damageMin ?? 0));
            expect(b.damageMax, s.name).toBe(3 * (s.damageMax ?? 0));
        }
        // Lo demás del golpe (alcance, aviso, forma) es el del sato.
        expect(big.attack.range).toBe(small.attack.range);
        expect(big.attack.telegraphSeconds).toBe(small.attack.telegraphSeconds);
    });

    it('mismo modelo, mayor escala y más alto que el sato', () => {
        const a = assets['enemy.sato_grande']!;
        const b = assets['enemy.melee']!;
        expect(a.model).toBe(b.model);
        expect(a.scale!).toBeGreaterThanOrEqual(1.5 * b.scale!);
        expect(big.look.height).toBeGreaterThan(small.look.height);
        expect(big.radius).toBeGreaterThan(small.radius);
    });

    it('es el que pide la misión, y su ficha es la de un sato de nivel 1', () => {
        const q = data.rpg.quests['q_igu_marcas']!;
        const o = q.objectives.find((x) => x.type === 'kill' && x.text === 'Vence al sato grande')!;
        expect(o.type === 'kill' && o.archetypes).toEqual(['sato_grande']);
        const r = data.rpg.enemies['sato_grande']!;
        expect(r.level).toBe(data.rpg.enemies['melee']!.level);
        expect(r.lootTable).toBe(data.rpg.enemies['melee']!.lootTable);
    });
});
