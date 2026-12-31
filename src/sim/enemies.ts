// Enemigos con intención: máquina de estados propia
// Idle → Acquire → Pursue → Telegraph → Attack → Recover (→ Stagger) → Dead.
// Todo ataque pasa por Telegraph: el área queda fijada al empezar el aviso y
// sólo se resuelve al terminarlo, así que salir de ella a tiempo lo esquiva.
// Además del ataque básico cada arquetipo puede tener hechizos propios con su
// enfriamiento: en Pursue usa el primero que esté listo y a su alcance.
// Con zonas cada enemigo tiene nivel: sus cifras escalan con él y los hechizos
// con `minLevel` sólo los usa a partir de ese nivel; los de un jefe con `minPhase`,
// a partir de esa fase (REB-18).
import type { TargetRef } from './participants';
import type { ArchetypeDef, EnemiesDef, EnemyAttackDef } from '../data/schema';
import type { LevelScalingDef } from '../data/zonesSchema';
import type { GameEvent } from './events';
import { slide, stepAlongPath } from './movement';
import { nearestSpotWithLOS } from './navGrid';
import type { NavGrid } from './navGrid';
import type { Pathfinder } from './pathfinder';
import type { Rng } from '../core/rng';
import { shapeHitsCircle, type PlacedShape } from './shapes';
import { copy, dist, distSq, type Vec2 } from '../core/vec2';
import { scaleArchetype } from './zones';

export type EnemyState = 'idle' | 'acquire' | 'pursue' | 'telegraph' | 'attack' | 'recover' | 'stagger' | 'dead';

export interface Enemy {
    id: number;
    /** Arquetipo ya escalado a `level` (el mismo objeto de los datos si está a su nivel base). */
    def: ArchetypeDef;
    level: number;
    /** Escala del modelo por su nivel (F20): 1 en el nivel base. Solo la usa el render. */
    size: number;
    /** Zona que lo puso, o null (encuentro, misión, depuración). */
    zoneId: string | null;
    pos: Vec2;
    prevPos: Vec2;
    radius: number;
    speed: number;
    facing: number;
    path: Vec2[];
    home: Vec2;
    health: number;
    state: EnemyState;
    /** Segundos en el estado actual. */
    stateTime: number;
    attackCooldown: number;
    /** Enfriamiento restante de cada hechizo de `def.spells`. */
    spellCooldowns: number[];
    /** Ataque o hechizo en curso (aviso, golpe y recuperación); el básico si no hay ninguno. */
    current: EnemyAttackDef;
    repathTimer: number;
    /** En Idle: volviendo a casa tras soltar la correa (ignora al jugador). */
    returning: boolean;
    /** Aviso en curso (sólo en Telegraph). */
    telegraph: PlacedShape | null;
    /** Invocador que lo llamó, o null. */
    summonerId: number | null;
    /** Aturdido por un estado: no piensa ni avanza el tiempo de su estado (Slice 03). */
    frozen: boolean;
    /** Oculto: no se le puede apuntar y la simulación pausa su conducta. */
    hidden: boolean;
    hiddenSecondsRemaining: number;
    /** Recogió botín del suelo y huye; el mundo conserva el objeto hasta su muerte. */
    fleeing: boolean;
    /** Guardián de piso de mazmorra: su muerte activa la recompensa del piso. */
    guardian: boolean;
    // Combate táctico (los pone el mundo cada tick a partir de sus estados).
    /** Ritmo de sus enfriamientos (1 = normal; el agotamiento lo baja). */
    cooldownRate: number;
    /** Desorientado: no retrocede para mantener la distancia. */
    disoriented: boolean;
    /** Segundos de más del aviso en curso (embotamiento). */
    telegraphExtra: number;
    /** GRP-01: participante al que persigue cuando hay varios (ver `EnemySystem.targetOf`). */
    targetId?: number | null;
    /** Regla opcional de selección de objetivo. */
    targeting?: 'weakest';
    /** Fase actual de un jefe con fases declaradas en la simulación. */
    bossPhaseIndex?: number;
}

