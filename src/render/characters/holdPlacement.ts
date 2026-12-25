// AGARRE-ARMAS-01 (b): dónde y cómo va el arma en la mano VRoid (creador 2026-12-22: «Sí, créala»).
//
// Los objetos de `equipo.glb` traen el origen en el punto de agarre, el mango y la punta a lo largo
// de +Y del glTF, el ancho de la hoja en X, la cara del escudo hacia +Z y la cuerda del arco
// hacia +Z (docs/REPARTO_CODEX.md). Pegados al hueso de la mano sin más, el mango salía a lo largo
// de la mano y los dedos se cerraban dentro de él. Aquí se calcula, con los ejes de la mano medidos
// en reposo, la base que cruza el mango por la palma: la punta sale por el lado del pulgar y el
// centro del mango queda en el hueco del puño. No cambia el tamaño de nada. Módulo puro.

export type V3 = readonly [number, number, number];

/** Cómo se sujeta cada tipo de objeto. */
export type HoldMode = 'fist' | 'bow' | 'shield' | 'palm';

/**
 * Modo por tipo de arma o escudo (los tipos de `GRIP_POSES`). La ballesta no está: su culata va a
 * lo largo del antebrazo y lo que cruza la palma es la empuñadura; cruzarla entera la ponía de pie
 * y dejaba de apuntar al golpear (evidencia en Electron, 2026-12-22). Conserva la colocación anterior.
 */
export const HOLD_MODES: Readonly<Record<string, HoldMode>> = {
    sword: 'fist',
    axe: 'fist',
    mace: 'fist',
    dagger: 'fist',
    greatsword: 'fist',
    hammer: 'fist',
    spear: 'fist',
    staff: 'fist',
    wand: 'fist',
    bow: 'bow',
    shield: 'shield',
    buckler: 'shield',
    orb: 'palm',
};

/**
 * Diagonal del mango en la palma, en grados desde el eje ancho de la mano (pulgar) hacia los
 * nudillos. Un mango a 0° cruza recto y la punta sale por el pulgar; así, con el brazo caído, la
 * espada se levantaba detrás del héroe y en el tajo la hoja quedaba fuera del golpe (revisión del
 * coordinador, 2026-12-22). Inclinado, el mango sigue cruzando la palma de la base del índice al
 * talón de la mano y la hoja sigue la dirección del brazo y del clip: abajo y adelante en reposo,
 * con el tajo al atacar. Bastón, varita y lanza se inclinan más para apuntar al blanco.
 */
export const HOLD_TILT_DEG: Readonly<Record<string, number>> = {
    sword: 70,
    axe: 70,
    mace: 70,
    dagger: 70,
    greatsword: 70,
    hammer: 70,
    spear: 80,
    staff: 80,
    wand: 80,
};

/**
 * El escudo va por fuera del dorso de la mano, sin atravesarla (metros): del hueco del puño al
 * dorso hay unos 4,5 cm, y la tabla empieza 2 cm por detrás del origen del modelo. Los 1,5 cm
 * de más dejan dentro el puño ancho de la manga del oráculo, que asomaba por la cara del escudo
 * (revisión del coordinador, 2026-12-23).
 */
export const SHIELD_OUT = 0.08;
/** El orbe se posa en la palma: su peana mide unos 13 cm por debajo del origen (metros). */
export const ORB_LIFT = 0.15;

/** Con el agarre marcado (`Grip_<arma>`), la base del orbe se apoya a 2 cm del centro de la palma (metros). */
export const ORB_GRIP_LIFT = 0.02;

/** Ejes y puntos de la mano en el espacio local del hueso de la muñeca. */
export interface HandAxes {
    /** De la muñeca hacia los nudillos. */
    along: V3;
    /** Normal de la palma, hacia donde se cierran los dedos (medida con `palmToward`). */
    palm: V3;
    /** A lo ancho de la palma, del meñique hacia el índice (lado del pulgar). */
    thumb: V3;
    /** Centro del hueco del puño con la postura del arma. */
    ring: V3;
    /** Centro de la palma, entre la muñeca y la base del corazón. */
    palmCenter: V3;
    /** Unidades locales por metro (el hueso puede tener escala). */
    unit: number;
}

