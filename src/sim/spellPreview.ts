// Vista previa de un hechizo (ARQ-08, extraído de `World`): qué haría si se lanzara ahora, sin
// tocar nada. Usa los mismos objetivos y los mismos cálculos de desplazamiento que el
// lanzamiento real, para que el indicador no prometa otra cosa.
import type { Actor } from '../rpg/actor';
import type { RpgContent } from '../rpg/content';
import {
    BlinkEffect,
    DamageEffect,
    DashEffect,
    KnockbackEffect,
    PullEffect,
    RecoilEffect,
    SelfStackEffect,
    StatusEffect,
    SwapEffect,
    TeleportEffect,
} from '../rpg/effects';
import type { Casting } from './casting';
import { previewHit, type DamagePreview, type DamageRules, type HitSpec } from './damage';
import type { Displacement } from './displacement';
import type { Targeting, TargetingHost } from './targeting';
import { copy, distSq, type Vec2 } from '../core/vec2';
import type { Aim } from './world';

/** Lo que sufriría un enemigo si se lanzara el hechizo apuntado (`World.previewSpell`). */
export interface SpellPreviewTarget {
    id: number;
    pos: Vec2;
    radius: number;
    name: string;
    level: number;
    health: number;
    maxHealth: number;
    damage: (DamagePreview & { immune: boolean }) | null;
    /** Donde acabaría si el hechizo lo mueve. */
    to: Vec2 | null;
    statuses: { statusId: string; chance: number }[];
}

export interface SpellPreview {
    spellId: string;
    /** Se puede lanzar desde aquí: a distancia y sin nada que lo tape. */
    inRange: boolean;
    /** Por qué no, si no se puede; mismos motivos que da el lanzamiento real. */
    outReason: 'range' | 'noLineOfSight' | null;
    /** Donde acabaría el lanzador si el hechizo lo mueve. */
    casterTo: Vec2 | null;
    targets: SpellPreviewTarget[];
}

/** Lo mínimo que `SpellPreviewer` necesita de `World`. */
export interface SpellPreviewHost extends TargetingHost {
    readonly content: RpgContent;
    readonly damageRules: DamageRules;
    isImmune(a: Actor): boolean;
    /** Daño corregido por la diferencia de nivel. */
    levelScaled(amount: number, source: Actor, target: Actor): number;
}

export class SpellPreviewer {
    constructor(
        private readonly host: SpellPreviewHost,
        private readonly casting: Casting,
        private readonly targeting: Targeting,
        private readonly displacement: Displacement,
    ) {}

    /**
     * Daño esperado de un hechizo contra un enemigo: suma de sus efectos de daño
     * directos tras resistencias y diferencia de nivel. null si no hace daño
     * directo o el enemigo no existe.
     */
    previewDamage(spellId: string, targetId: number | null): (DamagePreview & { immune: boolean }) | null {
        const e = this.targeting.enemyById(targetId);
        if (!e) return null;
        const s = this.casting.spell(spellId);
        const target = this.host.enemyActor(e);
        const dmg = s.effects.filter((x): x is DamageEffect => x instanceof DamageEffect);
        if (dmg.length === 0) return null;
        // HZ-04b: incluir el bonus máximo de selfStack en la vista previa.
        // min = sin cargas previas, max = con el máximo de cargas del hechizo.
        const selfStackEff = s.effects.find((fx): fx is SelfStackEffect => fx instanceof SelfStackEffect);
        const maxPowerMultiplier = selfStackEff
            ? 1 + (selfStackEff.def.percent * selfStackEff.def.max) / 100
            : 1;
        const out = { min: 0, max: 0, critMin: 0, critMax: 0, critChance: 0, immune: this.host.isImmune(target) };
        for (const d of dmg) {
            // Lo que suma el nivel del lanzador, igual que en DamageEffect: (tirada + por nivel × nivel) × rango.
            const byLevel = (d.def.perLevel ?? 0) * this.host.character.level;
            // Min: sin bonus de selfStack (primer lanzamiento, 0 cargas previas).
            const hitMin: HitSpec = {
                min: (d.def.min + byLevel) * s.power,
                max: (d.def.max + byLevel) * s.power,
                element: d.def.element,
                scaling: d.def.scaling ?? 0,
                critChance: s.critChance,
                critBonus: s.critBonus,
                extraPower: d.extraPower,
            };
            const pMin = previewHit(hitMin, this.host.character, target.stats, this.host.damageRules);
            // Max: con bonus máximo de selfStack.
            const hitMax: HitSpec = {
                min: (d.def.min + byLevel) * s.power * maxPowerMultiplier,
                max: (d.def.max + byLevel) * s.power * maxPowerMultiplier,
                element: d.def.element,
                scaling: d.def.scaling ?? 0,
                critChance: s.critChance,
                critBonus: s.critBonus,
                extraPower: d.extraPower,
            };
            const pMax = previewHit(hitMax, this.host.character, target.stats, this.host.damageRules);
            const lv = (v: number): number => this.host.levelScaled(v, this.host.character, target);
            out.min += lv(pMin.min);
            out.max += lv(pMax.max);
            out.critMin += lv(pMin.critMin);
            out.critMax += lv(pMax.critMax);
            out.critChance = Math.max(out.critChance, pMin.critChance);
        }
        return out;
    }