/** Lo que los enemigos necesitan del mundo. */
export interface EnemyContext {
    grid: NavGrid;
    pathfinder: Pathfinder;
    rng: Rng;
    /** `hidden`: vuela tan alto que no lo ven (no lo detectan y quien lo perseguía lo pierde). */
    player: TargetRef;
    /**
     * GRP-01: todos los participantes del bando del jugador (el jugador primero) cuando hay
     * compañeros; sin ellos, undefined y los enemigos solo miran a `player`, como siempre.
     */
    readonly players?: readonly TargetRef[];
    /** SRV-02: ¿puede este enemigo fijarse en ese participante y darle? Sin él, sí (ver `FightBook`). */
    canHurt?(source: Enemy, targetId: number): boolean;
    /** Resuelve un golpe enemigo contra el jugador, o contra el participante `targetId`. */
    hitPlayer(source: Enemy, attack: EnemyAttackDef, targetId?: number): void;
    /** Combate v2: proyectil teledirigido al jugador, o al participante `targetId`. */
    launchHoming(source: Enemy, attack: EnemyAttackDef, targetId?: number): void;
    /**
     * Combate táctico: al empezar un aviso. Devuelve los segundos de más que
     * tarda (embotamiento) o null si el lanzamiento falla. Sin él, 0.
     */
    castStart?(source: Enemy, attack: EnemyAttackDef): number | null;
    /** Combate táctico: ¿puede poner ahora esa trampa (espaciado)? Sin él, sí. */
    canPlaceTrap?(source: Enemy, attack: EnemyAttackDef, at: Vec2): boolean;
    /** Combate táctico: pone la trampa de un ataque `effect: 'trap'` en `at`. */
    placeTrap?(source: Enemy, attack: EnemyAttackDef, at: Vec2): void;
    /** Retira del suelo un objeto que esté cerca del enemigo. */
    stealLoot?(source: Enemy, radius: number): boolean;
    newId(): number;
    emit(e: GameEvent): void;
    /** Un ataque avisado (no el básico) acaba de caer: puede abrir la protección de un jefe. */
    blow?(source: Enemy, shape: PlacedShape): void;
}

/** Niveles base de cada arquetipo (fichas RPG) y curvas de escalado. */
export interface EnemyLevels {
    baseLevel(archetype: string): number;
    scaling: LevelScalingDef;
    /** Escala del modelo a ese nivel (F20); sin ella, 1. */
    size?(archetype: string, level: number): number;
}

/** SACO-01: segundos sin golpes ni empujones hasta que el saco se recompone y vuelve a su sitio. */
export const TRAINING_RESET_SECONDS = 4;
/** El saco mira a la entrada del patio. */
const TRAINING_FACING = -Math.PI / 2;

export class EnemySystem {
    readonly list: Enemy[] = [];
    private readonly scaled = new Map<string, ArchetypeDef>();

    constructor(
        private readonly def: EnemiesDef,
        private readonly levels: EnemyLevels | null = null,
    ) {}

    /** Nivel base de un arquetipo (1 sin fichas de nivel). */
    baseLevel(archetype: string): number {
        return this.levels?.baseLevel(archetype) ?? 1;
    }

    /** Arquetipo escalado a un nivel (cacheado). */
    archetypeAt(archetype: string, level: number): ArchetypeDef {
        const a = this.def.archetypes[archetype];
        if (!a) throw new Error(`arquetipo desconocido: ${archetype}`);
        const base = this.baseLevel(archetype);
        if (!this.levels || level === base) return a;
        const key = `${archetype}:${level}`;
        let s = this.scaled.get(key);
        if (!s) this.scaled.set(key, (s = scaleArchetype(a, level, base, this.levels.scaling)));
        return s;
    }

