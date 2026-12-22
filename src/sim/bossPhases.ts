import bossesJson from '../../data/bosses.json';

/** REB-18: guarida de un jefe en el mundo abierto (`data/bosses.json`, `guaridas`). */
export interface BossLair {
    archetype: string;
    encendido: boolean;
    zona: string;
    x: number;
    y: number;
    nivel: number;
}

function lair(archetype: string): BossLair {
    const raw = (bossesJson as { guaridas: Record<string, unknown> }).guaridas[archetype] as Record<string, unknown> | undefined;
    if (!raw) throw new Error(`bosses.json: falta la guarida de ${archetype}`);
    const num = (k: string): number => {
        const v = raw[k];
        if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`bosses.json: guaridas.${archetype}.${k} no es un número`);
        return v;
    };
    if (typeof raw['encendido'] !== 'boolean') throw new Error(`bosses.json: guaridas.${archetype}.encendido no es sí/no`);
    if (typeof raw['zona'] !== 'string') throw new Error(`bosses.json: guaridas.${archetype}.zona no es texto`);
    return { archetype, encendido: raw['encendido'], zona: raw['zona'], x: num('x'), y: num('y'), nivel: num('nivel') };
}

/**
 * REB-18: al entrar en la fase salen `count` guardianes (`archetype`) y el jefe no recibe daño
 * mientras viva alguno, como mucho `maxSeconds` (así ninguna clase se queda atascada).
 */
export interface BossShieldDef {
    archetype: string;
    count: number;
    maxSeconds: number;
}

export interface BossPhaseDef {
    id: string;
    enterAtHealth: number;
    immuneWhileSummons?: boolean;
    shield?: BossShieldDef;
    mechanics: Array<'arena-shift' | 'summons' | 'pillar-ray' | 'enrage'>;
}

export interface BossDef {
    id: string;
    enrageSeconds: number;
    phases: BossPhaseDef[];
    firstKillReward: string | null;
}

export interface BossState {
    phaseIndex: number;
    elapsed: number;
    enraged: boolean;
    summonsAlive: number;
    firstKill: boolean;
    /** Segundos que le quedan al escudo de guardianes de la fase (0 = sin escudo). */
    shieldSeconds: number;
}

export type BossEvent =
    | { type: 'phase'; phase: string; requestCameraPauseMs: number }
    | { type: 'enrage' }
    | { type: 'immunity'; active: boolean }
    | { type: 'shield'; archetype: string; count: number }
    | { type: 'first-kill-reward'; itemId: string };

export const COMEJENAL_MAYOR_BOSS: BossDef = {
    id: 'comejenal_mayor',
    enrageSeconds: 210,
    firstKillReward: null,
    phases: [
        { id: 'tres-bocas', enterAtHealth: 1, mechanics: ['summons'] },
        // PROPUESTA (REB-18, 2026-12-21): al romperse una boca el nido se cierra y salen soldados a defenderlo.
        { id: 'dos-bocas', enterAtHealth: 2 / 3, mechanics: ['summons'], shield: { archetype: 'comejen_soldado', count: 2, maxSeconds: 20 } },
        { id: 'una-boca', enterAtHealth: 1 / 3, mechanics: ['summons'], shield: { archetype: 'comejen_soldado', count: 3, maxSeconds: 25 } },
        { id: 'sin-bocas', enterAtHealth: 0, mechanics: [] },
    ],
};

/** REB-18: el claro del Comejenal mayor; apagado hasta que el creador lo encienda. */
export const COMEJENAL_MAYOR_LAIR: BossLair = lair(COMEJENAL_MAYOR_BOSS.id);

export function validateBossDef(def: BossDef): void {
    if (def.phases.length !== 3 && def.phases.length !== 4)
        throw new Error('el jefe necesita tres fases o cuatro con cierre');
    if (def.phases[0]?.enterAtHealth !== 1) throw new Error('la primera fase debe empezar con 100% de vida');
    for (let i = 1; i < def.phases.length; i++)
        if (def.phases[i]!.enterAtHealth >= def.phases[i - 1]!.enterAtHealth)
            throw new Error('los umbrales de fase deben descender');
    if (def.enrageSeconds <= 0) throw new Error('enrageSeconds debe ser positivo');
}

export function createBossState(firstKill: boolean): BossState {
    return { phaseIndex: 0, elapsed: 0, enraged: false, summonsAlive: 0, firstKill, shieldSeconds: 0 };
}

/**
 * ¿El jefe no recibe daño? Con `immuneWhileSummons`, mientras viva una invocación; con escudo, mientras
 * viva un guardián y le quede tiempo. `summonsAlive` cuenta lo que pase el mundo: los guardianes si la
 * fase tiene escudo, las invocaciones si no.
 */
export function bossIsImmune(def: BossDef, state: BossState): boolean {
    const phase = def.phases[state.phaseIndex];
    if (!phase || state.summonsAlive <= 0) return false;
    if (phase.shield) return state.shieldSeconds > 0;
    return !!phase.immuneWhileSummons;
}

export function updateBoss(
    def: BossDef,
    state: BossState,
    dt: number,
    healthFraction: number,
    summonsAlive = state.summonsAlive,
): { state: BossState; events: BossEvent[] } {
    const events: BossEvent[] = [];
    const wasImmune = bossIsImmune(def, state);
    const next = {
        ...state,
        elapsed: state.elapsed + Math.max(0, dt),
        summonsAlive: Math.max(0, Math.floor(summonsAlive)),
        shieldSeconds: Math.max(0, (state.shieldSeconds ?? 0) - Math.max(0, dt)),
    };
    let phase = next.phaseIndex;
    while (phase + 1 < def.phases.length && healthFraction <= def.phases[phase + 1]!.enterAtHealth) phase++;
    if (phase !== next.phaseIndex) {
        next.phaseIndex = phase;
        events.push({ type: 'phase', phase: def.phases[phase]!.id, requestCameraPauseMs: 850 });
        const shield = def.phases[phase]!.shield;
        if (shield) {
            next.shieldSeconds = shield.maxSeconds;
            // Los guardianes aún no han salido: el mundo los pone al ver el suceso y los cuenta al tic siguiente.
            next.summonsAlive = Math.max(next.summonsAlive, shield.count);
            events.push({ type: 'shield', archetype: shield.archetype, count: shield.count });
        } else next.shieldSeconds = 0;
    }
    if (!next.enraged && next.elapsed >= def.enrageSeconds) {
        next.enraged = true;
        events.push({ type: 'enrage' });
    }
    const immune = bossIsImmune(def, next);
    if (immune !== wasImmune) events.push({ type: 'immunity', active: immune });
    return { state: next, events };
}

export function completeBoss(def: BossDef, state: BossState): BossEvent[] {
    return state.firstKill && def.firstKillReward
        ? [{ type: 'first-kill-reward', itemId: def.firstKillReward }]
        : [];
}
