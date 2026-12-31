// Lanzamiento de hechizos (ARQ-08, extraído de `World`): compilar el hechizo con su rango,
// comprobar si se puede lanzar, acercarse, encolar, pagar el coste y aplicar los efectos.
// Sin DOM ni Babylon. `World` da un `CastingHost` estrecho y conserva el daño, los estados,
// los proyectiles y el reloj; a quién alcanza cada hechizo lo decide `targeting.ts`.
import type { GameData } from '../data';
import type { AbilityDef } from '../data/schema';
import type { Actor, Team } from '../rpg/actor';
import type { RpgContent } from '../rpg/content';
import type { EffectDef } from '../rpg/contracts';
import {
    BlinkEffect,
    ChainEffect,
    chainTargets,
    CritChanceEffect,
    CritDamageEffect,
    DamageEffect,
    DashEffect,
    FixedDamageEffect,
    KnockbackEffect,
    PowerEffect,
    PushDamageEffect,
    RecoilEffect,
    SelfStackEffect,
    selfStackStatusId,
    StatusEffect,
    SwapEffect,
    TeleportEffect,
    TrapEffect,
    type Effect,
    type EffectContext,
} from '../rpg/effects';
import { dazeOf, isDisoriented } from '../rpg/hinder';
import { compileSpell, type CompiledSpell } from '../rpg/spells';
import type { CastBlock } from './combat';
import { clampCritChance, type HitSpec } from './damage';
import type { GameEvent } from './events';
import { nearestSpotWithLOS } from './navGrid';
import type { PlayerSlot } from './participants';
import type { Rng } from '../core/rng';
import { areaPoint, type Targeting, type TargetingHost } from './targeting';
import { clamp, copy, dist, distSq, type Vec2 } from '../core/vec2';
import type { Aim } from './world';

/** Id del ataque básico del arma (no es un hechizo de `spells.json`). */
export const BASIC_ID = 'basic';
/** Segundos de enfriamiento global mínimo al fallar un lanzamiento por embotamiento. */
const DAZE_FAIL_GCD = 0.6;
/** Segundos entre búsquedas de camino hacia el objetivo de un ataque o hechizo pendiente. */
const ATTACK_REPATH_SECONDS = 0.25;
/** Velocidad del proyectil del ataque básico con armas de alcance > 3 m (PROPUESTA). */
const BASIC_PROJECTILE_SPEED = 20;
const RANGED_WEAPON_REACH = 3;

/** Mejora que, en un hechizo de un blanco, cae en el blanco (aliado) en vez de en el lanzador. */
function passesToAlly(e: Effect): boolean {
    return (
        e instanceof PowerEffect ||
        e instanceof CritChanceEffect ||
        e instanceof CritDamageEffect ||
        e instanceof FixedDamageEffect ||
        (e instanceof StatusEffect && e.status.kind === 'buff')
    );
}

/** Lo mínimo que `Casting` necesita de `World`, además de lo que ya pide `Targeting`. */
export interface CastingHost extends TargetingHost {
    readonly content: RpgContent;
    readonly rng: Rng;
    readonly playerRules: GameData['player'];
    /** Plaza activa: cola de órdenes, hechizo pendiente y espera de camino. */
    readonly slot: PlayerSlot;
    readonly approachToCast: boolean;
    readonly selfBuffReach: number;
    emit(e: GameEvent): void;
    walkTo(to: Vec2): void;
    stopFishing(): void;
    trapSpot(team: Team, at: Vec2, minSpacing: number | null): Vec2 | null;
    /** Contexto con el que un efecto actúa sobre el mundo. */
    context(
        caster: Actor,
        tag: string,
        aim: Vec2,
        dir: number,
        critChance?: number,
        critBonus?: number,
        from?: Vec2,
        critRollFor?: (target: Actor) => boolean | undefined,
    ): EffectContext;
    strike(source: Actor, target: Actor, hit: HitSpec, tag: string): void;
    /** Empuja y devuelve los metros que no pudo recorrer. */
    knockback(t: Actor, from: Vec2, distance: number): number;
    /** Golpe teledirigido a un blanco (con proyectil si hay velocidad; se puede reenviar). */
    deliverSingle(
        caster: Actor,
        target: Actor,
        speed: number | null,
        reflectable: boolean,
        apply: (t: Actor) => void,
        ability: string | null,
    ): void;
    /** Ejecuta `run` dentro de `delay` segundos de simulación. */
    schedule(delay: number, run: () => void): void;
}

