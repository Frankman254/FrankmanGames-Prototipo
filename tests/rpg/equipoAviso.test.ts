// EQUIPO-AVISO (creador, 2026-12-20, pregunta 34): al recibir un arma o ropa, aviso
// muy claro de equiparla, que se va al hacerlo.
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../../src/i18n';
import { equipHint, equipHints } from '../../src/rpg/equipHint';
import { RpgSessionFactory } from '../../src/rpg/session';
import { equipHintTexts } from '../../src/ui/menus/equipHintText';
import { content } from './helpers';

const f = new RpgSessionFactory(content());

describe('EQUIPO-AVISO · aviso para equiparse', () => {
    for (const classId of Object.keys(content().classes))
        it(`${classId}: la partida nueva avisa primero del arma, y equiparlo todo lo quita`, () => {
            const s = f.newGame(classId, 'Nuevo', 1);
            const c = s.character;
            const first = equipHint(c);
            expect(first).not.toBeNull();
            expect(first!.slot).toBe('weapon');
            expect(first!.name).toBe(content().items[first!.itemId]!.name);
            // Equipar lo avisado, pieza a pieza, va quitando el aviso hasta que no queda.
            for (let i = 0; i < 10 && equipHint(c); i++) {
                const h = equipHint(c)!;
                expect(s.equip(h.uid).ok).toBe(true);
                expect(c.equipment.slots[h.slot]?.uid).toBe(h.uid);
                expect(equipHints(c).some((x) => x.uid === h.uid)).toBe(false);
            }
            expect(equipHint(c)).toBeNull();
        });

    it('recibir la espada con la mano vacía avisa; equiparla lo quita', () => {
        const s = f.newGame('ember_vanguard', 'Nuevo', 1);
        const c = s.character;
        const sword = c.inventory.slots.find((i) => i?.itemId === 'short_sword')!;
        expect(equipHint(c)).toMatchObject({ uid: sword.uid, slot: 'weapon', name: 'Espada corta' });
        expect(s.equip(sword.uid).ok).toBe(true);
        expect(equipHint(c)?.itemId).not.toBe('short_sword');
    });

    it('cuenta las demás piezas que esperan', () => {
        const c = f.newGame('ember_vanguard', 'Nuevo', 1).character;
        const all = equipHints(c);
        expect(equipHint(c)!.more).toBe(all.length - 1);
        // Espada, chaleco y botas del kit; el escudo pide nivel 2.
        expect(all.map((h) => h.itemId)).toEqual(['short_sword', 'padded_vest', 'explorer_boots']);
    });

    it('no avisa de amuletos, anillos ni amuletos de mascota', () => {
        const c = f.newGame('storm_weaver', 'Nuevo', 1).character;
        const ids = equipHints(c).map((h) => h.itemId);
        expect(ids).not.toContain('wolf_tooth_amulet');
        expect(ids).not.toContain('charm_archivist_owl');
        expect(ids).not.toContain('charm_ash_fox');
    });

    it('no avisa de lo que pide más nivel; sí cuando se alcanza', () => {
        const c = f.newGame('mangrove_hunter', 'Nuevo', 1).character;
        expect(equipHints(c).map((h) => h.itemId)).not.toContain('palm_cap');
        while (c.level < 3) c.gainXp(c.xpToNext - c.xp);
        expect(equipHints(c).map((h) => h.itemId)).toContain('palm_cap');
    });

    it('con el hueco ocupado, otra arma recibida no avisa', () => {
        const s = f.newGame('ember_vanguard', 'Nuevo', 1);
        const c = s.character;
        s.equip(equipHint(c)!.uid);
        c.give('short_sword', 1);
        expect(equipHints(c).some((h) => h.slot === 'weapon')).toBe(false);
    });

    it('dos piezas para el mismo hueco dan un solo aviso', () => {
        const c = f.newGame('ember_vanguard', 'Nuevo', 1).character;
        c.give('short_sword', 1);
        expect(equipHints(c).filter((h) => h.slot === 'weapon')).toHaveLength(1);
    });

    it('si se quita el arma, el aviso vuelve: el hueco vuelve a estar vacío', () => {
        const s = f.newGame('ember_vanguard', 'Nuevo', 1);
        const sword = equipHint(s.character)!;
        s.equip(sword.uid);
        s.unequip('weapon');
        expect(equipHint(s.character)?.uid).toBe(sword.uid);
    });

    it('la sesión lo expone para la interfaz', () => {
        const s = f.newGame('ember_vanguard', 'Nuevo', 1);
        expect(s.equipHint()).toEqual(equipHint(s.character));
    });
});

describe('EQUIPO-AVISO · textos de la tarjeta en inglés (lo vio «Mapa»)', () => {
    afterEach(() => setLanguage('es'));

    it('en inglés, título, instrucciones y pieza salen en inglés', () => {
        setLanguage('en');
        const t = equipHintTexts('Espada corta', 2, false, 'B');
        expect(t.title).toBe('Gear up: Short sword');
        expect(t.how).toBe('Open the backpack (B) and double-click the glowing piece.');
        expect(t.more).toBe('And 2 more pieces are waiting in the backpack.');
        expect(equipHintTexts('Chaleco acolchado', 1, true, 'B').more).toBe('And 1 more piece is waiting in the backpack.');
        expect(equipHintTexts('Chaleco acolchado', 0, true, 'B').how).not.toMatch(/[áéíóúñ]|pieza/);
    });

    it('en español no cambia', () => {
        const t = equipHintTexts('Espada corta', 0, false, 'B');
        expect(t.title).toBe('Equípate: Espada corta');
        expect(t.more).toBeNull();
    });
});
