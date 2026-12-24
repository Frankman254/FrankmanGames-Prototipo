// Mascotas e invocados del mundo (ARQ-10, extraído de `World`): aparecer, seguir al amuleto,
// saber de quién son y dar a cada una su vista del mundo. Sin DOM ni Babylon. Cómo piensa y
// pelea una mascota sigue en `src/rpg/pets.ts`.
import { copy, dist, type Vec2 } from '../core/vec2';
import type { Rng } from '../core/rng';
import type { Actor } from '../rpg/actor';
import type { RpgContent } from '../rpg/content';
import type { PetDef, StatusDef } from '../rpg/contracts';
import type { EffectContext } from '../rpg/effects';
import type { EnemyActor } from '../rpg/enemy';
import { Pet, type PetWorld } from '../rpg/pets';
import type { HitSpec } from './damage';
import type { Enemy, EnemySystem } from './enemies';
import type { GameEvent } from './events';
import { stepAlongPath } from './movement';
import type { NavGrid } from './navGrid';
import type { PlayerSlot, TargetRef } from './participants';
import type { Pathfinder } from './pathfinder';
import type { GroundLoot, Player } from './world';

/** Lo mínimo que `PetKeeper` necesita de `World`. */
export interface PetHost {
    readonly grid: NavGrid;
    readonly pathfinder: Pathfinder;
    readonly rng: Rng;
    readonly content: RpgContent;
    readonly time: number;
    /** Segundos que tarda en volver la mascota del amuleto que cae. */
    readonly petRespawnSeconds: number;
    /** Cuerpo y plaza del participante que se está simulando ahora. */
    readonly player: Player;
    readonly slot: PlayerSlot;
    readonly slots: readonly PlayerSlot[];
    readonly enemies: EnemySystem;
    /** Mascotas e invocados vivos; la lista es del mundo. */
    readonly pets: Pet[];
    readonly loot: readonly GroundLoot[];
    newId(): number;
    enemyActor(e: Enemy): EnemyActor;
    emit(e: GameEvent): void;
    inSlot<T>(k: number, fn: () => T): T;
    runAs(slot: PlayerSlot, fn: () => void): void;
    /** Cómo ven los enemigos al dueño (para no provocarlos por él). */
    targetRefOf(slot: PlayerSlot): TargetRef;
    mayHurt(caster: Actor, target: Enemy): boolean;
    canCollect(l: GroundLoot): boolean;
    collect(lootId: number, byPet: boolean): boolean;
    dealDamage(source: Actor, target: Actor, hit: HitSpec, tag: string): void;
    applyStatus(source: Actor, target: Actor, def: StatusDef, duration: number): void;
    context(caster: Actor, tag: string, aim: Vec2, dir: number): EffectContext;
}

export class PetKeeper {
    /** Lo que ve cada mascota: el mundo desde la plaza de su dueño. */
    private readonly worlds = new Map<PlayerSlot, PetWorld>();
    /** Dueño de cada mascota y de cada invocado. */
    private readonly owners = new WeakMap<Pet, PlayerSlot>();

    constructor(private readonly host: PetHost) {}

    ownerOf(pet: Pet): PlayerSlot | null {
        return this.owners.get(pet) ?? null;
    }

    /** Un participante se va: se olvida la vista de sus mascotas. */
    forget(slot: PlayerSlot): void {
        this.worlds.delete(slot);
    }

    spawn(def: PetDef, itemUid: string | null, ttl: number | null): Pet {
        const o = this.host.player.pos;
        let pos = {
            x: o.x - Math.cos(this.host.player.facing) * 1.2,
            y: o.y - Math.sin(this.host.player.facing) * 1.2,
        };
        if (!this.host.grid.walkable(pos)) pos = copy(o);
        const pet = new Pet(this.host.content, def, pos, itemUid, ttl);
        pet.id = this.host.newId();
        this.owners.set(pet, this.host.slot);
        this.host.pets.push(pet);
        this.host.emit({ type: 'petSpawn', petId: def.id, entityId: pet.id });
        return pet;
    }

