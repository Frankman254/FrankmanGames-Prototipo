// Pócimas de cambio (creador, 2026-12-24): una cambia el nombre, otra los colores y otra el
// cuerpo entero (sexo, cara, cejas, peinado y proporciones). La pócima se gasta al confirmar.
import { normalizeAppearance, type Appearance } from './appearance';
import type { CharacterSex } from './contracts';

export const MAKEOVER_PARTS = ['name', 'colors', 'body'] as const;
export type MakeoverPart = (typeof MAKEOVER_PARTS)[number];

/** Campos del aspecto que son un color; los demás son del cuerpo. */
const COLOR_KEYS = ['skin', 'hairColor', 'cloth', 'trim', 'eyes'] as const;

export interface MakeoverChange {
    name?: string;
    sex?: CharacterSex;
    appearance?: Appearance;
}

export const NAME_MIN = 2;
export const NAME_MAX = 24;

/** Nombre válido: 2–24 letras o dígitos, espacios, apóstrofo o guion; sin espacios en los extremos (NOM-01, creador 2026-11-18: máx. 24, dígitos permitidos). */
export function validateName(raw: string): string | null {
    const n = raw.trim().replace(/\s+/g, ' ');
    if (n.length < NAME_MIN) return `Mínimo ${NAME_MIN} caracteres`;
    if (n.length > NAME_MAX) return `Máximo ${NAME_MAX} caracteres`;
    if (!/^[\p{L}\p{N}][\p{L}\p{N} '\-]*$/u.test(n)) return 'Sólo letras, números, espacios, apóstrofo o guion';
    return null;
}

/** El aspecto actual con sólo la parte que esa pócima puede cambiar. */
export function mergeAppearance(part: 'colors' | 'body', current: Appearance, next: unknown): Appearance {
    const n = normalizeAppearance(next, current);
    const [base, over] = part === 'colors' ? [current, n] : [n, current];
    const out = { ...base };
    for (const k of COLOR_KEYS) out[k] = over[k];
    return out;
}