    /** `level` null = el nivel base del arquetipo (como antes de las zonas). */
    spawn(
        id: number,
        archetype: string,
        pos: Vec2,
        summonerId: number | null = null,
        level: number | null = null,
        zoneId: string | null = null,
        guardian = false,
    ): Enemy {
        const lv = Math.max(1, Math.round(level ?? this.baseLevel(archetype)));
        const a = this.archetypeAt(archetype, lv);
        const e: Enemy = {
            id,
            def: a,
            level: lv,
            size: this.levels?.size?.(archetype, lv) ?? 1,
            zoneId,
            pos: copy(pos),
            prevPos: copy(pos),
            radius: a.radius,
            speed: a.speed,
            facing: a.training ? TRAINING_FACING : 0,
            path: [],
            home: copy(pos),
            health: a.maxHealth,
            state: 'idle',
            stateTime: 0,
            attackCooldown: 0,
            // Los hechizos empiezan a medio enfriar para que no abran todos el combate.
            spellCooldowns: a.spells.map((sp) => sp.cooldown * 0.5),
            current: a.attack,
            repathTimer: 0,
            returning: false,
            telegraph: null,
            summonerId,
            frozen: false,
            hidden: false,
            hiddenSecondsRemaining: 0,
            fleeing: false,
            guardian,
            cooldownRate: 1,
            disoriented: false,
            telegraphExtra: 0,
        };
        this.list.push(e);
        return e;
    }

    get(id: number): Enemy | undefined {
        return this.list.find((e) => e.id === id);
    }

    /** Quita un enemigo de la lista (cadáveres del mundo abierto). */
    remove(id: number): void {
        const i = this.list.findIndex((e) => e.id === id);
        if (i >= 0) this.list.splice(i, 1);
    }

    aliveCount(): number {
        let n = 0;
        for (const e of this.list) if (e.state !== 'dead') n++;
        return n;
    }

    maxRadius(): number {
        let r = 0;
        for (const a of Object.values(this.def.archetypes)) r = Math.max(r, a.radius);
        return r;
    }

    /**
     * Aplica daño ya tirado. Despierta a un enemigo en Idle, lo aturde (Stagger)
     * si el golpe supera su umbral y lo mata a 0 de vida.
     */
    damage(e: Enemy, amount: number, emit: (ev: GameEvent) => void): void {
        if (e.state === 'dead') return;
        if (e.def.training) {
            // El saco no muere: al vaciarse se rellena, para seguir probando sin parar.
            e.health = e.health > amount ? e.health - amount : e.def.maxHealth;
            e.stateTime = 0;
            e.returning = false;
            e.path.length = 0;
            return;
        }
        e.health = Math.max(0, e.health - amount);
        if (e.health <= 0) {
            enter(e, 'dead');
            e.hidden = false;
            e.hiddenSecondsRemaining = 0;
            e.path.length = 0;
            emit({ type: 'enemyDeath', enemyId: e.id, archetype: e.def.id });
            return;
        }
        if (e.def.staggerDamage > 0 && amount >= e.def.staggerDamage && e.state !== 'stagger') {
            enter(e, 'stagger');
            e.path.length = 0;
            emit({ type: 'stagger', enemyId: e.id });
            return;
        }
        if (e.state === 'idle') {
            e.returning = false;
            enter(e, 'acquire');
        }
    }

