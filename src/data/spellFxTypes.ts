// ARQ-03: tipos de los perfiles visuales por hechizo (data/spell-fx.json).
// Viven en data/ para que la validación no dependa del render; el render los
// importa de aquí. Solo tipos: nada de Babylon.
import type { Element } from '../rpg/contracts';
import type { Rgb } from '../world/dayNight';

/** Ráfaga de partículas (la dibuja `BurstPool` en src/render/fx/particles.ts). */
export interface BurstOptions {
    count: number;
    color: Rgb;
    core: Rgb;
    /** Radio de la esfera de salida. */
    radius?: number;
    speed?: [number, number];
    size?: [number, number];
    life?: [number, number];
    /** Gravedad vertical (negativa = caen; positiva = suben como chispas). */
    gravity?: number;
    /** Dirección dominante (cono hacia arriba si no se da). */
    upward?: boolean;
}

/** Opciones de un anillo que crece y se desvanece. */
export interface RingDef {
    type: 'ring';
    diameter: number;
    thickness: number;
    color: Rgb;
    alpha: number;
    growTo: number;
    duration: number;
    rotateSpeed?: number;
}

/** Opciones de un decal en el suelo. */
export interface DecalDef {
    type: 'disc' | 'cone_decal' | 'line_decal';
    radius?: number;
    width?: number;
    color: Rgb;
    alpha: number;
    fadeSeconds: number;
}

/** Opciones de un cono mesh. */
export interface ConeMeshDef {
    type: 'cone_mesh';
    height: number;
    diameter: number;
    color: Rgb;
    alpha: number;
    fadeSeconds: number;
}

/** Opciones de líneas de slash. */
export interface SlashLinesDef {
    count: number;
    type: 'lines';
    length: number;
    color: Rgb;
    alpha: number;
    fadeSeconds: number;
}

/** Proyectil personalizado. */
export interface ProjectileDef {
    type: 'sphere' | 'cylinder';
    diameter?: number;
    height?: number;
    diameterTop?: number;
    diameterBottom?: number;
    color: Rgb;
    core: Rgb;
}

/** Fase de anticipación. */
export interface AnticipationPhase {
    handBurst: BurstOptions;
    groundRing: RingDef;
}

/** Fase de lanzamiento. */
export interface CastPhase {
    projectile?: ProjectileDef;
    trail?: BurstOptions & { rate: number };
    ring?: RingDef;
    waveRing?: RingDef;
    cone?: ConeMeshDef;
    upwardParticles?: BurstOptions;
    frostParticles?: BurstOptions;
    swirlParticles?: BurstOptions;
    emberParticles?: BurstOptions;
    crystalParticles?: BurstOptions;
    windParticles?: BurstOptions;
    waterParticles?: BurstOptions;
    decal?: DecalDef;
}

/** Fase de impacto. */
export interface ImpactPhase {
    burst: BurstOptions;
    ring?: RingDef;
    decal?: DecalDef;
    splash?: BurstOptions;
    crystals?: BurstOptions;
    iceShards?: BurstOptions;
    glow?: BurstOptions;
    slashLines?: SlashLinesDef;
    frostLine?: { type: 'line_decal'; width: number; color: Rgb; alpha: number; fadeSeconds: number };
}

/** Fase de disipación. */
export interface DissipationPhase {
    embers?: BurstOptions;
    frostMist?: BurstOptions;
    windMist?: BurstOptions;
    mist?: BurstOptions;
    fadeParticles?: BurstOptions;
}

/** Perfil visual completo de un hechizo. */
export interface SpellFxProfile {
    element: Element;
    anticipation: AnticipationPhase;
    cast: CastPhase;
    impact: ImpactPhase;
    dissipation: DissipationPhase;
}

// ── HZ-PUL-FX: firmas ──────────────────────────────────────────────────────
// Cada hechizo se compone con unas pocas piezas dibujadas por el sombreador
// (src/render/fx/pieceShaders.ts). El radio, el ángulo y el largo NO se escriben aquí:
// salen siempre del área real del hechizo.

/** Dibujos del suelo (`GROUND_PATTERNS[n]` ↔ número en el sombreador). */
export const GROUND_PATTERNS = [
    'fire',
    'frost',
    'water',
    'earth',
    'air',
    'lightning',
    'mola',
    'roots',
    'rain',
    'smoke',
    'light',
] as const;
export type GroundPattern = (typeof GROUND_PATTERNS)[number];

