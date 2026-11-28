// Catálogo de pruebas (creador, 2026-11-07: «mete todos los ítems del juego en el inventario
// para analizarlos»). Solo en desarrollo y en las partidas de prueba: una unidad de cada objeto
// que el personaje aún no tenga; lo que no cabe en la mochila va al banco.
// Creador, 2026-11-28: «que tengan todos los items disponibles para su nivel de personaje»: el
// catálogo se limita a los objetos de nivel igual o menor al del personaje.
import type { Character } from './character';

export interface CatalogResult {
    bag: number;
    bank: number;
}

/** Ids de los objetos hasta `maxLevel` que el personaje no lleva en mochila, equipo ni banco. */
export function missingItems(c: Character, maxLevel = Infinity): string[] {
    const owned = new Set<string>();
    for (const s of c.inventory.slots) if (s) owned.add(s.itemId);
    for (const s of Object.values(c.equipment.slots)) if (s) owned.add(s.itemId);
    for (const s of c.bank.view()) owned.add(s.itemId);
    return Object.values(c.content.items)
        .filter((d) => d.level <= maxLevel && !owned.has(d.id))
        .map((d) => d.id)
        .sort();
}

/**
 * Da una unidad de cada objeto que falte hasta `maxLevel`: primero a la mochila, dejando
 * `keepFree` huecos libres para el botín, y el resto al banco.
 */
export function grantAllItems(c: Character, maxLevel = Infinity, keepFree = 0): CatalogResult {
    const out: CatalogResult = { bag: 0, bank: 0 };
    const overflow = [];
    for (const id of missingItems(c, maxLevel)) {
        const free = c.inventory.slots.filter((s) => !s).length;
        if (free > keepFree && c.give(id, 1) === 0) out.bag++;
        else overflow.push(c.items.create(id, 1));
    }
    if (overflow.length) {
        c.bank.restore([...c.bank.toSave(), ...overflow]);
        out.bank = overflow.length;
    }
    return out;
}
