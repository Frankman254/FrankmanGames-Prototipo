// Botín del suelo y recompensas (ARQ-10, extraído de `World`): soltar, robar, recoger, caducar
// y dar XP y botín por cada enemigo muerto. Sin DOM ni Babylon. En un mapa compartido el
// reparto de las muertes lo hace `SharedPlay`; la tirada y el grupo de XP salen de aquí.
import { copy, dist, type Vec2 } from '../core/vec2';
import type { Rng } from '../core/rng';
import type { Character } from '../rpg/character';
import type { RpgContent } from '../rpg/content';
import type { GroundLootView, ItemInstance } from '../rpg/contracts';
import type { EnemyActor } from '../rpg/enemy';
import { rewardXp, rollLoot } from '../rpg/progression';
import type { Encounter } from '../rpg/spoils';
import type { Enemy, EnemySystem } from './enemies';
import type { GameEvent } from './events';
import type { NavGrid } from './navGrid';
import type { SharedPlay } from './sharedPlay';
import type { GroundLoot, Player } from './world';
import { rollZoneDrops, type ZoneMap, type ZonePopulation } from './zones';

/** Lo mínimo que `LootSystem` necesita de `World`. */
export interface LootHost {
    readonly grid: NavGrid;
    readonly rng: Rng;
    readonly content: RpgContent;
    /** Participante que se está simulando ahora. */
    readonly player: Player;
    readonly character: Character;
    readonly enemies: EnemySystem;
    readonly population: ZonePopulation | null;
    readonly zoneMap: ZoneMap;
    readonly encounter: Encounter;
    readonly sharedPlay: SharedPlay | null;
    /** Botín en el suelo; la lista es del mundo. */
    readonly loot: GroundLoot[];
    /** Las muertes sueltan por `World.dropLoot`: el medidor de balance lo envuelve para contar. */
    dropLoot(at: Vec2, item: ItemInstance | null, gold?: number): GroundLoot;
    newId(): number;
    enemyActor(e: Enemy): EnemyActor;
    emit(e: GameEvent): void;
    /** Cayó un enemigo que da recompensa (los retos lo apuntan por si toca botín de más). */
    killed(a: EnemyActor): void;
    /** Llega a lo que el participante había ido a recoger. */
    tickArrivals(radius: number): void;
    /** Ejecuta `fn` como cada jugador que recoge (en una partida, solo el jugador). */
    forEachPlayer(fn: () => void): void;
}

export class LootSystem {
    /** Botín del suelo que lleva encima cada duende ladrón. */
    private readonly stolen = new Map<number, { item: ItemInstance | null; gold: number }>();

    constructor(private readonly host: LootHost) {}

    /** Deja un objeto (o monedas) en el suelo cerca de `at`. */
    drop(at: Vec2, item: ItemInstance | null, gold = 0): GroundLoot {
        const s = this.host.content.rules.lootScatter;
        let pos = { x: at.x + this.host.rng.range(-s, s), y: at.y + this.host.rng.range(-s, s) };
        if (!this.host.grid.walkable(pos) || !this.host.grid.lineOfSight(at, pos))
            pos = this.host.grid.walkable(at) ? copy(at) : this.host.grid.center(this.host.grid.nearestWalkable(at));
        const l: GroundLoot = { id: this.host.newId(), pos, item, gold, age: 0 };
        this.host.loot.push(l);
        this.host.emit({ type: 'lootDrop', lootId: l.id });
        return l;
    }

    /** El duende toma el botín más cercano dentro de su radio y conserva su contenido. */
    steal(enemy: Enemy, radius: number): boolean {
        let closest = -1;
        let distance = radius;
        for (let i = 0; i < this.host.loot.length; i++) {
            const loot = this.host.loot[i]!;
            if (!loot.item && loot.gold <= 0) continue;
            const d = dist(enemy.pos, loot.pos);
            if (d <= distance) {
                closest = i;
                distance = d;
            }
        }
        if (closest < 0) return false;
        const [loot] = this.host.loot.splice(closest, 1);
        if (!loot || (!loot.item && loot.gold <= 0)) return false;
        this.stolen.set(enemy.id, { item: loot.item, gold: loot.gold });
        return true;
    }

