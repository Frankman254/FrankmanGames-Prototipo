// Estado de la simulación. Sólo datos y reglas; nada de DOM ni de render.
// Slice 03: el jugador es el `Character` de la clase elegida (vida, recurso y
// estadísticas salen de su hoja), los hechizos de la barra sustituyen a las
// habilidades fijas, los enemigos sueltan botín y la mascota activa acompaña.
// Zonas (`data/zones.json`): con `zones` el mundo se puebla por franjas de
// nivel en lugar del encuentro fijo, repone las bajas y avisa al cambiar de zona.
// Mundo y clima (`data/weather.json`): hora del día con efecto (nocturnos, pesca)
// y tiempo por zona (multiplicador de daño por elemento y nieve que frena).
import type { GameData } from '../data';
import { pathEdgeDistance } from './paths';
import { ShoalField } from './shoals';
import { GatherField, GatherManager, GATHER_PATH_CLEARANCE, type GatherHost, type GatheringState } from './gathering';
import { FLIGHT, FlightManager, type FlightHost } from './flight';
import type { AbilityDef, EnemyAttackDef } from '../data/schema';
import { Actor, type Team } from '../rpg/actor';
import { Character } from '../rpg/character';
import type { FishingSpotDef, RpgContent } from '../rpg/content';
import type { EffectDef, GroundLootView, HotbarSlotState, ItemInstance, PetDef, StatusDef } from '../rpg/contracts';
import {
    chainTargets,
    createEffect,
    type Effect,
    type EffectContext,
    type TrapSpec,
    type ZoneSpec,
} from '../rpg/effects';
import { cooldownSlow, hinderDuration, isDisoriented } from '../rpg/hinder';
import { EnemyActor } from '../rpg/enemy';
import { Pet, type PetWorld } from '../rpg/pets';
import { rewardXp, rollLoot } from '../rpg/progression';
import { Encounter } from '../rpg/spoils';
import type { SessionWorld } from '../rpg/session';
import { bossIsImmune, COMEJENAL_MAYOR_BOSS, COMEJENAL_MAYOR_LAIR, createBossState, updateBoss, type BossLair, type BossState } from './bossPhases';
import { type CompiledSpell } from '../rpg/spells';
import { ChaserSystem } from './chasers';
import { FishingManager, type FishingHost, type FishingState } from './fishing';
import { TrapManager, type Trap, type TrapHost, type TrapView } from './traps';
import { type CastBlock, type CombatState } from './combat';
import { separate, separateFrom } from './crowd';
import {
    resolveHit,
    type AttackerProfile,
    type DamagePreview,
    type DamageRules,
    type HitSpec,
} from './damage';
import { EnemySystem, type Enemy, type EnemyContext } from './enemies';
import { SharedPlay, type SharedHost, type SharedOptions } from './sharedPlay';
import { makePlayerBody, makeSlot, type PlayerSlot, type TargetRef } from './participants';
import type { GameEvent } from './events';
import { slide, stepAlongPath, type Mover } from './movement';
import { buildZoneGrid, type NavGrid } from './navGrid';
import { Pathfinder } from './pathfinder';
import { Rng } from '../core/rng';
import { shapeHitsCircle, type PlacedShape } from './shapes';
import { SpatialHash } from './spatialHash';
import { clamp, copy, dist, distSq, type Vec2 } from '../core/vec2';
import { Casting, type CastingHost } from './casting';
import { Displacement, type DisplacementHost } from './displacement';
import { SpellPreviewer, type SpellPreview, type SpellPreviewHost } from './spellPreview';
import { areaPoint, Targeting } from './targeting';
import { Interaction, type InteractionHost } from './interaction';
import type { LevelZoneDef, ZonesDef } from '../data/zonesSchema';
import { levelRangeOf, sizeForLevel, type LevelRange } from './levelRange';
import { levelDiffMultiplier, levelStatBlock, rewardScale, rollLevel, rollZoneDrops, ZoneMap, ZonePopulation } from './zones';
import { isNight, WeatherSystem } from './weather';
import { edgeDistance, evaluateTackle, type LockMode } from './lock';
import { WallSystem } from './walls';
import { insideLot, insideStreet } from '../world/urbanizacion';
import type { Element } from '../rpg/contracts';
import {
    ElementalMarkTracker,
    MARK_DURATION,
    loadReactions,
    type ElementalReaction,
} from './reactions';

/** Se importan de aquí desde antes de tener módulo propio (`targeting.ts`). */
export { AIM_ASSIST_RADIUS, needsAim } from './targeting';

export interface Body extends Mover {
    id: number;
    /** Posición al inicio del último tick, para interpolar en el render. */
    prevPos: Vec2;
    radius: number;
}

export interface Player extends Body, CombatState {
    spectral?: boolean;
    /** Destino final pedido por el jugador (para el marcador del render). */
    moveTarget: Vec2 | null;
    /** Vida y recurso son los del `Character` (accesores). */
    health: number;
    maxHealth: number;
    alive: boolean;
    /** Segundos que quedan sin recibir golpes. */
    invulnerable: number;
    /** Combate v2: cargas del ataque básico y segundos hasta la siguiente. */
    basicCharges: number;
    basicRecharge: number;
    /** Lanzamiento con `castTime` en curso. */
    casting: { ability: string; targetId: number | null; dir: number; aim: Vec2; remaining: number } | null;
    /** Enemigo al que va a dar un ataque básico (se acerca si hace falta). */
    attackTarget: number | null;
    /** Último enemigo atacado: objetivo por defecto de los hechizos de un objetivo. */
    lastTarget: number | null;
    /** Botín del suelo al que va a por él (clic). */
    pickupTarget: number | null;
    /** Vuelo con montura voladora: metros sobre el suelo (null = en tierra). */
    flight?: { altitude: number } | null;
}

/** PNJ del pueblo: está quieto y se le habla con clic. Slice 05: mercaderes; Slice 06: cualquier PNJ con diálogo. */
export interface Npc {
    /** Id del PNJ (en un mercader, el del mercader). */
    npcId: string;
    /** Mercader con tienda, o null. */
    merchantId: string | null;
    pos: Vec2;
}

/** Distancia (m) a la que el jugador habla con un PNJ. */

/** 1 cm en unidades del mundo: misma tolerancia histórica de `walkTo`. */
export const MOVE_COMMAND_TOLERANCE = 0.01;

/** A qué apunta una habilidad: punto del suelo bajo el cursor y enemigo bajo el cursor. */
export interface Aim {
    point: Vec2;
    targetId: number | null;
}

/** Objeto o monedas en el suelo. */
export interface GroundLoot {
    id: number;
    pos: Vec2;
    item: ItemInstance | null;
    gold: number;
    age: number;
    /** SRV-01: de quién es en un mapa compartido (id del participante); sin él, de quien lo coja. */
    ownerId?: number;
}

/** Zona persistente de un hechizo (Campo estático). */
export interface Zone extends ZoneSpec {
    id: number;
    pos: Vec2;
    remaining: number;
    timer: number;
    caster: Actor;
    tag: string;
}

interface PendingHit {
    remaining: number;
    run: () => void;
}

/** Combate v2: proyectil teledirigido. Persigue a su objetivo y siempre llega (salvo que muera). */
export interface Missile {
    id: number;
    pos: Vec2;
    target: Actor;
    speed: number;
    onHit: () => void;
}

/** Retroceso pendiente: dónde y con cuánta vida estaba el actor al recibir el estado. */
interface RewindMark {
    statusId: string;
    pos: Vec2;
    health: number;
}

export interface WorldOptions {
    /** Poner los enemigos de `data/encounter.json` (por defecto sí). */
    encounter?: boolean;
    /** Semilla del RNG (por defecto la de `data/loadtest.json`). */
    seed?: number;
    /** Personaje de la sesión; si falta, uno nuevo de la clase por defecto. */
    character?: Character;
    /**
     * Poblar el mundo por zonas de `data/zones.json` en lugar del encuentro fijo
     * (por defecto no: los tests y la arena usan el encuentro). Sin victoria: el
     * mundo abierto repone las bajas y sólo se acaba al caer.
     */
    zones?: boolean;
    /**
     * Interior (piso de mazmorra): sin PNJ, sin estanques ni pesca, sin enemigos
     * de misiones y sin victoria al limpiar (se sube o se baja por la escalera).
     * Los cadáveres se retiran como en el mundo abierto.
     */
    interior?: boolean;
    /** Hora del día al crear el mundo (para poblar ya con los nocturnos si es de noche). */
    timeOfDay?: number;
    /**
     * Estanques propios de este mundo (pozas de un piso de mazmorra). Sustituyen a los de
     * `data/rpg/fishing.json`; sin ellos, un interior no tiene dónde pescar.
     */
    pools?: readonly FishingSpotDef[];
    /**
     * GRP-01: laboratorio de combate en grupo. Con `companions`, `addCompanion` puede meter hasta
     * tres personajes más del bando del jugador en este mundo. Las partidas no lo activan.
     */
    lab?: { companions?: boolean };
    /**
     * SRV-01: mapa compartido por varios jugadores (`joinPlayer`, `leavePlayer`). La plaza 0 queda
     * vacía; cada jugador cobra, cae y vuelve por su cuenta. Lo usa el servidor, no las partidas.
     */
    shared?: SharedOptions;
    /**
     * REB-18: poner a los jefes en su guarida del mundo abierto (sólo con `zones`).
     * Por defecto, lo que diga `encendido` en `data/bosses.json`.
     */
    bossLairs?: boolean;
}

/** GRP-01: participantes por mundo (el jugador y hasta tres compañeros). */
export const MAX_PARTICIPANTS = 4;

/** `playing` hasta limpiar la arena (`victory`) o caer (`defeat`). */
export type Outcome = 'playing' | 'victory' | 'defeat';

type ActiveStatusLike = Actor['statuses']['list'][number];

/** MUN-PERSIST-01: tope del tiempo que se simula al volver de un interior (2 h). */
export const ELAPSE_AWAY_MAX_SECONDS = 7200;

export class World implements SessionWorld {
    private static liveInstanceCountValue = 0;

    static get liveInstanceCount(): number {
        return World.liveInstanceCountValue;
    }

    private disposed = false;
    time = 0;
    tickCount = 0;
    outcome: Outcome = 'playing';
    /** Segundos simulados hasta el final de la partida. */
    endTime: number | null = null;
    readonly grid: NavGrid;
    readonly pathfinder: Pathfinder;
    readonly rng: Rng;
    /** El jugador, o el compañero que se está simulando ahora (ver `as`). */
    get player(): Player {
        return this.slots[this.active]!.player;
    }
    readonly chasers: ChaserSystem;
    readonly enemies: EnemySystem;
    /** Datos vivos: el modo edición los reemplaza EN SITIO (`applyRpgContent`). */
    readonly content: RpgContent;
    /** Estanques donde se pesca en este mundo (los del atlas fuera; las pozas del piso dentro). */
    fishingSpots: Record<string, FishingSpotDef>;
    /** El personaje del jugador, o el del compañero que se está simulando ahora (ver `as`). */
    get character(): Character {
        return this.slots[this.active]!.character;
    }
    /** GRP-01: plazas del bando del jugador; la 0 es el jugador. */
    private readonly slots: PlayerSlot[] = [];
    private active = 0;
    private readonly lab: { companions?: boolean };
    private targetRefs: TargetRef[] | null = null;
    /** SRV-01: reglas del mapa compartido, o null en una partida normal. */
    readonly sharedPlay: SharedPlay | null;
    /** Actor RPG de cada enemigo de la simulación, por id. */
    readonly enemyActors = new Map<number, EnemyActor>();
    private readonly bossStates = new Map<number, BossState>();
    /** REB-18: guardianes del escudo de fase de cada jefe (ids de enemigo). */
    private readonly bossShields = new Map<number, number[]>();
    /** REB-18: guarida activa en este mundo (null = apagada o sin mundo abierto). */
    private bossLair: BossLair | null = null;
    /** Id del jefe que vive en la guarida; null mientras no ha salido. */
    lairBossId: number | null = null;
    /** El jefe de la guarida ya cayó en este mundo (vuelve con el mundo siguiente). */
    private lairCleared = false;
    readonly loot: GroundLoot[] = [];
    private readonly stolenLoot = new Map<number, { item: ItemInstance | null; gold: number }>();
    /** Combate en curso para el botín de fin de combate (`data/rpg/spoils.json`). */
    readonly encounter: Encounter;
    /** Sucesos ya contados por `encounter` (índice en `events`). */
    private encounterCursor = 0;
    /** Mascota activa (con amuleto) y aliados invocados. */
    readonly pets: Pet[] = [];
    readonly zones: Zone[] = [];
    /** RD-06: muros sólidos temporales (Retroceso helado). */
    readonly walls: WallSystem;
    /** Combate táctico: trampas puestas (de los dos bandos); la lista vive en `TrapManager`. */
    get traps(): Trap[] {
        return this.trapManager.traps;
    }
    /** Combate táctico: modo de placaje y bloqueo (Opciones → Juego; ver `src/sim/lock.ts`). */
    lockMode: LockMode = 'free';
    /** Rivales pegados que ya dieron su placaje (modo libre) en este contacto (de la plaza activa). */
    private get tackles(): Set<string> {
        return this.slots[this.active]!.tackles;
    }
    private readonly enemyTrapEffects = new Map<EnemyAttackDef, Effect[]>();
    /** Zonas con franja de niveles (siempre: también sirven para preguntar en qué zona cae un punto). */
    readonly zoneMap: ZoneMap;
    /** Población por zonas, o null si el mundo usa el encuentro fijo. */
    readonly population: ZonePopulation | null = null;
    /** Zona en la que está el jugador (la última anunciada). */
    get currentZone(): LevelZoneDef | null {
        return this.slots[this.active]!.zone;
    }
    /** Piso de mazmorra (ver `WorldOptions.interior`). */
    readonly interior: boolean;
    /** Hora del día en [0, 1) (0 = medianoche): la avanza `tick`; el render sólo la lee para pintar la luz. */
    timeOfDay = 0.5;
    /** Multiplicador de la velocidad del reloj (depuración: F2). */
    timeScale = 1;
    /** Tiempo por zona (null en interiores o sin `data/weather.json`). */
    weather: WeatherSystem | null;
    private readonly pending: PendingHit[] = [];
    /** Proyectiles teledirigidos en vuelo (hechizos de un objetivo y flechas rastreadoras). */
    readonly missiles: Missile[] = [];
    private readonly rewinds = new Map<Actor, RewindMark>();
    private readonly hash: SpatialHash;
    /** Semilla de los campos de pesca y recolección (para reconstruirlos en caliente). */
    private readonly seed: number;
    private readonly enemyHash: SpatialHash;
    private readonly enemyCtx: EnemyContext;
    private readonly damageRules: DamageRules;
    private readonly effectCache = new Map<EffectDef, Effect>();
    /** Lo que ve cada mascota: el mundo desde la plaza de su dueño. */
    private readonly petWorlds = new Map<PlayerSlot, PetWorld>();
    /** Dueño de cada mascota y de cada invocado. */
    private readonly petOwners = new WeakMap<Pet, PlayerSlot>();
    private events: GameEvent[] = [];
    private nextId = 1;
    private get attackRepath(): number {
        return this.slots[this.active]!.attackRepath;
    }
    private set attackRepath(v: number) {
        this.slots[this.active]!.attackRepath = v;
    }
    /**
     * Hechizo pedido fuera de alcance o sin visión: el jugador anda hasta poder lanzarlo
     * (solo con `approachToCast`). Cualquier otra orden lo cancela.
     */
    private get pendingCast(): PlayerSlot['pendingCast'] {
        return this.slots[this.active]!.pendingCast;
    }
    private set pendingCast(v: PlayerSlot['pendingCast']) {
        this.slots[this.active]!.pendingCast = v;
    }
    /** Acercarse andando para lanzar en vez de rechazar por alcance (el juego lo activa; las pruebas no). */
    approachToCast = false;
    /**
     * HZ-UX-01 (Opciones › Desarrollo, prueba): alcance con el que los apoyos «sobre ti» (sólo
     * mejoras que se pueden pasar a otro) se apuntan como los de un blanco: aliado bajo el cursor
     * o, si no hay, uno mismo. 0 = como siempre (caen en uno mismo sin apuntar).
     */
    selfBuffReach = 0;
    /** HZ-04b: reacciones elementales (activadas por devReactions). */
    private reactionTracker: ElementalMarkTracker | null = null;
    private reactionByPair: Map<string, ElementalReaction> | null = null;
    devReactions = false;
    /** Acumulador de regeneración: solo emite evento heal cuando alcanza ≥ 1. */
    private get _regenAccum(): number {
        return this.slots[this.active]!.regenAccum;
    }
    private set _regenAccum(v: number) {
        this.slots[this.active]!.regenAccum = v;
    }
    /**
     * JUG-06 / CLA-COLA: cola de órdenes. Guarda una sola orden: la última pulsación hecha
     * cuando faltan `commandQueueWindow` segundos o menos para quedar libre.
     */
    private get _castQueue(): PlayerSlot['castQueue'] {
        return this.slots[this.active]!.castQueue;
    }

