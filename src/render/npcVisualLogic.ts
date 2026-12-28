import { tr } from '../i18n';

type Rgb = [number, number, number];

export function npcModelAssetId<T>(model: string | undefined, assets: Record<string, T>): string {
    return model && assets[model] ? model : 'npc';
}

export function npcYawTowardPlayer(npcX: number, npcZ: number, playerX: number, playerZ: number): number {
    return -Math.atan2(playerZ - npcZ, playerX - npcX);
}

/**
 * Lo que se pinta en el cartel de un PNJ, en el idioma actual, y la clave con la que se sabe
 * si hay que volver a pintarlo (cambió el nombre, el oficio o el idioma).
 */
export function npcSignText(def: { name: string; title: string }): { name: string; title: string; key: string } {
    const name = tr(def.name);
    const title = tr(def.title);
    return { name, title, key: `${name}|${title}` };
}

/**
 * ROPA-VECINOS-01 (PROPUESTA): camisa y pantalón o falda de cada vecino. Todos llevaban un traje de
 * un solo color, el mismo para cada oficio, y parecían monos de trabajo.
 */
const OUTFITS: readonly { cloth: Rgb; legs: Rgb }[] = [
    { cloth: [0.9, 0.86, 0.76], legs: [0.24, 0.28, 0.38] },
    { cloth: [0.76, 0.42, 0.32], legs: [0.36, 0.28, 0.2] },
    { cloth: [0.42, 0.58, 0.62], legs: [0.32, 0.27, 0.22] },
    { cloth: [0.84, 0.68, 0.36], legs: [0.3, 0.33, 0.3] },
    { cloth: [0.5, 0.6, 0.42], legs: [0.42, 0.34, 0.25] },
    { cloth: [0.72, 0.5, 0.56], legs: [0.27, 0.25, 0.34] },
    { cloth: [0.86, 0.8, 0.68], legs: [0.45, 0.29, 0.22] },
    { cloth: [0.38, 0.46, 0.62], legs: [0.62, 0.55, 0.42] },
];
/** La guardia va de uniforme; el cura, de negro. */
const GUARD: { cloth: Rgb; legs: Rgb } = { cloth: [0.5, 0.18, 0.16], legs: [0.2, 0.19, 0.22] };
const UNIFORMS: Readonly<Record<string, { cloth: Rgb; legs: Rgb }>> = {
    guard: GUARD,
    castillo_capitan: GUARD,
    castillo_guardia: GUARD,
    cueva_warden: GUARD,
    crypt_warden: GUARD,
    crypt_peddler: { cloth: [0.38, 0.46, 0.62], legs: [0.42, 0.34, 0.25] },
    iglesia_cura: { cloth: [0.13, 0.12, 0.14], legs: [0.13, 0.12, 0.14] },
};

/** Colores de la ropa de un PNJ: siempre los mismos para el mismo id. */
export function npcOutfit(id: string): { cloth: Rgb; legs: Rgb } {
    let h = 7;
    for (let i = 0; i < id.length; i++) h = (h * 33 + id.charCodeAt(i)) >>> 0;
    return UNIFORMS[id] ?? OUTFITS[h % OUTFITS.length]!;
}
