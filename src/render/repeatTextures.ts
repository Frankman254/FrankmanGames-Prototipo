// TEX-INT-01: texturas repetibles de CDX-TEX-01 que no son de suelo (corteza y madera de muelle).
// Sin Babylon, para probarlo. Las medias se midieron sobre los PNG: sirven para que la textura
// aporte el detalle y el color medio de cada pieza siga siendo el que ya tenía.

export const REPEAT_LAYERS = ['corteza-a', 'corteza-b', 'corteza-c', 'madera_muelle-a', 'madera_muelle-b', 'madera_muelle-c'] as const;
export type RepeatLayer = (typeof REPEAT_LAYERS)[number];

/** Color medio (0–1) de cada PNG de `assets/textures/repetibles/`. */
export const REPEAT_MEAN: Readonly<Record<RepeatLayer, readonly [number, number, number]>> = {
    'corteza-a': [0.6, 0.496, 0.408],
    'corteza-b': [0.505, 0.437, 0.364],
    'corteza-c': [0.481, 0.373, 0.224],
    'madera_muelle-a': [0.556, 0.542, 0.531],
    'madera_muelle-b': [0.659, 0.409, 0.201],
    'madera_muelle-c': [0.443, 0.369, 0.314],
};

/**
 * Troncos de especies sin corteza propia y la variante que llevan. Las palmas y el plátano no:
 * su tallo no es corteza de árbol. PROPUESTA.
 */
export const BARK_FOR_KIND: Readonly<Record<string, RepeatLayer>> = {
    roble: 'corteza-b',
    cipres: 'corteza-c',
    cuipo: 'corteza-a',
    mangle: 'corteza-c',
};

/** Color difuso que, multiplicado por la textura, da de media `rgb`. */
export function barkDiffuse(rgb: readonly [number, number, number], layer: RepeatLayer): [number, number, number] {
    const m = REPEAT_MEAN[layer];
    return [rgb[0] / m[0], rgb[1] / m[1], rgb[2] / m[2]];
}

/** ¿Es de madera este material de catálogo? Los catálogos nombran así sus materiales (`camino_madera_clara`…). */
export const isWoodMaterial = (name: string | undefined): boolean => !!name && name.includes('madera');

/** Metros que cubre una loseta de madera en el mapeo triplanar. PROPUESTA. */
export const WOOD_TILE_METERS = 1;

/**
 * Alfa de vértice que marca madera en las mallas del ambiente: 1 = no es madera; 0,1 / 0,2 / 0,3
 * = madera con la variante A / B / C. El material del ambiente no usa el alfa de vértice.
 */
export const woodAlpha = (variant: number): number => 0.1 * (1 + (variant % 3));

/** Variante estable por posición de la pieza. */
export function woodVariant(x: number, z: number): number {
    const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    return Math.floor((h - Math.floor(h)) * 3) % 3;
}
