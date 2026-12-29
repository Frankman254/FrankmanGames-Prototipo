// SRV-01 y SRV-02 (creador, 2026-12-24): varios jugadores de verdad en un mismo `World`.
// Lleva lo que solo existe en un mapa compartido: la pelea de cada uno (`fights.ts`), quién
// ayudó contra cada enemigo y el reparto de XP y botín al morir (`sharing.ts`).
// Las partidas de un jugador no lo crean.
import type { Actor } from '../rpg/actor';
import type { RpgContent } from '../rpg/content';
import type { ItemInstance } from '../rpg/contracts';
import type { EnemyActor } from '../rpg/enemy';
import { rewardXp, weightedPick } from '../rpg/progression';
import type { Enemy, EnemySystem } from './enemies';
import type { GameEvent } from './events';
import { FightBook, type FightMode } from './fights';
import type { PlayerSlot } from './participants';
import type { Rng } from '../core/rng';
import { ContributionLedger, splitXp, xpFractions } from './sharing';
import { dist, type Vec2 } from '../core/vec2';

export interface SharedOptions {
    /** Jugadores que caben en este mapa. */
    maxPlayers: number;
    fights: FightMode;
    /** Metros desde el enemigo caído hasta los que se cobra. */
    shareRadius: number;
    /** Metros a los que alguien sale de su pelea. */
    leaveRadius: number;
}

export interface SharedHost {
    readonly slots: readonly PlayerSlot[];
    readonly enemies: EnemySystem;
    readonly content: RpgContent;
    readonly rng: Rng;
    enemyActor(e: Enemy): EnemyActor;
    /** Los del grupo con el que nació ese enemigo. */
    packOf(enemyId: number): readonly number[];
    /** Participante al que pertenece un actor (él mismo o su mascota), o null. */
    ownerOf(a: Actor): PlayerSlot | null;
    /** Ejecuta `fn` como ese participante (los sucesos salen a su nombre). */
    runAs(slot: PlayerSlot, fn: () => void): void;
    emit(e: GameEvent): void;
    /** Nivel y tamaño del grupo enemigo, para la XP de quien está en `near`. */
    groupInfo(e: Enemy, fallbackLevel: number, near: Vec2): { levelTotal: number; count: number };
    /** Tirada de botín del enemigo, o null si no tiene tabla. */
    rollDrop(e: Enemy, a: EnemyActor, discovery: number): { gold: number; items: { itemId: string; quantity: number }[] } | null;
    /** Botín propio de la zona donde nació, con la racha de ese personaje. */
    rollZoneDrop(e: Enemy, slot: PlayerSlot): { itemId: string; quantity: number }[];
    dropFor(slot: PlayerSlot, at: Vec2, item: ItemInstance | null, gold: number): void;
}

const LEDGER_SWEEP_SECONDS = 5;

export class SharedPlay {
    readonly fights: FightBook;
    readonly ledger = new ContributionLedger();
    private known = new Set<number>();
    private sweep = 0;

    constructor(
        readonly options: SharedOptions,
        private readonly host: SharedHost,
    ) {
        this.fights = new FightBook(options.fights, {
            partyOf: (id) => this.slot(id)?.party ?? null,
            packOf: (id) => host.packOf(id),
            fighting: (id) => {
                const e = host.enemies.get(id);
                return e !== undefined && e.state !== 'dead' && e.state !== 'idle' && !e.returning;
            },
            near: (id, enemies) => {
                const s = this.slot(id);
                if (!s) return false;
                for (const x of enemies) {
                    const e = host.enemies.get(x);
                    if (e && e.state !== 'dead' && dist(e.pos, s.player.pos) <= options.leaveRadius) return true;
                }
                return false;
            },
        });
    }

    private slot(id: number): PlayerSlot | undefined {
        return this.host.slots.find((s) => s.player.id === id);
    }

    /** ¿Es de su grupo (o su propia mascota)? El fuego amigo no llega a un desconocido. PROPUESTA. */
    sameTeam(playerId: number, a: Actor): boolean {
        const owner = this.host.ownerOf(a);
        if (!owner || owner.player.id === playerId) return true;
        return owner.party !== null && owner.party === this.slot(playerId)?.party;
    }

    /** ¿Puede `source` tocar a ese enemigo? Si puede, entra en su pelea. Lo que no es de nadie, pasa. */
    engage(source: Actor, e: Enemy): boolean {
        const s = this.host.ownerOf(source);
        if (!s) return true;
        if (!this.fights.touch(s.player.id, e.id)) return false;
        // Un enemigo quieto va a por quien le pegó, no a por el que tenga más cerca.
        if (e.state === 'idle' || e.targetId == null) e.targetId = s.player.id;
        return true;
    }

    creditDamage(source: Actor, e: Enemy, amount: number): void {
        const s = this.host.ownerOf(source);
        if (!s) return;
        this.known.add(e.id);
        this.ledger.damage(e.id, s.player.id, amount);
    }

