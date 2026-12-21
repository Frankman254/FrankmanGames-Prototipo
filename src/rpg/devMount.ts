// Montura de desarrollador (F21): solo en `npm run dev` y, desde PN1-01, solo si se pide a mano
// (`DEV_KIT_KEY`). Al darse va puesta desde el nivel 1 y corre mucho, para recorrer el mapa al probar. No se vende, no cae y
// ninguna misión la da: `tests/rpg/devMount.test.ts` lo vigila. Su modelo es el águila arpía esculpida
// de MOD-01 (`assets/models/aguila_arpia.glb`); sin él usa la montura de siempre. La arpía anterior
// (`montura_arpia.glb`) queda desactivada sin borrar.
// Además deja en la mochila las monturas de arte en revisión: Diostedé, Crestalba y las tres Falcopamas.
import type { Character } from './character';
import type { ItemDef } from './contracts';

export const DEV_MOUNT_ID = 'mount_dev_harpy';
/**
 * PN1-01 (creador, 2026-12-15): la partida nueva no trae nada de desarrollo. La montura y el
 * catálogo de pruebas se dan solo si esta clave de `localStorage` vale "1" (Opciones › Desarrollo).
 */
export const DEV_KIT_KEY = 'frankmangames.devMount';
/** Diostedé de pruebas: va a la mochila para probar el modelo, sus clips de vuelo y sus variantes. */
export const DEV_DIOSTEDE_ID = 'mount_dev_diostede';
/** Crestalba: ave original de cresta bifurcada, siete clips y diez apariencias. */
export const DEV_CRESTALBA_ID = 'mount_dev_crestalba';
/** Falcopama: ave de alas anchas, siete clips y diez apariencias (MOD-02b). */
export const DEV_FALCOPAMA_ID = 'mount_dev_falcopama';
/** Falcopama nueva (ASSET-FACTORY-02): rehecha desde la lámina del creador; la anterior se conserva. */
export const DEV_FALCOPAMA_V2_ID = 'mount_dev_falcopama_v2';
/** Falcopama simétrica (ASSET-FACTORY-02c): hecha desde cero, media ave con espejo; las anteriores se conservan. */
export const DEV_FALCOPAMA_V3_ID = 'mount_dev_falcopama_v3';
/** Objetos que solo existen en desarrollo: no salen de botín, tiendas ni misiones. */
export const DEV_ONLY_ITEM_IDS: readonly string[] = [
    DEV_MOUNT_ID,
    DEV_DIOSTEDE_ID,
    DEV_CRESTALBA_ID,
    DEV_FALCOPAMA_ID,
    DEV_FALCOPAMA_V2_ID,
    DEV_FALCOPAMA_V3_ID,
    'iguanera_head',
    'iguanera_back',
    'iguanera_amulet',
    'iguanera_waist',
    'iguanera_feet',
    'iguanera_ring',
];

/**
 * Kit de potencia (creador, 2026-11-19): las falcopamas de elemento y de brío y las huacas
 * (scripts/balance/falcopamasHuacas.mjs). Por ahora solo las traen las partidas de prueba; cómo se
 * consiguen en el juego está por decidir, así que aún no caen ni se venden.
 */
export function isPowerKitItem(def: Pick<ItemDef, 'id' | 'slot'>): boolean {
    return def.slot === 'huaca' || def.id.startsWith('mount_falcopama_');
}

/**
 * Le da la montura al personaje si no la tiene y se la pone si no lleva otra.
 * Devuelve true si cambió algo.
 */
export function grantDevMount(c: Character): boolean {
    if (!c.content.items[DEV_MOUNT_ID]) return false;
    let changed = false;
    // El Diostedé va a la mochila (sin ponerla), también en partidas que ya llevan la arpía.
    if (
        c.content.items[DEV_DIOSTEDE_ID] &&
        c.inventory.count(DEV_DIOSTEDE_ID) === 0 &&
        c.equipment.slots.mount?.itemId !== DEV_DIOSTEDE_ID &&
        c.give(DEV_DIOSTEDE_ID, 1) === 0
    )
        changed = true;
    if (
        c.content.items[DEV_CRESTALBA_ID] &&
        c.inventory.count(DEV_CRESTALBA_ID) === 0 &&
        c.equipment.slots.mount?.itemId !== DEV_CRESTALBA_ID &&
        c.give(DEV_CRESTALBA_ID, 1) === 0
    )
        changed = true;
    if (
        c.content.items[DEV_FALCOPAMA_ID] &&
        c.inventory.count(DEV_FALCOPAMA_ID) === 0 &&
        c.equipment.slots.mount?.itemId !== DEV_FALCOPAMA_ID &&
        c.give(DEV_FALCOPAMA_ID, 1) === 0
    )
        changed = true;
    if (
        c.content.items[DEV_FALCOPAMA_V2_ID] &&
        c.inventory.count(DEV_FALCOPAMA_V2_ID) === 0 &&
        c.equipment.slots.mount?.itemId !== DEV_FALCOPAMA_V2_ID &&
        c.give(DEV_FALCOPAMA_V2_ID, 1) === 0
    )
        changed = true;
    if (
        c.content.items[DEV_FALCOPAMA_V3_ID] &&
        c.inventory.count(DEV_FALCOPAMA_V3_ID) === 0 &&
        c.equipment.slots.mount?.itemId !== DEV_FALCOPAMA_V3_ID &&
        c.give(DEV_FALCOPAMA_V3_ID, 1) === 0
    )
        changed = true;
    if (c.equipment.slots.mount?.itemId === DEV_MOUNT_ID) return changed;
    if (c.inventory.count(DEV_MOUNT_ID) === 0) {
        if (c.give(DEV_MOUNT_ID, 1) > 0) return false;
        changed = true;
    }
    if (!c.equipment.slots.mount) {
        const inst = c.inventory.slots.find((s) => s?.itemId === DEV_MOUNT_ID);
        if (inst && c.equip(inst.uid, 'mount').ok) changed = true;
    }
    return changed;
}
