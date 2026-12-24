// PN1-08 (creador, 2026-12-15): misiones como grafo de fases, ramas y salidas.
import { describe, expect, it } from 'vitest';
import { loadGameData, rpgRawFiles } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { parseRpgContent, type RpgContent } from '../../src/rpg/content';
import type { QuestDef } from '../../src/rpg/contracts';
import { linearPhases, phaseErrors, walkQuest, type QuestPhaseDef } from '../../src/rpg/questGraph';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';

const rpg: RpgContent = loadGameData().rpg;

/** Grafo de prueba: 0 → (1 o 2) → si 1: fase «a» (3); si 2: fase «b» (4) → 5 → fin. */
const branched: QuestPhaseDef[] = [
    { id: 'inicio', objectives: [0], mode: 'all', exits: [] },
    {
        id: 'cruce',
        objectives: [1, 2],
        mode: 'any',
        exits: [
            { to: 'a', ifObjective: 1 },
            { to: 'b', ifObjective: 2 },
        ],
    },
    { id: 'a', objectives: [3], mode: 'all', exits: [{ to: 'cierre' }] },
    { id: 'b', objectives: [4], mode: 'all', exits: [] },
    { id: 'cierre', objectives: [5], mode: 'all', exits: [] },
];
const doneSet = (...ids: number[]) => (i: number) => ids.includes(i);

describe('PN1-08 · recorrido del grafo', () => {
    it('sin fases, una por objetivo y en orden (PN1-04)', () => {
        const w = walkQuest(linearPhases(3), 3, doneSet(1));
        expect(w.current?.objectives).toEqual([0]);
        expect(w.open).toEqual([true, false, false]);
        expect(w.visible).toEqual([true, true, true]);
        expect(walkQuest(linearPhases(3), 3, doneSet(0, 1, 2)).current).toBeNull();
    });

    it('una fase «all» abre todos sus objetivos a la vez, en cualquier orden', () => {
        const phases: QuestPhaseDef[] = [
            { id: 'x', objectives: [0], mode: 'all', exits: [] },
            { id: 'pago', objectives: [1, 2], mode: 'all', exits: [] },
        ];
        const w = walkQuest(phases, 3, doneSet(0, 2));
        expect(w.current?.id).toBe('pago');
        expect(w.open).toEqual([true, true, true]);
        expect(walkQuest(phases, 3, doneSet(0, 1, 2)).current).toBeNull();
    });

    it('rama: lo que hace el jugador elige el camino y cierra el otro', () => {
        // Antes de elegir: se ve hasta la fase con ramas, no lo que va detrás.
        let w = walkQuest(branched, 6, doneSet(0));
        expect(w.current?.id).toBe('cruce');
        expect(w.visible).toEqual([true, true, true, false, false, false]);
        // Elige 2: va a «b», y la otra opción (1) ni cuenta ni se enseña.
        w = walkQuest(branched, 6, doneSet(0, 2));
        expect(w.current?.id).toBe('b');
        expect(w.open).toEqual([true, false, true, false, true, false]);
        expect(w.visible).toEqual([true, false, true, false, true, true]);
        // «b» sigue por la lista hasta «cierre» y de ahí al final.
        expect(walkQuest(branched, 6, doneSet(0, 2, 4)).current?.id).toBe('cierre');
        expect(walkQuest(branched, 6, doneSet(0, 2, 4, 5)).current).toBeNull();
        // Por la otra rama, «a» salta a «cierre» sin pasar por «b».
        w = walkQuest(branched, 6, doneSet(0, 1, 3));
        expect(w.current?.id).toBe('cierre');
        expect(w.path.map((p) => p.id)).toEqual(['inicio', 'cruce', 'a']);
    });

    it('una salida con condiciones abre o cierra un camino según el estado', () => {
        const phases: QuestPhaseDef[] = [
            {
                id: 'x',
                objectives: [0],
                mode: 'all',
                exits: [{ to: 'end', if: [{ type: 'level', min: 5, max: 999 }] }],
            },
            { id: 'extra', objectives: [1], mode: 'all', exits: [] },
        ];
        const lvl = (n: number) => (list: readonly { type: string; min?: number }[]) =>
            list.every((k) => k.type !== 'level' || n >= (k.min ?? 0));
        expect(walkQuest(phases, 2, doneSet(0), lvl(6)).current).toBeNull();
        expect(walkQuest(phases, 2, doneSet(0), lvl(2)).current?.id).toBe('extra');
    });

    it('la carga rechaza grafos mal formados', () => {
        expect(phaseErrors(branched, 6)).toEqual([]);
        expect(phaseErrors([{ id: 'a', objectives: [0], mode: 'all', exits: [] }], 2)).toContain(
            'el objetivo 1 no está en ninguna fase',
        );
        const cycle: QuestPhaseDef[] = [
            { id: 'a', objectives: [0], mode: 'all', exits: [] },
            { id: 'b', objectives: [1], mode: 'all', exits: [{ to: 'a' }] },
        ];
        expect(phaseErrors(cycle, 2).join()).toContain('hacia delante');
        const twice: QuestPhaseDef[] = [
            { id: 'a', objectives: [0], mode: 'all', exits: [{ to: 'zz' }] },
            { id: 'a', objectives: [0, 1], mode: 'any', exits: [{ to: 'end', ifObjective: 3 }] },
        ];
        const e = phaseErrors(twice, 2).join(' | ');
        expect(e).toContain('repetido');
        expect(e).toContain('ya está en la fase');
        expect(e).toContain('desconocida');
        expect(e).toContain('no es de esta fase');
    });
});

