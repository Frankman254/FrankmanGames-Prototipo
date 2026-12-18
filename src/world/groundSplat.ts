// TEX-INT-01: qué textura de suelo va en cada sitio. Dos mapas de mezcla RGBA por página con
// siete familias de CDX-TEX-01 (pasto, baldío, sendero, arena seca, arena húmeda, hojarasca y
// roca costera) más el reparto del sendero entre sus variantes. Puro: sin DOM ni render, para
// calcularse en el hilo de páginas. Los umbrales son PROPUESTA (creador, 2026-12-09: «debemos
// saber donde y cuando utilizarlas»).
import type { PathDef } from '../sim/paths';
import { fbm } from './noise';
import { smoothstep, type HeightField, type TerrainDef } from './terrain';
import { pondReach } from './pondShape';

/** Familias de suelo, en el orden de los canales: mapa A = 0–3, mapa B = 4–6. */
export const GROUND_FAMILIES = [
    'pasto_sabana',
    'baldio',
    'sendero',
    'arena_seca',
    'arena_humeda',
    'hojarasca',
    'roca_costera',
] as const;
export type GroundFamily = (typeof GROUND_FAMILIES)[number];

/** Un árbol que deja hojarasca: posición y radio de copa en metros. */
export interface LitterSource {
    x: number;
    z: number;
    radius: number;
}

export const GROUND_RULES = {
    /** Arena seca: del todo por debajo de `sandFull` m sobre el mar, nada por encima de `sandNone`. */
    sandFull: 1.2,
    sandNone: 2.6,
    /** Arena húmeda: franja de la orilla; del todo hasta `wetFull` m sobre el mar (≈1–2 m de playa). */
    wetFull: 0.25,
    wetNone: 0.6,
    /** Roca: pendientes fuertes en cualquier parte… */
    rockSlope: [0.85, 1.25] as const,
    /** …y pendientes medias cerca del mar (acantilados), hasta `cliffHeight` m sobre él. */
    cliffSlope: [0.5, 0.8] as const,
    cliffHeight: 9,
    /** Hojarasca: disco bajo cada copa (fracción del radio en que empieza a desvanecerse). */
    litterCore: 0.45,
    /** Ruido grande que rompe la hojarasca en manchas blandas, no en círculos perfectos. */
    litterNoise: { scale: 6, octaves: 2, persistence: 0.5 },
    /** Sendero: profundidad dentro del borde (m) a partir de la que es centro pisado (variante A). */
    pathCentre: [0.15, 0.7] as const,
    /** Dos senderos a menos de esto (m) se cruzan: variante C. */
    crossReach: 0.8,
} as const;

/** Distancia a borde por sendero: la menor y la segunda menor (para los cruces). */
function pathDistances(paths: readonly PathDef[], x: number, z: number): [number, number] {
    let a = Infinity;
    let b = Infinity;
    for (const p of paths) {
        let best = Infinity;
        const pts = p.points;
        for (let i = 0; i + 1 < pts.length; i++) {
            const p0 = pts[i]!;
            const p1 = pts[i + 1]!;
            const dx = p1.x - p0.x;
            const dz = p1.y - p0.y;
            const l2 = dx * dx + dz * dz;
            const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - p0.x) * dx + (z - p0.y) * dz) / l2)) : 0;
            const d = Math.hypot(x - (p0.x + dx * t), z - (p0.y + dz * t)) - p.width / 2;
            if (d < best) best = d;
        }
        if (best < a) {
            b = a;
            a = best;
        } else if (best < b) b = best;
    }
    return [a, b];
}

/** Senderos que pueden tocar el cuadrado [x0, x0+size]² con `pad` m de holgura. */
export function pathsNear(paths: readonly PathDef[], x0: number, z0: number, size: number, sizeZ: number, pad: number): PathDef[] {
    return paths.filter((p) => {
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;
        for (const q of p.points) {
            minX = Math.min(minX, q.x);
            maxX = Math.max(maxX, q.x);
            minZ = Math.min(minZ, q.y);
            maxZ = Math.max(maxZ, q.y);
        }
        const r = p.width / 2 + pad;
        return maxX + r >= x0 && minX - r <= x0 + size && maxZ + r >= z0 && minZ - r <= z0 + sizeZ;
    });
}

/** Pesos de las siete familias en un punto (suman 1) y el reparto del sendero (0 borde, .5 centro, 1 cruce). */
export interface GroundSample {
    weights: [number, number, number, number, number, number, number];
    pathVariant: number;
}

export interface GroundInputs {
    def: TerrainDef;
    hf: HeightField;
    paths: readonly PathDef[];
    seaLevel: number | null;
    litter: readonly LitterSource[];
}