    tick(dt: number, ctx: EnemyContext): void {
        let budget = this.def.maxRepathsPerTick;
        const useRepath = (): boolean => {
            if (budget <= 0) return false;
            budget--;
            return true;
        };
        // Las invocaciones se añaden al final de la lista y empiezan en el siguiente tick.
        const n = this.list.length;
        for (let i = 0; i < n; i++) {
            const e = this.list[i]!;
            e.prevPos = copy(e.pos);
            if (e.state === 'dead') {
                e.stateTime += dt;
                continue;
            }
            if (e.frozen) continue;
            if (e.hidden) {
                e.hiddenSecondsRemaining = Math.max(0, e.hiddenSecondsRemaining - dt);
                const players = ctx.players ?? [ctx.player];
                const approached = players.some(
                    (p) => p.alive && !p.hidden && dist(e.pos, p.pos) <= (e.def.hide?.revealDistance ?? 0),
                );
                if (!approached && e.hiddenSecondsRemaining > 0) continue;
                e.hidden = false;
            }
            e.stateTime += dt;
            const cdt = dt * e.cooldownRate;
            e.attackCooldown = Math.max(0, e.attackCooldown - cdt);
            for (let k = 0; k < e.spellCooldowns.length; k++)
                e.spellCooldowns[k] = Math.max(0, e.spellCooldowns[k]! - cdt);
            e.repathTimer -= dt;
            if (e.def.stealLootRadius > 0 && !e.fleeing && ctx.stealLoot?.(e, e.def.stealLootRadius)) {
                e.fleeing = true;
                e.targetId = null;
                enter(e, 'pursue');
            }
            if (e.fleeing) {
                this.flee(e, dt, ctx);
                continue;
            }
            if (e.def.training) {
                this.settleTraining(e, dt, ctx, useRepath);
                continue;
            }
            this.think(e, dt, ctx, useRepath);
        }
    }

    /**
     * GRP-01: a quién mira el enemigo. Sin compañeros, al jugador (como siempre). Con ellos, una
     * regla sencilla y determinista: sigue con su objetivo mientras esté vivo y visible; si lo
     * pierde, elige el participante vivo y visible más cercano (en reposo, solo si lo ve dentro de
     * su alcance de vista; ya en pelea, aunque no lo vea). Empate: el primero de la lista (el
     * jugador). Sin nadie válido devuelve un objetivo muerto y el enemigo vuelve a casa.
     */
    /**
     * CARACTER-01: ¿lo ataca este monstruo, quieto, al verlo? Agresivo (sin `temper`): sí.
     * Pacífico: nunca. Respeta al fuerte: no si el objetivo le saca `respectLevelGap` niveles o más.
     * Solo cuenta en reposo: si le pegan o su grupo pelea, se defiende como cualquiera.
     */
    provokedBy(e: Enemy, r: TargetRef): boolean {
        const t = e.def.temper;
        if (t === undefined) return true;
        if (t === 'peaceful') return false;
        const gap = this.def.respectLevelGap;
        return gap === undefined || r.level === undefined || r.level - e.level < gap;
    }

    targetOf(e: Enemy, ctx: EnemyContext): TargetRef {
        const list = ctx.players;
        if (!list) return ctx.player;
        const valid = (r: TargetRef): boolean => r.alive && sees(e, r) && (ctx.canHurt?.(e, r.id) ?? true);
        if (e.targeting === 'weakest') {
            let weakest: TargetRef | null = null;
            let weakestRatio = Infinity;
            let weakestDistance = Infinity;
            for (const r of list) {
                if (!valid(r)) continue;
                const d = dist(e.pos, r.pos);
                if (d > e.def.sightRange || !ctx.grid.lineOfSight(e.pos, r.pos)) continue;
                if (e.state === 'idle' && !this.provokedBy(e, r)) continue;
                const ratio =
                    r.health !== undefined && r.maxHealth !== undefined && r.maxHealth > 0 ? r.health / r.maxHealth : 1;
                if (ratio < weakestRatio || (ratio === weakestRatio && d < weakestDistance)) {
                    weakest = r;
                    weakestRatio = ratio;
                    weakestDistance = d;
                }
            }
            if (weakest) {
                e.targetId = weakest.id;
                return weakest;
            }
        }
        if (e.targetId != null) {
            const cur = list.find((r) => r.id === e.targetId);
            if (cur && valid(cur)) return cur;
        }
        const engaged = e.state !== 'idle';
        let best: TargetRef | null = null;
        let bd = Infinity;
        for (const r of list) {
            if (!valid(r)) continue;
            const d = dist(e.pos, r.pos);
            if (!engaged && (d > e.def.sightRange || !this.provokedBy(e, r) || !ctx.grid.lineOfSight(e.pos, r.pos)))
                continue;
            if (d < bd) {
                bd = d;
                best = r;
            }
        }
        if (best) {
            e.targetId = best.id;
            return best;
        }
        e.targetId = null;
        return { id: -1, pos: e.pos, radius: 0, alive: false };
    }

