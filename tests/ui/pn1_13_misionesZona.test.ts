// PN1-13 (creador, 2026-12-15): botón «Misiones» con las misiones por zona: las completadas y,
// en otro color, las que faltan.
import { describe, expect, it } from 'vitest';
import zonesJson from '../../data/zones.json';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { questZoneId, questZoneSections, type QuestZoneRef } from '../../src/ui/menus/questZones';
import { systemIcon } from '../../src/ui/menus/systemIcons';

const rpg = loadGameData().rpg;
const ZONES = (zonesJson as unknown as { zones: QuestZoneRef[] }).zones;
const igu = (classId: string) =>
    Object.values(rpg.quests)
        .filter((d) => questZoneId(d, rpg.npcs, ZONES) === 'iguanera')
        .filter((d) => d.classes.length === 0 || d.classes.includes(classId))
        .map((d) => d.id);

describe('PN1-13 · misiones por zona', () => {
    it('toda `zone` de quests.json es una zona que existe', () => {
        // `navidad` es un mapa aparte, no una zona de zones.json; el diario la añade a su lista.
        const ids = new Set([...ZONES.map((z) => z.id), 'navidad']);
        for (const d of Object.values(rpg.quests)) if (d.zone) expect(ids.has(d.zone), d.id).toBe(true);
    });

    it('lo del muelle cuenta como Iguanera; lo de Pedasol, aparte', () => {
        expect(questZoneId(rpg.quests['a1_despertar']!, rpg.npcs, ZONES)).toBe('iguanera');
        expect(questZoneId(rpg.quests['q_igu_satos']!, rpg.npcs, ZONES)).toBe('iguanera');
        expect(questZoneId(rpg.quests['a1_duendes']!, rpg.npcs, ZONES)).toBe('pedasol');
    });

    it('al empezar todo falta; con Iguanera hecha, la zona sale completa y lo demás sigue faltando', () => {
        const rng = new Rng(13);
        const c = Character.create(rpg, 'mangrove_hunter', 'Prueba', rng);
        const s = new GameSession(rpg, c, rng);
        let secs = questZoneSections(rpg.quests, rpg.npcs, ZONES, s.quests(), c.classDef.id);
        let z = secs.find((x) => x.zoneId === 'iguanera')!;
        expect(z.done).toBe(0);
        expect(z.total).toBe(igu(c.classDef.id).length);
        // Las de otra clase no cuentan.
        const other = Object.values(rpg.quests).find(
            (d) => d.classes.length > 0 && !d.classes.includes(c.classDef.id) && questZoneId(d, rpg.npcs, ZONES) === 'iguanera',
        );
        if (other) expect(z.quests.some((q) => q.id === other.id)).toBe(false);

        s.questLog.restore({ active: [], completed: igu(c.classDef.id), tracked: null });
        secs = questZoneSections(rpg.quests, rpg.npcs, ZONES, s.quests(), c.classDef.id);
        z = secs.find((x) => x.zoneId === 'iguanera')!;
        expect(z.done).toBe(z.total);
        expect(z.quests.every((q) => q.done)).toBe(true);
        const ped = secs.find((x) => x.zoneId === 'pedasol')!;
        expect(ped.done).toBe(0);
        expect(ped.quests.every((q) => !q.done)).toBe(true);
        // Dentro de la zona, primero las hechas.
        s.questLog.restore({ active: [], completed: [igu(c.classDef.id)[2]!], tracked: null });
        z = questZoneSections(rpg.quests, rpg.npcs, ZONES, s.quests(), c.classDef.id).find((x) => x.zoneId === 'iguanera')!;
        expect(z.quests[0]!.id).toBe(igu(c.classDef.id)[2]);
        expect(z.done).toBe(1);
    });

    it('el botón tiene su icono propio', () => {
        expect(systemIcon('journal')).toContain('data-system-icon="journal"');
    });
});