export function groundAt(inp: GroundInputs, x: number, z: number): GroundSample {
    const { def, hf } = inp;
    const r = GROUND_RULES;
    const dn = def.dirtNoise;
    const [d1, d2] = pathDistances(inp.paths, x, z);
    // Borde del camino irregular, como antes: el ruido desplaza la distancia ±0,4 m.
    const wobble = (fbm(x, z, dn, def.seed + 5) - 0.5) * 0.8;
    const path = smoothstep(0.5, -0.3, d1 + wobble);
    const centre = smoothstep(-r.pathCentre[0], -r.pathCentre[1], d1 + wobble * 0.5);
    const cross = smoothstep(r.crossReach, 0, d2) * path;
    const pathVariant = Math.max(0.5 * centre, cross);

    const h = hf.sample(x, z);
    const slope = hf.slope(x, z);
    let sand = 0;
    let wet = 0;
    let cliff = 0;
    if (inp.seaLevel !== null) {
        const above = h - inp.seaLevel;
        sand = smoothstep(r.sandNone, r.sandFull, above);
        wet = smoothstep(r.wetNone, r.wetFull, above);
        cliff = smoothstep(r.cliffSlope[0], r.cliffSlope[1], slope) * smoothstep(r.cliffHeight, r.cliffHeight * 0.6, above);
    }
    const rock = Math.max(smoothstep(r.rockSlope[0], r.rockSlope[1], slope), cliff);

    let litter = 0;
    if (inp.litter.length > 0) {
        for (const t of inp.litter) {
            const d = Math.hypot(x - t.x, z - t.z);
            if (d >= t.radius) continue;
            litter = Math.max(litter, smoothstep(t.radius, t.radius * r.litterCore, d));
        }
        if (litter > 0) litter *= 0.55 + 0.45 * smoothstep(0.3, 0.6, fbm(x, z, r.litterNoise, def.seed + 23));
    }

    // Baldío: lo que antes era «tierra» (pendientes medias, claros y manchas de ruido grande).
    let dirt = smoothstep(def.slopeDirt * 0.7, def.slopeDirt * 1.3, slope);
    dirt = Math.max(dirt, smoothstep(dn.threshold, dn.threshold + 0.08, fbm(x, z, dn, def.seed + 9)));
    for (const a of def.flatAreas) {
        dirt = Math.max(dirt, a.dirt * smoothstep(a.radius + a.falloff * 0.5, a.radius * 0.6, Math.hypot(x - a.x, z - a.y)));
    }
    for (const p of def.ponds)
        dirt = Math.max(dirt, 0.85 * smoothstep(p.radius + p.shore, p.radius, pondReach(p, x, z)));

    // Precedencia: sendero > arena húmeda > arena seca > roca > hojarasca > baldío > pasto.
    let left = 1;
    const take = (v: number): number => {
        const w = Math.min(left, Math.max(0, v) * left);
        left -= w;
        return w;
    };
    const wPath = take(path);
    const wWet = take(wet);
    const wSand = take(sand);
    const wRock = take(rock);
    const wLitter = take(litter);
    const wDirt = take(dirt);
    const wGrass = Math.max(0, left);
    return { weights: [wGrass, wDirt, wPath, wSand, wWet, wLitter, wRock], pathVariant };
}

/**
 * Mezcla de un trozo: dos mapas RGBA de `res`², fila 0 = z mínima.
 * A = (pasto, baldío, sendero, arena seca); B = (arena húmeda, hojarasca, roca, variante del sendero).
 * Las siete familias suman 255 en cada píxel.
 */
export function computeGroundSplat(
    def: TerrainDef,
    hf: HeightField,
    x0: number,
    z0: number,
    size: number,
    res: number,
    seaLevel: number | null,
    litter: readonly LitterSource[] = [],
    sizeZ = size,
): { a: Uint8Array; b: Uint8Array } {
    const a = new Uint8Array(res * res * 4);
    const b = new Uint8Array(res * res * 4);
    const paths = pathsNear(def.paths, x0, z0, size, sizeZ, 2);
    const near = litter.filter(
        (t) => t.x + t.radius >= x0 && t.x - t.radius <= x0 + size && t.z + t.radius >= z0 && t.z - t.radius <= z0 + sizeZ,
    );
    const inp: GroundInputs = { def, hf, paths, seaLevel, litter: near };
    const q = new Array<number>(7);
    for (let j = 0; j < res; j++) {
        for (let i = 0; i < res; i++) {
            const x = x0 + ((i + 0.5) / res) * size;
            const z = z0 + ((j + 0.5) / res) * sizeZ;
            const s = groundAt(inp, x, z);
            // Cuantiza y deja que el pasto absorba el redondeo, para que la suma sea 255 exacta.
            let rest = 255;
            let big = 0;
            for (let k = 0; k < 7; k++) {
                q[k] = Math.round(s.weights[k]! * 255);
                rest -= q[k]!;
                if (q[k]! > q[big]!) big = k;
            }
            q[big] = q[big]! + rest;
            const o = (j * res + i) * 4;
            a[o] = q[0]!;
            a[o + 1] = q[1]!;
            a[o + 2] = q[2]!;
            a[o + 3] = q[3]!;
            b[o] = q[4]!;
            b[o + 1] = q[5]!;
            b[o + 2] = q[6]!;
            b[o + 3] = Math.round(s.pathVariant * 255);
        }
    }
    return { a, b };
}

/**
 * Radio de copa (m, a escala 1) de los árboles que dejan hojarasca. Las palmas y el mangle no:
 * sus hojas no forman alfombra. PROPUESTA.
 */
export const LITTER_RADIUS: Readonly<Record<string, number>> = {
    guayacan: 3.2,
    corotu: 4.5,
    roble: 3,
    cipres: 1.8,
    indio_desnudo: 3,
    arbol_panama: 4,
    cuipo: 3.5,
};

/**
 * Hojarasca de los árboles de una página. El radio no pasa del borde de la página: la vecina no
 * conoce estos árboles, así que el disco llega a cero justo en la costura y no deja un corte.
 */
export function litterFromTrees(
    byKind: ReadonlyMap<string, ReadonlyArray<{ x: number; z: number; scale: number }>>,
    x0: number,
    z0: number,
    size: number,
): LitterSource[] {
    const out: LitterSource[] = [];
    for (const [id, list] of byKind) {
        const base = LITTER_RADIUS[id];
        if (!base) continue;
        for (const t of list) {
            const edge = Math.min(t.x - x0, x0 + size - t.x, t.z - z0, z0 + size - t.z);
            const radius = Math.min(base * t.scale, edge);
            if (radius > 0.5) out.push({ x: t.x, z: t.z, radius });
        }
    }
    return out;
}