    constructor(
        readonly data: GameData,
        opts: WorldOptions = {},
    ) {
        const z = data.zone;
        this.content = data.rpg;
        this.interior = opts.interior ?? false;
        this.timeOfDay = opts.timeOfDay ?? 0.5;
        this.rng = new Rng(opts.seed ?? data.loadTest.seed);
        /** Semilla declarada: los campos de pesca y recolección se reconstruyen con ella. */
        this.seed = opts.seed ?? 1;
        this.encounter = new Encounter(this.content.spoils, this.rng);
        // El agua de los estanques no se pisa (se pesca desde la orilla). Dentro de una mazmorra sólo
        // hay las pozas del piso, si las tiene.
        this.fishingSpots = opts.pools
            ? Object.fromEntries(opts.pools.map((s) => [s.id, s]))
            : this.interior
              ? {}
              : this.content.fishing.spots;
        this.grid = buildZoneGrid(z, Object.values(this.fishingSpots));
        this.walls = new WallSystem(this.grid, z.navRadius);
        const shoalRules = this.content.fishing.rules.shoals;
        if (shoalRules && !this.interior)
            this.shoals = new ShoalField(Object.values(this.content.fishing.spots), shoalRules, opts.seed ?? 1);
        const jobs = this.content.professions;
        if (!this.interior && jobs.groves.length > 0)
            this.gatherField = new GatherField(
                jobs.groves,
                jobs.nodes,
                (p) =>
                    this.grid.walkable(p) && (!z.paths || pathEdgeDistance(z.paths, p.x, p.y) > GATHER_PATH_CLEARANCE),
                opts.seed ?? 1,
            );
        this.pathfinder = new Pathfinder(this.grid);
        this.hash = new SpatialHash(z.width, z.depth, 2, z.originX ?? 0, z.originY ?? 0);
        this.enemyHash = new SpatialHash(z.width, z.depth, 2, z.originX ?? 0, z.originY ?? 0);
        this.chasers = new ChaserSystem(data.loadTest, this.grid, this.pathfinder);
        const al = data.zones.archetypeLevels;
        this.enemies = new EnemySystem(data.enemies, {
            baseLevel: (id) => this.content.enemies[id]?.level ?? 1,
            scaling: data.zones.scaling,
            ...(al
                ? { size: (id: string, lv: number) => sizeForLevel(al, lv, this.content.enemies[id]?.level ?? 1) }
                : {}),
        });
        this.zoneMap = new ZoneMap(data.zones);
        this.damageRules = {
            elementStat: this.content.rules.elementStat,
            resistCap: this.content.progression.resistCap,
        };
        const ch =
            opts.character ??
            Character.create(
                this.content,
                this.content.rules.defaultClass,
                'Aventurero',
                new Rng((opts.seed ?? data.loadTest.seed) ^ 0x5eed),
            );
        this.lab = opts.lab ?? {};
        // Arena nueva: vida y recurso llenos, sin estados de la anterior.
        ch.statuses.clear();
        ch.restore();
        const startCell = this.grid.walkable(z.playerStart) ? -2 : this.grid.nearestWalkable(z.playerStart);
        // -1: la página del inicio aún no existe (mundo por páginas); se confía en el sitio pedido.
        const start = startCell < 0 ? copy(z.playerStart) : this.grid.center(startCell);
        this.slots.push(
            makeSlot(makePlayerBody(ch, this.nextId++, start, z.playerRadius, data.player.basicAttack.charges), ch),
        );
        ch.id = this.player.id;
        ch.body = this.player;
        // SRV-01: en un mapa compartido nadie juega en la plaza 0; caída, el mundo la salta.
        this.sharedPlay = opts.shared ? new SharedPlay(opts.shared, this.makeSharedHost()) : null;
        if (this.sharedPlay) {
            this.player.alive = false;
            this.refreshTargetRefs();
        }
        // Mercaderes y PNJ dentro de la zona, en la celda libre más cercana a su sitio.
        this.placeNpcs();
        const world = this;
        const shared = this.sharedPlay;
        this.enemyCtx = {
            ...(shared ? { canHurt: (e: Enemy, id: number) => shared.fights.canHurt(e.id, id) } : {}),
            grid: this.grid,
            pathfinder: this.pathfinder,
            rng: this.rng,
            player: {
                get id() {
                    return ch.id;
                },
                get pos() {
                    return ch.pos;
                },
                radius: this.player.radius,
                get alive() {
                    return ch.alive && !ch.spectral.active;
                },
                get health() {
                    return ch.health;
                },
                get maxHealth() {
                    return ch.maxHealth;
                },
                // CARACTER-01: los que respetan al fuerte miran tu nivel.
                get level() {
                    return ch.level;
                },
                // F21: volando alto no te ven.
                get hidden() {
                    return (world.slots[0]!.player.flight?.altitude ?? 0) >= FLIGHT.stealthAltitude;
                },
            },
            get players() {
                return world.targetRefs ?? undefined;
            },
            hitPlayer: (src, at, targetId) => this.hitPlayer(src, at, targetId),
            launchHoming: (src, at, targetId) => this.launchHoming(src, at, targetId),
            castStart: (src) => this.casting.dazeCheck(this.enemyActor(src)),
            canPlaceTrap: (src, at, pos) =>
                this.trapSpot(this.enemyActor(src).team, pos, at.trap?.minSpacing ?? null) !== null,
            placeTrap: (src, at, pos) => this.placeEnemyTrap(src, at, pos),
            stealLoot: (src, radius) => this.stealGroundLoot(src, radius),
            newId: () => this.nextId++,
            emit: (e) => this.events.push(e),
        };
        this.fishingManager = new FishingManager(this.makeFishingHost());
        this.trapManager = new TrapManager(this.makeTrapHost());
        this.flightManager = new FlightManager(this.makeFlightHost());
        this.gatherManager = new GatherManager(this.makeGatherHost());
        this.weather =
            data.weather && !this.interior
                ? new WeatherSystem(data.weather, data.zones.zones, new Rng((opts.seed ?? data.loadTest.seed) ^ 0x7e47))
                : null;
        if (opts.zones && opts.encounter !== false) {
            this.population = new ZonePopulation(
                this.zoneMap,
                {
                    rng: this.rng,
                    walkable: (p) => this.grid.walkable(p),
                    spawnBlocked: (p) => insideStreet(p.x, p.y) || insideLot(p.x, p.y),
                    // LOBO-01: los monstruos de zona nacen lejos de los caminos (`pathClearance` en zones.json).
                    ...(z.paths ? { pathDistance: (p: Vec2) => pathEdgeDistance(z.paths!, p.x, p.y) } : {}),
                    ...(z.shared ? { active: (p: Vec2) => z.shared!.isActive(p.x, p.y) } : {}),
                    playerPos: (near) => this.nearestPlayerPos(near),
                    levelRange: (archetype) => this.levelRangeOf(archetype),
                    spawn: (archetype, pos, level, zoneId) => this.spawnEnemy(archetype, pos, level, zoneId).id,
                    isAlive: (id) => {
                        const e = this.enemies.get(id);
                        return e !== undefined && e.state !== 'dead';
                    },
                    isEngaged: (id) => {
                        const e = this.enemies.get(id);
                        return e !== undefined && e.state !== 'dead' && e.state !== 'idle';
                    },
                    wake: (id) => {
                        const e = this.enemies.get(id);
                        if (e && e.state === 'idle' && !e.returning && this.someoneToFight()) {
                            e.state = 'acquire';
                            e.stateTime = 0;
                        }
                    },
                    despawn: (id) => {
                        this.enemies.remove(id);
                        this.enemyActors.delete(id);
                    },
                    isNight: () => this.night,
                },
                z.width,
                z.depth,
                z.originX ?? 0,
                z.originY ?? 0,
            );
            this.population.populate();
            if (opts.bossLairs ?? COMEJENAL_MAYOR_LAIR.encendido) this.bossLair = COMEJENAL_MAYOR_LAIR;
        } else if (opts.encounter !== false) {
            for (const s of data.encounter.spawns) {
                const p = this.grid.walkable(s) ? { x: s.x, y: s.y } : this.grid.center(this.grid.nearestWalkable(s));
                this.spawnEnemy(s.archetype, p);
            }
        }
        this.syncPets();
        // HZ-04b: cargar reacciones elementales.
        const { byPair } = loadReactions();
        this.reactionByPair = byPair;
        this.reactionTracker = new ElementalMarkTracker();
        World.liveInstanceCountValue++;
    }

    dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.walls.clear();
        World.liveInstanceCountValue--;
    }

    /** MUN-PERSIST-01: vuelve a usar un mundo que se dejó al entrar en un interior. */
    reopen(): void {
        if (this.disposed) {
            this.disposed = false;
            World.liveInstanceCountValue++;
        }
        // El personaje es el mismo objeto: vuelve a apuntar a su cuerpo de este mundo.
        this.character.id = this.player.id;
        this.character.body = this.player;
    }

    /**
     * MUN-PERSIST-01 (creador, 2026-12-13): el mundo sigue sin el jugador mientras está en un
     * interior. Corren los relojes de reaparición (grupos de enemigos, recursos, cardúmenes),
     * los cadáveres desaparecen y el botín envejece; nadie se mueve ni pelea. Pasos de 1 s,
     * con un tope de `ELAPSE_AWAY_MAX_SECONDS`: pasado ese tiempo todo ya habría vuelto.
     */
    elapseAway(seconds: number): void {
        let left = Math.min(Math.max(0, seconds), ELAPSE_AWAY_MAX_SECONDS);
        const day = this.data.lighting.dayLengthSeconds;
        const life = this.content.rules.lootLifetime;
        while (left > 0) {
            const dt = Math.min(1, left);
            left -= dt;
            this.timeOfDay = (this.timeOfDay + (dt * this.timeScale) / day) % 1;
            for (const e of this.enemies.list) if (e.state === 'dead') e.stateTime += dt;
            if (this.population) {
                this.removeCorpses();
                this.population.tick(dt);
            }
            this.gatherField?.tick(dt);
            this.shoals?.tick(dt);
            for (let i = this.loot.length - 1; i >= 0; i--) {
                const l = this.loot[i]!;
                l.age += dt;
                if (l.age >= life) this.loot.splice(i, 1);
            }
            this.time += dt;
        }
    }

    /**
     * Sitio pisable para `at`. Si su página del mapa aún no está cargada se confía en el sitio
     * pedido: buscar la celda libre más cercana lo llevaría al borde de una página vecina.
     */
    private settle(at: Vec2): Vec2 {
        if (this.grid.walkable(at)) return copy(at);
        const shared = this.interior ? undefined : this.data.zone.shared;
        if (shared && !shared.isActive(at.x, at.y)) return copy(at);
        const cell = this.grid.nearestWalkable(at);
        return cell < 0 ? copy(at) : this.grid.center(cell);
    }

    /** MUN-PERSIST-01: el jugador reaparece en `at` (salida de un interior), sin órdenes pendientes. */
    placePlayer(at: Vec2): void {
        const p = this.player;
        const to = this.settle(at);
        p.pos = copy(to);
        p.prevPos = copy(to);
        p.path = [];
        p.moveTarget = null;
        p.attackTarget = null;
        p.pickupTarget = null;
        this.talkTarget = null;
        this.pendingCast = null;
    }

    // ─── GRP-01: participantes del bando del jugador ─────────────────────────

    /**
     * Mete un compañero en este mundo (solo con `WorldOptions.lab.companions`). Usa las mismas
     * reglas que el jugador: su barra, sus estadísticas, su vida y su recurso. Devuelve su id.
     */
    addCompanion(ch: Character, at: Vec2): number {
        if (!this.lab.companions) throw new Error('addCompanion: solo en el laboratorio (WorldOptions.lab.companions)');
        if (this.slots.length >= MAX_PARTICIPANTS) throw new Error(`addCompanion: máximo ${MAX_PARTICIPANTS} participantes`);
        return this.seat(ch, at);
    }

    private seat(ch: Character, at: Vec2): number {
        if (this.slots.some((s) => s.character === ch)) throw new Error('ese personaje ya está en el mundo');
        ch.statuses.clear();
        ch.restore();
        const cell = this.grid.walkable(at) ? -2 : this.grid.nearestWalkable(at);
        const start = cell < 0 ? copy(at) : this.grid.center(cell);
        const body = makePlayerBody(ch, this.nextId++, start, this.data.zone.playerRadius, this.data.player.basicAttack.charges);
        ch.id = body.id;
        ch.body = body;
        this.slots.push(makeSlot(body, ch));
        this.refreshTargetRefs();
        return body.id;
    }

    /** SRV-01: entra un jugador a un mapa compartido. Devuelve su id, o null si no cabe nadie más. */
    joinPlayer(ch: Character, at: Vec2, party: string | null = null): number | null {
        const sp = this.sharedPlay;
        if (!sp) throw new Error('joinPlayer: solo en un mapa compartido (WorldOptions.shared)');
        if (this.slots.length - 1 >= sp.options.maxPlayers) return null;
        const id = this.seat(ch, at);
        this.slots[this.slots.length - 1]!.party = party;
        return id;
    }

    /** SRV-01: sale un jugador; con él se van sus mascotas, sus golpes en camino, sus zonas y sus trampas. */
    leavePlayer(id: number): Character | null {
        if (!this.sharedPlay) throw new Error('leavePlayer: solo en un mapa compartido (WorldOptions.shared)');
        if (this.active !== 0) throw new Error('leavePlayer: no se puede salir a mitad de un paso');
        const k = this.slots.findIndex((x) => x.player.id === id);
        if (k <= 0) return null;
        const slot = this.slots[k]!;
        const ch = slot.character;
        this.sharedPlay.forget(slot);
        const gone = (a: Actor): boolean => a === ch || (a instanceof Pet && this.petOwners.get(a) === slot);
        const drop = <T>(list: T[], out: (x: T) => boolean): void => {
            for (let i = list.length - 1; i >= 0; i--) if (out(list[i]!)) list.splice(i, 1);
        };
        drop(this.missiles, (m) => gone(m.target));
        drop(this.zones, (z) => gone(z.caster));
        drop(this.traps, (t) => gone(t.caster));
        drop(this.loot, (l) => l.ownerId === id);
        drop(this.pets, (pet) => gone(pet));
        this.rewinds.delete(ch);
        this.petWorlds.delete(slot);
        for (const e of this.enemies.list) if (e.targetId === id) e.targetId = null;
        this.slots.splice(k, 1);
        this.refreshTargetRefs();
        ch.body = null;
        return ch;
    }

    /** SRV-01: un caído vuelve entero en `at`, sin órdenes, estados ni pelea pendientes. */
    revivePlayer(id: number, at: Vec2): boolean {
        const slot = this.slots.find((x) => x.player.id === id);
        if (!this.sharedPlay || !slot || slot.player.alive) return false;
        this.sharedPlay.forget(slot);
        const to = this.settle(at);
        const p = slot.player;
        slot.character.statuses.clear();
        slot.character.restore();
        p.pos = to;
        p.prevPos = copy(to);
        p.alive = true;
        p.lastTarget = null;
        this.rewinds.delete(slot.character);
        return true;
    }

    /** SRV-02: grupo de un jugador: los del mismo grupo pueden entrar en las peleas de los otros. */
    setParty(id: number, party: string | null): void {
        const slot = this.slots.find((x) => x.player.id === id);
        if (slot) slot.party = party;
    }

    /** Ids de los participantes (el jugador primero; en un mapa compartido, solo quienes juegan). */
    participantIds(): number[] {
        const ids = this.slots.map((s) => s.player.id);
        return this.sharedPlay ? ids.slice(1) : ids;
    }

    /** Jugador vivo más cercano a `near` (el único, en una partida normal). */
    private nearestPlayerPos(near: Vec2): Vec2 {
        if (!this.sharedPlay) return this.player.pos;
        let best: Vec2 = { x: Infinity, y: Infinity };
        let bd = Infinity;
        for (const s of this.slots) {
            if (!s.player.alive) continue;
            const d = distSq(s.player.pos, near);
            if (d < bd) {
                bd = d;
                best = s.player.pos;
            }
        }
        return best;
    }

    /** ¿Hay alguien vivo con quien pelear? */
    private someoneToFight(): boolean {
        if (this.sharedPlay) return this.slots.some((s) => s.player.alive);
        const s = this.slots[0]!;
        return s.player.alive && !s.character.spectral.active;
    }

    /** Participante al que pertenece un actor: él mismo o el dueño de esa mascota. */
    private ownerOf(a: Actor): PlayerSlot | null {
        if (a instanceof Pet) return this.petOwners.get(a) ?? null;
        return this.slots.find((s) => s.character === a) ?? null;
    }

    /** `fn` listo para más tarde, como el participante activo de ahora; si ya salió, no hace nada. */
    private later(fn: () => void): () => void {
        if (this.active === 0) return fn;
        const slot = this.slots[this.active]!;
        return () => this.runAs(slot, fn);
    }

    private runAs(slot: PlayerSlot, fn: () => void): void {
        const k = this.slots.indexOf(slot);
        if (k >= 0) this.inSlot(k, fn);
    }

    private makeSharedHost(): SharedHost {
        const w = this;
        return {
            slots: w.slots,
            enemies: w.enemies,
            get content() {
                return w.content;
            },
            rng: w.rng,
            enemyActor: (e) => w.enemyActor(e),
            packOf: (id) => w.population?.groupOf(id) ?? [],
            ownerOf: (a) => w.ownerOf(a),
            runAs: (slot, fn) => w.runAs(slot, fn),
            emit: (e) => w.events.push(e),
            groupInfo: (e, level, near) => w.combatGroupInfo(e, level, near),
            rollDrop: (e, a, discovery) => w.rollDrop(a, discovery),
            rollZoneDrop: (e, slot) =>
                e.zoneId ? rollZoneDrops(w.rng, w.zoneMap.get(e.zoneId), slot.character.dropStreaks) : [],
            dropFor: (slot, at, item, gold) => {
                w.runAs(slot, () => {
                    w.dropLoot(at, item, gold).ownerId = slot.player.id;
                });
            },
        };
    }

    /** Cuerpo y personaje de un participante, o undefined. */
    participant(id: number): { player: Player; character: Character } | undefined {
        const s = this.slots.find((x) => x.player.id === id);
        return s ? { player: s.player, character: s.character } : undefined;
    }

    /**
     * Ejecuta `fn` como el participante `id`: dentro, `player`, `character` y las órdenes
     * (`commandMove`, `commandCast`, `commandAttack`…) son las suyas. Así un bot maneja a su
     * compañero con las mismas órdenes que el ratón y el teclado.
     */
    as<T>(id: number, fn: () => T): T {
        const k = this.slots.findIndex((x) => x.player.id === id);
        if (k < 0) throw new Error(`as: no hay participante ${id}`);
        return this.inSlot(k, fn);
    }

    private inSlot<T>(k: number, fn: () => T): T {
        const prev = this.active;
        this.active = k;
        const list = this.events;
        const from = list.length;
        try {
            return fn();
        } finally {
            this.active = prev;
            // SRV-01: lo que pase mientras tanto es suyo, salvo lo que ya tenga dueño.
            if (k > 0) {
                const id = this.slots[k]!.player.id;
                for (let i = from; i < list.length; i++) list[i]!.actor ??= id;
            }
        }
    }

    /** Plaza de un actor si es un participante (no una mascota ni un enemigo). */
    private slotIndexOf(a: Actor): number {
        if (this.slots.length === 1) return a === this.slots[0]!.character ? 0 : -1;
        return this.slots.findIndex((x) => x.character === a);
    }

    /** Con compañeros, lo que ven los enemigos de cada participante; sin ellos, null (como antes). */
    private refreshTargetRefs(): void {
        if (this.slots.length <= 1) {
            this.targetRefs = null;
            return;
        }
        const main = this.enemyCtx.player;
        this.targetRefs = this.slots.map((sl, k) => {
            if (k === 0) return main;
            const ch = sl.character;
            return {
                get id() {
                    return ch.id;
                },
                get pos() {
                    return sl.player.pos;
                },
                radius: sl.player.radius,
                get alive() {
                    return sl.player.alive && ch.alive && !ch.spectral.active;
                },
                get health() {
                    return sl.player.health;
                },
                get maxHealth() {
                    return sl.player.maxHealth;
                },
                get level() {
                    return ch.level;
                },
            };
        });
    }

    /** Recoge los sucesos acumulados desde la última llamada. */
    drainEvents(): GameEvent[] {
        const out = this.events;
        this.events = [];
        this.encounterCursor = 0;
        return out;
    }

    /** Mercaderes y PNJ dentro de la zona, en la celda libre más cercana a su sitio. */
    private placeNpcs(): void {
        if (this.interior) return;
        this.npcs.length = 0;
        const z = this.data.zone;
        const place = (npcId: string, merchantId: string | null, at: Vec2): void => {
            const ox = z.originX ?? 0;
            const oy = z.originY ?? 0;
            if (at.x < ox || at.y < oy || at.x > ox + z.width || at.y > oy + z.depth) return;
            this.npcs.push({ npcId, merchantId, pos: this.settle(at) });
        };
        // Los mercaderes de pruebas (`devOnly`) no salen solos: solo `main.ts` los pone en desarrollo
        // con `placeDevNpc` (antes salían también en la versión empaquetada, y dos veces en desarrollo).
        // CLA-CRIPTA2: los de la cripta (`crypt`) los pone la escena de la cripta en cada piso.
        for (const m of Object.values(this.content.merchants))
            if (!m.devOnly && !m.crypt) place(m.id, m.id, m.position);
        for (const n of Object.values(this.content.npcs))
            if (n.merchantId === null && !n.crypt) place(n.id, null, this.npcAt.get(n.id) ?? n.position);
    }

    /**
     * CLA-CRIPTA2: coloca un PNJ en un interior (la cripta), en la celda libre más cercana a `at`.
     * Fuera de un interior no hace nada. Devuelve dónde quedó, o null.
     */
    placeInteriorNpc(npcId: string, merchantId: string | null, at: Vec2): Vec2 | null {
        if (!this.interior) return null;
        const cell = this.grid.walkable(at) ? -2 : this.grid.nearestWalkable(at);
        if (cell === -1) return null;
        const pos = cell < 0 ? copy(at) : this.grid.center(cell);
        this.npcs.push({ npcId, merchantId, pos });
        return pos;
    }

    /**
     * Coloca un PNJ adicional (por ejemplo, un mercader de pruebas).
     * Solo lo usa `main.ts` cuando `import.meta.env.DEV` es true.
     */
    placeDevNpc(npcId: string, merchantId: string | null, at: Vec2): void {
        if (this.interior) return;
        const z = this.data.zone;
        const ox = z.originX ?? 0;
        const oy = z.originY ?? 0;
        if (at.x < ox || at.y < oy || at.x > ox + z.width || at.y > oy + z.depth) return;
        const cell = this.grid.walkable(at) ? -2 : this.grid.nearestWalkable(at);
        this.npcs.push({ npcId, merchantId, pos: cell < 0 ? copy(at) : this.grid.center(cell) });
    }

    /**
     * Modo edición: `npcs.json`, `merchants.json`, `professions.json`, `death.json` o
     * `fishing.json` cambiaron. El contenido (`data.rpg`, el mismo objeto) ya se
     * reemplazó EN SITIO desde fuera: aquí se rehacen los campos vivos — PNJ en
     * pantalla, bancos de peces, recursos — y el personaje vuelve a leer la
     * semántica que dependía de los datos (estadísticas, oficios, espectro).
     */
    applyRpgContent(): void {
        this.character.applyContent();
        this.placeNpcs();
        const z = this.data.zone;
        if (!this.interior) this.fishingSpots = this.content.fishing.spots;
        const shoalRules = this.content.fishing.rules.shoals;
        this.shoals =
            shoalRules && !this.interior
                ? new ShoalField(Object.values(this.fishingSpots), shoalRules, this.seed)
                : null;
        const jobs = this.content.professions;
        this.gatherField =
            !this.interior && jobs.groves.length > 0
                ? new GatherField(
                      jobs.groves,
                      jobs.nodes,
                      (p) =>
                          this.grid.walkable(p) &&
                          (!z.paths || pathEdgeDistance(z.paths, p.x, p.y) > GATHER_PATH_CLEARANCE),
                      this.seed,
                  )
                : null;
    }

    /** Modo edición: la zona `zoneId` ya no existe; sus monstruos quietos se retiran. */
    despawnZoneMonsters(zoneId: string): void {
        for (const e of [...this.enemies.list]) {
            if (e.zoneId !== zoneId || e.state === 'dead') continue;
            if (e.state === 'idle' && !e.returning) {
                this.enemies.remove(e.id);
                this.enemyActors.delete(e.id);
            }
            // Los que pelean se quedan: retirarlos en mitad de la pelea se vería raro.
        }
    }

    /** Modo edición: `zones.json` cambió. Se rehacen el mapa, la población y el clima. */
    applyZones(zones: ZonesDef): void {
        this.data.zones = zones;
        this.zoneMap.def = zones;
        this.population?.rebuild();
        // El clima tenía las zonas viejas en sus estados; se reconstruye con la misma
        // semilla para que el reloj no se descoloque (los tiempos de cambio se reinician).
        if (this.weather)
            this.weather = new WeatherSystem(this.data.weather!, zones.zones, new Rng(this.seed ^ 0x7e47));
    }

    /** Rango de niveles propio de un arquetipo (F20), o null sin `archetypeLevels` en los datos. */
    levelRangeOf(archetype: string): LevelRange | null {
        const al = this.data.zones.archetypeLevels;
        return al ? levelRangeOf(al, archetype, this.enemies.baseLevel(archetype)) : null;
    }

    /** Pone un enemigo a mano (tests y depuración). `level` null = su nivel base. `guardian` = guardián de piso. */
    spawnEnemy(archetype: string, pos: Vec2, level: number | null = null, zoneId: string | null = null, guardian = false): Enemy {
        const e = this.enemies.spawn(this.nextId++, archetype, pos, null, level, zoneId, guardian);
        if (archetype === COMEJENAL_MAYOR_BOSS.id) {
            this.bossStates.set(e.id, createBossState(false));
            e.bossPhaseIndex = 0;
        }
        this.enemyActor(e);
        return e;
    }

    /** Actor RPG de un enemigo (se crea al primer uso: también los esbirros invocados). */
    enemyActor(e: Enemy): EnemyActor {
        let a = this.enemyActors.get(e.id);
        if (!a) {
            const base = this.enemies.baseLevel(e.def.id);
            const sc = this.data.zones.scaling;
            const scale =
                e.level === base
                    ? null
                    : { stats: levelStatBlock(e.level, base, sc), ...rewardScale(e.level, base, sc) };
            a = new EnemyActor(
                this.content,
                e,
                (amount) => this.enemies.damage(e, amount, (ev) => this.events.push(ev)),
                scale,
            );
            this.enemyActors.set(e.id, a);
        }
        return a;
    }

    /** Nivel de un actor para la diferencia de nivel (las mascotas usan el de su dueño), o null. */
    private levelOf(a: Actor): number | null {
        if (a === this.character) return this.character.level;
        if (a instanceof EnemyActor) return a.level;
        if (a instanceof Pet) return (this.petOwners.get(a) ?? this.slots[0]!).character.level;
        const k = this.slotIndexOf(a);
        if (k >= 0) return this.slots[k]!.character.level;
        return null;
    }

    /** Daño × diferencia de nivel (con topes de `data/zones.json`). */
    private levelScaled(amount: number, source: Actor, target: Actor): number {
        const ls = this.levelOf(source);
        const lt = this.levelOf(target);
        if (ls === null || lt === null || ls === lt) return amount;
        return Math.max(1, Math.floor(amount * levelDiffMultiplier(ls, lt, this.data.zones.levelDifference)));
    }

    /** ¿Es de noche? (según `data/weather.json`; sin él, nunca). */
    get night(): boolean {
        return this.data.weather ? isNight(this.data.weather, this.timeOfDay) : false;
    }

    /** Zona del jugador para el tiempo (la simulación vive alrededor de él). */
    weatherZone(): string | null {
        return this.weather ? (this.zoneMap.zoneAt(this.player.pos)?.id ?? null) : null;
    }

    /** Daño × tiempo de la zona (lluvia debilita el fuego, el solazo lo refuerza). Va tras la tubería de daño. */
    private weatherScaled(amount: number, element: Element, at: Vec2): number {
        if (!this.weather) return amount;
        // Con varios jugadores repartidos por el mapa cuenta el tiempo de donde cae el golpe.
        const zone = this.sharedPlay ? (this.zoneMap.zoneAt(at)?.id ?? null) : this.weatherZone();
        const k = this.weather.damageMultiplier(zone, element);
        return k === 1 ? amount : Math.max(1, Math.floor(amount * k));
    }

    /** Slice 06: enemigos que pide una misión, repartidos en un círculo alrededor de `at`. */
    /** `levelMax` (REB-14): tope de nivel de los de la misión; el nivel de la zona manda por debajo. */
    spawnQuestEnemies(archetype: string, count: number, at: Vec2, radius: number, levelMax?: number): void {
        if (!this.data.enemies.archetypes[archetype] || this.interior) return;
        const z = this.data.zone;
        for (let i = 0; i < count; i++) {
            const a = this.rng.range(0, Math.PI * 2);
            const r = radius * Math.sqrt(this.rng.next());
            const p = {
                x: clamp(at.x + Math.cos(a) * r, z.originX ?? 0, (z.originX ?? 0) + z.width),
                y: clamp(at.y + Math.sin(a) * r, z.originY ?? 0, (z.originY ?? 0) + z.depth),
            };
            const cell = this.grid.walkable(p) ? -2 : this.grid.nearestWalkable(p);
            if (cell === -1) continue;
            const spot = cell === -2 ? p : this.grid.center(cell);
            // En el mundo por zonas, los de la misión salen con el nivel de la zona en la que caen.
            const zone = this.population ? this.zoneMap.zoneAt(spot) : null;
            const rolled = zone && !zone.safe ? rollLevel(this.rng, zone, 0, spot, this.levelRangeOf(archetype)) : null;
            const level = rolled !== null && levelMax !== undefined ? Math.min(rolled, levelMax) : rolled;
            this.spawnEnemy(archetype, spot, level);
        }
    }

    /** Punto caminable aleatorio a más de `minDist` del jugador. */
    randomSpawnPoint(minDist: number): Vec2 {
        const z = this.data.zone;
        for (let tries = 0; tries < 200; tries++) {
            const ox = z.originX ?? 0;
            const oy = z.originY ?? 0;
            const p = { x: this.rng.range(ox, ox + z.width), y: this.rng.range(oy, oy + z.depth) };
            if (this.grid.walkable(p) && dist(p, this.player.pos) >= minDist) return p;
        }
        return this.grid.center(this.grid.nearestWalkable(this.player.pos));
    }

    /** Prueba de carga: sustituye los perseguidores por `n` nuevos. */
    spawnChasers(n: number): void {
        this.chasers.clear();
        for (let i = 0; i < n; i++) {
            this.chasers.spawn(
                this.nextId++,
                this.randomSpawnPoint(this.data.loadTest.minSpawnDistance),
                i / Math.max(1, n),
            );
        }
    }

    // ─── Órdenes del jugador ─────────────────────────────────────────────────

    /**
     * Orden del jugador: caminar hacia un punto del suelo. Si no es caminable,
     * va al punto alcanzable más cercano. Gira hacia el destino en el mismo tick.
     */
    commandMove(target: Vec2): void {
        // CLA-NPC-01: con un diálogo abierto el jugador se queda quieto y no acepta órdenes de andar.
        if (this.dialogueNpc !== null) return;
        this.pendingCast = null;
        // En vuelo, el clic también vale (creador, 2026-11-07): vuela en línea recta hasta allí;
        // WASD manda sobre el clic y lo cancela.
        if (this.player.flight) {
            this.flightManager.click(target);
            return;
        }
        const p = this.player;
        if (!p.alive) return;
        const t = this.clampMoveTarget(target);
        // Una orden redundante no cancela acciones ni reemplaza una ruta válida.
        if (distSq(p.pos, t) < MOVE_COMMAND_TOLERANCE ** 2) return;
        this.talkTarget = null;
        this.stopFishing();
        p.attackTarget = null;
        p.pickupTarget = null;
        // Combate v2: un hechizo con `castWhileMoving` se sigue cargando mientras se anda.
        if (p.casting && !this.casting.spell(p.casting.ability).def?.castWhileMoving) p.casting = null;
        this.walkTo(t);
    }

    private clampMoveTarget(target: Vec2): Vec2 {
        const z = this.data.zone;
        const ox = z.originX ?? 0;
        const oy = z.originY ?? 0;
        return { x: clamp(target.x, ox, ox + z.width), y: clamp(target.y, oy, oy + z.depth) };
    }

    private walkTo(target: Vec2): void {
        const p = this.player;
        const t = this.clampMoveTarget(target);
        if (distSq(p.pos, t) < MOVE_COMMAND_TOLERANCE ** 2) return;
        p.path = this.pathfinder.findPath(p.pos, t);
        const first = p.path[0];
        if (first) p.facing = Math.atan2(first.y - p.pos.y, first.x - p.pos.x);
        p.moveTarget = p.path.length > 0 ? copy(p.path[p.path.length - 1]!) : null;
    }

    /** Clic sobre un enemigo: ataque básico con el arma, acercándose primero si hace falta. */
    commandAttack(enemyId: number): void {
        if (this.dialogueNpc !== null) return;
        this.pendingCast = null;
        // En vuelo se mueve con WASD y no se pelea.
        if (this.player.flight) return;
        if (this.character.spectral.active) return;
        const p = this.player;
        const e = this.enemies.get(enemyId);
        if (!p.alive || !e || e.state === 'dead' || e.hidden) return;
        if (this.sharedPlay && !this.sharedPlay.fights.allowed(p.id, enemyId)) return;
        if (p.casting) return;
        p.attackTarget = enemyId;
        p.lastTarget = enemyId;
        p.pickupTarget = null;
        this.talkTarget = null;
        this.stopFishing();
        this.attackRepath = 0;
    }

    /** Mercaderes y PNJ presentes en esta zona. */
    readonly npcs: Npc[] = [];
    /** PN1-06: PNJ que no están donde dicen los datos (Nena, en el muelle donde atracó la lancha). */
    readonly npcAt = new Map<string, Vec2>();
    /** ARQ-02: hablar, recoger y diálogo, en `sim/interaction.ts`. */
    private readonly interaction = new Interaction(this.makeInteractionHost());

    /** PNJ al que va a hablar (clic). */
    get talkTarget(): string | null {
        return this.interaction.talkTarget;
    }
    set talkTarget(id: string | null) {
        this.interaction.talkTarget = id;
    }

    /**
     * CLA-NPC-01: PNJ con el que hay un diálogo abierto (lo fija la interfaz con `setDialogue`).
     * Mientras no es null, el jugador no anda, no ataca ni recoge.
     */
    get dialogueNpc(): string | null {
        return this.interaction.dialogueNpc;
    }

    /**
     * CLA-NPC-01: el jugador está en combate si algún enemigo vivo y visible lo persigue,
     * le avisa o le pega (cualquier estado que no sea reposo, y sin estar volviendo a casa).
     */
    get inCombat(): boolean {
        if (!this.player.alive) return false;
        for (const e of this.enemies.list) {
            if (e.state === 'idle' || e.state === 'dead' || e.returning || e.hidden) continue;
            return true;
        }
        return false;
    }

    /** CLA-NPC-01: abre (id) o cierra (null) el diálogo; al abrirlo, el jugador se detiene. */
    setDialogue(npcId: string | null): void {
        this.interaction.setDialogue(npcId);
    }

    /**
     * Clic sobre un PNJ: acercarse y, al llegar, hablarle (suceso de la sesión):
     * `talkNpc` si tiene diálogo; si es un mercader sin diálogo, `openMerchant`.
     * Devuelve por qué no se pudo (`combat`, `spectral`, `dialogue`, `none`) o null si va.
     */
    commandTalk(npcId: string): 'combat' | 'spectral' | 'dialogue' | 'none' | null {
        return this.interaction.commandTalk(npcId);
    }

    /** Clic sobre un botín: ir a por él y recogerlo. */
    commandPickup(lootId: number): void {
        this.interaction.commandPickup(lootId);
    }

    /** Adaptador de `World` al puerto de interacción (mismo patrón que `makeFishingHost`). */
    // ─── Hechizos: objetivos, lanzamiento, desplazamientos y vista previa ─────

    /** Adaptador único de `World` para los cuatro módulos; cada uno solo ve la interfaz que declara. */
    private readonly combatHost = this.makeCombatHost();
    private readonly targeting = new Targeting(this.combatHost);
    private readonly displacement = new Displacement(this.combatHost);
    private readonly casting = new Casting(this.combatHost, this.targeting);
    private readonly previewer = new SpellPreviewer(this.combatHost, this.casting, this.targeting, this.displacement);

    private makeCombatHost(): CastingHost & DisplacementHost & SpellPreviewHost {
        const w = this;
        return {
            get grid() {
                return w.grid;
            },
            get zone() {
                return w.data.zone;
            },
            get rng() {
                return w.rng;
            },
            get content() {
                return w.content;
            },
            get playerRules() {
                return w.data.player;
            },
            get damageRules() {
                return w.damageRules;
            },
            get player() {
                return w.player;
            },
            get character() {
                return w.character;
            },
            get slot() {
                return w.slots[w.active]!;
            },
            get active() {
                return w.active;
            },
            get slots() {
                return w.slots;
            },
            get pets() {
                return w.pets;
            },
            get enemies() {
                return w.enemies;
            },
            get walls() {
                return w.walls;
            },
            get approachToCast() {
                return w.approachToCast;
            },
            get selfBuffReach() {
                return w.selfBuffReach;
            },
            enemyActor: (e) => w.enemyActor(e),
            canFight: (e) => w.sharedPlay?.fights.allowed(w.player.id, e.id) ?? true,
            friendlyFireReaches: (a) => w.sharedPlay?.sameTeam(w.player.id, a) ?? true,
            bodyOf: (a) => w.bodyOf(a),
            radiusOf: (a) => w.radiusOf(a),
            isImmune: (a) => w.isImmune(a),
            levelScaled: (amount, source, target) => w.levelScaled(amount, source, target),
            emit: (e) => w.events.push(e),
            walkTo: (to) => w.walkTo(to),
            stopFishing: () => w.stopFishing(),
            trapSpot: (team, at, minSpacing) => w.trapSpot(team, at, minSpacing),
            context: (caster, tag, aim, dir, critChance, critBonus, from, critRollFor) =>
                w.context(caster, tag, aim, dir, critChance, critBonus, from, critRollFor),
            strike: (source, target, hit, tag) => w.strike(source, target, hit, tag),
            knockback: (t, from, distance) => w.displacement.knockback(t, from, distance),
            deliverSingle: (caster, target, speed, reflectable, apply, ability) =>
                w.deliverSingle(caster, target, speed, reflectable, apply, ability),
            schedule: (delay, run) => {
                w.pending.push({ remaining: delay, run: w.later(run) });
            },
        };
    }

    /** Hechizo compilado con el rango que conoce el personaje (o el básico del arma). */
    spell(id: string): CompiledSpell {
        return this.casting.spell(id);
    }

    /** Ataque básico del arma equipada (o sin arma). */
    basicAttack(): CompiledSpell {
        return this.casting.basicAttack();
    }

    /** Resumen del hechizo para el HUD y el render. */
    ability(id: string): AbilityDef {
        return this.casting.ability(id);
    }

    /** Etiqueta legible de una fuente de daño (hechizo, estado, mascota…). */
    labelOf(source: string): string {
        return this.casting.labelOf(source);
    }

    /** Enfriamiento con la reducción del personaje. */
    cooldownOf(s: CompiledSpell): number {
        return this.casting.cooldownOf(s);
    }

    /** ¿Está el objetivo al alcance (distancia)? No incluye línea de visión. */
    inRange(s: CompiledSpell, targetId: number | null, aim?: Vec2): boolean {
        return this.targeting.inRange(s, targetId, aim);
    }

    /** ¿Hay línea de visión desde el jugador hasta el objetivo del hechizo? */
    hasLineOfSight(s: CompiledSpell, targetId: number | null, aim?: Vec2): boolean {
        return this.targeting.hasLineOfSight(s, targetId, aim);
    }

    /** Objetivo de un hechizo con este apuntado (ver `Targeting.targetFor`). */
    targetFor(s: CompiledSpell, aim: Aim): number | null {
        return this.targeting.targetFor(s, aim);
    }

    /** Motivo por el que no se puede lanzar ahora mismo, o null. */
    checkCast(s: CompiledSpell, targetId: number | null, aim?: Vec2): CastBlock | null {
        return this.casting.checkCast(s, targetId, aim);
    }

    /** ¿Desplaza al lanzador? (lo que la desorientación impide). */
    movesCaster(s: CompiledSpell): boolean {
        return this.casting.movesCaster(s);
    }

    /** Comprobación al empezar a apuntar (ver `Casting.precheckCast`). */
    precheckCast(s: CompiledSpell): CastBlock | null {
        return this.casting.precheckCast(s);
    }

    /** Lanza el hechizo del hueco `index` (0..5) de la barra. */
    commandCastSlot(index: number, aim: Aim): CastBlock | null {
        return this.casting.commandCastSlot(index, aim);
    }

    /** Lanza un hechizo conocido hacia el apuntado (ver `Casting.commandCast`). */
    commandCast(spellId: string, aim: Aim): CastBlock | null {
        return this.casting.commandCast(spellId, aim);
    }

    /** Daño esperado de un hechizo contra un enemigo, o null si no hace daño directo. */
    previewDamage(spellId: string, targetId: number | null): (DamagePreview & { immune: boolean }) | null {
        return this.previewer.previewDamage(spellId, targetId);
    }

    /** Qué haría el hechizo si se lanzara ahora con este apuntado, sin tocar nada. */
    previewSpell(spellId: string, aim: Aim): SpellPreview {
        return this.previewer.previewSpell(spellId, aim);
    }

    private makeInteractionHost(): InteractionHost {
        const w = this;
        return {
            get player() {
                return w.player;
            },
            get character() {
                return w.character;
            },
            get npcs() {
                return w.npcs;
            },
            get loot() {
                return w.loot;
            },
            get inCombat() {
                return w.inCombat;
            },
            get pickupReach() {
                return w.content.rules.pickupReach;
            },
            hasDialogue: (npcId) => w.content.npcs[npcId] !== undefined,
            walkTo: (to) => w.walkTo(to),
            stopFishing: () => w.stopFishing(),
            cancelPendingCast: () => {
                w.pendingCast = null;
            },
            collect: (lootId) => {
                w.collect(lootId);
            },
        };
    }

    // ─── Efectos ─────────────────────────────────────────────────────────────

    private profile(a: Actor): AttackerProfile {
        return a;
    }

    /** Contexto de efectos para un lanzador (hechizos, estados, mascotas, consumibles). */
    context(
        caster: Actor,
        tag: string,
        aim: Vec2,
        dir: number,
        critChance = 0,
        critBonus = 0,
        from?: Vec2,
        critRollFor?: (target: Actor) => boolean | undefined,
    ): EffectContext {
        const w = this;
        const origin = copy(from ?? caster.pos);
        return {
            rng: this.rng,
            content: this.content,
            caster,
            tag,
            origin,
            aim,
            dir,
            critChance,
            critBonus,
            ...(critRollFor ? { critRollFor } : {}),
            damage: (t, h) => w.dealDamage(caster, t, h, tag),
            heal: (t, amount) => {
                const healed = t.heal(amount);
                if (healed > 0) {
                    w.events.push({ type: 'heal', targetId: t.id, amount: healed, source: tag });
                    w.sharedPlay?.creditHeal(caster, t, healed);
                }
            },
            restoreResource: (t, amount) => {
                if (t instanceof Character) t.resource = Math.min(t.maxResource, t.resource + amount);
            },
            applyStatus: (t, def, duration, shield, opts) => w.applyStatus(caster, t, def, duration, shield, opts),
            knockback: (t, from, distance) => w.displacement.knockback(t, from, distance),
            dash: (distance) => w.displacement.dash(caster, dir, distance),
            teleport: (maxDistance) => w.displacement.teleport(caster, aim, dir, maxDistance),
            blink: (maxDistance) => w.displacement.blink(caster, aim, maxDistance),
            swap: (t) => w.displacement.swap(caster, t),
            pull: (t, distance) => w.displacement.pull(caster, t, distance),
            recoil: (distance) => w.displacement.recoil(caster, aim, distance),
            wall: (spec) => w.displacement.raiseWall(origin, dir, spec),
            summon: (pet, count, duration) => w.summon(pet, count, duration),
            zone: (spec) =>
                w.addZone(caster, tag, aim, { ...spec, friendlyFire: w.content.spells[tag]?.friendlyFire ?? false }),
            trap: (spec) => void w.placeTrap(caster, tag, areaPoint(w.content, tag, origin, aim), spec),
            reveal: (radius, duration) => w.reveal(caster, areaPoint(w.content, tag, origin, aim), radius, duration),
        };
    }

    /** `SessionWorld`: consumibles usados desde el inventario durante la partida. */
    effectContext(tag: string): EffectContext {
        return this.context(this.character, tag, copy(this.player.pos), this.player.facing);
    }

    private dealDamage(source: Actor, target: Actor, hit: HitSpec, tag: string): void {
        this.strike(source, target, hit, tag);
    }

    /** Estado activo de `a` con esa mecánica (inmunidad, reenvío, contra), o undefined. */
    private statusWith(a: Actor, key: 'immune' | 'reflect' | 'counter'): ActiveStatusLike | undefined {
        return a.statuses.list.find((x) => x.def[key]);
    }

    isImmune(a: Actor): boolean {
        if (a instanceof Character && a.spectral.active) return true;
        // REB-18: el jefe con el nido cerrado no recibe daño mientras vivan sus guardianes.
        if (a instanceof EnemyActor) {
            const st = this.bossStates.get(a.id);
            if (st && bossIsImmune(COMEJENAL_MAYOR_BOSS, st)) return true;
        }
        return this.statusWith(a, 'immune') !== undefined;
    }

    /**
     * HZ-04b-defensa: Inmunidad selectiva — solo contra `ranged` (hechizos) o `melee` (ataques básicos).
     * `tag` es el id del hechizo o `basic` para ataques básicos. Sin `tag`, no filtra.
     */
    private isVsImmune(a: Actor, tag: string | null): boolean {
        for (const s of a.statuses.list) {
            if (s.def.vs && s.def.immune) {
                const isMelee = tag === 'basic';
                if (s.def.vs === 'melee' && isMelee) return true;
                if (s.def.vs === 'ranged' && !isMelee) return true;
            }
        }
        return false;
    }

    /**
     * Un golpe que conecta: invulnerabilidad e inmunidad lo anulan; si no, tirada,
     * diferencia de nivel, daño y, si el objetivo tiene contra y el golpe es
     * cuerpo a cuerpo, la devolución. `reflexive` = la propia contra (sin
     * estadísticas del atacante ni diferencia de nivel, y no se contraataca).
     * Devuelve el daño hecho (0 si se anuló).
     */
    private strike(source: Actor, target: Actor, hit: HitSpec, tag: string | null, reflexive = false): number {
        // El golpe se resuelve en la plaza de quien lo recibe: su evasión, su forma espectral y sus avisos.
        const seat = this.slotIndexOf(target);
        if (seat >= 0 && seat !== this.active) return this.inSlot(seat, () => this.strike(source, target, hit, tag, reflexive));
        // SRV-02: a un enemigo de la pelea de otros no se le toca.
        const foe = this.sharedPlay && target instanceof EnemyActor ? this.enemies.get(target.id) : undefined;
        if (foe && !this.sharedPlay!.engage(source, foe)) return 0;
        if (this.character.spectral.active && (source.team === 'player' || target === this.character)) return 0;
        if (!target.alive) return 0;
        const toPlayer = target === this.character;
        if (toPlayer && this.player.invulnerable > 0) {
            this.events.push({ type: 'avoided', sourceId: source.id });
            return 0;
        }
        if (this.isImmune(target)) {
            this.events.push({ type: 'immune', targetId: target.id, sourceId: source.id });
            if (toPlayer) this.events.push({ type: 'avoided', sourceId: source.id });
            return 0;
        }
        // HZ-04b-defensa: inmunidad selectiva (vs ranged/melee).
        if (this.isVsImmune(target, tag)) {
            this.events.push({ type: 'immune', targetId: target.id, sourceId: source.id });
            if (toPlayer) this.events.push({ type: 'avoided', sourceId: source.id });
            return 0;
        }
        const roll = resolveHit(this.rng, hit, reflexive ? null : this.profile(source), target.stats, this.damageRules);
        const scaled = reflexive ? roll.amount : this.levelScaled(roll.amount, source, target);
        const amount = this.weatherScaled(scaled, hit.element, target.pos);
        const event: Extract<GameEvent, { type: 'damage' }> = {
            type: 'damage',
            sourceId: source.id,
            targetId: target.id,
            amount,
            effectiveAmount: 0,
            crit: roll.crit,
            toPlayer,
            ability: tag,
        };
        this.events.push(event);
        event.effectiveAmount = target.takeDamage(amount);
        if (foe) this.sharedPlay!.creditDamage(source, foe, event.effectiveAmount);
        // HZ-04b-defensa: shareDamage — si el objetivo tiene share_damage activo, transfiere % al aliado.
        this.shareDamageToAlly(target, amount, source);
        if (!reflexive) this.counterHit(source, target, amount, hit.element);
        // HZ-04b: reacciones elementales (solo si activadas).
        if (this.devReactions && this.reactionTracker && this.reactionByPair && !reflexive) {
            const reaction = this.reactionTracker.apply(target.id, hit.element, this.reactionByPair);
            if (reaction && target.alive) {
                this.applyReaction(reaction, source, target);
            }
        }
        return amount;
    }

    /** HZ-04b-defensa: shareDamage — transfiere % del daño al aliado vinculado. */
    private shareDamageToAlly(target: Actor, amount: number, source: Actor): void {
        const share = target.statuses.get('share_damage');
        if (!share || !share.shareTarget || share.sharePercent <= 0) return;
        const shared = Math.round((amount * share.sharePercent) / 100);
        if (shared <= 0) return;
        // El shareTarget es el lanzador original (aliado). Buscamos el actor correspondiente.
        const ally = this.slots.find((s) => s.character === share.shareTarget)?.character;
        if (!ally || !ally.alive) return;
        const effectiveAmount = ally.takeDamage(shared);
        this.events.push({
            type: 'damage',
            sourceId: source.id,
            targetId: ally.id,
            amount: shared,
            effectiveAmount,
            crit: false,
            toPlayer: true,
            ability: 'share_damage',
        });
    }

    /** HZ-04b: aplica el efecto de una reacción elemental. */
    private applyReaction(reaction: ElementalReaction, source: Actor, target: Actor): void {
        switch (reaction.effect) {
            case 'status': {
                const def = this.content.statuses[reaction.statusId!];
                if (def) {
                    this.applyStatus(source, target, def, reaction.duration ?? def.duration);
                }
                break;
            }
            case 'stun': {
                // Stun = estado frozen con control root, duración corta.
                const def = this.content.statuses['frozen'];
                if (def) {
                    this.applyStatus(source, target, def, reaction.duration ?? 1);
                }
                break;
            }
            case 'bonusDamage': {
                // El daño extra ya se aplicó en el golpe actual; se emite el evento.
                this.events.push({
                    type: 'reaction',
                    reactionId: reaction.id,
                    targetId: target.id,
                    sourceId: source.id,
                });
                break;
            }
            case 'chain': {
                // Salta a enemigos cercanos.
                const enemies = this.enemies.list.filter((e) => e.state !== 'dead').map((e) => this.enemyActor(e));
                const jumped = chainTargets(
                    { type: 'chain' as const, jumps: reaction.jumps ?? 3, radius: reaction.radius ?? 5, onlyStatus: reaction.onlyStatus },
                    target.pos,
                    new Set([target.id]),
                    enemies,
                );
                for (const j of jumped) {
                    if (reaction.statusId) {
                        const def = this.content.statuses[reaction.statusId];
                        if (def) {
                            this.applyStatus(source, j, def, reaction.duration ?? def.duration);
                        }
                    }
                }
                this.events.push({
                    type: 'reaction',
                    reactionId: reaction.id,
                    targetId: target.id,
                    sourceId: source.id,
                });
                break;
            }
            case 'spread': {
                // Aplica el estado a todos los enemigos en el radio.
                const enemies = this.enemies.list.filter((e) => e.state !== 'dead').map((e) => this.enemyActor(e));
                for (const e of enemies) {
                    if (dist(e.pos, target.pos) <= (reaction.radius ?? 4) && e.alive) {
                        if (reaction.statusId) {
                            const def = this.content.statuses[reaction.statusId!];
                            if (def) {
                                this.applyStatus(source, e, def, MARK_DURATION);
                            }
                        }
                    }
                }
                this.events.push({
                    type: 'reaction',
                    reactionId: reaction.id,
                    targetId: target.id,
                    sourceId: source.id,
                });
                break;
            }
            case 'zone': {
                // Crea una zona temporal en el objetivo.
                this.events.push({
                    type: 'reaction',
                    reactionId: reaction.id,
                    targetId: target.id,
                    sourceId: source.id,
                });
                break;
            }
            case 'burst': {
                // Empuje a los enemigos cercanos.
                const enemies = this.enemies.list.filter((e) => e.state !== 'dead').map((e) => this.enemyActor(e));
                for (const e of enemies) {
                    if (dist(e.pos, target.pos) <= (reaction.radius ?? 3) && e.alive) {
                        this.displacement.knockback(e, target.pos, reaction.knockback ?? 2);
                    }
                }
                this.events.push({
                    type: 'reaction',
                    reactionId: reaction.id,
                    targetId: target.id,
                    sourceId: source.id,
                });
                break;
            }
        }
    }

    /** Contra: `percent` % del golpe vuelve a quien lo dio si estaba cuerpo a cuerpo. */
    private counterHit(source: Actor, target: Actor, amount: number, element: HitSpec['element']): void {
        if (source === target || !source.alive || !target.alive || amount <= 0) return;
        const st = this.statusWith(target, 'counter');
        if (!st?.def.counter) return;
        const edge = dist(source.pos, target.pos) - this.radiusOf(source) - this.radiusOf(target);
        if (edge > this.data.player.meleeReach) return;
        const back = Math.max(1, Math.floor((amount * st.def.counter.percent) / 100));
        this.events.push({ type: 'counter', targetId: target.id, sourceId: source.id });
        this.strike(
            target,
            source,
            { min: back, max: back, element, scaling: 0, critChance: 0, critBonus: 0 },
            `status:${st.def.id}`,
            true,
        );
    }

    private applyStatus(source: Actor, target: Actor, def: StatusDef, duration: number, shield?: number, opts?: { shareTarget?: unknown; sharePercent?: number }): void {
        const seat = this.slotIndexOf(target);
        if (seat >= 0 && seat !== this.active)
            return this.inSlot(seat, () => this.applyStatus(source, target, def, duration, shield, opts));
        if (this.sharedPlay && target instanceof EnemyActor) {
            const foe = this.enemies.get(target.id);
            if (foe && !this.sharedPlay.engage(source, foe)) return;
        }
        if (this.character.spectral.active && (source.team === 'player' || target === this.character)) return;
        if (!target.alive) return;
        // La inmunidad también para los perjuicios ajenos (no los propios).
        if (def.kind === 'debuff' && source !== target && this.isImmune(target)) {
            this.events.push({ type: 'immune', targetId: target.id, sourceId: source.id });
            return;
        }
        // Combate táctico: los controles se acortan con slowResist y se repiten cada vez menos.
        if (def.hinder) {
            duration = hinderDuration(
                duration,
                def.hinder.family,
                this.time,
                target.hinderLog,
                target.stats.get('slowResist'),
                this.content.tactics.hinder,
            );
            if (duration <= 1e-6) {
                this.events.push({ type: 'hinderResisted', targetId: target.id, statusId: def.id });
                return;
            }
        }
        target.statuses.apply(def, { duration, source, shield: shield ?? 0, shareTarget: opts?.shareTarget, sharePercent: opts?.sharePercent });
        if (def.rewind) {
            const b = this.bodyOf(target);
            if (b) this.rewinds.set(target, { statusId: def.id, pos: copy(b.pos), health: target.health });
        }
        this.events.push({ type: 'status', targetId: target.id, statusId: def.id });
    }

    /** Radio del cuerpo de un actor (para distancias entre bordes). */
    private radiusOf(a: Actor): number {
        if (a === this.character) return this.player.radius;
        if (a instanceof EnemyActor) return this.enemies.get(a.id)?.radius ?? 0.5;
        const k = this.slotIndexOf(a);
        if (k >= 0) return this.slots[k]!.player.radius;
        if (a instanceof Pet) return a.radius;
        return 0.5;
    }

    // ─── Proyectiles teledirigidos y reenvío (combate v2) ─────────────────────

    /**
     * Hechizo de un objetivo: vuela hacia él (teledirigido) o llega en el acto
     * sin proyectil. Si el objetivo tiene reenvío y el golpe se puede reenviar,
     * vuelve al lanzador (una sola vez: un reenvío no se reenvía).
     */
    private deliverSingle(
        caster: Actor,
        target: Actor,
        speed: number | null,
        reflectable: boolean,
        apply: (t: Actor) => void,
        ability: string | null,
    ): void {
        const land = (t: Actor, bounced: boolean): void => {
            if (!t.alive) return;
            if (reflectable && !bounced && t !== caster && caster.alive && this.statusWith(t, 'reflect')) {
                this.events.push({ type: 'reflect', fromId: t.id, toId: caster.id, ability: ability ?? '' });
                this.fly(t, caster, speed, () => land(caster, true), ability);
                return;
            }
            apply(t);
        };
        this.fly(caster, target, speed, () => land(target, false), ability);
    }

    /** Lanza un proyectil que persigue a `to`; sin velocidad, el golpe llega ya. */
    private fly(from: Actor, to: Actor, speed: number | null, onHit: () => void, ability: string | null): void {
        if (!speed) {
            onHit();
            return;
        }
        // Los del jugador ya los dibuja el render al lanzar; el resto se avisa.
        if (from !== this.slots[0]!.character)
            this.events.push({ type: 'homing', sourceId: from.id, targetId: to.id, ability, speed });
        this.missiles.push({ id: this.nextId++, pos: copy(from.pos), target: to, speed, onHit: this.later(onHit) });
    }

    private tickMissiles(dt: number): void {
        for (let i = this.missiles.length - 1; i >= 0; i--) {
            const m = this.missiles[i]!;
            if (!m.target.alive) {
                this.missiles.splice(i, 1);
                continue;
            }
            const to = m.target.pos;
            const d = dist(m.pos, to);
            const step = m.speed * dt;
            if (d - this.radiusOf(m.target) <= step) {
                this.missiles.splice(i, 1);
                m.onHit();
            } else {
                m.pos = { x: m.pos.x + ((to.x - m.pos.x) / d) * step, y: m.pos.y + ((to.y - m.pos.y) / d) * step };
            }
        }
    }

    /** Retroceso: al acabarse el estado, el actor vuelve a la posición y la vida que tenía. */
    private tickRewinds(): void {
        for (const [a, mark] of [...this.rewinds]) {
            if (!a.alive) {
                this.rewinds.delete(a);
                continue;
            }
            if (a.statuses.has(mark.statusId)) continue;
            this.rewinds.delete(a);
            const b = this.bodyOf(a);
            if (!b) continue;
            const from = copy(b.pos);
            this.displacement.place(a, b, mark.pos);
            a.health = Math.min(a.maxHealth, Math.max(a.health, mark.health));
            this.events.push({ type: 'rewind', targetId: a.id, from, to: copy(mark.pos) });
        }
    }

    private bodyOf(a: Actor): { pos: Vec2; path: Vec2[] } | null {
        if (a === this.character) return this.player;
        if (a instanceof EnemyActor) return this.enemies.get(a.id) ?? null;
        const k = this.slotIndexOf(a);
        if (k >= 0) return this.slots[k]!.player;
        if (a instanceof Pet) return a;
        return null;
    }

    private summon(def: PetDef, count: number, duration: number): void {
        for (let i = 0; i < count; i++) this.spawnPet(def, null, duration);
    }

    private addZone(caster: Actor, tag: string, at: Vec2, spec: ZoneSpec): void {
        this.zones.push({ ...spec, id: this.nextId++, pos: copy(at), remaining: spec.duration, timer: 0, caster, tag });
    }

    // ─── Trampas (combate táctico) ────────────────────────────────────────────

    /** El motor de trampas; `World` sólo delega los accesos y provee el puerto. */
    private readonly trapManager: TrapManager;

    /** Punto válido para una trampa de `team` (suelo pisable y lejos de las de su bando), o null. */
    trapSpot(team: Team, at: Vec2, minSpacing: number | null): Vec2 | null {
        return this.trapManager.spot(team, at, minSpacing);
    }

    /** Pone una trampa; si el lanzador ya tiene `maxActive`, desaparecen las más viejas. */
    placeTrap(caster: Actor, tag: string, at: Vec2, spec: TrapSpec): Trap | null {
        return this.trapManager.place(caster, tag, at, spec);
    }

    /** Trampa de un ataque enemigo: el daño y el estado del ataque, sobre quien la pise. */
    private placeEnemyTrap(src: Enemy, at: EnemyAttackDef, pos: Vec2): void {
        const tr = at.trap;
        if (!tr) return;
        const actor = this.enemyActor(src);
        let effects = this.enemyTrapEffects.get(at);
        if (!effects) {
            const defs: EffectDef[] = [];
            if (at.damageMax > 0)
                defs.push({
                    type: 'damage',
                    min: at.damageMin,
                    max: at.damageMax,
                    element: at.element ?? actor.info.element,
                    scaling: 0,
                });
            if (at.status)
                defs.push(
                    at.status.duration === null
                        ? { type: 'status', statusId: at.status.id }
                        : { type: 'status', statusId: at.status.id, duration: at.status.duration },
                );
            effects = defs.map((d) => createEffect(d, this.content));
            this.enemyTrapEffects.set(at, effects);
        }
        this.trapManager.place(actor, enemyTag(src, at) ?? `enemy:${src.def.id}`, pos, {
            radius: tr.radius,
            duration: tr.duration,
            maxActive: tr.maxActive,
            minSpacing: tr.minSpacing,
            effects,
            power: 1,
        });
    }

    /** Revela las trampas rivales a ≤ radius m de `at` durante `duration` s. */
    private reveal(caster: Actor, at: Vec2, radius: number, duration: number): void {
        this.trapManager.reveal(caster, at, radius, duration);
    }

    /** Trampas que ve un bando: las suyas siempre; las rivales sólo reveladas. */
    visibleTraps(viewer: Team = 'player'): TrapView[] {
        return this.trapManager.visible(viewer);
    }

    private tickTraps(dt: number): void {
        this.trapManager.tick(dt);
    }

    /** Adaptador de `World` al puerto de trampas (mismo patrón que `makeFishingHost`). */
    private makeTrapHost(): TrapHost {
        const w = this;
        return {
            get time() {
                return w.time;
            },
            get rules() {
                return w.content.tactics.traps;
            },
            walkable: (p) => w.grid.walkable(p),
            nextId: () => w.nextId++,
            pushEvent: (e) => w.events.push(e),
            effectContext: (caster, tag, at) => w.context(caster, tag, copy(at), 0, 0, 0, at),
            // El bando de la trampa busca su presa rival; el origen es la trampa.
            findVictim: (team, pos, radius, caster) => {
                const on = (p: Vec2, r: number): boolean => dist(p, pos) <= radius + r;
                if (team === 'player') {
                    for (const e of w.enemies.list)
                        if (e.state !== 'dead' && !e.hidden && on(e.pos, e.radius) && w.mayHurt(caster, e))
                            return w.enemyActor(e);
                    return null;
                }
                for (const s of w.slots)
                    if (s.player.alive && !s.character.spectral.active && on(s.player.pos, s.player.radius))
                        return s.character;
                for (const pet of w.pets) if (pet.alive && on(pet.pos, pet.radius)) return pet;
                return null;
            },
        };
    }

    // ─── Placaje y bloqueo (combate táctico) ─────────────────────────────────

    /** Aplica el estado del modo de placaje a quien se aleja deterministamente según Placaje vs Huida (V4). */
    private applyLock(mode: LockMode, source: Actor, target: Actor): void {
        const tackle = source.stats.get('tackle');
        const escape = target.stats.get('escape');
        const outcome = evaluateTackle(tackle, escape);
        if (outcome === 'free') return; // Si la huida es suficiente, escapa libremente sin castigo

        const id =
            mode === 'body'
                ? (this.content.tactics.lock.body.statusId ?? 'body_lock')
                : (this.content.tactics.lock.free.statusId ?? 'tackled');
        const def = id === null ? undefined : this.content.statuses[id];
        if (!def || !target.alive) return;
        const duration = outcome === 'locked' ? def.duration * 1.5 : def.duration;
        this.applyStatus(source, target, def, duration);
        this.events.push({ type: 'lock', mode, sourceId: source.id, targetId: target.id });
    }

    /**
     * Quien anda (`mover`, en `before` → `after`) junto a un rival pegado:
     * en modo cuerpo, si deja de estar pegado; en modo libre, al empezar a
     * alejarse (una vez por contacto, clave `key`).
     */
    private lockStep(
        mover: Actor,
        moverRadius: number,
        before: Vec2,
        after: Vec2,
        rival: Actor,
        rivalPos: Vec2,
        rivalRadius: number,
        key: string,
    ): void {
        const reach = this.content.tactics.lock.adjacentReach;
        if (edgeDistance(before, moverRadius, rivalPos, rivalRadius) > reach) return;
        if (this.lockMode === 'body') {
            if (edgeDistance(after, moverRadius, rivalPos, rivalRadius) > reach) this.applyLock('body', rival, mover);
            return;
        }
        if (this.tackles.has(key) || dist(after, rivalPos) <= dist(before, rivalPos) + 1e-6) return;
        this.tackles.add(key);
        this.applyLock('free', rival, mover);
    }

    /** Placaje de los enemigos que se separan andando del participante activo. */
    private enemyTackles(contacts: Map<Enemy, Vec2>): void {
        const p = this.player;
        for (const [e, before] of contacts) {
            if (e.state === 'dead' || (e.pos.x === before.x && e.pos.y === before.y)) continue;
            if (!this.mayHurt(this.character, e)) continue;
            this.lockStep(this.enemyActor(e), e.radius, before, e.pos, this.character, p.pos, p.radius, `e:${e.id}`);
        }
    }

    /**
     * GRP-01: dos participantes vivos no se quedan uno encima del otro: cada par que se solapa
     * se aparta a partes iguales, sin entrar en paredes (si un lado no puede, no se mueve).
     */
    private separateParticipants(): void {
        const live = this.slots.filter((s) => s.player.alive).map((s) => s.player);
        for (let i = 0; i < live.length; i++)
            for (let j = i + 1; j < live.length; j++) {
                const a = live[i]!;
                const b = live[j]!;
                const need = a.radius + b.radius;
                let dx = b.pos.x - a.pos.x;
                let dy = b.pos.y - a.pos.y;
                let d = Math.hypot(dx, dy);
                if (d >= need) continue;
                if (d < 1e-6) {
                    // Exactamente encima: se separan por el eje x (determinista).
                    dx = 1;
                    dy = 0;
                    d = 1;
                    const half = need / 2;
                    const na = slide(this.grid, a.pos, { x: a.pos.x - half, y: a.pos.y });
                    const nb = slide(this.grid, b.pos, { x: b.pos.x + half, y: b.pos.y });
                    a.pos = na;
                    b.pos = nb;
                    continue;
                }
                const push = (need - d) / 2;
                const ux = dx / d;
                const uy = dy / d;
                a.pos = slide(this.grid, a.pos, { x: a.pos.x - ux * push, y: a.pos.y - uy * push });
                b.pos = slide(this.grid, b.pos, { x: b.pos.x + ux * push, y: b.pos.y + uy * push });
            }
    }

    /** Olvida los contactos de placaje que ya se separaron. */
    private forgetTackles(): void {
        const reach = this.content.tactics.lock.adjacentReach;
        for (const key of this.tackles) {
            const e = this.enemies.get(Number(key.slice(2)));
            if (!e || e.state === 'dead' || e.hidden || !this.player.alive || edgeDistance(e.pos, e.radius, this.player.pos, this.player.radius) > reach)
                this.tackles.delete(key);
        }
    }

    /** Cuántos segundos sin avanzar antes de re-planificar (evita atascamiento). */
    private get stuckTime(): number {
        return this.slots[this.active]!.stuckTime;
    }
    private set stuckTime(v: number) {
        this.slots[this.active]!.stuckTime = v;
    }
    private readonly STUCK_THRESHOLD = 0.5;

    /** El jugador anda por su camino; usa slide contra la grid para no entrar en paredes.
     * Si no avanza durante STUCK_THRESHOLD segundos, re-planifica el path. */
    private walkPlayer(dt: number): void {
        const p = this.player;
        if (p.path.length === 0) { this.stuckTime = 0; return; }
        const before = copy(p.pos);
        // Paso 1: avanzar con slide contra la rejilla para no entrar en paredes.
        stepAlongPath(p, dt, 1, this.grid);
        if (this.character.spectral.active) return;
        // Paso 2: en modo cuerpo, el jugador no atraviesa enemigos.
        if (this.lockMode === 'body') {
            for (const e of this.enemies.list)
                if (e.state !== 'dead' && !e.hidden) p.pos = this.pushOut(p.pos, p.radius, e.pos, e.radius);
        }
        // Paso 3: si no avanzó, acumular tiempo de atascamiento y re-planificar.
        const moved = distSq(p.pos, before) > 1e-6;
        if (moved) {
            this.stuckTime = 0;
        } else if (p.path.length > 0) {
            this.stuckTime += dt;
            if (this.stuckTime >= this.STUCK_THRESHOLD) {
                this.stuckTime = 0;
                // Re-planificar desde la posición actual.
                if (p.moveTarget) {
                    p.path = this.pathfinder.findPath(p.pos, p.moveTarget);
                    const first = p.path[0];
                    if (first) p.facing = Math.atan2(first.y - p.pos.y, first.x - p.pos.x);
                }
            }
        }
        for (const e of this.enemies.list) {
            // Los enemigos de la pelea de otros no sujetan a quien pasa.
            if (e.state === 'dead' || !this.mayHurt(this.character, e)) continue;
            this.lockStep(this.character, p.radius, before, p.pos, this.enemyActor(e), e.pos, e.radius, `p:${e.id}`);
        }
    }

    /** `pos` fuera del cuerpo en `other` (deslizando por paredes); igual si no se tocan. */
    private pushOut(pos: Vec2, r: number, other: Vec2, or: number): Vec2 {
        const dx = pos.x - other.x;
        const dy = pos.y - other.y;
        const minD = r + or;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 < 1e-12) return pos;
        const d = Math.sqrt(d2);
        return slide(this.grid, pos, { x: other.x + (dx / d) * minD, y: other.y + (dy / d) * minD });
    }

    /** Enemigos pegados al jugador antes de que se muevan (para su placaje). */
    private enemyContacts(): Map<Enemy, Vec2> {
        const out = new Map<Enemy, Vec2>();
        if (this.character.spectral.active) return out;
        const p = this.player;
        if (!p.alive) return out;
        const reach = this.content.tactics.lock.adjacentReach;
        for (const e of this.enemies.list) {
            if (e.state !== 'dead' && !e.hidden && edgeDistance(e.pos, e.radius, p.pos, p.radius) <= reach)
                out.set(e, copy(e.pos));
        }
        return out;
    }

    /** SRV-02: ¿puede ese lanzador tocar a este enemigo? (siempre, fuera de un mapa compartido). */
    private mayHurt(caster: Actor, e: Enemy): boolean {
        const owner = this.sharedPlay ? this.ownerOf(caster) : null;
        return owner === null || this.sharedPlay!.fights.allowed(owner.player.id, e.id);
    }

    /** Mascotas y enemigos también ocupan sitio en el modo cuerpo: los enemigos no atraviesan mascotas y éstas se apartan del jugador. */
    private blockBodies(): void {
        for (const pet of this.pets) {
            if (!pet.alive) continue;
            const p = (this.petOwners.get(pet) ?? this.slots[0]!).player;
            for (const e of this.enemies.list)
                if (e.state !== 'dead' && !e.hidden) e.pos = this.pushOut(e.pos, e.radius, pet.pos, pet.radius);
            if (p.alive) pet.pos = this.pushOut(pet.pos, pet.radius, p.pos, p.radius);
        }
    }

    // ─── Golpes enemigos ─────────────────────────────────────────────────────

    private hitPlayer(src: Enemy, at: EnemyAttackDef, targetId?: number): void {
        const k = targetId === undefined ? 0 : this.slots.findIndex((x) => x.player.id === targetId);
        if (k < 0) return;
        this.inSlot(k, () => {
            if (!this.player.alive) return;
            this.enemyStrike(src, at, this.character);
        });
    }

    /** Golpe de un ataque enemigo contra `target` (el jugador, o el propio enemigo si se lo reenvían). */
    private enemyStrike(src: Enemy, at: EnemyAttackDef, target: Actor): void {
        // GRP-01: contra un compañero, se resuelve como si fuera el jugador (invulnerable, avisos…).
        const k = this.slotIndexOf(target);
        if (k > 0 && k !== this.active) return this.inSlot(k, () => this.enemyStrike(src, at, target));
        const actor = this.enemyActor(src);
        const hit: HitSpec = {
            min: at.damageMin,
            max: at.damageMax,
            element: at.element ?? actor.info.element,
            scaling: 0,
            critChance: at.critChance,
            critBonus: at.critBonus,
        };
        const dealt = this.strike(actor, target, hit, enemyTag(src, at));
        if (dealt > 0 && at.status && target.alive) {
            const def = this.content.statuses[at.status.id];
            if (def) this.applyStatus(actor, target, def, at.status.duration ?? def.duration);
        }
    }

    /** Flecha rastreadora y demás ataques enemigos teledirigidos (se pueden reenviar). */
    private launchHoming(src: Enemy, at: EnemyAttackDef, targetId?: number): void {
        const actor = this.enemyActor(src);
        const k = targetId === undefined ? 0 : this.slots.findIndex((x) => x.player.id === targetId);
        if (k < 0) return;
        this.deliverSingle(
            actor,
            this.slots[k]!.character,
            this.data.player.homingSpeed,
            true,
            (t) => this.enemyStrike(src, at, t),
            enemyTag(src, at),
        );
    }

    // ─── Botín ───────────────────────────────────────────────────────────────

    /** Deja un objeto (o monedas) en el suelo cerca de `at`. */
    dropLoot(at: Vec2, item: ItemInstance | null, gold = 0): GroundLoot {
        const s = this.content.rules.lootScatter;
        let pos = { x: at.x + this.rng.range(-s, s), y: at.y + this.rng.range(-s, s) };
        if (!this.grid.walkable(pos) || !this.grid.lineOfSight(at, pos))
            pos = this.grid.walkable(at) ? copy(at) : this.grid.center(this.grid.nearestWalkable(at));
        const l: GroundLoot = { id: this.nextId++, pos, item, gold, age: 0 };
        this.loot.push(l);
        this.events.push({ type: 'lootDrop', lootId: l.id });
        return l;
    }

    /** `SessionWorld`: lo que se tira del inventario cae junto al jugador. */
    dropToGround(inst: ItemInstance): void {
        this.dropLoot(this.player.pos, inst);
    }

    /** El duende toma el botín más cercano dentro de su radio y conserva su contenido. */
    private stealGroundLoot(enemy: Enemy, radius: number): boolean {
        let closest = -1;
        let distance = radius;
        for (let i = 0; i < this.loot.length; i++) {
            const loot = this.loot[i]!;
            if (!loot.item && loot.gold <= 0) continue;
            const d = dist(enemy.pos, loot.pos);
            if (d <= distance) {
                closest = i;
                distance = d;
            }
        }
        if (closest < 0) return false;
        const [loot] = this.loot.splice(closest, 1);
        if (!loot || (!loot.item && loot.gold <= 0)) return false;
        this.stolenLoot.set(enemy.id, { item: loot.item, gold: loot.gold });
        return true;
    }

    /** Apuntado actual (cursor); lo pone `main.ts` para que la barra lance desde la interfaz. */
    aimProvider: (() => Aim) | null = null;

    /**
     * Modos de lanzamiento (combate v2): lo pone `main.ts`. Recibe el hueco y el
     * hechizo al pulsar su tecla; true = la interfaz se queda apuntando (lanzará
     * ella al soltar o confirmar con `commandCastSlot`), false = lanzar ya.
     */
    slotGate: ((index: number, spell: CompiledSpell) => boolean) | null = null;

    /** Aviso al contenedor al aterrizar (lo pone `main.ts` para limpiar el gesto de clic mantenido). */
    onLand: (() => void) | null = null;

    /** `SessionWorld`: tecla 1–6 pedida por la interfaz, con el apuntado del cursor. */
    castSlot(index: number): CastBlock | null {
        const id = this.character.spellbook.hotbar[index] ?? null;
        if (this.slotGate && id !== null && this.player.alive && this.character.spellbook.rank(id) > 0) {
            const s = this.casting.spell(id);
            const block = this.casting.precheckCast(s);
            if (block) {
                this.events.push({ type: 'castBlocked', ability: s.id, reason: block });
                return block;
            }
            if (this.slotGate(index, s)) return null;
        }
        const aim = this.aimProvider?.() ?? { point: copy(this.player.pos), targetId: null };
        return this.casting.commandCastSlot(index, aim);
    }

    /** `SessionWorld`: barrido del HUD por hueco (el mayor entre el enfriamiento propio y el GCD). */
    hotbarState(): HotbarSlotState[] {
        const p = this.player;
        const aim = this.aimProvider?.() ?? { point: copy(p.pos), targetId: null };
        return this.character.spellbook.hotbar.map((spellId) => {
            if (spellId === null) return { spellId, cooldownRemaining: 0, cooldownTotal: 0, affordable: true, inRange: true };
            const s = this.casting.spell(spellId);
            let remaining = p.cooldowns[s.id] ?? 0;
            let total = s.cooldown;
            if (p.gcd > remaining && p.gcdTotal > 0 && !s.def?.offGlobalCooldown) {
                remaining = p.gcd;
                total = p.gcdTotal;
            }
            // UI-15: ¿el objetivo está al alcance y hay línea de visión? Sin objetivo todavía
            // (un hechizo de un blanco sin enemigo cerca del cursor) no se marca: no hay a quién
            // estar lejos (creador 2026-11-20: «estan marcados en rojo cuando no deberia»). El último
            // atacado tampoco cuenta: marcaba en rojo hasta lanzar a otro blanco (creador 2026-11-23).
            // Con `approachToCast` (el juego) ni el alcance ni la línea de visión rechazan la
            // pulsación: el personaje se acerca y lanza. El rojo solo avisaría de algo que no pasa
            // (creador 2026-11-24: «la barra sigue poniéndose roja»).
            const targetId = this.targeting.aimedTarget(s, aim);
            const inRange =
                this.approachToCast ||
                (s.area.type === 'single' && !this.targeting.singleTarget(s, targetId)) ||
                (this.targeting.inRange(s, targetId, aim.point) && this.targeting.hasLineOfSight(s, targetId, aim.point));
            return {
                spellId,
                cooldownRemaining: remaining,
                cooldownTotal: Math.max(total, remaining),
                affordable: p.resource >= s.cost,
                inRange,
            };
        });
    }

    /** `SessionWorld`. */
    petHealth(): { health: number; maxHealth: number } | null {
        const pet = this.pets.find((p) => p.itemUid !== null);
        return pet ? { health: pet.health, maxHealth: pet.maxHealth } : null;
    }

    private canCollect(l: GroundLoot): boolean {
        if (l.ownerId !== undefined && l.ownerId !== this.player.id) return false;
        return l.item === null || this.character.inventory.canAdd(l.item);
    }

    /** Recoge un botín para el personaje. Devuelve si desapareció del suelo. */
    collect(lootId: number, byPet = false): boolean {
        if (this.character.spectral.active) return false;
        const i = this.loot.findIndex((x) => x.id === lootId);
        if (i < 0) return false;
        const l = this.loot[i]!;
        if (l.ownerId !== undefined && l.ownerId !== this.player.id) return false;
        if (l.item) {
            const left = this.character.pickUp(l.item);
            if (left <= 0) {
                // Se recogió todo.
            } else if (left < l.item.quantity) {
                // Recogida parcial: el item ya tiene la cantidad restante en l.item.quantity
                // (pickUp la modificó). Se queda en el suelo con la cantidad reducida.
                this.events.push({ type: 'lootPickup', lootId, byPet });
                return false;
            } else {
                // No cupo nada.
                return false;
            }
        } else {
            this.character.addGold(l.gold);
        }
        this.loot.splice(i, 1);
        this.events.push({ type: 'lootPickup', lootId, byPet });
        return true;
    }

    /** Vista del botín del suelo (render, interfaz). */
    lootView(): GroundLootView[] {
        return this.loot.map((l) => ({
            id: l.id,
            x: l.pos.x,
            y: l.pos.y,
            item: l.item,
            gold: l.gold,
            rarity: l.item ? this.content.items[l.item.itemId]!.rarity : 'common',
        }));
    }

    private tickLoot(dt: number): void {
        const life = this.content.rules.lootLifetime;
        for (let i = this.loot.length - 1; i >= 0; i--) {
            const l = this.loot[i]!;
            l.age += dt;
            if (l.age >= life) this.loot.splice(i, 1);
        }
        this.collectNearby();
        if (this.sharedPlay) for (let k = 1; k < this.slots.length; k++) this.inSlot(k, () => this.collectNearby());
    }

    /** Lo que el participante activo tiene a sus pies, y lo que haya ido a buscar. */
    private collectNearby(): void {
        const p = this.player;
        if (!p.alive) return;
        const r = this.character.stats.get('pickupRadius');
        for (const l of [...this.loot]) {
            if (dist(p.pos, l.pos) <= r && this.canCollect(l)) this.collect(l.id);
        }
        this.interaction.tickArrivals(r);
    }

    /** Grupo efectivo de combate para la recompensa de XP (manada de spawn o enemigos que atacan a la vez). */
    private combatGroupInfo(killedEnemy: Enemy, fallbackLevel: number, near: Vec2 = this.player.pos): { levelTotal: number; count: number } {
        const pop = this.population?.groupInfo(killedEnemy.id);
        if (pop && pop.count > 1) return pop;
        const active = this.enemies.list.filter(
            (o) =>
                o.id === killedEnemy.id ||
                (o.state !== 'idle' && o.state !== 'dead' && !o.returning && dist(o.pos, near) <= 24),
        );
        if (active.length > 1) {
            const levelTotal = active.reduce((sum, o) => sum + (o.level ?? this.enemies.baseLevel(o.def.id)), 0);
            return { levelTotal, count: active.length };
        }
        return { levelTotal: pop?.levelTotal ?? fallbackLevel, count: 1 };
    }

    /** XP y botín de cada enemigo muerto, una sola vez. Las invocaciones no dan recompensa. */
    private rewardDeaths(): void {
        for (const e of this.enemies.list) {
            if (e.state !== 'dead') continue;
            const loot = this.stolenLoot.get(e.id);
            if (!loot) continue;
            this.stolenLoot.delete(e.id);
            this.dropLoot(e.pos, loot.item, loot.gold);
        }
        if (this.sharedPlay) return this.sharedPlay.rewardDeaths();
        if (this.character.spectral.active) return;
        for (const e of this.enemies.list) {
            if (e.state !== 'dead') continue;
            const a = this.enemyActor(e);
            if (a.rewarded) continue;
            a.rewarded = true;
            a.statuses.clear();
            if (!this.player.alive) continue;
            this.character.emit({ type: 'enemyKilled', archetype: e.def.id });

            // INV-01: si es una invocación, no da XP, oro ni botín.
            const isSummon = e.summonerId !== null;

            // INV-01: al morir el invocador, sus esbirros vivos mueren en el mismo tic.
            if (!isSummon) {
                for (const m of this.enemies.list) {
                    if (m.summonerId === e.id && m.state !== 'dead') {
                        m.state = 'dead';
                        m.stateTime = 0;
                        m.path.length = 0;
                    }
                }
            }

            if (isSummon) continue;

            let rewardedXp = 0;
            if (a.xp > 0) {
                const before = this.character.level;
                const gInfo = this.combatGroupInfo(e, a.level);
                const gained = rewardXp(
                    a.xp,
                    before,
                    gInfo.levelTotal,
                    this.content.progression.rewardProximity,
                    gInfo.count,
                    this.content.progression.groupXpCurve,
                );
                rewardedXp = gained;
                this.character.gainXp(gained);
                this.events.push({ type: 'xp', amount: gained });
                for (let l = before + 1; l <= this.character.level; l++)
                    this.events.push({ type: 'levelUp', level: l });
            }
            const drop = this.rollDrop(a, this.character.stats.get('discovery'));
            if (!drop) continue;
            // PN1-26c: botín propio de la zona donde nació (la llave de la Cueva en La Cocuyera).
            if (e.zoneId) drop.items.push(...rollZoneDrops(this.rng, this.zoneMap.get(e.zoneId), this.character.dropStreaks));
            if (this.content.spoils.lootMode === 'window') {
                this.encounter.addKill(
                    rewardedXp,
                    drop.gold,
                    drop.items.map((it) => this.character.items.create(it.itemId, it.quantity)),
                );
                continue;
            }
            if (drop.gold > 0) this.dropLoot(e.pos, null, drop.gold);
            for (const it of drop.items) this.dropLoot(e.pos, this.character.items.create(it.itemId, it.quantity));
        }
    }

    /** Tirada de botín de un enemigo, o null si no tiene tabla. Nivel alto: más monedas y alguna tirada más. */
    private rollDrop(a: EnemyActor, discovery: number): ReturnType<typeof rollLoot> | null {
        const base = a.info.lootTable ? this.content.lootTables[a.info.lootTable] : undefined;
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
        return rollLoot(this.rng, this.content, table, discovery);
    }

    /** Participante al que cuenta lo que hace un cuerpo: el jugador y sus mascotas, para el jugador. */
    private participantOf(id: number): string | null {
        if (id === this.player.id || this.pets.some((p) => p.id === id)) return `player:${this.player.id}`;
        return null;
    }

    /**
     * Fin de combate (modo ventana): cuenta el daño y la curación de los sucesos
     * de este tick, y al acabar el combate avisa a la sesión con lo que le toca.
     */
    private tickEncounter(dt: number): void {
        if (this.character.spectral.active) return;
        if (this.sharedPlay || this.content.spoils.lootMode !== 'window') return;
        const enc = this.encounter;
        const me = `player:${this.player.id}`;
        for (let i = this.encounterCursor; i < this.events.length; i++) {
            const ev = this.events[i]!;
            if (ev.type === 'damage' && !ev.toPlayer && this.enemies.get(ev.targetId)) {
                const who = this.participantOf(ev.sourceId);
                if (who) enc.damage(who, ev.amount);
            } else if (ev.type === 'heal' && this.participantOf(ev.targetId)) {
                // El suceso no dice quién cura; hoy sólo cura el grupo del jugador.
                enc.healing(me, ev.amount);
            }
        }
        this.encounterCursor = this.events.length;
        let aggro = 0;
        for (const e of this.enemies.list) if (e.state !== 'idle' && e.state !== 'dead' && !e.returning) aggro++;
        const result = enc.tick(dt, aggro, this.player.alive ? [me] : []);
        if (!result) return;
        const mine = result.allotments.find((a) => a.participant === me);
        if (!mine || (mine.gold === 0 && mine.items.length === 0 && mine.xp === 0)) return;
        this.character.emit({
            type: 'spoils',
            spoils: {
                id: 0,
                gold: mine.gold,
                xp: mine.xp,
                kills: result.kills,
                seconds: result.seconds,
                share: mine.share,
                items: mine.items,
                participants: result.allotments.map((a) => ({
                    id: a.participant,
                    name: a.participant === me ? this.character.name : a.participant,
                    share: a.share,
                })),
            },
        });
    }

    // ─── Mascotas ────────────────────────────────────────────────────────────

    private spawnPet(def: PetDef, itemUid: string | null, ttl: number | null): Pet {
        const o = this.player.pos;
        let pos = { x: o.x - Math.cos(this.player.facing) * 1.2, y: o.y - Math.sin(this.player.facing) * 1.2 };
        if (!this.grid.walkable(pos)) pos = copy(o);
        const pet = new Pet(this.content, def, pos, itemUid, ttl);
        pet.id = this.nextId++;
        this.petOwners.set(pet, this.slots[this.active]!);
        this.pets.push(pet);
        this.events.push({ type: 'petSpawn', petId: def.id, entityId: pet.id });
        return pet;
    }

    /** La mascota activa del mundo sigue al amuleto activo del personaje. */
    private syncPets(): void {
        const slot = this.slots[this.active]!;
        const ch = slot.character;
        const mine = (pet: Pet): boolean => this.petOwners.get(pet) === slot;
        if (ch.spectral.active) {
            for (let i = this.pets.length - 1; i >= 0; i--) if (mine(this.pets[i]!)) this.pets.splice(i, 1);
            return;
        }
        const want = ch.activePetId();
        const uid = ch.activePetItemUid;
        const cur = this.pets.find((p) => p.itemUid !== null && mine(p));
        if (cur && (!want || cur.itemUid !== uid || cur.def.id !== want || !this.player.alive))
            this.pets.splice(this.pets.indexOf(cur), 1);
        if (
            want &&
            uid &&
            this.player.alive &&
            this.time >= slot.petRespawnAt &&
            !this.pets.some((p) => p.itemUid === uid && mine(p))
        )
            this.spawnPet(this.content.pets[want]!, uid, null);
    }

    /** El mundo tal como lo ve la mascota de esa plaza. */
    private petWorldOf(slot: PlayerSlot): PetWorld {
        let pw = this.petWorlds.get(slot);
        if (!pw) this.petWorlds.set(slot, (pw = this.makePetWorld(slot)));
        return pw;
    }

    private makePetWorld(slot: PlayerSlot): PetWorld {
        const w = this;
        const ownerRef = (): TargetRef => w.targetRefs?.[w.slots.indexOf(slot)] ?? w.enemyCtx.player;
        return {
            rng: this.rng,
            owner: slot.character,
            nearestEnemy(from, radius) {
                let best: EnemyActor | null = null;
                let bd = radius;
                for (const e of w.enemies.list) {
                    if (e.state === 'dead' || !w.mayHurt(slot.character, e)) continue;
                    // CARACTER-01: la mascota no provoca a quien, quieto, no atacaría a su dueño.
                    if (e.state === 'idle' && !w.enemies.provokedBy(e, ownerRef())) continue;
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

    private tickPets(dt: number): void {
        for (let k = 0; k < this.slots.length; k++) this.inSlot(k, () => this.syncPets());
        for (const pet of [...this.pets]) {
            const owner = this.petOwners.get(pet) ?? this.slots[0]!;
            if (pet.expired || !owner.player.alive || !pet.alive) {
                // La del amuleto que cae (fuego amigo) tarda en volver.
                if (!pet.alive && pet.itemUid !== null)
                    owner.petRespawnAt = this.time + this.data.player.petRespawnSeconds;
                this.pets.splice(this.pets.indexOf(pet), 1);
                continue;
            }
            this.runAs(owner, () => pet.tick(this.petWorldOf(owner), dt));
        }
    }

    // ─── Tiempo ──────────────────────────────────────────────────────────────

    /** Efecto (instanciado una vez) que repite un estado. */
    private tickEffect(def: EffectDef): Effect {
        let e = this.effectCache.get(def);
        if (!e) {
            e = createEffect(def, this.content);
            this.effectCache.set(def, e);
        }
        return e;
    }

    private tickStatuses(a: Actor, dt: number): void {
        if (a.statuses.list.length === 0) return;
        a.statuses.tick(dt, (s) => {
            if (!a.alive || !s.def.tick) return;
            const src = s.source instanceof Actor ? s.source : a;
            this.tickEffect(s.def.tick.effect).apply(this.context(src, `status:${s.def.id}`, copy(a.pos), 0), a, 1);
        });
    }

    private tickZones(dt: number): void {
        for (let i = this.zones.length - 1; i >= 0; i--) {
            const z = this.zones[i]!;
            const step = Math.min(dt, z.remaining);
            z.remaining -= dt;
            z.timer += step;
            while (z.timer >= z.every - 1e-9) {
                z.timer -= z.every;
                // Late a nombre de quien la puso: el fuego amigo nunca alcanza al lanzador.
                const owner = this.ownerOf(z.caster);
                if (owner) this.runAs(owner, () => this.zoneBeat(z));
                else this.zoneBeat(z);
            }
            if (z.remaining <= 1e-9) this.zones.splice(i, 1);
        }
    }

    private zoneBeat(z: World['zones'][number]): void {
        const ctx = this.context(z.caster, z.tag, z.pos, 0);
        const shape: PlacedShape = { def: { type: 'circle', radius: z.radius }, origin: z.pos, dir: 0 };
        const inside: Actor[] = [];
        for (const e of this.enemies.list)
            if (e.state !== 'dead' && shapeHitsCircle(shape, e.pos, e.radius)) inside.push(this.enemyActor(e));
        if (z.friendlyFire) inside.push(...this.targeting.alliesIn(shape));
        for (const t of inside)
            for (const eff of z.effects) if (eff.targeting === 'hit' && t.alive) eff.apply(ctx, t, z.power);
    }

    private tickPending(dt: number): void {
        for (let i = this.pending.length - 1; i >= 0; i--) {
            const h = this.pending[i]!;
            h.remaining -= dt;
            if (h.remaining > 0) continue;
            this.pending.splice(i, 1);
            h.run();
        }
    }

    /** Estados, control y velocidad de los enemigos (antes de su máquina de estados). */
    private tickEnemyActors(dt: number): void {
        for (const e of this.enemies.list) {
            const a = this.enemyActor(e);
            if (e.state === 'dead') continue;
            this.tickStatuses(a, dt);
            const c = a.control;
            e.frozen = c === 'stun';
            e.speed = c === 'stun' || c === 'root' ? 0 : a.stats.get('moveSpeed');
            e.cooldownRate = 1 - cooldownSlow(a.statuses, this.content.tactics.hinder.cooldownSlowCap);
            e.disoriented = isDisoriented(a.statuses);
        }
    }

    private tickPlayer(dt: number): void {
        const p = this.player;
        const ch = this.character;
        p.invulnerable = Math.max(0, p.invulnerable - dt);
        p.gcd = Math.max(0, p.gcd - dt);
        this.rechargeBasic(dt);
        // Combate táctico: el agotamiento frena los enfriamientos de los hechizos.
        const cdt = dt * (1 - cooldownSlow(ch.statuses, this.content.tactics.hinder.cooldownSlowCap));
        for (const id in p.cooldowns) p.cooldowns[id] = Math.max(0, p.cooldowns[id]! - cdt);
        if (!p.alive) return;
        if (ch.spectral.active) {
            p.casting = null;
            p.attackTarget = null;
            p.pickupTarget = null;
            this.stopFishing();
            p.speed =
                ch.spectral.speed(ch.stats.get('moveSpeed')) *
                (ch.inventory.bagWeight > ch.inventory.maxWeight ? 0.5 : 1);
            this.walkPlayer(dt);
            return;
        }
        const regenAmount = ch.tickTimers(dt);
        if (regenAmount > 0) {
            this._regenAccum += regenAmount;
            while (this._regenAccum >= 1) {
                const emit = Math.min(this._regenAccum, Math.floor(this._regenAccum));
                this.events.push({ type: 'heal', targetId: ch.id, amount: emit, source: 'regen' });
                this._regenAccum -= emit;
            }
        }
        this.tickStatuses(ch, dt);
        const control = ch.control;
        p.speed =
            control === 'root' || control === 'stun'
                ? 0
                : ch.stats.get('moveSpeed') *
                  (this.weather?.moveMultiplier(this.weatherZone()) ?? 1) *
                  (ch.inventory.bagWeight > ch.inventory.maxWeight ? 0.5 : 1);
        if (control === 'stun') {
            p.casting = null;
            return;
        }

        if (p.casting) {
            const c = p.casting;
            const s = this.casting.spell(c.ability);
            c.remaining -= dt;
            if (c.remaining <= 0) {
                p.casting = null;
                const block = this.casting.checkCast(s, c.targetId, c.aim);
                if (block) this.events.push({ type: 'castBlocked', ability: s.id, reason: block });
                else this.casting.execute(s, c.targetId, c.dir, c.aim);
                // JUG-06: al acabar el lanzamiento, intentar procesar la cola.
                this.casting.tryDequeue();
            }
            // Combate v2: cargar andando si el hechizo lo permite.
            if (s.def?.castWhileMoving) this.walkPlayer(dt);
            return;
        }
        // JUG-06: si el GCD acaba y hay cola, intentar procesarla.
        if (p.gcd <= 0 && this._castQueue.length > 0) {
            this.casting.tryDequeue();
        }
        if (p.flight) {
            this.flightManager.tick(dt);
            return;
        }
        if (p.attackTarget !== null) this.casting.approachAndAttack(dt);
        else if (this.pendingCast) this.casting.approachAndCast(dt);
        this.walkPlayer(dt);
    }

    /** ¿Lleva puesta una montura que vuela? */
    canFly(): boolean {
        const m = this.character.equipment.get('mount');
        return (
            !this.interior &&
            this.player.alive &&
            !this.character.spectral.active &&
            !!(m && this.content.items[m.itemId]?.mount?.flying)
        );
    }

    /** Despega o aterriza (Tab). Al aterrizar baja a la casilla pisable más cercana. Devuelve si vuela. */
    toggleFlight(): boolean {
        return this.flightManager.toggle();
    }

    /** Mando de vuelo de cada fotograma: dirección en el suelo (largo ≤ 1) y si se sube (Espacio). */
    setFlightInput(dir: Vec2, climb: boolean): void {
        this.flightManager.setInput(dir, climb);
    }

    /** Las cargas del ataque básico vuelven de una en una. */
    private rechargeBasic(dt: number): void {
        const p = this.player;
        const b = this.data.player.basicAttack;
        if (p.basicCharges >= b.charges) {
            p.basicRecharge = 0;
            return;
        }
        p.basicRecharge -= dt;
        while (p.basicRecharge <= 1e-9 && p.basicCharges < b.charges) {
            p.basicCharges++;
            p.basicRecharge += b.rechargeSeconds;
        }
        if (p.basicCharges >= b.charges) p.basicRecharge = 0;
    }

    /** Muerte del jugador → derrota; ningún enemigo vivo → victoria. Una sola vez. */
    private checkOutcome(): void {
        // GRP-01: un compañero que cae se queda caído; la partida solo se pierde si cae el jugador.
        for (let k = 1; k < this.slots.length; k++) {
            const q = this.slots[k]!;
            if (!q.player.alive || q.player.health > 0) continue;
            q.player.alive = false;
            q.player.path = [];
            q.player.moveTarget = null;
            q.player.casting = null;
            q.player.attackTarget = null;
            q.player.pickupTarget = null;
            q.castQueue.length = 0;
            q.pendingCast = null;
            if (this.sharedPlay) this.events.push({ type: 'playerDeath', actor: q.player.id });
        }
        // SRV-01: un mapa compartido no se gana ni se pierde; cada quien vuelve por su cuenta.
        if (this.sharedPlay) return;
        const p = this.player;
        if (p.alive && p.health <= 0) {
            p.alive = false;
            p.path = [];
            p.moveTarget = null;
            p.casting = null;
            p.attackTarget = null;
            p.pickupTarget = null;
            // JUG-06: la muerte vacía la cola.
            this._castQueue.length = 0;
            this.stopFishing();
            this.events.push({ type: 'playerDeath' });
        }
        if (this.outcome !== 'playing') return;
        let next: Outcome = 'playing';
        if (!p.alive) next = 'defeat';
        else if (!this.population && !this.interior && this.enemies.list.length > 0 && this.enemies.aliveCount() === 0)
            next = 'victory';
        if (next === 'playing') return;
        this.outcome = next;
        this.endTime = this.time;
        this.events.push({ type: 'outcome', outcome: next });
    }

    // ─── Zonas ───────────────────────────────────────────────────────────────

    /** Mundo abierto: quita los cadáveres ya recompensados cuando dejan de verse. */
    private removeCorpses(): void {
        for (let i = this.enemies.list.length - 1; i >= 0; i--) {
            const e = this.enemies.list[i]!;
            if (e.state !== 'dead' || e.stateTime < e.def.corpseSeconds + 0.5) continue;
            if (!this.enemyActors.get(e.id)?.rewarded) continue;
            this.enemies.list.splice(i, 1);
            this.enemyActors.delete(e.id);
        }
    }

    /**
     * Anuncia la zona del jugador al entrar (suceso del mundo y aviso de la
     * sesión). Una zona nueva cuenta tras `zoneDwellSeconds` dentro, para que
     * andar por el borde no la anuncie una y otra vez.
     */
    private trackZone(dt: number): void {
        const s = this.slots[this.active]!;
        const z = this.zoneMap.zoneAt(this.player.pos);
        if (z === s.zone) {
            s.zoneCandidate = null;
            return;
        }
        if (z !== s.zoneCandidate) {
            s.zoneCandidate = z;
            s.zoneDwell = 0;
        }
        s.zoneDwell += dt;
        if (s.zone !== null && s.zoneDwell < this.data.zones.zoneDwellSeconds) return;
        s.zone = z;
        s.zoneCandidate = null;
        this.events.push({ type: 'zoneEnter', zoneId: z?.id ?? null });
        if (z)
            this.character.emit({
                type: 'zoneEnter',
                zoneId: z.id,
                name: z.name,
                levelMin: z.levelMin,
                levelMax: z.levelMax,
                safe: z.safe,
            });
    }

    // ─── Pesca (Slice 05) ──────────────────────────────────────────────────────

    private readonly fishingManager: FishingManager;
    private readonly flightManager: FlightManager;
    private readonly gatherManager: GatherManager;
    /** Pesca en curso, o null; el estado vive en `FishingManager`. */
    get fishing(): FishingState | null {
        return this.fishingManager.fishing;
    }
    set fishing(v: FishingState | null) {
        this.fishingManager.fishing = v;
    }
    /** Bancos de peces (null si los datos no los definen: se pesca en cualquier punto del agua). */
    shoals: ShoalField | null = null;
    /** Árboles, vetas y plantas del mapa (no hay en interiores). */
    gatherField: GatherField | null = null;
    /** Recogida en curso; el estado vive en `GatherManager`. */
    get gathering(): GatheringState | null {
        return this.gatherManager.gathering;
    }

    /** Estanque que contiene ese punto (agua), o null. */
    fishingSpotAt(point: Vec2): FishingSpotDef | null {
        return this.fishingManager.spotAt(point);
    }

    /**
     * Clic en el agua o tecla F. Sin pesca en curso: lanza el sedal (acercándose
     * a la orilla si hace falta); con el sedal en el agua: lo saca (bien si ha
     * picado, mal si no). `point` null = el estanque más cercano a tiro.
     * Devuelve true si la orden era de pesca.
     */
    commandFish(point: Vec2 | null): boolean {
        // CLA-NPC-01: hablando no se pesca (true: la orden era de pesca, sin aviso de «no hay agua»).
        if (this.dialogueNpc !== null) return true;
        return this.fishingManager.command(point);
    }

    /** Recoge el sedal sin premio (moverse, atacar, lanzar, evadir, morir). */
    private stopFishing(): void {
        this.fishingManager.stop();
    }

    /** Adaptador de `World` al puerto de pesca (mismo patrón que `makePetWorld`). */
    private makeFishingHost(): FishingHost {
        const w = this;
        return {
            get time() {
                return w.time;
            },
            get night() {
                return w.night;
            },
            get interior() {
                return w.interior;
            },
            rng: w.rng,
            get player() {
                return w.player;
            },
            get character() {
                return w.character;
            },
            grid: w.grid,
            // Modo edición: `content` y `fishingSpots` cambian de objeto al aplicar;
            // el host los lee por referencia, no los guarda.
            get content() {
                return w.content;
            },
            get spots() {
                return w.fishingSpots;
            },
            get shoals() {
                return w.shoals;
            },
            walkTo: (t) => w.walkTo(t),
            pushEvent: (e) => w.events.push(e),
            dropLoot: (pos, inst) => {
                w.dropLoot(pos, inst);
            },
            stopGathering: () => w.stopGathering(),
            stopTalk: () => {
                w.talkTarget = null;
            },
        };
    }

    /** Adaptador de `World` al puerto de vuelo (mismo patrón que `makeFishingHost`). */
    private makeFlightHost(): FlightHost {
        const w = this;
        return {
            get player() {
                return w.player;
            },
            grid: w.grid,
            canFly: () => w.canFly(),
            stopFishing: () => w.stopFishing(),
            stopTalk: () => {
                w.talkTarget = null;
            },
            landed: () => {
                w.onLand?.();
            },
        };
    }

    /** Adaptador de `World` al puerto de recogida (mismo patrón que `makeFishingHost`). */
    private makeGatherHost(): GatherHost {
        const w = this;
        return {
            get interior() {
                return w.interior;
            },
            get player() {
                return w.player;
            },
            get character() {
                return w.character;
            },
            get content() {
                return w.content;
            },
            field: () => w.gatherField,
            walkTo: (t) => w.walkTo(t),
            pushEvent: (e) => w.events.push(e),
            dropLoot: (pos, inst) => {
                w.dropLoot(pos, inst);
            },
            stopFishing: () => w.stopFishing(),
            stopTalk: () => {
                w.talkTarget = null;
            },
        };
    }

    /** Ir a un recurso del mapa y recogerlo. false si no se puede recoger ahora. */
    commandGather(nodeId: number): boolean {
        if (this.dialogueNpc !== null) return false;
        return this.gatherManager.command(nodeId);
    }

    nearStation(stationId: string): boolean {
        return this.gatherManager.nearStation(stationId);
    }

    /** Deja de recoger (moverse, atacar, lanzar, morir). */
    private stopGathering(): void {
        this.gatherManager.stop();
    }

    private tickGathering(dt: number): void {
        this.gatherManager.tick(dt);
    }

    private tickFishing(dt: number): void {
        this.fishingManager.tick(dt);
    }

    /**
     * REB-18: con la guarida encendida, el jefe sale en su claro en cuanto esa tierra está
     * cargada, una vez por mundo. Si se va con la página (no peleaba), vuelve al recargarla.
     */
    private tickBossLair(): void {
        const lair = this.bossLair;
        if (!lair || this.lairCleared) return;
        if (this.lairBossId !== null) {
            const e = this.enemies.get(this.lairBossId);
            if (e && e.state !== 'dead') return;
            if (e) this.lairCleared = true;
            this.lairBossId = null;
            return;
        }
        const shared = this.data.zone.shared;
        if (shared && !shared.isActive(lair.x, lair.y)) return;
        const cell = this.grid.nearestWalkable({ x: lair.x, y: lair.y }, 8);
        if (cell < 0) return;
        this.lairBossId = this.spawnEnemy(lair.archetype, this.grid.center(cell), lair.nivel, lair.zona).id;
    }

    private tickBossPhases(dt: number): void {
        this.tickBossLair();
        for (const [id, state] of this.bossStates) {
            const enemy = this.enemies.get(id);
            if (!enemy) {
                this.bossStates.delete(id);
                continue;
            }
            // Con escudo cuentan sus guardianes vivos; sin él, todas las invocaciones (como antes).
            const guards = (this.bossShields.get(id) ?? []).filter((g) => {
                const m = this.enemies.get(g);
                return m !== undefined && m.state !== 'dead';
            });
            this.bossShields.set(id, guards);
            const shielded = COMEJENAL_MAYOR_BOSS.phases[state.phaseIndex]?.shield !== undefined;
            const result = updateBoss(
                COMEJENAL_MAYOR_BOSS,
                state,
                dt,
                enemy.health / enemy.def.maxHealth,
                shielded ? guards.length : this.enemies.minionsOf(id),
            );
            this.bossStates.set(id, result.state);
            enemy.bossPhaseIndex = result.state.phaseIndex;
            // Con el nido cerrado no sale nadie más: el llamado espera a que se abra.
            if (bossIsImmune(COMEJENAL_MAYOR_BOSS, result.state)) {
                if (enemy.def.attack.summon) enemy.attackCooldown = Math.max(enemy.attackCooldown, 1);
                enemy.def.spells.forEach((sp, k) => {
                    if (sp.summon) enemy.spellCooldowns[k] = Math.max(enemy.spellCooldowns[k] ?? 0, 1);
                });
            }
            for (const ev of result.events) if (ev.type === 'shield') this.spawnBossShield(enemy, ev.archetype, ev.count);
        }
    }

    /** REB-18: guardianes del escudo de fase que siguen vivos (para la interfaz y el medidor). */
    bossGuards(bossId: number): readonly number[] {
        return (this.bossShields.get(bossId) ?? []).filter((g) => {
            const m = this.enemies.get(g);
            return m !== undefined && m.state !== 'dead';
        });
    }

    /**
     * REB-18: el nido se cierra. Los rasos que siguen vivos vuelven a él (desaparecen sin dar nada) y
     * salen los guardianes, ya en combate; cuentan como invocaciones del jefe (no dan XP).
     */
    private spawnBossShield(boss: Enemy, archetype: string, count: number): void {
        for (const m of this.enemies.list) {
            if (m.summonerId !== boss.id || m.state === 'dead') continue;
            m.state = 'dead';
            m.stateTime = 0;
            m.path.length = 0;
        }
        const ids: number[] = [];
        // Al nivel del jefe (no a la diferencia de nivel de base de su arquetipo, que los subiría dos niveles).
        const lv = boss.level;
        let made = 0;
        for (let k = 0; k < count; k++) {
            const ang = (k / count) * Math.PI * 2 + this.rng.range(-0.3, 0.3);
            let p = { x: boss.pos.x + Math.cos(ang) * 2.5, y: boss.pos.y + Math.sin(ang) * 2.5 };
            if (!this.grid.walkable(p)) p = copy(boss.pos);
            const m = this.enemies.spawn(this.nextId++, archetype, p, boss.id, lv, boss.zoneId);
            m.state = 'acquire';
            m.stateTime = 0;
            this.enemyActor(m);
            ids.push(m.id);
            made++;
        }
        this.bossShields.set(boss.id, ids);
        if (made > 0) this.events.push({ type: 'summon', enemyId: boss.id, count: made });
    }

    tick(dt: number): void {
        // Reloj canónico del juego: avanza sólo con la simulación (pausa = se detiene),
        // así la noche, la pesca y el poblar nocturno son reproducibles en tests.
        const day = this.data.lighting.dayLengthSeconds;
        this.timeOfDay = (this.timeOfDay + (dt * this.timeScale) / day) % 1;
        const p = this.player;
        p.prevPos = copy(p.pos);
        this.tickPlayer(dt);
        // GRP-01: cada compañero, con el mismo código que el jugador.
        for (let k = 1; k < this.slots.length; k++)
            this.inSlot(k, () => {
                const q = this.player;
                q.prevPos = copy(q.pos);
                this.tickPlayer(dt);
                if (q.path.length === 0) q.moveTarget = null;
            });
        if (!this.interior && this.character.spectral.active && p.alive) {
            for (const altar of this.content.spectral.resurrectors) {
                if (!this.character.spectral.resurrectAt(altar.id, p.pos)) continue;
                this.character.restore();
                this.character.emit({ type: 'message', text: altar.name + ': recuperas tu forma viva' });
                this.character.emit({ type: 'changed' });
                break;
            }
        }
        if (p.path.length === 0 && !this.flightManager.targetActive) p.moveTarget = null;
        this.tickPending(dt);
        this.tickMissiles(dt);
        this.tickZones(dt);
        this.walls.tick(dt);
        this.weather?.tick(dt, this.night);

        if (this.enemies.list.length > 0) {
            this.tickEnemyActors(dt);
            const contacts = this.slots.map((_, k) => this.inSlot(k, () => this.enemyContacts()));
            this.enemies.tick(dt, this.enemyCtx);
            this.tickBossPhases(dt);
            this.sharedPlay?.tick(dt);
            // Placaje de los enemigos que se separan andando del jugador (y de cada compañero).
            for (let k = 0; k < this.slots.length; k++) this.inSlot(k, () => this.enemyTackles(contacts[k]!));
            const alive = this.enemies.list.filter((e) => e.state !== 'dead' && !e.hidden);
            const still = (e: Enemy): boolean => e.def.speed === 0;
            if (!this.character.spectral.active)
                separate(this.grid, this.enemyHash, alive, this.enemies.maxRadius(), this.sharedPlay ? undefined : p, still);
            for (let k = 1; k < this.slots.length; k++) {
                const q = this.slots[k]!.player;
                if (!q.alive) continue;
                // Con muchos jugadores no se repite el empuje entre enemigos: solo se apartan de cada uno.
                if (this.sharedPlay) separateFrom(this.grid, this.enemyHash, alive, this.enemies.maxRadius(), q, still);
                else separate(this.grid, this.enemyHash, alive, this.enemies.maxRadius(), q, still);
            }
        }
        this.tickPets(dt);
        if (this.lockMode === 'body' && !this.character.spectral.active) this.blockBodies();
        if (this.slots.length > 1) this.separateParticipants();
        for (let k = 0; k < this.slots.length; k++) this.inSlot(k, () => this.forgetTackles());
        this.tickTraps(dt);
        this.tickRewinds();
        // HZ-04b: avanzar marcas y cooldowns de reacciones.
        if (this.devReactions && this.reactionTracker) {
            const expired = this.reactionTracker.tick(dt);
            for (const id of expired) {
                const e = this.enemies.get(id);
                if (e?.state === 'dead') this.reactionTracker?.clear(id);
            }
        }
        this.rewardDeaths();
        if (this.interior) this.removeCorpses();
        if (this.population) {
            this.removeCorpses();
            this.population.tick(dt);
            if (!this.sharedPlay) this.trackZone(dt);
            else for (let k = 1; k < this.slots.length; k++) this.inSlot(k, () => this.trackZone(dt));
        }
        this.tickLoot(dt);
        this.tickFishing(dt);
        this.tickGathering(dt);
        this.checkOutcome();
        this.tickEncounter(dt);
        if (this.chasers.list.length > 0 && !this.character.spectral.active) {
            this.chasers.tick(dt, p);
            // Una sola pasada deja empujes cruzados en multitudes densas.
            for (let pass = 0; pass < 8; pass++)
                separate(this.grid, this.hash, this.chasers.list, this.data.loadTest.radius, p);
        }
        this.time += dt;
        this.tickCount++;
    }
}

/**
 * Etiqueta del golpe enemigo para sonido y efectos: `enemy:<arquetipo>:<hueco>`
 * (hueco = índice del hechizo o `basic`). El básico sin elemento propio queda
 * en null, como antes de que hubiera hechizos.
 */
function enemyTag(e: Enemy, at: EnemyAttackDef): string | null {
    const k = e.def.spells.indexOf(at);
    if (k >= 0) return `enemy:${e.def.id}:${k}`;
    return at.element ? `enemy:${e.def.id}:basic` : null;
}
