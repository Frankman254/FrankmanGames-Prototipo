// CREADOR-02 (creador, 2026-12-24): cejas con grosor y más formas, y rubor y pecas con su propio
// deslizador. Todo es del proyecto: las cejas nuevas son la ceja natural del modelo doblada por
// código, y el rubor y las pecas se pintan aquí sobre un lienzo que va encima de la piel, así
// se combinan con cualquier marca de cara y con cualquier tono.
import {
    Color3,
    DynamicTexture,
    MorphTarget,
    MorphTargetManager,
    PBRMaterial,
    Texture,
    VertexBuffer,
    type AbstractMesh,
    type Mesh,
    type Scene,
} from '@babylonjs/core';

/** Formas de ceja que no traen malla: curva sobre la natural, de dentro (t = 0) a fuera (t = 1). */
export interface BrowBend {
    /** Desplazamiento a lo alto, en fracción del largo de la ceja. */
    lift(t: number): number;
    /** Largo respecto a la natural (1 = igual); se recorta por fuera. */
    length: number;
    /** Grosor propio de la forma, por el del deslizador. */
    weight(t: number): number;
}

const flat = (): number => 1;
/** La natural sube de dentro a fuera un ~36 % de su largo. */
const NATURAL_RISE = 0.34;
export const BROW_BENDS: Readonly<Record<string, BrowBend>> = {
    straight: { lift: (t) => -NATURAL_RISE * (t - 0.5) * 0.8, length: 1, weight: flat },
    angled: {
        lift: (t) => (t < 0.72 ? 0.2 * t - 0.08 : 0.064 - 0.62 * (t - 0.72)),
        length: 1,
        weight: (t) => 1.25 - 0.45 * t,
    },
    round: { lift: (t) => -NATURAL_RISE * t * 0.75 + 0.22 * Math.sin(Math.PI * t), length: 1, weight: flat },
    sad: { lift: (t) => -NATURAL_RISE * (t - 0.5) * 1.7, length: 0.95, weight: flat },
    short: { lift: (t) => -0.05 * t, length: 0.62, weight: (t) => 1.45 - 0.35 * t },
};

/** Malla de ceja que usa un estilo: la suya si la trae el modelo, o la natural doblada. */
export function browPiece(style: string | undefined): string {
    const s = style ?? 'natural';
    return `Ceja_${s in BROW_BENDS ? 'natural' : s}`;
}

/**
 * Multiplicador del grosor para el deslizador (-1…1). El centro ya engorda algo la tira del modelo:
 * con el borde fundido se ve más fina que recortada. Del extremo fino al grueso va casi diez veces.
 */
export function browThickness(v: number): number {
    return v >= 0 ? 1.5 + v * 3.7 : 1.5 + v * 0.95;
}

/**
 * Posiciones de las dos cejas con otra forma y grosor. La malla es una tira por ceja: cada columna
 * comparte la U. El grosor aleja los vértices del centro de su columna, y la forma mueve la columna
 * a lo largo de sí misma, que es tangente a la frente: la ceja no se hunde ni se despega.
 */
