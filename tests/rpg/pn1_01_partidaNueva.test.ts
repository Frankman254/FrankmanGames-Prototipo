// PN1-01 (creador, 2026-12-15): la partida nueva empieza sin equipo puesto, sin mascota invocada
// y sin nada de desarrollo en la mochila. Sustituye al kit puesto de REB-10 (2026-12-04).
// Los hechizos de inicio siguen en las filas que se ven (REB-10, causa 4).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EQUIP_SLOTS } from '../../src/rpg/contracts';
import { DEV_ONLY_ITEM_IDS } from '../../src/rpg/devMount';
import { RpgSessionFactory } from '../../src/rpg/session';
import { HOTBAR_ROWS_AT_START } from '../../src/rpg/spells';
import { content } from './helpers';

describe('PN1-01 · partida nueva vacía', () => {
    const f = new RpgSessionFactory(content());
    for (const classId of Object.keys(content().classes)) {
        it(`${classId}: nada puesto, ninguna mascota invocada y el kit en la mochila`, () => {
            const c = f.newGame(classId, 'Nuevo', 1).character;
            for (const slot of EQUIP_SLOTS) expect(c.equipment.get(slot), slot).toBeNull();
            expect(c.activePetId()).toBeNull();
            for (const si of content().classes[classId]!.startingItems)
                expect(c.inventory.count(si.itemId), si.itemId).toBe(si.quantity);
            expect(c.health).toBe(c.maxHealth);
        });

        it(`${classId}: ni monturas de prueba ni objetos de desarrollo`, () => {
            const c = f.newGame(classId, 'Nuevo', 1).character;
            const owned = [
                ...c.inventory.slots.filter((i) => i !== null).map((i) => i.itemId),
                ...c.bank.view().map((i) => i.itemId),
            ];
            for (const id of owned) {
                expect(id.startsWith('mount_dev_'), id).toBe(false);
                expect(DEV_ONLY_ITEM_IDS, id).not.toContain(id);
                expect(content().items[id]!.slot === 'mount', id).toBe(false);
            }
            for (const sp of Object.values(content().spells))
                if (sp.devOnly) expect(c.spellbook.rank(sp.id), sp.id).toBe(0);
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

    it('en desarrollo, la montura y el catálogo solo se dan si se piden a mano', () => {
        const main = readFileSync('src/main.ts', 'utf8');
        // Sin pedirlo (clave distinta de "1") no se da nada.
        expect(main).toMatch(/getItem\(DEV_KIT_KEY\) === '1'/);
        // Montura y catálogo solo pasan por grantDevKit, y grantDevKit solo se llama a petición.
        expect(main.match(/grantDevMount\(/g)?.length).toBe(1);
        expect(main.match(/grantAllItems\(/g)?.length).toBe(1);
        expect(main).toMatch(/devMountWanted\(\)\) grantDevKit\(s\)/);
    });
});