export class Casting {
    private readonly spellCache = new Map<string, CompiledSpell>();

    constructor(
        private readonly host: CastingHost,
        private readonly targeting: Targeting,
    ) {}

    /** Hechizo compilado con el rango que conoce el personaje (o el básico del arma). */
    /** Hechizo compilado con el rango que conoce el personaje (o el básico del arma). */
    spell(id: string): CompiledSpell {
        if (id === BASIC_ID) return this.basicAttack();
        const def = this.host.content.spells[id];
        if (!def) throw new Error(`hechizo desconocido: ${id}`);
        const rank = Math.max(1, this.host.character.spellbook.rank(id));
        const level = this.host.character.level;
        const key = `${id}:${rank}:${level}`;
        let s = this.spellCache.get(key);
        if (!s) {
            s = compileSpell(this.host.content, def, rank, level);
            this.spellCache.set(key, s);
        }
        if (this.host.selfBuffReach > 0 && s.area.type === 'self' && s.effects.length > 0 && s.effects.every(passesToAlly)) {
            const ak = `${key}:aliado:${this.host.selfBuffReach}`;
            let a = this.spellCache.get(ak);
            if (!a) {
                a = {
                    ...s,
                    area: { type: 'single' },
                    range: Math.max(s.range, this.host.selfBuffReach),
                    def: { ...def, allyTargetable: true },
                };
                this.spellCache.set(ak, a);
            }
            return a;
        }
        return s;
    }

    /**
     * Ataque básico del arma equipada (o sin arma): un objetivo, sin GCD; gasta
     * una carga (combate v2). Con dos armas alterna de mano en cada golpe
     * (`Character.basicSwing`); el de la izquierda hace menos daño.
     */
    basicAttack(): CompiledSpell {
        const swing = this.host.character.basicSwing();
        const w = swing.def;
        const weaponPower = w ? Math.max(0, this.host.character.stats.get('weaponPower')) : 0;
        const key = `${BASIC_ID}:${swing.hand}:${swing.damage}:${swing.speed}:${w?.id ?? '-'}:${weaponPower}`;
        let s = this.spellCache.get(key);
        if (!s) {
            const wd = w?.weapon ?? this.host.content.rules.unarmed;
            const k = swing.damage;
            const effect: EffectDef = {
                type: 'damage',
                min: wd.min * k,
                max: wd.max * k,
                element: wd.element,
                scaling: this.host.content.rules.basicScaling * k,
            };
            s = {
                id: BASIC_ID,
                name: w ? `Ataque (${w.name})` : 'Ataque básico',
                def: null,
                rank: 1,
                cost: this.basicCost(),
                cooldown: 1 / (wd.speed * swing.speed),
                globalCooldown: 0,
                castTime: 0,
                range: wd.range,
                area: { type: 'single' },
                projectileSpeed: wd.range > RANGED_WEAPON_REACH ? BASIC_PROJECTILE_SPEED : null,
                critChance: 0,
                critBonus: 0,
                power: 1,
                // Potencia solo del arma: escala como las demás; un % sobre la tirada no se notaba a nivel 200.
                effects: [new DamageEffect(effect as Extract<EffectDef, { type: 'damage' }>, weaponPower)],
            };
            this.spellCache.set(key, s);
        }
        return s;
    }

    /** Recurso de la clase que cuesta cada golpe básico (`classCost` manda sobre `resourceCost`). */
    private basicCost(): number {
        const b = this.host.playerRules.basicAttack;
        return b.classCost[this.host.character.classDef.id] ?? b.resourceCost;
    }