    /**
     * Qué haría el hechizo si se lanzara ahora con este apuntado, sin tocar nada:
     * a quién alcanza, cuánto daño, qué estados y dónde acaba cada cuerpo. Sigue
     * el mismo orden que el lanzamiento real: primero lo que golpea y luego lo propio.
     */
    previewSpell(spellId: string, aim: Aim): SpellPreview {
        const s = this.casting.spell(spellId);
        const p = this.host.player;
        const targetId = this.targeting.targetFor(s, aim);
        const first = s.area.type === 'single' ? this.targeting.singleTarget(s, targetId) : undefined;
        const to = first ? first.pos : aim.point;
        const dir = distSq(to, p.pos) > 1e-9 ? Math.atan2(to.y - p.pos.y, to.x - p.pos.x) : p.facing;
        const origin = copy(p.pos);
        let caster = copy(p.pos);
        let casterMoved = false;
        const targets: SpellPreviewTarget[] = [];
        for (const actor of this.targeting.targetsOf(s, targetId, aim.point, dir)) {
            const e = this.host.enemies.get(actor.id);
            if (!e) continue;
            const immune = this.host.isImmune(actor);
            const body = { pos: copy(e.pos) };
            let moved = false;
            const statuses: { statusId: string; chance: number }[] = [];
            for (const fx of s.effects) {
                if (fx.targeting !== 'hit') continue;
                if (fx instanceof StatusEffect && !immune)
                    statuses.push({ statusId: fx.def.statusId, chance: fx.def.chance ?? 1 });
                if (immune) continue;
                if (fx instanceof KnockbackEffect) {
                    this.displacement.push(body, this.displacement.awayFrom(body.pos, origin), fx.def.distance);
                    moved = true;
                } else if (fx instanceof PullEffect) {
                    const move = this.displacement.pullDistance(body.pos, caster, p.radius + e.radius, fx.def.distance);
                    if (move > 0) {
                        this.displacement.push(body, Math.atan2(caster.y - body.pos.y, caster.x - body.pos.x), move);
                        moved = true;
                    }
                } else if (fx instanceof SwapEffect) {
                    const had = copy(caster);
                    caster = copy(body.pos);
                    body.pos = had;
                    moved = casterMoved = true;
                }
            }
            targets.push({
                id: e.id,
                pos: copy(e.pos),
                radius: e.radius,
                name: this.host.content.enemies[e.def.id]?.name ?? e.def.id,
                level: e.level,
                health: e.health,
                maxHealth: actor.maxHealth,
                damage: this.previewDamage(s.id, e.id),
                to: moved ? body.pos : null,
                statuses,
            });
        }
        const self = { pos: caster };
        for (const fx of s.effects) {
            if (fx.targeting !== 'self') continue;
            if (fx instanceof DashEffect) {
                this.displacement.push(self, dir, fx.def.distance);
                casterMoved = true;
            } else if (fx instanceof RecoilEffect) {
                this.displacement.push(self, this.displacement.recoilDir(self.pos, aim.point, p.facing), fx.def.distance);
                casterMoved = true;
            } else if (fx instanceof BlinkEffect) {
                const at = this.displacement.blinkPoint(self.pos, aim.point, fx.def.maxDistance);
                if (at) {
                    self.pos = at;
                    casterMoved = true;
                }
            } else if (fx instanceof TeleportEffect) {
                self.pos = this.displacement.teleportPoint(copy(self.pos), aim.point, dir, fx.def.maxDistance);
                casterMoved = true;
            }
        }
        const outReason = !this.targeting.inRange(s, targetId, aim.point)
            ? 'range'
            : !this.targeting.hasLineOfSight(s, targetId, aim.point)
              ? 'noLineOfSight'
              : null;
        return {
            spellId: s.id,
            inRange: outReason === null,
            outReason,
            casterTo: casterMoved ? self.pos : null,
            targets,
        };
    }
}
