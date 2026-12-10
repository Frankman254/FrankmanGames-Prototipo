import type { GameData } from '../data';
import type { DungeonDef } from '../data/dungeonSchema';
import type { PresetDef } from './presets';
import type { BalanceProfile, ProfileBuild } from '../../scripts/balance/v3/profiles';
import { rankAtLevel } from '../rpg/spellRank';

const ITEM_CHUNK = 24;
const BUILDS: readonly ProfileBuild[] = ['balanced', 'offense', 'defense', 'specialized'];

function stableSeed(text: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    return h >>> 0;
}

/** Lotes que ponen todos los objetos productivos en una mochila real, sin superar sus 30 huecos. */
export function itemCatalogPresets(data: GameData, homeZone: string): PresetDef[] {
    const classes = Object.keys(data.rpg.classes);
    const items = Object.values(data.rpg.items).sort(
        (a, b) => a.level - b.level || a.category.localeCompare(b.category) || a.id.localeCompare(b.id),
    );
    const out: PresetDef[] = [];
    for (let start = 0; start < items.length; start += ITEM_CHUNK) {
        const chunk = items.slice(start, start + ITEM_CHUNK);
        const classId = classes[out.length % classes.length]!;
        const level = Math.max(1, ...chunk.map((item) => item.level));
        const hotbar = Object.values(data.rpg.spells)
            .filter((spell) => spell.classId === classId && (spell.unlockLevel ?? 1) <= level)
            .sort((a, b) => (a.unlockLevel ?? 1) - (b.unlockLevel ?? 1) || a.id.localeCompare(b.id))
            .slice(0, data.rpg.progression.hotbarSize)
            .map((spell) => spell.id);
        out.push({
            id: `catalogo_objetos_${String(out.length + 1).padStart(2, '0')}`,
            name: `Catálogo de objetos ${out.length + 1}`,
            description: `${chunk.length} objetos reales · niveles ${Math.min(...chunk.map((item) => item.level))}–${level} · desde ${chunk[0]!.name} hasta ${chunk.at(-1)!.name}.`,
            group: 'especial',
            role: 'catálogo · objetos e iconos',
            classId,
            level,
            stats: {},
            equipment: {},
            spells: [],
            hotbar,
            inventory: chunk.map((item) => ({ itemId: item.id, quantity: 1 })),
            noKit: true,
            characterName: 'Prueba',
            pet: null,
            gold: 100_000,
            place: { kind: 'zone', zone: homeZone, x: null, y: null },
            timeOfDay: 0.5,
            rollQuality: 1,
        });
    }
    return out;
}

/**
 * Un conjunto puesto entero, una partida por clase, a su nivel (EQ-10: el ajuar de La Diablica
 * Espeja). Los puntos quedan libres para repartirlos al gusto.
 */
export function setShowcasePresets(data: GameData, homeZone: string, setId: string): PresetDef[] {
    const pieces = Object.values(data.rpg.items)
        .filter((item) => item.setId === setId)
        .sort((a, b) => a.id.localeCompare(b.id));
    if (!pieces.length) return [];
    const level = Math.max(1, ...pieces.map((item) => item.level));
    const equipment: PresetDef['equipment'] = {};
    for (const item of pieces) {
        const slot = item.slot === 'ring' ? 'ring1' : item.slot === 'huaca' ? 'huaca1' : item.slot;
        if (slot) equipment[slot] = { itemId: item.id, bonus: [] };
    }
    const setName = (data.rpg.sets as Record<string, { name?: string }>)[setId]?.name ?? setId;
    return Object.values(data.rpg.classes).map((classDef) => ({
        id: `conjunto_${setId}_${classDef.id}`,
        name: `Ajuar ${setName} · ${classDef.name}`,
        description: `Las ${pieces.length} piezas puestas a nivel ${level}, con sus bonos de conjunto; puntos libres para repartir.`,
        group: 'especial',
        role: 'conjunto · ver y probar el set',
        classId: classDef.id,
        level,
        stats: {},
        equipment,
        spells: [],
        hotbar: Object.values(data.rpg.spells)
            .filter((spell) => spell.classId === classDef.id && (spell.unlockLevel ?? 1) <= level)
            .sort((a, b) => (a.unlockLevel ?? 1) - (b.unlockLevel ?? 1) || a.id.localeCompare(b.id))
            .slice(0, data.rpg.progression.hotbarSize)
            .map((spell) => spell.id),
        inventory: [
            { itemId: 'health_potion', quantity: 20 },
            { itemId: 'resource_tonic', quantity: 20 },
        ],
        pet: null,
        gold: 100_000,
        place: { kind: 'zone', zone: homeZone, x: null, y: null },
        timeOfDay: 0.5,
        rollQuality: 1,
        characterName: 'Prueba',
    }));
}