    /**
     * Resumen con la forma del Slice 01 para el HUD y el render (que dibujan
     * áreas centradas en el jugador). `self` se presenta como `single`.
     */
    ability(id: string): AbilityDef {
        const s = this.spell(id);
        // Todas las líneas de daño del hechizo, no la primera: un multielemento
        // suma su daño y comparte su crítico (el mismo `critChance` en cada línea).
        const dmgs = s.effects.filter((e): e is DamageEffect => e instanceof DamageEffect);
        const a = s.area;
        return {
            id: s.id,
            label: s.name,
            resourceCost: s.cost,
            cooldown: this.cooldownOf(s),
            globalCooldown: s.globalCooldown,
            castTime: s.castTime,
            range: s.range,
            area:
                a.type === 'self' || a.type === 'single'
                    ? { type: 'single' }
                    : a.type === 'circle'
                      ? { type: 'circle', radius: a.radius }
                      : a,
            damageMin: dmgs.reduce((n, d) => n + d.def.min * s.power, 0),
            damageMax: dmgs.reduce((n, d) => n + d.def.max * s.power, 0),
            critChance: s.critChance,
            critBonus: s.critBonus,
        };
    }

    /** Etiqueta legible de una fuente de daño (hechizo, estado, mascota…). */
    labelOf(source: string): string {
        if (source === BASIC_ID) return this.basicAttack().name;
        if (this.host.content.spells[source]) return this.host.content.spells[source]!.name;
        const [kind, id] = source.split(':');
        if (kind === 'status') return this.host.content.statuses[id!]?.name ?? source;
        if (kind === 'pet') return this.host.content.pets[id!]?.name ?? source;
        if (kind === 'item') return this.host.content.items[id!]?.name ?? source;
        return source;
    }

    /** Enfriamiento con la reducción del personaje (tope 50 %; el básico no se reduce). */
    cooldownOf(s: CompiledSpell): number {
        if (s.id === BASIC_ID) return s.cooldown;
        return s.cooldown * (1 - clamp(this.host.character.stats.get('cooldownReduction'), 0, 0.5));
    }

    /** Motivo por el que no se puede lanzar ahora mismo, o null. */
    checkCast(s: CompiledSpell, targetId: number | null, aim?: Vec2): CastBlock | null {
        if (this.host.character.spectral.active) return 'spectral';
        const p = this.host.player;
        if (!p.alive) return 'dead';
        if (p.casting) return 'busy';
        const control = this.host.character.control;
        if (control === 'stun' || control === 'silence') return 'control';
        if (this.movesCaster(s) && isDisoriented(this.host.character.statuses)) return 'disoriented';
        if (s.area.type === 'single' && !this.targeting.singleTarget(s, targetId)) return 'target';
        if (s.id === BASIC_ID && p.basicCharges < 1) return 'charges';
        // Recurso, cooldown y GCD (orden de castBlock).
        if (p.resource < s.cost) return 'resource';
        if ((p.cooldowns[s.id] ?? 0) > 0) return 'cooldown';
        if (p.gcd > 0 && !s.def?.offGlobalCooldown) return 'gcd';
        // Alcance: distancia primero, luego línea de visión.
        if (!this.targeting.inRange(s, targetId, aim)) return 'range';
        if (!this.targeting.hasLineOfSight(s, targetId, aim)) return 'noLineOfSight';
        const trap = s.effects.find((e): e is TrapEffect => e instanceof TrapEffect);
        if (
            trap &&
            this.host.trapSpot(
                this.host.character.team,
                areaPoint(this.host.content, s.id, p.pos, aim ?? p.pos),
                trap.def.minSpacing ?? null,
            ) === null
        )
            return 'trapSpacing';
        return null;
    }

    /** Combate táctico: ¿desplaza al lanzador? (lo que la desorientación impide). */
    movesCaster(s: CompiledSpell): boolean {
        return s.effects.some(
            (e) =>
                e instanceof DashEffect ||
                e instanceof TeleportEffect ||
                e instanceof BlinkEffect ||
                e instanceof RecoilEffect ||
                e instanceof SwapEffect,
        );
    }

