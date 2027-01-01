// Geometría de los pisos de mazmorra y de la boca de la cripta en el mundo
// abierto. Sólo primitivas: suelo de baldosas y muros como thin instances (un
// draw call por tipo), antorchas, escaleras y cofres (modelo de Blender con su
// animación). Los muros y su remate llevan el recorte de oclusión para que no
// tapen a los personajes.
import { waterCircles, waterDistance } from '../sim/navGrid';
import '@babylonjs/loaders/glTF';
import {
    Color3,
    Matrix,
    Mesh,
    MeshBuilder,
    Quaternion,
    StandardMaterial,
    TransformNode,
    VertexBuffer,
    VertexData,
    Vector3,
    type AbstractMesh,
    type Texture,
    type AnimationGroup,
    type AssetContainer,
    type Scene,
} from '@babylonjs/core';
import { loadModelContainer } from './modelContainer';
import { ownModelFile } from './modelFiles';
import { quietInstantiate } from './assetCache';
import { disposeWithHalo, goldOutline } from './interactOutline';
import { liftDarks } from './dungeonKitTouch';
import { hasStaticPiece, staticMesh as libraryMesh, staticTexture } from './staticModels';
import {
    buildKitShell,
    kitFlame,
    kitMaterial,
    kitUpStairs,
    muteColors,
    loadDungeonKit,
    readyDungeonKit,
    type DungeonKit,
} from './dungeonKit';
import { buildFloorArt } from './dungeonFloorArtView';
import { DungeonFog } from './dungeonFog';
import { tilePattern } from '../world/dungeonFloorArt';
import { bentPiece, rinconFan, wallSlots } from './dungeonWalls';
import { cutTiles, insideCut } from '../world/dungeonContour';
import type { DungeonDef, Rgb } from '../data/dungeonSchema';
import { Rng } from '../core/rng';
import type { DungeonFloor, DungeonStairs, DungeonTorch } from '../world/dungeon';
import type { HeightField } from '../world/terrain';
import { OcclusionPlugin } from './occlusion';
import { TorchRig } from './torchFlame';
import { MAX_SCENE_LIGHTS } from './sceneLights';
import type { LampPost } from './vegetationView';
import utileriaCriptaUrl from '/assets/models/utileria_cripta.glb?url';

/** Lo que se puede usar con clic: escaleras, cofres, puertas, jarras, estanques, hilo de retorno y la boca de la cripta. */
export type DungeonFeature =
    | { kind: 'up' }
    | { kind: 'down' }
    /** `at`: hilo que no está en la llegada (el que aparece al vencer al guardián, PN1-26b). */
    | { kind: 'return'; at?: { x: number; y: number } }
    | { kind: 'chest'; id: string }
    | { kind: 'door'; id: string }
    | { kind: 'breakable'; id: string }
    | { kind: 'pool'; x: number; y: number }
    | { kind: 'entrance' };

/** Caja sólida para la cámara (`CameraRig.blockers`). */
export interface CameraBlocker {
    x: number;
    z: number;
    hw: number;
    hd: number;
    top: number;
}

interface FeatureMeta {
    dungeonFeature?: DungeonFeature;
    /** Thin instances: la feature de cada instancia. */
    dungeonFeatures?: DungeonFeature[];
    /** Agua: la feature lleva el punto del clic. */
    dungeonPool?: true;
}

function featureOf(m: AbstractMesh | null | undefined, instance = -1, point?: Vector3 | null): DungeonFeature | null {
    const md = m?.metadata as FeatureMeta | undefined;
    if (!md) return null;
    if (md.dungeonPool) return point ? { kind: 'pool', x: point.x, y: point.z } : null;
    if (md.dungeonFeatures) return md.dungeonFeatures[instance] ?? null;
    return md.dungeonFeature ?? null;
}

/** Matriz con giro alrededor de Y (`yaw`, como `rotation.y`). */
function yawMatrix(x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1): Matrix {
    return Matrix.Compose(new Vector3(sx, sy, sz), Quaternion.RotationAxis(Vector3.Up(), yaw), new Vector3(x, y, z));
}

/** Giro que lleva el eje X local a la dirección (dx, dz) del plano. */
const yawOf = (dx: number, dz: number): number => Math.atan2(-dz, dx);

/**
 * Matriz del soporte `d_antorcha` de una antorcha a la altura `y`. BUG-01: el
 * modelo tiene el brazo y la copa en +X local (contrato O9, `mazmorra.py`), así
 * que el yaw debe llevar ese +X a la normal (hacia la sala) para las CUATRO
 * orientaciones de muro. `atan2(ny, nx)` invertía el eje Z y enterraba la copa
 * dentro del muro en las paredes ±Z: llama suelta sin soporte.
 * Exportada para probarse contra la geometría real de la pieza.
 */
export function torchBracketMatrix(t: DungeonTorch, y: number): Matrix {
    return yawMatrix(t.x, y, t.y, yawOf(t.nx, t.ny));
}

/**
 * Posición unificada de una antorcha: soporte, llama y luz comparten la misma
 * transformación a partir de la normal y la posición de la baldosa de roca.
 * `offset` es el desplazamiento frontal desde el centro de la baldosa.
 */
export function torchPosition(
    t: { x: number; y: number; nx: number; ny: number },
    offset: number,
): { x: number; z: number } {
    return { x: t.x + t.nx * offset, z: t.y + t.ny * offset };
}