    private think(e: Enemy, dt: number, ctx: EnemyContext, useRepath: () => boolean): void {
        const a = e.def;
        const pl = this.targetOf(e, ctx);
        switch (e.state) {
            case 'idle': {
                if (e.returning) {
                    if (e.path.length === 0 && useRepath()) e.path = ctx.pathfinder.findPath(e.pos, e.home);
                    stepAlongPath(e, dt, 1, ctx.grid);
                    if (distSq(e.pos, e.home) < 1 || e.path.length === 0) {
                        e.returning = false;
                        e.path.length = 0;
                    }
                    return;
                }
                if (
                    pl.alive &&
                    sees(e, pl) &&
                    dist(e.pos, pl.pos) <= a.sightRange &&
                    this.provokedBy(e, pl) &&
                    ctx.grid.lineOfSight(e.pos, pl.pos)
                )
                    enter(e, 'acquire');
                return;
            }
            case 'acquire':
                face(e, pl.pos);
                if (!pl.alive || !sees(e, pl)) return enter(e, 'idle');
                if (e.stateTime >= a.acquireSeconds) enter(e, 'pursue');
                return;
            case 'pursue':
                return this.pursue(e, dt, ctx, useRepath);
            case 'telegraph':
                this.moveInTelegraph(e, dt, ctx);
                if (e.stateTime >= e.current.telegraphSeconds + e.telegraphExtra) {
                    this.resolve(e, ctx);
                    // El golpe puede matarlo (espinas, reflejo): un muerto no vuelve a atacar.
                    if ((e.state as EnemyState) !== 'dead') enter(e, 'attack');
                }
                return;
            case 'attack':
                if (e.stateTime >= e.current.attackSeconds) enter(e, 'recover');
                return;
            case 'recover':
                if (e.stateTime >= e.current.recoverSeconds) enter(e, 'pursue');
                return;
            case 'stagger':
                if (e.stateTime >= a.staggerSeconds) enter(e, 'pursue');
                return;
        }
    }

    /** SACO-01: quieto mientras le pegan; tras una pausa recupera la vida y camina a su sitio. */
    private settleTraining(e: Enemy, dt: number, ctx: EnemyContext, useRepath: () => boolean): void {
        const away = distSq(e.pos, e.home) > 0.01;
        if (!away && e.health >= e.def.maxHealth) e.stateTime = 0;
        if (e.stateTime < TRAINING_RESET_SECONDS) return;
        e.health = e.def.maxHealth;
        if (!away) return;
        e.returning = true;
        if (e.path.length === 0 && useRepath()) e.path = ctx.pathfinder.findPath(e.pos, e.home);
        if (e.path.length > 0) stepAlongPath(e, dt, 1, ctx.grid);
        // Ya en su sitio, o sin forma de acercarse más.
        if (distSq(e.pos, e.home) < 0.25 || e.path.length === 0) {
            if (distSq(e.pos, e.home) < 1) e.pos = copy(e.home);
            e.returning = false;
            e.path.length = 0;
            e.stateTime = 0;
            e.facing = TRAINING_FACING;
        }
    }

