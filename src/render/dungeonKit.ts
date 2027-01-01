// Kits de mazmorra por tema (CDX-MAZ-01…10, Codex): suelos, muros, esquinas, remates, marcos y luces
// de `assets/models/mazmorra_<tema>.glb`. Se leen al hacer falta (un piso usa uno solo) y se montan
// con thin instances repartidas por trozos de piso, para que la cámara descarte lo que no ve.
import {
    Color3,
    Matrix,
    Mesh,
    Quaternion,
    StandardMaterial,
    Texture,
    Vector3,
    VertexBuffer,
    type Scene,
    type TransformNode,
} from '@babylonjs/core';
import { Rng } from '../core/rng';
import type { Rgb } from '../data/dungeonSchema';
import { tilePattern, type TileStyle } from '../world/dungeonFloorArt';
import type { DungeonFloor } from '../world/dungeon';
import { bentPiece, wallSlots } from './dungeonWalls';
import type { WallOutline } from '../world/dungeonContour';
import { liftWallShade, sealNiches, warmCap } from './dungeonKitTouch';
import { OcclusionPlugin } from './occlusion';
import { MAX_SCENE_LIGHTS } from './sceneLights';
import { parseStaticGlb, registerStaticPiece, staticGeometry, staticMesh, type StaticGeometry } from './staticModels';

const KIT_URLS: Record<string, string> = import.meta.glob('/assets/models/mazmorra_*.glb', {
    query: '?url',
    import: 'default',
    eager: true,
});

/** Medidas del contrato de Codex: baldosa, alto del muro y boca del marco de puerta (m). */
const KIT_TILE = 1.5;
const KIT_WALL_HEIGHT = 3.2;
const KIT_DOOR_SPAN = 4.5;
/** Lado (en baldosas) de cada trozo de piso que la cámara puede descartar. */
const CHUNK = 14;
/** Lo que asoma el relieve del muro hacia la sala, y la esquina sobre los muros que tapa (m). */
const WALL_PROUD = 0.05;
const CORNER_PROUD = 0.035;
/**
 * Claridad mínima (luminancia lineal) del suelo: por debajo, la luz de las antorchas no lo aclara
 * (creador, 2026-12-24). El kit `losa` es anterior a esa regla y se entregó con 0,18.
 */
const MIN_FLOOR_ALBEDO = 0.39;
/**
 * Saturación que conserva el color del kit: el acabado del juego (contraste y color) la vuelve a subir,
 * y sin esto el gris azulado de `losa` salía azul y el ocre del osario, naranja.
 */
const KIT_SATURATION = 0.72;
const DARK_KIT_SATURATION = 0.4;
/** Los muebles, un poco menos: la madera salía naranja encendida. */
const PROP_SATURATION = 0.5;
/** Tono del suelo: deja margen para que se note la luz al acercarse sin quemarse junto al jugador. */
const FLOOR_TINT = 0.86;
/** Suelos con dibujo que sigue una dirección (vías, alfombra): van en hileras seguidas, no sueltos. */
const RUNNERS: Record<string, { variant: 'a' | 'b' | 'c'; along: 'x' | 'z'; every: number }> = {
    mina: { variant: 'b', along: 'z', every: 8 },
    casona: { variant: 'c', along: 'x', every: 7 },
};

export interface DungeonKit {
    /** Tema («losa»…): las piezas se llaman `dz_<theme>_…`. */
    theme: string;
    /** Color medio del muro en el espacio del material, para lo que se tiñe a juego (escaleras, orillas). */
    stone: Rgb;
    /** Dónde arde la llama en la pieza `luz`: [hacia la sala, altura]. */
    flame: [number, number];
    normalUrl: string | null;
    colorUrl: string | null;
}

const kits = new Map<string, DungeonKit>();
const loading = new Map<string, Promise<DungeonKit | null>>();

const lum = (c: Float32Array, i: number): number => 0.2126 * c[i]! + 0.7152 * c[i + 1]! + 0.0722 * c[i + 2]!;