export function shapeBrows(
    positions: ArrayLike<number>,
    uvs: ArrayLike<number>,
    thickness: number,
    bend?: BrowBend,
): Float32Array {
    const out = Float32Array.from(positions);
    const columns = new Map<string, number[]>();
    for (let i = 0; i < positions.length / 3; i++) {
        const key = `${positions[i * 3]! > 0 ? 'a' : 'b'}${Math.round(uvs[i * 2]! * 250)}`;
        const c = columns.get(key);
        if (c) c.push(i);
        else columns.set(key, [i]);
    }
    let inner = Infinity;
    let outer = 0;
    for (let i = 0; i < positions.length; i += 3) {
        inner = Math.min(inner, Math.abs(positions[i]!));
        outer = Math.max(outer, Math.abs(positions[i]!));
    }
    const span = outer - inner || 1;
    const cols = [...columns.values()].map((ids) => {
        const c = [0, 0, 0];
        for (const i of ids) for (let k = 0; k < 3; k++) c[k]! += positions[i * 3 + k]! / ids.length;
        // Sentido de la columna hacia arriba.
        let lo = ids[0]!;
        let hi = ids[0]!;
        for (const i of ids) {
            if (positions[i * 3 + 1]! < positions[lo * 3 + 1]!) lo = i;
            if (positions[i * 3 + 1]! > positions[hi * 3 + 1]!) hi = i;
        }
        const up = [0, 1, 2].map((k) => positions[hi * 3 + k]! - positions[lo * 3 + k]!);
        const len = Math.hypot(up[0]!, up[1]!, up[2]!) || 1;
        return { ids, c, up: up.map((v) => v / len), len, t: (Math.abs(c[0]!) - inner) / span };
    });
    for (const col of cols) {
        const side = Math.sign(col.c[0]!) || 1;
        const w = thickness * (bend?.weight(col.t) ?? 1);
        // Al engordar crece sobre todo hacia la frente: hacia abajo se juntaba con las pestañas.
        const lift = (bend?.lift(col.t) ?? 0) * span + Math.max(0, w - 1.5) * col.len * 0.3;
        // Acortar: la columna viaja por la propia ceja (interpolando entre columnas del mismo lado).
        let at = col.c;
        if (bend && bend.length < 1) {
            const want = col.t * bend.length;
            const same = cols.filter((o) => Math.sign(o.c[0]!) === side).sort((a, b) => a.t - b.t);
            const j = Math.max(
                1,
                same.findIndex((o) => o.t >= want),
            );
            const a = same[j - 1]!;
            const b = same[j] ?? a;
            const f = b.t > a.t ? Math.max(0, (want - a.t) / (b.t - a.t)) : 0;
            at = [0, 1, 2].map((k) => a.c[k]! + (b.c[k]! - a.c[k]!) * f);
        }
        for (const i of col.ids)
            for (let k = 0; k < 3; k++)
                out[i * 3 + k] = at[k]! + col.up[k]! * lift + (positions[i * 3 + k]! - col.c[k]!) * w;
    }
    return out;
}

const LASH = new Color3(0.035, 0.02, 0.018);

/** Lo que hace falta de un material de la cara para arreglar su transparencia. */
export type FaceMaterial = Pick<
    PBRMaterial,
    'name' | 'albedoColor' | 'transparencyMode' | 'metallic' | 'roughness' | 'useRadianceOverAlpha' | 'useSpecularOverAlpha'
>;

/**
 * Línea de ojos, pestañas y brillos vienen metálicos en el GLB y reflejaban el cielo también donde
 * su textura es transparente: un antifaz blanquecino alrededor de los ojos (se veía de cerca). Y las
 * cejas venían recortadas a píxel entero, dentadas: pasan a fundirse por su borde.
 */
export function softenFaceAlpha(mat: FaceMaterial): void {
    if (/_ceja:hair/.test(mat.name)) mat.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    if (mat.transparencyMode !== PBRMaterial.PBRMATERIAL_ALPHABLEND) return;
    // La línea y las pestañas son grises neutros, para teñir: castaño casi negro.
    if (/Eyeline|Eyelash/.test(mat.name)) mat.albedoColor = LASH.clone();
    mat.metallic = 0;
    mat.roughness = 1;
    mat.useRadianceOverAlpha = false;
    mat.useSpecularOverAlpha = false;
}

/** Aplica forma y grosor a las cejas de esta copia (morph propio: la geometría es de todas). */
export function applyBrows(mesh: Mesh, style: string | undefined, thickness: number): void {
    const bend = style ? BROW_BENDS[style] : undefined;
    // «Pobladas» es una tira algo más alta que la natural, pero con el borde fundido apenas se notaba.
    const k = browThickness(thickness) * (style === 'thick' ? 1.8 : 1);
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
    const uv = mesh.getVerticesData(VertexBuffer.UVKind);
    if (!pos || !uv) return;
    const mgr = mesh.morphTargetManager ?? new MorphTargetManager(mesh.getScene());
    const target = new MorphTarget('ceja', 1, mesh.getScene());
    target.setPositions(shapeBrows(pos, uv, k, bend));
    const first = mgr.numTargets > 0 ? mgr.getTarget(0) : null;
    const nor = mesh.getVerticesData(VertexBuffer.NormalKind);
    if (first?.hasNormals && nor) target.setNormals(nor);
    if (first?.hasUVs) target.setUVs(uv);
    mgr.addTarget(target);
    if (!mesh.morphTargetManager) mesh.morphTargetManager = mgr;
}

