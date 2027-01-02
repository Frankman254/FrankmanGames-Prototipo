// CIFRAS-01: las cifras de verdad de un efecto y de un enemigo, para enseñarlas al pasar el puntero.
// Solo lee: usa las mismas cuentas que el combate y no cambia nada. Sin DOM.
import { Actor } from '../rpg/actor';
import type { EffectDef, Element, StatId, StatusDef } from '../rpg/contracts';
import { HealEffect, type EffectContext } from '../rpg/effects';
import type { ActiveStatus } from '../rpg/status';
import { effectiveResist, previewHit, type DamageRules, type HitSpec } from './damage';

/** Lo que cambia un efecto en una característica: cuánto suma y en cuánto la deja. */
export interface StatChange {
    stat: StatId;
    op: 'flat' | 'percent';
    /** Ya con las acumulaciones. */
    value: number;
    before: number;
    after: number;
}

/** Lo que hace cada pulso (todas las acumulaciones juntas) y lo que queda por hacer. */
export interface PulseFigures {
    kind: 'damage' | 'heal';
    element: Element | null;
    every: number;
    min: number;
    max: number;
    left: number;
}

export interface StatusFigures {
    id: string;
    /** El estado tal como se aplicó: con el rango y el crítico de quien lo puso. */
    def: StatusDef;
    remaining: number;
    duration: number;
    stacks: number;
    changes: StatChange[];
    /** Vida que aún absorbe (solo escudos). */
    shield: number;
    /** % del daño que pasa al aliado. */
    sharePercent: number;
    pulse: PulseFigures | null;
}

/** Un ataque del enemigo y lo que te haría ahora mismo, sin crítico. */
export interface FoeBlow {
    name: string | null;
    element: Element;
    min: number;
    max: number;
}

export interface FoeCard {
    id: number;
    name: string;
    level: number;
    health: number;
    maxHealth: number;
    /** % que resta a cada elemento; negativo = le duele más. */
    resists: { element: Element; value: number }[];
    blows: FoeBlow[];
    statuses: StatusFigures[];
}

/** Ajuste final del daño que pone el mundo (diferencia de nivel, tiempo). */
export type DamageAdjust = (source: Actor, target: Actor, amount: number, element: Element) => number;

const raw: DamageAdjust = (_s, _t, n) => n;

/** La tirada en un extremo: da lo mínimo o lo máximo que puede salir. */
function healAt(effect: Extract<EffectDef, { type: 'heal' }>, caster: Actor, end: 'min' | 'max'): number {
    const rng = { range: (min: number, max: number) => (end === 'min' ? min : max) };
    return Math.max(0, new HealEffect(effect).amount({ caster, rng } as unknown as EffectContext, 1));
}

function pulseOf(s: ActiveStatus, target: Actor, rules: DamageRules, adjust: DamageAdjust): PulseFigures | null {
    const tick = s.def.tick;
    if (!tick || (tick.effect.type !== 'damage' && tick.effect.type !== 'heal')) return null;
    const source = s.source instanceof Actor ? s.source : target;
    // El último pulso coincide con el final; el reloj del pulso ya lleva parte del camino.
    const left = Math.max(0, Math.floor((s.tickTimer + s.remaining) / tick.every + 1e-6));
    const base = { every: tick.every, left };
    if (tick.effect.type === 'heal') {
        const e = tick.effect;
        return {
            ...base,
            kind: 'heal',
            element: null,
            min: healAt(e, source, 'min') * s.stacks,
            max: healAt(e, source, 'max') * s.stacks,
        };
    }
    const e = tick.effect;
    const level = (e.perLevel ?? 0) * source.level;
    const hit: HitSpec = {
        min: e.min + level,
        max: e.max + level,
        element: e.element,
        scaling: e.scaling ?? 0,
        critChance: 0,
        critBonus: 0,
    };
    const p = previewHit(hit, source, target.stats, rules);
    return {
        ...base,
        kind: 'damage',
        element: e.element,
        min: adjust(source, target, p.min, e.element) * s.stacks,
        max: adjust(source, target, p.max, e.element) * s.stacks,
    };
}

/** Cifras completas de los efectos que lleva encima un actor. */
export function statusFigures(a: Actor, rules: DamageRules, adjust: DamageAdjust = raw): StatusFigures[] {
    return a.statuses.list.map((s) => {
        const without = s.def.modifiers.length ? a.stats.clone() : null;
        without?.remove(`status:${s.def.id}`);
        return {
            id: s.def.id,
            def: s.def,
            remaining: Math.max(0, s.remaining),
            duration: s.duration,
            stacks: s.stacks,
            changes: s.def.modifiers.map((m) => ({
                stat: m.stat,
                op: m.op,
                value: m.value * s.stacks,
                before: without!.get(m.stat),
                after: a.stats.get(m.stat),
            })),
            shield: Math.ceil(s.shield),
            sharePercent: s.sharePercent,
            pulse: pulseOf(s, a, rules, adjust),
        };
    });
}

/** Lo que te haría un ataque suyo, con tus resistencias puestas. */
export function foeBlow(
    foe: Actor,
    you: Actor,
    at: { name?: string | null; damageMin: number; damageMax: number; element: Element },
    rules: DamageRules,
    adjust: DamageAdjust = raw,
): FoeBlow {
    const hit: HitSpec = {
        min: at.damageMin,
        max: at.damageMax,
        element: at.element,
        scaling: 0,
        critChance: 0,
        critBonus: 0,
    };
    const p = previewHit(hit, foe, you.stats, rules);
    return {
        name: at.name ?? null,
        element: at.element,
        min: adjust(foe, you, p.min, at.element),
        max: adjust(foe, you, p.max, at.element),
    };
}

/** Resistencias reales, con su tope: las que no son 0. */
export function foeResists(foe: Actor, elements: readonly Element[], rules: DamageRules): FoeCard['resists'] {
    return elements
        .map((element) => ({ element, value: Math.round(effectiveResist(foe.stats, element, rules)) }))
        .filter((r) => r.value !== 0);
}
