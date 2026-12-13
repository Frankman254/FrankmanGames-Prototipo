// CLA-OFI-01 (creador, 2026-12-13): «no hay animaciones de los oficios cuando estamos recolectando
// mineral, talando madera, recolectando plantas o pescando».
//
// Lógica pura, sin Babylon: qué animación pone el avatar mientras trabaja. Primero busca el clip
// propio del oficio en el GLB (`Minar`, `Talar`, `Recolectar`, `Pescar_Espera`, `Pescar_Tirar`:
// los hará Codex, CDX-ANIM-OFI-01). Mientras no existan, usa un clip que ya tienen los héroes:
// el golpe del arma en bucle para minar y talar (gesto de hachazo/picazo), el de lanzar para
// cosechar y pescar.
import type { AnimState } from '../../world/rigs';

export type WorkKind = 'mine' | 'chop' | 'pick' | 'fishWait' | 'fishBite';

export interface WorkAnim {
    /** Clip propio del oficio en el GLB (si el modelo lo tiene, manda). */
    readonly clip: string;
    /** Estado de reserva con los clips que ya hay. */
    readonly fallback: AnimState;
    /** Velocidad de reproducción (el golpe de trabajo, más pausado que el de combate). */
    readonly speed: number;
    /** Se repite al terminar (true) o se queda en el último fotograma hasta cambiar (false). */
    readonly loop: boolean;
}

const WORK: Record<WorkKind, WorkAnim> = {
    mine: { clip: 'Minar', fallback: 'attack', speed: 0.7, loop: true },
    chop: { clip: 'Talar', fallback: 'attack', speed: 0.7, loop: true },
    pick: { clip: 'Recolectar', fallback: 'cast', speed: 0.8, loop: true },
    fishWait: { clip: 'Pescar_Espera', fallback: 'idle', speed: 1, loop: true },
    fishBite: { clip: 'Pescar_Tirar', fallback: 'cast', speed: 1.4, loop: true },
};

/** Oficio de recolección (`data/rpg/professions.json`) → gesto. Desconocido: cosechar. */
export function workForProfession(profession: string): WorkKind {
    if (profession === 'miner') return 'mine';
    if (profession === 'woodcutter') return 'chop';
    return 'pick';
}

/**
 * Qué trabajo está haciendo el jugador ahora: recolectando (oficio del nodo) o pescando
 * (esperando o con el pez picado). Null si no trabaja.
 */
export function currentWork(
    gatheringProfession: string | null,
    fishingState: 'waiting' | 'bite' | null,
): WorkKind | null {
    if (gatheringProfession !== null) return workForProfession(gatheringProfession);
    if (fishingState === 'bite') return 'fishBite';
    if (fishingState === 'waiting') return 'fishWait';
    return null;
}

export function workAnim(kind: WorkKind): WorkAnim {
    return WORK[kind];
}
