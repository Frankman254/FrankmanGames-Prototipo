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
