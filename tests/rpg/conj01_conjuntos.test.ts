// CONJ-01 (creador, 2026-12-24): «tendriamos que agregar sistema de conjuntos de objetos y hechizos».
import { describe, expect, it } from 'vitest';
import { Character } from '../../src/rpg/character';
import { Rng } from '../../src/core/rng';
import { loadoutIconHtml } from '../../src/ui/menus/loadoutIcons';
import { applyLoadout, captureLoadout, LOADOUT_ICONS, loadoutView, normalizeLoadoutPins, normalizeLoadouts } from '../../src/rpg/loadouts';
import { EQUIP_SLOTS } from '../../src/rpg/contracts';
import { content, hero, session } from './helpers';

const db = content();
const itemFor = (slot: string, skip = ''): string =>
    Object.values(db.items).find((d) => d.slot === slot && d.level <= 1 && d.id !== skip)!.id;
function give(c: Character, itemId: string): string {
    const before = new Set(c.inventory.slots.map((s) => s?.uid));
    c.give(itemId, 1);
    return c.inventory.slots.find((s) => s && !before.has(s.uid))!.uid;
}
const uids = (c: Character): string[] =>
    [...c.inventory.slots.map((s) => s?.uid), ...EQUIP_SLOTS.map((s) => c.equipment.get(s)?.uid)].filter((u): u is string => !!u).sort();