/** Base del objeto en el hueso: sus ejes X, Y y Z y su origen. */
export interface HoldBasis {
    x: V3;
    y: V3;
    z: V3;
    at: V3;
}

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => scale(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
/** `b` sin su parte a lo largo de `a` (los dos ya unitarios a la salida). */
const ortho = (b: V3, a: V3): V3 => norm(add(b, scale(a, -dot(a, b))));

/**
 * Base del objeto según su modo. Dos ejes se fijan con la mano y el tercero sale del producto
 * vectorial, así la base es una rotación pura (determinante +1) en el espacio del hueso: el objeto
 * conserva la misma orientación de espejo que tenía pegado sin girar.
 *
 * `marked`: el modelo trae su punto de agarre real y es ese punto el que va en `at`, así que sobran
 * las compensaciones de los escudos y orbes que sólo traían su origen.
 */
export function holdBasis(mode: HoldMode, a: HandAxes, tiltDeg = 0, marked = false): HoldBasis {
    switch (mode) {
        case 'fist': {
            // Mango en diagonal por la palma, de la base del índice al talón de la mano: la punta
            // sale entre el pulgar y los nudillos; el plano de la hoja es el de la palma.
            const t = norm(a.thumb);
            const al = ortho(a.along, t);
            const r = (tiltDeg * Math.PI) / 180;
            const y = norm(add(scale(t, Math.cos(r)), scale(al, Math.sin(r))));
            const z = norm(cross(al, t));
            return { x: cross(y, z), y, z, at: a.ring };
        }
        case 'bow': {
            // Las palas cruzan la palma; la cuerda queda del lado de la palma, hacia el arquero.
            const y = norm(a.thumb);
            const z = ortho(a.palm, y);
            return { x: cross(y, z), y, z, at: a.ring };
        }
        case 'shield': {
            // Asa por la palma y la cara del escudo hacia el dorso de la mano: con el brazo caído
            // cuelga de canto junto al cuerpo, mirando afuera, y en guardia mira al frente.
            const y = norm(a.thumb);
            const z = ortho(scale(a.palm, -1), y);
            return { x: cross(y, z), y, z, at: marked ? a.ring : add(a.ring, scale(z, SHIELD_OUT * a.unit)) };
        }
        case 'palm': {
            // Mano abierta. El orbe queda del lado del dorso, como estaba antes de medir la palma
            // con los dedos (2026-12-23); sobre la palma atraviesa la pierna con el brazo caído (visto en Electron, 2026-12-24).
            const y = norm(scale(a.palm, -1));
            const x = ortho(a.along, y);
            const lift = marked ? ORB_GRIP_LIFT : ORB_LIFT;
            return { x, y, z: cross(x, y), at: add(a.palmCenter, scale(y, lift * a.unit)) };
        }
    }
}

/** Modo de un tipo, o `null` si no se empuña (el objeto se queda como venía). */
export const holdModeOf = (kind: string): HoldMode | null => HOLD_MODES[kind] ?? null;

/**
 * Lado de la palma: `candidate` o su opuesta, la que apunta hacia donde se movió la punta del dedo
 * al cerrarlo (`closeMove`). La normal que sale del índice y el meñique no dice por sí sola qué
 * lado es la palma: en los VRoid, medida en Electron, apuntaba al dorso en las dos manos y el
 * escudo quedaba entre el brazo y el cuerpo con la cara hacia dentro (revisión del coordinador,
 * 2026-12-23). Lo que manda es hacia dónde se cierran los dedos de verdad.
 */
export function palmToward(candidate: V3, closeMove: V3): V3 {
    return dot(candidate, closeMove) >= 0 ? candidate : scale(candidate, -1);
}

/** Diagonal del mango de un tipo, en grados (0 si cruza recto). */
export const holdTiltOf = (kind: string): number => HOLD_TILT_DEG[kind] ?? 0;
