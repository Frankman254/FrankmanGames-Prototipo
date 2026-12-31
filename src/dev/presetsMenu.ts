// Partidas de prueba del menú de desarrollo (extraído de `main.ts`): qué grupos se enseñan y
// cómo se construye la partida de cada entrada. No toca la partida abierta ni la escena.
import { buildAcquisitionIndex } from '../../scripts/balance/v3/acquisition';
import { buildProfile, type BalanceProfile } from '../../scripts/balance/v3/profiles';
import type { GameData } from '../data';
import type { DungeonDef } from '../data/dungeonSchema';
import { tr } from '../i18n';
import type { SaveData, SavePlace } from '../rpg/contracts';
import { withProgressionGains } from '../rpg/progressionConfig';
import type { mountMenus } from '../ui/menus';
import { floorTitle } from '../world/dungeon';
import { pointInZone } from '../world/placement';
import {
    addLevelCatalog,
    addPowerKit,
    buildPresetSave,
    loadBestPresets,
    loadPresets,
    reactionPresets,
    type PresetDef,
    type PresetWorld,
} from './presets';
import {
    cryptSampleFloors,
    cryptSampleGuardians,
    dungeonCoverageProfiles,
    guardianCoverageProfiles,
    setShowcasePresets,
    spellCatalogPresets,
    testGold,
    testKit,
    tierProfiles,
    type DungeonCoverageProfile,
    type GuardianCoverageProfile,
} from './presetCoverage';

type DevPresetsMenu = NonNullable<NonNullable<Parameters<typeof mountMenus>[1]>['devPresets']>;
type PresetGroup = DevPresetsMenu['groups'][number];

/** Lo que hace falta del juego para listar y construir las partidas de prueba. */
export interface PresetsMenuSource {
    data: GameData;
    dungeonDef: DungeonDef;
    /** Zona de la piedra inicial. */
    home: string;
    /** Zonas, piedras y suelo pisable del mundo abierto. */
    world: PresetWorld;
}