/** Dónde caen las mejillas en la textura de cada cabeza (fracción del ancho y del alto). */
export interface CheekMap {
    dx: number;
    y: number;
    rx: number;
    ry: number;
}
const CHEEKS: Readonly<Record<'m' | 'f', CheekMap>> = {
    m: { dx: 0.17, y: 0.655, rx: 0.085, ry: 0.05 },
    f: { dx: 0.15, y: 0.665, rx: 0.085, ry: 0.052 },
};

export function cheekMap(file: string): CheekMap {
    return CHEEKS[/_f\.glb$/.test(file) ? 'f' : 'm'];
}

export interface Freckle {
    x: number;
    y: number;
    r: number;
    a: number;
}

/** Pecas repartidas por mejillas y nariz; siempre las mismas. A más intensidad, más y más marcadas. */
export function frecklesFor(map: CheekMap, amount: number): Freckle[] {
    let seed = 20261224;
    const rnd = (): number => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
    };
    const out: Freckle[] = [];
    const total = 64;
    for (let i = 0; i < total; i++) {
        const nose = i % 6 === 0;
        const side = i % 2 ? 1 : -1;
        const ang = rnd() * Math.PI * 2;
        const rad = Math.sqrt(rnd());
        const x = nose ? 0.5 + (rnd() - 0.5) * 0.09 : 0.5 + side * (map.dx - 0.01 + Math.cos(ang) * rad * 0.085);
        const y = nose ? map.y - 0.03 + (rnd() - 0.5) * 0.025 : map.y - 0.018 + Math.sin(ang) * rad * 0.032;
        const r = 0.0017 + rnd() * 0.0022;
        const a = 0.45 + rnd() * 0.45;
        if (i < total * (0.3 + 0.7 * amount)) out.push({ x, y, r, a: a * (0.45 + 0.55 * amount) });
    }
    return out;
}

const SIZE = 1024;

/** Capa fina con rubor y pecas, pegada a la piel de la cara. Devuelve la malla, o null si no hay nada. */
export function addFaceOverlay(
    skin: Mesh,
    file: string,
    blush: number,
    freckles: number,
    scene: Scene,
): AbstractMesh | null {
    if (blush <= 0 && freckles <= 0) return null;
    const mesh = skin.clone(`${skin.name}_maquillaje`, skin.parent, true);
    if (!mesh) return null;
    mesh.skeleton = skin.skeleton;
    mesh.morphTargetManager = skin.morphTargetManager;
    mesh.isPickable = false;
    const map = cheekMap(file);
    const tex = new DynamicTexture('maquillaje', SIZE, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
    tex.hasAlpha = true;
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    // El fondo transparente lleva ya el color, para que el filtrado no oscurezca los bordes.
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (blush > 0)
        for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate((0.5 + side * map.dx) * SIZE, map.y * SIZE);
            ctx.scale(map.rx * SIZE, map.ry * SIZE);
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
            for (const [stop, k] of [
                [0, 1],
                [0.35, 0.82],
                [0.7, 0.3],
                [1, 0],
            ] as const)
                g.addColorStop(stop, `rgba(222, 72, 70, ${(0.62 * blush * k).toFixed(3)})`);
            ctx.fillStyle = g;
            ctx.fillRect(-1, -1, 2, 2);
            ctx.restore();
        }
    if (freckles > 0)
        for (const f of frecklesFor(map, freckles)) {
            ctx.fillStyle = `rgba(92, 44, 26, ${f.a.toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(f.x * SIZE, f.y * SIZE, f.r * SIZE, f.r * SIZE * 0.85, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    // Las UV del glTF van de arriba abajo, igual que el lienzo sin voltear.
    tex.update(false);
    const mat = new PBRMaterial('maquillaje', scene);
    mat.albedoTexture = tex;
    mat.useAlphaFromAlbedoTexture = true;
    mat.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    softenFaceAlpha(mat);
    mat.disableDepthWrite = true;
    mat.zOffset = -1;
    const base = skin.material as PBRMaterial | null;
    if (base) {
        mat.backFaceCulling = base.backFaceCulling;
        mat.sideOrientation = base.sideOrientation;
        mat.environmentIntensity = base.environmentIntensity;
        mat.directIntensity = base.directIntensity;
    }
    mesh.material = mat;
    // Se suelta con la malla: ni el lienzo ni el material los comparte nadie.
    mesh.onDisposeObservable.add(() => mat.dispose(false, true));
    return mesh;
}
