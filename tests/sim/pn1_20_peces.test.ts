// PN1-20 (creador, 2026-12-15): peces de verdad con su propia IA (pican, se
// escapan y vuelven) y una reaparición propia que evite abusos.
import { describe, expect, it } from 'vitest';
import { ShoalField, type FishRules, type ShoalRules } from '../../src/sim/shoals';
import { FishingManager, type FishingHost } from '../../src/sim/fishing';
import { Rng } from '../../src/core/rng';
import type { GameEvent } from '../../src/sim/events';
import type { Player } from '../../src/sim/world';
import type { Character } from '../../src/rpg/character';
import type { RpgContent } from '../../src/rpg/content';
import { loadGameData } from '../../src/data';

const FISH: FishRules = { speed: 1.2, returnSeconds: 20, pressurePerCatch: 0.5, pressureDecay: 0.01, maxRespawnFactor: 3 };
const RULES: ShoalRules = { perSpot: 1, radius: 1.6, charges: 3, respawnSeconds: 45, fish: FISH };
const SPOT = { id: 'poza', x: 0, y: 0, radius: 8 };

function field(rules: ShoalRules = RULES): ShoalField {
    return new ShoalField([SPOT], rules, 7);
}

function run(f: ShoalField, seconds: number, dt = 0.1): void {
    for (let t = 0; t < seconds; t += dt) f.tick(dt);
}

describe('PN1-20 · peces de los bancos', () => {
    it('cada banco lleva tantos peces como capturas, y nadan dentro de su círculo', () => {
        const f = field();
        const s = f.list[0]!;
        expect(f.fish.filter((x) => x.shoalId === s.id)).toHaveLength(RULES.charges);
        const start = f.fish.map((x) => ({ x: x.x, y: x.y }));
        run(f, 10);
        for (const fish of f.fish) expect(Math.hypot(fish.x - s.x, fish.y - s.y)).toBeLessThanOrEqual(s.radius);
        expect(f.fish.some((x, i) => x.x !== start[i]!.x || x.y !== start[i]!.y)).toBe(true);
    });

    it('al lanzar, el pez libre más cercano nada hasta el corcho y pica', () => {
        const f = field();
        const s = f.list[0]!;
        const bobber = { x: s.x, y: s.y };
        const id = f.lure(s.id, bobber)!;
        expect(id).not.toBeNull();
        run(f, 5);
        const fish = f.fish.find((x) => x.id === id)!;
        expect(fish.state).toBe('lured');
        expect(Math.hypot(fish.x - bobber.x, fish.y - bobber.y)).toBeLessThan(0.01);
        expect(f.hook(id)).toBe(true);
        expect(fish.state).toBe('hooked');
    });

    it('el pez que se escapa huye y vuelve pasado returnSeconds', () => {
        const f = field();
        const s = f.list[0]!;
        const id = f.lure(s.id, { x: s.x, y: s.y })!;
        f.escape(id);
        expect(f.swimming(s.id)).toBe(RULES.charges - 1);
        expect(f.hook(id)).toBe(false);
        run(f, FISH.returnSeconds - 1);
        expect(f.fish.find((x) => x.id === id)!.state).toBe('fled');
        run(f, 2);
        expect(f.fish.find((x) => x.id === id)!.state).toBe('swim');
        expect(f.swimming(s.id)).toBe(RULES.charges);
    });

    it('si todos los peces huyeron, ninguno acude al corcho', () => {
        const f = field();
        const s = f.list[0]!;
        for (let i = 0; i < RULES.charges; i++) f.escape(f.lure(s.id, { x: s.x, y: s.y }));
        expect(f.lure(s.id, { x: s.x, y: s.y })).toBeNull();
    });

    it('recoger el sedal devuelve el pez al banco sin asustarlo', () => {
        const f = field();
        const s = f.list[0]!;
        const id = f.lure(s.id, { x: s.x, y: s.y })!;
        f.release(id);
        expect(f.fish.find((x) => x.id === id)!.state).toBe('swim');
    });

    it('la presión de pesca alarga la reaparición, con tope', () => {
        // Sin desgaste de la presión, para medir la suma exacta.
        const f = field({ ...RULES, fish: { ...FISH, pressureDecay: 0 } });
        const s = f.list[0]!;
        const empty = (): void => {
            for (let i = 0; i < RULES.charges; i++) {
                const id = f.lure(s.id, { x: s.x, y: s.y });
                f.hook(id);
                f.consume(s.id, id);
            }
        };
        empty();
        // 3 capturas × 0,5 de presión: 45 s × 2,5.
        expect(s.respawn).toBeCloseTo(45 * 2.5);
        expect(f.swimming(s.id)).toBe(0);
        run(f, s.respawn + 1, 1);
        expect(f.swimming(s.id)).toBe(RULES.charges);
        empty();
        // Seguir vaciando el mismo estanque topa en maxRespawnFactor.
        expect(s.respawn).toBeCloseTo(45 * FISH.maxRespawnFactor);
    });

    it('la presión se va con el tiempo', () => {
        const f = field();
        const s = f.list[0]!;
        const id = f.lure(s.id, { x: s.x, y: s.y });
        f.hook(id);
        f.consume(s.id, id);
        expect(f.pressure[SPOT.id]).toBe(FISH.pressurePerCatch);
        run(f, FISH.pressurePerCatch / FISH.pressureDecay + 1, 1);
        expect(f.pressure[SPOT.id]).toBe(0);
    });

    it('sin bloque fish los bancos funcionan como antes', () => {
        const { fish: _ignored, ...plain } = RULES;
        const f = field(plain);
        expect(f.fish).toHaveLength(0);
        expect(f.hook(null)).toBe(true);
        f.consume(f.list[0]!.id);
        f.consume(f.list[0]!.id);
        f.consume(f.list[0]!.id);
        expect(f.list[0]!.respawn).toBe(45);
    });

    it('los datos traen las reglas de los peces como PROPUESTA', () => {
        const fish = loadGameData().rpg.fishing.rules.shoals?.fish;
        expect(fish).toBeDefined();
        expect(fish!.returnSeconds).toBeGreaterThan(0);
        expect(fish!.maxRespawnFactor).toBeGreaterThanOrEqual(1);
    });
});