    /**
     * Comprobación al empezar a apuntar (modos con indicador): lo que no va a
     * cambiar por mover el cursor. El objetivo, el alcance y el GCD se miran al soltar.
     */
    precheckCast(s: CompiledSpell): CastBlock | null {
        if (this.host.character.spectral.active) return 'spectral';
        const p = this.host.player;
        if (!p.alive) return 'dead';
        // Con cola se puede ir apuntando el siguiente mientras se prepara otro.
        if (p.casting && this.host.playerRules.commandQueueWindow <= 0) return 'busy';
        const control = this.host.character.control;
        if (control === 'stun' || control === 'silence') return 'control';
        if (this.movesCaster(s) && isDisoriented(this.host.character.statuses)) return 'disoriented';
        if (p.resource < s.cost) return 'resource';
        if ((p.cooldowns[s.id] ?? 0) > 0) return 'cooldown';
        return null;
    }

    /** Lanza el hechizo del hueco `index` (0..5) de la barra. */
    commandCastSlot(index: number, aim: Aim): CastBlock | null {
        const id = this.host.character.spellbook.hotbar[index] ?? null;
        if (id === null && !this.host.player.alive) {
            this.host.emit({ type: 'castBlocked', ability: `slot${index + 1}`, reason: 'dead' });
            return 'dead';
        }
        if (id === null) {
            this.host.emit({ type: 'castBlocked', ability: `slot${index + 1}`, reason: 'empty' });
            return 'empty';
        }
        return this.commandCast(id, aim);
    }

    /**
     * Lanza un hechizo conocido. Los de un objetivo usan el enemigo bajo el
     * cursor o, si no hay, el último atacado; las áreas se orientan hacia el cursor.
     */
    commandCast(spellId: string, aim: Aim): CastBlock | null {
        if (this.host.player.flight) {
            this.host.emit({ type: 'castBlocked', ability: spellId, reason: 'flying' });
            return 'flying';
        }
        if (this.host.player.alive && spellId !== BASIC_ID && this.host.character.spellbook.rank(spellId) <= 0) {
            this.host.emit({ type: 'castBlocked', ability: spellId, reason: 'unknown' });
            return 'unknown';
        }
        if (this.host.player.alive && spellId !== BASIC_ID && this.host.character.spellbook.equipBlock(spellId) !== null) {
            this.host.emit({ type: 'castBlocked', ability: spellId, reason: 'level' });
            return 'level';
        }
        const s = this.spell(spellId);
        const p = this.host.player;
        this.host.stopFishing();
        this.host.slot.pendingCast = null;
        const targetId = this.targeting.targetFor(s, aim);
        const block = this.checkCast(s, targetId, aim.point);
        if ((block === 'range' || block === 'noLineOfSight') && this.host.approachToCast) {
            this.host.slot.pendingCast = { spellId, targetId, point: copy(aim.point) };
            p.attackTarget = null;
            p.pickupTarget = null;
            this.host.slot.attackRepath = 0;
            return null;
        }
        // JL-66: fallback de alcance — si está fuera de rango, el hechizo va al punto más lejano dentro del alcance.
        if (block === 'range' && !this.host.approachToCast) {
            const clamped = this.targeting.clampAimToRange(s, aim.point);
            if (clamped) {
                const newBlock = this.checkCast(s, targetId, clamped);
                if (newBlock !== 'range') {
                    aim = { point: clamped, targetId: aim.targetId };
                    return this.commandCast(spellId, aim);
                }
            }
        }
        if (block) {
            const reason = this.queueOrWhy(s, aim, block);
            this.host.emit({ type: 'castBlocked', ability: s.id, reason });
            return reason;
        }
        const e = s.area.type === 'single' ? this.targeting.singleTarget(s, targetId) : undefined;
        const to = e ? e.pos : aim.point;
        const dir = distSq(to, p.pos) > 1e-9 ? Math.atan2(to.y - p.pos.y, to.x - p.pos.x) : p.facing;
        // El último atacado es un enemigo: un apoyo a uno mismo o a un aliado no lo cambia.
        if (s.area.type === 'single' && !this.targeting.allyCast(s)) p.lastTarget = targetId;
        p.attackTarget = null;
        p.pickupTarget = null;
        this.startCast(s, targetId, dir, copy(aim.point));
        return null;
    }

