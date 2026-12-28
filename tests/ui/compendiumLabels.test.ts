import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { buildCompendium } from '../../src/rpg/compendium';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { creaturePlaces } from '../../src/ui/menus/compendiumPlaces';
import { creatureLabel, creatureNamed, distinctZones, zoneLevels } from '../../src/ui/menus/compendiumLabels';

const data = loadGameData();
const comp = buildCompendium({
    content: data.rpg,
    archetypes: data.enemies.archetypes,
    zones: data.zones.zones,
    placesOf: creaturePlaces(data, loadDungeons(data)),
});

describe('REVISION-04: el Compendio no repite filas', () => {
    it('ninguna criatura ni zona sale dos veces con el mismo rótulo', () => {
        const creatures = comp.creatures.map((c) => creatureLabel(c, comp.creatures));
        expect(new Set(creatures).size).toBe(creatures.length);
        const zones = distinctZones(comp.zones).map((z) => z.name);
        expect(new Set(zones).size).toBe(zones.length);
    });

    it('un nombre único se queda como está', () => {
        const sato = comp.creatures.find((c) => c.id === 'melee')!;
        expect(creatureLabel(sato, comp.creatures)).toBe(sato.name);
    });

    it('desde una zona se abre la criatura de esa zona', () => {
        for (const z of comp.zones)
            for (const name of z.creatures)
                expect(creatureNamed(comp.creatures, name, z.name)!.zones, `${z.name}: ${name}`).toContain(z.name);
    });

    it('las zonas seguras no enseñan «0–0»', () => {
        for (const z of comp.zones) expect(zoneLevels(z)).not.toContain('0–0');
        expect(zoneLevels(comp.zones.find((z) => z.name === 'Villa Raspadura')!)).toBe('zona segura');
    });

    it('cada criatura dice dónde vive', () => {
        const lost = comp.creatures.filter((c) => c.zones.length === 0 && c.places.length === 0).map((c) => c.id);
        // Jefes ya hechos que aún no están puestos en ningún sitio (la guarida del Comejenal espera al creador).
        expect(lost.sort()).toEqual(['ash_alpha', 'comejenal_mayor', 'gallote_rey']);
        const boss = comp.creatures.find((c) => c.id === 'papa_nico')!;
        expect(boss.places).toEqual([{ name: 'La fiesta bajo la cumbre', kind: 'Mazmorra' }]);
    });
});
