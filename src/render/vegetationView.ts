// Vegetación con las piezas de Blender (scripts/blender/vegetacion.py). Cada tipo se dibuja
// con thin instances repartidas en trozos de medio `chunkMeters`. Según la distancia al jugador
// un trozo se dibuja entero, aclarado o nada (data/detail.json); los que se ven se juntan en una
// sola malla por especie, porte y pieza (`plantStand.ts`). El viento las mueve en el
// shader (WindPlugin).
import {
    Color3,
    StandardMaterial,
    type AbstractMesh,
    type Mesh,
    type Scene,
    type ShadowGenerator,
} from '@babylonjs/core';
import type { Vec2 } from '../core/vec2';
import { ringFraction, type DetailDef, type VegetationRing } from '../world/detail';
import type { Overworld } from '../world/overworld';
import { INSTANCE_STRIDE, pageKey, type PageData } from '../world/pages';
import type { PropDef, ScatterInstance, ScatterKindDef } from '../world/scatter';
import { atlasToShape } from '../world/pageContext';
import { terrainHeight } from '../world/terrain';
import { OcclusionPlugin } from './occlusion';
import { GRASS_CLUMPS, mergeTufts } from './grassTufts';
import { PlantStand, SHADOW_REACH, spread, type PlantGroup } from './plantStand';
import { hasStaticPiece, registerStaticPiece, staticGeometry, staticMesh, staticTexture } from './staticModels';
import { repeatTexture } from './repeatMaterials';
import { barkDiffuse, BARK_FOR_KIND } from './repeatTextures';
import { WindPlugin, windFlexFor, type WindFlex } from './windPlugin';

export interface LampPost {
    x: number;
    y: number;
    z: number;
}

export interface VegetationView {
    /** Mallas que proyectan sombra del sol. */
    casters: AbstractMesh[];
    /** Posición de la luz de cada farola (para el paso de luz y atmósfera). */
    lamps: LampPost[];
    /** Cajas sólidas de los props (casas, rocas grandes) para la cámara. */
    solids: Array<{ x: number; z: number; hw: number; hd: number; top: number }>;
    /** Material del farol: la luz del día/noche ajusta su emisión. */
    lanternMaterial: StandardMaterial;
    /** Todas las mallas (trozos de thin instances y props): se ocultan en interiores. */
    meshes: AbstractMesh[];
    /** Mallas dibujables (trozos de thin instances y props) para estadísticas. */
    readonly meshCount: number;
    readonly instanceCount: number;
    /** Mallas por crear de las páginas recién llegadas. */
    readonly pendingBuilds: number;
    /** Quien recibe las mallas que proyectan sombra, que ahora van y vienen. */
    bindShadows(host: ShadowHost): void;
    update(frameSeconds: number, playerX: number, playerZ: number): void;
    /** Escala las distancias de detalle (opción de visión). */
    setRange(scale: number): void;
    /** Ejemplares que se dibujan ahora mismo. */
    readonly drawnInstances: number;
    /** Visibilidad de escena; la densidad no puede reactivar el exterior dentro de una mazmorra. */
    setVisible(visible: boolean): void;
    /** Fracción (0–1) de la vegetación decorativa (hierba, flores, arbustos) que se dibuja. */
    setDensity(fraction: number): void;
    /** Modo edición: rehace las cajas sólidas y las luces de los props puestos a mano. */
    refreshProps(): void;
}

/** Estado puro de un trozo decorativo según densidad y visibilidad de escena. */
export function vegetationChunkState(
    total: number,
    fraction: number,
    outdoorVisible: boolean,
): { count: number; enabled: boolean } {
    const f = Math.min(1, Math.max(0, fraction));
    const count = Math.round(total * f);
    return { count, enabled: outdoorVisible && count > 0 };
}

function material(
    scene: Scene,
    name: string,
    rgb: [number, number, number],
    wind: number,
    flex?: WindFlex,
): StandardMaterial {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = new Color3(...rgb);
    m.specularColor = new Color3(0.03, 0.03, 0.03);
    m.maxSimultaneousLights = 6;
    if (wind > 0) new WindPlugin(m, wind, flex);
    m.freeze();
    return m;
}

