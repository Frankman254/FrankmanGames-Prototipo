// HZ-BASE-01 (creador, 2026-12-30): «hechizos con demasiado daño base», «trampa de brasa que no dice
// a que elemento pega» y «no todos los hechizos deben ser de un solo elemento debe haber un balance».
import { describe, expect, it } from 'vitest';
import { spellElements, spellTooltip, type TipLine } from '../../src/ui/menus/format';
import { finalPower } from '../../src/ui/menus/characterLogic';
import type { SpellDef } from '../../src/rpg/contracts';
import { DamageEffect } from '../../src/rpg/effects';
import { loadGameData } from '../../src/data';
import { Rng } from '../../src/core/rng';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { groupHeals } from '../../src/sim/damageGroups';
import { World } from '../../src/sim/world';
import type { Actor } from '../../src/rpg/actor';
import { content as load, session } from './helpers';

const content = load();

function arena(classId = 'ember_vanguard', seed = 1): { w: World; s: GameSession } {
    const data = loadGameData();
    const rng = new Rng(seed);
    const s = new GameSession(data.rpg, Character.create(data.rpg, classId, 'Prueba', rng), rng);
    const w = new World(data, { encounter: false, character: s.character, seed });
    s.attach(w);
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    return { w, s };
}

const spells = Object.values(content.spells).filter((s) => !s.devOnly);
type Hit = Extract<SpellDef['effects'][number], { type: 'damage' }>;
const hits = (sp: SpellDef): Hit[] =>
    sp.effects.flatMap((e) => (e.type === 'trap' ? e.effects : [e])).filter((e): e is Hit => e.type === 'damage');

/** Daño base medio de todo el hechizo a nivel 200 y rango máximo. */
const topBase = (sp: SpellDef): number =>
    hits(sp).reduce((n, e) => n + (e.min + e.max) / 2 + (e.perLevel ?? 0) * 200, 0) *
    (1 + ((sp.maxRank - 1) * sp.perRank.effectPercent) / 100);

const texts = (lines: TipLine[]): string[] => lines.flatMap((l) => ('text' in l && l.text ? [l.text] : []));

describe('daño base de los hechizos', () => {
    it('ninguno pasa de 150 a nivel 200, salvo el último de cada clase (200)', () => {
        const over = spells
            .filter((s) => topBase(s) > ((s.unlockLevel ?? 1) >= 200 ? 200 : 150) * 1.05)
            .map((s) => `${s.name}: ${Math.round(topBase(s))}`);
        expect(over).toEqual([]);
    });
});

describe('elementos de los hechizos', () => {
    for (const cls of Object.values(content.classes))
        it(`${cls.name} mezcla hechizos de uno y de dos elementos`, () => {
            const own = spells.filter((s) => s.classId === cls.id && hits(s).length > 0);
            const dual = own.filter((s) => spellElements(s).length === 2);
            expect(dual.length).toBeGreaterThanOrEqual(6);
            expect(own.length - dual.length).toBeGreaterThan(dual.length);
        });

    it('la ficha nombra cada elemento con el que pega, en el golpe directo y en las trampas', () => {
        const LABEL = { earth: 'tierra', fire: 'fuego', air: 'aire', water: 'agua', frost: 'hielo', lightning: 'rayo' };
        for (const sp of spells.filter((s) => hits(s).length > 0)) {
            const s = session(sp.classId ?? 'ember_vanguard');
            const { final } = finalPower(s, sp.id, 1);
            const shown = texts(
                spellTooltip(sp, 1, content, 'Aguante', {
                    level: 1,
                    classId: 'x',
                    known: true,
                    ...(final ? { final } : {}),
                }),
            );
            for (const e of hits(sp)) {
                expect(
                    shown.some((t) => /^Daño base: .* de /.test(t) && t.endsWith(LABEL[e.element])),
                    sp.name,
                ).toBe(true);
                expect(
                    shown.some((t) => t.startsWith('Daño final:') && t.includes(LABEL[e.element])),
                    sp.name,
                ).toBe(true);
            }
        }
    });

    it('la mina de brasa separa el golpe de fuego de la trampa', () => {
        const mine = content.spells['ember_mine']!;
        const s = session('ember_vanguard');
        const { final } = finalPower(s, 'ember_mine', 1);
        const shown = texts(
            spellTooltip(mine, 1, content, 'Aguante', { level: 1, classId: 'x', known: true, final: final! }),
        );
        expect(shown).toContain('Daño base: 26–34 de fuego');
        expect(shown.find((t) => t.startsWith('Trampa invisible'))).not.toMatch(/daño/);
    });
});

