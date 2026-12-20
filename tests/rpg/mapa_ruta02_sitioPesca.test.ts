// MAPA-RUTA-02: `site` de un objetivo de pesca es opcional y solo guía la flecha de la misión.
import { describe, expect, it } from 'vitest';
import { loadGameData, rpgRawFiles } from '../../src/data';
import { parseRpgContent, type RpgContent } from '../../src/rpg/content';

const archetypes = Object.keys(loadGameData().enemies.archetypes);

function withFish(extra: Record<string, unknown>): RpgContent {
    const raw = structuredClone(rpgRawFiles()) as ReturnType<typeof rpgRawFiles>;
    (raw.quests as { quests: Record<string, unknown> }).quests['q_prueba_pesca'] = {
        name: 'Prueba',
        summary: 'Prueba',
        giver: 'warden_igu',
        zone: 'iguanera',
        requires: [],
        objectives: [{ type: 'fish', count: 4, text: 'Poza', ...extra }],
        offerText: 'a',
        progressText: 'b',
        completeText: 'c',
        rewards: { xp: 1 },
    };
    return parseRpgContent(raw, archetypes);
}

describe('MAPA-RUTA-02 · sitio de pesca', () => {
    it('se lee si está; sin él, el objetivo queda como antes', () => {
        expect(withFish({ site: { x: 800, y: 240 } }).quests!['q_prueba_pesca']!.objectives[0]).toMatchObject({
            type: 'fish',
            site: { x: 800, y: 240 },
        });
        expect(withFish({}).quests!['q_prueba_pesca']!.objectives[0]).not.toHaveProperty('site');
    });

    it('un sitio mal escrito se rechaza con su ruta', () => {
        expect(() => withFish({ site: { x: 800 } })).toThrow(/site/);
    });
});
