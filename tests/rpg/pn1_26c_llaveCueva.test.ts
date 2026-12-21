// PN1-26c: la Cueva de los Cocuyos pide llave. La sueltan los bichos de La Cocuyera (botín propio de
// la zona, `drops` en data/zones.json), la guarda un PNJ en la boca y q_coc_cerro da la primera.
// Nombres, textos y cifras: PROPUESTA (la probabilidad espera la pregunta 40 de ACCIONES).
import { describe, expect, it } from 'vitest';
import zonesJson from '../../data/zones.json';
import { loadGameData } from '../../src/data';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { parseZones } from '../../src/data/zonesSchema';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/sim/rng';
import { World } from '../../src/sim/world';
import { rollZoneDrops, ZoneMap } from '../../src/sim/zones';
import { useDungeonKey } from '../../src/world/dungeon';

const data = loadGameData();
const rpg = data.rpg;
const cueva = loadDungeons(data)['cueva_cocuyos']!;
const zones = new ZoneMap(data.zones);
const cocuyera = zones.get('sabanas_cocuyera')!;
const KEY = 'cueva_key';
const DT = 1 / 60;

function hero(level = 4, seed = 26): { s: GameSession; h: Character } {
    const rng = new Rng(seed);
    const h = Character.create(rpg, 'ember_vanguard', 'Prueba', rng);
    while (h.level < level) h.gainXp(h.xpToNext - h.xp);
    return { s: new GameSession(rpg, h, rng), h };
}

