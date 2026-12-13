import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const zones = JSON.parse(readFileSync(new URL('../../data/zones.json', import.meta.url), 'utf8')) as {
    zones: Array<{
        id: string;
        planned?: string;
        spawns?: Array<{ archetype: string }>;
    }>;
};
const enemies = JSON.parse(readFileSync(new URL('../../data/rpg/enemies.json', import.meta.url), 'utf8')) as {
    enemies: Record<string, { name: string }>;
};

describe('RJ-06 jefes de zona', () => {
    it('identifica al Sato y todas sus zonas activas sin confundir los élites', () => {
        const namedBosses = Object.entries(enemies.enemies)
            .filter(([, enemy]) => /\bjefe\b/i.test(enemy.name))
            .map(([id]) => id);
        expect(namedBosses).toEqual(['alpha_wolf']);
        expect(enemies.enemies.alpha_wolf?.name).toBe('Sato Jefe de la Jauría');

        const zonesWithBoss = zones.zones
            .filter((zone) => !zone.planned && zone.spawns?.some((spawn) => spawn.archetype === 'alpha_wolf'))
            .map((zone) => zone.id);
        expect(zonesWithBoss).toEqual(['azuero', 'canajagua', 'sabanas']);
    });
});