/** Claridad media (lineal) de las caras que miran arriba de un suelo. */
function floorAlbedo(g: StaticGeometry): number {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < g.colors!.length / 4; i++) {
        if (g.normals[i * 3 + 1]! < 0.7 || g.positions[i * 3 + 1]! < -0.02) continue;
        sum += lum(g.colors!, i * 4);
        n++;
    }
    return n ? sum / n : 1;
}

/** URL de una imagen incrustada en el GLB (relieve o color). */
function embeddedImage(data: ArrayBuffer, which: 'normal' | 'color'): string | null {
    const jsonLength = new DataView(data).getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, jsonLength))) as {
        materials?: Array<{
            normalTexture?: { index: number };
            pbrMetallicRoughness?: { baseColorTexture?: { index: number } };
        }>;
        textures?: Array<{ source: number }>;
        images?: Array<{ bufferView: number; mimeType: string }>;
        bufferViews: Array<{ byteOffset?: number; byteLength: number }>;
    };
    const m = json.materials?.[0];
    const index = which === 'normal' ? m?.normalTexture?.index : m?.pbrMetallicRoughness?.baseColorTexture?.index;
    if (index === undefined) return null;
    const image = json.images![json.textures![index]!.source]!;
    const bv = json.bufferViews[image.bufferView]!;
    const start = 20 + jsonLength + 8 + (bv.byteOffset ?? 0);
    return URL.createObjectURL(new Blob([data.slice(start, start + bv.byteLength)], { type: image.mimeType }));
}

/** Registra un kit ya leído. El color del GLB es lineal; el material del juego lo quiere en gamma. */
export function registerDungeonKit(name: string, data: ArrayBuffer): DungeonKit {
    const old = kits.get(name);
    if (old) return old;
    const theme = name.replace(/^mazmorra_/, '');
    const pieces = parseStaticGlb(data);
    const floors = ['a', 'b', 'c'].map((v) => pieces.get(`dz_${theme}_suelo_${v}`));
    if (floors.some((g) => !g?.colors)) throw new Error(`[modelos] ${name}: faltan suelos o su color`);
    const albedo = floors.reduce((s, g) => s + floorAlbedo(g!), 0) / floors.length;
    const gain = Math.max(1, MIN_FLOOR_ALBEDO / albedo);
    for (const [piece, g] of pieces) {
        // El suelo sube hasta el mínimo; muros y adornos la mitad (en escala de luz), para no perder el contraste.
        const k = piece.includes('_suelo_') ? gain : Math.sqrt(gain);
        const sat = gain > 1.5 ? DARK_KIT_SATURATION : piece.includes('_prop_') ? PROP_SATURATION : KIT_SATURATION;
        if (g.colors)
            for (let i = 0; i < g.colors.length; i += 4) {
                const grey = lum(g.colors, i);
                for (let j = 0; j < 3; j++)
                    g.colors[i + j] = Math.min(1, (grey + (g.colors[i + j]! - grey) * sat) * k) ** (1 / 2.2);
            }
        if (/_(remate|marco_puerta|esquina_int|esquina_ext)$/.test(piece)) warmCap(g, theme === 'losa');
        registerStaticPiece(piece, g);
    }
    const wall = pieces.get(`dz_${theme}_muro_a`)!.colors!;
    const stone: Rgb = [0, 0, 0];
    for (let i = 0; i < wall.length; i += 4) for (let j = 0; j < 3; j++) stone[j]! += (wall[i + j]! * 4) / wall.length;
    for (const [piece, g] of pieces) if (piece.includes('_muro_')) liftWallShade(g, stone);
    const niche = theme === 'losa' ? pieces.get('dz_losa_muro_c') : undefined;
    if (niche) registerStaticPiece('dz_losa_muro_c', sealNiches(niche, stone));
    const kit: DungeonKit = {
        theme,
        stone,
        // Medidas de los visores de Codex; `losa` lleva la lámpara más baja que las demás.
        flame: theme === 'losa' ? [0.208, 0.365] : [0.265, 0.545],
        normalUrl: embeddedImage(data, 'normal'),
        colorUrl: embeddedImage(data, 'color'),
    };
    kits.set(name, kit);
    return kit;
}