describe('PN1-26c · llave de la Cueva de los Cocuyos', () => {
    it('la Cueva pide una cueva_key que se gasta al entrar, y la llave existe con nombre propio', () => {
        expect(cueva.key).toEqual({ itemId: KEY, consume: true, hint: expect.stringContaining('La Cocuyera') });
        const item = rpg.items[KEY]!;
        expect(item.kind).toBe('key');
        expect(item.name).not.toBe(rpg.items['crypt_key']!.name);
        // La llave de la Cueva no entra en ninguna tabla de botín: sólo la suelta La Cocuyera.
        for (const [id, t] of Object.entries(rpg.lootTables))
            expect(t.entries.map((e) => e.itemId), id).not.toContain(KEY);
    });

    it('La Cocuyera suelta la llave con su propia probabilidad, y ninguna otra zona la suelta', () => {
        expect(cocuyera.drops).toEqual([{ itemId: KEY, chance: expect.any(Number) }]);
        const chance = cocuyera.drops![0]!.chance;
        expect(chance).toBeGreaterThan(0);
        for (const z of data.zones.zones) if (z.id !== cocuyera.id) expect(z.drops ?? [], z.id).toEqual([]);
        for (const z of data.zones.zones) for (const d of z.drops ?? []) expect(rpg.items[d.itemId], `${z.id}: ${d.itemId}`).toBeDefined();
        const rng = new Rng(7);
        const N = 4000;
        let got = 0;
        for (let i = 0; i < N; i++) got += rollZoneDrops(rng, cocuyera).length;
        expect(got / N).toBeCloseTo(chance, 1);
        expect(rollZoneDrops(rng, undefined)).toEqual([]);
        expect(rollZoneDrops(rng, zones.get('sabanas'))).toEqual([]);
    });

    it('la probabilidad se valida entre 0 y 1', () => {
        const raw = structuredClone(zonesJson) as { zones: { id: string; drops?: unknown }[] };
        raw.zones.find((z) => z.id === 'sabanas_cocuyera')!.drops = [{ itemId: KEY, chance: 1.5 }];
        expect(() => parseZones(raw, data.enemies.archetypes)).toThrow(/chance/);
    });

    it('hay bichos de La Cocuyera de sobra: la densidad da varios grupos, no uno solo', () => {
        // La zona mide ~0,35 ha: con la densidad antigua (3/ha) el objetivo era 1 monstruo.
        const hectares = Math.PI * 34 * 34 / 10000;
        expect(Math.round(hectares * cocuyera.density)).toBeGreaterThanOrEqual(5);
        expect(cocuyera.levelMin).toBe(4);
        expect(cocuyera.levelMax).toBe(6);
        expect(cocuyera.spawns.map((s) => s.archetype)).toEqual(
            expect.arrayContaining(['duende_escondedor', 'duende_ladron', 'duende_tirapiedras', 'night_sato']),
        );
    });

    it('un duende nacido en La Cocuyera puede soltar la llave al morir; uno de fuera, nunca', () => {
        const count = (zoneId: string | null): number => {
            let keys = 0;
            for (let seed = 1; seed <= 60; seed++) {
                const { s } = hero(6, seed);
                const w = new World(data, { encounter: false, character: s.character, seed });
                s.attach(w);
                w.player.pos = { x: 10, y: 10 };
                w.player.prevPos = { x: 10, y: 10 };
                const e = w.spawnEnemy('duende_escondedor', { x: 14, y: 10 }, 5, zoneId);
                w.enemies.damage(e, 1e6, () => {});
                for (let i = 0; i < Math.round((w.content.spoils.calmSeconds + 0.5) / DT); i++) {
                    w.tick(DT);
                    w.drainEvents();
                }
                const v = s.spoils();
                const ground = w.loot.filter((l) => l.item?.itemId === KEY).length;
                keys += (v?.items.filter((it) => it.itemId === KEY).length ?? 0) + ground;
            }
            return keys;
        };
        expect(count('sabanas_cocuyera')).toBeGreaterThan(0);
        expect(count('sabanas')).toBe(0);
    });

    it('el guardián está en la boca y su diálogo pide la llave o deja bajar a la Cueva', () => {
        expect(cueva.entranceNpc).toBe('cueva_warden');
        const npc = rpg.npcs['cueva_warden']!;
        // Junto a la boca, delante y a un lado (como Berto ante la Cripta), sin taparla.
        const d0 = Math.hypot(npc.position.x - cueva.entrance.x, npc.position.y - cueva.entrance.y);
        expect(d0).toBeGreaterThan(cueva.entrance.reach);
        expect(d0).toBeLessThan(4);
        expect(zones.zoneAt(npc.position)?.id).toBe('sabanas_cocuyera');
        const d = npc.dialogue!;
        const noKey = { type: 'not', condition: { type: 'hasItem', itemId: KEY } };
        expect(d.entry[0]).toMatchObject({ node: 'noKey', conditions: [noKey] });
        expect(d.nodes['noKey']!.text).toMatch(/llave/);
        expect(d.nodes['noKey']!.text).toMatch(/La Cocuyera/);
        const enter = d.nodes['hello']!.options.flatMap((o) => o.actions ?? []);
        expect(enter).toEqual([{ type: 'enterDungeon', floor: null, dungeon: 'cueva_cocuyos' }]);
    });

    it('con la llave entra una vez y la gasta; sin ella no entra y el aviso dice de dónde sale', () => {
        const { h } = hero();
        const name = rpg.items[KEY]!.name;
        const no = useDungeonKey(cueva, h.inventory, name);
        expect(no.ok).toBe(false);
        expect(no.message).toContain('La Cocuyera');
        h.give(KEY, 1);
        expect(useDungeonKey(cueva, h.inventory, name).ok).toBe(true);
        expect(h.inventory.count(KEY)).toBe(0);
        expect(useDungeonKey(cueva, h.inventory, name).ok).toBe(false);
    });

    it('q_coc_cerro da la primera llave al aceptarla y no la retira al entregarla', () => {
        expect(rpg.quests['q_coc_cerro']!.grants).toEqual([{ itemId: KEY, quantity: 1, keep: true }]);
        const { s, h } = hero(5);
        const log = s.questLog;
        expect(log.accept('q_coc_luces').ok).toBe(true);
        for (const a of ['duende_ladron', 'duende_ladron', 'duende_ladron', 'duende_ladron', 'duende_tirapiedras', 'duende_ladron']) log.signal({ type: 'kill', archetype: a });
        expect(log.turnIn('q_coc_luces', 'guia_coc_sab').ok).toBe(true);
        expect(log.accept('q_coc_noche').ok).toBe(true);
        log.signal({ type: 'position', x: 241, y: 28, night: true });
        log.signal({ type: 'talk', npcId: 'cleta_coc_sab' });
        expect(log.turnIn('q_coc_noche', 'cleta_coc_sab').ok).toBe(true);
        expect(h.inventory.count(KEY)).toBe(0);
        expect(log.accept('q_coc_cerro').ok).toBe(true);
        expect(h.inventory.count(KEY)).toBe(1);
        // Entra (la cerradura se queda la llave), llega al fondo y vuelve con Cleta.
        expect(useDungeonKey(cueva, h.inventory, rpg.items[KEY]!.name).ok).toBe(true);
        s.dungeonFloor('cueva_cocuyos', 2, true);
        log.signal({ type: 'talk', npcId: 'cleta_coc_sab' });
        expect(log.turnIn('q_coc_cerro', 'cleta_coc_sab').ok).toBe(true);
        expect(h.inventory.count('fairy_jar')).toBe(1);
        expect(h.inventory.count(KEY)).toBe(0);
    });

    it('si la llave sigue en la bolsa al entregar, se queda (keep)', () => {
        const { s, h } = hero(5);
        const log = s.questLog;
        log.accept('q_coc_luces');
        for (const a of ['duende_ladron', 'duende_ladron', 'duende_ladron', 'duende_ladron', 'duende_tirapiedras', 'duende_ladron']) log.signal({ type: 'kill', archetype: a });
        log.turnIn('q_coc_luces', 'guia_coc_sab');
        log.accept('q_coc_noche');
        log.signal({ type: 'position', x: 241, y: 28, night: true });
        log.signal({ type: 'talk', npcId: 'cleta_coc_sab' });
        log.turnIn('q_coc_noche', 'cleta_coc_sab');
        log.accept('q_coc_cerro');
        h.give(KEY, 1);
        s.dungeonFloor('cueva_cocuyos', 2, true);
        log.signal({ type: 'talk', npcId: 'cleta_coc_sab' });
        expect(log.turnIn('q_coc_cerro', 'cleta_coc_sab').ok).toBe(true);
        expect(h.inventory.count(KEY)).toBe(2);
    });
});
