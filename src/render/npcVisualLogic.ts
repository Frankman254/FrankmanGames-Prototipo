import { tr } from '../i18n';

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
