// REB-19 (creador, 2026-12-04 y 2026-12-20, pregunta 4): tutorial opcional sin bloqueos.
// Se elige al terminar el naufragio de RUMBO-01. Saltarlo no quita nada: el kit de la clase
// sigue en la mochila y la tarjeta de EQUIPO-AVISO enseña a ponérselo, así que nadie llega
// sin equipo a la primera pelea. Quien lo saltó puede pedírselo a Eligio después.
// Los pasos van en orden fijo y se guardan como banderas de historia (`QuestLog`), así que al
// volver a abrir la partida se retoma donde se quedó. Puro: sin DOM ni Babylon.
// Pasos, textos y recompensas en `data/rpg/tutorial.json` (PROPUESTA).
import data from '../../data/rpg/tutorial.json';
import { RUMBO_FLAGS } from './rumbo';

export const TUTORIAL_FLAGS = {
    /** Eligió hacerlo (al empezar o, después, con Eligio). */
    si: 'tutorial.si',
    /** Eligió saltarlo al empezar. */
    no: 'tutorial.no',
    /** Venció a un enemigo con el tutorial en marcha. */
    pelea: 'tutorial.pelea',
} as const;

/** HECHIZO-AVISO: ya lanzó un hechizo alguna vez (lo pone la sesión, con o sin tutorial). */
export const SPELL_FLAG = 'hechizo.lanzado';

export type TutorialCheck = 'arma' | 'prenda' | 'mision' | 'hechizo' | 'pelea' | 'oficio';

export interface TutorialStepDef {
    id: string;
    check: TutorialCheck;
    questId?: string;
    text: string;
    reward: { itemId: string; quantity: number } | null;
}

export interface TutorialDef {
    prompt: string;
    yes: { label: string };
    skip: { label: string };
    steps: readonly TutorialStepDef[];
}

export const TUTORIAL: TutorialDef = data as TutorialDef;

/** Lo que el tutorial necesita saber de la partida para dar un paso por hecho. */
export interface TutorialFacts {
    /** Algo en la mano. */
    weapon: boolean;
    /** Alguna prenda puesta. */
    garment: boolean;
    /** Estado de una misión: aceptada o hecha cuenta. */
    questTaken(questId: string): boolean;
    /** Algún oficio con experiencia. */
    craft: boolean;
}

type Has = (flag: string) => boolean;

export function stepFlag(step: TutorialStepDef): string {
    return `tutorial.paso.${step.id}`;
}

/** ¿Toca la pregunta? Sólo en la partida nueva, justo después del naufragio, una vez. */
export function needsChoice(has: Has): boolean {
    return (
        has(RUMBO_FLAGS.inicio) &&
        has(RUMBO_FLAGS.naufragio) &&
        !has(TUTORIAL_FLAGS.si) &&
        !has(TUTORIAL_FLAGS.no)
    );
}

/** Índice del paso en curso; `steps.length` si ya terminó; -1 si no se está haciendo. */
export function currentStep(has: Has, def: TutorialDef = TUTORIAL): number {
    if (!has(TUTORIAL_FLAGS.si)) return -1;
    const i = def.steps.findIndex((s) => !has(stepFlag(s)));
    return i < 0 ? def.steps.length : i;
}

/** La línea del seguimiento de objetivos (null = no se hace o ya terminó). */
export function tutorialLine(
    has: Has,
    def: TutorialDef = TUTORIAL,
): { text: string; step: number; total: number } | null {
    const i = currentStep(has, def);
    if (i < 0 || i >= def.steps.length) return null;
    return { text: def.steps[i]!.text, step: i + 1, total: def.steps.length };
}

function met(step: TutorialStepDef, has: Has, facts: TutorialFacts): boolean {
    switch (step.check) {
        case 'arma':
            return facts.weapon;
        case 'prenda':
            return facts.garment;
        case 'mision':
            return step.questId !== undefined && facts.questTaken(step.questId);
        case 'hechizo':
            return has(SPELL_FLAG);
        case 'pelea':
            return has(TUTORIAL_FLAGS.pelea);
        case 'oficio':
            return facts.craft;
    }
}

/**
 * Pasos que se cumplen ahora, en orden y desde el que está en curso: el primero que falte
 * corta la cuenta, así nunca se da por hecho un paso posterior saltándose uno anterior.
 */
export function stepsDone(has: Has, facts: TutorialFacts, def: TutorialDef = TUTORIAL): TutorialStepDef[] {
    const out: TutorialStepDef[] = [];
    const start = currentStep(has, def);
    if (start < 0) return out;
    for (let i = start; i < def.steps.length; i++) {
        const s = def.steps[i]!;
        if (!met(s, has, facts)) break;
        out.push(s);
    }
    return out;
}
