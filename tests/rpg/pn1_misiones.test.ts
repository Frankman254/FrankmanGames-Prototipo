// PN1 (prueba del creador desde nivel 1, 2026-12-15): orden de los objetivos, iconos
// sobre los PNJ y avisos de las misiones. Los textos y cifras son PROPUESTA.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { RpgContent } from '../../src/rpg/content';
import type { QuestDef, QuestObjectiveDef, SessionEvent } from '../../src/rpg/contracts';
import type { QuestLog, QuestSignal } from '../../src/rpg/quests';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';

const rpg: RpgContent = loadGameData().rpg;

function session(
    classId = 'mangrove_hunter',
    completed: string[] = [],
): { s: GameSession; h: Character; log: QuestLog; events: SessionEvent[] } {
    const rng = new Rng(7);
    const h = Character.create(rpg, classId, 'Prueba', rng);
    const s = new GameSession(rpg, h, rng);
    s.questLog.restore({ active: [], completed, tracked: null });
    const events: SessionEvent[] = [];
    s.on((e) => events.push(e));
    return { s, h, log: s.questLog, events };
}

const done = (log: QuestLog, id: string): boolean[] => log.view(id)!.objectives.map((o) => o.done);

/** Las señales que cumplen un objetivo (lo que mandarían el mundo y la sesión). */
function signalsFor(h: Character, o: QuestObjectiveDef): QuestSignal[] {
    switch (o.type) {
        case 'kill':
            return Array.from({ length: o.count }, () => ({ type: 'kill', archetype: o.archetypes[0]! }));
        case 'reach':
            // PN1-26: los de «llegar de noche» necesitan que sea de noche.
            return [{ type: 'position', x: o.x, y: o.y, night: o.night === true }];
        case 'dungeon':
            return [{ type: 'dungeon', dungeonId: o.dungeon, floor: o.floor ?? 99, last: true }];
        case 'route':
            return o.points.map((p) => ({ type: 'position', x: p.x, y: p.y }));
        case 'leave':
            if (h.inventory.count(o.itemId) < o.count) h.give(o.itemId, o.count);
            return [{ type: 'position', x: o.x, y: o.y }];
        case 'fish':
            return Array.from({ length: o.count }, () => {
                const itemId = o.itemIds[0] ?? 'fish_silver_perch';
                h.give(itemId, 1);
                return { type: 'fish', itemId };
            });
        case 'collect': {
            const have = h.inventory.count(o.itemId);
            if (have < o.count) h.give(o.itemId, o.count - have);
            return [];
        }
        case 'talk':
            if (o.itemId !== undefined && h.inventory.count(o.itemId) === 0) h.give(o.itemId, 1);
            return [{ type: 'talk', npcId: o.npcId }];
    }
}

/** Las misiones de Iguanera, en el orden en que se juegan. */
const IGUANERA = [
    'a1_despertar',
    'q_igu_ronda',
    'q_igu_satos',
    'q_igu_duendes',
    'q_igu_pesca',
    'q_igu_marcas',
    'a1_piedra',
    's_igu_anguila',
    'a1_cruce',
];

