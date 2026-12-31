// Dispersión con semilla de vegetación y rocas, más los props colocados a mano
// (casas, troncos, farolas). Decide también qué bloquea el paso: esos ejemplares
// se convierten en obstáculos para la rejilla de colisión.
//
// Cada tipo tiene su propia secuencia aleatoria y cada candidato gasta siempre
// los mismos números, se acepte o no: mover una casa o quitar un árbol en el
// editor sólo cambia lo que hay alrededor, no el bosque entero. Por eso las
// `exclusions` (ejemplares quitados a mano) siguen apuntando al mismo árbol.
import type { RectObstacle } from '../sim/navGrid';
import { Rng } from '../core/rng';
import type { Vec2 } from '../core/vec2';
import { fbm, type FbmDef } from './noise';
import { type HeightField, type TerrainDef } from './terrain';
import { pathEdgeDistance } from '../sim/paths';
import { URBANIZACION, insideLot, insideStreet } from './urbanizacion';
import { pondReach } from './pondShape';

/** Tamaño de página: el mismo reparto en la parcela y en el mundo (data/terrain.json). */
const SCATTER_PAGE = 128;

export const SCATTER_SHAPES = ['tree', 'bush', 'rock', 'flower', 'grass'] as const;
export type ScatterShape = (typeof SCATTER_SHAPES)[number];
export const PROP_KINDS = ['landmark', 'house', 'log', 'boulder', 'lamp', 'group'] as const;
export type PropKind = (typeof PROP_KINDS)[number];
export const PROP_STYLES = ['default', 'golden'] as const;
export type PropStyle = (typeof PROP_STYLES)[number];

export interface ScatterKindDef {
    shape: ScatterShape;
    /** Ejemplares por 100 m² donde el bosque es máximo. */
    density: number;
    minSpacing: number;
    scale: [number, number];
    /** Radio que bloquea el paso a escala 1 (0 = se atraviesa). */
    blockRadius: number;
    /** Distancia mínima al borde de un camino. */
    pathClearance: number;
    inFlatAreas: boolean;
    /** Peso del ruido de bosque: 1 = sólo en bosque, 0 = uniforme, < 0 = prefiere claros. */
    forest: number;
    /** Amplitud del balanceo de viento (0 = rígido). */
    wind: number;
    /** Rango del multiplicador de color por ejemplar. */
    tint: [number, number];
    /** Piezas de assets/models/vegetacion.glb y su color. */
    pieces: ReadonlyArray<{
        piece: string;
        color: [number, number, number];
        shadow: boolean;
        wind?: number;
        thin?: boolean;
    }>;
}

export type BiomeArea =
    | { type: 'circle'; x: number; y: number; radius: number }
    | { type: 'rect'; x0: number; y0: number; x1: number; y1: number };

/** Lo que crece en cada zona. Las áreas repiten las de data/zones.json (lo comprueba un test). */
export interface BiomeDef {
    id: string;
    /** Multiplica el color del suelo. */
    tint: [number, number, number];
    /** Multiplica el color de hierba y matas. */
    tone: [number, number, number];
    /** Densidad de cada tipo aquí; lo que no aparece no crece. */
    weights: Record<string, number>;
    areas: readonly BiomeArea[];
}

function inArea(a: BiomeArea, x: number, z: number): boolean {
    if (a.type === 'circle') return Math.hypot(x - a.x, z - a.y) <= a.radius;
    return x >= a.x0 && x <= a.x1 && z >= a.y0 && z <= a.y1;
}

/** Bioma en un punto: el primero de la lista que lo contiene, o el último. */
export function biomeAt(biomes: readonly BiomeDef[], x: number, z: number): BiomeDef | undefined {
    return biomes.find((b) => b.areas.some((a) => inArea(a, x, z))) ?? biomes[biomes.length - 1];
}

/** Color del suelo con las fronteras difuminadas. */
export function groundTintAt(biomes: readonly BiomeDef[], x: number, z: number): [number, number, number] {
    const out: [number, number, number] = [0, 0, 0];
    const R = 9;
    const samples = [
        [0, 0],
        [R, 0],
        [-R, 0],
        [0, R],
        [0, -R],
        [R * 0.7, R * 0.7],
        [-R * 0.7, R * 0.7],
        [R * 0.7, -R * 0.7],
        [-R * 0.7, -R * 0.7],
    ] as const;
    for (const [dx, dz] of samples) {
        const t = biomeAt(biomes, x + dx, z + dz)?.tint ?? [1, 1, 1];
        out[0] += t[0] / samples.length;
        out[1] += t[1] / samples.length;
        out[2] += t[2] / samples.length;
    }
    return out;
}

