// PN1-08 (creador, 2026-12-15): una misión es un grafo de fases. Cada fase agrupa
// objetivos (todos o uno cualquiera), y sus salidas eligen la fase siguiente según
// lo que hizo el jugador o según condiciones; «end» cierra la misión.
//
// El progreso se sigue guardando por objetivo (`progress[]` plano), así que el camino
// no se guarda: se recorre desde la primera fase cada vez. Una misión sin `phases`
// equivale a una fase por objetivo, en orden (PN1-04), y los guardados de antes valen.
import type { DialogueCondition } from './contracts';

export const QUEST_END = 'end';

export interface QuestExitDef {
    /** Fase siguiente (`id`) o `end`. */
    to: string;
    /** Sale por aquí si este objetivo (índice en `objectives`) está cumplido: ramas de una fase «any». */
    ifObjective?: number;
    /** Y si se cumplen estas condiciones (mismas que los diálogos). */
    if?: DialogueCondition[];
}

export interface QuestPhaseDef {
    id: string;
    /** Índices en `objectives`. Cada objetivo pertenece a una sola fase. */
    objectives: number[];
    /** `all`: hay que cumplirlos todos, en cualquier orden; `any`: basta uno. */
    mode: 'all' | 'any';
    /** Se prueba en orden y gana la primera que vale; sin ninguna, la fase siguiente de la lista (o `end`). */
    exits: QuestExitDef[];
}

/** Una fase por objetivo, en orden: el comportamiento de PN1-04. */
export function linearPhases(count: number): QuestPhaseDef[] {
    return Array.from({ length: count }, (_, i) => ({ id: `f${i + 1}`, objectives: [i], mode: 'all', exits: [] }));
}

export interface QuestWalk {
    /** Fase en curso; null = se llegó a `end` (lista para entregar). */
    current: QuestPhaseDef | null;
    /** Fases cumplidas por las que pasó el camino, en orden. */
    path: QuestPhaseDef[];
    /** Objetivos que cuentan: los de la fase en curso y los ya cumplidos del camino. */
    open: boolean[];
    /** Objetivos que enseña el diario: camino, fase en curso y lo que sigue mientras no haya ramas. */
    visible: boolean[];
}

const conditional = (p: QuestPhaseDef): boolean =>
    p.exits.some((e) => e.ifObjective !== undefined || (e.if !== undefined && e.if.length > 0));

function phaseDone(p: QuestPhaseDef, done: (i: number) => boolean): boolean {
    return p.mode === 'all' ? p.objectives.every(done) : p.objectives.some(done);
}

function nextOf(
    phases: readonly QuestPhaseDef[],
    k: number,
    done: (i: number) => boolean,
    holds: (list: readonly DialogueCondition[]) => boolean,
): number {
    const p = phases[k]!;
    for (const e of p.exits) {
        if (e.ifObjective !== undefined && !done(e.ifObjective)) continue;
        if (e.if && !holds(e.if)) continue;
        return e.to === QUEST_END ? -1 : phases.findIndex((x) => x.id === e.to);
    }
    return k + 1 < phases.length ? k + 1 : -1;
}

/**
 * Recorre el grafo desde la primera fase con lo que ya está cumplido.
 * `done(i)`: el objetivo i está cumplido por sí solo (sin mirar fases).
 */
export function walkQuest(
    phases: readonly QuestPhaseDef[],
    count: number,
    done: (i: number) => boolean,
    holds: (list: readonly DialogueCondition[]) => boolean = () => true,
): QuestWalk {
    const open = new Array<boolean>(count).fill(false);
    const visible = new Array<boolean>(count).fill(false);
    const path: QuestPhaseDef[] = [];
    let k = phases.length > 0 ? 0 : -1;
    // Las salidas sólo van hacia delante (lo comprueba la carga), así que el bucle acaba.
    for (let guard = 0; k >= 0 && guard <= phases.length; guard++) {
        const p = phases[k]!;
        if (!phaseDone(p, done)) {
            for (const i of p.objectives) open[i] = visible[i] = true;
            // Lo que viene después se enseña mientras el camino no dependa del jugador.
            let f = k;
            while (!conditional(phases[f]!)) {
                f = nextOf(phases, f, () => false, () => false);
                if (f < 0) break;
                for (const i of phases[f]!.objectives) visible[i] = true;
            }
            return { current: p, path, open, visible };
        }
        path.push(p);
        for (const i of p.objectives)
            if (done(i)) open[i] = visible[i] = true;
            else if (p.mode === 'all') visible[i] = true;
        k = nextOf(phases, k, done, holds);
    }
    return { current: null, path, open, visible };
}

/**
 * Errores de forma de un grafo (vacío = válido): ids únicos, cada objetivo en una sola
 * fase, salidas a fases que existen y sólo hacia delante (sin ciclos), y `ifObjective`
 * dentro de la propia fase.
 */
export function phaseErrors(phases: readonly QuestPhaseDef[], count: number): string[] {
    const errors: string[] = [];
    const ids = new Map<string, number>();
    phases.forEach((p, k) => {
        if (p.id === QUEST_END) errors.push(`phases[${k}]: «${QUEST_END}» está reservado`);
        if (ids.has(p.id)) errors.push(`phases[${k}]: id «${p.id}» repetido`);
        ids.set(p.id, k);
        if (p.objectives.length === 0) errors.push(`phases[${k}]: sin objetivos`);
    });
    const owner = new Array<number>(count).fill(-1);
    phases.forEach((p, k) =>
        p.objectives.forEach((i) => {
            if (!Number.isInteger(i) || i < 0 || i >= count) errors.push(`phases[${k}]: objetivo ${i} no existe`);
            else if (owner[i]! >= 0) errors.push(`phases[${k}]: el objetivo ${i} ya está en la fase ${owner[i]}`);
            else owner[i] = k;
        }),
    );
    owner.forEach((k, i) => {
        if (k < 0) errors.push(`el objetivo ${i} no está en ninguna fase`);
    });
    phases.forEach((p, k) =>
        p.exits.forEach((e, j) => {
            const at = `phases[${k}].exits[${j}]`;
            if (e.to !== QUEST_END) {
                const t = ids.get(e.to);
                if (t === undefined) errors.push(`${at}: fase «${e.to}» desconocida`);
                else if (t <= k) errors.push(`${at}: sólo se sale hacia delante (sin ciclos)`);
            }
            if (e.ifObjective !== undefined && !p.objectives.includes(e.ifObjective))
                errors.push(`${at}: el objetivo ${e.ifObjective} no es de esta fase`);
        }),
    );
    return errors;
}
