// TEX-INT-01: qué texturas de CDX-TEX-01 usa el suelo y a qué escala. Sin Babylon, para probarlo.
// Escalas PROPUESTA: metros que cubre una loseta, a ojo sobre el tamaño de hoja, brizna y grano.

/** Familias con textura de suelo, en el orden del array (cada una con A, B y C seguidas). */
export const GROUND_TEXTURE_FAMILIES = [
    'tierra',
    'sendero',
    'arena_seca',
    'arena_humeda',
    'hojarasca',
    'roca_costera',
] as const;
export type GroundTextureFamily = (typeof GROUND_TEXTURE_FAMILIES)[number];

/**
 * De qué archivo sale cada familia. Regla del creador (2026-12-09): «el pasto o hierba se modela en
 * blender y se pone en el suelo bien tupida […] la idea sería poner una textura de tierra y encima el
 * pasto». La zona de pasto lleva `tierra`: las variantes del sendero calibradas a un tono más oscuro y
 * húmedo, con manchas de hojarasca en el shader. `pasto_sabana` se conserva en `assets/` pero no va al suelo.
 */
export const GROUND_LAYER_SOURCE: Readonly<Record<GroundTextureFamily, string>> = {
    tierra: 'sendero',
    sendero: 'sendero',
    arena_seca: 'arena_seca',
    arena_humeda: 'arena_humeda',
    hojarasca: 'hojarasca',
    roca_costera: 'roca_costera',
};

/** Capas del array: `familia-a`, `familia-b`, `familia-c`… */
export const GROUND_LAYERS: readonly string[] = GROUND_TEXTURE_FAMILIES.flatMap((f) => [`${f}-a`, `${f}-b`, `${f}-c`]);

/** Archivo de `assets/textures/suelo/` de cada capa, en el mismo orden que `GROUND_LAYERS`. */
export const GROUND_LAYER_FILES: readonly string[] = GROUND_TEXTURE_FAMILIES.flatMap((f) => {
    const src = GROUND_LAYER_SOURCE[f];
    return [`${src}-a`, `${src}-b`, `${src}-c`];
});

export const GROUND_TILE_METERS: Readonly<Record<GroundTextureFamily, number>> = {
    tierra: 3.4,
    sendero: 4,
    arena_seca: 4,
    arena_humeda: 4,
    hojarasca: 2.6,
    roca_costera: 6,
};

/** Tamaño de las manchas en que se reparten las variantes A/B/C (m por celda de ruido). */
export const GROUND_VARIANT_METERS = 26;

/**
 * Tono medio al que se lleva cada familia al cargarla (RGB 0–255). Las texturas de Codex vienen más
 * saturadas que las antiguas `suelo_*`, y el suelo ya recibe el tinte cálido por vértice, la
 * exposición y el pase de pintura: sin calibrar, el sendero sale rojo y el pasto naranja. Se escala
 * cada canal para que la media de la capa caiga aquí; el detalle pintado se conserva. Las referencias
 * parten de las medias de `suelo_pasto` (124,129,67) y `suelo_camino` (155,132,101). PROPUESTA.
 */
export const GROUND_FAMILY_TONE: Readonly<Record<GroundTextureFamily, readonly [number, number, number]>> = {
    tierra: [86, 78, 66],
    sendero: [150, 128, 102],
    arena_seca: [204, 178, 134],
    arena_humeda: [150, 133, 110],
    hojarasca: [122, 88, 58],
    roca_costera: [124, 118, 108],
};

/** Media RGB de una capa RGBA. */
export function layerMean(px: Uint8Array | Uint8ClampedArray): [number, number, number] {
    let r = 0;
    let g = 0;
    let b = 0;
    const n = px.length / 4;
    for (let i = 0; i < px.length; i += 4) {
        r += px[i]!;
        g += px[i + 1]!;
        b += px[i + 2]!;
    }
    return [r / n, g / n, b / n];
}

/** Factor por canal que lleva la media de `means` (una capa o varias juntas) a `tone`. */
export function familyGain(
    means: ReadonlyArray<readonly [number, number, number]>,
    tone: readonly [number, number, number],
): [number, number, number] {
    const m = [0, 1, 2].map((c) => means.reduce((s, v) => s + v[c]!, 0) / means.length);
    return [0, 1, 2].map((c) => (m[c]! > 0 ? tone[c]! / m[c]! : 1)) as [number, number, number];
}

/** Multiplica en sitio los canales RGB de una capa. */
export function applyGain(px: Uint8Array | Uint8ClampedArray, k: readonly [number, number, number]): void {
    for (let i = 0; i < px.length; i += 4) {
        for (let c = 0; c < 3; c++) px[i + c] = Math.min(255, Math.round(px[i + c]! * k[c]!));
    }
}
