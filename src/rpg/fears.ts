// A qué le teme un monstruo (Biblia de diversión, principio 7). Solo lee sus resistencias: no cambia
// ninguna cifra. Teme a un elemento cuando su resistencia real a él es negativa.
import type { StatSource } from '../sim/damage';
import { ELEMENTS, type Element } from './contracts';

/** Elementos a los que teme, el peor para él primero. */
export function fearedElements(stats: StatSource): Element[] {
    return ELEMENTS.filter((el) => stats.get(`resist.${el}`) < 0).sort(
        (a, b) => stats.get(`resist.${a}`) - stats.get(`resist.${b}`),
    );
}
