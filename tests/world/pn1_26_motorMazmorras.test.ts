// PN1-26 (creador 2026-12-18): el motor de mazmorras deja de tener la Cripta fija y admite varias por
// id. Este paso solo generaliza el motor: la Cripta tiene que salir idéntica.
import { describe, expect, it } from 'vitest';
import dungeonJson from '../../data/dungeon.json';
import { loadGameData } from '../../src/data';
import { CRYPT_DUNGEON_ID, dungeonRegistry, loadDungeon, loadDungeons, parseDungeon } from '../../src/data/dungeonSchema';
import { generateFloor, type DungeonFloor } from '../../src/world/dungeon';

const data = loadGameData();
const dungeons = loadDungeons(data);
const crypt = dungeons[CRYPT_DUNGEON_ID]!;
const archetypes = Object.keys(data.enemies.archetypes);
const loot = Object.keys(data.rpg.lootTables);
const items = Object.keys(data.rpg.items);

/** Huella de un piso: lo que cambiaría si el motor generase otra cosa. */
function fingerprint(f: DungeonFloor): string {
    return JSON.stringify({
        cols: f.cols,
        rows: f.rows,
        cells: Array.from(f.cells).join(''),
        up: f.upStairs,
        down: f.downStairs,
        chests: f.chests.map((c) => [c.id, c.pos]),
        spawns: f.spawns.map((s) => [s.archetype, s.level, s.pos, s.guardian]),
        map: f.map.dungeon,
    });
}

describe('PN1-26 · motor de varias mazmorras', () => {
    it('la Cripta es `crypt`, con su carpeta de mapas, Berto en la boca y su personal en cada piso', () => {
        expect(crypt).toEqual(loadDungeon(data));
        expect(crypt.maps).toBe('cripta-tulivieja');
        expect(crypt.entranceNpc).toBe('crypt_warden');
        expect(crypt.staff).toBe(true);
    });

    it('la Cripta sale igual con o sin los campos nuevos (un dungeon.json antiguo es la Cripta)', () => {
        const legacy = structuredClone(dungeonJson) as Record<string, unknown>;
        for (const k of ['id', 'maps', 'entranceNpc', 'staff']) delete legacy[k];
        const old = parseDungeon(legacy, archetypes, loot, items);
        expect(old).toEqual(crypt);
        // Pisos a mano (0–4), el primero generado y el del primer guardián profundo.
        for (const i of [0, 1, 2, 3, 4, 5, 6, 14]) {
            const a = generateFloor(crypt, i);
            expect(fingerprint(a), `piso ${i}`).toBe(fingerprint(generateFloor(old, i)));
            expect(a.map.dungeon).toBe('cripta-tulivieja');
        }
    });

    it('otra mazmorra con su propia carpeta no usa los pisos a mano de la Cripta', () => {
        const otra = { ...crypt, id: 'otra', maps: 'otra' };
        expect(Object.keys(dungeonRegistry([crypt, otra]))).toEqual([CRYPT_DUNGEON_ID, 'otra']);
        const f = generateFloor(otra, 0);
        expect(f.map.dungeon).toBe('otra');
        expect(fingerprint(f)).not.toBe(fingerprint(generateFloor(crypt, 0)));
    });

    it('rechaza dos mazmorras con el mismo id o la misma carpeta, un id mal escrito y una sin Cripta', () => {
        const otra = { ...crypt, id: 'otra', maps: 'otra' };
        expect(() => dungeonRegistry([crypt, { ...otra, id: CRYPT_DUNGEON_ID }])).toThrow(/id/);
        expect(() => dungeonRegistry([crypt, { ...otra, maps: crypt.maps }])).toThrow(/carpeta/);
        expect(() => dungeonRegistry([otra])).toThrow(/Cripta/);
        expect(() => parseDungeon({ ...structuredClone(dungeonJson), id: 'Cueva Mala' }, archetypes, loot, items)).toThrow(/id/);
        expect(() => parseDungeon({ ...structuredClone(dungeonJson), staff: 'si' }, archetypes, loot, items)).toThrow(/staff/);
    });
});
