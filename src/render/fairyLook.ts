// HADA-02: skins y color del hada guía (creador, 2026-12-10: «serian como skins del hada las cuales
// deberiamos poder cambiar en el inventario y poder personalizar el color del hada pero su luz se
// mantiene blanca»). Lógica pura: qué skin se ve y de qué color es el brillo.
import type { Rgb } from './fairyFollow';

export interface FairySkin {
    id: string;
    name: string;
    /** `assets/models/<model>.glb`. */
    model: string;
    /** El cuerpo (gris neutro) toma también el color elegido. */
    tintBody?: boolean;
}

export interface FairySkinOption extends FairySkin {
    /** ¿Está ya su modelo en `assets/models/`? (vela y semilla llegan con CDX-HADA-02). */
    available: boolean;
}

/** Color por defecto del brillo: blanco (creador, 2026-12-09: «su color normal es blanco»). */
export const FAIRY_DEFAULT_COLOR = '#ffffff';

/** `#rrggbb` (o `#rgb`) a RGB 0–1; null si no es un color. */
export function hexToRgb(hex: string): Rgb | null {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    let h = m[1]!;
    if (h.length === 3) h = h.replace(/./g, (c) => c + c);
    const n = parseInt(h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToHex(rgb: readonly number[]): string {
    const c = (v: number | undefined): string =>
        Math.round(Math.min(1, Math.max(0, v ?? 0)) * 255)
            .toString(16)
            .padStart(2, '0');
    return `#${c(rgb[0])}${c(rgb[1])}${c(rgb[2])}`;
}

/** Color guardado en minúsculas y con seis cifras; lo que no sea un color vuelve al blanco. */
export function normalizeFairyColor(v: unknown): string {
    if (typeof v !== 'string') return FAIRY_DEFAULT_COLOR;
    const rgb = hexToRgb(v);
    return rgb ? rgbToHex(rgb) : FAIRY_DEFAULT_COLOR;
}

export function fairySkinOptions(skins: readonly FairySkin[], hasModel: (model: string) => boolean): FairySkinOption[] {
    return skins.map((s) => ({ ...s, available: hasModel(s.model) }));
}

/** La skin elegida si su modelo existe; si no, la primera que lo tenga. */
export function resolveFairySkin(
    skins: readonly FairySkin[],
    id: string,
    hasModel: (model: string) => boolean,
): FairySkin | null {
    const want = skins.find((s) => s.id === id);
    if (want && hasModel(want.model)) return want;
    return skins.find((s) => hasModel(s.model)) ?? null;
}