export function devPresetsMenu(src: PresetsMenuSource): DevPresetsMenu {
    const { data, dungeonDef, home, world: pw } = src;
    const file = loadPresets();
    const manualPresetsById = new Map(file.presets.map((p) => [p.id, p]));
    const best = loadBestPresets().presets;
    const bestById = new Map(best.map((p) => [p.id, p]));
    const reactions = reactionPresets();
    const acquisition = buildAcquisitionIndex(data);
    const placeable = new Map<string, boolean>();
    const tiers = tierProfiles(data, (zoneId) => {
        let ok = placeable.get(zoneId);
        if (ok === undefined)
            placeable.set(zoneId, (ok = pointInZone(pw.zones, zoneId, pw.width, pw.depth, pw.walkable) !== null));
        return ok;
    });
    const tiersById = new Map(tiers.map((p) => [p.id, p]));
    const spellPresets = spellCatalogPresets(data, home);
    const spellPresetsById = new Map(spellPresets.map((p) => [p.id, p]));
    const diablicaPresets = setShowcasePresets(data, home, 'diablica_espeja');
    const iguaneraPresets = setShowcasePresets(data, home, 'iguanera').flatMap((p) =>
        (['masculino', 'femenino'] as const).map((sex) => ({
            ...p,
            id: `${p.id}_${sex}`,
            name: `${p.name} · ${sex}`,
            sex,
            noKit: true,
            description: 'Las seis piezas visuales de Iguanera, sin bonificaciones de prueba.',
        })),
    );
    const setPresets = [...diablicaPresets, ...iguaneraPresets];
    const setPresetsById = new Map(setPresets.map((p) => [p.id, p]));
    const sampleFloors = new Set(cryptSampleFloors(dungeonDef));
    const dungeonProfiles = dungeonCoverageProfiles(data, dungeonDef).filter((p) => sampleFloors.has(p.floor));
    const guardianProfiles = cryptSampleGuardians(
        guardianCoverageProfiles(data, dungeonDef),
        Object.keys(data.rpg.classes),
    );
    const dungeonById = new Map<string, DungeonCoverageProfile | GuardianCoverageProfile>(
        [...dungeonProfiles, ...guardianProfiles].map((p) => [p.profile.id, p]),
    );
    return {
        groups: [
            showcaseList(tr('Reacciones entre elementos · solo aquí están encendidas'), reactions, 'Villa Raspadura'),
            showcaseList(tr('Las que más pegan · nivel 100, 150 y 200'), best, 'Villa Raspadura'),
            ...(file.presets.length
                ? [
                      {
                          name: tr('Desarrollo'),
                          entries: file.presets.map((p) => ({
                              id: p.id,
                              name: p.name,
                              description: p.description,
                              group: p.group,
                              role: p.role,
                              classId: p.classId,
                              level: p.level,
                              place:
                                  p.place.kind === 'zone'
                                      ? (pw.zones.get(p.place.zone)?.name ?? p.place.zone)
                                      : (pw.dungeons[p.place.dungeon]?.title(p.place.floor) ??
                                        `${p.place.dungeon} · piso ${p.place.floor + 1}`),
                          })),
                      },
                  ]
                : []),
            tierGroup(data, home, tiers),
            cryptGroup(data, dungeonDef, dungeonProfiles, guardianProfiles),
            spellCatalogGroup(spellPresets),
            ...(diablicaPresets.length ? [setShowcaseGroup(diablicaPresets)] : []),
            ...(iguaneraPresets.length ? [setShowcaseGroup(iguaneraPresets, 'Conjuntos · Iguanera')] : []),
        ],
        build: (id, progression) => {
            const save = buildDevPreset(id, progression);
            if (!save) return null;
            // Creador (2026-11-28): todos los objetos de su nivel (al banco lo que no quepa).
            return addLevelCatalog(withProgressionGains(data.rpg, progression), save);
        },
    };

    function buildDevPreset(id: string, progression: Parameters<typeof withProgressionGains>[1]): SaveData | null {
        const qaRpg = withProgressionGains(data.rpg, progression);
        const qaData = { ...data, rpg: qaRpg };
        const kitted = (profile: BalanceProfile): SaveData => {
            const built = buildProfile(qaData, profile, acquisition);
            const ch = built.session.character;
            ch.name = `${qaRpg.classes[profile.classId]!.name} ${profile.level}`;
            for (const k of testKit(qaData, profile.level)) ch.give(k.itemId, k.quantity);
            ch.gold = testGold(profile.level);
            return addPowerKit(qaRpg, built.session.save());
        };
        // Sin equipo ni puntos, las cifras de los hechizos no dicen nada: una partida que no trae los
        // suyos lleva el cuerpo de la partida equilibrada de su clase y nivel.
        const dressed = (save: SaveData, p: PresetDef): SaveData => {
            if (Object.keys(p.equipment).length || Object.keys(p.stats).length) return save;
            const body = kitted(balancedProfile(p));
            return {
                ...save,
                allocated: body.allocated,
                unspentStatPoints: body.unspentStatPoints,
                equipment: body.equipment,
                inventory: body.inventory,
                gold: Math.max(save.gold, body.gold),
                hotbar: p.hotbar.length ? save.hotbar : body.hotbar,
            };
        };
        const manualPreset = manualPresetsById.get(id);
        if (manualPreset) return dressed(buildPresetSave(qaRpg, manualPreset, pw, file.allStones), manualPreset);
        const bestPreset = bestById.get(id) ?? reactions.find((p) => p.id === id);
        if (bestPreset) return buildPresetSave(qaRpg, bestPreset, pw, true);
        const spellPreset = spellPresetsById.get(id);
        if (spellPreset) return dressed(buildPresetSave(qaRpg, spellPreset, pw, file.allStones), spellPreset);
        const setPreset = setPresetsById.get(id);
        if (setPreset) return buildPresetSave(qaRpg, setPreset, pw, file.allStones);
        const tier = tiersById.get(id);
        if (tier)
            return {
                ...kitted(tier),
                label: `Prueba · ${qaRpg.classes[tier.classId]!.name} ${tier.level}`,
                place: coveragePlace(tier, pw),
            };
        const dungeon = dungeonById.get(id);
        if (!dungeon) return null;
        return {
            ...kitted(dungeon.profile),
            label: `Cripta · ${'guardian' in dungeon ? 'jefe del ' : ''}piso ${dungeon.floor + 1} · ${qaRpg.classes[dungeon.profile.classId]!.name}`,
            place: {
                scene: 'dungeon',
                dungeon: 'crypt',
                floor: dungeon.floor,
                x: null,
                y: null,
                stone: pw.home,
                knownStones: [...pw.stones],
                timeOfDay: 0.25,
                name: floorTitle(dungeonDef, dungeon.floor),
            },
        };
    }
}

