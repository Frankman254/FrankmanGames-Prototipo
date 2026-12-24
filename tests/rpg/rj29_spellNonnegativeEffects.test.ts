import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { ELEMENTS } from '../../src/rpg/contracts';
import {
    BonusVsStatusEffect,
    createEffect,
    DamageEffect,
    Effect,
    HealEffect,
    StatusEffect,
    TrapEffect,
    ZoneEffect,
} from '../../src/rpg/effects';
import { compileSpell } from '../../src/rpg/spells';
import { previewHit, resolveHit, type HitSpec } from '../../src/sim/damage';
import { Rng } from '../../src/core/rng';
import { RecordingContext, fixedRng } from '../rpg/helpers';

const rpg = loadGameData().rpg;
const classIds = Object.keys(rpg.classes);
const damageRules = { elementStat: rpg.rules.elementStat, resistCap: rpg.progression.resistCap };

function collectNumericEffects(
    effect: Effect,
    power: number,
    inspect: (effect: DamageEffect | HealEffect | BonusVsStatusEffect, power: number) => void,
): void {
    if (effect instanceof DamageEffect || effect instanceof HealEffect || effect instanceof BonusVsStatusEffect) {
        inspect(effect, power);
        return;
    }
    if (effect instanceof ZoneEffect || effect instanceof TrapEffect)
        for (const child of effect.children) collectNumericEffects(child, power, inspect);
    if (effect instanceof StatusEffect && effect.status.tick)
        collectNumericEffects(createEffect(effect.status.tick.effect, rpg), 1, inspect);
}

describe('RJ-29: daño y curación de hechizos de jugador no negativos', () => {
    it('mantiene resultados no negativos en todos los rangos con resistencias elementales al tope', () => {
        const players = new Map(
            classIds.map((id) => {
                const player = Character.create(rpg, id, 'Prueba', new Rng(29));
                player.level = rpg.progression.maxLevel;
                return [id, player] as const;
            }),
        );
        const target = players.get(classIds[0]!)!;
        target.stats.set(
            'rj29-resistencias',
            ELEMENTS.map((element) => ({
                stat: `resist.${element}` as never,
                op: 'flat' as const,
                value: rpg.progression.resistCap + 1000,
            })),
        );

        const spells = Object.values(rpg.spells).filter((spell) => !spell.devOnly);
        let checkedDamageEffects = 0;
        let checkedHealEffects = 0;

        for (const spell of spells) {
            const casterIds = spell.classId === null ? classIds : [spell.classId];
            for (const classId of casterIds) {
                const caster = players.get(classId)!;
                for (let rank = 1; rank <= spell.maxRank; rank++) {
                    const compiled = compileSpell(rpg, spell, rank);
                    for (const effect of compiled.effects) {
                        collectNumericEffects(effect, compiled.power, (numeric, power) => {
                            const label = `${spell.id} (${classId}) rango ${rank}`;
                            if (numeric instanceof HealEffect) {
                                for (const sample of [0, 0.999999]) {
                                    const context = new RecordingContext(caster, fixedRng(sample));
                                    numeric.apply(context, caster, power);
                                    const amount = context.calls.find(([type]) => type === 'heal')?.[2] as
                                        number | undefined;
                                    expect(amount, label).toBeDefined();
                                    expect(amount, `${label} curación`).toBeGreaterThanOrEqual(0);
                                }
                                checkedHealEffects++;
                                return;
                            }

                            if (numeric instanceof BonusVsStatusEffect) {
                                const status = rpg.statuses[numeric.def.statusId];
                                expect(status, label).toBeDefined();
                                if (!status) return;
                                target.statuses.apply(status);
                            }
                            const context = new RecordingContext(caster, fixedRng(0));
                            context.critChance = compiled.critChance;
                            context.critBonus = compiled.critBonus;
                            numeric.apply(context, target, power);
                            const hit = context.calls.find(([type]) => type === 'damage')?.[2] as HitSpec | undefined;
                            if (numeric instanceof BonusVsStatusEffect) target.statuses.remove(numeric.def.statusId);
                            expect(hit, label).toBeDefined();
                            if (!hit) return;

                            const preview = previewHit(hit, caster, target.stats, damageRules);
                            for (const [key, amount] of Object.entries(preview)) {
                                if (key !== 'critChance') expect(amount, `${label} ${key}`).toBeGreaterThanOrEqual(0);
                            }
                            for (const sample of [0, 0.999999]) {
                                const result = resolveHit(fixedRng(sample, 0), hit, caster, target.stats, damageRules);
                                expect(result.amount, `${label} con resistencia al tope`).toBeGreaterThanOrEqual(0);
                            }
                            checkedDamageEffects++;
                        });
                    }
                }
            }
        }

        expect(spells.length).toBeGreaterThan(0);
        expect(checkedDamageEffects).toBeGreaterThan(0);
        expect(checkedHealEffects).toBeGreaterThan(0);
    });
});