/** Caja sólida dentro de un prop, en metros relativos a su centro y sin girar. */
export interface PropSolid {
    x: number;
    y: number;
    w: number;
    d: number;
}

/** PASTO-BLOQUES-01: modelo de los bloques de pasto; se pisan y siguen el terreno (src/world/grassBlocks.ts). */
export const GRASS_BLOCK_MODEL = 'grama_modular';

export function isGrassBlock(p: { model?: string }): boolean {
    return p.model === GRASS_BLOCK_MODEL;
}

/** Rectángulos que bloquean el paso de un prop: sus `solids` girados, o la huella entera. */
export function propObstacles(p: {
    model?: string;
    x: number;
    y: number;
    w: number;
    d: number;
    rotDeg: number;
    solids?: readonly PropSolid[];
}): RectObstacle[] {
    if (isGrassBlock(p)) return [];
    if (!p.solids || p.solids.length === 0) return [{ x: p.x, y: p.y, w: p.w, d: p.d }];
    const rad = (p.rotDeg * Math.PI) / 180;
    const cos = Math.round(Math.cos(rad));
    const sin = Math.round(Math.sin(rad));
    const quarter = Math.round(Math.abs(p.rotDeg) / 90) % 2 === 1;
    return p.solids.map((s) => ({
        x: p.x + s.x * cos + s.y * sin,
        y: p.y - s.x * sin + s.y * cos,
        w: quarter ? s.d : s.w,
        d: quarter ? s.w : s.d,
    }));
}

export interface PropDef {
    kind: PropKind;
    /** `landmark`: archivo de assets/models/, sin extensión. */
    model?: string;
    /** Nodo concreto dentro de un catálogo GLB (rocas y troncos variados). */
    node?: string;
    /** Acabado visual reutilizable; `golden` es la prueba PBR del banco. */
    style?: PropStyle;
    /** Tamaño del modelo (1 = el del archivo); la huella `w`/`d` va aparte. Sólo `landmark`. */
    scale?: number;
    x: number;
    y: number;
    /** Huella en X y Z del mundo (el rectángulo que bloquea). */
    w: number;
    d: number;
    rotDeg: number;
    /**
     * CDX-BLENDER-02: cajas que bloquean, relativas al centro y sin girar. Sin ellas bloquea
     * toda la huella; con ellas la huella sólo aparta plantas y aplana el suelo, y se camina
     * por dentro (la Piedra Pintada: piso libre, pilares y altar sólidos).
     */
    solids?: PropSolid[];
    /**
     * `group` (editor): piezas fusionadas en un solo objeto. `x/y/w/d` son la caja
     * que las envuelve y `parts` guarda las hijas en coordenadas locales (relativas
     * al centro, sin girar). El mundo nunca dibuja el grupo: dibuja las hijas ya
     * colocadas, que `flattenProps` saca de aquí.
     */
    parts?: PropDef[];
}

/**
 * Props tal como los consume el mundo: los grupos se deshacen en sus piezas con
 * la posición y el giro llevados al mundo. El orden se conserva. Después de
 * aplanar ya no queda ningún `group`, así que el tipo lo refleja.
 */
export type FlatProp = Omit<PropDef, 'kind' | 'parts'> & { kind: Exclude<PropKind, 'group'> };