export function readyDungeonKit(name: string | undefined): DungeonKit | null {
    return name === undefined ? null : (kits.get(name) ?? null);
}

/** Lee el kit una sola vez. Null si no existe o no se pudo leer: el piso se queda con el kit base. */
export function loadDungeonKit(name: string | undefined): Promise<DungeonKit | null> {
    if (name === undefined) return Promise.resolve(null);
    const ready = kits.get(name);
    if (ready) return Promise.resolve(ready);
    const url = KIT_URLS[`/assets/models/${name}.glb`];
    if (!url) return Promise.resolve(null);
    let p = loading.get(name);
    if (!p) {
        p = (async () => {
            const res = await fetch(url);
            if (!res.ok) throw new Error(`${res.status}`);
            return registerDungeonKit(name, await res.arrayBuffer());
        })().catch((e: unknown) => {
            console.warn(`[modelos] no se pudo leer ${name}.glb; el piso usa el kit base`, e);
            return null;
        });
        loading.set(name, p);
    }
    return p;
}

/** Giro Y que lleva el eje X local a (dx, dz). */
const yawTo = (dx: number, dz: number): number => Math.atan2(-dz, dx);

export interface KitCorner {
    x: number;
    z: number;
    yaw: number;
}

/** Cara de muro: baldosa de roca (c, r) y normal hacia el suelo. */
export interface WallFace {
    c: number;
    r: number;
    dx: number;
    dz: number;
}

/** Caras de roca que lindan con suelo. */
export function wallFaces(f: Pick<DungeonFloor, 'cells' | 'cols' | 'rows' | 'wallTiles'>): WallFace[] {
    const open = (c: number, r: number): boolean =>
        c >= 0 && r >= 0 && c < f.cols && r < f.rows && f.cells[r * f.cols + c] === 1;
    return f.wallTiles.flatMap(({ c, r }) =>
        (
            [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ] as const
        )
            .filter(([dx, dz]) => open(c + dx, r + dz))
            .map(([dx, dz]) => ({ c, r, dx, dz })),
    );
}

/**
 * Esquinas del piso. `ext`: el canto de roca que asoma a la sala; `int`: el rincón entre dos muros.
 * `half` es medio grosor de la pieza: su cara queda `CORNER_PROUD` por delante de la de los muros.
 */
export function kitCorners(
    f: Pick<DungeonFloor, 'cells' | 'cols' | 'rows' | 'tileSize'>,
    half: number,
): { ext: KitCorner[]; int: KitCorner[] } {
    const ts = f.tileSize;
    const open = (c: number, r: number): boolean =>
        c >= 0 && r >= 0 && c < f.cols && r < f.rows && f.cells[r * f.cols + c] === 1;
    const inset = ts / 2 + WALL_PROUD + CORNER_PROUD - half;
    const outset = ts / 2 - WALL_PROUD - CORNER_PROUD + half;
    const ext: KitCorner[] = [];
    const int: KitCorner[] = [];
    for (let r = 0; r < f.rows; r++)
        for (let c = 0; c < f.cols; c++)
            for (const dx of [-1, 1])
                for (const dz of [-1, 1]) {
                    const x = (c + 0.5) * ts;
                    const z = (r + 0.5) * ts;
                    const sx = open(c + dx, r);
                    const sz = open(c, r + dz);
                    // El modelo exterior apunta su canto a (+X, +Z); el interior abre su rincón hacia (+X, −Z).
                    if (!open(c, r) && sx && sz)
                        ext.push({ x: x + dx * inset, z: z + dz * inset, yaw: yawTo(dx, dz) - yawTo(1, 1) });
                    else if (open(c, r) && !sx && !sz)
                        int.push({ x: x + dx * outset, z: z + dz * outset, yaw: yawTo(-dx, -dz) - yawTo(1, -1) });
                }
    return { ext, int };
}