    startCast(s: CompiledSpell, targetId: number | null, dir: number, aim: Vec2): void {
        const p = this.host.player;
        p.facing = dir;
        // Combate v2: con `castWhileMoving` el jugador no se para para lanzar.
        if (!s.def?.castWhileMoving) {
            p.path = [];
            p.moveTarget = null;
        }
        // Combate táctico: embotado, el lanzamiento tarda más o falla.
        const extra = this.dazeCheck(this.host.character);
        if (extra === null) {
            p.gcd = Math.max(p.gcd, s.globalCooldown, DAZE_FAIL_GCD);
            p.gcdTotal = p.gcd;
            this.host.emit({ type: 'castBlocked', ability: s.id, reason: 'dazed' });
            return;
        }
        const castTime = s.castTime + extra;
        if (castTime > 0) {
            p.casting = { ability: s.id, targetId, dir, aim, remaining: castTime, total: castTime };
            return;
        }
        this.execute(s, targetId, dir, aim);
    }

    /**
     * Suelta un hechizo ya preparado. Quien lanza pudo andar mientras tanto: sale desde donde está
     * ahora hacia donde está ahora el blanco, y un punto que quedó algo lejos se trae al alcance.
     */
    finishCast(s: CompiledSpell, targetId: number | null, aim: Vec2): void {
        let block = this.checkCast(s, targetId, aim);
        const near = block === 'range' ? this.targeting.clampAimToRange(s, aim) : null;
        if (near) {
            aim = near;
            block = this.checkCast(s, targetId, aim);
        }
        if (block) {
            this.host.emit({ type: 'castBlocked', ability: s.id, reason: block });
            return;
        }
        const p = this.host.player;
        const to = (s.area.type === 'single' ? this.targeting.singleTarget(s, targetId)?.pos : undefined) ?? aim;
        if (distSq(to, p.pos) > 1e-9) p.facing = Math.atan2(to.y - p.pos.y, to.x - p.pos.x);
        this.execute(s, targetId, p.facing, aim);
    }

    /**
     * Embotamiento: lo consume el siguiente lanzamiento de `a`. Devuelve los
     * segundos de más que tarda, o null si falla (`failChance`). 0 sin embotar.
     * V4: Concentración (`castStability`, de Voluntad) reduce el fallo y retraso con tope del 75 %.
     */
    dazeCheck(a: Actor): number | null {
        const d = dazeOf(a.statuses);
        if (!d?.hinder) return 0;
        a.statuses.remove(d.id);
        const stability = Math.min(75, Math.max(0, a.stats.get('castStability'))) / 100;
        const baseFail = d.hinder.failChance ?? 0;
        const effectiveFail = baseFail * (1 - stability);
        if (effectiveFail > 0 && this.host.rng.chance(effectiveFail)) {
            this.host.emit({ type: 'dazeFail', targetId: a.id });
            return null;
        }
        const baseDelay = d.hinder.castDelay ?? 0;
        return baseDelay * (1 - stability);
    }

    /**
     * Segundos que faltan para que el jugador pueda lanzar otra vez: lo que queda del
     * lanzamiento en curso más el GCD que dejará, o el GCD que corre ahora.
     */
    private freeIn(): number {
        const p = this.host.player;
        if (!p.casting) return Math.max(0, p.gcd);
        const gcdAfter = this.spell(p.casting.ability).globalCooldown;
        return Math.max(p.gcd, p.casting.remaining + Math.max(0, gcdAfter));
    }

    /**
     * Cola de hechizos (creador, 2026-12-31: «poner en cola los hechizos lanzados»). Lo que se pulsa
     * mientras otro se prepara o corre el enfriamiento global sale después, en el orden pulsado.
     * Volver a pulsar uno ya guardado solo le cambia el apuntado; con la cola llena, la última
     * pulsación sustituye a la última guardada. Devuelve 'queued' o por qué no se guarda.
     */
    private queueOrWhy(s: CompiledSpell, aim: Aim, block: CastBlock): CastBlock {
        const { commandQueueWindow: window, commandQueueSize: size } = this.host.playerRules;
        const waiting = block === 'busy' || block === 'gcd';
        if (window <= 0 || (!waiting && block !== 'cooldown')) return block;
        const p = this.host.player;
        const free = this.freeIn();
        const own = p.casting?.ability === s.id ? this.cooldownOf(s) : (p.cooldowns[s.id] ?? 0);
        // El que aún va a estar en espera cuando toque no se guarda.
        if (own > free + window) return waiting && p.casting?.ability === s.id ? block : 'cooldown';
        // El golpe del arma se repite solo: basta con guardar el pulsado al final.
        if (s.id === BASIC_ID && free > window) return block;
        if (p.resource < s.cost) return 'resource';
        const queue = this.host.slot.castQueue;
        const at = queue.findIndex((q) => q.spellId === s.id);
        if (at >= 0) queue[at] = { spellId: s.id, aim };
        else {
            if (queue.length >= size) queue.pop();
            queue.push({ spellId: s.id, aim });
        }
        return 'queued';
    }