export function flattenProps(props: readonly PropDef[]): FlatProp[] {
    const out: FlatProp[] = [];
    for (const p of props) {
        if (p.kind !== 'group' || !p.parts || p.parts.length === 0) {
            out.push(p as FlatProp);
            continue;
        }
        const rad = (p.rotDeg * Math.PI) / 180;
        const cos = Math.round(Math.cos(rad));
        const sin = Math.round(Math.sin(rad));
        // La caja de cada pieza se intercambia con el grupo: w/d guardan la caja
        // alineada a los ejes, igual que en un prop suelto al girarlo.
        const quarter = ((Math.abs(p.rotDeg) / 90) % 2) as 0 | 1;
        for (const q of p.parts) {
            out.push({
                kind: q.kind as Exclude<PropKind, 'group'>,
                ...(q.model === undefined ? {} : { model: q.model }),
                ...(q.node === undefined ? {} : { node: q.node }),
                ...(q.solids === undefined ? {} : { solids: q.solids }),
                ...(q.scale === undefined ? {} : { scale: q.scale }),
                style: q.style ?? 'default',
                x: p.x + q.x * cos + q.y * sin,
                y: p.y - q.x * sin + q.y * cos,
                w: quarter ? q.d : q.w,
                d: quarter ? q.w : q.d,
                rotDeg: (((q.rotDeg + p.rotDeg) % 360) + 360) % 360,
            });
        }
    }
    return out;
}

/** Árbol, roca o arbusto colocado a mano en el editor (un tipo de `kinds`). */
export interface PlacementDef {
    kind: string;
    x: number;
    y: number;
    scale: number;
    rotDeg: number;
}

/** Ejemplar generado que se quitó a mano: tipo y posición (redondeada a 2 decimales). */
export interface ExclusionDef {
    kind: string;
    x: number;
    y: number;
}

/** Tolerancia (m) al buscar el ejemplar de una exclusión. */
export const EXCLUSION_TOLERANCE = 0.05;

export interface VegetationDef {
    biomes: readonly BiomeDef[];
    seed: number;
    chunkMeters: number;
    clearRadiusAroundStart: number;
    /**
     * ISLA-01: holgura de los árboles (m). `structures`: fuera de la plataforma de cada
     * estructura (`terrain.pads`, que ya lleva su margen) al menos esto; `paths`: lo mínimo al
     * borde de un camino, aunque el tipo pida menos. Ninguna planta que no sea hierba o flor
     * crece sobre una plataforma.
     */
    /** `ponds`: copa que se suma al `clear` de un estanque para los árboles (PN1-22). */
    treeClearance: { structures: number; paths: number; ponds: number };
    forestNoise: FbmDef;
    wind: { speed: number; strength: number };
    kinds: Record<string, ScatterKindDef>;
    /** Ya aplanados por `parseVegetation`: ningún grupo llega al mundo. */
    props: FlatProp[];
    placements: PlacementDef[];
    exclusions: ExclusionDef[];
}

export interface ScatterInstance {
    x: number;
    z: number;
    /** Altura del suelo en (x, z). */
    y: number;
    scale: number;
    rotY: number;
    tint: number;
    /** Índice en `placements` si se colocó a mano (si no, es generado). */
    placement?: number;
    /** Color de la zona, solo en hierba y matas. */
    tone?: readonly [number, number, number];
}

export interface Scatter {
    /** Ejemplares por id de tipo (clave de `kinds`). */
    byKind: Map<string, ScatterInstance[]>;
    /** Obstáculos de colisión: troncos, rocas y props a mano. */
    obstacles: RectObstacle[];
}

/** Cuadrícula de cubos para comprobar separación entre ejemplares que bloquean. */
class Occupancy {
    private readonly cells = new Map<number, Array<{ x: number; z: number; r: number }>>();
    constructor(private readonly size: number) {}

    private key(cx: number, cz: number): number {
        return cx * 100003 + cz;
    }

    add(x: number, z: number, r: number): void {
        const k = this.key(Math.floor(x / this.size), Math.floor(z / this.size));
        let list = this.cells.get(k);
        if (!list) this.cells.set(k, (list = []));
        list.push({ x, z, r });
    }

    free(x: number, z: number, r: number, gap: number): boolean {
        const cx = Math.floor(x / this.size);
        const cz = Math.floor(z / this.size);
        for (let dz = -1; dz <= 1; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
                const list = this.cells.get(this.key(cx + dx, cz + dz));
                if (!list) continue;
                for (const o of list) if (Math.hypot(o.x - x, o.z - z) < o.r + r + gap) return false;
            }
        }
        return true;
    }
}

function insideRect(p: Vec2, r: PropDef, margin: number): boolean {
    return Math.abs(p.x - r.x) < r.w / 2 + margin && Math.abs(p.y - r.y) < r.d / 2 + margin;
}

