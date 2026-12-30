// Creador, 2026-12-30: «no podemos ponernos 2 veces el mismo anillo debe decir ya estas equipado
// para que el jugador elija otro anillo».
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Rng } from '../../src/core/rng';
import { Character } from '../../src/rpg/character';
import { applyLoadout, captureLoadout } from '../../src/rpg/loadouts';

const db = loadGameData().rpg;
const [RING, OTHER] = Object.values(db.items)
    .filter((d) => d.slot === 'ring' && d.level <= 1)
    .map((d) => d.id) as [string, string];
const hero = (): Character => Character.create(db, 'ember_vanguard', 'Prueba', new Rng(1));
function give(c: Character, id: string): string {
    const before = new Set(c.inventory.slots.map((s) => s?.uid));
    c.give(id, 1);
    return c.inventory.slots.find((s) => s && !before.has(s.uid))!.uid;
}
const NO = { ok: false, reason: 'Ya lo llevas equipado: elige otro anillo' };

describe('dos anillos iguales', () => {
    it('el segundo no se pone y lo dice, sin perderlo de la mochila', () => {
        const c = hero();
        const a = give(c, RING);
        const b = give(c, RING);
        expect(c.equip(a).ok).toBe(true);
        expect(c.equip(b)).toEqual(NO);
        expect(c.equip(b, 'ring2')).toEqual(NO);
        expect(c.inventory.find(b)).not.toBeNull();
        expect(c.equipment.get('ring2')).toBeNull();
        // Otro anillo distinto sí, y con los dos huecos llenos el aviso es el mismo.
        expect(c.equip(give(c, OTHER)).ok).toBe(true);
        expect(c.equip(b)).toEqual(NO);
    });

    it('arrastrar uno mejor encima del que ya está sí lo cambia', () => {
        const c = hero();
        const a = give(c, RING);
        const b = give(c, RING);
        c.equip(a, 'ring1');
        expect(c.equip(b, 'ring1').ok).toBe(true);
        expect(c.equipment.get('ring1')?.uid).toBe(b);
        expect(c.inventory.find(a)).not.toBeNull();
    });

    it('una partida vieja con dos iguales carga con uno puesto y el otro en la mochila', () => {
        const c = hero();
        const a = give(c, RING);
        const b = give(c, RING);
        c.equip(a, 'ring1');
        c.equipment.put('ring2', c.inventory.slots[c.inventory.indexOf(b)]!);
        c.inventory.slots[c.inventory.indexOf(b)] = null;
        const back = Character.fromSave(db, JSON.parse(JSON.stringify(c.toSave(new Date(0)))), new Rng(2));
        expect(back.equipment.get('ring1')?.uid).toBe(a);
        expect(back.equipment.get('ring2')).toBeNull();
        expect(back.inventory.find(b)).not.toBeNull();
    });

    it('un conjunto guardado con otro ejemplar del mismo anillo se pone igual', () => {
        const c = hero();
        const a = give(c, RING);
        const b = give(c, RING);
        const o = give(c, OTHER);
        c.equip(b, 'ring1');
        c.equip(o, 'ring2');
        const saved = captureLoadout(c, 'Uno');
        c.unequip('ring1');
        c.unequip('ring2');
        c.equip(a, 'ring2');
        expect(applyLoadout(c, saved).missingPieces).toBe(0);
        expect([c.equipment.get('ring1')?.uid, c.equipment.get('ring2')?.uid]).toEqual([b, o]);
    });
});
