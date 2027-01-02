// Golpes de varios elementos (creador, 2026-12-24): las líneas de un mismo lanzamiento que
// entran a la vez en el mismo objetivo se cuentan juntas («200 (120 + 80)»), en pantalla y en
// el chat. Los golpes de un solo elemento siguen saliendo uno a uno.
import type { Element } from '../rpg/contracts';
import type { GameEvent } from './events';

export type DamageEvent = Extract<GameEvent, { type: 'damage' }>;

export interface DamageGroup {
    /** Primer golpe del grupo: de él salen origen, objetivo y hechizo. */
    first: DamageEvent;
    total: number;
    crit: boolean;
    /** Alguno de los golpes es del elemento al que teme el monstruo. */
    weak: boolean;
    /** Un sumando por elemento, en el orden en que entraron. Con uno solo, golpe normal. */
    parts: { element: Element; amount: number }[];
}

const keyOf = (e: DamageEvent): string => `${e.sourceId}|${e.targetId}|${e.ability}|${e.toPlayer}`;

/** Grupo de cada golpe; los que ya van sumados en otro no aparecen. */
export function groupDamage(events: readonly GameEvent[]): Map<DamageEvent, DamageGroup> {
    const out = new Map<DamageEvent, DamageGroup>();
    const open = new Map<string, DamageGroup>();
    for (const e of events) {
        if (e.type !== 'damage') continue;
        const el = e.element;
        const k = keyOf(e);
        const g = open.get(k);
        // El mismo elemento otra vez es otro golpe (otra flecha), no otro sumando.
        if (g && el && !g.parts.some((p) => p.element === el)) {
            g.parts.push({ element: el, amount: e.amount });
            g.total += e.amount;
            g.crit ||= e.crit;
            g.weak ||= !!e.weak;
            continue;
        }
        const parts = el ? [{ element: el, amount: e.amount }] : [];
        const n: DamageGroup = { first: e, total: e.amount, crit: e.crit, weak: !!e.weak, parts };
        out.set(e, n);
        if (el) open.set(k, n);
    }
    return out;
}

export type HealEvent = Extract<GameEvent, { type: 'heal' }>;

/**
 * Curas de una misma fuente que entran a la vez en el mismo objetivo (dos acumulaciones, un robo de
 * vida a varios enemigos): suma en la primera; las demás no aparecen. Sueltas se pisan en pantalla y
 * «+36 +36» se lee «+3636».
 */
export function groupHeals(events: readonly GameEvent[]): Map<HealEvent, number> {
    const out = new Map<HealEvent, number>();
    const first = new Map<string, HealEvent>();
    for (const e of events) {
        if (e.type !== 'heal') continue;
        const k = `${e.targetId}|${e.source}`;
        const f = first.get(k) ?? e;
        first.set(k, f);
        out.set(f, (out.get(f) ?? 0) + e.amount);
    }
    return out;
}
