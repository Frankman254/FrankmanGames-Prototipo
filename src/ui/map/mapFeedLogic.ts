import type { LevelColorDef } from '../../data/zonesSchema';
import { tr } from '../../i18n';
import { levelColor } from '../../sim/zones';
import type { MapLandmark, MapStone } from './mapState';

/**
 * MAPA-MAZ-01: una marca en la boca de cada mazmorra del registro (`loadDungeons`), con su nombre en
 * el idioma de ahora. Conocidas desde el principio: la niebla no las esconde.
 */
export function dungeonLandmarks(
    dungeons: Readonly<Record<string, { name: string; mapa?: string | null; entrance: { x: number; y: number } }>>,
): MapLandmark[] {
    // Las de un mapa aparte (Navidad) no están en el mundo: su boca no tiene marca en él.
    return Object.values(dungeons)
        .filter((d) => !d.mapa)
        .map((d) => ({
            kind: 'dungeon',
            x: d.entrance.x,
            y: d.entrance.y,
            name: tr(d.name),
            known: true,
        }));
}

export interface MapEnemyMarkerInput {
    pos: { x: number; y: number };
    level: number;
    state: string;
}

export function mapEnemyMarkers(
    enemies: readonly MapEnemyMarkerInput[],
    playerLevel: number,
    colors: readonly LevelColorDef[],
): Array<{ x: number; y: number; color: string }> {
    return enemies
        .filter((e) => e.state !== 'dead')
        .map((e) => ({ x: e.pos.x, y: e.pos.y, color: levelColor(e.level - playerLevel, colors) }));
}

/** UI-PUL-01: las Piedras Pintadas llegan al mapa con su nombre en el idioma del jugador. */
export function mapStones(stones: readonly MapStone[]): MapStone[] {
    return stones.map((s) => ({ ...s, name: tr(s.name) }));
}
