import type { LevelColorDef } from '../../data/zonesSchema';
import { tr, trf } from '../../i18n';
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
    /** Arquetipo, para su nombre (MAPA-02). */
    def?: { id: string };
    /** Guardián de piso, o jefe con fases: lleva la calavera. */
    guardian?: boolean;
    bossPhaseIndex?: number;
}

export function mapEnemyMarkers(
    enemies: readonly MapEnemyMarkerInput[],
    playerLevel: number,
    colors: readonly LevelColorDef[],
    names?: Readonly<Record<string, { name: string } | undefined>>,
): Array<{ x: number; y: number; color: string; name?: string; level?: number; boss?: true }> {
    return enemies
        .filter((e) => e.state !== 'dead')
        .map((e) => {
            const mark = {
                x: e.pos.x,
                y: e.pos.y,
                color: levelColor(e.level - playerLevel, colors),
                ...(e.guardian || e.bossPhaseIndex !== undefined ? { boss: true as const } : {}),
            };
            const name = e.def && names?.[e.def.id]?.name;
            return name ? { ...mark, name, level: e.level } : mark;
        });
}

/** MAPA-02: lo que la tarjeta de una boca de mazmorra cuenta de ella. */
export interface DungeonFacts {
    name: string;
    entrance: { x: number; y: number };
    floors: readonly { levelMin: number; levelMax: number }[];
    key?: { hint: string } | null;
}

/** Niveles, pisos y de dónde sale la llave de la mazmorra. */
export function dungeonFacts(d: DungeonFacts): { detail: string; note?: string } {
    const min = Math.min(...d.floors.map((f) => f.levelMin));
    const max = Math.max(...d.floors.map((f) => f.levelMax));
    const detail = trf(d.floors.length === 1 ? 'Niveles {min}–{max} · 1 piso' : 'Niveles {min}–{max} · {pisos} pisos', {
        min,
        max,
        pisos: d.floors.length,
    });
    return d.key?.hint ? { detail, note: `${tr('Pide llave.')} ${tr(d.key.hint)}` } : { detail };
}

/** UI-PUL-01: las Piedras Pintadas llegan al mapa con su nombre en el idioma del jugador. */
export function mapStones(stones: readonly MapStone[]): MapStone[] {
    return stones.map((s) => ({ ...s, name: tr(s.name) }));
}
