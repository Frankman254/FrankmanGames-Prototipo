// UI-FICHA-01: la hoja de personaje enseña lo que de verdad hace el juego, sin fórmulas copiadas.
import { describe, expect, it } from 'vitest';
import { DamageEffect } from '../../src/rpg/effects';
import { PRIMARY_STATS, type GameSessionApi, type StatId } from '../../src/rpg/contracts';
import { statPointCost } from '../../src/rpg/statCapital';
import { compileSpell } from '../../src/rpg/spells';
import { FakeSession } from '../../src/ui/menus/fake/fakeSession';
import { playerPowers, previewSpend, sheetFrom, unitsFor } from '../../src/ui/menus/characterLogic';
import { previewHit } from '../../src/sim/damage';
import { content, session } from '../rpg/helpers';

const ready = (classId = 'ember_vanguard', points = 400) => {
    const s = session(classId);
    s.character.unspentStatPoints = points;
    return s;
};

/** Todas las cifras de la hoja, para comparar lo prometido con lo que queda. */
const figures = (s: ReturnType<typeof ready>): Record<string, number> =>
    Object.fromEntries(s.player().stats.map((l) => [l.stat, l.value]));

describe('vista previa del reparto de puntos', () => {
    for (const stat of PRIMARY_STATS)
        for (const budget of [1, 2, 7, 150, Infinity])
            it(`${stat} con ${budget}: lo prometido es lo que queda`, () => {
                const s = ready();
                // Un estado con porcentajes y planos encima: la cuenta tiene que respetarlos.
                s.character.stats.set('status:prueba', [
                    { stat, op: 'percent', value: 20 },
                    { stat: 'maxHealth', op: 'percent', value: 10 },
                    { stat: 'maxResource', op: 'flat', value: 15 },
                ]);
                const before = figures(s);
                const pv = previewSpend(s, stat, budget);
                const free = s.character.unspentStatPoints;
                const r = s.spendStatPoints(stat, budget);
                expect(r.ok).toBe(pv.units > 0);
                expect(free - s.character.unspentStatPoints).toBe(pv.spent);
                const after = figures(s);
                const promised = { ...before, ...Object.fromEntries(pv.changes.map((d) => [d.stat, d.after])) };
                for (const id of Object.keys(after)) expect(promised[id], id).toBeCloseTo(after[id]!, 8);
                for (const d of pv.changes) expect(d.before, d.stat).toBeCloseTo(before[d.stat]!, 8);
            });

    it('cruza los tramos de coste igual que el juego', () => {
        const costs = Object.fromEntries(
            PRIMARY_STATS.map((k) => [k, content().characteristics[k].pointCost]),
        ) as never;
        for (const stat of PRIMARY_STATS)
            for (const budget of [1, 99, 100, 101, 250, 399]) {
                const s = ready('ember_vanguard', budget);
                s.spendStatPoints(stat, Infinity);
                expect(unitsFor(stat, 0, budget, costs).units).toBe(s.character.allocated[stat] ?? 0);
                expect(s.statPointCost(stat)).toBe(statPointCost(stat, s.character.allocated[stat] ?? 0, costs));
            }
    });

    it('no promete nada sin puntos ni con una cantidad que no llega', () => {
        expect(previewSpend(ready('ember_vanguard', 0), 'vitality', Infinity).units).toBe(0);
        const s = ready('ember_vanguard', 5);
        const pv = previewSpend(s, 'spirit', 1);
        expect(pv.nextCost).toBeGreaterThan(1);
        expect(pv.units).toBe(0);
        expect(pv.changes.every((d) => d.before === d.after)).toBe(true);
    });

    it('no toca al personaje: es solo una cuenta', () => {
        const s = ready();
        const before = JSON.stringify(s.player());
        previewSpend(s, 'intellect', 50);
        expect(JSON.stringify(s.player())).toBe(before);
    });
});

describe('cuánto pega el jugador', () => {
    it('la hoja rehecha da las mismas cifras que el personaje', () => {
        const s = ready('storm_weaver');
        s.spendStatPoints('will', 60);
        const sheet = sheetFrom(s.player().stats, content());
        for (const l of s.player().stats) expect(sheet.get(l.stat as StatId), l.stat).toBeCloseTo(l.value, 8);
    });

    it('el daño de cada hechizo es el de previewHit con sus efectos', () => {
        for (const classId of Object.keys(content().classes)) {
            const s = ready(classId);
            const c = s.character;
            const cls = content().classes[classId]!;
            const powers = playerPowers(s, c.stats);
            expect(powers[0]!.id).toBe('weapon');
            expect(powers[0]!.max).toBeGreaterThan(0);
            for (const { spellId, rank } of s.spellbook().known) {
                const spell = compileSpell(content(), content().spells[spellId]!, rank);
                const hits = spell.effects.filter((e): e is DamageEffect => e instanceof DamageEffect);
                const line = powers.find((l) => l.id === spellId && l.kind === 'damage');
                if (!hits.length) {
                    expect(line, spellId).toBeUndefined();
                    continue;
                }
                let max = 0;
                for (const { def } of hits)
                    max += previewHit(
                        {
                            min: (def.min + (def.perLevel ?? 0) * c.level) * spell.power,
                            max: (def.max + (def.perLevel ?? 0) * c.level) * spell.power,
                            element: def.element,
                            scaling: def.scaling ?? 0,
                            critChance: 0,
                            critBonus: 0,
                        },
                        {
                            stats: c.stats,
                            mainStat: cls.mainStat ?? null,
                            affinity: cls.affinity ?? [],
                            affinityBonus: cls.affinityBonus ?? 0,
                        },
                        null,
                        { elementStat: content().rules.elementStat, resistCap: content().progression.resistCap },
                    ).max;
                expect(line!.max, spellId).toBeCloseTo(max, 8);
            }
        }
    });

    it('lo que promete la vista previa es lo que pega después', () => {
        const s = ready('storm_weaver');
        for (const stat of PRIMARY_STATS) {
            const pv = previewSpend(s, stat, 40);
            s.spendStatPoints(stat, 40);
            const now = playerPowers(s, s.character.stats);
            for (const d of pv.powers) {
                const line = now.find((l) => l.id === d.line.id && l.kind === d.line.kind)!;
                expect([line.min, line.max], `${stat} ${line.id}`).toEqual(d.after);
            }
        }
    });

    it('con un contenido sin reglas (sesión de prueba) no rompe: solo enseña la característica', () => {
        const s = FakeSession.create('ember_vanguard', 'Prueba', 1) as unknown as GameSessionApi;
        expect(playerPowers(s, { get: () => 0 })).toEqual([]);
        const pv = previewSpend(s, 'strength', 1);
        expect(pv.powers).toEqual([]);
        expect(pv.changes[0]!.stat).toBe('strength');
    });
});