    /** Curar a otro de tu bando cuenta como ayuda contra lo que él pelea. */
    creditHeal(caster: Actor, target: Actor, amount: number): void {
        const from = this.host.ownerOf(caster);
        const to = this.host.ownerOf(target);
        if (from && to) this.ledger.healing(from.player.id, to.player.id, amount);
    }

    forget(slot: PlayerSlot): void {
        this.fights.drop(slot.player.id);
        this.ledger.forgetPlayer(slot.player.id);
    }

    /** Después de mover a los enemigos: quien persigue a alguien entra en su pelea. */
    tick(dt: number): void {
        if (this.options.fights === 'bubble') {
            for (const e of this.host.enemies.list) {
                if (e.state === 'dead' || e.state === 'idle' || this.fights.fightOfEnemy(e.id)) continue;
                if (e.summonerId !== null) this.fights.follow(e.id, e.summonerId);
                if (e.targetId != null && this.slot(e.targetId)?.player.alive) this.fights.touch(e.targetId, e.id);
            }
            this.fights.tick();
        }
        this.sweep += dt;
        if (this.sweep < LEDGER_SWEEP_SECONDS) return;
        this.sweep = 0;
        for (const id of this.known)
            if (!this.host.enemies.get(id)) {
                this.ledger.forgetEnemy(id);
                this.known.delete(id);
            }
    }

    /** XP, botín y misiones de cada enemigo muerto, una sola vez, para quienes ayudaron. */
    rewardDeaths(): void {
        const h = this.host;
        for (const e of h.enemies.list) {
            if (e.state !== 'dead') continue;
            const a = h.enemyActor(e);
            if (a.rewarded) continue;
            a.rewarded = true;
            a.statuses.clear();
            this.known.delete(e.id);
            const parts = this.ledger.take(e.id);
            for (const id of [...parts.keys()]) {
                const s = this.slot(id);
                if (!s || dist(s.player.pos, e.pos) > this.options.shareRadius) parts.delete(id);
            }
            // INV-01: los esbirros caen con quien los llamó y no dan nada.
            if (e.summonerId === null) {
                for (const m of h.enemies.list) {
                    if (m.summonerId !== e.id || m.state === 'dead') continue;
                    m.state = 'dead';
                    m.stateTime = 0;
                    m.path.length = 0;
                }
            }
            if (parts.size > 0) this.reward(e, a, parts);
            this.fights.removeEnemy(e.id);
        }
    }

    private reward(e: Enemy, a: EnemyActor, parts: ReturnType<ContributionLedger['take']>): void {
        const h = this.host;
        const { share, xp } = xpFractions(parts, h.content.spoils);
        const winners = [...share].map(([id, s]) => ({ slot: this.slot(id)!, share: s }));
        for (const w of winners)
            h.runAs(w.slot, () => w.slot.character.emit({ type: 'enemyKilled', archetype: e.def.id }));
        if (e.summonerId !== null) return;

        const at = { ...e.pos };
        // Se tira antes de dar la XP: subir de nivel no cambia lo que suelta esta muerte.
        const discovery = winners.reduce((n, w) => n + w.slot.character.stats.get('discovery') * w.share, 0);
        const drop = h.rollDrop(e, a, discovery);

        // La parte de cada uno se mide sobre la XP del monstruo; la cercanía de nivel es la de cada cual.
        const portions = splitXp(a.xp, xp);
        for (const w of winners) {
            const portion = portions.get(w.slot.player.id) ?? 0;
            const ch = w.slot.character;
            if (portion <= 0 || ch.level >= h.content.progression.maxLevel) continue;
            h.runAs(w.slot, () => {
                const before = ch.level;
                const g = h.groupInfo(e, a.level, w.slot.player.pos);
                const p = h.content.progression;
                const gained = rewardXp(portion, before, g.levelTotal, p.rewardProximity, g.count, p.groupXpCurve);
                ch.gainXp(gained);
                h.emit({ type: 'xp', amount: gained });
                for (let l = before + 1; l <= ch.level; l++) h.emit({ type: 'levelUp', level: l });
            });
        }
        if (!drop) return;

        const best = winners.reduce((x, y) => (y.share > x.share ? y : x));
        let left = drop.gold;
        for (const w of winners) {
            if (w === best) continue;
            const gold = Math.floor(drop.gold * w.share);
            left -= gold;
            if (gold > 0) h.dropFor(w.slot, at, null, gold);
        }
        if (left > 0) h.dropFor(best.slot, at, null, left);
        for (const it of drop.items) {
            const w = weightedPick(h.rng, winners, (x) => x.share) ?? best;
            h.dropFor(w.slot, at, w.slot.character.items.create(it.itemId, it.quantity), 0);
        }
        // Lo de la zona (la llave de la Cueva) lo tira cada uno por su cuenta: es de su historia.
        for (const w of winners)
            for (const it of h.rollZoneDrop(e, w.slot))
                h.dropFor(w.slot, at, w.slot.character.items.create(it.itemId, it.quantity), 0);
    }
}
