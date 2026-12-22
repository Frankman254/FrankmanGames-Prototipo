// PERS-PUL-01 (b): color del iris de los héroes VRoid.
//
// La textura del material `<Héroe>:eyes` es un iris en gris oscuro: el cuerpo del iris mide 91
// (ellos) y 98 (ellas) sobre 255 en sRGB, ≈0,11 en lineal. El color de la paleta se multiplica por
// esa textura, así que un castaño `3a2416` (≈0,04 lineal) quedaba en ≈0,005: negro. La ganancia
// devuelve el cuerpo del iris al color elegido; la pupila (más oscura) sigue oscura y el brillo
// (más claro) sigue claro. Además el iris pasa a iluminado (`lightIris`), para que siga la luz del día.

/** Mediana sRGB (0–255) del cuerpo del iris en las texturas de ojos de los héroes VRoid. */
export const IRIS_MEDIAN_SRGB = { male: 91, female: 98 } as const;

/** sRGB (0–1) a lineal, igual que `Color3.toLinearSpace` de Babylon. */
export const srgbToLinear = (v: number): number => Math.pow(v, 2.2);

/** Ganancia del tinte de ojos: el inverso del gris medio de las dos texturas, en lineal. */
export const IRIS_GAIN = Number(
    (
        2 /
        (srgbToLinear(IRIS_MEDIAN_SRGB.male / 255) + srgbToLinear(IRIS_MEDIAN_SRGB.female / 255))
    ).toFixed(2),
);

/** Ranura de paleta que tiñe los ojos. */
export const EYE_SLOT = 'eyes';

/** Solo los héroes VRoid traen esta textura de iris. */
export function isVroidHero(file: string): boolean {
    return file.startsWith('assets/models/heroes_vroid/');
}

/** Factor que multiplica el color lineal de una ranura de la paleta en un modelo. */
export function paletteGain(slot: string, file: string): number {
    return slot === EYE_SLOT && isVroidHero(file) ? IRIS_GAIN : 1;
}

/**
 * Luz propia del iris, en fracción de su color. El archivo trae el iris unlit: con la ganancia, de
 * noche brillaba como ojos de gato. Iluminado (sin metal, para que tenga difusa) sigue la luz de la
 * cara, y esta pizca de luz propia deja ver el color también de noche (Electron, 2026-12-22).
 */
export const IRIS_SELF_LIGHT = 0.35;

/** Lo que el iris necesita de un material PBR de Babylon. */
export interface IrisMaterial {
    unlit: boolean;
    metallic: number | null;
    roughness: number | null;
    albedoTexture: unknown;
    emissiveTexture: unknown;
}

/** Iris iluminado como la piel, con la textura del iris también como luz propia. */
export function lightIris(mat: IrisMaterial): void {
    mat.unlit = false;
    mat.metallic = 0;
    mat.roughness = 1;
    mat.emissiveTexture = mat.albedoTexture;
}