    /** Lanza el siguiente de la cola si el jugador ya está libre. El que espera su enfriamiento deja pasar a los demás. */
    tryDequeue(): void {
        const p = this.host.player;
        const queue = this.host.slot.castQueue;
        if (queue.length === 0 || p.casting || p.gcd > 0) return;
        const at = queue.findIndex((q) => (p.cooldowns[q.spellId] ?? 0) <= 0);
        if (at < 0) return;
        const [next] = queue.splice(at, 1);
        this.commandCast(next!.spellId, next!.aim);
    }

    /** Paga el coste, arranca enfriamientos y aplica los efectos. Sin tirada de acierto. */
    execute(s: CompiledSpell, targetId: number | null, dir: number, aim: Vec2): void {
        const p = this.host.player;
        const ch = this.host.character;
        p.resource -= s.cost;
        let hand: 'weapon' | 'offhand' | undefined;
        if (s.id === BASIC_ID) {
            p.basicCharges -= 1;
            if (p.basicRecharge <= 0) p.basicRecharge = this.host.playerRules.basicAttack.rechargeSeconds;
            const swing = ch.basicSwing();
            hand = swing.hand;
            ch.swung();
        }
        const cd = this.cooldownOf(s);
        if (cd > 0) p.cooldowns[s.id] = cd;
        // GCD-01 opción A: un hechizo libre no deja enfriamiento global.
        if (s.globalCooldown > 0 && !s.def?.offGlobalCooldown) {
            p.gcd = Math.max(p.gcd, s.globalCooldown);
            p.gcdTotal = p.gcd;
        }
        this.host.emit({
            type: 'cast',
            ability: s.id,
            ...(s.area.type === 'single' ? { targetId } : {}),
            ...(s.area.type !== 'single' && s.area.type !== 'self' ? { aim: copy(aim) } : {}),
            hand,
        });
        // RD-05: atacar desde una nube delata un momento.
        const veil = ch.statuses.list.find((x) => x.def.conceal)?.def.conceal;
        if (veil && s.effects.some((e) => e.targeting === 'hit')) this.host.slot.exposed = veil.revealSeconds;
        // HECHIZO-AVISO: la sesión sabe que ya lanzó un hechizo (no el golpe básico).
        if (s.id !== BASIC_ID) ch.emit({ type: 'spellCast', spellId: s.id });
        // Crítico compartido por lanzamiento (creador 2026-11-20: «un solo dado para el propio
        // hechizo y replicar el efecto a los enemigos en el área»): se tira UNA vez, al primer
        // impacto, y todos los blancos y todas las líneas de daño siguen ese veredicto.
        // Sin crítico en juego no se consume tirada (igual que antes).
        const chance = clampCritChance(s.critChance + ch.stats.get('critChance'));
        let castCrit: boolean | undefined;
        const ctx = this.host.context(
            ch,
            s.id,
            aim,
            dir,
            s.critChance,
            s.critBonus,
            undefined,
            chance > 0 ? () => (castCrit ??= this.host.rng.next() < chance) : undefined,
        );
        const targets = this.targeting.targetsOf(s, targetId, aim, dir);
        const self = s.effects.filter((e) => e.targeting === 'self');
        const hit = s.effects.filter((e) => e.targeting === 'hit');
        const chains = hit.filter((e): e is ChainEffect => e instanceof ChainEffect);
        // HZ-04b-potenciadores: pushDamage — si hay knockback + pushDamage, envolver el handler.
        const pushDmgEff = hit.find((e): e is PushDamageEffect => e instanceof PushDamageEffect);
        const hasKnockback = hit.some((e) => e instanceof KnockbackEffect);
        // HZ-04b-potenciadores: si hay pushDamage + knockback, crear contexto envuelto por objetivo.
        const makePushDmgCtx = (target: Actor, power: number): EffectContext => {
            return {
                ...ctx,
                knockback: (t: Actor, from: Vec2, d: number) => {
                    const untraveled = this.host.knockback(t, from, d);
                    if (t === target && untraveled > 1e-3 && t.alive && pushDmgEff) {
                        // HZ-04e: perLevel escala el daño de empuje con el nivel del lanzador.
                        const perLevel = pushDmgEff.def.perLevel ?? 0;
                        const casterLevel = ch.level;
                        const pushValue = pushDmgEff.def.value + perLevel * casterLevel;
                        const dmg = Math.round(pushValue * untraveled * power);
                        if (dmg > 0) {
                            this.host.strike(ch, t, {
                                min: dmg,
                                max: dmg,
                                element: s.def?.element ?? 'fire',
                                scaling: 0,
                                critChance: 0,
                                critBonus: 0,
                            }, s.id);
                        }
                    }
                },
            };
        };
        const struck = new Set(targets.map((t) => t.id));
        // HZ-04b: usa las cargas anteriores del mismo hechizo; la carga de este lanzamiento
        // queda disponible para el siguiente y caduca si no se vuelve a lanzar a tiempo.
        const selfStackEff = self.find((e): e is SelfStackEffect => e instanceof SelfStackEffect);
        let effectivePower = s.power;
        if (selfStackEff) {
            const stackStatus = ch.statuses.get(selfStackStatusId(s.id));
            if (stackStatus && stackStatus.stacks > 0) {
                effectivePower = s.power * (1 + (selfStackEff.def.percent * stackStatus.stacks) / 100);
            }
        }
        const applyOne = (t: Actor, power: number, useCtx?: EffectContext): void => {
            const c = useCtx ?? ctx;
            for (const e of hit) if (t.alive) e.apply(c, t, power);
        };
        // HZ-04b: tras cada impacto, los rebotes repiten los efectos de impacto sobre los vecinos.
        const applyTo = (t: Actor): void => {
            const from = copy(t.pos);
            const useCtx = pushDmgEff && hasKnockback ? makePushDmgCtx(t, effectivePower) : ctx;
            applyOne(t, effectivePower, useCtx);
            for (const c of chains) {
                const jumps = chainTargets(
                    c.def,
                    from,
                    struck,
                    this.host.enemies.list
                        .filter((e) => e.state !== 'dead' && !e.hidden && this.host.canFight(e))
                        .map((e) => this.host.enemyActor(e)),
                );
                jumps.forEach((j, i) => {
                    struck.add(j.id);
                    // Creador 2026-11-20 (Flecha de tuna): cada salto suma daño base.
                    const grow = c.def.damagePerJump ? { ...ctx, baseBonus: c.def.damagePerJump * (i + 1) } : undefined;
                    applyOne(j, s.power * c.falloff(i + 1), grow);
                });
            }
        };
        const applyHits = (): void => {
            for (const t of targets) if (t.alive) applyTo(t);
        };
        const first = targets[0];
        if (s.area.type === 'single' && first && hit.length > 0) {
            // Combate v2: un hechizo de un objetivo es teledirigido (no se esquiva) y se puede reenviar.
            this.host.deliverSingle(ch, first, s.projectileSpeed, s.id !== BASIC_ID, applyTo, s.id);
        } else if (s.projectileSpeed && first && hit.length > 0) {
            // Proyectil de área: el golpe llega cuando recorre la distancia; lo propio se aplica ya.
            const delay = Math.max(0, dist(p.pos, first.pos) - p.radius) / s.projectileSpeed;
            if (delay > 1e-6) this.host.schedule(delay, applyHits);
            else applyHits();
        } else {
            applyHits();
        }
        // Los efectos self que no son selfStack se aplican al final (heal, shield, dash…).
        // HZ-04e: los buffs con área 'single' pueden caer en un aliado apuntado.
        const singleTarget = s.area.type === 'single' ? first : undefined;
        for (const e of self) {
            if (e instanceof SelfStackEffect) {
                e.apply(ctx, ch, s.power);
                continue;
            }
            // Si es un buff y el área es single, aplicar al objetivo (aliado o enemigo) en vez del lanzador.
            const target = passesToAlly(e) && singleTarget !== undefined ? singleTarget : ch;
            e.apply(ctx, target, s.power);
        }
    }

