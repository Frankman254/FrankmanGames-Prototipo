// ANIM-CARGA: movimientos que la vista 3D del personaje sabe enseñar (creación).
export type PreviewMotion = 'idle' | 'walk' | 'run' | 'wave' | 'attack' | 'cast';

/** Botones de la creación, en orden. */
export const PREVIEW_MOTIONS: readonly { id: PreviewMotion; label: string }[] = [
    { id: 'idle', label: 'Reposo' },
    { id: 'walk', label: 'Caminar' },
    { id: 'run', label: 'Correr' },
    { id: 'wave', label: 'Saludar' },
    { id: 'attack', label: 'Atacar' },
    { id: 'cast', label: 'Hechizo' },
];
