// PERS-PUL-01 (c): postura de la mano por tipo de arma (creador 2026-12-22: «deberían tener
// posiciones predeterminadas para cada tipo de arma»). Módulo puro: la tabla y a qué mano va cada
// postura. El render (`handGrip.ts`) la aplica encima de la animación con los huesos de los dedos
// del rig VRoid, sin tocar el resto del cuerpo.
//
// Ángulos en grados. `curl` cierra cada falange hacia la palma (base, media, punta). El pulgar
// cierra con `curl` y además `oppose` lo lleva por delante de la palma, hacia los dedos. `wrist`
// dobla la muñeca hacia la palma (`flex`) o hacia el pulgar (`deviate`).

export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
export type Finger = (typeof FINGERS)[number];

export interface GripPose {
    readonly curl: Readonly<Record<Finger, readonly [number, number, number]>>;
    readonly oppose: number;
    readonly wrist: { readonly flex: number; readonly deviate: number };
    /** Giro de muñeca que se suma al correr (MARCHA-02): con el codo doblado, lo largo daba en la cara o en el suelo. */
    readonly run?: { readonly flex: number; readonly deviate: number };
}

/** Puño cerrado sobre un mango redondo de ~3 cm (espada, hacha, maza). */
const HILT: GripPose = {
    curl: {
        thumb: [20, 35, 30],
        index: [70, 85, 50],
        middle: [78, 90, 55],
        ring: [82, 90, 55],
        pinky: [85, 90, 55],
    },
    oppose: 45,
    wrist: { flex: 0, deviate: 0 },
};

/** Mango grueso a dos manos: algo menos cerrado (mandoble, martillo). */
const HEAVY: GripPose = {
    curl: {
        thumb: [15, 30, 25],
        index: [62, 78, 45],
        middle: [70, 82, 50],
        ring: [74, 84, 50],
        pinky: [78, 85, 50],
    },
    oppose: 40,
    wrist: { flex: 0, deviate: -8 },
};

/** Daga: puño firme con el índice un poco más abierto para guiar la hoja. */
const DAGGER: GripPose = {
    curl: {
        thumb: [25, 40, 30],
        index: [55, 75, 45],
        middle: [80, 90, 55],
        ring: [84, 90, 55],
        pinky: [88, 90, 55],
    },
    oppose: 50,
    wrist: { flex: 5, deviate: 0 },
};

/** Asta larga (bastón, lanza): mano cerrada pero holgada para deslizar. */
const POLE: GripPose = {
    curl: {
        thumb: [15, 30, 25],
        index: [65, 80, 45],
        middle: [70, 82, 48],
        ring: [72, 82, 48],
        pinky: [75, 82, 48],
    },
    oppose: 40,
    wrist: { flex: 0, deviate: 0 },
    run: { flex: 0, deviate: 35 },
};

/** Varita: pinza de pulgar e índice; el resto recoge sin apretar. */
const WAND: GripPose = {
    curl: {
        thumb: [10, 25, 20],
        index: [35, 45, 25],
        middle: [60, 70, 40],
        ring: [70, 75, 45],
        pinky: [75, 75, 45],
    },
    oppose: 35,
    wrist: { flex: 0, deviate: 5 },
};

/** Orbe: la mano en cuenco, dedos abiertos y algo curvados por debajo. */
const ORB: GripPose = {
    curl: {
        thumb: [5, 15, 10],
        index: [25, 30, 20],
        middle: [28, 32, 20],
        ring: [30, 34, 22],
        pinky: [32, 36, 24],
    },
    oppose: 20,
    wrist: { flex: -15, deviate: 0 },
};

/** Arco en la izquierda: puño sobre la empuñadura, pulgar por encima. */
const BOW_HOLD: GripPose = {
    curl: {
        thumb: [15, 30, 20],
        index: [65, 80, 45],
        middle: [75, 88, 52],
        ring: [80, 88, 52],
        pinky: [82, 88, 52],
    },
    oppose: 35,
    wrist: { flex: 0, deviate: 5 },
    run: { flex: -30, deviate: 40 },
};

/** Mano de la cuerda: índice y corazón en gancho, anular y meñique recogidos, pulgar dentro. */
const BOW_DRAW: GripPose = {
    curl: {
        thumb: [20, 40, 30],
        index: [25, 70, 35],
        middle: [25, 70, 35],
        ring: [70, 85, 50],
        pinky: [75, 85, 50],
    },
    oppose: 40,
    wrist: { flex: 0, deviate: 0 },
};

