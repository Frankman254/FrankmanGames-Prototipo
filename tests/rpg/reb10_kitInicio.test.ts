// REB-10 (creador, 2026-12-04): una partida nueva sale con el kit de inicio puesto,
// la mascota de inicio invocada y los hechizos de inicio en las filas que se ven.
import { describe, expect, it } from 'vitest';
import { RpgSessionFactory } from '../../src/rpg/session';
import { HOTBAR_ROWS_AT_START } from '../../src/rpg/spells';
import { content } from './helpers';

describe('REB-10 · kit de inicio', () => {
    const f = new RpgSessionFactory(content());
    for (const classId of Object.keys(content().classes)) {
        it(`${classId}: lo que se puede equipar va puesto y la mascota sale invocada`, () => {
            const s = f.newGame(classId, 'Nuevo', 1);
            const c = s.character;
            const cl = content().classes[classId]!;
            const pets = cl.startingItems.filter((si) => content().items[si.itemId]!.use?.kind === 'summonPet');
            if (pets.length > 0) {
                const fighters = pets.map((si) => content().items[si.itemId]!.use).filter((u) => u?.kind === 'summonPet' && content().pets[u.petId]?.behavior === 'fighter');
                const want = fighters[0] ?? content().items[pets[0]!.itemId]!.use;
                expect(c.activePetId()).toBe(want?.kind === 'summonPet' ? want.petId : null);
            }
            const weapon = cl.startingItems.find((si) => content().items[si.itemId]!.category === 'weapon');
            if (weapon) {
                expect(c.weapon()?.id).toBe(weapon.itemId);
                expect(c.inventory.count(weapon.itemId)).toBe(0);
            }
            // Las pociones y los pergaminos siguen en la mochila.
            for (const si of cl.startingItems) {
                const def = content().items[si.itemId]!;
                if (def.category === 'consumable') expect(c.inventory.count(si.itemId)).toBe(si.quantity);
            }
            expect(c.health).toBe(c.maxHealth);
        });

        it(`${classId}: los hechizos de inicio se ven sin encender filas`, () => {
            const sb = f.newGame(classId, 'Nuevo', 1).spellbook();
            const visible = HOTBAR_ROWS_AT_START * 10;
            for (const id of content().classes[classId]!.startingHotbar) {
                const at = sb.hotbar.indexOf(id);
                expect(at, String(id)).toBeGreaterThanOrEqual(0);
                expect(at, String(id)).toBeLessThan(visible);
            }
        });
    }

    it('Character.create sigue dando un personaje sin equipo (lo pone la partida nueva)', async () => {
        const { Character } = await import('../../src/rpg/character');
        const { Rng } = await import('../../src/sim/rng');
        const c = Character.create(content(), 'ember_vanguard', 'x', new Rng(1));
        expect(c.weapon()).toBeNull();
        expect(c.activePetId()).toBeNull();
    });
});