/** Pasto de Codex: color por vértice, hoja a dos caras y viento de hierba. */
export function grassMaterial(scene: Scene, name: string, wind: number): StandardMaterial {
    const m = material(scene, name, [1, 1, 1], wind);
    m.backFaceCulling = false;
    m.twoSidedLighting = true;
    return m;
}

/** Material que se recorta alrededor de los personajes cuando los tapa (árboles, rocas, casas). */
function occluding(m: StandardMaterial): StandardMaterial {
    new OcclusionPlugin(m);
    m.freeze();
    return m;
}

interface ShapeParts {
    parts: Array<{ mesh: Mesh; castShadow: boolean }>;
}

// CDX-VEG-02: árboles de Codex en arboles_costa.glb, todos con copa de hojas planas a dos caras.
const BLADE_CROWNS = new Set([
    'arbol_panama',
    'indio_desnudo',
    'palma',
    'mangle',
    'guacimo',
    'ceiba',
    'uvero',
    'almendro_playa',
    'palma_real',
    'palma_abanico',
]);
/**
 * PN1-22: el segundo lote de Codex (CDX-VEG-02) en vegetacion_codex.glb, con los tres portes.
 * Sustituye las piezas genéricas de vegetacion.glb.
 */
const CODEX_FLORA = ['roble', 'cipres', 'platano', 'cafeto', 'cana', 'arbusto', 'flor', 'cuipo', 'heliconia'];
const DETAILED_TREES = new Set(['corotu', 'guayacan', ...BLADE_CROWNS, ...CODEX_FLORA]);
/** Piezas con corteza propia además de los troncos: el tallo del plátano. */
const BARK_PIECES = /_(tronco|raices)$|^v_platano_tallo$/;
/** Corteza propia cuando el modelo no se llama como el tipo: la palma del dispersor es el cocotero. */
const BARK_NAME: Readonly<Record<string, string>> = { palma: 'cocotero' };
/** CDX-GRAMA-01: la hierba reparte sus ejemplares entre las macollas de `grassTufts.ts`. */
const CLUMPS = Object.keys(GRASS_CLUMPS);
const TREE_SIZES = ['_detalle', '_pequeno', '_grande'] as const;

function buildShapes(scene: Scene, id: string, kind: ScatterKindDef): ShapeParts[] {
    const solid = kind.shape === 'tree' || kind.shape === 'rock';
    const detailed = DETAILED_TREES.has(id);
    const grassKind = kind.pieces.some((p) => p.piece === 'v_hierba');
    if (grassKind)
        for (const name of CLUMPS)
            if (!hasStaticPiece(name)) registerStaticPiece(name, mergeTufts(GRASS_CLUMPS[name]!, staticGeometry));
    const parts = kind.pieces.map((p) => {
        const grass = p.piece === 'v_hierba';
        // TEX-INT-01: corteza de CDX-TEX-01 en los troncos que no tienen la suya.
        const bark = !detailed && /_(tronco|raices)$/.test(p.piece) ? BARK_FOR_KIND[id] : undefined;
        const rgb =
            detailed || grass ? ([1, 1, 1] as [number, number, number]) : bark ? barkDiffuse(p.color, bark) : p.color;
        const m = material(
            scene,
            `${id}:${p.piece}:mat`,
            rgb,
            p.wind ?? kind.wind,
            windFlexFor(kind.shape, id, p.piece),
        );
        if (bark) m.diffuseTexture = repeatTexture(scene, bark);
        if (detailed && BARK_PIECES.test(p.piece)) {
            const barkName = BARK_NAME[id] ?? id;
            m.diffuseTexture = staticTexture(scene, `${barkName}_corteza`);
            const normal = staticTexture(scene, `${barkName}_corteza_normal`);
            normal.gammaSpace = false;
            normal.level = 0.78;
            m.bumpTexture = normal;
            m.invertNormalMapY = true;
        }
        const twoSided = !!p.thin || (BLADE_CROWNS.has(id) && p.piece.endsWith('_copa'));
        m.backFaceCulling = !twoSided;
        m.twoSidedLighting = twoSided;
        return { p, piece: p.piece, material: solid ? occluding(m) : m };
    });
    if (grassKind)
        return CLUMPS.map((name) => ({
            parts: parts.map(({ p, material }) => {
                const mesh = staticMesh(scene, name, `${id}:${name}`);
                mesh.material = material;
                mesh.isPickable = false;
                mesh.setEnabled(false);
                return { mesh, castShadow: p.shadow };
            }),
        }));
    return (detailed ? TREE_SIZES : ['']).map((size) => ({
        parts: parts.map(({ p, piece, material }) => {
            const mesh = staticMesh(scene, piece + size, `${id}:${p.piece}${size === '_detalle' ? '' : size}`);
            mesh.material = material;
            mesh.isPickable = false;
            mesh.setEnabled(false);
            return { mesh, castShadow: p.shadow };
        }),
    }));
}