// ─── Con la pesca: el corcho sólo pica si hay pez ─────────────────────────────

function host(shoals: ShoalField): { h: FishingHost; events: GameEvent[]; setTime(t: number): void } {
    let time = 0;
    const events: GameEvent[] = [];
    const content = {
        fishing: { rules: { castRange: 20, biteSeconds: { min: 2, max: 3 }, reactSeconds: 1, nibbleChance: 0, shoals: RULES }, spots: {} },
        lootTables: { t: { id: 't', gold: { min: 0, max: 0, chance: 0 }, rolls: 1, chance: 1, entries: [{ itemId: 'pez', weight: 1, min: 1, max: 1 }] } },
        items: { pez: { id: 'pez', name: 'Pez', kind: 'fish', level: 1 } },
        professions: { rules: { fishingXp: 10, noXpGap: 60 } },
        progression: { rewardProximity: { maxPenalty: 0.85, maxBonus: 0.6, belowSensitivity: 1.5, aboveSensitivity: 1 } },
    } as unknown as RpgContent;
    const player = { pos: { x: 0, y: -9 }, path: [], alive: true, attackTarget: null, pickupTarget: null, casting: null, moveTarget: null, facing: 0 };
    const character = {
        spectral: { active: false },
        items: { create: (itemId: string, quantity: number) => ({ uid: 'u', itemId, quantity, rolled: [] }) },
        addGold: () => {},
        pickUp: () => 0,
        gainProfessionXp: () => {},
        professions: { level: () => 1 },
        emit: () => {},
    };
    const h: FishingHost = {
        get time() {
            return time;
        },
        night: false,
        interior: false,
        rng: new Rng(3),
        player: player as unknown as Player,
        character: character as unknown as Character,
        grid: { walkable: () => true },
        content,
        spots: { poza: { id: 'poza', name: 'Poza', x: 0, y: 0, radius: 8, lootTable: 't', nightLootTable: null } },
        shoals,
        walkTo: () => {},
        pushEvent: (e) => events.push(e),
        dropLoot: () => {},
        stopGathering: () => {},
        stopTalk: () => {},
    };
    return { h, events, setTime: (t) => (time = t) };
}

describe('PN1-20 · la pesca con peces', () => {
    it('tirar antes de tiempo asusta al pez que venía, y deja de estar en el banco', () => {
        const f = field();
        const s = f.list[0]!;
        const { h, events } = host(f);
        const m = new FishingManager(h);
        m.command({ x: s.x, y: s.y });
        const id = m.fishing!.fishId!;
        expect(id).not.toBeNull();
        m.command(null);
        expect(events.some((e) => e.type === 'fishEscape')).toBe(true);
        expect(f.fish.find((x) => x.id === id)!.state).toBe('fled');
    });

    it('con todos los peces huidos el corcho no pica hasta que vuelve uno', () => {
        const f = field();
        const s = f.list[0]!;
        for (let i = 0; i < RULES.charges; i++) f.escape(f.lure(s.id, { x: s.x, y: s.y }));
        const { h, events, setTime } = host(f);
        const m = new FishingManager(h);
        m.command({ x: s.x, y: s.y });
        let t = 0;
        for (; t < FISH.returnSeconds - 1; t += 0.1) {
            setTime(t);
            m.tick(0.1);
        }
        expect(events.some((e) => e.type === 'fishBite')).toBe(false);
        for (; t < FISH.returnSeconds + 5; t += 0.1) {
            setTime(t);
            m.tick(0.1);
        }
        expect(events.some((e) => e.type === 'fishBite')).toBe(true);
    });

    it('pescar saca al pez del agua y suma presión al estanque', () => {
        const f = field();
        const s = f.list[0]!;
        const { h, events, setTime } = host(f);
        const m = new FishingManager(h);
        m.command({ x: s.x, y: s.y });
        const id = m.fishing!.fishId!;
        let t = 0;
        while (!events.some((e) => e.type === 'fishBite')) {
            t += 0.1;
            setTime(t);
            m.tick(0.1);
        }
        m.command(null);
        expect(events.some((e) => e.type === 'fishCatch')).toBe(true);
        expect(f.fish.find((x) => x.id === id)!.state).toBe('caught');
        expect(f.pressure[SPOT.id]).toBeGreaterThan(0);
    });
});
