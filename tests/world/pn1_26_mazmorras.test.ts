// PN1-26: la Cueva de los Cocuyos, segunda mazmorra del motor, con la boca en La Cocuyera. Lo de la
// Cripta (que sale igual) está en pn1_26_motorMazmorras.test.ts.
import { describe, expect, it } from 'vitest';
import cuevaJson from '../../data/dungeons/cueva_cocuyos/dungeon.json';
import { loadGameData } from '../../src/data';
import { CRYPT_DUNGEON_ID, loadDungeons, parseDungeon } from '../../src/data/dungeonSchema';
import { Pathfinder } from '../../src/sim/pathfinder';
import { ZoneMap } from '../../src/sim/zones';
import { entranceExit, floodDistances, generateFloor, type DungeonFloor } from '../../src/world/dungeon';
import { resolvePlace } from '../../src/world/placement';
import { worldStructures } from '../../src/data/worldData';
import { buildOverworld } from '../../src/world/overworld';
import { worldData } from '../fixtures/overworld';

const data = loadGameData();
const dungeons = loadDungeons(data);
const crypt = dungeons[CRYPT_DUNGEON_ID]!;
const cueva = dungeons['cueva_cocuyos']!;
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

function tileOf(f: DungeonFloor, p: { x: number; y: number }): { c: number; r: number } {
    return { c: Math.floor(p.x / f.tileSize - 0.5), r: Math.floor(p.y / f.tileSize - 0.5) };
}

describe('PN1-26 · registro de mazmorras', () => {
    it('lleva la Cripta y la Cueva de los Cocuyos, cada una con su id y su carpeta de mapas', () => {
        expect(Object.keys(dungeons)).toEqual([
            CRYPT_DUNGEON_ID,
            'cueva_cocuyos',
            'navidad_nacimiento',
            'navidad_robado',
            'navidad_hielo',
            'isla_duendes',
            'isla_adornos',
            'isla_espejos',
            'isla_cumbre',
        ]);
        expect(crypt.maps).toBe('cripta-tulivieja');
        expect(crypt.entranceNpc).toBe('crypt_warden');
        expect(crypt.staff).toBe(true);
        expect(cueva.maps).toBe('cueva_cocuyos');
        // PN1-26c (creador 2026-12-20): la Cueva tiene guardián y llave, que se gasta al entrar.
        expect(cueva.entranceNpc).toBe('cueva_warden');
        expect(cueva.staff).toBe(false);
        expect(cueva.key).toMatchObject({ itemId: 'cueva_key', consume: true });
        expect(() => parseDungeon({ ...structuredClone(cuevaJson), id: 'Cueva Mala' }, archetypes, loot, items)).toThrow(/id/);
    });
});

describe('PN1-26 · Cueva de los Cocuyos', () => {
    it('tres pisos generados de la franja 4–6, con un guardián al fondo', () => {
        expect(cueva.floors).toHaveLength(3);
        for (const [i, fd] of cueva.floors.entries()) {
            expect(fd.levelMin, `piso ${i}`).toBeGreaterThanOrEqual(4);
            expect(fd.levelMax, `piso ${i}`).toBeLessThanOrEqual(6);
        }
        expect(cueva.floors[2]!.guardian).not.toBeNull();
        expect(cueva.floors[0]!.guardian).toBeNull();
    });

    it('cada piso es suyo (no los de la Cripta), sale siempre igual y se recorre de la llegada a la escalera', () => {
        for (let i = 0; i < cueva.floors.length; i++) {
            const f = generateFloor(cueva, i);
            expect(f.map.dungeon).toBe('cueva_cocuyos');
            expect(f.theme.id).toBe('cueva');
            expect(fingerprint(f)).toBe(fingerprint(generateFloor(cueva, i)));
            expect(fingerprint(f)).not.toBe(fingerprint(generateFloor(crypt, i)));
            const start = tileOf(f, f.arrivalFromAbove);
            const dist = floodDistances(f.cells, f.cols, f.rows, start.c, start.r);
            const reach = (p: { x: number; y: number }): boolean => {
                const t = tileOf(f, p);
                return dist[t.r * f.cols + t.c]! >= 0;
            };
            expect(reach(f.upStairs), `piso ${i}: subida`).toBe(true);
            if (i < cueva.floors.length - 1) expect(f.downStairs && reach(f.downStairs), `piso ${i}: bajada`).toBe(true);
            else expect(f.downStairs).toBeNull();
            for (const s of f.spawns) {
                if (s.guardian) continue;
                expect(s.level).toBeGreaterThanOrEqual(f.def.levelMin);
                expect(s.level).toBeLessThanOrEqual(f.def.levelMax + 1);
            }
            for (const c of f.chests) expect(reach(c.pos), `piso ${i}: cofre ${c.id}`).toBe(true);
        }
        expect(generateFloor(cueva, 2).spawns.some((s) => s.guardian)).toBe(true);
    });

    it('la boca está en La Cocuyera y se llega a pie desde la charca', () => {
        const zones = new ZoneMap(data.zones);
        expect(zones.zoneAt(cueva.entrance)?.id).toBe('sabanas_cocuyera');
        const exit = entranceExit(cueva);
        expect(zones.zoneAt(exit)?.id).toBe('sabanas_cocuyera');
        const local = buildOverworld(worldData());
        local.stream.ensure(180, 0, 300, 90);
        expect(local.grid.walkable(exit)).toBe(true);
        const path = new Pathfinder(local.grid).findPath({ x: 230, y: 38 }, exit);
        expect(path.length).toBeGreaterThan(0);
        const end = path[path.length - 1]!;
        expect(Math.hypot(end.x - exit.x, end.y - exit.y)).toBeLessThan(1.5);
    });

    it('la boca tiene su plataforma como la de la Cripta (una por mazmorra)', () => {
        const wd = worldData();
        const bocas = worldStructures(wd.terrain, wd.vegetation).filter((s) => s.kind === 'crypt');
        expect(bocas.map((s) => s.id)).toEqual(['crypt:entrada', 'crypt:cueva_cocuyos']);
        const boca = bocas[1]!;
        expect([boca.x, boca.y]).toEqual([cueva.entrance.x, cueva.entrance.y]);
        expect(boca.w).toBe(bocas[0]!.w);
    });

    it('un guardado dentro de la cueva vuelve a la cueva, y uno de un piso que no tiene cae fuera', () => {
        const w = {
            zones: new ZoneMap(data.zones),
            width: 1000,
            depth: 1000,
            walkable: () => true,
            dungeons: Object.fromEntries(
                Object.values(dungeons).map((d) => [d.id, { floors: d.floors.length, entrance: d.entrance }]),
            ),
            stones: [{ id: 'casa', x: 240, y: 40 }],
            known: ['casa'],
            home: 'casa',
        };
        const place = { scene: 'dungeon' as const, dungeon: 'cueva_cocuyos', floor: 1, x: null, y: null, stone: null };
        const r = resolvePlace(place as never, w);
        expect(r).toMatchObject({ kind: 'dungeon', dungeon: 'cueva_cocuyos', floor: 1 });
        const deep = resolvePlace({ ...place, floor: 9 } as never, w);
        expect(deep.kind).not.toBe('dungeon');
    });
});