    /**
     * Ataque básico pendiente: acercarse hasta tener alcance y golpear. Con `autoRepeat` sigue
     * golpeando al mismo objetivo al ritmo de las cargas y del arma; sin recurso para el
     * siguiente golpe se suelta (ni golpe gratis ni persecución esperando a regenerar).
     * Si el obstáculo está pegado al enemigo, busca la celda más cercana con línea de visión
     * dentro del alcance (Q12).
     */
    approachAndAttack(dt: number): void {
        const p = this.host.player;
        const e = this.targeting.enemyById(p.attackTarget);
        if (!e) {
            p.attackTarget = null;
            return;
        }
        const basic = this.basicAttack();
        if (p.resource < basic.cost) {
            p.attackTarget = null;
            p.path = [];
            p.moveTarget = null;
            this.host.emit({ type: 'castBlocked', ability: BASIC_ID, reason: 'resource' });
            return;
        }
        // En alcance y con línea de visión: atacar.
        if (this.targeting.inRange(basic, e.id) && this.targeting.hasLineOfSight(basic, e.id)) {
            p.path = [];
            p.moveTarget = null;
            p.facing = Math.atan2(e.pos.y - p.pos.y, e.pos.x - p.pos.x);
            if (this.checkCast(basic, e.id) === null) {
                if (!this.host.playerRules.basicAttack.autoRepeat) p.attackTarget = null;
                this.startCast(basic, e.id, p.facing, copy(e.pos));
            }
            return;
        }
        this.host.slot.attackRepath -= dt;
        if (this.host.slot.attackRepath <= 0 || p.path.length === 0) {
            // Q12: si ya está en distancia pero sin línea de visión, buscar la celda
            // más cercana con visión dentro del alcance en vez de ir al enemigo.
            if (this.targeting.inRange(basic, e.id) && !this.host.grid.lineOfSight(p.pos, e.pos)) {
                const spot = nearestSpotWithLOS(this.host.grid, p.pos, e.pos, basic.range + p.radius + e.radius);
                if (spot) {
                    this.host.walkTo(spot);
                } else {
                    this.host.walkTo(e.pos);
                }
            } else {
                this.host.walkTo(e.pos);
            }
            this.host.slot.attackRepath = ATTACK_REPATH_SECONDS;
        }
    }