function balancedProfile(p: PresetDef): BalanceProfile {
    return {
        id: p.id,
        seed: 1,
        classId: p.classId,
        level: p.level,
        build: 'balanced',
        equipmentTier: 'optimized-obtainable',
        band: { id: p.id, label: p.name, level: p.level, zone: null, territory: 'hypothetical' },
    };
}

function showcaseList(name: string, presets: readonly PresetDef[], place: string): PresetGroup {
    return {
        name,
        entries: presets.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            group: p.group,
            role: p.role,
            classId: p.classId,
            level: p.level,
            place,
        })),
    };
}

function tierGroup(data: GameData, home: string, profiles: BalanceProfile[]): PresetGroup {
    return {
        name: tr('Por nivel · una partida por clase y tramo'),
        entries: profiles.map((p) => ({
            id: p.id,
            name: `${data.rpg.classes[p.classId]!.name} ${p.level}`,
            description: `Build equilibrada y equipo obtenible a nivel ${p.level} · ${testGold(p.level)} de oro · pociones, tónicos de recurso y llaves de su nivel.`,
            group: 'coverage',
            role: tr('prueba por nivel'),
            classId: p.classId,
            level: p.level,
            place: p.band.zone ? p.band.label : (data.zones.zones.find((z) => z.id === home)?.name ?? home),
        })),
    };
}

function cryptGroup(
    data: GameData,
    dungeonDef: DungeonDef,
    floors: DungeonCoverageProfile[],
    guardians: GuardianCoverageProfile[],
): PresetGroup {
    const entries = [
        ...floors.map((p) => ({
            id: p.profile.id,
            name: `Piso ${p.floor + 1} · ${data.rpg.classes[p.profile.classId]!.name}`,
            description: `Nivel del piso ${p.floorLevelMin}–${p.floorLevelMax} · build ${p.profile.build} · equipo obtenible · pociones, tónicos y llaves.`,
            role: `mazmorra · ${p.profile.build}`,
            p,
        })),
        ...guardians.map((p) => ({
            id: p.profile.id,
            name: `Jefe piso ${p.floor + 1} · ${data.rpg.enemies[p.guardian.archetype]?.name ?? p.guardian.archetype} · ${data.rpg.classes[p.profile.classId]!.name}`,
            description: `Guardián nivel ${p.guardian.level} (piso ${p.floorLevelMin}–${p.floorLevelMax}) · personaje a su nivel · pociones, tónicos y llaves.`,
            role: tr('mazmorra · jefe'),
            p,
        })),
    ].sort((a, b) => a.p.floor - b.p.floor);
    return {
        name: tr('Cripta · pisos y jefes de muestra'),
        entries: entries.map(({ p, ...e }) => ({
            ...e,
            group: 'dungeon',
            classId: p.profile.classId,
            level: p.profile.level,
            place: floorTitle(dungeonDef, p.floor),
        })),
    };
}

function spellCatalogGroup(presets: ReturnType<typeof spellCatalogPresets>): PresetGroup {
    return {
        name: tr('Catálogo completo · hechizos, iconos y efectos'),
        entries: presets.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            group: 'catalog',
            role: p.role,
            classId: p.classId,
            level: p.level,
            place: 'Villa Raspadura',
        })),
    };
}

function setShowcaseGroup(
    presets: ReturnType<typeof setShowcasePresets>,
    title = 'Conjuntos · Ajuar de la Diablica Espeja',
): PresetGroup {
    return {
        name: tr(title),
        entries: presets.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            group: 'catalog',
            role: p.role,
            classId: p.classId,
            level: p.level,
            place: 'Villa Raspadura',
        })),
    };
}

function coveragePlace(profile: BalanceProfile, world: PresetWorld): SavePlace {
    if (profile.band.zone && profile.band.territory === 'playable') {
        const pos = pointInZone(world.zones, profile.band.zone.id, world.width, world.depth, world.walkable);
        if (pos)
            return {
                scene: 'overworld',
                dungeon: null,
                floor: null,
                x: pos.x,
                y: pos.y,
                stone: world.home,
                knownStones: [...world.stones],
                timeOfDay: 0.5,
                name: profile.band.label,
            };
    }
    return {
        scene: 'overworld',
        dungeon: null,
        floor: null,
        x: null,
        y: null,
        stone: world.home,
        knownStones: [...world.stones],
        timeOfDay: 0.5,
        name: world.zones.get(world.home)?.name ?? world.home,
    };
}