    private flee(e: Enemy, dt: number, ctx: EnemyContext): void {
        const players = (ctx.players ?? [ctx.player]).filter((p) => p.alive);
        let nearest: TargetRef | undefined;
        let nearestDistance = Infinity;
        for (const p of players) {
            const d = dist(e.pos, p.pos);
            if (d < nearestDistance) {
                nearest = p;
                nearestDistance = d;
            }
        }
        if (!nearest) return;
        let dx = e.pos.x - nearest.pos.x;
        let dy = e.pos.y - nearest.pos.y;
        let length = Math.hypot(dx, dy);
        if (length < 1e-6) {
            dx = Math.cos(e.facing + Math.PI);
            dy = Math.sin(e.facing + Math.PI);
            length = 1;
        }
        dx /= length;
        dy /= length;
        e.pos = slide(ctx.grid, e.pos, { x: e.pos.x + dx * e.speed * dt, y: e.pos.y + dy * e.speed * dt });
        e.path.length = 0;
        face(e, { x: e.pos.x + dx, y: e.pos.y + dy });
    }

    private pursue(e: Enemy, dt: number, ctx: EnemyContext, useRepath: () => boolean): void {
        const a = e.def;
        const pl = this.targetOf(e, ctx);
        if (!pl.alive || !sees(e, pl) || dist(e.pos, e.home) > a.leashRange) {
            // Soltar la correa: vuelve a casa sin mirar al jugador.
            enter(e, 'idle');
            e.returning = true;
            e.path.length = 0;
            return;
        }
        const centre = dist(e.pos, pl.pos);
        const edge = centre - e.radius - pl.radius;
        const los = ctx.grid.lineOfSight(e.pos, pl.pos);

        if (los) {
            for (let k = 0; k < a.spells.length; k++) {
                const sp = a.spells[k]!;
                if (
                    sp.minLevel <= e.level &&
                    sp.minPhase <= (e.bossPhaseIndex ?? 0) &&
                    e.spellCooldowns[k]! <= 0 &&
                    edge <= sp.range &&
                    edge >= sp.minRange &&
                    this.canUse(e, sp, ctx)
                ) {
                    this.startTelegraph(e, ctx, sp);
                    return;
                }
            }
        }
        if (los && edge <= a.attack.range && e.attackCooldown <= 0 && this.canUse(e, a.attack, ctx)) {
            this.startTelegraph(e, ctx, a.attack);
            return;
        }
        // V4: Si está fuertemente retenido por placaje, reconoce que no puede huir y no gasta tiempo retrocediendo inútilmente.
        const isLocked = e.speed <= e.def.speed * 0.65;
        if (los && a.retreatRange > 0 && !e.disoriented && edge < a.retreatRange && centre > 1e-6 && !isLocked) {
            // Retroceder en línea recta alejándose del jugador, deslizando por paredes.
            const step = (e.speed * dt) / centre;
            const to = { x: e.pos.x + (e.pos.x - pl.pos.x) * step, y: e.pos.y + (e.pos.y - pl.pos.y) * step };
            e.pos = slide(ctx.grid, e.pos, to);
            e.path.length = 0;
            face(e, pl.pos);
            return;
        }
        const stopAt = a.preferredRange > 0 ? a.preferredRange : a.attack.range * 0.8;
        if (los && edge <= stopAt) {
            e.path.length = 0;
            face(e, pl.pos);
            return;
        }
        if (los) {
            e.path = [copy(pl.pos)];
        } else if ((e.repathTimer <= 0 || e.path.length === 0) && useRepath()) {
            // Q12: si está a distancia pero sin línea de visión, buscar la celda
            // más cercana con visión dentro del alcance en vez de ir al jugador.
            const inRange = edge <= a.attack.range;
            if (inRange) {
                const spot = nearestSpotWithLOS(ctx.grid, e.pos, pl.pos, a.attack.range + e.radius + pl.radius);
                if (spot) {
                    e.path = ctx.pathfinder.findPath(e.pos, spot);
                } else {
                    e.path = ctx.pathfinder.findPath(e.pos, pl.pos);
                }
            } else {
                e.path = ctx.pathfinder.findPath(e.pos, pl.pos);
            }
            e.repathTimer = this.def.repathSeconds;
        }
        stepAlongPath(e, dt, 1, ctx.grid);
    }