    canCollect(l: GroundLoot): boolean {
        if (l.ownerId !== undefined && l.ownerId !== this.host.player.id) return false;
        return l.item === null || this.host.character.inventory.canAdd(l.item);
    }

    /** Recoge un botín para el personaje. Devuelve si desapareció del suelo. */
    collect(lootId: number, byPet = false): boolean {
        if (this.host.character.spectral.active) return false;
        const i = this.host.loot.findIndex((x) => x.id === lootId);
        if (i < 0) return false;
        const l = this.host.loot[i]!;
        if (l.ownerId !== undefined && l.ownerId !== this.host.player.id) return false;
        if (l.item) {
            const left = this.host.character.pickUp(l.item);
            if (left <= 0) {
                // Se recogió todo.
            } else if (left < l.item.quantity) {
                // Recogida parcial: el item ya tiene la cantidad restante en l.item.quantity
                // (pickUp la modificó). Se queda en el suelo con la cantidad reducida.
                this.host.emit({ type: 'lootPickup', lootId, byPet });
                return false;
            } else {
                // No cupo nada.
                return false;
            }
        } else {
            this.host.character.addGold(l.gold);
        }
        this.host.loot.splice(i, 1);
        this.host.emit({ type: 'lootPickup', lootId, byPet });
        return true;
    }

    /** Vista del botín del suelo (render, interfaz). */
    view(): GroundLootView[] {
        return this.host.loot.map((l) => ({
            id: l.id,
            x: l.pos.x,
            y: l.pos.y,
            item: l.item,
            gold: l.gold,
            rarity: l.item ? this.host.content.items[l.item.itemId]!.rarity : 'common',
        }));
    }

    tick(dt: number): void {
        const life = this.host.content.rules.lootLifetime;
        for (let i = this.host.loot.length - 1; i >= 0; i--) {
            const l = this.host.loot[i]!;
            l.age += dt;
            if (l.age >= life) this.host.loot.splice(i, 1);
        }
        this.host.forEachPlayer(() => this.collectNearby());
    }

    /** Lo que el participante activo tiene a sus pies, y lo que haya ido a buscar. */
    private collectNearby(): void {
        const p = this.host.player;
        if (!p.alive) return;
        const r = this.host.character.stats.get('pickupRadius');
        for (const l of [...this.host.loot]) {
            if (dist(p.pos, l.pos) <= r && this.canCollect(l)) this.collect(l.id);
        }
        this.host.tickArrivals(r);
    }

    /** Grupo efectivo de combate para la recompensa de XP (manada de spawn o enemigos que atacan a la vez). */
    groupInfo(
        killedEnemy: Enemy,
        fallbackLevel: number,
        near: Vec2 = this.host.player.pos,
    ): { levelTotal: number; count: number } {
        const pop = this.host.population?.groupInfo(killedEnemy.id);
        if (pop && pop.count > 1) return pop;
        const active = this.host.enemies.list.filter(
            (o) =>
                o.id === killedEnemy.id ||
                (o.state !== 'idle' && o.state !== 'dead' && !o.returning && dist(o.pos, near) <= 24),
        );
        if (active.length > 1) {
            const levelTotal = active.reduce((sum, o) => sum + (o.level ?? this.host.enemies.baseLevel(o.def.id)), 0);
            return { levelTotal, count: active.length };
        }
        return { levelTotal: pop?.levelTotal ?? fallbackLevel, count: 1 };
    }