/** Como `kitCorners`, sólo con las esquinas que el contorno deja en ángulo recto. */
function squareCorners(outline: WallOutline, ts: number, half: number): { ext: KitCorner[]; int: KitCorner[] } {
    const ext: KitCorner[] = [];
    const int: KitCorner[] = [];
    for (const { p, u, v, kind } of outline.square) {
        const dx = -(u.x + v.x);
        const dz = -(u.y + v.y);
        const out = WALL_PROUD + CORNER_PROUD - half;
        if (kind === 'canto') ext.push({ x: p.x + dx * out, z: p.y + dz * out, yaw: yawTo(dx, dz) - yawTo(1, 1) });
        else int.push({ x: p.x - dx * out, z: p.y - dz * out, yaw: yawTo(-dx, -dz) - yawTo(1, -1) });
    }
    return { ext, int };
}

/** Material de un kit: el color viaja en los vértices y el relieve, en su textura. */
export function kitMaterial(scene: Scene, kit: DungeonKit, name: string, occluding: boolean): StandardMaterial {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.White();
    m.specularColor = new Color3(0.04, 0.04, 0.04);
    m.maxSimultaneousLights = MAX_SCENE_LIGHTS;
    if (kit.normalUrl) m.bumpTexture = new Texture(kit.normalUrl, scene);
    if (kit.colorUrl) m.diffuseTexture = new Texture(kit.colorUrl, scene);
    if (occluding) {
        // El recorte de oclusión abre huecos en el muro: por dentro también se ve.
        m.backFaceCulling = false;
        m.twoSidedLighting = true;
        new OcclusionPlugin(m);
    }
    m.freeze();
    return m;
}

function matrixAt(x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1): Matrix {
    return Matrix.Compose(new Vector3(sx, sy, sz), Quaternion.RotationAxis(Vector3.Up(), yaw), new Vector3(x, y, z));
}

/** Suma piezas a un mapa pieza+trozo → instancias y crea al final una malla por cada uno. */
class ChunkedPieces {
    private readonly lists = new Map<
        string,
        { piece: string; mats: Matrix[]; tints: number[]; material: StandardMaterial }
    >();

    constructor(
        private readonly scene: Scene,
        private readonly parent: TransformNode,
        private readonly size: number,
    ) {}

    add(piece: string, material: StandardMaterial, m: Matrix, tint = 1): void {
        const key = `${piece}@${Math.floor(m.m[12]! / this.size)},${Math.floor(m.m[14]! / this.size)}`;
        let l = this.lists.get(key);
        if (!l) this.lists.set(key, (l = { piece, mats: [], tints: [], material }));
        l.mats.push(m);
        l.tints.push(tint);
    }

    build(): void {
        for (const [key, l] of this.lists) {
            const mesh: Mesh = staticMesh(this.scene, l.piece, `dKit-${key}`);
            mesh.parent = this.parent;
            mesh.material = l.material;
            const mats = new Float32Array(l.mats.length * 16);
            l.mats.forEach((m, i) => m.copyToArray(mats, i * 16));
            mesh.thinInstanceSetBuffer('matrix', mats, 16, true);
            if (l.tints.some((t) => t !== 1)) {
                const colors = new Float32Array(l.tints.length * 4);
                l.tints.forEach((t, i) => colors.set([t, t, t, 1], i * 4));
                mesh.thinInstanceSetBuffer('color', colors, 4, true);
            }
            mesh.receiveShadows = true;
            mesh.isPickable = false;
        }
    }
}