/** El porte es estable por posición. Los hitos conservan la malla mediana escalada a mano. */
function treeSizeIndex(item: ScatterInstance): number {
    if (item.scale >= 2) return 0;
    const sample = spread(item);
    if (sample < 0.27) return 1;
    return sample < 0.44 ? 2 : 0;
}

/** Reparte las instancias en trozos de `chunk` metros. */
function groupByChunk(items: readonly ScatterInstance[], chunk: number): ScatterInstance[][] {
    const groups = new Map<string, ScatterInstance[]>();
    for (const it of items) {
        const key = `${Math.floor(it.x / chunk)}_${Math.floor(it.z / chunk)}`;
        let g = groups.get(key);
        if (!g) groups.set(key, (g = []));
        g.push(it);
    }
    return [...groups.values()];
}

function unpack(data: Float32Array): ScatterInstance[] {
    const out: ScatterInstance[] = [];
    for (let i = 0; i < data.length; i += INSTANCE_STRIDE) {
        out.push({
            x: data[i]!,
            y: data[i + 1]!,
            z: data[i + 2]!,
            scale: data[i + 3]!,
            rotY: data[i + 4]!,
            tint: data[i + 5]!,
            tone: [data[i + 6]!, data[i + 7]!, data[i + 8]!],
        });
    }
    return out;
}

/** Reparte la hierba entre macollas. Otra mezcla que `spread`: la suya ordena el aclarado por distancia. */
function clumpSample(it: ScatterInstance): number {
    const h = Math.sin(it.x * 39.3468 + it.z * 11.135) * 24634.6345;
    return h - Math.floor(h);
}

type Ground = { sample(x: number, z: number): number };

/** Altura mínima del terreno bajo una huella (para que nada flote en pendiente). */
function groundUnder(hf: Ground, p: Vec2, w: number, d: number): number {
    let lo = Infinity;
    for (const fx of [-0.5, 0, 0.5])
        for (const fz of [-0.5, 0, 0.5]) lo = Math.min(lo, hf.sample(p.x + fx * w, p.y + fz * d));
    return lo;
}

function buildProps(
    scene: Scene,
    props: readonly PropDef[],
    hf: Ground,
): { meshes: Mesh[]; lamps: LampPost[]; lanternMaterial: StandardMaterial; solids: VegetationView['solids'] } {
    const solids: VegetationView['solids'] = [];
    const lamps: LampPost[] = [];
    props.forEach((p) => {
        if (p.kind === 'landmark') return; // lo dibuja LandmarkView
        const g = groundUnder(hf, p, p.w, p.d);
        if (p.kind === 'house') {
            // El modelo lo pone LandmarkView; aquí queda la caja sólida para la cámara.
            const wallH = 2.8 + (hf.sample(p.x, p.y) - g);
            solids.push({ x: p.x, z: p.y, hw: p.w / 2 + 0.3, hd: p.d / 2 + 0.3, top: g + wallH + 1.9 });
        } else if (p.kind === 'log') {
            // El catálogo `naturaleza_suelo.glb` lo dibuja LandmarkView; aquí sólo
            // conservamos su volumen para cámara y navegación.
            solids.push({ x: p.x, z: p.y, hw: p.w / 2, hd: p.d / 2, top: g + Math.min(p.w, p.d) * 0.8 });
        } else if (p.kind === 'boulder') {
            solids.push({ x: p.x, z: p.y, hw: p.w / 2, hd: p.d / 2, top: g + Math.min(p.w, p.d) * 0.6 });
        } else {
            const y0 = hf.sample(p.x, p.y);
            lamps.push({ x: p.x, y: y0 + 2.9, z: p.y });
        }
    });
    const meshes: Mesh[] = [];
    const lanternMaterial = material(scene, 'lanternMat', [0.9, 0.8, 0.5], 0);
    return { meshes, lamps, lanternMaterial, solids };
}

