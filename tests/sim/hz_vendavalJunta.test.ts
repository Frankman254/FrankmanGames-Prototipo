// Creador (2026-12-31): «el hechizo del arquero deberia atraer los enemigos al centro de la estrella de
// vendabal y no alejarlos si la idea es juntarlos para reventarlos a todos juntos».
import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { loadGameData } from '../../src/data';
import { buildPresetSave, loadBestPresets, type PresetWorld } from '../../src/dev/presets';
import { Character } from '../../src/rpg/character';
import { World } from '../../src/sim/world';

const places = { zones: { get: () => undefined }, stones: ['raspadura'], home: 'raspadura', dungeons: {}, width: 0, depth: 0 } as unknown as PresetWorld;

describe('Estrella de vendaval: junta a los enemigos', () => {
    for (const rank of [1, 6])
        it(`rango ${rank}: desde la punta de cualquier brazo quedan apiñados en el centro`, () => {
            const data = loadGameData();
            const preset = loadBestPresets().presets.find((p) => p.classId === 'mangrove_hunter')!;
            const c = Character.fromSave(data.rpg, buildPresetSave(data.rpg, preset, places), new Rng(1));
            c.spellbook.known.set('gale_star', rank);
            const w = new World(data, { encounter: false, character: c });
            w.player.pos = { x: 8, y: 10 };
            w.player.prevPos = { x: 8, y: 10 };
            const center = { x: 13, y: 10 };
            const foes = [0, 1, 2, 3, 4, 5].map((i) => {
                const a = (i * Math.PI) / 4;
                const e = w.spawnEnemy('melee', { x: center.x + Math.cos(a) * 3, y: center.y + Math.sin(a) * 3 }, 200);
                e.health = 1e9;
                e.state = 'stagger';
                e.stateTime = -1e9;
                return e;
            });
            const far = () => foes.map((e) => Math.hypot(e.pos.x - center.x, e.pos.y - center.y));
            expect(Math.min(...far())).toBeGreaterThan(2.9);
            expect(w.commandCast('gale_star', { point: center, targetId: null })).toBeNull();
            for (let i = 0; i < 40; i++) w.tick(1 / 60);
            expect(Math.max(...far())).toBeLessThan(1.6);
        });
});
