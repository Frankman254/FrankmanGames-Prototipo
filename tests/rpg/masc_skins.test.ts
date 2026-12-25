// MASC-SKINS (creador, 2026-12-22: «Sí, intégralas»): seis aspectos por mascota, solo cosméticos.
// El elegido se guarda en el amuleto (`ItemInstance.look`) y sobrevive a guardar y cargar.
import { describe, expect, it } from 'vitest';
import { RpgSessionFactory, type GameSession } from '../../src/rpg/session';
import { petSkinOf, petSkinOptions, skinnedPetOf } from '../../src/rpg/petSkins';
import type { ItemInstance } from '../../src/rpg/contracts';
import { content } from './helpers';

const c = content();
const f = new RpgSessionFactory(c);

const CASES = [
    { pet: 'archivist_owl', charm: 'charm_archivist_owl', def: 'B04', other: 'B01', ids: ['B01', 'B02', 'B03', 'B04', 'B05', 'B06'], ajeno: 'T01' },
    { pet: 'moss_turtle', charm: 'charm_moss_turtle', def: 'T05', other: 'T02', ids: ['T01', 'T02', 'T03', 'T04', 'T05', 'T06'], ajeno: 'B01' },
    // CDX-VIEJO-12 (creador, 2026-12-24): el zorro también tiene seis aspectos.
    { pet: 'ash_fox', charm: 'charm_ash_fox', def: 'Ceniza azul', other: 'Ascua', ids: ['Ascua', 'Carbón', 'Ceniza azul', 'Manglar', 'Lavanda', 'Noche índigo'], ajeno: 'B01' },
] as const;

function charmOf(s: GameSession, itemId: string): ItemInstance {
    const ch = s.character;
    const all = [...ch.inventory.slots, ...Object.values(ch.equipment.slots)];
    const inst = all.find((i) => i?.itemId === itemId);
    if (!inst) throw new Error(`sin ${itemId}`);
    return inst;
}

/** Partida con el amuleto en la mochila (lo da la clase o se añade). */
function withCharm(itemId: string): GameSession {
    for (const classId of Object.keys(c.classes)) {
        const s = f.newGame(classId, 'Prueba', 1);
        const ch = s.character;
        if ([...ch.inventory.slots, ...Object.values(ch.equipment.slots)].some((i) => i?.itemId === itemId)) return s;
    }
    throw new Error(`ninguna clase empieza con ${itemId}`);
}

/** La partida guardada sin la apariencia de los objetos ni la hora: lo que no debe cambiar. */
function withoutLooks(s: GameSession): string {
    return JSON.stringify(s.save(), (k, v) => (k === 'look' || k === 'savedAt' ? undefined : v));
}

describe('MASC-SKINS', () => {
    for (const k of CASES) {
        it(`${k.pet}: seis aspectos con nombre, ${k.def} por defecto`, () => {
            const pet = c.pets[k.pet]!;
            const opts = petSkinOptions(pet);
            expect(opts.map((o) => o.id)).toEqual([...k.ids]);
            for (const o of opts) expect(o.name.length).toBeGreaterThan(3);
            expect(pet.skins!.default).toBe(k.def);
            expect(skinnedPetOf(c, c.items[k.charm])).toBe(pet);
        });

        it(`${k.pet}: se elige en el amuleto, se guarda y vuelve al cargar`, () => {
            const s = withCharm(k.charm);
            const inst = charmOf(s, k.charm);
            const pet = c.pets[k.pet]!;
            expect(inst.look).toBeUndefined();
            expect(petSkinOf(pet, inst.look)).toBe(k.def);
            expect(s.setItemLook(inst.uid, k.other).ok).toBe(true);
            expect(charmOf(s, k.charm).look).toBe(k.other);
            const back = f.load(s.save(), 2);
            expect(petSkinOf(pet, charmOf(back, k.charm).look)).toBe(k.other);
            // Volver al de por defecto no deja nada guardado.
            expect(back.setItemLook(charmOf(back, k.charm).uid, k.def).ok).toBe(true);
            expect(charmOf(back, k.charm).look).toBeUndefined();
        });

        it(`${k.pet}: solo cosmético, sin precio ni ventaja`, () => {
            const s = withCharm(k.charm);
            const before = withoutLooks(s);
            const gold = s.character.gold;
            for (const o of petSkinOptions(c.pets[k.pet])) expect(s.setItemLook(charmOf(s, k.charm).uid, o.id).ok).toBe(true);
            expect(s.character.gold).toBe(gold);
            expect(withoutLooks(s)).toBe(before);
        });

        it(`${k.pet}: rechaza aspectos ajenos o inventados`, () => {
            const s = withCharm(k.charm);
            const uid = charmOf(s, k.charm).uid;
            expect(s.setItemLook(uid, k.ajeno).ok).toBe(false);
            expect(s.setItemLook(uid, 'X99').ok).toBe(false);
            expect(charmOf(s, k.charm).look).toBeUndefined();
        });

        it(`${k.pet}: una partida vieja sin aspecto o con uno que ya no existe usa el de por defecto`, () => {
            const s = withCharm(k.charm);
            const save = s.save();
            const all = [...save.inventory, ...Object.values(save.equipment)] as (ItemInstance | null)[];
            const raw = all.find((i) => i?.itemId === k.charm)!;
            raw.look = 'Z42';
            const old = f.load(save, 2);
            const inst = charmOf(old, k.charm);
            expect(inst.look).toBeUndefined();
            expect(petSkinOf(c.pets[k.pet], inst.look)).toBe(k.def);
        });
    }

    it('un objeto que no invoca mascota con aspectos no los acepta', () => {
        const s = f.newGame(Object.keys(c.classes)[0]!, 'Prueba', 1);
        const plain = s.character.inventory.slots.find((i) => i && !skinnedPetOf(c, c.items[i.itemId]) && !c.items[i.itemId]?.mount);
        expect(plain).toBeTruthy();
        expect(s.setItemLook(plain!.uid, 'B01').ok).toBe(false);
        expect(skinnedPetOf(c, plain ? c.items[plain.itemId] : undefined)).toBeNull();
    });
});
