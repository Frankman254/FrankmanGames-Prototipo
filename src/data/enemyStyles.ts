// HZ-ENE-01: estilo visual de los hechizos de cada criatura (data/enemy-styles.json). Solo aspecto:
// el área, el daño y los tiempos son los del ataque.
import json from '../../data/enemy-styles.json';
import { AIR_PATTERNS, type AirPattern } from './spellFxTypes';
import { Reader } from './validate';

export const ENEMY_STYLES = ['sello', 'emisor', 'suelo', 'cielo'] as const;
export type EnemyStyle = (typeof ENEMY_STYLES)[number];

/** Dibujos de un elemento: `tall` brota del suelo, `mote` flota, `shot` y `sky` caen. */
export interface ElementKit {
    tall: AirPattern;
    symbol: AirPattern;
    mote: AirPattern;
    shot: AirPattern;
    sky: AirPattern;
    width: number;
    height: number;
}

export interface EnemyStyleData {
    kits: Record<string, ElementKit>;
    creatures: Record<string, EnemyStyle[]>;
}

export function parseEnemyStyles(raw: unknown): EnemyStyleData {
    const root = new Reader('enemy-styles.json');
    const o = root.obj(raw);
    const kits: Record<string, ElementKit> = {};
    for (const [id, v] of Object.entries(root.child('kits').obj(o['kits']))) {
        const r = root.child('kits').child(id);
        const k = r.obj(v);
        const pat = (key: string): AirPattern => r.str(k, key, AIR_PATTERNS) as AirPattern;
        kits[id] = {
            tall: pat('tall'),
            symbol: pat('symbol'),
            mote: pat('mote'),
            shot: pat('shot'),
            sky: pat('sky'),
            width: r.num(k, 'width', { min: 0.1, max: 2 }),
            height: r.num(k, 'height', { min: 0.1, max: 4 }),
        };
    }
    const creatures: Record<string, EnemyStyle[]> = {};
    const c = root.child('creatures');
    for (const [id, v] of Object.entries(c.obj(o['creatures']))) {
        const list = Array.isArray(v) ? v : [];
        if (!list.length || list.some((s) => !(ENEMY_STYLES as readonly unknown[]).includes(s)))
            throw new Error(`enemy-styles.json: «${id}» necesita uno o más de ${ENEMY_STYLES.join(', ')}`);
        creatures[id] = list as EnemyStyle[];
    }
    return { kits, creatures };
}

export const loadEnemyStyles = (): EnemyStyleData => parseEnemyStyles(json);

/** Estilo del hechizo `spell` (su puesto en la lista) de una criatura. */
export function styleOf(d: EnemyStyleData, creature: string, spell: number): EnemyStyle {
    const list = d.creatures[creature] ?? ['sello'];
    return list[Math.max(0, spell) % list.length]!;
}
