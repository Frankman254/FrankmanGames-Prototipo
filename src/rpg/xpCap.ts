// XP-TOPE (creador, 2026-12-20, pregunta 37): alternativas de límite a la XP que da un monstruo
// muy superior al jugador. PROPUESTA para medir: el juego no usa ninguna hasta que el creador elija.
// Las tres parten de la XP real que da hoy la muerte (ya con la cercanía de nivel y el grupo) y del
// coste del nivel del jugador, de modo que valen igual a nivel 9 que a nivel 90.
import { xpToNext } from './progression';
import type { ContentDb } from './contracts';

type Progression = ContentDb['progression'];

export type XpCapRule =
    /** Techo fijo: una muerte da como mucho `fraction` del nivel actual del jugador. */
    | { kind: 'techo'; fraction: number }
    /**
     * Nivel efectivo: por encima de `margin` niveles (o de `marginRatio` del nivel del jugador, lo que
     * sea mayor), la XP baja en la misma proporción en que sube el coste del nivel del monstruo. Así
     * da la misma parte de un nivel que si fuera de nivel jugador + margen.
     */
    | { kind: 'efectivo'; margin: number; marginRatio: number }
    /** Saturación suave: `C · tanh(xp / C)` con `C = fraction` del nivel actual; casi no toca lo normal. */
    | { kind: 'suave'; fraction: number };

/** Las tres alternativas con las cifras que se midieron (PROPUESTA). */
export const XP_CAP_ALTERNATIVAS: Readonly<Record<'A' | 'B' | 'C', XpCapRule>> = {
    A: { kind: 'techo', fraction: 0.25 },
    B: { kind: 'efectivo', margin: 3, marginRatio: 0.25 },
    C: { kind: 'suave', fraction: 0.5 },
};

/** Margen de niveles de la regla de nivel efectivo para un jugador de nivel `level`. */
export function effectiveMargin(rule: Extract<XpCapRule, { kind: 'efectivo' }>, level: number): number {
    return Math.max(rule.margin, Math.ceil(rule.marginRatio * level));
}

/**
 * XP de una muerte tras aplicar la regla. `raw` es la que da hoy el juego; `enemyLevel`, el nivel del
 * monstruo muerto. Nunca sube la XP y conserva al menos 1 si había alguna.
 */
export function capKillXp(
    p: Progression,
    rule: XpCapRule,
    raw: number,
    playerLevel: number,
    enemyLevel: number,
): number {
    if (raw <= 0) return 0;
    const need = xpToNext(p, playerLevel);
    if (need <= 0) return raw;
    let out = raw;
    if (rule.kind === 'techo') out = Math.min(raw, rule.fraction * need);
    else if (rule.kind === 'suave') {
        const c = rule.fraction * need;
        out = c * Math.tanh(raw / c);
    } else {
        const ref = playerLevel + effectiveMargin(rule, playerLevel);
        if (enemyLevel > ref) out = (raw * xpToNext(p, ref)) / xpToNext(p, enemyLevel);
    }
    return Math.max(1, Math.min(raw, Math.round(out)));
}