describe('PN1-04: los objetivos cuentan en orden', () => {
    it('la anguila: enseñársela a Nena no vale antes de pescarla, ni sin llevarla encima', () => {
        const { h, log } = session('mangrove_hunter', ['a1_despertar', 'q_igu_ronda', 'q_igu_satos', 'q_igu_pesca']);
        h.gainXp(h.xpToNext); // nivel 2
        // Una anguila de antes (de «La cena de Nena», por ejemplo) no cuenta como pescada ahora.
        h.give('fish_storm_eel', 1);
        expect(log.accept('s_igu_anguila').ok).toBe(true);
        expect(done(log, 's_igu_anguila')).toEqual([false, false]);
        log.signal({ type: 'talk', npcId: 'boat_igu' });
        expect(done(log, 's_igu_anguila')).toEqual([false, false]);
        // Pescada: ahora sí puede enseñársela.
        h.give('fish_storm_eel', 1);
        log.signal({ type: 'fish', itemId: 'fish_storm_eel' });
        expect(done(log, 's_igu_anguila')).toEqual([true, false]);
        // Sin la anguila encima, hablar con Nena no basta.
        const eels = h.inventory.slots.filter((x) => x?.itemId === 'fish_storm_eel');
        for (const e of eels) h.inventory.remove(e!.uid, e!.quantity);
        log.signal({ type: 'talk', npcId: 'boat_igu' });
        expect(done(log, 's_igu_anguila')).toEqual([true, false]);
        h.give('fish_storm_eel', 1);
        log.signal({ type: 'talk', npcId: 'boat_igu' });
        expect(log.state('s_igu_anguila')).toBe('ready');
        expect(log.turnIn('s_igu_anguila', 'boat_igu').ok).toBe(true);
        // No hace falta dársela.
        expect(h.inventory.count('fish_storm_eel')).toBe(1);
    });

    it('los enemigos de un objetivo de matar aparecen cuando le toca, no al aceptar', () => {
        const { s, log } = session('mangrove_hunter');
        const calls: unknown[][] = [];
        s.attach({
            effectContext: () => null as never,
            dropToGround: () => {},
            petHealth: () => null,
            castSlot: () => null,
            hotbarState: () => [],
            spawnQuestEnemies: (...a: unknown[]) => void calls.push(a),
        });
        log.accept('a1_despertar');
        expect(calls).toEqual([]);
        const reach = rpg.quests['a1_despertar']!.objectives[0]!;
        if (reach.type !== 'reach') throw new Error('a1_despertar empieza por llegar');
        log.signal({ type: 'position', x: reach.x, y: reach.y });
        expect(calls).toHaveLength(1);
        expect(calls[0]![0]).toBe('tijereta_ladrona'); // REB-16
        expect(calls[0]![1]).toBe(2);
        // Una vez por mundo; al cargar o cambiar de mundo vuelven los que faltan.
        log.refresh();
        expect(calls).toHaveLength(1);
        log.signal({ type: 'kill', archetype: 'tijereta_ladrona' });
        s.attach(null);
        s.attach({
            effectContext: () => null as never,
            dropToGround: () => {},
            petHealth: () => null,
            castSlot: () => null,
            hotbarState: () => [],
            spawnQuestEnemies: (...a: unknown[]) => void calls.push(a),
        });
        expect(calls[1]![1]).toBe(1);
    });

    for (const cls of ['ember_vanguard', 'storm_weaver', 'mangrove_hunter']) {
        it(`${cls}: en Iguanera, cumplir un objetivo antes de que le toque no cuenta`, () => {
            const { h, log } = session(cls);
            for (const id of IGUANERA) {
                const q: QuestDef = rpg.quests[id]!;
                while (h.level < q.minLevel) h.gainXp(h.xpToNext - h.xp);
                expect(log.state(id), id).toBe('available');
                expect(log.accept(id).ok, id).toBe(true);
                // Del último al primero: cada uno, al hacerse antes de tiempo, no cuenta.
                for (let i = q.objectives.length - 1; i > 0; i--) {
                    const o = q.objectives[i]!;
                    if (o.type === 'collect') continue; // se cuenta en la mochila cuando le toca
                    for (const sig of signalsFor(h, o)) log.signal(sig);
                    expect(log.view(id)!.objectives[i]!.done, `${id}: objetivo ${i} antes de tiempo`).toBe(false);
                }
                // En orden, todos cuentan.
                q.objectives.forEach((o, i) => {
                    for (const sig of signalsFor(h, o)) log.signal(sig);
                    h.emit({ type: 'changed' });
                    expect(log.view(id)!.objectives[i]!.done, `${id}: objetivo ${i} en orden`).toBe(true);
                });
                expect(log.state(id), id).toBe('ready');
                expect(log.turnIn(id, q.turnIn).ok, id).toBe(true);
            }
        });
    }
});

describe('PN1-05: «!» y «?» sobre los PNJ', () => {
    it('«saluda a Nena»: «?» apagado mientras falta el mirador y encendido cuando toca hablarle', () => {
        const { log } = session('mangrove_hunter', ['a1_despertar']);
        expect(log.markerState('warden_igu')).toBe('available');
        expect(log.accept('q_igu_ronda').ok).toBe(true);
        expect(log.markerState('boat_igu')).toBe('active');
        expect(log.markerFor('boat_igu')).toBeNull();
        const reach = rpg.quests['q_igu_ronda']!.objectives[0]!;
        if (reach.type !== 'reach') throw new Error('q_igu_ronda empieza por el mirador');
        log.signal({ type: 'position', x: reach.x, y: reach.y });
        // Lo que falta es hablar con Nena: «?» encendido antes de hablarle.
        expect(log.state('q_igu_ronda')).toBe('active');
        expect(log.markerState('boat_igu')).toBe('ready');
        expect(log.markerFor('boat_igu')).toBe('ready');
        log.signal({ type: 'talk', npcId: 'boat_igu' });
        expect(log.markerState('boat_igu')).toBe('ready');
        expect(log.turnIn('q_igu_ronda', 'boat_igu').ok).toBe(true);
        // Ahora Nena tiene la siguiente para ti.
        expect(log.markerState('boat_igu')).toBe('available');
    });

    it('la anguila: Nena enciende el «?» sólo con la anguila pescada y encima', () => {
        const { h, log } = session('mangrove_hunter', ['a1_despertar', 'q_igu_ronda', 'q_igu_satos', 'q_igu_pesca']);
        h.gainXp(h.xpToNext);
        log.accept('s_igu_anguila');
        expect(log.markerState('boat_igu')).toBe('active');
        log.signal({ type: 'fish', itemId: 'fish_storm_eel' }); // pescada, pero vendida o soltada
        expect(log.markerState('boat_igu')).toBe('active');
        h.give('fish_storm_eel', 1);
        expect(log.markerState('boat_igu')).toBe('ready');
    });

    it('el «?» encendido manda sobre el «!» y el «!» sobre el apagado', () => {
        const { log } = session('mangrove_hunter', ['a1_despertar', 'q_igu_ronda']);
        // Nena: «Satos en el muelle» disponible.
        expect(log.markerState('boat_igu')).toBe('available');
        log.accept('q_igu_satos');
        expect(log.markerState('boat_igu')).toBe('active');
        for (let i = 0; i < 3; i++) log.signal({ type: 'kill', archetype: 'melee' });
        expect(log.markerState('boat_igu')).toBe('ready');
        // Un PNJ sin nada que ver con tus misiones no lleva signo.
        expect(log.markerState('tienda_ped')).toBeNull();
    });
});
