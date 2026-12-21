// EQUIPO-AVISO (creador, 2026-12-20, pregunta 34): «Añade una indicación muy clara para
// equipar el arma y la ropa recibidas. Debe desaparecer cuando el jugador lo haga.»
//
// El aviso no se guarda: sale de mirar la mochila y el equipo. Hay aviso mientras la
// mochila tenga un arma o una prenda que el personaje puede ponerse en un hueco vacío.
// Al equiparla el hueco se llena y el aviso se va solo; también se va si la prenda sale
// de la mochila. No avisa de anillos, amuletos, monturas ni huacas, ni de lo que
// requiere más nivel, ni de lo que obligaría a quitarse otra pieza.
import type { Character } from './character';
import type { EquipSlot } from './contracts';
import { displacedBy } from './items';

/** Huecos de «arma y ropa». */
export const EQUIP_HINT_SLOTS: readonly EquipSlot[] = ['weapon', 'offhand', 'head', 'chest', 'hands', 'feet', 'back', 'waist'];

export interface EquipHint {
    /** Objeto de la mochila que conviene ponerse. */
    uid: string;
    itemId: string;
    name: string;
    slot: EquipSlot;
    /** Cuántas piezas más esperan aviso, además de esta. */
    more: number;
}

/** Piezas de la mochila que van a un hueco vacío, en el orden de la mochila. */
export function equipHints(c: Character): Omit<EquipHint, 'more'>[] {
    const out: Omit<EquipHint, 'more'>[] = [];
    const taken = new Set<EquipSlot>();
    for (const inst of c.inventory.slots) {
        if (!inst) continue;
        const def = c.content.items[inst.itemId];
        if (!def?.slot) continue;
        if (!c.canEquip(def).ok) continue;
        const slot = c.equipment.defaultSlot(def);
        if (!slot || !EQUIP_HINT_SLOTS.includes(slot)) continue;
        if (c.equipment.slots[slot] || taken.has(slot)) continue;
        // Una pieza que obligaría a guardar otra (escudo con arma a dos manos) no avisa.
        if (displacedBy(c.content, c.equipment.slots, def, slot).length > 0) continue;
        taken.add(slot);
        out.push({ uid: inst.uid, itemId: inst.itemId, name: def.name, slot });
    }
    return out;
}

/** El aviso que se muestra, o null si no hay nada que ponerse. */
export function equipHint(c: Character): EquipHint | null {
    const all = equipHints(c);
    const first = all[0];
    return first ? { ...first, more: all.length - 1 } : null;
}