/** Un libro completo por clase. Incluye universales y hechizos devOnly para que ningún icono o efecto quede sin una partida reproducible. */
export function spellCatalogPresets(data: GameData, homeZone: string): PresetDef[] {
    const spells = Object.values(data.rpg.spells);
    return Object.values(data.rpg.classes).map((classDef) => {
        const known = spells
            .filter((spell) => spell.classId === classDef.id || spell.classId === null)
            .sort((a, b) => (a.unlockLevel ?? 1) - (b.unlockLevel ?? 1) || a.id.localeCompare(b.id));
        const level = Math.min(
            data.rpg.progression.maxLevel,
            Math.max(1, ...known.map((spell) => spell.unlockLevel ?? 1)),
        );
        const rankFactors = data.rpg.progression.spellRankFactors;
        return {
            id: `catalogo_hechizos_${classDef.id}`,
            name: `Hechizos · ${classDef.name}`,
            description: `${known.length} hechizos actuales de clase y universales, incluidos los de QA; barra inicial con ${Math.min(known.length, data.rpg.progression.hotbarSize)} para revisar iconos y efectos.`,
            group: 'especial',
            role: 'catálogo · hechizos, iconos y efectos',
            classId: classDef.id,
            level,
            stats: {},
            equipment: {},
            spells: known.map((spell) => ({
                spellId: spell.id,
                // Los hechizos propios progresan con el nivel. Los universales de este
                // catálogo representan pergaminos ya consumidos para poder probarlos.
                rank:
                    spell.classId === classDef.id && rankFactors
                        ? rankAtLevel(spell, level, data.rpg.progression.maxLevel, rankFactors)
                        : spell.maxRank,
            })),
            hotbar: known.slice(0, data.rpg.progression.hotbarSize).map((spell) => spell.id),
            inventory: [],
            pet: null,
            gold: 100_000,
            place: { kind: 'zone', zone: homeZone, x: null, y: null },
            timeOfDay: 0.5,
            rollQuality: 1,
            characterName: 'Prueba',
        };
    });
}

/** Cada lugar del atlas, seguro o de combate, con las tres clases. */
export function regionCoverageProfiles(data: GameData): BalanceProfile[] {
    const out: BalanceProfile[] = [];
    for (const zone of data.zones.zones) {
        for (const classId of Object.keys(data.rpg.classes)) {
            const level = zone.safe
                ? 1
                : Math.min(data.rpg.progression.maxLevel, Math.floor((zone.levelMin + zone.levelMax) / 2));
            const id = `region:${zone.id}:${classId}`;
            out.push({
                id,
                seed: stableSeed(id),
                classId,
                level,
                build: 'balanced',
                equipmentTier: 'optimized-obtainable',
                band: {
                    id: zone.id,
                    label: zone.name,
                    level,
                    zone,
                    territory: zone.areas.length ? 'playable' : 'hypothetical',
                },
            });
        }
    }
    return out;
}

export interface DungeonCoverageProfile {
    floor: number;
    floorLevelMin: number;
    floorLevelMax: number;
    profile: BalanceProfile;
}

/** Un banco exclusivo por piso: rota clase y función y equipa lo mejor obtenible a ese nivel. */
export function dungeonCoverageProfiles(data: GameData, dungeon: DungeonDef): DungeonCoverageProfile[] {
    const classes = Object.keys(data.rpg.classes);
    return dungeon.floors.map((floor, index) => {
        const classId = classes[index % classes.length]!;
        const build = BUILDS[index % BUILDS.length]!;
        const level = Math.min(
            data.rpg.progression.maxLevel,
            Math.max(1, Math.floor((floor.levelMin + floor.levelMax) / 2)),
        );
        const id = `dungeon:crypt:${index + 1}:${classId}:${build}`;
        return {
            floor: index,
            floorLevelMin: floor.levelMin,
            floorLevelMax: floor.levelMax,
            profile: {
                id,
                seed: stableSeed(id),
                classId,
                level,
                build,
                equipmentTier: 'optimized-obtainable',
                band: {
                    id: `crypt-${index + 1}`,
                    label: `${dungeon.name} · piso ${index + 1}`,
                    level,
                    zone: null,
                    territory: 'hypothetical',
                },
            },
        };
    });
}

/** Un jefe de la cripta para una partida de prueba: piso con guardián, una build por clase. */
export interface GuardianCoverageProfile extends DungeonCoverageProfile {
    guardian: { archetype: string; level: number };
}

/**
 * Partidas para enfrentarse a cada guardián: las tres clases con build equilibrada al nivel del
 * guardián y lo mejor obtenible a ese nivel (sin tocar cifras: se usan las reglas de los perfiles).
 */
export function guardianCoverageProfiles(data: GameData, dungeon: DungeonDef): GuardianCoverageProfile[] {
    const out: GuardianCoverageProfile[] = [];
    dungeon.floors.forEach((floor, index) => {
        if (!floor.guardian) return;
        const level = Math.min(data.rpg.progression.maxLevel, floor.guardian.level);
        for (const classId of Object.keys(data.rpg.classes)) {
            const id = `boss:crypt:${index + 1}:${classId}`;
            out.push({
                floor: index,
                floorLevelMin: floor.levelMin,
                floorLevelMax: floor.levelMax,
                guardian: floor.guardian,
                profile: {
                    id,
                    seed: stableSeed(id),
                    classId,
                    level,
                    build: 'balanced',
                    equipmentTier: 'optimized-obtainable',
                    band: {
                        id: `crypt-boss-${index + 1}`,
                        label: `${dungeon.name} · jefe del piso ${index + 1}`,
                        level,
                        zone: null,
                        territory: 'hypothetical',
                    },
                },
            });
        }
    });
    return out;
}

