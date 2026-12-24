// Catálogo de pruebas: todos los objetos del juego, en la mochila o en el banco.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { addLevelCatalog } from '../../src/dev/presets';
import { grantAllItems, missingItems } from '../../src/rpg/devItems';
import { Rng } from '../../src/core/rng';

const data = loadGameData();

describe('catálogo de pruebas', () => {
    it('da una unidad de cada objeto: lo que no cabe va al banco, y no repite', () => {
        const c = new Character(data.rpg, 'ember_vanguard', 'Catalogo', new Rng(1));
        const before = missingItems(c).length;
        expect(before).toBeGreaterThan(50);
        const got = grantAllItems(c);
        expect(got.bag + got.bank).toBe(before);
        expect(missingItems(c)).toEqual([]);
        expect(grantAllItems(c)).toEqual({ bag: 0, bank: 0 });
    });
});

describe('catálogo de nivel de las partidas de prueba (creador, 2026-11-28)', () => {
    it('solo da objetos de su nivel o menor y deja huecos libres en la mochila', () => {
        const c = new Character(data.rpg, 'ember_vanguard', 'Nivel', new Rng(1));
        const max = 12;
        const expected = missingItems(c, max);
        expect(expected.length).toBeGreaterThan(0);
        expect(expected.every((id) => data.rpg.items[id]!.level <= max)).toBe(true);
        const got = grantAllItems(c, max, 6);
        expect(got.bag + got.bank).toBe(expected.length);
        expect(missingItems(c, max)).toEqual([]);
        expect(c.inventory.slots.filter((s) => !s).length).toBeGreaterThanOrEqual(6);
        const owned = [...c.inventory.slots, ...c.bank.view()].filter((s) => s !== null);
        expect(owned.every((s) => data.rpg.items[s!.itemId]!.level <= max)).toBe(true);
    });

    it('addLevelCatalog conserva el equipo y llena el banco hasta el nivel de la partida', () => {
        const c = new Character(data.rpg, 'ember_vanguard', 'Nivel', new Rng(1));
        const save = c.toSave(new Date(0));
        const lvl = { ...save, level: 20 };
        const out = addLevelCatalog(data.rpg, lvl);
        expect(out.equipment).toEqual(lvl.equipment);
        const ids = new Set([...out.inventory, ...(out.bank ?? [])].filter((s) => s).map((s) => s!.itemId));
        for (const d of Object.values(data.rpg.items)) if (d.level <= 20) expect(ids.has(d.id), d.id).toBe(true);
        expect([...ids].every((id) => data.rpg.items[id]!.level <= 20 || lvl.inventory.some((s) => s?.itemId === id))).toBe(true);
    });
});