/** Mitad del grosor de una pieza de muro (hacia su +X). */
const reach = (piece: string): number => {
    const p = staticGeometry(piece)!.positions;
    let max = 0;
    for (let i = 0; i < p.length; i += 3) max = Math.max(max, p[i]!);
    return max;
};

/**
 * Monta suelo, muros, esquinas, remates, marcos de puerta y lámparas del kit bajo `parent`.
 * `isFloor` dice qué baldosas llevan losa (no las del agua ni las del hueco de una escalera).
 */
export function buildKitShell(
    scene: Scene,
    parent: TransformNode,
    kit: DungeonKit,
    floor: DungeonFloor,
    wallHeight: number,
    floorTiles: ReadonlyArray<{ x: number; z: number }>,
    lampY: number,
): void {
    const ts = floor.tileSize;
    const k = ts / KIT_TILE;
    const hk = wallHeight / KIT_WALL_HEIGHT;
    const id = (piece: string): string => `dz_${kit.theme}_${piece}`;
    const pieces = new ChunkedPieces(scene, parent, CHUNK * ts);
    const floorMat = kitMaterial(scene, kit, 'dKitFloorMat', false);
    const wallMat = kitMaterial(scene, kit, 'dKitWallMat', true);
    const rng = new Rng(floor.index * 31 + 5);
    const variant = (): 'a' | 'b' | 'c' => (['a', 'b', 'c'] as const)[Math.min(2, Math.floor(rng.range(0, 3)))]!;

    const run = RUNNERS[kit.theme];
    const plain = (['a', 'b', 'c'] as const).filter((v) => v !== run?.variant);
    // En las salas manda el patrón (MAZ-DISENO-01): dos losas del kit que se alternan. Las vías y la
    // alfombra quedan para los pasillos.
    const pattern = tilePattern(floor);
    const styleAt = (t: { x: number; z: number }): TileStyle | null =>
        pattern(Math.floor(t.x / ts), Math.floor(t.z / ts));
    const [first, second] = [plain[floor.index % plain.length]!, plain[(floor.index + 1) % plain.length]!];
    const floorVariant = (t: { x: number; z: number }, style: TileStyle | null): string => {
        const v = variant();
        if (style) return style.second ? second : first;
        if (!run) return v;
        const across = Math.floor((run.along === 'x' ? t.z : t.x) / ts);
        return across % run.every === 3 ? run.variant : v === run.variant ? plain[Math.floor(t.x + t.z) % 2]! : v;
    };
    for (const t of floorTiles) {
        const style = styleAt(t);
        pieces.add(
            id(`suelo_${floorVariant(t, style)}`),
            floorMat,
            matrixAt(t.x, 0, t.z, 0, k, 1, k),
            (FLOOR_TINT - rng.range(0, floor.theme.floorVariation)) * (style?.shade ?? 1),
        );
    }

    // Las tres variantes se alinean por la cara del muro: si se midiera lo que asoman raíces y tuberías,
    // esa pared quedaría 20 cm hundida, con una ranura negra al pie y juntas abiertas a los lados.
    const wallHalf = Math.min(reach(id('muro_a')), reach(id('muro_b')), reach(id('muro_c')));
    const outline = floor.outline;
    if (outline) {
        // MAZ-DISENO-01: los muros siguen el contorno redondeado.
        const put = (
            piece: string,
            half: number,
            y: number,
            slot: ReturnType<typeof wallSlots>[number],
            sy: number,
        ): void => {
            const yaw = yawTo(slot.dx, slot.dz);
            const face = half - WALL_PROUD;
            if (slot.bend) {
                pieces.add(
                    bentPiece(piece, slot.bend, KIT_TILE, face),
                    wallMat,
                    matrixAt(slot.x, y, slot.z, yaw, 1, sy, 1),
                );
                return;
            }
            const m = matrixAt(slot.x - slot.dx * face, y, slot.z - slot.dz * face, yaw, 1, sy, slot.stretch * k);
            pieces.add(piece, wallMat, m);
        };
        for (const slot of wallSlots(outline, ts)) {
            const v = variant();
            put(id(`muro_${v}`), wallHalf, 0, slot, hk);
            put(id('remate'), wallHalf, wallHeight, slot, 1);
        }
    }
    for (const f of outline ? [] : wallFaces(floor)) {
        const v = variant();
        const x = (f.c + 0.5) * ts;
        const z = (f.r + 0.5) * ts;
        const yaw = yawTo(f.dx, f.dz);
        const off = ts / 2 + WALL_PROUD - wallHalf;
        pieces.add(id(`muro_${v}`), wallMat, matrixAt(x + f.dx * off, 0, z + f.dz * off, yaw, 1, hk, k));
        const top = ts / 2 + WALL_PROUD - wallHalf;
        pieces.add(id('remate'), wallMat, matrixAt(x + f.dx * top, wallHeight, z + f.dz * top, yaw, 1, 1, k));
    }
    const cornerHalf = reach(id('esquina_ext'));
    const corners = outline ? squareCorners(outline, ts, cornerHalf) : kitCorners(floor, cornerHalf);
    for (const c of corners.ext) pieces.add(id('esquina_ext'), wallMat, matrixAt(c.x, 0, c.z, c.yaw, 1, hk, 1));
    for (const c of corners.int) pieces.add(id('esquina_int'), wallMat, matrixAt(c.x, 0, c.z, c.yaw, 1, hk, 1));

    for (const d of floor.doors) {
        if (floor.map.overrides?.[`door:${d.id}`]?.visible === false) continue;
        // Un marco por cada cara del muro, mirando hacia fuera.
        for (const s of [-1, 1]) {
            const x = d.x + (d.horizontal ? 0 : (s * ts) / 2);
            const z = d.y + (d.horizontal ? (s * ts) / 2 : 0);
            const yaw = (d.horizontal ? 0 : Math.PI / 2) + (s > 0 ? Math.PI : 0);
            pieces.add(id('marco_puerta'), wallMat, matrixAt(x, 0, z, yaw, d.span / KIT_DOOR_SPAN, hk, 1));
        }
    }
    for (const t of floor.torches)
        pieces.add(
            id('luz'),
            wallMat,
            matrixAt(t.x + t.nx * WALL_PROUD, lampY, t.y + t.ny * WALL_PROUD, yawTo(t.nx, t.ny)),
        );
    pieces.build();
}