/** Semilla de un tipo: la de la vegetación mezclada con su id (FNV-1a). */
function kindSeed(seed: number, id: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
    return (h ^ seed) >>> 0;
}

/** Semilla de un tipo en una página: cada página sale igual en cualquier orden. */
function pageSeed(seed: number, id: string, x0: number, z0: number): number {
    return Math.imul(kindSeed(seed, id) ^ Math.imul(x0 | 0, 73856093), 1) ^ Math.imul(z0 | 0, 19349663);
}

/**
 * Parcela original, página a página.
 * `onlyKinds`: genera sólo esos tipos (el editor regenera los que bloquean sin
 * la hierba). Los que bloquean no dependen de los que no, así que salen iguales.
 */
export function scatterVegetation(
    veg: VegetationDef,
    terrain: TerrainDef & { playerStart: Vec2 },
    hf: HeightField,
    onlyKinds?: ReadonlySet<string>,
    pageMeters = SCATTER_PAGE,
): Scatter {
    const byKind = new Map<string, ScatterInstance[]>();
    const obstacles: RectObstacle[] = veg.props.flatMap(propObstacles);
    for (let z0 = 0; z0 < terrain.depth; z0 += pageMeters) {
        for (let x0 = 0; x0 < terrain.width; x0 += pageMeters) {
            const s = scatterRegion(veg, terrain, hf, x0, z0, pageMeters, null, onlyKinds);
            for (const [id, list] of s.byKind) {
                const all = byKind.get(id);
                if (all) all.push(...list);
                else byKind.set(id, [...list]);
            }
            obstacles.push(...s.obstacles);
        }
    }
    return { byKind, obstacles };
}

/**
 * Plantas de un cuadrado. Los props no se devuelven como obstáculos, pero sí apartan a las
 * plantas. `dryAbove`: por debajo de esa altura (mar) no crece nada.
 */
