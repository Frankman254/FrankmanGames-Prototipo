// PRESETS-REV (creador, 2026-12-24): «pule las partidas de prueba, no vaya a ser que tengan datos
// malos en los hechizos». Se construye y se vuelve a cargar cada partida del menú.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeon } from '../../src/data/dungeonSchema';
import { devPresetsMenu } from '../../src/dev/presetsMenu';
import { Character } from '../../src/rpg/character';
import { isTwoHanded, kindOf } from '../../src/rpg/items';
import { progressionGainsOf } from '../../src/rpg/progressionConfig';
import { rankAtLevel } from '../../src/rpg/spellRank';
import { requiredLevel } from '../../src/rpg/spells';
import { ZoneMap } from '../../src/sim/zones';
import { Rng } from '../../src/core/rng';

const data = loadGameData();
const rpg = data.rpg;
const dungeon = loadDungeon(data);
const menu = devPresetsMenu({
    data,
    dungeonDef: dungeon,
    home: 'raspadura',
    world: {
        zones: new ZoneMap(data.zones),
        width: 1280,
        depth: 1152,
        dungeons: { crypt: { floors: dungeon.floors.length, title: (floor) => `piso ${floor + 1}` } },
        stones: ['raspadura'],
        home: 'raspadura',
    },
});
const WEAPONS: Record<string, string[]> = {
    ember_vanguard: ['sword', 'axe', 'mace', 'greatsword', 'hammer', 'spear'],
    storm_weaver: ['wand', 'orb', 'staff'],
    mangrove_hunter: ['bow', 'crossbow'],
};
const loaded = menu.groups.flatMap((g) =>
    g.entries.map((entry) => {
        const save = JSON.parse(JSON.stringify(menu.build(entry.id, progressionGainsOf(rpg))));
        return { entry, save, ch: Character.fromSave(rpg, save, new Rng(1)) };
    }),
);
/** Las de conjunto enseñan sus piezas y dejan los puntos libres, como dice su descripción. */
const played = loaded.filter((l) => !l.entry.id.startsWith('conjunto_'));

describe('PRESETS-REV: todas las partidas de prueba', () => {
    it('se construyen, se guardan y se cargan con la clase y el nivel que anuncian', () => {
        expect(loaded.length).toBeGreaterThan(30);
        expect(new Set(loaded.map((l) => l.entry.id)).size).toBe(loaded.length);
        for (const { entry, ch } of loaded) {
            expect(ch.classDef.id, entry.id).toBe(entry.classId);
            expect(ch.level, entry.id).toBe(entry.level);
        }
    });

    it('saben cada hechizo de su clase y nivel, al rango que toca, y la barra no trae ninguno de más', () => {
        for (const { entry, ch } of loaded) {
            for (const spell of Object.values(rpg.spells)) {
                if (spell.classId !== ch.classDef.id || requiredLevel(spell) > ch.level) continue;
                expect(ch.spellbook.rank(spell.id), `${entry.id}: ${spell.id}`).toBe(
                    rankAtLevel(spell, ch.level, rpg.progression.maxLevel, rpg.progression.spellRankFactors!),
                );
            }
            const bar = ch.spellbook.hotbar.filter((id): id is string => !!id);
            expect(new Set(bar).size, entry.id).toBe(bar.length);
            expect(bar, entry.id).toEqual(expect.arrayContaining(ch.classDef.startingSpells));
            for (const id of bar) {
                expect(ch.spellbook.rank(id), `${entry.id}: ${id}`).toBeGreaterThan(0);
                expect(requiredLevel(rpg.spells[id]!), `${entry.id}: ${id}`).toBeLessThanOrEqual(ch.level);
            }
        }
    });

    it('llevan un arma de su clase, los puntos repartidos y nada por encima de su nivel', () => {
        for (const { entry, ch } of played) {
            const weapon = ch.equipment.weapon();
            expect(weapon && WEAPONS[ch.classDef.id], entry.id).toContain(weapon && kindOf(weapon));
            if (isTwoHanded(weapon)) expect(ch.equipment.slots.offhand ?? null, entry.id).toBeNull();
            else expect(ch.equipment.slots.offhand, entry.id).toBeTruthy();
            expect(ch.unspentStatPoints, entry.id).toBeLessThanOrEqual(3);
            for (const it of Object.values(ch.equipment.slots))
                if (it) expect(rpg.items[it.itemId]!.level, `${entry.id}: ${it.itemId}`).toBeLessThanOrEqual(ch.level);
        }
    });
});
