// PN1-19 (creador, 2026-12-15): los pescados son recursos, no consumibles, y cada
// pez sale a su nivel. La ventana de oficios lista lo que se consigue a cada nivel.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { fishCatalog, fishTableForLevel, isFish } from '../../src/rpg/fishCatalog';
import { ITEM_KIND_GROUP, kindOf } from '../../src/rpg/items';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';

const data = loadGameData().rpg;
const fishIds = Object.keys(data.items).filter((id) => isFish(data, id));

describe('PN1-19 · pescados como recursos', () => {
    it('hay peces y ninguno es consumible ni se puede usar', () => {
        expect(fishIds.length).toBeGreaterThanOrEqual(6);
        for (const id of fishIds) {
            const it = data.items[id]!;
            expect(it.category, id).toBe('material');
            expect(it.use, id).toBeUndefined();
            expect(ITEM_KIND_GROUP[kindOf(it)], id).toBe('material');
        }
    });

    it('un pez en la mochila no se come', () => {
        const rng = new Rng(1);
        const s = new GameSession(data, Character.create(data, 'mangrove_hunter', 'Prueba', rng), rng);
        s.character.give('fish_silver_perch', 2);
        const uid = s.character.inventory.slots.find((x) => x?.itemId === 'fish_silver_perch')!.uid;
        expect(s.useItem(uid).ok).toBe(false);
        expect(s.character.inventory.count('fish_silver_perch')).toBe(2);
    });

    it('cada pez tiene su nivel; el catálogo los ordena y dice dónde y cuándo pican', () => {
        const cat = fishCatalog(data, data.fishing.spots);
        expect(cat.map((f) => f.itemId).sort()).toEqual([...fishIds].sort());
        for (let i = 1; i < cat.length; i++) expect(cat[i]!.level).toBeGreaterThanOrEqual(cat[i - 1]!.level);
        for (const f of cat) {
            expect(f.level).toBe(data.items[f.itemId]!.level);
            expect(f.spots.length).toBeGreaterThan(0);
        }
        expect(cat.find((f) => f.itemId === 'fish_moon_snook')!.time).toBe('night');
        expect(cat.find((f) => f.itemId === 'fish_silver_perch')!.time).toBe('always');
        // Al nivel 1 del oficio siempre pica algo.
        expect(cat.some((f) => f.level === 1)).toBe(true);
    });

    it('los peces de más nivel que el pescador no salen; lo demás de la tabla se queda', () => {
        const table = data.lootTables['fishing_meadow_night']!;
        for (let lvl = 1; lvl <= 10; lvl++) {
            const t = fishTableForLevel(data, table, lvl);
            for (const e of t.entries)
                if (isFish(data, e.itemId)) expect(data.items[e.itemId]!.level).toBeLessThanOrEqual(lvl);
            const others = (x: typeof t) => x.entries.filter((e) => !isFish(data, e.itemId)).map((e) => e.itemId);
            expect(others(t)).toEqual(others(table));
        }
        const all = fishTableForLevel(data, table, 99);
        expect(all).toBe(table);
    });

    it('ningún pescado guardado se pierde al cargar la partida', () => {
        const rng = new Rng(2);
        const c = Character.create(data, 'storm_weaver', 'Prueba', rng);
        for (const id of fishIds) c.give(id, 3);
        // Uno de cada al banco: también cuenta.
        const banked = c.inventory.slots.filter((x) => x && isFish(data, x.itemId)).map((x) => x!.uid);
        const before = Object.fromEntries(fishIds.map((id) => [id, c.inventory.count(id)]));
        const back = Character.fromSave(data, JSON.parse(JSON.stringify(c.toSave(new Date(0)))), new Rng(3));
        for (const id of fishIds) expect(back.inventory.count(id), id).toBe(before[id]);
        expect(banked.length).toBe(fishIds.length);
        c.bank.deposit(c.inventory, banked);
        const back2 = Character.fromSave(data, JSON.parse(JSON.stringify(c.toSave(new Date(0)))), new Rng(4));
        for (const id of fishIds)
            expect(back2.bank.view().filter((x) => x.itemId === id).reduce((a, x) => a + x.quantity, 0), id).toBe(3);
    });
});