/** Milisegundos por fotograma para crear las mallas de páginas nuevas. */
const BUILD_BUDGET_MS = 2;

export interface ShadowHost {
    addCasters(meshes: readonly AbstractMesh[]): void;
    removeCasters(meshes: readonly AbstractMesh[]): void;
    readonly shadows: ShadowGenerator;
}

export function buildVegetation(scene: Scene, ow: Overworld, detail: DetailDef): VegetationView {
    const veg = ow.vegetation;
    WindPlugin.speed = veg.wind.speed;
    WindPlugin.strength = veg.wind.strength;

    const casters: AbstractMesh[] = [];
    const meshes: AbstractMesh[] = [];
    let meshCount = 0;
    let instanceCount = 0;
    let shadows: ShadowHost | null = null;
    const shapes = new Map<string, ShapeParts[]>();
    for (const [id, kind] of Object.entries(veg.kinds)) {
        shapes.set(id, buildShapes(scene, id, kind));
    }
    /** Una por especie y porte; se crea con la primera planta que llega. */
    const stands = new Map<ShapeParts, PlantStand>();
    const standOf = (variant: ShapeParts): PlantStand => {
        const known = stands.get(variant);
        if (known) return known;
        const stand = new PlantStand(variant.parts);
        stands.set(variant, stand);
        meshCount += stand.parts.length;
        const cast = stand.parts.filter((p) => p.castShadow).map((p) => p.mesh);
        meshes.push(...stand.parts.map((p) => p.mesh));
        casters.push(...cast);
        shadows?.addCasters(cast);
        return stand;
    };
    /** Trozos de cada página, para soltarlos al alejarse. */
    const pageGroups = new Map<string, PlantGroup[]>();
    /** Trabajo pendiente: colocar las plantas se reparte entre fotogramas. */
    const queue: Array<() => void> = [];

    const addPage = (page: PageData): void => {
        const key = pageKey(page.px, page.pz);
        const own: PlantGroup[] = [];
        pageGroups.set(key, own);
        for (const [id, data] of Object.entries(page.kinds)) {
            const kind = veg.kinds[id]!;
            const ring = detail.vegetation[kind.shape]!;
            const decorative = kind.blockRadius === 0;
            const items = unpack(data);
            instanceCount += items.length;
            const variants = shapes.get(id)!;
            const bySize: ScatterInstance[][] = variants.length === 1 ? [items] : variants.map(() => []);
            if (variants.length > 1) for (const item of items) {
                    const pick = kind.shape === 'grass' ? Math.floor(clumpSample(item) * variants.length) : treeSizeIndex(item);
                    bySize[pick]!.push(item);
                }
            for (const [index, variant] of variants.entries())
                for (const group of groupByChunk(bySize[index]!, veg.chunkMeters / 2))
                    queue.push(() => {
                        // La página pudo soltarse antes de que le tocara.
                        if (pageGroups.get(key) !== own) return;
                        const stand = standOf(variant);
                        const placed = stand.addGroup(group, ring, decorative);
                        own.push(placed);
                        applyGroup(stand, placed);
                    });
        }
    };

    const removePage = (page: PageData): void => {
        const key = pageKey(page.px, page.pz);
        const own = pageGroups.get(key);
        if (!own) return;
        pageGroups.delete(key);
        for (const data of Object.values(page.kinds)) instanceCount -= data.length / INSTANCE_STRIDE;
        if (own.length === 0) return;
        const gone = new Set(own);
        for (const stand of stands.values()) stand.removeGroups(gone);
    };

    // Con el terreno calculado: los props lejanos se miden antes de que llegue su página.
    // `lamps` y `solids` son arreglos persistentes: Atmosphere y la cámara guardan su
    // referencia, así que el modo edición los rellena en sitio (`refreshProps`).
    const shape = atlasToShape(ow.stream.ctx);
    let props = buildProps(scene, ow.vegetation.props, { sample: (x, z) => terrainHeight(ow.def, x, z, shape) });
    const lamps = props.lamps;
    const solids = props.solids;
    casters.push(...props.meshes);
    meshes.push(...props.meshes);
    meshCount += props.meshes.length;
    let density = 1;
    let outdoorVisible = true;

    let rangeScale = 1;
    let px = ow.def.playerStart.x;
    let pz = ow.def.playerStart.y;
    let recheck = 0;
    const propMeshes = props.meshes;

    /** Cuántas plantas del trozo se dibujan por distancia y densidad. */
    function applyGroup(stand: PlantStand, g: PlantGroup): void {
        const dx = Math.max(g.x0 - px, 0, px - g.x1);
        const dz = Math.max(g.z0 - pz, 0, pz - g.z1);
        const distance = Math.hypot(dx, dz);
        const f = ringFraction(g.ring, distance, rangeScale) * (g.decorative ? density : 1);
        const state = vegetationChunkState(g.total, f, outdoorVisible);
        const count = state.enabled ? state.count : 0;
        const near = count > 0 && dx < SHADOW_REACH && dz < SHADOW_REACH;
        stand.setCount(g, count, distance, near);
    }

    const applyVisibility = (): void => {
        for (const stand of stands.values()) for (const g of stand.groups) applyGroup(stand, g);
        for (const mesh of propMeshes) mesh.setEnabled(outdoorVisible);
    };
    // Con la cámara de este fotograma ya puesta y antes de que el motor elija qué dibuja.
    scene.onBeforeActiveMeshesEvaluationObservable.add(() => {
        for (const stand of stands.values()) stand.refresh(scene.frustumPlanes);
    });

    ow.stream.listen({ name: 'vegetación', ready: addPage, released: removePage });
    // Lo que ya estaba cargado se dibuja de golpe: aún no hay partida en marcha.
    for (const job of queue.splice(0)) job();

    return {
        casters,
        meshes,
        lamps: props.lamps,
        solids: props.solids,
        lanternMaterial: props.lanternMaterial,
        get meshCount(): number {
            return meshCount;
        },
        get instanceCount(): number {
            return instanceCount;
        },
        update(frameSeconds: number, playerX: number, playerZ: number): void {
            WindPlugin.time += frameSeconds;
            px = playerX;
            pz = playerZ;
            // No hace falta cada fotograma: al paso del jugador apenas cambia nada.
            const budgetEnd = performance.now() + BUILD_BUDGET_MS;
            while (queue.length > 0 && performance.now() < budgetEnd) queue.shift()!();
            recheck -= frameSeconds;
            if (recheck > 0) return;
            recheck = 0.25;
            applyVisibility();
        },
        setRange(scale: number): void {
            rangeScale = scale;
            applyVisibility();
        },
        bindShadows(host: ShadowHost): void {
            shadows = host;
            const map = host.shadows.getShadowMap()!;
            const limit = (on: boolean) => (): void => {
                for (const stand of stands.values()) stand.limitToShadows(on);
            };
            map.onBeforeRenderObservable.add(limit(true));
            map.onAfterRenderObservable.add(limit(false));
        },
        get pendingBuilds(): number {
            return queue.length;
        },
        get drawnInstances(): number {
            let sum = 0;
            for (const stand of stands.values()) sum += stand.drawn * stand.parts.length;
            return sum;
        },
        setVisible(visible: boolean): void {
            outdoorVisible = visible;
            applyVisibility();
        },
        setDensity(fraction: number): void {
            density = Math.min(1, Math.max(0, fraction));
            applyVisibility();
        },
        refreshProps(): void {
            // Modo edición: casas, rocas y farolas nuevas o movidas. Las cajas para la
            // cámara y las luces se rellenan en sitio (las comparten rig y Atmosphere).
            const current = buildProps(scene, ow.vegetation.props, {
                sample: (x, z) => terrainHeight(ow.def, x, z, atlasToShape(ow.stream.ctx)),
            });
            props = current;
            lamps.length = 0;
            lamps.push(...current.lamps);
            solids.length = 0;
            solids.push(...current.solids);
        },
    };
}