describe('cura continua (creador, 2026-12-30: «dice que se acumula 2 veces pero el efecto no dura nada»)', () => {
    const bandage = content.spells['light_bandage']!;
    const pulse = (intellect: number, flat = 0): number => {
        const s = session('storm_weaver');
        s.character.level = 200;
        s.character.stats.set('prueba', [
            { stat: 'intellect', op: 'flat', value: intellect },
            { stat: 'flatHealing', op: 'flat', value: flat },
        ]);
        return finalPower(s, 'light_bandage', 6).pulse!.min;
    };

    it('dura más que la espera del hechizo: la segunda acumulación llega de verdad', () => {
        for (const sp of spells)
            for (const e of sp.effects) {
                const st = e.type === 'status' ? content.statuses[e.statusId] : undefined;
                if (e.type !== 'status' || st?.tick?.effect.type !== 'heal') continue;
                expect(e.duration ?? st.duration, sp.name).toBeGreaterThan(sp.cooldown + sp.castTime + 1);
            }
    });

    it('crece con la Inteligencia y con las curas fijas', () => {
        expect(pulse(500) - pulse(0)).toBeGreaterThanOrEqual(29);
        expect(pulse(0, 10) - pulse(0)).toBe(10);
    });

    it('en un lanzamiento cura más con el tiempo que de golpe', () => {
        const s = session('storm_weaver');
        s.character.level = 200;
        const f = finalPower(s, 'light_bandage', 6);
        expect(f.pulse!.min * content.statuses['light_mending']!.duration).toBeGreaterThan(f.heal!.max);
        const shown = texts(
            spellTooltip(bandage, 6, content, 'Hebra', { level: 200, classId: 'x', known: true, ...f }),
        );
        expect(shown.some((t) => t.includes(`cura ${f.pulse!.min}–${f.pulse!.max}`))).toBe(true);
        expect(shown.some((t) => /En total: \d+–\d+ de vida por lanzamiento/.test(t))).toBe(true);
    });

    it('los conjuntos de curación dan curas fijas', () => {
        const sets = Object.values(content.sets).filter((s) =>
            s.bonuses.some((b) => b.modifiers.some((m) => m.stat === 'flatHealing')),
        );
        expect(sets.length).toBeGreaterThanOrEqual(20);
    });
});

describe('robo de vida (creador, 2026-12-30: «al menos un hechizo por cada elemento que robe vida»)', () => {
    const stealers = spells.filter((s) => s.effects.some((e) => e.type === 'damage' && e.lifesteal));

    it('cada clase tiene uno por elemento, y todos sus golpes roban la mitad', () => {
        for (const classId of Object.keys(content.classes)) {
            const own = stealers.filter((s) => s.classId === classId);
            const elements = new Set(own.map((s) => s.element));
            expect([...elements].sort(), classId).toEqual(['air', 'earth', 'fire', 'frost', 'lightning', 'water']);
        }
        for (const s of stealers)
            for (const e of s.effects) if (e.type === 'damage') expect(e.lifesteal, s.name).toBe(0.5);
    });

    it('en combate cura la mitad de la cifra que sale, y a vida llena no cura', () => {
        const { w } = arena('ember_vanguard');
        const e = w.spawnEnemy('melee', { x: 12, y: 10 });
        e.health = 1e6;
        const def = new DamageEffect({ type: 'damage', min: 30, max: 30, element: 'fire', lifesteal: 0.5 });
        const foe = (w as unknown as { enemyActor(x: unknown): Actor }).enemyActor(e);
        w.drainEvents();
        def.apply(w.effectContext('searing_mark'), foe, 1);
        expect(w.drainEvents().some((x) => x.type === 'heal')).toBe(false);
        w.player.health = 1;
        def.apply(w.effectContext('searing_mark'), foe, 1);
        const ev = w.drainEvents();
        const hit = ev.find((x) => x.type === 'damage');
        const heal = ev.find((x) => x.type === 'heal');
        expect(hit?.type === 'damage' && hit.amount).toBeGreaterThan(10);
        expect(heal?.type === 'heal' && heal.amount).toBe(Math.floor((hit as { amount: number }).amount / 2));
    });

    it('la ficha dice cuánto cura', () => {
        const s = session('ember_vanguard');
        const f = finalPower(s, 'searing_mark', 1);
        const sp = content.spells['searing_mark']!;
        const shown = texts(spellTooltip(sp, 1, content, 'Brasa', { level: 1, classId: 'x', known: true, ...f }));
        const half = `${Math.floor(f.final!.min / 2)}–${Math.floor(f.final!.max / 2)}`;
        expect(shown).toContain(`Roba vida: te cura ${half} (50 % de lo que pega)`);
    });

    it('dos acumulaciones a la vez salen en una sola cifra, no «+3636»', () => {
        const heal = (amount: number, source: string) => ({ type: 'heal' as const, targetId: 1, amount, source });
        const sums = groupHeals([heal(36, 'status:light_mending'), heal(36, 'status:light_mending'), heal(5, 'x')]);
        expect([...sums.values()]).toEqual([72, 5]);
    });
});
