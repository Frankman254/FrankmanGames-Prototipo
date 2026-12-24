// CONJ-01 (creador, 2026-12-24): «tendriamos que agregar sistema de conjuntos de objetos y hechizos».
// Un conjunto guarda qué piezas lleva puestas el personaje y cómo está su barra, con un nombre. Las
// piezas se recuerdan por su uid: siguen en la mochila y no se duplican. Al ponerse uno, lo que ya
// no se tiene se salta y se avisa. Sin DOM: lo usa la sesión.
import { EQUIP_SLOTS, type EquipSlot } from './contracts';
import type { Character } from './character';

/** Cuántos conjuntos guarda cada personaje. */
export const LOADOUT_COUNT = 5;
export const LOADOUT_NAME_MAX = 18;

export interface LoadoutSave {
    name: string;
    /** Hueco → uid de la pieza. Hueco ausente = vacío. */
    equipment: Partial<Record<EquipSlot, string>>;
    hotbar: (string | null)[];
}

export interface LoadoutView {
    name: string;
    pieces: number;
    spells: number;
    /** Es exactamente lo que lleva ahora. */
    active: boolean;
}

export function cleanLoadoutName(raw: string, index: number): string {
    return raw.replace(/\s+/g, ' ').trim().slice(0, LOADOUT_NAME_MAX) || `Conjunto ${index + 1}`;
}

/** Normaliza lo guardado; lo que no vale queda como conjunto vacío. */
export function normalizeLoadouts(x: unknown): (LoadoutSave | null)[] {
    const list = Array.isArray(x) ? x : [];
    return Array.from({ length: LOADOUT_COUNT }, (_, i) => {
        const o = list[i] as Record<string, unknown> | null | undefined;
        if (!o || typeof o !== 'object' || !Array.isArray(o['hotbar'])) return null;
        const eq = (o['equipment'] && typeof o['equipment'] === 'object' ? o['equipment'] : {}) as Record<string, unknown>;
        const equipment: LoadoutSave['equipment'] = {};
        for (const s of EQUIP_SLOTS) if (typeof eq[s] === 'string') equipment[s] = eq[s] as string;
        return {
            name: cleanLoadoutName(typeof o['name'] === 'string' ? o['name'] : '', i),
            equipment,
            hotbar: o['hotbar'].map((s) => (typeof s === 'string' ? s : null)),
        };
    });
}

export function captureLoadout(c: Character, name: string): LoadoutSave {
    const equipment: LoadoutSave['equipment'] = {};
    for (const s of EQUIP_SLOTS) {
        const it = c.equipment.get(s);
        if (it) equipment[s] = it.uid;
    }
    return { name, equipment, hotbar: [...c.spellbook.hotbar] };
}

export function loadoutView(c: Character, l: LoadoutSave): LoadoutView {
    return {
        name: l.name,
        pieces: Object.keys(l.equipment).length,
        spells: l.hotbar.filter(Boolean).length,
        active:
            EQUIP_SLOTS.every((s) => (c.equipment.get(s)?.uid ?? null) === (l.equipment[s] ?? null)) &&
            c.spellbook.hotbar.every((id, i) => id === (l.hotbar[i] ?? null)),
    };
}

/** Se pone el conjunto. Devuelve cuántas piezas y hechizos no se pudieron poner. */
export function applyLoadout(c: Character, l: LoadoutSave): { missingPieces: number; missingSpells: number } {
    const owned = (uid: string): boolean =>
        c.inventory.find(uid) !== null || EQUIP_SLOTS.some((s) => c.equipment.get(s)?.uid === uid);
    // Una pieza que cambia de hueco (los anillos, p. ej.) pasa antes por la mochila.
    for (const s of EQUIP_SLOTS) {
        const uid = c.equipment.get(s)?.uid;
        if (uid && EQUIP_SLOTS.some((o) => o !== s && l.equipment[o] === uid)) c.unequip(s);
    }
    // Lo que el conjunto deja vacío se guarda; lo que ya no se tiene deja puesto lo que hubiera.
    for (const s of EQUIP_SLOTS) if (!l.equipment[s] && c.equipment.get(s)) c.unequip(s);
    let missingPieces = 0;
    for (const s of EQUIP_SLOTS) {
        const uid = l.equipment[s];
        if (!uid || c.equipment.get(s)?.uid === uid) continue;
        if (!owned(uid) || !c.equip(uid, s).ok) missingPieces++;
    }
    let missingSpells = 0;
    const bar = c.spellbook.hotbar;
    for (let i = 0; i < bar.length; i++) {
        const id = l.hotbar[i] ?? null;
        const ok = id !== null && c.spellbook.equipBlock(id) === null;
        if (id !== null && !ok) missingSpells++;
        bar[i] = ok ? id : null;
    }
    return { missingPieces, missingSpells };
}
