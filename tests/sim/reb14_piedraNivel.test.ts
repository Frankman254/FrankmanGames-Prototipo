import { describe, expect, it } from 'vitest';
import { World } from '../../src/sim/world';
import { overworld, withOverworldGameData } from '../fixtures/overworld';

// REB-14 (creador, 2026-12-05: «Satos a nivel 1–2»): los tres Satos Cimarrones de a1_piedra
// no pasan de nivel 2. Iguanera sigue en 1–3; el tope es solo del objetivo de la misión.
const big = withOverworldGameData();
const PIEDRA = { x: 736, y: 162 };

function questLevels(levelMax?: number): number[] {
    overworld().stream.ensure(PIEDRA.x - 8, PIEDRA.y - 8, PIEDRA.x + 8, PIEDRA.y + 8);
    const w = new World(big, { zones: true, seed: 5 });
    const before = new Set(w.enemies.list.map((e) => e.id));
    w.spawnQuestEnemies('melee', 60, PIEDRA, 5, levelMax);
    return w.enemies.list.filter((e) => !before.has(e.id)).map((e) => e.level);
}

describe('REB-14: satos de a1_piedra a nivel 1–2', () => {
    it('la misión pide los satos con tope de nivel 2', () => {
        const kill = big.rpg.quests['a1_piedra']!.objectives.find((o) => o.type === 'kill');
        expect(kill?.type === 'kill' && kill.spawn?.levelMax).toBe(2);
        expect(kill?.type === 'kill' && kill.count).toBe(3);
    });

    it('con el tope ninguno pasa de nivel 2; sin él, la zona da también nivel 3', () => {
        const capped = questLevels(2);
        expect(capped.length).toBe(60);
        expect(Math.max(...capped)).toBeLessThanOrEqual(2);
        expect(Math.min(...capped)).toBeGreaterThanOrEqual(1);
        expect(questLevels()).toContain(3);
    });
});
