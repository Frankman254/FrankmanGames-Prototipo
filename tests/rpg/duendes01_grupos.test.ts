import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { RpgContent } from '../../src/rpg/content';
import { QuestLog } from '../../src/rpg/quests';
import { Rng } from '../../src/core/rng';

// DUENDES-01 (creador, 2026-12-20, pregunta 11): «Divide los seis duendes en dos grupos de tres,
// con distancias de agresión razonables». Antes salían los seis juntos en un círculo de 4 m.
const data = loadGameData();
const rpg = data.rpg;

type Call = { archetype: string; n: number; at: { x: number; y: number }; r: number; cap?: number };

function spawnsOf(questId: string, level = 5): Call[] {
    const c: RpgContent = {
        ...rpg,
        quests: { ...rpg.quests, [questId]: { ...rpg.quests[questId]!, requires: [], minLevel: 1, classes: [] } },
    };
    const h = Character.create(c, 'ember_vanguard', 'Prueba', new Rng(1));
    h.level = level;
    const calls: Call[] = [];
    const log = new QuestLog(c, h, { spawn: (archetype, n, at, r, cap) => void calls.push({ archetype, n, at: { ...at }, r, cap }) });
    expect(log.accept(questId).ok).toBe(true);
    return calls;
}

describe('DUENDES-01: los duendes de la Cocuyera en dos grupos de tres', () => {
    it('«Los que espantan las luces» pone 3 y 3 en dos puntos distintos', () => {
        const calls = spawnsOf('q_coc_luces');
        expect(calls.map((c) => c.n)).toEqual([3, 3]);
        expect(new Set(calls.map((c) => `${c.at.x},${c.at.y}`)).size).toBe(2);
    });

    it('pelear con un grupo no despierta al otro: los separa más que la vista de un duende y los dos radios', () => {
        const calls = spawnsOf('q_coc_luces');
        const [a, b] = calls as [Call, Call];
        const gap = Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y);
        const sight = Math.max(
            ...['duende_ladron', 'duende_escondedor', 'duende_tirapiedras'].map((id) => {
                const arq = data.enemies.archetypes[id]!;
                return arq.sightRange;
            }),
        );
        // El jugador pelea a un paso del borde de un grupo (2 m): el otro grupo queda fuera de su vista.
        expect(gap - a.r - b.r - 2).toBeGreaterThan(sight);
    });

    it('los duendes te ven a 10 m o menos, no a los 12–14 de sus arquetipos de origen', () => {
        for (const id of ['duende_ladron', 'duende_escondedor', 'duende_tirapiedras'])
            expect(data.enemies.archetypes[id]!.sightRange).toBeLessThanOrEqual(10);
        expect(data.enemies.archetypes.melee!.sightRange).toBe(12);
    });

    it('los duendes no pasan del nivel del jugador: a nivel 4 salen de nivel 4 como mucho', () => {
        expect(spawnsOf('q_coc_luces', 4).map((c) => c.cap)).toEqual([4, 4]);
        expect(spawnsOf('q_coc_luces', 6).map((c) => c.cap)).toEqual([6, 6]);
        expect(spawnsOf('q_coc_luces', 9).map((c) => c.cap)).toEqual([6, 6]);
    });

    it('un objetivo sin grupos sigue saliendo entero en su punto', () => {
        const id = Object.keys(rpg.quests).find((q) =>
            rpg.quests[q]!.objectives.some((o) => o.type === 'kill' && o.spawn && !o.spawn.groups && !rpg.quests[q]!.objectives.slice(0, rpg.quests[q]!.objectives.indexOf(o)).length),
        )!;
        const o = rpg.quests[id]!.objectives[0]!;
        const calls = spawnsOf(id);
        expect(calls).toHaveLength(1);
        expect(o.type === 'kill' && calls[0]!.n).toBe(o.type === 'kill' ? o.count : -1);
    });
});
