// PN1-26: dos objetivos de misión nuevos para la cadena de la Cocuyera. «Llegar de noche» (`reach`
// con `night`) y «llegar a un piso o al fondo de una mazmorra» (`dungeon`). La sesión le pasa al
// diario si es de noche (`SessionWorld.night`) y el mundo avisa de cada piso (`GameSession.dungeonFloor`).
import { describe, expect, it } from 'vitest';
import { loadGameData, rpgRawFiles } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { parseRpgContent, type RpgContent } from '../../src/rpg/content';
import type { QuestObjectiveDef } from '../../src/rpg/contracts';
import { createObjective } from '../../src/rpg/quests';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';

const data = loadGameData();
const archetypes = Object.keys(data.enemies.archetypes);

/** Contenido de hoy más una misión de prueba con los objetivos dados. */
function withQuest(objectives: unknown[]): RpgContent {
    const raw = structuredClone(rpgRawFiles()) as ReturnType<typeof rpgRawFiles>;
    const quests = (raw.quests as { quests: Record<string, unknown> }).quests;
    quests['q_prueba26'] = {
        name: 'Prueba',
        summary: 'Prueba',
        giver: 'warden_igu',
        zone: 'iguanera',
        requires: [],
        objectives,
        offerText: 'a',
        progressText: 'b',
        completeText: 'c',
        rewards: { xp: 1 },
    };
    return parseRpgContent(raw, archetypes);
}

describe('PN1-26 · objetivos «de noche» y «mazmorra»', () => {
    it('reach con night solo cuenta de noche; sin night, a cualquier hora', () => {
        const night = createObjective({ type: 'reach', x: 0, y: 0, radius: 5, text: 't', night: true });
        const any = createObjective({ type: 'reach', x: 0, y: 0, radius: 5, text: 't' });
        expect(night.progressFrom({ type: 'position', x: 1, y: 1 })).toBe(0);
        expect(night.progressFrom({ type: 'position', x: 1, y: 1, night: false })).toBe(0);
        expect(night.progressFrom({ type: 'position', x: 1, y: 1, night: true })).toBe(1);
        expect(night.progressFrom({ type: 'position', x: 9, y: 9, night: true })).toBe(0);
        expect(any.progressFrom({ type: 'position', x: 1, y: 1, night: false })).toBe(1);
    });

    it('dungeon sin floor cuenta en el fondo; con floor, en ese piso o más abajo; solo en su mazmorra', () => {
        const bottom = createObjective({ type: 'dungeon', dungeon: 'cueva', text: 't' } as QuestObjectiveDef);
        const second = createObjective({ type: 'dungeon', dungeon: 'cueva', floor: 1, text: 't' } as QuestObjectiveDef);
        const sig = (dungeonId: string, floor: number, last: boolean) =>
            ({ type: 'dungeon', dungeonId, floor, last }) as const;
        expect(bottom.progressFrom(sig('cueva', 1, false))).toBe(0);
        expect(bottom.progressFrom(sig('cripta', 9, true))).toBe(0);
        expect(bottom.progressFrom(sig('cueva', 2, true))).toBe(1);
        expect(second.progressFrom(sig('cueva', 0, false))).toBe(0);
        expect(second.progressFrom(sig('cueva', 1, false))).toBe(1);
        expect(second.progressFrom(sig('cueva', 2, true))).toBe(1);
        expect(second.progressFrom({ type: 'position', x: 0, y: 0 })).toBe(0);
    });

    it('se cargan de JSON y rechazan valores raros', () => {
        const c = withQuest([
            { type: 'reach', x: 1, y: 2, radius: 3, night: true, text: 'r' },
            { type: 'dungeon', dungeon: 'cueva', text: 'd' },
            { type: 'dungeon', dungeon: 'cueva', floor: 2, text: 'd2' },
        ]);
        expect(c.quests['q_prueba26']!.objectives).toEqual([
            { type: 'reach', x: 1, y: 2, radius: 3, night: true, text: 'r' },
            { type: 'dungeon', dungeon: 'cueva', text: 'd' },
            { type: 'dungeon', dungeon: 'cueva', floor: 2, text: 'd2' },
        ]);
        expect(() => withQuest([{ type: 'reach', x: 1, y: 2, radius: 3, night: 'sí', text: 'r' }])).toThrow(/night/);
        expect(() => withQuest([{ type: 'dungeon', dungeon: 'cueva', floor: 1.5, text: 'd' }])).toThrow(/floor/);
        expect(() => withQuest([{ type: 'dungeon', text: 'd' }])).toThrow(/dungeon/);
    });

    it('la sesión pasa la noche del mundo y los pisos al diario', () => {
        const c = withQuest([
            { type: 'reach', x: 10, y: 10, radius: 3, night: true, text: 'r' },
            { type: 'dungeon', dungeon: 'cueva', text: 'd' },
        ]);
        const rng = new Rng(26);
        const h = Character.create(c, 'storm_weaver', 'Prueba', rng);
        const s = new GameSession(c, h, rng);
        expect(s.questLog.accept('q_prueba26').ok).toBe(true);
        (h as unknown as { body: { pos: { x: number; y: number } } }).body = { pos: { x: 10, y: 10 } };
        const world = { night: false } as unknown as Parameters<GameSession['attach']>[0];
        s.attach(world);
        const done = () => s.questLog.view('q_prueba26')!.objectives.map((o) => o.done);
        s.tick(1);
        expect(done()).toEqual([false, false]);
        (world as { night: boolean }).night = true;
        s.tick(1);
        expect(done()).toEqual([true, false]);
        s.dungeonFloor('cueva', 1, false);
        expect(done()).toEqual([true, false]);
        s.dungeonFloor('cueva', 2, true);
        expect(done()).toEqual([true, true]);
    });
});
