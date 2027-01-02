// «Te faltó esto» (Biblia de diversión, principio 13): cuánta vida le quedaba al jefe al caer ante él
// y cuál ha sido el mejor intento. En cifras de vida (creador, 2027-01-01), no en porcentaje.

/** Vida que le quedaba y la que tiene entera. */
export interface LifeLeft {
    left: number;
    max: number;
}

/** Por jefe, lo mínimo que se le dejó. Se borra al vencerlo. */
export type BossAttempts = Record<string, LifeLeft>;

export interface AttemptView extends LifeLeft {
    name: string;
    /** El mejor intento anterior; `null` si es el primero. */
    best: LifeLeft | null;
}

/** Con esta parte de la vida o menos se dice «solo». */
const CLOSE = 0.25;

/** Vida que le quedaba, hacia arriba: si seguía vivo, nunca 0. */
export function lifeLeft(health: number, maxHealth: number): LifeLeft {
    const max = Math.max(1, Math.round(maxHealth));
    return { left: Math.min(max, Math.max(0, Math.ceil(health))), max };
}

/** Parte de la vida que quedaba (0–1): el mismo jefe puede tener más vida otro día. */
export const shareLeft = (l: LifeLeft): number => l.left / l.max;

/** Apunta la caída; devuelve la marca anterior. */
export function recordAttempt(attempts: BossAttempts, boss: string, now: LifeLeft): LifeLeft | null {
    const best = attempts[boss] ?? null;
    if (!best || shareLeft(now) < shareLeft(best)) attempts[boss] = now;
    return best;
}

/** Lo guardado puede venir roto o de otra versión: solo pasa vida de verdad. */
export function parseAttempts(raw: unknown): BossAttempts {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out: BossAttempts = {};
    for (const [boss, v] of Object.entries(raw)) {
        const { left, max } = (v ?? {}) as Partial<LifeLeft>;
        if (typeof left === 'number' && typeof max === 'number' && left > 0 && left <= max) out[boss] = { left, max };
    }
    return out;
}

/** Plantilla de la frase; `{n}` es la vida que quedaba y `{max}` la entera. */
export function attemptPhrase(l: LifeLeft): string {
    return shareLeft(l) <= CLOSE ? 'Solo le quedaban {n} de {max} de vida' : 'Le quedaban {n} de {max} de vida';
}
