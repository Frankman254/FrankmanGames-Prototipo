// PASTO-BLOQUES-01: los bloques de pasto de 4 × 4 m de Codex (CDX-GRAMA-01) puestos en cuadrícula.
// Cada bloque es una lista fija de matas (data/grass_blocks.json). Aquí se decide qué bloque va en
// cada cuadro, hacia dónde mira y qué matas sobran (senderos, casas, agua, arena). Cada mata se
// apoya en el terreno: así el bloque sigue el relieve. Puro: sin DOM ni render.
import raw from '../../data/grass_blocks.json';
import type { Vec2 } from '../core/vec2';
import { pathEdgeDistance, type PathDef } from '../sim/paths';
import type { VegetationRing } from './detail';
import { pathsNear } from './groundSplat';
import { fbm } from './noise';
import { pondReach } from './pondShape';
import { biomeAt, isGrassBlock, type BiomeDef, type FlatProp, type VegetationDef } from './scatter';
import { smoothstep, type TerrainDef } from './terrain';

/** Lado de un bloque y de un trozo de dibujo (4 × 4 bloques), en metros. */
export const BLOCK_METERS = 4;
export const TILE_METERS = 16;
/** Matas distintas que trae `grama_matas.glb` (mata_01…06). */
export const TUFT_KINDS = 6;

export type BlockStyle = 'grama_densa' | 'grama_baja' | 'grama_borde';
export const BLOCK_STYLES: readonly BlockStyle[] = ['grama_densa', 'grama_baja', 'grama_borde'];

/** Mata de un bloque: pieza 1–6, x, z, giro y escala. */
type BlockTuft = readonly [kind: number, x: number, z: number, turn: number, scale: number];

interface GrassBlocksDef {
    ring: VegetationRing;
    areas: ReadonlyArray<{ id: string; x: number; y: number; radius: number; fade: number }>;
    /** Bioma → parte del suelo que se cubre (0–1). */
    biomas: Readonly<Record<string, number>>;
    bloques: Readonly<Record<BlockStyle, readonly BlockTuft[]>>;
}

export const GRASS_BLOCKS = raw as unknown as GrassBlocksDef;

/** Mata ya puesta en el mundo. */
export interface GrassTuft {
    kind: number;
    x: number;
    y: number;
    z: number;
    turn: number;
    scale: number;
    tint: number;
    tone: readonly [number, number, number];
}

export interface GrassSite {
    terrain: TerrainDef;
    /** Margen que ya llevan `terrain.pads` alrededor de cada construcción. */
    padMargin: number;
    vegetation: VegetationDef;
    seaLevel: number | null;
    height(x: number, z: number): number;
}

/** 0 fuera de toda área; 1 dentro; entre medias en el borde que se aclara. */
export function areaCover(x: number, z: number, def: GrassBlocksDef = GRASS_BLOCKS): number {
    let best = 0;
    for (const a of def.areas) {
        const inside = a.radius - Math.hypot(x - a.x, z - a.y);
        if (inside > 0) best = Math.max(best, a.fade > 0 ? Math.min(1, inside / a.fade) : 1);
    }
    return best;
}

/** Pasto en un punto: el de las áreas puestas a mano o el de su bioma, lo que cubra más. */
export function grassCover(biomes: readonly BiomeDef[], x: number, z: number): number {
    const area = areaCover(x, z);
    if (area >= 1) return 1;
    return Math.max(area, GRASS_BLOCKS.biomas[biomeAt(biomes, x, z)?.id ?? ''] ?? 0);
}

/** Número estable 0–1 de un punto. */
export function hash(x: number, z: number): number {
    const h = Math.sin(x * 39.3468 + z * 11.135) * 24634.6345;
    return h - Math.floor(h);
}

/** Bloque y cuartos de giro de un cuadro: `borde` junto a un sendero, con su lado abierto hacia él. */
export function blockAt(
    paths: readonly PathDef[],
    seed: number,
    cx: number,
    cz: number,
): { style: BlockStyle; turns: number } {
    const d = pathEdgeDistance(paths, cx, cz);
    if (d < BLOCK_METERS * 0.75) {
        // El lado abierto es +z; se gira hacia donde el sendero queda más cerca.
        const sides: Array<[number, number]> = [
            [0, 1],
            [1, 0],
            [0, -1],
            [-1, 0],
        ];
        let turns = 0;
        let near = Infinity;
        sides.forEach(([dx, dz], i) => {
            const e = pathEdgeDistance(paths, cx + dx * 2, cz + dz * 2);
            if (e < near) {
                near = e;
                turns = i;
            }
        });
        return { style: 'grama_borde', turns };
    }
    const patch = fbm(cx, cz, { scale: 14, octaves: 2, persistence: 0.5 }, seed + 71);
    return { style: patch > 0.46 ? 'grama_densa' : 'grama_baja', turns: Math.floor(hash(cx, cz) * 4) };
}

/** Matas de un bloque giradas y llevadas a su sitio (sin altura ni descartes). */
export function* placeBlock(
    style: BlockStyle,
    cx: number,
    cz: number,
    rotY: number,
): Generator<Omit<GrassTuft, 'y' | 'tint' | 'tone'>> {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    for (const [kind, x, z, turn, scale] of GRASS_BLOCKS.bloques[style])
        yield { kind: kind - 1, x: cx + x * c + z * s, z: cz + z * c - x * s, turn: turn + rotY, scale };
}

