// Modelo de arrastrar y soltar: qué orden de la sesión corresponde a soltar
// algo de un sitio en otro. Puro (sin DOM): la parte visual está en `drag.ts`.
import type { EquipSlot, GameSessionApi, ItemDef } from '../../rpg/contracts';
import { fitsEquipSlot } from '../../rpg/items';

export type DragSource =
    | { kind: 'inventory'; index: number; uid: string }
    | { kind: 'equipment'; slot: EquipSlot; uid: string }
    | { kind: 'spell'; spellId: string } // desde el libro de hechizos
    | { kind: 'hotbar'; index: number; spellId: string }
    /** Conjunto de «Mis conjuntos»; `pin`, si se arrastra desde la barra de objetos. */
    | { kind: 'loadout'; index: number; pin?: number };

export type DropTarget =
    | { kind: 'inventory'; index: number }
    | { kind: 'equipment'; slot: EquipSlot }
    | { kind: 'hotbar'; index: number }
    | { kind: 'itembar'; index: number } // hueco de la barra de objetos donde cabe un conjunto
    | { kind: 'shop' } // soltar sobre la tienda abierta = vender
    | { kind: 'trash' } // soltar fuera de todo panel
    | { kind: 'none' }; // soltar sobre un panel que no acepta nada: se cancela

export type DropCommand =
    | { op: 'move'; from: number; to: number }
    | { op: 'equip'; uid: string; slot: EquipSlot }
    | { op: 'unequip'; slot: EquipSlot }
    | { op: 'swapEquip'; from: EquipSlot; to: EquipSlot } // anillo 1 ↔ anillo 2
    | { op: 'assign'; index: number; spellId: string | null }
    | { op: 'swapHotbar'; a: number; b: number }
    | { op: 'pinLoadout'; slot: number; index: number | null }
    | { op: 'drop'; uid: string } // pide confirmación antes de tirar
    | { op: 'sell'; uid: string } // pide cantidad si es una pila
    | { op: 'none' };

/**
 * ¿Puede ir este objeto en este hueco? Los anillos valen para ring1 y ring2, y
 * las armas de una mano también para la mano izquierda.
 */
export function fitsSlot(
    def: Pick<ItemDef, 'slot'> & Partial<Pick<ItemDef, 'weapon' | 'hands' | 'kind'>>,
    slot: EquipSlot,
): boolean {
    return fitsEquipSlot(def, slot);
}

/**
 * Traduce un arrastre a una orden. `slotOf` da el hueco de un objeto por uid
 * (null si no es equipable). No consulta el estado: la sesión valida al ejecutar.
 */
export function resolveDrop(
    src: DragSource,
    dst: DropTarget,
    itemDef: (uid: string) => (Pick<ItemDef, 'slot'> & Partial<Pick<ItemDef, 'weapon' | 'hands' | 'kind'>>) | null,
): DropCommand {
    switch (src.kind) {
        case 'inventory':
            if (dst.kind === 'inventory')
                return src.index === dst.index ? { op: 'none' } : { op: 'move', from: src.index, to: dst.index };
            if (dst.kind === 'equipment') {
                const def = itemDef(src.uid);
                return def && fitsSlot(def, dst.slot) ? { op: 'equip', uid: src.uid, slot: dst.slot } : { op: 'none' };
            }
            if (dst.kind === 'trash') return { op: 'drop', uid: src.uid };
            if (dst.kind === 'shop') return { op: 'sell', uid: src.uid };
            return { op: 'none' };
        case 'equipment':
            if (dst.kind === 'inventory') return { op: 'unequip', slot: src.slot };
            if (dst.kind === 'equipment' && dst.slot !== src.slot) {
                const def = itemDef(src.uid);
                return def && fitsSlot(def, dst.slot)
                    ? { op: 'swapEquip', from: src.slot, to: dst.slot }
                    : { op: 'none' };
            }
            return { op: 'none' };
        case 'spell':
            return dst.kind === 'hotbar' ? { op: 'assign', index: dst.index, spellId: src.spellId } : { op: 'none' };
        case 'hotbar':
            if (dst.kind === 'hotbar')
                return dst.index === src.index ? { op: 'none' } : { op: 'swapHotbar', a: src.index, b: dst.index };
            // Soltar fuera de otro hueco válido cancela el arrastre. Vaciar la barra
            // sigue siendo una operación válida de la sesión, pero debe ser explícita.
            return { op: 'none' };
        case 'loadout':
            if (dst.kind === 'itembar')
                return dst.index === src.pin ? { op: 'none' } : { op: 'pinLoadout', slot: dst.index, index: src.index };
            // Sacarlo de la barra al mundo lo quita de ahí; el conjunto sigue guardado.
            if (dst.kind === 'trash' && src.pin !== undefined) return { op: 'pinLoadout', slot: src.pin, index: null };
            return { op: 'none' };
    }
}

/** Ejecuta la orden contra la sesión. `drop` no se ejecuta aquí (necesita confirmación). */
export function applyDrop(session: GameSessionApi, cmd: DropCommand): { ok: true } | { ok: false; reason: string } {
    switch (cmd.op) {
        case 'move':
            return session.moveItem(cmd.from, cmd.to);
        case 'equip':
            return session.equip(cmd.uid, cmd.slot);
        case 'unequip':
            return session.unequip(cmd.slot);
        case 'swapEquip': {
            // Con la API actual: quitar el de origen y ponerlo en el destino (el que
            // estuviera en el destino vuelve a la mochila y luego al origen).
            const eq = session.equipment();
            const a = eq[cmd.from];
            const b = eq[cmd.to];
            if (!a) return { ok: false, reason: 'Hueco vacío' };
            const r1 = session.unequip(cmd.from);
            if (!r1.ok) return r1;
            const r2 = session.equip(a.uid, cmd.to);
            if (!r2.ok) return r2;
            return b ? session.equip(b.uid, cmd.from) : { ok: true };
        }
        case 'assign':
            return session.assignHotbar(cmd.index, cmd.spellId);
        case 'swapHotbar': {
            const bar = session.spellbook().hotbar;
            const a = bar[cmd.a] ?? null;
            const b = bar[cmd.b] ?? null;
            if (a === null) return { ok: false, reason: 'Hueco vacío' };
            // assignHotbar ya intercambia si el hechizo estaba en otro hueco; se
            // hace explícito para no depender de esa regla.
            const r = session.assignHotbar(cmd.b, a);
            if (!r.ok) return r;
            if (session.spellbook().hotbar[cmd.a] !== b) return session.assignHotbar(cmd.a, b);
            return { ok: true };
        }
        case 'pinLoadout':
            return session.pinLoadout?.(cmd.slot, cmd.index) ?? { ok: true };
        case 'drop':
        case 'sell':
        case 'none':
            return { ok: true };
    }
}