    /** El invocador no avisa si ya tiene el tope de esbirros vivos; el trampero, si no cabe otra trampa a sus pies. */
    private canUse(e: Enemy, at: EnemyAttackDef, ctx: EnemyContext): boolean {
        if (at.trap) return ctx.canPlaceTrap?.(e, at, e.pos) ?? true;
        const s = at.summon;
        return !s || this.minionsOf(e.id) < s.maxAlive;
    }

    private spendCooldown(e: Enemy, at: EnemyAttackDef): void {
        const k = e.def.spells.indexOf(at);
        if (k >= 0) e.spellCooldowns[k] = at.cooldown;
        else e.attackCooldown = at.cooldown;
    }

    minionsOf(summonerId: number): number {
        let n = 0;
        for (const m of this.list) if (m.summonerId === summonerId && m.state !== 'dead') n++;
        return n;
    }

    private startTelegraph(e: Enemy, ctx: EnemyContext, at: EnemyAttackDef): void {
        const pl = this.targetOf(e, ctx);
        face(e, pl.pos);
        e.path.length = 0;
        e.current = at;
        // Embotado: el aviso tarda más, o el lanzamiento falla y se pierde.
        const extra = ctx.castStart ? ctx.castStart(e, at) : 0;
        if ((e.state as EnemyState) === 'dead') return;
        if (extra === null) {
            this.spendCooldown(e, at);
            enter(e, 'recover');
            return;
        }
        e.telegraphExtra = extra;
        let origin = copy(e.pos);
        if (at.placement === 'target') {
            // Área a los pies del jugador: queda fijada aquí, así que moverse la esquiva.
            origin = copy(pl.pos);
        } else if (at.summon) {
            // Punto de invocación entre el invocador y el jugador, en suelo caminable.
            const d = Math.min(at.summon.distance, Math.max(0, dist(e.pos, pl.pos) - pl.radius - 1));
            const p = { x: e.pos.x + Math.cos(e.facing) * d, y: e.pos.y + Math.sin(e.facing) * d };
            origin = ctx.grid.walkable(p) && ctx.grid.lineOfSight(e.pos, p) ? p : copy(e.pos);
        }
        e.telegraph = { def: at.shape, origin, dir: e.facing };
        enter(e, 'telegraph');
        ctx.emit({ type: 'telegraph', enemyId: e.id });
    }

    /** HZ-CONTROL: salto o embestida. Se desplaza al final del aviso, para que el golpe caiga donde aterriza. */
    private moveInTelegraph(e: Enemy, dt: number, ctx: EnemyContext): void {
        const t = e.telegraph;
        const left = moveSecondsLeft(e);
        if (!t || left === null || e.speed <= 0) return;
        // El salto cae pegado a quien estaba en el centro, no encima.
        const gap = e.radius + 0.4;
        let to = { x: t.origin.x - Math.cos(e.facing) * gap, y: t.origin.y - Math.sin(e.facing) * gap };
        if (e.current.move === 'charge') {
            const reach = t.def.type === 'line' ? Math.max(0, t.def.length - e.radius) : 0;
            to = { x: t.origin.x + Math.cos(t.dir) * reach, y: t.origin.y + Math.sin(t.dir) * reach };
        }
        const k = Math.min(1, dt / Math.max(dt, left + dt));
        e.pos = slide(ctx.grid, e.pos, { x: e.pos.x + (to.x - e.pos.x) * k, y: e.pos.y + (to.y - e.pos.y) * k });
    }