    /** La mascota activa del mundo sigue al amuleto activo del personaje. */
    sync(): void {
        const slot = this.host.slot;
        const ch = slot.character;
        const mine = (pet: Pet): boolean => this.owners.get(pet) === slot;
        if (ch.spectral.active) {
            for (let i = this.host.pets.length - 1; i >= 0; i--)
                if (mine(this.host.pets[i]!)) this.host.pets.splice(i, 1);
            return;
        }
        const want = ch.activePetId();
        const uid = ch.activePetItemUid;
        const cur = this.host.pets.find((p) => p.itemUid !== null && mine(p));
        if (cur && (!want || cur.itemUid !== uid || cur.def.id !== want || !this.host.player.alive))
            this.host.pets.splice(this.host.pets.indexOf(cur), 1);
        if (
            want &&
            uid &&
            this.host.player.alive &&
            this.host.time >= slot.petRespawnAt &&
            !this.host.pets.some((p) => p.itemUid === uid && mine(p))
        )
            this.spawn(this.host.content.pets[want]!, uid, null);
    }

    /** El mundo tal como lo ve la mascota de esa plaza. */
    private worldOf(slot: PlayerSlot): PetWorld {
        let pw = this.worlds.get(slot);
        if (!pw) this.worlds.set(slot, (pw = this.makeWorld(slot)));
        return pw;
    }

    private makeWorld(slot: PlayerSlot): PetWorld {
        const w = this.host;
        const ownerRef = (): TargetRef => w.targetRefOf(slot);
        return {
            rng: this.host.rng,
            owner: slot.character,
            nearestEnemy(from, radius) {
                let best: EnemyActor | null = null;
                let bd = radius;
                for (const e of w.enemies.list) {
                    if (e.state === 'dead' || !w.mayHurt(slot.character, e)) continue;
                    // CARACTER-01: la mascota no provoca a quien, quieto, no atacaría a su dueño.
                    // SACO-01: al saco de práctica solo le pega mientras su dueño lo tiene de blanco.
                    if (e.def.training) {
                        if (slot.player.attackTarget !== e.id) continue;
                    } else if (e.state === 'idle' && !w.enemies.provokedBy(e, ownerRef())) continue;
                    const d = dist(from, e.pos);
                    if (d <= bd) {
                        bd = d;
                        best = w.enemyActor(e);
                    }
                }
                return best;
            },
            nearestLoot(from, radius) {
                let best: GroundLoot | null = null;
                let bd = radius;
                for (const l of w.loot) {
                    const d = dist(from, l.pos);
                    if (d <= bd && w.canCollect(l)) {
                        bd = d;
                        best = l;
                    }
                }
                return best;
            },
            collectLoot(id) {
                w.collect(id, true);
            },
            petAttack(pet, target) {
                const a = pet.def.attack!;
                w.dealDamage(
                    pet,
                    target,
                    { min: a.min, max: a.max, element: a.element, scaling: 0, critChance: 0, critBonus: 0 },
                    `pet:${pet.def.id}`,
                );
                // La tirada sólo ocurre con efecto: sin él, la secuencia aleatoria no cambia.
                const on = a.onHit;
                if (on && pet.onHitCooldown <= 0 && target.alive && w.rng.next() < on.chance) {
                    const status = w.content.statuses[on.statusId]!;
                    pet.onHitCooldown = on.cooldown;
                    w.applyStatus(pet, target, status, on.duration ?? status.duration);
                }
            },
            petEffect(pet, effect, target) {
                effect.apply(w.context(pet, `pet:${pet.def.id}`, copy(pet.pos), pet.facing), target, 1);
            },
            moveTowards(pet, to, dt) {
                if (w.grid.lineOfSight(pet.pos, to)) pet.path = [copy(to)];
                else if (pet.path.length === 0) pet.path = w.pathfinder.findPath(pet.pos, to);
                stepAlongPath(pet, dt, 1, w.grid);
            },
        };
    }

    tick(dt: number): void {
        for (let k = 0; k < this.host.slots.length; k++) this.host.inSlot(k, () => this.sync());
        for (const pet of [...this.host.pets]) {
            const owner = this.owners.get(pet) ?? this.host.slots[0]!;
            if (pet.expired || !owner.player.alive || !pet.alive) {
                // La del amuleto que cae (fuego amigo) tarda en volver.
                if (!pet.alive && pet.itemUid !== null)
                    owner.petRespawnAt = this.host.time + this.host.petRespawnSeconds;
                this.host.pets.splice(this.host.pets.indexOf(pet), 1);
                continue;
            }
            this.host.runAs(owner, () => pet.tick(this.worldOf(owner), dt));
        }
    }
}