    /** XP y botín de cada enemigo muerto, una sola vez. Las invocaciones no dan recompensa. */
    rewardDeaths(): void {
        for (const e of this.host.enemies.list) {
            if (e.state !== 'dead') continue;
            const loot = this.stolen.get(e.id);
            if (!loot) continue;
            this.stolen.delete(e.id);
            this.host.dropLoot(e.pos, loot.item, loot.gold);
        }
        if (this.host.sharedPlay) return this.host.sharedPlay.rewardDeaths();
        if (this.host.character.spectral.active) return;
        for (const e of this.host.enemies.list) {
            if (e.state !== 'dead') continue;
            const a = this.host.enemyActor(e);
            if (a.rewarded) continue;
            a.rewarded = true;
            a.statuses.clear();
            if (!this.host.player.alive) continue;
            this.host.character.emit({ type: 'enemyKilled', archetype: e.def.id });

            // INV-01: si es una invocación, no da XP, oro ni botín.
            const isSummon = e.summonerId !== null;

            // INV-01: al morir el invocador, sus esbirros vivos mueren en el mismo tic.
            if (!isSummon) {
                for (const m of this.host.enemies.list) {
                    if (m.summonerId === e.id && m.state !== 'dead') {
                        m.state = 'dead';
                        m.stateTime = 0;
                        m.path.length = 0;
                    }
                }
            }

            if (isSummon) continue;
            this.host.killed(a);

            let rewardedXp = 0;
            // Al nivel máximo la XP se pierde (`addXp`): ni se anuncia ni se suma al resumen del combate.
            if (a.xp > 0 && this.host.character.level < this.host.content.progression.maxLevel) {
                const before = this.host.character.level;
                const gInfo = this.groupInfo(e, a.level);
                const gained = rewardXp(
                    a.xp,
                    before,
                    gInfo.levelTotal,
                    this.host.content.progression.rewardProximity,
                    gInfo.count,
                    this.host.content.progression.groupXpCurve,
                );
                rewardedXp = gained;
                this.host.character.gainXp(gained);
                this.host.emit({ type: 'xp', amount: gained });
                for (let l = before + 1; l <= this.host.character.level; l++)
                    this.host.emit({ type: 'levelUp', level: l });
            }
            const drop = this.roll(a, this.host.character.stats.get('discovery'));
            const foe = { archetype: e.def.id, level: a.level };
            if (!drop) {
                // Sin tabla de botín también cuenta en el resumen: cayó y dio su XP.
                if (this.host.content.spoils.lootMode === 'window') this.host.encounter.addKill(rewardedXp, 0, [], foe);
                continue;
            }
            // PN1-26c: botín propio de la zona donde nació (la llave de la Cueva en La Cocuyera).
            if (e.zoneId)
                drop.items.push(
                    ...rollZoneDrops(this.host.rng, this.host.zoneMap.get(e.zoneId), this.host.character.dropStreaks),
                );
            if (this.host.content.spoils.lootMode === 'window') {
                this.host.encounter.addKill(
                    rewardedXp,
                    drop.gold,
                    drop.items.map((it) => this.host.character.items.create(it.itemId, it.quantity)),
                    foe,
                );
                continue;
            }
            if (drop.gold > 0) this.host.dropLoot(e.pos, null, drop.gold);
            for (const it of drop.items) this.host.dropLoot(e.pos, this.host.character.items.create(it.itemId, it.quantity));
        }
    }

    /** Tirada de botín de un enemigo, o null si no tiene tabla. Nivel alto: más monedas y alguna tirada más. */
    roll(a: EnemyActor, discovery: number, rng: Rng = this.host.rng): ReturnType<typeof rollLoot> | null {
        const base = a.info.lootTable ? this.host.content.lootTables[a.info.lootTable] : undefined;
        if (!base) return null;
        const table =
            a.goldScale === 1 && a.extraLootRolls === 0
                ? base
                : {
                      ...base,
                      rolls: base.rolls + a.extraLootRolls,
                      gold: {
                          ...base.gold,
                          min: Math.round(base.gold.min * a.goldScale),
                          max: Math.round(base.gold.max * a.goldScale),
                      },
                  };
        return rollLoot(rng, this.host.content, table, discovery);
    }
}