/** Hash estable de un id (FNV-1a): elegir variante sin depender del orden. */
function hashId(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function packMatrices(list: readonly Matrix[]): Float32Array {
    const buf = new Float32Array(list.length * 16);
    list.forEach((m, i) => m.copyToArray(buf, i * 16));
    return buf;
}

/** Hoja de puerta: bisagra, giro cerrada y abierta (hacia la sala) y ancho. */
interface Leaf {
    x: number;
    z: number;
    closed: number;
    open: number;
    width: number;
}

interface DoorEls {
    leaves: [number, number];
    t: number;
    target: number;
}

/** Lo que tarda una puerta en abrirse del todo (s). */
const DOOR_OPEN_SECONDS = 0.6;

function mat(scene: Scene, name: string, rgb: Rgb, occluding = false): StandardMaterial {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = new Color3(...rgb);
    m.specularColor = new Color3(0.03, 0.03, 0.03);
    // El material nace congelado y compila su shader con las luces que admite en ese momento. Babylon
    // trae 4: entre el ambiente, el sol y dos antorchas dejaban fuera la luz del personaje y el resto
    // de antorchas, y el suelo se quedaba oscuro aunque pasara una luz por encima (creador, 2026-12-24).
    m.maxSimultaneousLights = MAX_SCENE_LIGHTS;
    if (occluding) new OcclusionPlugin(m);
    m.freeze();
    return m;
}

/** La niebla de fuera va justo por encima del remate de los muros (m). */
const FOG_LIFT = 0.26;
/** Metros de vacío que se tapan alrededor del piso: el hechizo más largo mide 14. */
const VOID_MARGIN = 16;
/** Por encima de las zonas del suelo (0,07 más los 0,3 que el sombreador las acerca a la cámara) y por debajo del muro. */
const VOID_MASK_Y = 0.45;

/**
 * Pieza del kit de mazmorra (CDX-MAZ-00). El kit trae luz horneada en COLOR_0;
 * en la estructura el color lo pone el tema, así que el horneado queda como
 * sombra gris relativa a lo más claro de la pieza y no oscurece el tinte.
 */
function staticMesh(scene: Scene, piece: string, name = piece): Mesh {
    const mesh = libraryMesh(scene, piece, name);
    const c = mesh.getVerticesData(VertexBuffer.ColorKind);
    if (!c) return mesh;
    const lum = (i: number): number => 0.2126 * c[i]! + 0.7152 * c[i + 1]! + 0.0722 * c[i + 2]!;
    let max = 0;
    for (let i = 0; i < c.length; i += 4) max = Math.max(max, lum(i));
    const out = new Float32Array(c.length);
    for (let i = 0; i < c.length; i += 4) {
        const k = max > 0 ? 0.35 + 0.65 * (lum(i) / max) : 1;
        out.set([k, k, k, 1], i);
    }
    mesh.setVerticesData(VertexBuffer.ColorKind, out);
    return mesh;
}

/** Medidas de las piezas en `scripts/blender/mazmorra.py`. */
const MODEL_TILE = 1.5;
const MODEL_WALL_HEIGHT = 3.2;
/** Altura de las antorchas, en fracción del muro. */
const TORCH_HEIGHT = 0.62;
/** Madera de las hojas con los kits: menos encendida, a juego con sus colores. */
const KIT_DOOR_WOOD: Rgb = [0.36, 0.28, 0.21];
/** Escaleras altas: sus costados venían casi negros y se leían como un hueco. */
const STAIR_LIFT = 0.74;
const TALL_BACK_GLOW: Rgb = [0.62, 0.58, 0.54];
/** Techo de roca con los kits: oscuro y cálido, que la luz del cielo ya lo enfría. */
function kitCapColor(kit: DungeonKit): Rgb {
    const l = (kit.stone[0] + kit.stone[1] + kit.stone[2]) / 3;
    return [l * 0.24, l * 0.2, l * 0.15];
}

/** Grueso de los postes de puerta del kit base (m). */
const DOOR_POST = 0.32;
/** Lo que baja el pie de la lámpara de los kits para que su llama quede donde la de la antorcha (m). */
const KIT_LAMP_DROP = 0.2;

function textured(m: StandardMaterial, tex: Texture): StandardMaterial {
    m.diffuseTexture = tex;
    m.freeze();
    return m;
}

function glow(scene: Scene, name: string, rgb: Rgb): StandardMaterial {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.emissiveColor = new Color3(...rgb);
    m.disableLighting = true;
    m.freeze();
    return m;
}

/** Matrices de thin instances: traslación + escala, sin giro. */
function matrices(
    items: ReadonlyArray<{ x: number; y: number; z: number; sx?: number; sy?: number; sz?: number }>,
): Float32Array {
    const buf = new Float32Array(items.length * 16);
    const m = new Matrix();
    const q = Quaternion.Identity();
    items.forEach((it, i) => {
        Matrix.ComposeToRef(new Vector3(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1), q, new Vector3(it.x, it.y, it.z), m);
        m.copyToArray(buf, i * 16);
    });
    return buf;
}

/** Matrices con giro en Y (esquinas y utilería). */
function rotatedMatrices(
    items: ReadonlyArray<{ x: number; y: number; z: number; rot: number; sx?: number; sy?: number; sz?: number }>,
): Float32Array {
    const buf = new Float32Array(items.length * 16);
    const m = new Matrix();
    items.forEach((it, i) => {
        Matrix.ComposeToRef(
            new Vector3(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1),
            Quaternion.RotationAxis(Vector3.Up(), it.rot),
            new Vector3(it.x, it.y, it.z),
            m,
        );
        m.copyToArray(buf, i * 16);
    });
    return buf;
}

/** Cara de arriba de `d_remate` (m). */
const CAP_TOP = 0.04;
/** Trozos por lado en que se parte el techo de una baldosa de roca rebajada. */
const SHAVE_SUB = 8;

/** Baldosas de roca con un canto rebajado y los trozos de techo que les quedan (el remate tapa el borde). */
function shavedTiles(floor: DungeonFloor): Map<number, Array<{ x: number; z: number; w: number; d: number }>> {
    const ts = floor.tileSize;
    const cuts = (floor.outline?.cuts ?? []).filter((k) => k.kind === 'canto');
    const byTile = new Map<number, typeof cuts>();
    for (const k of cuts)
        for (const { c, r } of cutTiles(k, ts)) {
            const i = r * floor.cols + c;
            if (!floor.cells[i]) byTile.set(i, [...(byTile.get(i) ?? []), k]);
        }
    const out = new Map<number, Array<{ x: number; z: number; w: number; d: number }>>();
    const s = ts / SHAVE_SUB;
    for (const [i, list] of byTile) {
        const x0 = (i % floor.cols) * ts;
        const z0 = Math.floor(i / floor.cols) * ts;
        const left: Array<{ x: number; z: number; w: number; d: number }> = [];
        for (let r = 0; r < SHAVE_SUB; r++) {
            let from = -1;
            for (let c = 0; c <= SHAVE_SUB; c++) {
                const solid = c < SHAVE_SUB && !list.some((k) => insideCut(k, x0 + (c + 0.5) * s, z0 + (r + 0.5) * s));
                if (solid && from < 0) from = c;
                if (solid || from < 0) continue;
                left.push({ x: x0 + ((from + c) / 2) * s, z: z0 + (r + 0.5) * s, w: (c - from) * s, d: s });
                from = -1;
            }
        }
        out.set(i, left);
    }
    return out;
}

/** Bloques de muro sueltos de hasta 2 × 2 baldosas, rodeados de suelo. */
function pillarSpots(floor: DungeonFloor): Array<{ x: number; z: number; w: number; d: number }> {
    const { cols, rows, cells, tileSize: ts } = floor;
    if (!floor.outline) return [];
    const open = (c: number, r: number): boolean =>
        c >= 0 && r >= 0 && c < cols && r < rows && cells[r * cols + c] === 1;
    const out: Array<{ x: number; z: number; w: number; d: number }> = [];
    for (let r = 1; r < rows - 1; r++)
        for (let c = 1; c < cols - 1; c++) {
            if (open(c, r) || !open(c - 1, r) || !open(c, r - 1)) continue;
            const w = open(c + 1, r) ? 1 : 2;
            const d = open(c, r + 1) ? 1 : 2;
            let alone = true;
            for (let y = r - 1; y <= r + d && alone; y++)
                for (let x = c - 1; x <= c + w && alone; x++) {
                    const inside = x >= c && x < c + w && y >= r && y < r + d;
                    alone = inside !== open(x, y);
                }
            if (alone) out.push({ x: (c + w / 2) * ts, z: (r + d / 2) * ts, w: w * ts, d: d * ts });
        }
    return out;
}

function tagPickable(meshes: readonly AbstractMesh[], f: DungeonFeature): void {
    for (const m of meshes) {
        m.isPickable = true;
        m.metadata = { dungeonFeature: f };
    }
}

const CHEST_URLS: Record<string, string> = import.meta.glob('/assets/models/cofre.glb', {
    query: '?url',
    import: 'default',
    eager: true,
});
/** Tamaño del modelo en el juego; `scripts/blender/cofre.py` lo escribe en metros. */
const CHEST_SCALE = 0.85;
/** Fino: el modelo tiene muchas aristas y un contorno grueso lo tapa. */
const chestModels = new WeakMap<Scene, Promise<AssetContainer>>();

const cryptPropModels = new WeakMap<Scene, Promise<AssetContainer>>();

/** Carga utileria_cripta.glb una sola vez por escena. */
function cryptPropModel(scene: Scene): Promise<AssetContainer> {
    let p = cryptPropModels.get(scene);
    if (!p) {
        p = loadModelContainer(utileriaCriptaUrl, scene);
        cryptPropModels.set(scene, p);
    }
    return p;
}

/** El modelo se analiza una sola vez por escena; cada cofre es una copia. */
export function chestModel(scene: Scene): Promise<AssetContainer> {
    let p = chestModels.get(scene);
    if (!p) {
        p = loadModelContainer(CHEST_URLS['/assets/models/cofre.glb']!, scene);
        chestModels.set(scene, p);
    }
    return p;
}

interface ChestEls {
    opened: boolean;
    open: AnimationGroup | null;
    meshes: AbstractMesh[];
}

/** Un piso dibujado. `dispose()` lo quita entero (mallas y materiales). */
export class DungeonFloorView {
    readonly root: TransformNode;
    /** Antorchas para la luz (`Atmosphere.setInterior`). */
    readonly lamps: LampPost[];
    /** Muros para la cámara. */
    readonly blockers: CameraBlocker[];
    private readonly chests = new Map<string, ChestEls>();
    private readonly doorEls = new Map<string, DoorEls>();
    private readonly leaves: Leaf[] = [];
    /** Postes y dinteles del kit base. */
    private readonly doorFrames: Mesh[] = [];
    private leafScaleY = 1;
    private upStairs: Mesh | null = null;
    private readonly fog: DungeonFog;
    private readonly tallStairs: Array<{ mesh: Mesh; mat: StandardMaterial }> = [];
    private doorWood: StandardMaterial | null = null;
    private leafMesh: Mesh | null = null;
    private readonly breakIndex = new Map<
        string,
        { mesh: Mesh[]; index: number; pos: { x: number; y: number }; kind: 'jar' | 'barrel' }
    >();
    private shardClay: Mesh | null = null;
    private shardWood: Mesh | null = null;
    private readonly clayMats: Matrix[] = [];
    private readonly woodMats: Matrix[] = [];
    private readonly chestClips: AnimationGroup[] = [];
    private disposed = false;
    private torchRig!: TorchRig;
    /** Suelo, muros y lámparas: con el kit del tema o, mientras se lee, con el kit base. */
    private shell: TransformNode;
    /** Piedra que se tiñe a juego con el kit (escaleras, orillas, postes): su factor sobre el muro. */
    private readonly stoneMats: Array<{ mat: StandardMaterial; k: number }> = [];
    private time = 0;

    constructor(
        private readonly scene: Scene,
        def: DungeonDef,
        floor: DungeonFloor,
        opened: ReadonlySet<string>,
        openDoors: ReadonlySet<string> = new Set(),
        broken: ReadonlySet<string> = new Set(),
    ) {
        const ts = floor.tileSize;
        const wh = def.wallHeight;
        const th = floor.theme;
        this.root = new TransformNode(`dungeon-${floor.index}`, scene);
        this.lamps = floor.torches.map((t) => {
            // Luz más adelantada que la llama, para iluminar la sala.
            const pos = torchPosition(t, 0.5);
            return { x: pos.x, y: wh * TORCH_HEIGHT + 0.4, z: pos.z };
        });
        this.blockers = floor.wallRects.map((r) => ({ x: r.x, z: r.y, hw: r.w / 2, hd: r.d / 2, top: wh }));
        this.fog = new DungeonFog(scene, floor, wh + FOG_LIFT, th.fogColor ?? def.light.fogColor);
        this.fog.mesh.parent = this.root;
        const kit = readyDungeonKit(th.kit);
        this.shell = this.buildShell(def, floor, kit);
        if (!kit && th.kit !== undefined)
            void loadDungeonKit(th.kit).then((k) => {
                if (this.disposed || !k) return;
                this.torchRig.dispose();
                disposeWithHalo(this.shell);
                this.shell = this.buildShell(def, floor, k);
                this.applyKit(k, floor);
                this.buildDecor(floor, true);
            });
        const own = (m: Mesh): Mesh => {
            m.parent = this.root;
            return m;
        };

        // Escaleras: subida = peldaños que suben hacia un arco; bajada = boca negra con marco.
        // Solo si hay una escalera baja: con las dos altas quedaba sin malla y no se borraba nunca.
        let stoneMat: StandardMaterial | null = null;
        const stone = (): StandardMaterial => (stoneMat ??= this.stone('dStairMat', th.wall, 1.25));
        // Escaleras altas de Codex (CDX-MAZ-00): se recorren; el fondo negro tapa el final.
        const tallStair = (s: DungeonStairs, kind: 'up' | 'down'): void => {
            const t = s.tall!;
            // Lleva los colores que pintó Codex (caliza, terracota) en COLOR_0, sin teñir por tema.
            const stairs = own(libraryMesh(scene, t.design.node, `dTall-${kind}`));
            stairs.position.set(t.origin.x, 0, t.origin.y);
            stairs.rotation.y = t.rotation;
            stairs.scaling.set(t.scale[0], 1, t.scale[1]);
            const tallMat = mat(scene, `dTall-${kind}Mat`, [1, 1, 1]);
            stairs.material = tallMat;
            this.tallStairs.push({ mesh: stairs, mat: tallMat });
            stairs.receiveShadows = true;
            const back = own(staticMesh(scene, t.design.backdrop, `dTallBack-${kind}`));
            back.position.copyFrom(stairs.position);
            back.rotation.y = t.rotation;
            back.scaling.copyFrom(stairs.scaling);
            // El fondo trae pintados el arco y su hueco: con un poco de luz propia se distinguen.
            back.material = glow(scene, 'dTallBackMat', TALL_BACK_GLOW);
            // Sin aro en el suelo: lo que se usa lleva el halo dorado (UI-HALO-01).
            goldOutline(stairs);
            tagPickable([stairs, back], { kind });
        };
        if (floor.upStairs.tall) tallStair(floor.upStairs, 'up');
        else {
            const s = floor.upStairs;
            const stairs = own(staticMesh(scene, 'd_subida', 'dUpStairs'));
            stairs.position.set(s.x, 0, s.y);
            stairs.rotation.y = s.rotation;
            stairs.material = stone();
            goldOutline(stairs);
            tagPickable([stairs], { kind: 'up' });
            this.upStairs = stairs;
        }
        if (floor.downStairs?.tall) tallStair(floor.downStairs, 'down');
        else if (floor.downStairs) {
            const s = floor.downStairs;
            const hole = own(staticMesh(scene, 'd_boca', 'dDownHole'));
            hole.position.set(s.x, 0.02, s.y);
            hole.rotation.y = s.rotation;
            hole.material = glow(scene, 'dHoleMat', [0.005, 0.005, 0.01]);
            const frame = own(staticMesh(scene, 'd_bajada', 'dDownFrame'));
            frame.position.set(s.x, 0, s.y);
            frame.rotation.y = s.rotation;
            frame.material = stone();
            goldOutline(frame);
            const parts: Mesh[] = [hole, frame];
            tagPickable(parts, { kind: 'down' });
        }

        // Hilo de retorno: hebra luminosa junto a la llegada, permite volver a la superficie.
        this.addReturn(floor.arrivalFromAbove);

        // Cofres: una caja invisible recibe el clic desde el primer momento, y el modelo llega después.
        for (const c of floor.chests) {
            const override = floor.map.overrides?.[`chest:${c.id}`];
            const manual = floor.map.manualObjects?.find((o) => o.id === c.id && o.kind === 'chest');
            if (override?.visible === false || manual?.visible === false) continue;
            const root = new TransformNode(`dChest-${c.id}`, scene);
            root.parent = this.root;
            root.position.set(c.pos.x, 0, c.pos.y);
            root.scaling.setAll(CHEST_SCALE * (override?.scale ?? manual?.scale ?? 1));
            // Mira hacia el centro del piso, más o menos hacia la sala.
            const rotation = override?.rotation ?? manual?.rotation;
            root.rotation.y =
                rotation === undefined
                    ? Math.atan2(floor.width / 2 - c.pos.x, floor.depth / 2 - c.pos.y)
                    : (rotation * Math.PI) / 180;
            const hit = MeshBuilder.CreateBox('dChestHit', { width: 1.24, height: 0.8, depth: 0.89 }, scene);
            hit.parent = root;
            hit.position.y = 0.4;
            // Caja de clic: no se dibuja (con `visibility = 0` se pintaba con alfa nulo) pero
            // sigue elegible; los predicados de `pick` no exigen visibilidad.
            hit.isVisible = false;
            tagPickable([hit], { kind: 'chest', id: c.id });
            const chest: ChestEls = { opened: opened.has(c.id), open: null, meshes: [] };
            this.chests.set(c.id, chest);
            void this.addChestModel(chest, root);
        }

        this.buildPools(floor);
        this.buildDoors(floor, openDoors);
        this.buildBreakables(floor, broken);
        this.buildProps(floor);
        this.buildScenery(floor);
        this.buildDecor(floor, false);
        if (kit) this.applyKit(kit, floor);
    }

    /** Suelo, muros, remates y antorchas del piso. */
    private buildShell(def: DungeonDef, floor: DungeonFloor, kit: DungeonKit | null): TransformNode {
        const scene = this.scene;
        const ts = floor.tileSize;
        const wh = def.wallHeight;
        const th = floor.theme;
        const shell = new TransformNode(`dShell-${floor.index}`, scene);
        shell.parent = this.root;
        const own = (m: Mesh): Mesh => {
            m.parent = shell;
            return m;
        };

        // Suelo: una baldosa por celda con un poco de variación de tono por instancia.
        const rng = new Rng(floor.index * 31 + 5);
        const floorTiles: Array<{ x: number; y: number; z: number }> = [];
        // Bajo el agua de los estanques no hay losas: se ve el fondo oscuro.
        const wet = (x: number, z: number): boolean =>
            floor.pools.some((p) => waterDistance(p, { x, y: z }) < -ts * 0.35);
        // El hueco de una escalera alta de bajada tampoco lleva losas.
        const pit = new Set((floor.downStairs?.tall?.cells ?? []).map((k) => k.r * floor.cols + k.c));
        for (let r = 0; r < floor.rows; r++)
            for (let c = 0; c < floor.cols; c++)
                if (
                    floor.cells[r * floor.cols + c] &&
                    !pit.has(r * floor.cols + c) &&
                    !wet((c + 0.5) * ts, (r + 0.5) * ts)
                )
                    floorTiles.push({ x: (c + 0.5) * ts, y: 0, z: (r + 0.5) * ts });
        // Donde un canto de roca se rebaja asoma suelo que no es una baldosa del piso.
        const shaved = shavedTiles(floor);
        for (const i of shaved.keys())
            floorTiles.push({ x: ((i % floor.cols) + 0.5) * ts, y: 0, z: (Math.floor(i / floor.cols) + 0.5) * ts });
        const pieceScale = ts / MODEL_TILE;
        if (!kit) {
            const tile = own(staticMesh(scene, 'd_baldosa', 'dFloor'));
            // El color del tema va en el material, como en los muros: Babylon recorta la luz a 1 antes de
            // multiplicar por el color de la instancia, y con el tema en la instancia el suelo llegaba al
            // tope siendo casi negro y ninguna antorcha podía aclararlo.
            tile.material = textured(mat(scene, 'dFloorMat', th.floor), staticTexture(scene, th.floorTex ?? 'baldosa'));
            tile.thinInstanceSetBuffer(
                'matrix',
                matrices(floorTiles.map((t) => ({ ...t, sx: pieceScale, sz: pieceScale }))),
                16,
                true,
            );
            const colors = new Float32Array(floorTiles.length * 4);
            const pattern = tilePattern(floor);
            floorTiles.forEach((t, i) => {
                const shade = pattern(Math.floor(t.x / ts), Math.floor(t.z / ts))?.shade ?? 1;
                const k = shade * (1 + rng.range(-th.floorVariation, th.floorVariation));
                colors.set([k, k, k, 1], i * 4);
            });
            tile.thinInstanceSetBuffer('color', colors, 4, true);
            tile.receiveShadows = true;
            tile.isPickable = false;
        }
        const art = buildFloorArt(
            scene,
            floor,
            def.light.torch.color,
            (c, r) => pit.has(r * floor.cols + c) || wet((c + 0.5) * ts, (r + 0.5) * ts),
        );
        if (art) own(art);
        // Junta oscura bajo las baldosas.
        // Con escalera alta de bajada, la junta rodea su hueco en cuatro franjas.
        // Casi gris y muy oscura: también es el vacío tras los muros, y con color las antorchas la encienden.
        const hueco = (th.floor[0] + th.floor[1] + th.floor[2]) / 3;
        const under = th.floor.map((v) => (hueco * 0.75 + v * 0.25) * 0.1) as [number, number, number];
        const underMat = mat(scene, 'dUnderMat', under);
        const pitCells = floor.downStairs?.tall?.cells ?? [];
        const hole = pitCells.length
            ? {
                  x0: Math.min(...pitCells.map((k) => k.c)) * ts,
                  x1: (Math.max(...pitCells.map((k) => k.c)) + 1) * ts,
                  z0: Math.min(...pitCells.map((k) => k.r)) * ts,
                  z1: (Math.max(...pitCells.map((k) => k.r)) + 1) * ts,
              }
            : null;
        const strips = hole
            ? [
                  { x0: 0, x1: floor.width, z0: 0, z1: hole.z0 },
                  { x0: 0, x1: floor.width, z0: hole.z1, z1: floor.depth },
                  { x0: 0, x1: hole.x0, z0: hole.z0, z1: hole.z1 },
                  { x0: hole.x1, x1: floor.width, z0: hole.z0, z1: hole.z1 },
              ]
            : [{ x0: 0, x1: floor.width, z0: 0, z1: floor.depth }];
        for (const [i, r] of strips.entries()) {
            if (r.x1 - r.x0 <= 0 || r.z1 - r.z0 <= 0) continue;
            const base = own(
                MeshBuilder.CreateGround(
                    i ? `dUnder${i}` : 'dUnder',
                    { width: r.x1 - r.x0, height: r.z1 - r.z0 },
                    scene,
                ),
            );
            // Las juntas de los kits son de verdad (11 cm): el fondo va por debajo.
            base.position.set((r.x0 + r.x1) / 2, kit ? -0.12 : -0.02, (r.z0 + r.z1) / 2);
            base.material = underMat;
            base.isPickable = false;
        }

        this.buildVoidMask(floor, shaved, own);

        // Muros (CDX-MAZ-00b): sólo la cara de roca que linda con una celda transitable,
        // con hiladas continuas entre módulos; sin caras internas que delaten el montaje
        // al ver entre muros. Textura sin juntas en todos los temas: las juntas van en la geometría
        // y el color del tema (`th.wall`) la tiñe. Por eso `wallTex` del tema ya no se usa en el muro.
        if (!kit) {
            const wallMat = textured(mat(scene, 'dWallMat', th.wall, true), staticTexture(scene, 'muro_piedra'));
            wallMat.unfreeze();
            wallMat.backFaceCulling = false;
            wallMat.twoSidedLighting = true;
            wallMat.freeze();
            const wall = own(staticMesh(scene, 'd_muro_cara', 'dWall'));
            wall.material = wallMat;
            const slots = floor.outline ? wallSlots(floor.outline, ts) : [];
            const bent = new Map<string, Matrix[]>();
            const exposed: Matrix[] = [];
            const half = ts / 2;
            for (const s of slots) {
                const yaw = yawOf(s.dx, s.dz);
                const sy = wh / MODEL_WALL_HEIGHT;
                if (!s.bend) {
                    exposed.push(
                        yawMatrix(s.x - s.dx * half, 0, s.z - s.dz * half, yaw, pieceScale, sy, pieceScale * s.stretch),
                    );
                    continue;
                }
                const piece = bentPiece('d_muro_cara', s.bend, MODEL_TILE, MODEL_TILE / 2);
                bent.set(piece, [...(bent.get(piece) ?? []), yawMatrix(s.x, 0, s.z, yaw, 1, sy, 1)]);
            }
            for (const [piece, list] of bent) {
                const curve = own(staticMesh(scene, piece, `dWall-${piece}`));
                curve.material = wallMat;
                curve.thinInstanceSetBuffer('matrix', packMatrices(list), 16, true);
                curve.isPickable = false;
                curve.receiveShadows = true;
            }
            const faces = floor.outline
                ? []
                : floor.wallTiles.flatMap(({ c, r }) =>
                      (
                          [
                              [1, 0],
                              [-1, 0],
                              [0, 1],
                              [0, -1],
                          ] as const
                      ).flatMap(([dx, dz]) => {
                          const column = c + dx;
                          const row = r + dz;
                          if (
                              column < 0 ||
                              row < 0 ||
                              column >= floor.cols ||
                              row >= floor.rows ||
                              floor.cells[row * floor.cols + column] !== 1
                          )
                              return [];
                          return [
                              yawMatrix(
                                  (c + 0.5) * ts,
                                  0,
                                  (r + 0.5) * ts,
                                  yawOf(dx, dz),
                                  pieceScale,
                                  wh / MODEL_WALL_HEIGHT,
                                  pieceScale,
                              ),
                          ];
                      }),
                  );
            exposed.push(...faces);
            wall.thinInstanceSetBuffer('matrix', packMatrices(exposed), 16, true);
            wall.isPickable = false;
            wall.receiveShadows = true;
        }
        const cap = own(staticMesh(scene, 'd_remate', 'dWallTop'));
        cap.material = mat(scene, 'dWallTopMat', kit ? kitCapColor(kit) : th.wallTop, true);
        cap.thinInstanceSetBuffer(
            'matrix',
            matrices(
                [
                    ...floor.wallTiles
                        .filter((t) => !shaved.has(t.r * floor.cols + t.c))
                        .map((t) => ({ x: (t.c + 0.5) * ts, z: (t.r + 0.5) * ts, w: ts, d: ts })),
                    ...[...shaved.values()].flat(),
                ].map((r) => ({ x: r.x, y: wh + 0.01, z: r.z, sx: r.w / MODEL_TILE, sz: r.d / MODEL_TILE })),
            ),
            16,
            true,
        );
        cap.isPickable = false;
        this.buildCornerCaps(floor, wh + 0.01 + CAP_TOP, cap.material as StandardMaterial, own);
        this.buildPillarLids(floor, wh, th.wall, own);

        // Antorchas: soporte quieto y fuego animado por instancias (TorchRig:
        // nucleo, halo, humo y chispa; 4 draw calls por piso). La luz real la
        // ponen las mas cercanas en la atmosfera, con su propio parpadeo.
        // Contrato O9: ancla en el plano de pared exacto, yaw = atan2(ny, nx),
        // offset frontal 0 (la malla lo lleva). La luz sigue con offset 0.5 m.
        const torchY = wh * TORCH_HEIGHT;
        const TORCH_FLAME_OFFSET = 0.22; // CDX-MAZ-00b: la llama sobre la mecha (anclas.json)
        if (kit) {
            const lampY = torchY - KIT_LAMP_DROP;
            buildKitShell(scene, shell, kit, floor, wh, floorTiles, lampY);
            const flame = kitFlame(kit);
            this.torchRig = new TorchRig(
                scene,
                floor.torches,
                lampY + flame.height,
                th.torchColor ?? def.light.torch.color,
                flame.offset,
            );
            this.torchRig.attachTo(shell);
            return shell;
        }
        const bracket = own(staticMesh(scene, 'd_antorcha', 'dTorch'));
        bracket.material = mat(scene, 'dTorchMat', [0.22, 0.16, 0.1], true);
        bracket.thinInstanceSetBuffer(
            'matrix',
            packMatrices(floor.torches.map((t) => torchBracketMatrix(t, torchY))),
            16,
            true,
        );
        bracket.isPickable = false;
        this.torchRig = new TorchRig(
            scene,
            floor.torches,
            torchY + 0.36,
            floor.theme.torchColor ?? def.light.torch.color,
            TORCH_FLAME_OFFSET,
        );
        this.torchRig.attachTo(shell);

        return shell;
    }

    /** Material de piedra suelta que `tintStone` pone a juego con el kit cuando está. */
    private stone(name: string, wall: Rgb, k: number, occluding = false): StandardMaterial {
        const m = textured(
            mat(this.scene, name, wall.map((v) => Math.min(1, v * k)) as Rgb, occluding),
            staticTexture(this.scene, 'muro'),
        );
        this.stoneMats.push({ mat: m, k });
        return m;
    }

    /** Capitel de los pilares: sin él, el techo oscuro del muro los hacía parecer chimeneas huecas. */
    private buildPillarLids(floor: DungeonFloor, y: number, wall: Rgb, own: (m: Mesh) => Mesh): void {
        const lids = pillarSpots(floor);
        if (lids.length === 0) return;
        const material = this.stone('dPillarTop', wall, 1.25, true);
        const lid = own(
            MeshBuilder.CreateCylinder(
                'dPillarTop',
                { height: 1, diameterBottom: 1, diameterTop: 0.95, tessellation: 24 },
                this.scene,
            ),
        );
        lid.material = material;
        lid.isPickable = false;
        // Tapa la cornisa entera y vuela un poco.
        const put = lids.map((p) => ({ x: p.x, y: y + 0.18, z: p.z, sx: p.w * 1.16, sy: 0.2, sz: p.d * 1.16 }));
        lid.thinInstanceSetBuffer('matrix', matrices(put), 16, true);
    }

    /** Techo de los rincones rellenos: un abanico por rincón, en una sola malla. */
    private buildCornerCaps(floor: DungeonFloor, y: number, material: StandardMaterial, own: (m: Mesh) => Mesh): void {
        const positions: number[] = [];
        const indices: number[] = [];
        for (const k of floor.outline?.cuts ?? []) {
            if (k.kind !== 'rincon') continue;
            const fan = rinconFan(k);
            const base = positions.length / 3;
            for (const [x, z] of fan) positions.push(x, y, z);
            // Cara hacia arriba sea cual sea el giro del rincón.
            const up = k.u.x * k.v.y - k.u.y * k.v.x > 0;
            for (let i = 1; i + 1 < fan.length; i++)
                indices.push(base, base + (up ? i : i + 1), base + (up ? i + 1 : i));
        }
        if (indices.length === 0) return;
        const data = new VertexData();
        data.positions = positions;
        data.normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
        data.indices = indices;
        const mesh = own(new Mesh('dCornerCaps', this.scene));
        data.applyToMesh(mesh);
        mesh.material = material;
        mesh.isPickable = false;
    }

    /**
     * Tapa invisible sobre lo que no es suelo (vacío y grueso del muro): sólo escribe profundidad, a ras de suelo. Sin ella,
     * las zonas de los hechizos que cruzan un muro se veían flotando en el vacío (REVISION-06).
     */
    private buildVoidMask(floor: DungeonFloor, shaved: ReadonlyMap<number, unknown>, own: (m: Mesh) => Mesh): void {
        const ts = floor.tileSize;
        const margin = Math.ceil(VOID_MARGIN / ts);
        const isVoid = (c: number, r: number): boolean =>
            c < 0 ||
            r < 0 ||
            c >= floor.cols ||
            r >= floor.rows ||
            (floor.cells[r * floor.cols + c] === 0 && !shaved.has(r * floor.cols + c));
        const strips: { x: number; y: number; z: number; sx: number; sz: number }[] = [];
        for (let r = -margin; r < floor.rows + margin; r++) {
            let from: number | null = null;
            for (let c = -margin; c <= floor.cols + margin; c++) {
                const open = c < floor.cols + margin && isVoid(c, r);
                if (open && from === null) from = c;
                if (open || from === null) continue;
                strips.push({
                    x: ((from + c) / 2) * ts,
                    y: VOID_MASK_Y,
                    z: (r + 0.5) * ts,
                    sx: (c - from) * ts,
                    sz: ts,
                });
                from = null;
            }
        }
        if (strips.length === 0) return;
        const mask = own(MeshBuilder.CreateGround('dVoidMask', { width: 1, height: 1 }, this.scene));
        // Sin congelar: un material congelado se salta `disableColorWrite` y no tapaba nada.
        const material = new StandardMaterial('dVoidMaskMat', this.scene);
        material.disableLighting = true;
        material.disableColorWrite = true;
        mask.material = material;
        mask.thinInstanceSetBuffer('matrix', matrices(strips), 16, true);
        mask.isPickable = false;
    }

    /** Lo que el kit cambia fuera de suelo y muros: escalera corta de subida, puertas y piedra suelta. */
    private applyKit(kit: DungeonKit, floor: DungeonFloor): void {
        // Las escaleras altas conservan su dibujo, con la piedra del tema.
        for (const t of this.tallStairs) {
            muteColors(t.mesh, 0.15);
            liftDarks(t.mesh, STAIR_LIFT);
            this.stoneMats.push({ mat: t.mat, k: 1.35 });
        }
        if (this.doorWood) {
            this.doorWood.unfreeze();
            this.doorWood.diffuseColor = new Color3(...KIT_DOOR_WOOD);
            this.doorWood.freeze();
        }
        this.tintStone(kit);
        const up = floor.upStairs;
        if (!up.tall) {
            this.upStairs?.dispose();
            const stairs = kitUpStairs(this.scene, kit, up);
            stairs.parent = this.root;
            goldOutline(stairs);
            tagPickable([stairs], { kind: 'up' });
            this.upStairs = stairs;
        }
        // El marco del kit ya trae jambas y dintel: sobran los postes y las hojas llegan hasta él.
        for (const m of this.doorFrames) m.dispose();
        this.doorFrames.length = 0;
        for (const l of this.leaves) {
            l.x -= Math.cos(l.closed) * DOOR_POST;
            l.z += Math.sin(l.closed) * DOOR_POST;
            l.width += DOOR_POST;
        }
        this.leafScaleY = 1.1;
        for (const d of this.doorEls.values())
            for (const i of d.leaves)
                this.leafMesh?.thinInstanceSetMatrixAt(i, this.leafMatrix(this.leaves[i]!, d.t), true);
    }

    /** Piedra suelta (escalera, orilla, postes de puerta) del color de los muros del kit. */
    private tintStone(kit: DungeonKit): void {
        for (const { mat: m, k } of this.stoneMats) {
            m.unfreeze();
            m.diffuseColor = new Color3(...(kit.stone.map((v) => Math.min(1, v * k)) as Rgb));
            m.freeze();
        }
    }

    /** Utilería del piso (DUN-OBST-01): una malla con thin instances por pieza. `late`: sólo la del kit recién leído. */
    private buildDecor(floor: DungeonFloor, late: boolean): void {
        const byPiece = new Map<string, typeof floor.decor>();
        for (const d of floor.decor) byPiece.set(d.piece, [...(byPiece.get(d.piece) ?? []), d]);
        const kit = readyDungeonKit(floor.theme.kit);
        let kitMat: StandardMaterial | null = null;
        for (const [piece, list] of byPiece) {
            const ofKit = piece.startsWith('dz_');
            // La del kit espera a que se lea; el resto ya está puesta.
            if (ofKit ? !hasStaticPiece(piece) : late) continue;
            // La utilería lleva el color que pintó el modelista en COLOR_0.
            const mesh = libraryMesh(this.scene, piece, `dDecor-${piece}`);
            mesh.parent = this.root;
            mesh.material =
                ofKit && kit
                    ? (kitMat ??= kitMaterial(this.scene, kit, 'dKitDecorMat', false))
                    : mat(this.scene, `dDecor-${piece}Mat`, [1, 1, 1]);
            mesh.thinInstanceSetBuffer(
                'matrix',
                // Los muebles de los kits traen el frente al revés que la utilería base: sin la media
                // vuelta daban la espalda a la sala.
                rotatedMatrices(
                    list.map((d) => ({ x: d.pos.x, y: d.y, z: d.pos.y, rot: d.rotation + (ofKit ? Math.PI : 0) })),
                ),
                16,
                true,
            );
            mesh.receiveShadows = true;
            mesh.isPickable = false;
        }
    }

    /** Piezas de la sala del guardián (CDX-ARENA-01). Las altas se abren si tapan al personaje. */
    private buildScenery(floor: DungeonFloor): void {
        for (const p of floor.scenery ?? [])
            void ownModelFile(this.scene, p.model)
                .then((container) => {
                    if (this.disposed) return container.dispose();
                    const root = new TransformNode(`dScenery-${p.model}`, this.scene);
                    root.parent = this.root;
                    root.position.set(p.x, 0, p.y);
                    root.rotation.y = p.rotation;
                    container.addAllToScene();
                    for (const n of container.rootNodes) n.parent = root;
                    for (const m of container.meshes) {
                        m.isPickable = false;
                        m.receiveShadows = true;
                    }
                    if (p.solid) for (const m of container.materials) new OcclusionPlugin(m);
                })
                .catch((e: unknown) => console.warn(`[dungeon] no se pudo cargar ${p.model}.glb`, e));
    }

    /** Piezas decorativas de utilería (crip_* de utileria_cripta.glb). */
    private buildProps(floor: DungeonFloor): void {
        if (floor.props.length === 0) return;
        void cryptPropModel(this.scene)
            .then((container) => {
                if (this.disposed) {
                    container.dispose();
                    return;
                }
                const nodeMap = new Map<string, AbstractMesh>();
                for (const mesh of container.meshes) {
                    nodeMap.set(mesh.name, mesh);
                }
                for (const prop of floor.props) {
                    const node = nodeMap.get(prop.piece);
                    if (!node) continue;
                    const root = new TransformNode(`dProp-${prop.piece}-${hashId(String(prop.pos.x))}`, this.scene);
                    root.parent = this.root;
                    root.position.set(prop.pos.x, 0, prop.pos.y);
                    root.rotation.y = prop.rotation;
                    root.scaling.setAll(prop.scale);
                    const clone = node.clone(prop.piece + '-' + floor.index, root) as AbstractMesh;
                    clone.receiveShadows = true;
                    clone.isPickable = false;
                }
                container.dispose();
            })
            .catch((e: unknown) => {
                console.warn('[dungeon] no se pudo cargar utileria_cripta.glb', e);
            });
    }

    /** Estanques: agua oscura a ras de suelo con un corro de piedras de orilla. */
    private buildPools(floor: DungeonFloor): void {
        if (floor.pools.length === 0) return;
        const water = new StandardMaterial('dPoolWater', this.scene);
        water.diffuseColor = new Color3(0.04, 0.14, 0.17);
        water.emissiveColor = new Color3(0.01, 0.05, 0.07);
        water.specularColor = new Color3(0.55, 0.6, 0.65);
        water.specularPower = 96;
        // Opaca: los lóbulos de un estanque se solapan y con transparencia se vería el cruce.
        water.alpha = 1;
        const rimMats: Matrix[] = [];
        for (const p of floor.pools) {
            // Un disco por círculo del estanque (principal y lóbulos); las piedras de orilla solo
            // donde el borde de un círculo no queda dentro del agua de otro.
            waterCircles(p).forEach((c, ci) => {
                const disc = MeshBuilder.CreateDisc(
                    `dPool-${p.id}-${ci}`,
                    { radius: c.radius, tessellation: 48 },
                    this.scene,
                );
                disc.parent = this.root;
                disc.rotation.x = Math.PI / 2;
                disc.position.set(c.x, 0.012, c.y);
                disc.material = water;
                disc.isPickable = true;
                disc.metadata = { dungeonPool: true } satisfies FeatureMeta;
                const n = Math.max(10, Math.ceil((2 * Math.PI * c.radius) / 0.72));
                for (let k = 0; k < n; k++) {
                    const a = (2 * Math.PI * k) / n;
                    const rr = c.radius + 0.12;
                    const q = { x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr };
                    if (waterDistance(p, q) < 0.05) continue;
                    const s = 0.85 + ((k * 37) % 7) * 0.05;
                    rimMats.push(
                        yawMatrix(q.x, 0, q.y, yawOf(-Math.sin(a), Math.cos(a)), s, 0.8 + ((k * 13) % 5) * 0.1, 1),
                    );
                }
            });
        }
        const th = floor.theme;
        const rim = staticMesh(this.scene, 'd_estanque_piedra', 'dPoolRim');
        rim.parent = this.root;
        rim.material = this.stone('dPoolRimMat', th.wall, 1.1);
        rim.thinInstanceSetBuffer('matrix', packMatrices(rimMats), 16, true);
        rim.isPickable = false;
        rim.receiveShadows = true;
    }

    /** Puertas: postes y dintel de piedra (fijos) y dos hojas de tablones que se abren hacia la sala. */
    private buildDoors(floor: DungeonFloor, openDoors: ReadonlySet<string>): void {
        if (floor.doors.length === 0) return;
        const ts = floor.tileSize;
        const posts: Matrix[] = [];
        const lintels: Matrix[] = [];
        const features: DungeonFeature[] = [];
        // Los postes asoman un poco por los dos lados del muro.
        const depth = (ts + 0.2) / 0.5;
        for (const d of floor.doors) {
            if (floor.map.overrides?.[`door:${d.id}`]?.visible === false) continue;
            const rm = floor.rooms[d.room]!;
            const roomX = (rm.x0 + rm.w / 2) * ts;
            const roomZ = (rm.y0 + rm.h / 2) * ts;
            // Eje del hueco (u) y hacia la sala (n).
            const u = d.horizontal ? { x: 1, z: 0 } : { x: 0, z: 1 };
            const side = d.horizontal ? Math.sign(roomZ - d.y) || 1 : Math.sign(roomX - d.x) || 1;
            const n = d.horizontal ? { x: 0, z: side } : { x: side, z: 0 };
            const half = d.span / 2;
            const yaw = yawOf(u.x, u.z);
            for (const s of [-1, 1])
                posts.push(
                    yawMatrix(d.x + u.x * s * (half - 0.16), 0, d.y + u.z * s * (half - 0.16), yaw, 1, 1, depth),
                );
            lintels.push(yawMatrix(d.x, 0, d.y, yaw, d.span, 1, (ts + 0.24) / 0.52));
            const width = half - DOOR_POST;
            const first = this.leaves.length;
            for (const s of [-1, 1]) {
                // Bisagra junto al poste; cerrada apunta al centro del hueco y abierta, hacia dentro de la sala.
                this.leaves.push({
                    x: d.x + u.x * s * (half - DOOR_POST),
                    z: d.y + u.z * s * (half - DOOR_POST),
                    closed: yawOf(-u.x * s, -u.z * s),
                    open: yawOf(n.x, n.z),
                    width,
                });
                features.push({ kind: 'door', id: d.id });
            }
            const t = openDoors.has(d.id) ? 1 : 0;
            this.doorEls.set(d.id, { leaves: [first, first + 1], t, target: t });
        }
        const th = floor.theme;
        const stone = this.stone('dDoorStone', th.wall, 1.2, true);
        for (const [piece, list] of [
            ['d_puerta_poste', posts],
            ['d_puerta_dintel', lintels],
        ] as const) {
            const m = staticMesh(this.scene, piece, `dDoor-${piece}`);
            m.parent = this.root;
            m.material = stone;
            m.thinInstanceSetBuffer('matrix', packMatrices(list), 16, true);
            m.isPickable = false;
            this.doorFrames.push(m);
        }
        const leaf = staticMesh(this.scene, 'd_puerta_hoja', 'dDoorLeaf');
        leaf.parent = this.root;
        this.doorWood = mat(this.scene, 'dDoorWood', [0.42, 0.27, 0.15], true);
        leaf.material = this.doorWood;
        const leafT = (i: number): number => [...this.doorEls.values()].find((d) => d.leaves.includes(i))?.t ?? 0;
        leaf.thinInstanceSetBuffer(
            'matrix',
            packMatrices(this.leaves.map((l, i) => this.leafMatrix(l, leafT(i)))),
            16,
            false,
        );
        leaf.thinInstanceEnablePicking = true;
        leaf.isPickable = true;
        leaf.metadata = { dungeonFeatures: features } satisfies FeatureMeta;
        leaf.receiveShadows = true;
        goldOutline(leaf);
        this.leafMesh = leaf;
    }

    private leafMatrix(l: Leaf, t: number): Matrix {
        // Giro por el camino corto entre cerrada y abierta.
        let delta = l.open - l.closed;
        while (delta > Math.PI) delta -= 2 * Math.PI;
        while (delta < -Math.PI) delta += 2 * Math.PI;
        const e = t * t * (3 - 2 * t);
        return yawMatrix(l.x, 0, l.z, l.closed + delta * e, l.width, this.leafScaleY, 1);
    }

    /** Jarras, barriles y cajas (thin instances con clic) y sus cascotes al romperse.
     * El numero de piezas (variantes) de cada familia sale del id del rompiente
     * (hash determinista de la cadena), no del indice: al romperse uno, los
     * demas conservan su variante. Barro y duela viajan en su textura, sin
     * tinte de tema: el color ya lo decide el modelista (2026-11-12). */
    private buildBreakables(floor: DungeonFloor, broken: ReadonlySet<string>): void {
        if (floor.breakables.length === 0) return;
        const make = (piece: string, name: string, rgb: Rgb, texture?: string): Mesh => {
            const mesh = staticMesh(this.scene, piece, name);
            mesh.parent = this.root;
            mesh.material = texture
                ? textured(mat(this.scene, `${name}Mat`, [1, 1, 1]), staticTexture(this.scene, texture))
                : mat(this.scene, `${name}Mat`, rgb);
            mesh.receiveShadows = true;
            mesh.isPickable = false;
            return mesh;
        };
        const jarVariants = ['d_jarra', 'd_jarra_alta', 'd_jarra_ancha', 'd_jarra_agrietada'] as const;
        // Sin `d_barril_bajo`: visto desde arriba era una mancha marrón sin aros.
        const barrelVariants = ['d_barril', 'd_caja'] as const;
        // Una malla thin-instanced por variante: las familias no comparten matriz.
        const jarMeshes = jarVariants.map((p, k) => make(p, `dJar${k}`, [0.62, 0.36, 0.22], 'barro'));
        const barrelMeshes = barrelVariants.map((p, k) => make(p, `dBarrel${k}`, [0.46, 0.3, 0.17], 'duela'));
        const hoops = make('d_barril_aros', 'dHoops', [0.16, 0.16, 0.18]);
        const list = (n: number): { mats: Matrix[]; features: DungeonFeature[] }[] =>
            Array.from({ length: n }, () => ({ mats: [], features: [] }));
        const jars = list(jarVariants.length);
        const barrels = list(barrelVariants.length);
        floor.breakables.forEach((b, i) => {
            const override = floor.map.overrides?.[`breakable:${b.id}`];
            const manual = floor.map.manualObjects?.find(
                (o) => o.id === b.id && (o.kind === 'barrel' || o.kind === 'jar'),
            );
            const yaw =
                (override?.rotation ?? manual?.rotation) === undefined
                    ? (i * 2.399) % (2 * Math.PI)
                    : ((override?.rotation ?? manual?.rotation ?? 0) * Math.PI) / 180;
            const s = (0.92 + ((i * 7) % 5) * 0.04) * (override?.scale ?? manual?.scale ?? 1);
            const visible = override?.visible !== false && manual?.visible !== false;
            const gone = broken.has(b.id);
            const variant = hashId(b.id) % (b.kind === 'jar' ? jarVariants.length : barrelVariants.length);
            const l = (b.kind === 'jar' ? jars : barrels)[variant]!;
            // Aros solo sobre el barril alto (variante 0): el bajo ya lleva los de
            // madera modelados y la caja no los admite.
            const meshes =
                b.kind === 'jar' ? [jarMeshes[variant]!] : [barrelMeshes[variant]!, ...(variant === 0 ? [hoops] : [])];
            if (!gone && visible)
                this.breakIndex.set(b.id, { mesh: meshes, index: l.mats.length, pos: b.pos, kind: b.kind });
            l.mats.push(gone || !visible ? Matrix.Scaling(0, 0, 0) : yawMatrix(b.pos.x, 0, b.pos.y, yaw, s, s, s));
            l.features.push({ kind: 'breakable', id: b.id });
            if (gone) this.shardPose(b.pos, yaw, b.kind);
        });
        for (const [meshes, groups] of [
            [jarMeshes, jars],
            [barrelMeshes, barrels],
        ] as const) {
            meshes.forEach((mesh, k) => {
                const l = groups[k]!;
                if (l.mats.length === 0) {
                    mesh.setEnabled(false);
                    return;
                }
                mesh.thinInstanceSetBuffer('matrix', packMatrices(l.mats), 16, false);
                mesh.thinInstanceEnablePicking = true;
                mesh.isPickable = true;
                mesh.metadata = { dungeonFeatures: l.features } satisfies FeatureMeta;
                goldOutline(mesh);
            });
        }
        if (barrels[0]!.mats.length === 0) hoops.setEnabled(false);
        else hoops.thinInstanceSetBuffer('matrix', packMatrices(barrels[0]!.mats), 16, false);
        // Los dos fragmentos existen siempre que hay rompibles: el tipo de cascote
        // que cae depende de lo que se rompa, y cambiar el buffer en vivo es barato.
        this.shardClay = make('d_cascotes', 'dShards', [0.4, 0.26, 0.17], 'barro');
        this.shardClay.thinInstanceSetBuffer('matrix', packMatrices(this.clayMats), 16, false);
        this.shardClay.setEnabled(this.clayMats.length > 0);
        this.shardWood = make('d_cascotes_madera', 'dShardsWood', [0.36, 0.22, 0.12], 'duela');
        this.shardWood.thinInstanceSetBuffer('matrix', packMatrices(this.woodMats), 16, false);
        this.shardWood.setEnabled(this.woodMats.length > 0);
    }

    setDoorOpen(id: string, open: boolean): void {
        const d = this.doorEls.get(id);
        if (d) d.target = open ? 1 : 0;
    }

    /** Cascote coherente con lo roto: barro para jarras, duela para toneles. */
    private shardPose(pos: { x: number; y: number }, yaw: number, kind: 'jar' | 'barrel'): void {
        const m = yawMatrix(pos.x, 0, pos.y, yaw);
        if (kind === 'jar') this.clayMats.push(m);
        else this.woodMats.push(m);
    }

    /** Jarra o barril roto: desaparece y quedan los cascotes de su material. */
    setBroken(id: string): void {
        const b = this.breakIndex.get(id);
        if (!b) return;
        this.breakIndex.delete(id);
        for (const m of b.mesh) m.thinInstanceSetMatrixAt(b.index, Matrix.Scaling(0, 0, 0), true);
        this.shardPose(b.pos, b.index * 1.3, b.kind);
        const shards = b.kind === 'jar' ? this.shardClay : this.shardWood;
        const mats = b.kind === 'jar' ? this.clayMats : this.woodMats;
        if (shards) {
            shards.thinInstanceSetBuffer('matrix', packMatrices(mats), 16, false);
            shards.setEnabled(true);
        }
    }

    private async addChestModel(chest: ChestEls, root: TransformNode): Promise<void> {
        try {
            const model = await chestModel(this.scene);
            if (this.disposed) return;
            // Materiales propios: `dispose()` borra los del piso y el modelo sirve para los siguientes.
            const inst = quietInstantiate(this.scene, model, root.name);
            for (const g of inst.animationGroups) g.stop();
            for (const n of inst.rootNodes) {
                n.parent = root;
                chest.meshes.push(...n.getChildMeshes(false));
            }
            this.chestClips.push(...inst.animationGroups);
            chest.open = inst.animationGroups.find((g) => g.name.endsWith('Abrir')) ?? null;
            for (const m of chest.meshes) {
                m.isPickable = false;
                goldOutline(m);
            }
            // Ya abierto al entrar: sin animación, en su pose final. Si no, cerrado: al
            // cargar, el modelo queda en el primer fotograma del último clip.
            if (chest.opened) this.showOpened(chest, false);
            else chest.open?.start(false, 1, chest.open.from, chest.open.from);
        } catch (err) {
            console.error('[modelos] no se pudo cargar assets/models/cofre.glb', err);
        }
    }

    private showOpened(chest: ChestEls, animated: boolean): void {
        for (const m of chest.meshes) m.renderOutline = false;
        const g = chest.open;
        if (g) g.start(false, 1, animated ? g.from : g.to, g.to);
    }

    /** Feature bajo el cursor (escalera o cofre). */
    pick(x: number, y: number): DungeonFeature | null {
        const hit = this.scene.pick(
            x,
            y,
            (m) =>
                m.isPickable &&
                m.isEnabled() &&
                m.metadata !== null &&
                m.metadata !== undefined &&
                m.isDescendantOf(this.root),
        );
        return hit?.hit ? featureOf(hit.pickedMesh, hit.thinInstanceIndex, hit.pickedPoint) : null;
    }

    setOpened(id: string): void {
        const c = this.chests.get(id);
        if (!c || c.opened) return;
        c.opened = true;
        this.showOpened(c, true);
    }

    /**
     * (DUN-07) Añade un cofre dinámicamente (recompensa del guardián).
     * `pos` es la posición en metros en el plano XZ.
     */
    /**
     * Hilo de retorno: poste luminoso con anillo que devuelve a la boca de la mazmorra. Uno junto
     * a la llegada de cada piso; otro junto al guardián vencido (PN1-26b), con `at`.
     */
    addReturn(pos: { x: number; y: number }, at?: { x: number; y: number }): void {
        if (this.disposed) return;
        const scene = this.scene;
        const ret = glow(scene, 'dReturnMat', [0.3, 0.85, 0.4]);
        const post = MeshBuilder.CreateCylinder('d_returnPost', { height: 1.4, diameter: 0.08 }, scene);
        post.parent = this.root;
        post.position.set(pos.x, 0.7, pos.y);
        post.material = ret;
        goldOutline(post);
        const ring = MeshBuilder.CreateTorus('d_returnRing', { diameter: 0.5, thickness: 0.06 }, scene);
        ring.parent = this.root;
        ring.position.set(pos.x, 0.03, pos.y);
        ring.material = ret;
        ring.isPickable = false;
        if (!at) {
            // El de la llegada queda a los pies de quien entra: sin caja, para no salir sin querer.
            tagPickable([post], { kind: 'return' });
            return;
        }
        // El poste mide 8 cm (unos 9 px): sin caja de clic había que acertarle justo (recorrido PN1-26).
        const hit = MeshBuilder.CreateBox('d_returnHit', { width: 0.9, height: 1.5, depth: 0.9 }, scene);
        hit.parent = this.root;
        hit.position.set(pos.x, 0.75, pos.y);
        hit.isVisible = false; // como la de los cofres: no se dibuja y sigue recibiendo el clic
        tagPickable([post, hit], { kind: 'return', at });
    }

    addChest(id: string, pos: { x: number; y: number }): void {
        if (this.chests.has(id) || this.disposed) return;
        const scene = this.scene;
        const root = new TransformNode(`dChest-${id}`, scene);
        root.parent = this.root;
        root.position.set(pos.x, 0, pos.y);
        root.scaling.setAll(CHEST_SCALE);
        root.rotation.y = 0;
        const hit = MeshBuilder.CreateBox(`dChestHit-${id}`, { width: 1.24, height: 0.8, depth: 0.89 }, scene);
        hit.parent = root;
        hit.position.y = 0.4;
        hit.isVisible = false;
        tagPickable([hit], { kind: 'chest', id });
        const chest: ChestEls = { opened: false, open: null, meshes: [] };
        this.chests.set(id, chest);
        void this.addChestModel(chest, root);
    }

    update(dt: number): void {
        this.time += dt;
        this.fog.update(dt);
        if (this.leafMesh) {
            for (const d of this.doorEls.values()) {
                if (d.t === d.target) continue;
                d.t =
                    d.target > d.t
                        ? Math.min(d.target, d.t + dt / DOOR_OPEN_SECONDS)
                        : Math.max(d.target, d.t - dt / DOOR_OPEN_SECONDS);
                for (const i of d.leaves)
                    this.leafMesh.thinInstanceSetMatrixAt(i, this.leafMatrix(this.leaves[i]!, d.t), true);
            }
        }
        // Fuego: oscilacion asincronica por antorcha (fase por posicion), 4 capas
        // thin-instanced; ver src/render/torchFlame.ts.
        this.torchRig.update(dt);
    }

    dispose(): void {
        this.disposed = true;
        this.torchRig.dispose();
        this.fog.dispose();
        for (const g of this.chestClips) g.dispose();
        disposeWithHalo(this.root);
        // La piedra que el kit dejó sin malla (postes, escalera base).
        for (const { mat: m } of this.stoneMats) m.dispose(false, true);
    }
}

/**
 * Boca de la cripta en el mundo abierto: dos pilares, dintel, losa de bajada
 * oscura y unas piedras alrededor. Toda la pieza responde al clic.
 */
export function buildCryptEntrance(
    scene: Scene,
    def: Pick<DungeonDef, 'entrance'>,
    ground: Pick<HeightField, 'sample'>,
    name = 'cryptEntrance',
    /** Color del montículo: nieve, tierra… (por defecto, el verde de la Cripta). */
    mound: [number, number, number] = [0.3, 0.33, 0.24],
    snow = false,
): TransformNode {
    const e = def.entrance;
    const root = new TransformNode(name, scene);
    root.position.set(e.x, ground.sample(e.x, e.y), e.y);
    // facingDeg en el plano XZ (0 = +X, 90 = +Z) → giro de Babylon alrededor de Y.
    root.rotation.y = -(e.facingDeg * Math.PI) / 180;
    const piece = (name: string, m: StandardMaterial): Mesh => {
        const p = staticMesh(scene, name, `crypt-${name}`);
        p.material = m;
        p.parent = root;
        return p;
    };
    const monticulo = piece('d_entrada_monticulo', mat(scene, 'cryptMoundMat', mound));
    if (snow) {
        // La nieve es redonda: se sueldan los vértices para que no se le vean las caras.
        monticulo.makeGeometryUnique();
        monticulo.forceSharedVertices();
        monticulo.createNormals(true);
    }
    const parts = [
        piece('d_entrada', textured(mat(scene, 'cryptStone', [0.46, 0.45, 0.48], true), staticTexture(scene, 'muro'))),
        piece('d_entrada_boca', glow(scene, 'cryptDark', [0.01, 0.01, 0.015])),
        monticulo,
        piece('d_entrada_runa', glow(scene, 'cryptRune', [0.35, 0.6, 1.0])),
    ];
    tagPickable(parts, { kind: 'entrance' });
    return root;
}

/** Feature de la boca de la cripta bajo el cursor. */
export function pickEntrance(scene: Scene, root: TransformNode, x: number, y: number): boolean {
    const hit = scene.pick(x, y, (m) => m.isPickable && m.isEnabled() && m.isDescendantOf(root));
    return hit?.hit ?? false;
}
