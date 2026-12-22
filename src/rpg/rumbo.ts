// RUMBO-01 (creador, 2026-12-20, preguntas 1–3): inicio de la historia en dirección A.
// Escena del naufragio al empezar una partida nueva, la marca de la orilla (primera pista del
// Socio) y la línea de «Rumbo» del seguimiento de objetivos. Puro: sin DOM ni Babylon.
// Textos y sitio en `data/rpg/rumbo.json` (PROPUESTA). El estado son banderas de historia que
// se guardan con las misiones (`QuestLog`), así que una partida de antes no ve la escena.
import data from '../../data/rpg/rumbo.json';

/** Banderas de historia del inicio. */
export const RUMBO_FLAGS = {
    /** La pone la partida nueva: sin ella (guardados de antes) no hay escena ni rumbo. */
    inicio: 'rumbo.inicio',
    /** Ya vio (o se saltó) la escena del naufragio. */
    naufragio: 'rumbo.naufragio',
    /** Ya leyó la marca de la orilla. */
    marca: 'rumbo.marca',
    /** Ya le preguntó a Eligio por la marca. */
    eligio: 'rumbo.eligio',
} as const;

export interface RumboDef {
    naufragio: { lines: readonly string[] };
    marca: { x: number; y: number; radius: number; rotDeg: number; text: string };
    rumbo: Record<'despertar' | 'marca' | 'eligio', { text: string }>;
}

export const RUMBO: RumboDef = data;

/** Escena de texto que la interfaz enseña y cierra con `closeStoryScene(id)`. */
export interface StoryScene {
    id: 'naufragio' | 'marca' | 'tutorial';
    /**
     * `shipwreck`: tarjetas sobre negro, una tras otra. `note`: tarjeta breve sobre el juego.
     * `choice` (REB-19): tarjeta con dos botones; `closeStoryScene(id, elegido)`.
     */
    style: 'shipwreck' | 'note' | 'choice';
    lines: readonly string[];
    /** Sólo en `choice`: los dos botones; el segundo es también Esc. */
    choices?: readonly [string, string];
}

type Has = (flag: string) => boolean;

/** La línea de rumbo que toca (null = la partida no lleva este inicio). */
export function rumboLine(has: Has, def: RumboDef = RUMBO): string | null {
    if (!has(RUMBO_FLAGS.inicio)) return null;
    if (has(RUMBO_FLAGS.eligio)) return def.rumbo.eligio.text;
    if (has(RUMBO_FLAGS.marca)) return def.rumbo.marca.text;
    return def.rumbo.despertar.text;
}

/** ¿Está el jugador lo bastante cerca para leer la marca? */
export function nearMark(pos: { x: number; y: number }, def: RumboDef = RUMBO): boolean {
    const m = def.marca;
    return Math.hypot(pos.x - m.x, pos.y - m.y) <= m.radius;
}

/**
 * La escena pendiente: primero el naufragio; la marca, cuando el jugador llega a ella.
 * `markReached` = el jugador ya pisó el radio de la marca y aún no la ha leído.
 */
export function pendingScene(has: Has, markReached: boolean, def: RumboDef = RUMBO): StoryScene | null {
    if (!has(RUMBO_FLAGS.inicio)) return null;
    if (!has(RUMBO_FLAGS.naufragio)) return { id: 'naufragio', style: 'shipwreck', lines: def.naufragio.lines };
    if (markReached && !has(RUMBO_FLAGS.marca)) return { id: 'marca', style: 'note', lines: [def.marca.text] };
    return null;
}

/** Bandera que deja cerrar cada escena. */
export function flagForScene(id: Exclude<StoryScene['id'], 'tutorial'>): string {
    return id === 'naufragio' ? RUMBO_FLAGS.naufragio : RUMBO_FLAGS.marca;
}
