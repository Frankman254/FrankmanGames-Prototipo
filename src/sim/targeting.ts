// A quién apunta y a quién alcanza un hechizo (ARQ-08, extraído de `World`): blanco bajo el
// cursor con su imán, apoyos a uno mismo y a aliados, alcance, línea de visión y áreas.
// Solo pregunta; no cambia nada del mundo. Lo usan el lanzamiento, la vista previa y la barra.
import type { Actor } from '../rpg/actor';
import type { RpgContent } from '../rpg/content';
import type { Pet } from '../rpg/pets';
import type { Character } from '../rpg/character';
import type { CompiledSpell } from '../rpg/spells';
import type { Enemy, EnemySystem } from './enemies';
import type { NavGrid } from './navGrid';
import type { PlayerSlot } from './participants';
import { shapeHitsCircle, type PlacedShape } from './shapes';
import { copy, dist, type Vec2 } from '../core/vec2';
import type { Aim, Player } from './world';

/**
 * Creador 2026-11-20 («el sistema debe ser más flexible al apuntar»): si el cursor no cae
 * sobre un enemigo, los hechizos de un objetivo toman el vivo más cercano al cursor dentro
 * de este radio (m, medido hasta el borde del enemigo). Fijación suave al estilo de los ARPG.
 */
export const AIM_ASSIST_RADIUS = 2;

/** ¿Hay que apuntar este hechizo (indicador en el suelo) o sale sobre el lanzador? */
export function needsAim(s: CompiledSpell): boolean {
    return s.area.type !== 'self';
}

/** Dónde cae un área que puede ir al cursor: el punto apuntado con círculo `atTarget`; si no, el origen (lanzador). */
export function areaPoint(content: RpgContent, tag: string, origin: Vec2, aim: Vec2): Vec2 {
    const a = content.spells[tag]?.area;
    return a?.type === 'circle' && a.atTarget ? copy(aim) : copy(origin);
}

/** Lo mínimo que `Targeting` necesita de `World`. */
export interface TargetingHost {
    readonly grid: NavGrid;
    /** El participante que se está simulando ahora: su cuerpo, su personaje y su plaza. */
    readonly player: Player;
    readonly character: Character;
    readonly active: number;
    readonly slots: readonly PlayerSlot[];
    readonly pets: readonly Pet[];
    readonly enemies: EnemySystem;
    enemyActor(e: Enemy): Actor;
    /** SRV-02: ¿puede el participante activo pelear con ese enemigo? (no si es de la pelea de otros). */
    canFight(e: Enemy): boolean;
    /** SRV-02: ¿alcanza el fuego amigo del participante activo a ese aliado? (no a un desconocido). */
    friendlyFireReaches(a: Actor): boolean;
}

export class Targeting {
    constructor(private readonly host: TargetingHost) {}

    enemyById(id: number | null): Enemy | undefined {
        const e = id === null ? undefined : this.host.enemies.get(id);
        return e && e.state !== 'dead' && !e.hidden && this.host.canFight(e) ? e : undefined;
    }

    /** HZ-BUG-01: hechizo de apoyo para uno mismo o un aliado (`allyTargetable`). */
    allyCast(s: CompiledSpell): boolean {
        return s.area.type === 'single' && s.def?.allyTargetable === true;
    }

    /**
     * HZ-BUG-01: ¿admite el hechizo de apoyo al propio lanzador? Sí, salvo que algo suyo vaya
     * al objetivo alcanzado (Pluma de enlace: enlazarse con uno mismo no tiene sentido).
     */
    selfCastable(s: CompiledSpell): boolean {
        return !s.effects.some((e) => e.targeting === 'hit');
    }

    /** HZ-BUG-01: el lanzador o un aliado vivo (mascota o compañero) con ese id. */
    friendById(
        id: number | null,
    ): { actor: Actor; pos: Vec2; radius: number; self: boolean } | undefined {
        if (id === null) return undefined;
        const p = this.host.player;
        if (id === p.id) return p.alive ? { actor: this.host.character, pos: p.pos, radius: p.radius, self: true } : undefined;
        const pet = this.host.pets.find((x) => x.id === id && x.alive);
        if (pet) return { actor: pet, pos: pet.pos, radius: pet.radius, self: false };
        for (let k = 0; k < this.host.slots.length; k++) {
            const sl = this.host.slots[k]!;
            if (k !== this.host.active && sl.player.id === id && sl.player.alive)
                return { actor: sl.character, pos: sl.player.pos, radius: sl.player.radius, self: false };
        }
        return undefined;
    }

