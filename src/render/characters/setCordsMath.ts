/**
 * CDX-PJ-02: movimiento de los controles `de_*` del ajuar de la Diablica Espeja, la misma cuenta
 * que `animate_cords` de `scripts/blender/ajustar_diablica_espeja.py`. Las pistas horneadas solo
 * existen en la vista vestida de Codex; el juego usa las piezas sueltas (`*-piezas.glb`) sobre el
 * esqueleto del héroe y repite aquí la cuenta en cada fotograma. Sin DOM ni Babylon: se prueba sola.
 *
 * Todo va en el marco local de cada hueso (el de Blender, que el exportador glTF conserva):
 * cuaterniones `[x, y, z, w]` y escalas `[x, y, z]`.
 */

export type CordClip = 'Reposo' | 'Caminar' | 'Correr';
export type Quat = readonly [number, number, number, number];
export type Vec3 = readonly [number, number, number];

/** Cuánto se mueven los controles en cada clip; otro clip los deja en reposo. */
export const CORD_TRAVEL: Readonly<Record<CordClip, number>> = { Reposo: 0.24, Caminar: 0.61, Correr: 1 };

/** Familias de cadena y su amplitud en grados por eslabón (1, 2, 3). */
export const CORD_FAMILIES: ReadonlyArray<readonly [string, readonly [number, number, number]]> = [
    ['de_falda', [1.0, 1.45, 1.65]],
    ['de_cinta_tocado', [2.6, 4.0, 5.0]],
    ['de_cinta_lazo', [3.2, 4.7, 5.4]],
];

export const PANELS = ['delanteraL', 'delanteraR', 'trasera'] as const;

const FLARE: Readonly<Record<CordClip, Vec3>> = { Reposo: [1, 1, 1], Caminar: [1, 1, 1.1], Correr: [1.08, 0.9, 1.42] };
const LIFT: Readonly<Record<CordClip, number>> = { Reposo: 0, Caminar: 0.09, Correr: 0.43 };

/** Cuaternión de un Euler XYZ de Blender (primero X, luego Y, luego Z). */
export function eulerXYZ(x: number, y: number, z: number): Quat {
    const [cx, sx] = [Math.cos(x / 2), Math.sin(x / 2)];
    const [cy, sy] = [Math.cos(y / 2), Math.sin(y / 2)];
    const [cz, sz] = [Math.cos(z / 2), Math.sin(z / 2)];
    // q = qz · qy · qx
    return [
        sx * cy * cz - cx * sy * sz,
        cx * sy * cz + sx * cy * sz,
        cx * cy * sz - sx * sy * cz,
        cx * cy * cz + sx * sy * sz,
    ];
}

/** Giro de cada eslabón de cinta y falda en la fase `phase` (0…1 del clip). */
export function cordRotations(clip: CordClip, phase: number): Array<readonly [string, Quat]> {
    const travel = CORD_TRAVEL[clip];
    const p = Math.PI * 2 * phase;
    const out: Array<readonly [string, Quat]> = [];
    for (const [family, amps] of CORD_FAMILIES) {
        amps.forEach((amp, k) => {
            const i = k + 1;
            const lag = 0.33 * i;
            const a = ((amp * Math.PI) / 180) * travel;
            out.push([
                `${family}_${i}`,
                eulerXYZ(a * Math.sin(p - lag), a * 0.41 * Math.cos(p - lag), a * 0.62 * Math.sin(2 * p - lag)),
            ]);
        });
    }
    return out;
}

/** Vuelo de la falda (`de_falda_1`). */
export function flareScale(clip: CordClip): Vec3 {
    return FLARE[clip];
}

/** Escala del panel `k` (0 delantero izquierdo, 1 delantero derecho, 2 trasero). */
export function panelScale(clip: CordClip, phase: number, k: number): Vec3 {
    const lift = LIFT[clip];
    const step = 0.92 + 0.08 * Math.cos(Math.PI * 2 * phase + (k === 2 ? Math.PI : 0) - 0.4);
    return [1, 1 - lift * step, 1 + lift * 0.58 * step];
}

function ease(v: number): number {
    const t = Math.min(1, Math.max(0, v));
    return t * t * (3 - 2 * t);
}

/**
 * Cuánto se adelanta un panel delantero para dejar pasar su rodilla al correr. `kneeRise` es la
 * altura de la rodilla sobre la cadera en reposo, en metros, medida con la cadera sin su giro.
 */
export function panelForward(clip: CordClip, kneeRise: number): number {
    if (clip !== 'Correr') return 0;
    return 0.33 * ease((kneeRise + 0.134) / 0.107);
}

/**
 * Desplazamiento del panel `k` (0 o 1) en el espacio del glTF (`y` arriba, `z` hacia delante),
 * a partir de su adelanto: hacia fuera, hacia delante y un poco hacia arriba.
 */
export function panelOffset(k: number, forward: number): Vec3 {
    const side = (k === 0 ? 1 : -1) * forward * 0.32;
    return [side, forward * 0.13, forward];
}

/** Clip de la cuenta para un estado de animación del juego. */
export function cordClipFor(state: string | null): CordClip | null {
    if (state === 'idle') return 'Reposo';
    if (state === 'walk') return 'Caminar';
    if (state === 'run') return 'Correr';
    return null;
}