/** Ballesta: puño en la culata con el índice estirado junto al gatillo. */
const TRIGGER: GripPose = {
    curl: {
        thumb: [20, 35, 25],
        index: [15, 25, 15],
        middle: [75, 88, 52],
        ring: [80, 88, 52],
        pinky: [82, 88, 52],
    },
    oppose: 45,
    wrist: { flex: 0, deviate: 0 },
};

/** Escudo: la mano en el asa, cerrada sobre una correa plana. */
const STRAP: GripPose = {
    curl: {
        thumb: [10, 25, 20],
        index: [72, 85, 50],
        middle: [76, 88, 50],
        ring: [78, 88, 50],
        pinky: [80, 88, 50],
    },
    oppose: 30,
    wrist: { flex: 0, deviate: 0 },
};

/** Rodela: asa central pequeña, puño apretado. */
const BUCKLER: GripPose = {
    curl: {
        thumb: [20, 35, 30],
        index: [78, 90, 55],
        middle: [82, 90, 55],
        ring: [84, 90, 55],
        pinky: [86, 90, 55],
    },
    oppose: 45,
    wrist: { flex: 0, deviate: 0 },
};

/** Postura por tipo de arma o escudo (los valores de `WeaponLook`/`OffhandLook`). */
export const GRIP_POSES: Readonly<Record<string, GripPose>> = {
    sword: HILT,
    axe: HILT,
    mace: HILT,
    dagger: DAGGER,
    greatsword: HEAVY,
    hammer: HEAVY,
    spear: POLE,
    staff: POLE,
    wand: WAND,
    orb: ORB,
    bow: BOW_HOLD,
    crossbow: TRIGGER,
    shield: STRAP,
    buckler: BUCKLER,
};

/** Posturas que no son de un objeto sino de la otra mano. */
export const BOW_DRAW_POSE: GripPose = BOW_DRAW;

/**
 * Postura de cada mano según lo que lleva; `null` deja la mano como la anima el clip. El arco va
 * en la izquierda (`heldJoint`) y la derecha tensa la cuerda. Las armas a dos manos solo cierran
 * la derecha: los clips no llevan la izquierda al mango, y un puño cerrado al aire se vería peor.
 */
export function handGrips(weapon: string, offhand: string): { R: GripPose | null; L: GripPose | null } {
    const w = weapon === 'none' ? null : (GRIP_POSES[weapon] ?? null);
    const o = offhand === 'none' ? null : (GRIP_POSES[offhand] ?? null);
    if (weapon === 'bow') return { R: BOW_DRAW_POSE, L: w };
    return { R: w, L: o };
}

/** CDX-MANOS-01: posturas de dedos que trae medida cada héroe en `data/art/poses_manos.json`. */
export type HandProfile =
    'libre' | 'accion' | 'empunadura' | 'ligera' | 'pinza' | 'abierta' | 'cuerda' | 'gatillo' | 'asa';

export const PROFILES: Readonly<Record<string, HandProfile>> = {
    sword: 'empunadura',
    axe: 'empunadura',
    mace: 'empunadura',
    dagger: 'pinza',
    wand: 'pinza',
    greatsword: 'ligera',
    hammer: 'ligera',
    spear: 'ligera',
    staff: 'ligera',
    bow: 'ligera',
    orb: 'abierta',
    crossbow: 'gatillo',
    shield: 'asa',
    buckler: 'asa',
};

/** Postura medida de cada mano; `null` = mano libre. Mismo reparto que `handGrips`. */
export function handProfiles(weapon: string, offhand: string): { R: HandProfile | null; L: HandProfile | null } {
    if (weapon === 'bow') return { R: 'cuerda', L: PROFILES.bow! };
    return { R: PROFILES[weapon] ?? null, L: PROFILES[offhand] ?? null };
}

/** CDX-PJ-07: la mano de la cuerda solo la agarra mientras suena un clip de disparo; el resto va suelta. */
export function drawsBow(clip: string | null | undefined): boolean {
    return !!clip && /(^|:)Disparar$/.test(clip);
}

/** Postura de la mano libre según el movimiento; `null` la deja como la anima el clip. */
export function freeProfile(state: string | null): 'libre' | 'accion' | null {
    if (state === 'idle' || state === 'walk' || state === 'run') return 'libre';
    return state === 'cast' ? 'accion' : null;
}
