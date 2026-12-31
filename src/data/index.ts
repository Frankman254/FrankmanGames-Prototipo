// Punto único de carga de `data/`. Vite reinyecta los JSON al editarlos.
import cameraJson from '../../data/camera.json';
import encounterJson from '../../data/encounter.json';
import enemiesJson from '../../data/enemies.json';
import lightingJson from '../../data/lighting.json';
import loadTestJson from '../../data/loadtest.json';
import playerJson from '../../data/player.json';
import classesJson from '../../data/rpg/classes.json';
import characteristicsJson from '../../data/rpg/characteristics.json';
import rpgEnemiesJson from '../../data/rpg/enemies.json';
import itemsJson from '../../data/rpg/items.json';
import lootJson from '../../data/rpg/loot.json';
import merchantsJson from '../../data/rpg/merchants.json';
import fishingJson from '../../data/rpg/fishing.json';
import professionsJson from '../../data/rpg/professions.json';
import npcsJson from '../../data/rpg/npcs.json';
import questsJson from '../../data/rpg/quests.json';
import petsJson from '../../data/rpg/pets.json';
import energyJson from '../../data/rpg/energy.json';
import spectralJson from '../../data/death.json';
import tacticsJson from '../../data/rpg/tactics.json';
import spoilsJson from '../../data/rpg/spoils.json';
import progressionJson from '../../data/rpg/progression.json';
import setsJson from '../../data/rpg/sets.json';
import spellsJson from '../../data/rpg/spells.json';
import statusesJson from '../../data/rpg/statuses.json';
import zoneJson from '../../data/zone.json';
import weatherJson from '../../data/weather.json';
import zonesJson from '../../data/zones.json';
import saveJson from '../../data/save.json';
import { parseRpgContent, type RpgContent, type RpgRawFiles } from '../rpg/content';
import {
  parseCamera,
  parseEncounter,
  parseEnemies,
  parseLoadTest,
  parsePlayer,
  parseSave,
  parseZone,
  type CameraDef,
  type EncounterDef,
  type EnemiesDef,
  type LoadTestDef,
  type PlayerDef,
  type SaveDef,
  type ZoneDef,
} from './schema';
import { parseLighting } from './worldSchema';
import type { LightingDef } from '../world/dayNight';
import sitesJson from '../../data/sites.json';
import { parseSites, type SitesDef } from './sitesSchema';
import { parseWeather, type WeatherDef } from './weatherSchema';
import { parseZones, type ZonesDef } from './zonesSchema';

export interface GameData {
  camera: CameraDef;
  zone: ZoneDef;
  loadTest: LoadTestDef;
  player: PlayerDef;
  enemies: EnemiesDef;
  encounter: EncounterDef;
  /** Clases, hechizos, estados, objetos, sets, mascotas, botín y fichas de enemigos. */
  rpg: RpgContent;
  /** Zonas con franja de niveles y escalado por nivel (`data/zones.json`). */
  zones: ZonesDef;
  /** Tiempo por zona y noche (`data/weather.json`); sin él no hay tiempo ni noche con efecto. */
  weather?: WeatherDef;
  /** MAPA-SITIOS-01: hitos, cofres con guardia y cofres escondidos (`data/sites.json`). */
  sites?: SitesDef;
  /** Ciclo de luz (`data/lighting.json`); su duración gobierna el reloj de la simulación. */
  lighting: LightingDef;
  /** Guardado: intervalo de autoguardado y copia de seguridad (`data/save.json`). */
  save: SaveDef;
}

/** Los JSON crudos de `data/rpg/` (los tests los copian para probar la validación). */
export function rpgRawFiles(): RpgRawFiles {
  return {
    classes: classesJson,
    characteristics: characteristicsJson,
    spells: spellsJson,
    statuses: statusesJson,
    items: itemsJson,
    sets: setsJson,
    pets: petsJson,
    loot: lootJson,
    enemies: rpgEnemiesJson,
    progression: progressionJson,
    merchants: merchantsJson,
    fishing: fishingJson,
    professions: professionsJson,
    npcs: npcsJson,
    quests: questsJson,
    energy: energyJson,
    spectral: spectralJson,
    tactics: tacticsJson,
    spoils: spoilsJson,
  };
}

export function loadGameData(): GameData {
  const zone = parseZone(zoneJson);
  const enemies = parseEnemies(enemiesJson);
  const rpg = parseRpgContent(rpgRawFiles(), Object.keys(enemies.archetypes));
  const zones = parseZones(zonesJson, enemies.archetypes);
  return {
    camera: parseCamera(cameraJson),
    zone,
    loadTest: parseLoadTest(loadTestJson),
    player: parsePlayer(playerJson),
    enemies,
    encounter: parseEncounter(encounterJson, enemies.archetypes, zone),
    rpg,
    zones,
    sites: parseSites(sitesJson, {
      archetypes: Object.keys(enemies.archetypes),
      tables: Object.keys(rpg.lootTables),
      zones: zones.zones.map((z) => z.id),
    }),
    weather: parseWeather(weatherJson),
    lighting: parseLighting(lightingJson),
    save: parseSave(saveJson),
  };
}
