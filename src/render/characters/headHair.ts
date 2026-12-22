/**
 * PERS-PUL-01: qué hace la pieza de cabeza con el pelo. Puro, sin Babylon.
 *
 * El creador (2026-12-22) no quiere héroes calvos con ninguna pieza de cabeza: en los seis
 * héroes VRoid la capucha deja el pelo (flequillo y lados asoman). El yelmo cerrado sigue
 * tapándolo, en espera de su decisión. Los modelos viejos conservan la regla de `coversHair`.
 */
import { coversHair } from '../../world/look';
import { isVroidHero } from './eyeTint';

/** ¿La pieza de cabeza de tipo `headKind` quita el pelo del modelo `file`? */
export function dropsHair(headKind: string | undefined, file: string): boolean {
    if (!coversHair(headKind)) return false;
    return !(headKind === 'hood' && isVroidHero(file));
}

/** Sufijo de la variante de pelo aplastado que va bajo la capucha (la modela Codex). */
export const HOOD_HAIR_SUFFIX = '_capucha';
const BASE_HAIR = /^Pelo_(short|long|bun)$/;
const HOOD_HAIR = /^Pelo_(short|long|bun)_capucha$/;

/**
 * Piezas de pelo que sobran, vistas las que quedan en el modelo tras elegir corte y quitar
 * lo que tapa la cabeza. Bajo capucha, el corte con variante aplastada (`Pelo_<corte>_capucha`)
 * la usa y suelta el normal. Sin capucha, o si su corte ya no está, la variante sobra.
 * `clipping` lista los cortes que siguen bajo capucha sin variante: ese pelo puede atravesar la tela.
 */
export function hoodHairDrops(present: readonly string[], hooded: boolean): { drop: string[]; clipping: string[] } {
    const have = new Set(present);
    const drop: string[] = [];
    const clipping: string[] = [];
    for (const part of present) {
        if (BASE_HAIR.test(part) && hooded) {
            if (have.has(part + HOOD_HAIR_SUFFIX)) drop.push(part);
            else clipping.push(part);
        }
        if (HOOD_HAIR.test(part) && !(hooded && have.has(part.slice(0, -HOOD_HAIR_SUFFIX.length)))) drop.push(part);
    }
    return { drop, clipping };
}
