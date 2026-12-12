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

/*
 * Vuelo y alzado de la falda. Codex horneó Correr con [1.08, 0.9, 1.42] y alzado 0,43; en el juego
 * se veía estirarse como chicle (creador, 2026-12-10), así que aquí van más contenidos: la tela
 * se abre algo y los paneles se recogen poco. El paso entre clips lo suaviza `dampLevels`.
 */
// X y Z son los dos ejes horizontales del hueso: iguales, para que la falda abra en redondo y no
// en óvalo (creador, 2026-12-12: «no esta completamente redonda»).
const FLARE: Readonly<Record<CordClip, Vec3>> = { Reposo: [1, 1, 1], Caminar: [1.03, 1, 1.03], Correr: [1.12, 0.97, 1.12] };
const LIFT: Readonly<Record<CordClip, number>> = { Reposo: 0, Caminar: 0.05, Correr: 0.16 };

/** Intensidad continua de los controles; se acerca a la del clip sin saltos. */
export interface CordLevels {
    travel: number;
    flare: Vec3;
    lift: number;
    /** 1 al correr: los paneles delanteros dejan pasar la rodilla. */
    run: number;
}

export function cordLevels(clip: CordClip | null): CordLevels {
    if (!clip) return { travel: 0, flare: [1, 1, 1], lift: 0, run: 0 };
    return { travel: CORD_TRAVEL[clip], flare: FLARE[clip], lift: LIFT[clip], run: clip === 'Correr' ? 1 : 0 };
}

/** Acerca `cur` a `target` con constante de tiempo `tau` segundos (independiente del paso). */
export function dampLevels(cur: CordLevels, target: CordLevels, dt: number, tau = 0.3): CordLevels {
    const k = 1 - Math.exp(-Math.max(0, dt) / tau);
    const l = (a: number, b: number) => a + (b - a) * k;
    return {
        travel: l(cur.travel, target.travel),
        flare: [l(cur.flare[0], target.flare[0]), l(cur.flare[1], target.flare[1]), l(cur.flare[2], target.flare[2])],
        lift: l(cur.lift, target.lift),
        run: l(cur.run, target.run),
    };
}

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
    return cordRotationsAt(CORD_TRAVEL[clip], phase);
}

export function cordRotationsAt(travel: number, phase: number): Array<readonly [string, Quat]> {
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
    return panelScaleAt(LIFT[clip], phase, k);
}

export function panelScaleAt(lift: number, phase: number, k: number): Vec3 {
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
    return panelForwardAt(clip === 'Correr' ? 1 : 0, kneeRise);
}

export function panelForwardAt(run: number, kneeRise: number): number {
    if (run <= 0) return 0;
    return 0.33 * run * ease((kneeRise + 0.134) / 0.107);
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