/**
 * Creador (2026-12-09): «hay demasiadas [partidas de prueba] y están mal calibradas». Tramos de
 * nivel del menú reducido: una partida por clase en cada tramo, con build equilibrada y lo mejor
 * obtenible a ese nivel (las reglas de los perfiles de balance, sin cifras nuevas de equipo).
 */
export const TEST_LEVEL_TIERS: readonly number[] = [1, 10, 25, 50, 100, 200];

/**
 * Lugar de cada tramo: el nivel 1 empieza en el hogar (comerciantes y piedra); el resto, en la
 * zona jugable cuyo rango de nivel lo contiene o, si ninguna llega tan alto, la de más nivel.
 */
export function tierZone(
    data: GameData,
    level: number,
    placeable: (zoneId: string) => boolean = () => true,
): BalanceProfile['band']['zone'] {
    // `placeable`: solo zonas donde el mapa actual puede poner al jugador (si no, caería en el pueblo).
    const combat = data.zones.zones.filter((z) => z.areas.length && !z.safe && placeable(z.id));
    if (level <= 1) return null;
    const inside = combat
        .filter((z) => z.levelMin <= level && level <= z.levelMax)
        .sort((a, b) => b.levelMin - a.levelMin)[0];
    return inside ?? [...combat].sort((a, b) => b.levelMax - a.levelMax)[0] ?? null;
}

/** Perfiles del menú de tramos: `tramo:<nivel>:<clase>`. */
export function tierProfiles(data: GameData, placeable?: (zoneId: string) => boolean): BalanceProfile[] {
    const out: BalanceProfile[] = [];
    for (const raw of TEST_LEVEL_TIERS) {
        const level = Math.min(data.rpg.progression.maxLevel, raw);
        const zone = tierZone(data, level, placeable);
        for (const classId of Object.keys(data.rpg.classes)) {
            const id = `tramo:${level}:${classId}`;
            out.push({
                id,
                seed: stableSeed(id),
                classId,
                level,
                build: 'balanced',
                equipmentTier: 'optimized-obtainable',
                band: {
                    id: `tramo-${level}`,
                    label: zone ? zone.name : `Nivel ${level}`,
                    level,
                    zone,
                    territory: zone ? 'playable' : 'hypothetical',
                },
            });
        }
    }
    return out;
}

/**
 * Consumibles de una partida de prueba según su nivel (PROPUESTA, creador 2026-12-09): curas del
 * escalón que corresponde a la vida de ese nivel, tónicos de recurso, llaves de la cripta y
 * regreso. Sustituye al lote fijo de 20 pociones que recibían todas por igual.
 */
export function testKit(data: GameData, level: number): { itemId: string; quantity: number }[] {
    const heal =
        level >= 50
            ? [
                  ['supreme_health_potion', 10],
                  ['greater_health_potion', 10],
              ]
            : level >= 10
              ? [
                    ['greater_health_potion', 10],
                    ['health_potion', 10],
                ]
              : [
                    ['health_potion', 10],
                    ['minor_health_potion', 10],
                ];
    const kit: [string, number][] = [
        ...(heal as [string, number][]),
        ['resource_tonic', 15],
        ['crypt_key', 3],
        ['seco_del_regreso', 2],
    ];
    return kit.filter(([id]) => data.rpg.items[id]).map(([itemId, quantity]) => ({ itemId, quantity }));
}

/** Oro de una partida de prueba: alcanza para comprar unas piezas de su nivel, no todo el catálogo. */
export function testGold(level: number): number {
    return Math.round((500 + 5 * level * level) / 100) * 100;
}

/** Pisos de muestra de la cripta: el primero, los cuartos y el último. */
export function cryptSampleFloors(dungeon: DungeonDef): number[] {
    const last = dungeon.floors.length - 1;
    return [...new Set([0, Math.round(last / 4), Math.round(last / 2), Math.round((3 * last) / 4), last])];
}

/** Jefes de muestra de la cripta: el primero, el del medio y el último, cada uno con una clase. */
export function cryptSampleGuardians(all: GuardianCoverageProfile[], classIds: string[]): GuardianCoverageProfile[] {
    const floors = [...new Set(all.map((g) => g.floor))].sort((a, b) => a - b);
    if (!floors.length) return [];
    const picks = [...new Set([floors[0]!, floors[Math.floor(floors.length / 2)]!, floors.at(-1)!])];
    return picks.map(
        (floor, i) =>
            all.find((g) => g.floor === floor && g.profile.classId === classIds[i % classIds.length]) ??
            all.find((g) => g.floor === floor)!,
    );
}