    /** Anda hasta tener alcance y visión para el hechizo pendiente y lo lanza. */
    approachAndCast(dt: number): void {
        const p = this.host.player;
        const pc = this.host.slot.pendingCast!;
        const s = this.spell(pc.spellId);
        const e = s.area.type === 'single' ? this.targeting.singleTarget(s, pc.targetId) : undefined;
        if (s.area.type === 'single' && !e) {
            this.host.slot.pendingCast = null;
            return;
        }
        const point = e ? copy(e.pos) : pc.point;
        if (this.targeting.inRange(s, pc.targetId, point) && this.targeting.hasLineOfSight(s, pc.targetId, point)) {
            p.path = [];
            p.moveTarget = null;
            const block = this.checkCast(s, pc.targetId, point);
            if (block === 'busy' || block === 'gcd') return; // espera quieto a poder lanzar
            this.host.slot.pendingCast = null;
            this.commandCast(s.id, { point, targetId: pc.targetId });
            return;
        }
        this.host.slot.attackRepath -= dt;
        if (this.host.slot.attackRepath <= 0 || p.path.length === 0) {
            const reach = s.range + (e ? p.radius + e.radius : 0);
            const spot =
                dist(p.pos, point) <= reach ? nearestSpotWithLOS(this.host.grid, p.pos, point, reach) : null;
            this.host.walkTo(spot ?? point);
            this.host.slot.attackRepath = ATTACK_REPATH_SECONDS;
        }
    }
}