describe('CONJ-01: conjuntos de equipo y barra', () => {
    it('guarda dos equipos con sus barras y cambia de uno a otro sin perder ni duplicar nada', () => {
        const c = hero();
        const a = give(c, itemFor('head'));
        const b = give(c, itemFor('head'));
        const chest = give(c, itemFor('chest'));
        const spells = [...c.spellbook.known.keys()];
        c.equip(a);
        c.equip(chest);
        const one = captureLoadout(c, 'Uno');
        c.equip(b);
        c.unequip('chest');
        c.spellbook.hotbar.fill(null);
        c.spellbook.assign(40, spells[0]!);
        const two = captureLoadout(c, 'Dos');
        const all = uids(c);

        expect(applyLoadout(c, one)).toEqual({ missingPieces: 0, missingSpells: 0 });
        expect(c.equipment.get('head')?.uid).toBe(a);
        expect(c.equipment.get('chest')?.uid).toBe(chest);
        expect(c.spellbook.hotbar[0]).toBe(one.hotbar[0]);
        expect(loadoutView(c, one).active).toBe(true);
        expect(loadoutView(c, two).active).toBe(false);

        applyLoadout(c, two);
        expect(c.equipment.get('head')?.uid).toBe(b);
        expect(c.equipment.get('chest')).toBeNull();
        expect(c.spellbook.hotbar[40]).toBe(spells[0]);
        expect(uids(c)).toEqual(all);
    });

    it('dos anillos intercambiados de mano vuelven cada uno a la suya', () => {
        const c = hero();
        // Distintos: el mismo anillo dos veces ya no se puede (creador, 2026-12-30).
        const r1 = give(c, itemFor('ring'));
        const r2 = give(c, itemFor('ring', itemFor('ring')));
        c.equip(r1, 'ring1');
        c.equip(r2, 'ring2');
        const l = captureLoadout(c, 'Anillos');
        c.unequip('ring1');
        c.unequip('ring2');
        c.equip(r2, 'ring1');
        c.equip(r1, 'ring2');
        expect(applyLoadout(c, l).missingPieces).toBe(0);
        expect([c.equipment.get('ring1')?.uid, c.equipment.get('ring2')?.uid]).toEqual([r1, r2]);
    });

    it('una pieza que ya no se tiene se salta y deja puesta la que hubiera', () => {
        const c = hero();
        const a = give(c, itemFor('head'));
        const b = give(c, itemFor('head'));
        c.equip(a);
        const l = captureLoadout(c, 'Viejo');
        c.equip(b);
        c.inventory.slots[c.inventory.indexOf(a)] = null;
        expect(applyLoadout(c, l).missingPieces).toBe(1);
        expect(c.equipment.get('head')?.uid).toBe(b);
    });

    it('viaja en el guardado; uno antiguo sin conjuntos carga con los cinco vacíos', () => {
        const s = session();
        expect(s.saveLoadout(1, '  Jefe   final ').ok).toBe(true);
        const save = JSON.parse(JSON.stringify(s.save()));
        const back = Character.fromSave(db, save, new Rng(1));
        expect(back.loadouts[1]?.name).toBe('Jefe final');
        expect(loadoutView(back, back.loadouts[1]!).active).toBe(true);
        delete save.loadouts;
        expect(Character.fromSave(db, save, new Rng(1)).loadouts).toEqual([null, null, null, null, null]);
        expect(normalizeLoadouts('roto')).toEqual([null, null, null, null, null]);
    });

    it('cada conjunto lleva su icono de la lista, sigue tras volver a guardarlo y viaja en el guardado (creador, 2026-12-29)', () => {
        const s = session();
        expect(s.setLoadoutIcon(0, 'fuego').ok).toBe(false);
        s.saveLoadout(0);
        expect(s.setLoadoutIcon(0, 'inventado' as never).ok).toBe(false);
        expect(s.setLoadoutIcon(0, 'botin').ok).toBe(true);
        s.saveLoadout(0);
        expect(s.character.loadouts[0]?.icon).toBe('botin');
        const back = Character.fromSave(db, JSON.parse(JSON.stringify(s.character.toSave(new Date(0)))), new Rng(1));
        expect(back.loadouts[0]?.icon).toBe('botin');
        expect(s.setLoadoutIcon(0, null).ok).toBe(true);
        expect(s.character.loadouts[0]?.icon).toBeUndefined();
        for (const id of LOADOUT_ICONS) expect(loadoutIconHtml(id), id).toContain('<img');
    });

    // Creador, 2026-12-30: «los conjuntos deben poder ser arrastrados a el apartado de objetos para poder cambiarlo ingame».
    it('se fija en la barra de objetos, se mueve, se guarda con el personaje y se quita', () => {
        const s = session();
        expect(s.pinLoadout(3, 0).ok).toBe(false);
        s.saveLoadout(0);
        s.saveLoadout(1);
        expect(s.pinLoadout(3, 0).ok).toBe(true);
        expect(s.pinLoadout(5, 1).ok).toBe(true);
        expect(s.pinLoadout(5, 0).ok).toBe(true);
        expect(s.loadoutPins()).toEqual([null, null, null, 1, null, 0, null, null]);
        expect(s.pinLoadout(8, 0).ok).toBe(false);
        const save = s.character.toSave(new Date(0));
        expect(Character.fromSave(db, save, new Rng(1)).loadoutPins).toEqual(s.loadoutPins());
        delete save.loadoutPins;
        expect(Character.fromSave(db, save, new Rng(1)).loadoutPins).toEqual(Array(8).fill(null));
        s.clearLoadout(0);
        s.pinLoadout(3, null);
        expect(s.loadoutPins().every((n) => n === null)).toBe(true);
        expect(normalizeLoadoutPins([1, 1, 9, 'x', -1, 2.5])).toEqual([1, null, null, null, null, null, null, null]);
    });

    it('vacío, en espíritu o en combate no se cambia', () => {
        const s = session();
        expect(s.useLoadout(0).ok).toBe(false);
        s.saveLoadout(0);
        expect(s.useLoadout(0).ok).toBe(true);
        (s as unknown as { world: unknown }).world = { inCombat: true };
        expect(s.useLoadout(0)).toEqual({ ok: false, reason: 'No puedes cambiar de conjunto en combate' });
    });

    it('«Colocar los que faltan» mete en la barra todo lo aprendido que se puede usar', () => {
        const c = hero();
        c.spellbook.level = 200;
        for (const d of Object.values(db.spells)) if (!d.devOnly && (d.classId === null || d.classId === c.classDef.id)) c.spellbook.known.set(d.id, 1);
        const before = [...c.spellbook.hotbar];
        const r = c.spellbook.fillMissing();
        expect(r.left).toBe(0);
        for (const id of c.spellbook.known.keys()) expect(c.spellbook.hotbar).toContain(id);
        // Lo que ya estaba no se mueve.
        before.forEach((id, i) => id && expect(c.spellbook.hotbar[i]).toBe(id));
    });
});