export function scatterRegion(
    veg: VegetationDef,
    terrain: TerrainDef & { playerStart?: Vec2 },
    hf: HeightField,
    x0: number,
    z0: number,
    size: number,
    dryAbove: number | null,
    onlyKinds?: ReadonlySet<string>,
): Scatter {
    const byKind = new Map<string, ScatterInstance[]>();
    const obstacles: RectObstacle[] = [];
    // Los que bloquean comparten separación entre tipos (ningún árbol dentro de una roca).
    const occ = new Occupancy(4);
    for (const p of veg.props) if (!isGrassBlock(p)) occ.add(p.x, p.y, Math.hypot(p.w, p.d) / 2);
    const margin = dryAbove === null ? 2 : 0; // la parcela sola no planta en su borde exterior
    const excluded = (id: string, x: number, z: number): boolean =>
        veg.exclusions.some(
            (e) => e.kind === id && Math.abs(e.x - x) < EXCLUSION_TOLERANCE && Math.abs(e.y - z) < EXCLUSION_TOLERANCE,
        );
    const start = terrain.playerStart;
    // ISLA-01: plataformas de las estructuras cerca de este cuadrado (con la holgura de los árboles).
    const reach = veg.treeClearance.structures;
    const pads = (terrain.pads ?? []).filter(
        (p) =>
            p.x + p.hw + reach >= x0 && p.x - p.hw - reach <= x0 + size &&
            p.y + p.hd + reach >= z0 && p.y - p.hd - reach <= z0 + size,
    );
    const onPad = (x: number, z: number, m: number): boolean =>
        pads.some((p) => Math.abs(x - p.x) < p.hw + m && Math.abs(z - p.y) < p.hd + m);

    // Primero los que bloquean, para que la vegetación pequeña se coloque alrededor.
    const ordered = Object.entries(veg.kinds).sort((a, b) => b[1].blockRadius - a[1].blockRadius);
    for (const [id, k] of ordered) {
        if (onlyKinds && !onlyKinds.has(id)) continue;
        const rng = new Rng(pageSeed(veg.seed, id, x0, z0));
        const list: ScatterInstance[] = [];
        const cell = k.minSpacing;
        const pPerCell = (k.density / 100) * cell * cell;
        for (let oz = 0; oz < size; oz += cell) {
            for (let ox = 0; ox < size; ox += cell) {
                // Seis números por candidato siempre, aunque se descarte.
                const x = x0 + ox + rng.next() * cell;
                const z = z0 + oz + rng.next() * cell;
                const roll = rng.next();
                const scale = k.scale[0] + (k.scale[1] - k.scale[0]) * rng.next();
                const rotY = rng.next() * Math.PI * 2;
                const tint = k.tint[0] + (k.tint[1] - k.tint[0]) * rng.next();
                const forest = fbm(x, z, veg.forestNoise, veg.seed);
                // Bosque: probabilidad modulada hacia las zonas de ruido alto (o bajo si forest < 0).
                const f = Math.abs(k.forest);
                const bias = k.forest >= 0 ? forest : 1 - forest;
                const density = 1 - f + f * Math.min(1, Math.max(0, (bias - 0.35) * 3));
                const biome = biomeAt(veg.biomes, x, z);
                if (roll >= pPerCell * density * (biome?.weights[id] ?? 0)) continue;
                if (x >= x0 + size || z >= z0 + size) continue;
                if (
                    margin > 0 &&
                    (x < margin || z < margin || x > terrain.width - margin || z > terrain.depth - margin)
                )
                    continue;
                const tree = k.shape === 'tree';
                const pathMin = tree ? Math.max(k.pathClearance, veg.treeClearance.paths) : k.pathClearance;
                if (pathEdgeDistance(terrain.paths, x, z) < pathMin) continue;
                if (k.shape !== 'grass' && k.shape !== 'flower' && onPad(x, z, tree ? reach : 0)) continue;
                if (!k.inFlatAreas && terrain.flatAreas.some((a) => Math.hypot(x - a.x, z - a.y) < a.radius + 2))
                    continue;
                if (start && Math.hypot(x - start.x, z - start.y) < veg.clearRadiusAroundStart) continue;
                // Los árboles cuentan además su copa: el tronco fuera de `clear` no basta si la copa
                // cubre la orilla donde se lanza (PN1-22, aviso de Oficios en el estanque de Iguanera).
                const crown = tree ? veg.treeClearance.ponds : 0;
                if (terrain.ponds.some((p) => pondReach(p, x, z) < p.radius + (p.clear ?? p.shore + 1) + crown)) continue;
                if (veg.props.some((p) => insideRect({ x, y: z }, p, 0.8) && (k.shape === 'grass' || !isGrassBlock(p)))) continue;
                // CLA-CASA2: en los lotes de la urbanización sólo hierba; en la calle, nada.
                // Árboles y arbustos más lejos, para que la copa no tape la calzada ni el lote.
                const copa = k.shape === 'grass' ? 0 : 3;
                if (insideStreet(x, z, URBANIZACION, 1 + copa)) continue;
                if (k.shape !== 'grass' && insideLot(x, z, URBANIZACION, 0.5 + copa)) continue;
                const y = hf.sample(x, z);
                if (dryAbove !== null && y < dryAbove + 0.6) continue;
                const r = k.blockRadius * scale;
                if (r > 0 && !occ.free(x, z, r, 0.6)) continue;
                // Un ejemplar quitado a mano sigue ocupando su sitio: los vecinos no cambian.
                if (r > 0) occ.add(x, z, r);
                if (excluded(id, x, z)) continue;
                if (r > 0) obstacles.push({ x, y: z, w: 2 * r, d: 2 * r, round: true });
                const toned = k.shape === 'grass' || k.shape === 'bush';
                list.push({ x, z, y, scale, rotY, tint, ...(toned && biome ? { tone: biome.tone } : {}) });
            }
        }
        byKind.set(id, list);
    }
    // Los colocados a mano van aparte: no empujan a los generados.
    veg.placements.forEach((p, i) => {
        if (p.x < x0 || p.y < z0 || p.x >= x0 + size || p.y >= z0 + size) return;
        const k = veg.kinds[p.kind];
        const list = byKind.get(p.kind);
        if (!k || !list) return;
        const r = k.blockRadius * p.scale;
        if (r > 0) obstacles.push({ x: p.x, y: p.y, w: 2 * r, d: 2 * r, round: true });
        list.push({
            x: p.x,
            z: p.y,
            y: hf.sample(p.x, p.y),
            scale: p.scale,
            rotY: (p.rotDeg * Math.PI) / 180,
            tint: 1,
            placement: i,
        });
    });
    return { byKind, obstacles };
}