const nearRect = (x: number, z: number, p: FlatProp, m: number): boolean =>
    Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.y) < p.d / 2 + m;

/** Bloques puestos a mano en el editor (piezas de `grama_modular`). */
export function handBlocks(props: readonly FlatProp[]): FlatProp[] {
    return props.filter((p) => isGrassBlock(p) && BLOCK_STYLES.includes(p.node as BlockStyle));
}

/** ¿Puede haber matas en el trozo que empieza en (x0, z0)? Barato: evita calcular mar y monte ajeno. */
export function tileHasGrass(
    props: readonly FlatProp[],
    x0: number,
    z0: number,
    biomes: readonly BiomeDef[] = [],
): boolean {
    const half = TILE_METERS / 2;
    for (let dz = 0; dz <= TILE_METERS; dz += half)
        for (let dx = 0; dx <= TILE_METERS; dx += half)
            if ((GRASS_BLOCKS.biomas[biomeAt(biomes, x0 + dx, z0 + dz)?.id ?? ''] ?? 0) > 0) return true;
    const near = (p: Vec2, r: number): boolean =>
        Math.hypot(Math.max(x0 - p.x, 0, p.x - x0 - TILE_METERS), Math.max(z0 - p.y, 0, p.y - z0 - TILE_METERS)) < r;
    return GRASS_BLOCKS.areas.some((a) => near(a, a.radius)) || handBlocks(props).some((p) => near(p, BLOCK_METERS));
}

/** Matas de un trozo de 16 × 16 m. La página del terreno debe estar cargada. */
export function grassTile(site: GrassSite, x0: number, z0: number): GrassTuft[] {
    const { terrain, vegetation: veg, seaLevel } = site;
    const paths = pathsNear(terrain.paths, x0, z0, TILE_METERS, TILE_METERS, BLOCK_METERS * 2);
    const hands = handBlocks(veg.props).filter((p) =>
        nearRect(x0 + TILE_METERS / 2, z0 + TILE_METERS / 2, p, TILE_METERS / 2),
    );
    const props = veg.props.filter(
        (p) => !isGrassBlock(p) && nearRect(x0 + TILE_METERS / 2, z0 + TILE_METERS / 2, p, TILE_METERS),
    );
    const reach = TILE_METERS / 2 + 1;
    const pads = (terrain.pads ?? []).filter(
        (p) =>
            Math.abs(x0 + TILE_METERS / 2 - p.x) < p.hw + reach && Math.abs(z0 + TILE_METERS / 2 - p.y) < p.hd + reach,
    );
    const margin = site.padMargin;
    const out: GrassTuft[] = [];

    const add = (t: Omit<GrassTuft, 'y' | 'tint' | 'tone'>): void => {
        out.push({
            ...t,
            y: site.height(t.x, t.z),
            tint: 0.92 + 0.16 * hash(t.z, t.x),
            tone: biomeAt(veg.biomes, t.x, t.z)?.tone ?? [1, 1, 1],
        });
    };

    for (let cz = z0 + BLOCK_METERS / 2; cz < z0 + TILE_METERS; cz += BLOCK_METERS)
        for (let cx = x0 + BLOCK_METERS / 2; cx < x0 + TILE_METERS; cx += BLOCK_METERS) {
            // El centro puede quedar fuera y el cuadro seguir tocando el área.
            const cover = (x: number, z: number): number => grassCover(veg.biomes, x, z);
            if (cover(cx, cz) === 0 && ![-2, 2].some((a) => [-2, 2].some((b) => cover(cx + a, cz + b) > 0)))
                continue;
            const { style, turns } = blockAt(paths, veg.seed, cx, cz);
            for (const t of placeBlock(style, cx, cz, (turns * Math.PI) / 2)) {
                const roll = hash(t.x, t.z);
                if (roll >= cover(t.x, t.z)) continue;
                // En el sendero, nada; en su orilla, pocas matas.
                const d = pathEdgeDistance(paths, t.x, t.z);
                if (d < 0.5 && roll > smoothstep(-0.1, 0.5, d)) continue;
                if (hands.some((p) => nearRect(t.x, t.z, p, 0))) continue;
                if (props.some((p) => nearRect(t.x, t.z, p, 0.15))) continue;
                // Piso de Piedras, talleres, mazmorras y demás construcciones.
                if (pads.some((p) => Math.abs(t.x - p.x) < p.hw - margin && Math.abs(t.z - p.y) < p.hd - margin))
                    continue;
                if (terrain.ponds.some((p) => pondReach(p, t.x, t.z) < p.radius + p.shore * 0.6 + 0.6)) continue;
                const y = site.height(t.x, t.z);
                // La arena de la playa se queda limpia; el pasto entra poco a poco tierra adentro.
                if (seaLevel !== null && roll >= smoothstep(1.3, 2.6, y - seaLevel)) continue;
                const slope = Math.hypot(site.height(t.x + 0.5, t.z) - y, site.height(t.x, t.z + 0.5) - y) * 2;
                if (slope > 0.9) continue;
                add(t);
            }
        }
    // Los de mano van donde los pusieron, enteros; cada mata cae en el trozo que le toca.
    for (const p of hands)
        for (const t of placeBlock(p.node as BlockStyle, p.x, p.y, (p.rotDeg * Math.PI) / 180))
            if (
                Math.floor(t.x / TILE_METERS) * TILE_METERS === x0 &&
                Math.floor(t.z / TILE_METERS) * TILE_METERS === z0
            )
                add(t);
    return out;
}
