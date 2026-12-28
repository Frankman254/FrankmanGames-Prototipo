import { describe, expect, it } from 'vitest';
import enemiesJson from '../../data/enemies.json';
import { loadGameData } from '../../src/data';

type ArchetypeSource = { base?: string; _rol?: string };

const rawArchetypes = (enemiesJson as { archetypes: Record<string, ArchetypeSource> }).archetypes;
const data = loadGameData();

function hasDistanceRole(id: string): boolean {
    const visited = new Set<string>();
    let currentId: string | undefined = id;

    while (currentId && !visited.has(currentId)) {
        visited.add(currentId);
        const source: ArchetypeSource | undefined = rawArchetypes[currentId];
        if (!source) return false;
        if (source._rol?.startsWith('A distancia:')) return true;
        currentId = source.base;
    }

    return false;
}

describe('JL-411: hechizos de menor alcance que el ataque básico en arquetipos a distancia', () => {
    it('lista las excepciones entre los enemigos RPG', () => {
        const enemyIds = Object.keys(data.rpg.enemies);
        const distanceIds = enemyIds.filter(hasDistanceRole);
        const exceptions = distanceIds.flatMap((enemyId) => {
            const archetype = data.enemies.archetypes[enemyId]!;
            return archetype.spells
                .filter((spell) => spell.range < archetype.attack.range)
                .map((spell) => ({
                    enemyId,
                    spellName: spell.name,
                    spellRange: spell.range,
                    basicRange: archetype.attack.range,
                }));
        });

        expect(enemyIds).toHaveLength(114); // PN1-14: + sato_grande; SACO-01: + saco_practica; Navidad: + 12; ISLA-NAV-01: + 17
        expect(distanceIds.sort()).toEqual([
            'ancon_pavo',
            'baru_lookout',
            'bocas_pirate',
            'boquete_owl',
            'boquete_quetzal',
            'cerropunta_farmer',
            'chame_heron',
            'darien_blowgun',
            'duende_tirapiedras',
            'espejo_cascabelero',
            'fortuna_archer',
            'frio_soplon',
            'goblin_veteran',
            'juguete_soldadito',
            'nav_acordeonero',
            'nav_cubo',
            'nav_duende_honda',
            'nav_espejito',
            'nav_vela',
            'pascua_tamborero',
            'perlas_fisher',
            'ranged',
            'trapper',
        ]);
        expect(exceptions).toEqual([
            { enemyId: 'trapper', spellName: 'Cepo oculto', spellRange: 6, basicRange: 11 },
            { enemyId: 'trapper', spellName: 'Polvo de pimienta', spellRange: 3.5, basicRange: 11 },
            { enemyId: 'trapper', spellName: 'Boleadoras', spellRange: 9, basicRange: 11 },
            { enemyId: 'trapper', spellName: 'Grito desorientador', spellRange: 10, basicRange: 11 },
            // HZ-CONTROL (creador, 2026-12-24): habilidades propias, de cerca a propósito.
            { enemyId: 'chame_heron', spellName: 'Picotazo en picada', spellRange: 9, basicRange: 11 },
            { enemyId: 'boquete_quetzal', spellName: 'Vuelo rasante', spellRange: 9, basicRange: 11 },
            { enemyId: 'boquete_owl', spellName: 'Caída silenciosa', spellRange: 10, basicRange: 11 },
            { enemyId: 'bocas_pirate', spellName: 'Gancho de abordaje', spellRange: 10, basicRange: 11 },
            { enemyId: 'ancon_pavo', spellName: 'Grito que espanta', spellRange: 5, basicRange: 11 },
            {
                enemyId: 'espejo_cascabelero',
                spellName: 'Rebote de cascabel',
                spellRange: 7,
                basicRange: 11,
            },
            // Navidad (2026-12-26): tiradores que se acercan un paso para su golpe propio.
            { enemyId: 'juguete_soldadito', spellName: 'Corcho de escopeta', spellRange: 9, basicRange: 11 },
            { enemyId: 'pascua_tamborero', spellName: 'Redoble', spellRange: 9, basicRange: 11 },
            { enemyId: 'frio_soplon', spellName: 'Bocanada helada', spellRange: 6, basicRange: 11 },
            // ISLA-NAV-01 (2026-12-28): el golpe de cerca de los tiradores de la isla.
            { enemyId: 'nav_cubo', spellName: 'Resbalón', spellRange: 7, basicRange: 11 },
            { enemyId: 'nav_espejito', spellName: 'Destello que ciega', spellRange: 4, basicRange: 11 },
            { enemyId: 'nav_vela', spellName: 'Corona de llamas', spellRange: 3, basicRange: 11 },
            { enemyId: 'nav_acordeonero', spellName: 'Fuelle abierto', spellRange: 4.5, basicRange: 11 },
            { enemyId: 'duende_tirapiedras', spellName: 'Pedrada pesada', spellRange: 9, basicRange: 11 },
        ]);
    });
});