    private resolve(e: Enemy, ctx: EnemyContext): void {
        const at = e.current;
        const t = e.telegraph;
        e.telegraph = null;
        this.spendCooldown(e, at);
        if (!t) return;
        if (e.def.hide && at.effect === 'damage') {
            e.hidden = true;
            e.hiddenSecondsRemaining = e.def.hide.seconds;
        }
        if (at.effect === 'trap') {
            ctx.placeTrap?.(e, at, t.origin);
            return;
        }
        if (at.effect === 'damage') {
            if (!at.homing && at !== e.def.attack) ctx.blow?.(e, t);
            if (!ctx.players) {
                if (at.homing) {
                    if (ctx.player.alive && !veiled(e, ctx.player)) ctx.launchHoming(e, at);
                    return;
                }
                if (ctx.player.alive && shapeHitsCircle(t, ctx.player.pos, ctx.player.radius)) ctx.hitPlayer(e, at);
                return;
            }
            // GRP-01: el teledirigido sigue a su objetivo; el área alcanza a todos los que pilla.
            if (at.homing) {
                const pl = this.targetOf(e, ctx);
                if (pl.alive) ctx.launchHoming(e, at, pl.id);
                return;
            }
            for (const r of ctx.players)
                if (r.alive && shapeHitsCircle(t, r.pos, r.radius) && (ctx.canHurt?.(e, r.id) ?? true))
                    ctx.hitPlayer(e, at, r.id);
            return;
        }
        const s = at.summon!;
        const count = Math.min(s.count, s.maxAlive - this.minionsOf(e.id));
        let made = 0;
        for (let k = 0; k < count; k++) {
            const ang = ctx.rng.range(0, Math.PI * 2);
            const r = ctx.rng.range(0, s.spread);
            let p = { x: t.origin.x + Math.cos(ang) * r, y: t.origin.y + Math.sin(ang) * r };
            if (!ctx.grid.walkable(p)) p = copy(t.origin);
            if (!ctx.grid.walkable(p)) continue;
            // El esbirro conserva la diferencia de nivel de siempre con su invocador.
            const lv = this.baseLevel(s.archetype) + e.level - this.baseLevel(e.def.id);
            const m = this.spawn(ctx.newId(), s.archetype, p, e.id, lv, e.zoneId);
            enter(m, 'acquire');
            made++;
        }
        if (made > 0) ctx.emit({ type: 'summon', enemyId: e.id, count: made });
    }
}

/** Segundos que dura en el aire un salto (o la carrera de una embestida), al final del aviso. */
export const ENEMY_MOVE_SECONDS = 0.4;

/** Lo que le queda de salto o embestida a un enemigo; null si aún no ha arrancado o su ataque no lo mueve. */
export function moveSecondsLeft(e: Enemy): number | null {
    if (e.state !== 'telegraph' || !e.current.move) return null;
    const left = e.current.telegraphSeconds + e.telegraphExtra - e.stateTime;
    return left <= ENEMY_MOVE_SECONDS ? Math.max(0, left) : null;
}

/** RD-05: ¿lo tapa una nube a ojos de este enemigo? */
function veiled(e: Enemy, r: TargetRef): boolean {
    return r.seenWithin !== undefined && dist(e.pos, r.pos) - e.radius - r.radius > r.seenWithin;
}

/** ¿Lo ve? Ni volando alto ni oculto en una nube. */
function sees(e: Enemy, r: TargetRef): boolean {
    return !r.hidden && !veiled(e, r);
}

function enter(e: Enemy, s: EnemyState): void {
    if (s !== 'telegraph') e.telegraphExtra = 0;
    if (s !== 'telegraph') e.telegraph = null;
    e.state = s;
    e.stateTime = 0;
}

function face(e: Enemy, p: Vec2): void {
    const dx = p.x - e.pos.x;
    const dy = p.y - e.pos.y;
    if (dx * dx + dy * dy > 1e-12) e.facing = Math.atan2(dy, dx);
}