/** Lleva los colores horneados de una pieza hacia el gris (`keep` = saturación que conserva). */
export function muteColors(mesh: Mesh, keep: number): void {
    const colors = mesh.getVerticesData(VertexBuffer.ColorKind);
    if (!colors) return;
    const out = new Float32Array(colors);
    for (let i = 0; i < out.length; i += 4) {
        const grey = lum(out, i);
        for (let j = 0; j < 3; j++) out[i + j] = grey + (out[i + j]! - grey) * keep;
    }
    mesh.setVerticesData(VertexBuffer.ColorKind, out);
}

/** Escalera corta de subida del kit, encajada en la huella de la base (2,2 × 2,2 m, sube hacia +X). */
export function kitUpStairs(scene: Scene, kit: DungeonKit, at: { x: number; y: number; rotation: number }): Mesh {
    const mesh = staticMesh(scene, `dz_${kit.theme}_subida`, 'dUpStairs');
    mesh.position.set(at.x, 0, at.y);
    mesh.rotation.y = at.rotation + Math.PI / 2;
    mesh.scaling.set(2.1 / KIT_TILE, 0.85, 2.2 / 3.2);
    mesh.material = kitMaterial(scene, kit, 'dKitStairMat', false);
    mesh.receiveShadows = true;
    return mesh;
}

/** Separación y altura de la llama sobre el ancla de la lámpara del kit. */
export function kitFlame(kit: DungeonKit): { offset: number; height: number } {
    return { offset: kit.flame[0] + WALL_PROUD, height: kit.flame[1] + 0.06 };
}