/** Cómo recorre el dibujo la forma. El borde real se ve desde el primer instante. */
export const GROUND_MOTIONS = ['fade', 'expand', 'contract', 'sweep', 'advance', 'spin'] as const;
export type GroundMotion = (typeof GROUND_MOTIONS)[number];

/** Formas del suelo, con las mismas medidas que la simulación (`src/sim/shapes.ts`). */
export const GROUND_SHAPES = ['circle', 'cone', 'line', 'cross', 'square', 'star'] as const;

/** Dibujos de las piezas de aire (tarjetas, cintas y cortinas). */
export const AIR_PATTERNS = [
    'glow',
    'bolt',
    'flame',
    'geyser',
    'wind',
    'shard',
    'arrow',
    'drop',
    'feather',
    'smoke',
    'burst',
    'wave',
    'slash',
    'thread',
    'vine',
    'chain',
    'mola',
    'shield',
    'eye',
    'sun',
    'heal',
    'spiral',
    'chevron',
    'star',
    'clock',
    'paw',
    'mask',
    'sight',
    'drum',
    'flake',
    'rock',
    'thorns',
    'fish',
    'bird',
    'link',
    'spike',
] as const;
export type AirPattern = (typeof AIR_PATTERNS)[number];

/** Cómo se colocan las tarjetas y cintas de una pieza. */
export const PIECE_FORMS = ['cards', 'fly', 'fall', 'curtain', 'slash', 'glyph', 'mark'] as const;
export type PieceForm = (typeof PIECE_FORMS)[number];
/** `fill`: repartidas por el área real; `ring`: en su borde; `center`: juntas; `ahead`: delante. */
export const PIECE_PLACES = ['fill', 'ring', 'center', 'ahead'] as const;
export type PiecePlace = (typeof PIECE_PLACES)[number];
export const PIECE_CURVES = ['still', 'open', 'close', 'pop', 'grow'] as const;
export type PieceCurve = (typeof PIECE_CURVES)[number];

export interface PieceDef {
    form: PieceForm;
    /** Dibujo de aire, o de suelo si `form` es `mark`. */
    pattern: AirPattern | GroundPattern;
    count: number;
    width: number;
    height: number;
    seconds: number;
    delay: number;
    place: PiecePlace;
    /** Radio propio (m); sin él, el del área del hechizo. */
    radius?: number;
    /** Velocidad hacia fuera (negativa = hacia dentro) y hacia arriba (m/s). */
    speed: number;
    rise: number;
    /** Altura sobre el suelo (m). */
    lift: number;
    curve: PieceCurve;
    /** Apertura de los tajos y cortinas (grados). */
    sweep: number;
    color?: [number, number, number];
    alpha: number;
}

/** Firma visual de un hechizo. */
export interface SpellSignature {
    color: [number, number, number];
    /** Dibujo del área real en el suelo. */
    area?: { pattern: GroundPattern; motion: GroundMotion; front: number; seconds: number; alpha: number };
    /** Sobre el lanzador, al lanzar. */
    cast: PieceDef[];
    /** En el área real, cuando cae el golpe. */
    land: PieceDef[];
    /** Sobre cada objetivo alcanzado. */
    hit: PieceDef[];
    /** Cinta de la mano al objetivo; `chain`: también de un objetivo al siguiente. */
    link?: { pattern: AirPattern; width: number; seconds: number; chain: boolean };
    /** Silueta del proyectil. */
    shot?: { pattern: AirPattern; width: number; length: number; arc: boolean };
}

/** Piezas que lleva encima quien tiene un estado: órbita, banda, corona, subida o a los pies. */
export const BODY_FORMS = ['orbit', 'band', 'crown', 'rise'] as const;
export type BodyForm = (typeof BODY_FORMS)[number];
export interface BodyPiece {
    form: BodyForm;
    pattern: AirPattern;
    count: number;
    width: number;
    height: number;
    radius: number;
    /** Fracción de la altura del cuerpo. */
    lift: number;
    /** Vueltas (rad/s) o subida (m/s). */
    speed: number;
    alpha: number;
}
export interface BodyLook {
    color: [number, number, number];
    pieces: BodyPiece[];
}
