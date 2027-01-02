// «Te faltó esto» (Biblia de diversión, principio 13): cuánta vida le quedaba al jefe al caer ante él
// y cuál ha sido el mejor intento. La cifra es siempre la verdadera, aunque sea un 90 %.

/** Por jefe, lo mínimo que se le dejó (% de vida). Se borra al vencerlo. */
export type BossAttempts = Record<string, number>;

export interface AttemptView {
    name: string;
    /** % de vida que le quedaba en esta caída. */
    left: number;
    /** El mejor intento anterior; `null` si es el primero. */
    best: number | null;
}

/** A partir de aquí se dice «poco». */
const CLOSE = 25;

/** % que le quedaba, hacia arriba: si seguía vivo, nunca 0. */
export function lifeLeft(health: number, maxHealth: number): number {
    if (maxHealth <= 0) return 0;
    return Math.min(100, Math.max(0, Math.ceil((100 * health) / maxHealth)));
}

/** Apunta la caída; devuelve la marca anterior. */
export function recordAttempt(attempts: BossAttempts, boss: string, left: number): number | null {
    const best = attempts[boss] ?? null;
    attempts[boss] = best === null ? left : Math.min(best, left);
    return best;
}

/** Lo guardado puede venir roto o de otra versión: solo pasan porcentajes de verdad. */
export function parseAttempts(raw: unknown): BossAttempts {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return Object.fromEntries(
        Object.entries(raw).filter(([, v]) => typeof v === 'number' && v > 0 && v <= 100),
    ) as BossAttempts;
}

/** Plantilla de la frase; `{n}` es el porcentaje. */
export function attemptPhrase(left: number): string {
    return left <= CLOSE ? 'Le quedaba poco: {n} %' : 'Le quedaba un {n} % de vida';
}