    /**
     * Blanco vivo de un hechizo de un objetivo: un enemigo o, si es de apoyo (HZ-BUG-01), el
     * lanzador o un aliado. Undefined si no hay blanco válido.
     */
    singleTarget(
        s: CompiledSpell,
        id: number | null,
    ): { actor: Actor; pos: Vec2; radius: number; self: boolean } | undefined {
        if (this.allyCast(s)) {
            const f = this.friendById(id);
            return f && (!f.self || this.selfCastable(s)) ? f : undefined;
        }
        const e = this.enemyById(id);
        return e ? { actor: this.host.enemyActor(e), pos: e.pos, radius: e.radius, self: false } : undefined;
    }

    /** ¿Está el objetivo al alcance (distancia)? No incluye línea de visión. */
    inRange(s: CompiledSpell, targetId: number | null, aim?: Vec2): boolean {
        const p = this.host.player;
        if (
            (s.area.type === 'circle' && s.area.atTarget) ||
            s.area.type === 'cross' ||
            (s.area.type === 'star' && s.area.atTarget !== false) ||
            (s.area.type === 'square' && s.area.atTarget)
        )
            return aim !== undefined && dist(p.pos, aim) <= s.range;
        if (s.area.type !== 'single') return true;
        const e = this.singleTarget(s, targetId);
        // HZ-BUG-01: uno mismo siempre está al alcance, sea cual sea (o valga lo que valga) el alcance.
        return Boolean(e && (e.self || dist(p.pos, e.pos) - p.radius - e.radius <= s.range));
    }

    /** ¿Hay línea de visión desde el jugador hasta el objetivo del hechizo? */
    hasLineOfSight(s: CompiledSpell, targetId: number | null, aim?: Vec2): boolean {
        const p = this.host.player;
        if (
            (s.area.type === 'circle' && s.area.atTarget) ||
            s.area.type === 'cross' ||
            (s.area.type === 'star' && s.area.atTarget !== false) ||
            (s.area.type === 'square' && s.area.atTarget)
        )
            return aim !== undefined && this.host.grid.lineOfSight(p.pos, aim);
        if (s.area.type !== 'single') return true;
        const e = this.singleTarget(s, targetId);
        return Boolean(e && (e.self || this.host.grid.lineOfSight(p.pos, e.pos)));
    }

    /** JL-66: clamping del punto aim al radio máximo del hechizo. Devuelve null si no aplica. */
    clampAimToRange(s: CompiledSpell, aim: Vec2): Vec2 | null {
        const p = this.host.player;
        // Solo para hechizos que apuntan al suelo (no single target).
        if (s.area.type === 'single' || s.area.type === 'self') return null;
        const d = dist(p.pos, aim);
        if (d <= s.range) return null; // ya está en rango
        // Proyecta el punto al borde del radio.
        const angle = Math.atan2(aim.y - p.pos.y, aim.x - p.pos.x);
        return {
            x: p.pos.x + Math.cos(angle) * (s.range - p.radius),
            y: p.pos.y + Math.sin(angle) * (s.range - p.radius),
        };
    }

