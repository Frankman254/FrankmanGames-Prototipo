import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { RpgContent } from '../../src/rpg/content';
import { QuestLog } from '../../src/rpg/quests';
import { Rng } from '../../src/core/rng';

// REB-14 (creador, 2026-12-06: «Ambas cosas»): los enemigos de misión de Iguanera tienen un tope
// fijo por misión (a1_despertar nivel 1, a1_piedra nivel 2) y, además, nunca pasan del nivel del jugador.
const rpg = loadGameData().rpg;

function tope(id: string): number | undefined {
    const k = rpg.quests[id]!.objectives.find((o) => o.type === 'kill');
    return k?.type === 'kill' ? k.spawn?.levelMax : undefined;
}

/**
 * Tope que la misión pide al mundo cuando se abre su objetivo de matar, con un jugador de ese
 * nivel. PN1-04: los enemigos salen cuando le toca a su objetivo, no al aceptar; aquí se cumple
 * antes lo que va delante (llegar a la orilla en a1_despertar).
 */
function capAt(questId: string, playerLevel: number): number | undefined {
    // Sin requisitos de cadena ni de nivel: aquí solo se prueba el tope de los que aparecen.
    const c: RpgContent = {
        ...rpg,
        quests: { ...rpg.quests, [questId]: { ...rpg.quests[questId]!, requires: [], minLevel: 1, classes: [] } },
    };
    const h = Character.create(c, 'ember_vanguard', 'Prueba', new Rng(1));
    h.level = playerLevel;
    const caps: Array<number | undefined> = [];
    const log = new QuestLog(c, h, { spawn: (_a, _n, _at, _r, levelMax) => void caps.push(levelMax) });
    expect(log.accept(questId).ok).toBe(true);
    for (const o of c.quests[questId]!.objectives) {
        if (o.type === 'kill') break;
        if (o.type === 'reach') log.signal({ type: 'position', x: o.x, y: o.y });
    }
    expect(caps.length).toBe(1);
    return caps[0];
}

describe('REB-14: nivel de los enemigos de misión en Iguanera', () => {
    it('los datos ponen el tope por misión: a1_despertar 1, a1_piedra 2', () => {
        expect(tope('a1_despertar')).toBe(1);
        expect(tope('a1_piedra')).toBe(2);
    });

    it('el tope de la misión manda cuando el jugador lo supera', () => {
        expect(capAt('a1_despertar', 3)).toBe(1);
        expect(capAt('a1_piedra', 5)).toBe(2);
    });

    it('nunca pasan del nivel del jugador', () => {
        expect(capAt('a1_piedra', 1)).toBe(1);
        expect(capAt('a1_despertar', 1)).toBe(1);
    });
});