describe('PN1-08 · el diario con fases', () => {
    const quest: QuestDef = {
        id: 'q_rama',
        name: 'Rama de prueba',
        summary: '',
        chain: null,
        giver: 'warden_igu',
        turnIn: 'warden_igu',
        minLevel: 1,
        requires: [],
        classes: [],
        offerText: '',
        progressText: '',
        completeText: '',
        objectives: [
            { type: 'reach', x: 10, y: 10, radius: 2, text: 'Llega' },
            { type: 'talk', npcId: 'boat_igu', text: 'Pregunta a Nena' },
            { type: 'reach', x: 50, y: 50, radius: 2, text: 'Ve tú solo' },
            { type: 'reach', x: 20, y: 20, radius: 2, text: 'Sigue a Nena' },
            { type: 'reach', x: 60, y: 60, radius: 2, text: 'Ruta propia' },
            { type: 'talk', npcId: 'warden_igu', text: 'Vuelve con Eligio' },
        ],
        phases: branched,
        rewards: { xp: 0, gold: 0, items: [], learnSpell: null },
    };
    const content: RpgContent = { ...rpg, quests: { ...rpg.quests, q_rama: quest } };
    const start = () => {
        const rng = new Rng(1);
        const s = new GameSession(content, Character.create(content, 'mangrove_hunter', 'Prueba', rng), rng);
        expect(s.questLog.accept('q_rama').ok).toBe(true);
        return s;
    };

    it('las señales sólo cuentan en la fase abierta y la rama elegida', () => {
        const s = start();
        const log = s.questLog;
        log.signal({ type: 'talk', npcId: 'boat_igu' }); // aún no toca
        expect(log.view('q_rama')!.objectives.map((o) => o.done)).toEqual([false, false, false]);
        log.signal({ type: 'position', x: 10, y: 10 });
        // En el cruce, Nena da «?»: hablarle es una de las salidas.
        expect(log.markerState('boat_igu')).toBe('ready');
        log.signal({ type: 'position', x: 50, y: 50 }); // elige ir solo
        const v = log.view('q_rama')!;
        expect(v.objectives.map((o) => o.text)).toEqual(['Llega', 'Ve tú solo', 'Ruta propia', 'Vuelve con Eligio']);
        // La rama cerrada ya no cuenta: hablar con Nena no cambia nada.
        log.signal({ type: 'talk', npcId: 'boat_igu' });
        expect(log.toSave().active[0]!.progress[1]).toBe(0);
        log.signal({ type: 'position', x: 60, y: 60 });
        log.signal({ type: 'talk', npcId: 'warden_igu' });
        expect(log.state('q_rama')).toBe('ready');
        expect(log.turnIn('q_rama', 'warden_igu').ok).toBe(true);
    });

    it('el guardado sigue siendo el progreso plano: el camino se rehace al cargar', () => {
        const s = start();
        s.questLog.signal({ type: 'position', x: 10, y: 10 });
        s.questLog.signal({ type: 'talk', npcId: 'boat_igu' });
        const saved = s.questLog.toSave();
        expect(Object.keys(saved.active[0]!)).toEqual(['questId', 'progress']);
        const t = start();
        t.questLog.restore(saved);
        expect(t.questLog.view('q_rama')!.objectives.map((o) => o.text)).toEqual([
            'Llega',
            'Pregunta a Nena',
            'Sigue a Nena',
            'Vuelve con Eligio',
        ]);
    });

    it('las misiones de Iguanera cargan con su grafo y valen igual que antes', () => {
        const igu = Object.values(rpg.quests).filter((q) => q.phases !== undefined);
        expect(igu.length).toBeGreaterThan(0);
        for (const q of igu) expect(phaseErrors(q.phases!, q.objectives.length), q.id).toEqual([]);
    });

    it('un grafo mal escrito en los datos no carga', () => {
        const raw = JSON.parse(JSON.stringify(rpgRawFiles())) as ReturnType<typeof rpgRawFiles>;
        const file = raw.quests as { quests: Record<string, Record<string, unknown>> };
        file.quests['a1_despertar']!['phases'] = [{ id: 'a', objectives: [0, 1] }];
        const archetypes = Object.keys(loadGameData().enemies.archetypes);
        expect(() => parseRpgContent(raw, archetypes)).toThrow(/ninguna fase/);
    });
});