    /**
     * Actores vivos que alcanza un hechizo. Un área alcanza a todos los enemigos
     * dentro y, con `friendlyFire`, también a las mascotas y aliados (nunca al lanzador).
     */
    targetsOf(s: CompiledSpell, targetId: number | null, aim: Vec2, dir: number): Actor[] {
        const a = s.area;
        const p = this.host.player;
        if (a.type === 'self') return [];
        if (a.type === 'single') {
            const e = this.singleTarget(s, targetId);
            return e ? [e.actor] : [];
        }
        const shape: PlacedShape =
            a.type === 'circle'
                ? { def: { type: 'circle', radius: a.radius }, origin: a.atTarget ? copy(aim) : copy(p.pos), dir }
                : a.type === 'cross'
                  ? { def: a, origin: copy(aim), dir }
                  : a.type === 'star'
                    ? { def: a, origin: a.atTarget !== false ? copy(aim) : copy(p.pos), dir }
                    : a.type === 'square'
                      ? { def: a, origin: a.atTarget ? copy(aim) : copy(p.pos), dir }
                      : { def: a, origin: copy(p.pos), dir };
        const out: Actor[] = [];
        for (const e of this.host.enemies.list)
            if (e.state !== 'dead' && shapeHitsCircle(shape, e.pos, e.radius) && this.host.canFight(e))
                out.push(this.host.enemyActor(e));
        if (s.def?.friendlyFire) out.push(...this.alliesIn(shape));
        return out;
    }

    /** Mascotas y aliados vivos dentro de una forma (fuego amigo). */
    alliesIn(shape: PlacedShape): Actor[] {
        const out: Actor[] = this.host.pets.filter(
            (pet) => pet.alive && shapeHitsCircle(shape, pet.pos, pet.radius) && this.host.friendlyFireReaches(pet),
        );
        // GRP-01: los demás participantes también (nunca el lanzador, que es la plaza activa).
        for (let k = 0; k < this.host.slots.length; k++) {
            const sl = this.host.slots[k]!;
            if (k === this.host.active || !sl.player.alive) continue;
            if (!this.host.friendlyFireReaches(sl.character)) continue;
            if (shapeHitsCircle(shape, sl.player.pos, sl.player.radius)) out.push(sl.character);
        }
        return out;
    }

    /**
     * Objetivo de un hechizo: el enemigo bajo el cursor; si no hay y es de un blanco, el vivo más
     * cercano al cursor a ≤ AIM_ASSIST_RADIUS de su borde; si tampoco, el último atacado.
     */
    targetFor(s: CompiledSpell, aim: Aim): number | null {
        if (s.area.type !== 'single') return aim.targetId;
        // HZ-BUG-01: un apoyo nunca cae en el último enemigo atacado.
        if (this.allyCast(s)) return this.aimedTarget(s, aim);
        return this.aimedTarget(s, aim) ?? this.host.player.lastTarget;
    }

    /** Lo que apunta el cursor (bajo él o por el imán), sin el último atacado. */
    aimedTarget(s: CompiledSpell, aim: Aim): number | null {
        if (this.allyCast(s)) return this.aimedFriend(s, aim);
        if (s.area.type !== 'single' || this.enemyById(aim.targetId)) return aim.targetId;
        let best: number | null = null;
        let bestD = AIM_ASSIST_RADIUS;
        for (const e of this.host.enemies.list) {
            if (e.state === 'dead' || !this.host.canFight(e)) continue;
            const d = dist(aim.point, e.pos) - e.radius;
            if (d <= bestD) {
                bestD = d;
                best = e.id;
            }
        }
        return best;
    }

    /**
     * HZ-BUG-01: blanco de un apoyo. El aliado bajo el cursor; si no, el aliado más cercano al
     * cursor a ≤ AIM_ASSIST_RADIUS de su borde; si tampoco, uno mismo (si el hechizo lo admite).
     */
    aimedFriend(s: CompiledSpell, aim: Aim): number | null {
        const under = this.friendById(aim.targetId);
        if (under && !under.self) return aim.targetId;
        let best: number | null = null;
        let bestD = AIM_ASSIST_RADIUS;
        const consider = (id: number, pos: Vec2, radius: number): void => {
            const d = dist(aim.point, pos) - radius;
            if (d <= bestD) {
                bestD = d;
                best = id;
            }
        };
        for (const pet of this.host.pets) if (pet.alive) consider(pet.id, pet.pos, pet.radius);
        for (let k = 0; k < this.host.slots.length; k++) {
            const sl = this.host.slots[k]!;
            if (k !== this.host.active && sl.player.alive) consider(sl.player.id, sl.player.pos, sl.player.radius);
        }
        if (best !== null) return best;
        return this.selfCastable(s) && this.host.player.alive ? this.host.player.id : null;
    }
}
