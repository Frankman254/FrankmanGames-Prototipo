// Cambio de escena entre el mundo abierto y los pisos de la cripta. Al cruzar
// una puerta se construye un `World` nuevo (rejilla, enemigos) con el mismo
// personaje (inventario, nivel, vida y recurso) y se cambia lo que se dibuja:
// el terreno, la vegetación, el agua y los PNJ se ocultan; el piso se genera
// por semilla y el suelo pasa a ser un plano. `main.ts` sólo instala el mundo.
import { levelBand } from '../i18n';
import type { TransformNode } from '@babylonjs/core';
import { goldOutline } from '../render/interactOutline';
import type { GameData } from '../data';
import { loadDungeonKit } from '../render/dungeonKit';
import { CRYPT_DUNGEON_ID, themedLight, type DungeonDef } from '../data/dungeonSchema';
import type { DungeonFloorMapDef, ManualObject } from '../data/dungeonFloorMap';
import type { ArenaView } from '../render/arenaView';
import { buildCryptEntrance, DungeonFloorView, pickEntrance, type DungeonFeature } from '../render/dungeonView';
import type { NpcView } from '../render/npcView';
import type { WaterView } from '../render/waterView';
import { rollLoot } from '../rpg/progression';
import { World } from '../sim/world';
import { buildZoneGrid, type NavGrid } from '../sim/navGrid';
import type { Vec2 } from '../core/vec2';
import {
    applyDoors,
    breakableLootTable,
    chestLootTable,
    doorApproach,
    entranceExit,
    cryptStaffSpots,
    floorGameData,
    floorTitle,
    generateFloor,
    guardianExitPoint,
    inRoom,
    proximityDoors,
    type DungeonFloor,
    type DungeonChest,
    type DungeonBreakable,
} from '../world/dungeon';
import type { SwitchableHeightField } from '../world/switchableGround';

import type { EnemyState } from '../sim/enemies';
import type { DungeonSaveState } from '../rpg/contracts';
import { cryptStairDestination } from './cryptSceneLogic';
import { NAVIDAD, NAVIDAD_STONE } from '../world/navidad';
import { tallStairWalk, walkAt, walkLength } from '../world/tallStairs';

/** Paso por una escalera alta (m/s): algo más lento que andar por llano. */
const TALL_STAIR_WALK_SPEED = 2.6;

/** Estados de enemigo que cuentan como combate activo. */
const ENGAGED_STATES = new Set<EnemyState>(['pursue', 'telegraph', 'attack', 'recover']);

export interface CryptHost {
    data: GameData;
    /** La mazmorra de siempre (la Cripta): la que se usa si no se elige otra. */
    def: DungeonDef;
    /** PN1-26: todas las mazmorras por id (incluida `def`); sin ellas, solo `def`. */
    dungeons?: Readonly<Record<string, DungeonDef>>;
    view: ArenaView;
    ground: SwitchableHeightField;
    water: WaterView;
    npcs: NpcView;
    /** Casas, castillo y demás modelos del exterior. */
    landmarks: { setVisible(on: boolean): void };
    /** Mundo en curso (lo lleva `main`). */
    world(): World;
    /** Sustituye el mundo en curso (sesión, vistas y reloj). */
    install(world: World): void;
    /** MUN-PERSIST-01: el mundo de fuera guardado al entrar, puesto al día, con el jugador en `at`. */
    resumeOutdoor?(at: { x: number; y: number }): World | null;
    /**
     * Vuelve al mapa aparte de la boca de `def` (Navidad), con el jugador en `at`.
     * Devuelve false si no pudo.
     */
    returnToMap?(def: DungeonDef, at: { x: number; y: number }): boolean;
    /** Reloj en segundos para la reaparición de los pisos (por defecto, `performance.now`). */
    now?(): number;
    /** Semilla para el próximo mundo. */
    nextSeed(): number;
    /** Tapa el cambio de piso con la pantalla de carga (sin ella, se hace en el acto). */
    loading?(text: { kicker: string; title: string; sub?: string; zone?: string }, work: () => void): void;
    /** PN1-26: al entrar en el piso `floor` (0-indexado) de la mazmorra `dungeonId`; `last` = su fondo. */
    floorEntered?(dungeonId: string, floor: number, last: boolean): void;
}

interface Pending {
    feature: DungeonFeature;
    /** Lo que se usa al llegar (la distancia se mide hasta aquí). */
    pos: Vec2;
}

export class CryptScene {
    /** Piso actual (0 = el primero) o null en el mundo abierto. */
    floor: number | null = null;
    private floorData: DungeonFloor | null = null;
    /** Datos del piso para el mapa (DUN-06). */
    get floorMapData(): {
        downStairs: { x: number; y: number } | null;
        upStairs: { x: number; y: number } | null;
        arrivalFromAbove: { x: number; y: number };
        /** Hilo de retorno junto al guardián vencido (PN1-26b). */
        guardianExit: { x: number; y: number } | null;
        chests: { id: string; pos: { x: number; y: number } }[];
        opened: ReadonlySet<string>;
    } | null {
        if (!this.floorData) return null;
        return {
            downStairs: this.floorData.downStairs ?? null,
            upStairs: this.floorData.upStairs ?? null,
            arrivalFromAbove: this.floorData.arrivalFromAbove,
            guardianExit: this.guardianExit,
            chests: this.floorData.chests.map((c) => ({ id: c.id, pos: c.pos })),
            opened: this.opened,
        };
    }
    private floorView: DungeonFloorView | null = null;
    /**
     * PN1-26b (creador, 2026-12-20): al vencer al guardián aparece un hilo de retorno a su lado,
     * para no tener que desandar la mazmorra. Null si el piso no lo tiene (todavía).
     */
    private guardianExit: Vec2 | null = null;
    /** PN1-26: boca de cada mazmorra en el mundo abierto, por id. */
    private readonly entrances = new Map<string, TransformNode>();
    /** PN1-26: mazmorra elegida (en la que se está o la última en la que se entró). */
    private current: DungeonDef;
    private pending: Pending | null = null;
    /** Recorrido de una escalera alta en curso (CDX-MAZ-00). */
    private stairWalk: {
        kind: 'up' | 'down';
        pts: Array<{ x: number; y: number; h: number }>;
        t: number;
        length: number;
        darkFrom: number;
        used: boolean;
    } | null = null;
    /** CLA-CRIPTA2: PNJ de la cripta puestos en el piso (la vista los olvida al salir). */
    private staff: string[] = [];
    /** Cofres ya abiertos en esta partida («piso:sala»). */
    private readonly opened = new Set<string>();
    /** Puertas abiertas y jarras o barriles rotos en esta partida. */
    private readonly openedDoors = new Set<string>();
    private readonly broken = new Set<string>();
    /** Emboscadas que ya han salido en esta visita al piso. */
    private readonly sprung = new Set<string>();
    /** Pisos cuyo guardián ha caído en esta visita (índices 0‑based). (DUN-07) */
    private readonly defeatedGuardians = new Set<number>();
    /** Rejilla del piso sin puertas: al abrir una se rehace desde aquí. */
    private baseBlocked: Uint8Array | null = null;
    /**
     * MUN-PERSIST-01 (creador 2026-12-13): pisos dejados atrás, tal como quedaron. Volver antes de
     * `floorRespawnSeconds` los encuentra igual (vivos y muertos); después se vuelven a poblar.
     */
    private readonly visited = new Map<
        number,
        { world: World; leftAt: number; baseBlocked: Uint8Array | null; sprung: string[]; staff: string[] }
    >();
    /** Mallas del mundo abierto que estaban activas al entrar (se reactivan al salir). */
    private hiddenOutdoor: TransformNode[] = [];
    private outdoorZoom = 0;
    /** Geometría procedural inmutable para reconciliar cada aplicación del editor. */
    private readonly generatedBase = new WeakMap<DungeonFloor, Pick<DungeonFloor, 'chests' | 'doors' | 'breakables'>>();

    constructor(private readonly host: CryptHost) {
        this.current = host.def;
        for (const d of this.dungeonList()) {
            // La boca de un mapa aparte la dibuja ese mapa.
            if (d.mapa) continue;
            const root = buildCryptEntrance(
                host.view.scene,
                d,
                host.ground,
                d === host.def ? undefined : `dungeonEntrance:${d.id}`,
            );
            for (const m of root.getChildMeshes()) goldOutline(m);
            this.entrances.set(d.id, root);
        }
    }

    /** Mazmorra en uso (PN1-26). */
    get def(): DungeonDef {
        return this.current;
    }

    private dungeonList(): DungeonDef[] {
        const all = this.host.dungeons ? Object.values(this.host.dungeons) : [];
        return all.includes(this.def) ? all : [this.def, ...all.filter((d) => d.id !== this.def.id)];
    }

    /** ¿Existe la mazmorra `id`? */
    has(id: string): boolean {
        return this.dungeonList().some((d) => d.id === id);
    }

    /**
     * PN1-26: elige la mazmorra en la que se va a entrar (solo desde fuera). Al cambiar de mazmorra se
     * olvidan los pisos guardados de la otra, que tienen los mismos índices. Devuelve false si no
     * existe o si ya se está dentro de otra.
     */
    select(id: string): boolean {
        const next = this.dungeonList().find((d) => d.id === id);
        if (!next) return false;
        if (next === this.current) return true;
        if (this.inside) return false;
        this.current = next;
        this.visited.clear();
        this.clearState();
        return true;
    }

    /** Enciende o apaga las bocas de todas las mazmorras (casas y edificios las ocultan). */
    setEntrancesVisible(on: boolean): void {
        for (const root of this.entrances.values()) root.setEnabled(on);
    }

    get inside(): boolean {
        return this.floor !== null;
    }

    /** Ámbito exacto que debe editar F12; null impide mezclar el exterior. */
    editorContext(): {
        dungeonId: string;
        title: string;
        floor: DungeonFloor;
        grid: NavGrid;
        apply(map: DungeonFloorMapDef): void;
    } | null {
        if (!this.floorData) return null;
        return {
            dungeonId: this.floorData.map.dungeon,
            title: floorTitle(this.def, this.floorData.index),
            floor: this.floorData,
            grid: this.host.world().grid,
            apply: (map) => this.applyEditorMap(map),
        };
    }

    /**
     * Aplica el mapa del editor al piso actual: navegación, overrides y objetos
     * manuales. Conserva la partida (inventario, cofres abiertos, puertas, etc.).
     * No duplica objetos: los manuales tienen IDs estables y se aplican una vez.
     */
    private applyEditorMap(map: DungeonFloorMapDef): void {
        const floor = this.floorData;
        if (!floor) return;

        // Guardar el estado de la partida antes de reconstruir
        const openedBefore = new Set(this.opened);
        const openedDoorsBefore = new Set(this.openedDoors);
        const brokenBefore = new Set(this.broken);

        // Aplicar overrides y objetos manuales al piso
        this.applyMapOverrides(floor, map);
        floor.map = map;

        // Reconstruir la vista del piso con los datos actualizados
        this.showFloor(floor);

        // Restaurar el estado de la partida (los sets son readonly, hay que limpiar y rellenar)
        this.opened.clear();
        this.openedDoors.clear();
        this.broken.clear();
        for (const id of openedBefore) this.opened.add(id);
        for (const id of openedDoorsBefore) this.openedDoors.add(id);
        for (const id of brokenBefore) this.broken.add(id);

        // Refrescar la vista con el estado restaurado
        for (const id of this.opened) this.floorView?.setOpened(id);
        for (const id of this.openedDoors) this.floorView?.setDoorOpen(id, true);
        for (const id of this.broken) this.floorView?.setBroken(id);

        // Reconstruir la navegación
        const world = this.host.world();
        const zone = floorGameData(this.host.data, floor, world.player.pos).zone;
        const rebuilt = buildZoneGrid(zone, floor.pools);
        world.grid.blocked.set(rebuilt.blocked);
        this.baseBlocked = world.grid.blocked.slice();
        this.stampDoors(world, floor);
        world.player.path = [];
        if (!world.grid.walkable(world.player.pos)) {
            const i = world.grid.nearestWalkable(world.player.pos, 80);
            if (i >= 0) world.player.pos = world.grid.center(i);
        }
    }

    /**
     * Aplica los overrides y objetos manuales del mapa al piso.
     * Los overrides ajustan los objetos generados existentes.
     * Los objetos manuales se añaden a las listas del piso.
     */
    private applyMapOverrides(floor: DungeonFloor, map: DungeonFloorMapDef): void {
        const overrides = map.overrides ?? {};
        const manualObjects = map.manualObjects ?? [];

        let base = this.generatedBase.get(floor);
        if (!base) {
            base = {
                chests: floor.chests.map((c) => ({ ...c, pos: { ...c.pos } })),
                doors: floor.doors.map((d) => ({ ...d, cells: d.cells.map((c) => ({ ...c })) })),
                breakables: floor.breakables.map((b) => ({ ...b, pos: { ...b.pos } })),
            };
            this.generatedBase.set(floor, base);
        }
        // Reconciliar desde la salida procedural, no desde la aplicación anterior.
        // Esto elimina manuales borrados y evita duplicados o posiciones obsoletas.
        floor.chests = base.chests.map((c) => ({ ...c, pos: { ...c.pos } }));
        floor.doors = base.doors.map((d) => ({ ...d, cells: d.cells.map((c) => ({ ...c })) }));
        floor.breakables = base.breakables.map((b) => ({ ...b, pos: { ...b.pos } }));

        // ---- Aplicar overrides a objetos generados ----

        // Cofres generados
        for (const c of floor.chests) {
            const ov = overrides[`chest:${c.id}`];
            if (ov?.position) {
                c.pos.x = ov.position.x;
                c.pos.y = ov.position.y;
            }
        }

        // Puertas generadas
        for (const d of floor.doors) {
            const ov = overrides[`door:${d.id}`];
            if (ov?.position) {
                d.x = ov.position.x;
                d.y = ov.position.y;
            }
        }

        // Rompibles generados
        for (const b of floor.breakables) {
            const ov = overrides[`breakable:${b.id}`];
            if (ov?.position) {
                b.pos.x = ov.position.x;
                b.pos.y = ov.position.y;
            }
        }

        // ---- Añadir objetos manuales a las listas del piso ----
        // Solo los que no existan ya (evitar duplicación)

        for (const mo of manualObjects) {
            if (mo.visible === false) continue;

            if (mo.kind === 'chest') {
                // Verificar que no exista ya un cofre con este ID
                if (!floor.chests.some((c) => c.id === mo.id)) {
                    floor.chests.push({ id: mo.id, pos: { x: mo.position.x, y: mo.position.y } });
                }
            } else if (mo.kind === 'barrel' || mo.kind === 'jar') {
                if (!floor.breakables.some((b) => b.id === mo.id)) {
                    floor.breakables.push({
                        id: mo.id,
                        kind: mo.kind === 'jar' ? 'jar' : 'barrel',
                        pos: { x: mo.position.x, y: mo.position.y },
                    });
                }
            }
            // Otros tipos (torch, spawn, npc, decoration, etc.) se renderizan en el editor
            // pero no afectan la lógica del juego en este hito.
        }
    }

    /** El piso actual contiene un guardián, aunque todavía esté fuera de cámara. */
    get guardianFloor(): boolean {
        return this.floorData?.spawns.some((spawn) => spawn.guardian) ?? false;
    }

    /** Nombre y franja del piso actual, para la información de arriba (null fuera). */
    get place(): { name: string; levelMin: number; levelMax: number } | null {
        if (this.floor === null || !this.floorData) return null;
        return {
            name: floorTitle(this.def, this.floor),
            levelMin: this.floorData.def.levelMin,
            levelMax: this.floorData.def.levelMax,
        };
    }

    /** MAPA-RUTA-01: olvida la escalera o el cofre al que se iba; false en plena escalera. */
    cancelOrder(): boolean {
        if (this.stairWalk) return false;
        this.pending = null;
        return true;
    }

    /**
     * Clic: si cae en la boca de la cripta, una escalera o un cofre, el jugador
     * va hacia allí y se usa al llegar. Devuelve true si se ha consumido el clic.
     */
    click(screenX: number, screenY: number): boolean {
        if (this.host.world().character.spectral.active) return false;
        if (this.stairWalk) return true; // en plena escalera no se acepta otra orden
        this.pending = null;
        let feature: DungeonFeature | null = null;
        let pos: Vec2 | null = null;
        let walk: Vec2 | null = null;
        if (this.floorView && this.floorData) {
            feature = this.floorView.pick(screenX, screenY);
            const f = this.floorData;
            const w = this.host.world();
            if (feature?.kind === 'pool') return w.commandFish({ x: feature.x, y: feature.y });
            if (feature?.kind === 'door') {
                const id = feature.id;
                const d = f.doors.find((x) => x.id === id);
                if (!d || this.openedDoors.has(id)) return false; // abierta: se camina a través
                pos = { x: d.x, y: d.y };
                walk = doorApproach(d, f.tileSize, w.player.pos);
            } else if (feature?.kind === 'breakable') {
                const id = feature.id;
                if (this.broken.has(id)) return false;
                pos = f.breakables.find((b) => b.id === id)?.pos ?? null;
            }
            if (feature?.kind === 'up') pos = f.upStairs;
            else if (feature?.kind === 'down') pos = f.downStairs;
            else if (feature?.kind === 'return') pos = feature.at ?? f.arrivalFromAbove;
            else if (feature?.kind === 'chest') {
                const id = feature.id;
                pos = f.chests.find((c) => c.id === id)?.pos ?? null;
                if (this.opened.has(id)) return true; // abierto: no hace nada, pero el clic no atraviesa
            }
        } else {
            const hit = [...this.entrances].find(([, root]) =>
                pickEntrance(this.host.view.scene, root, screenX, screenY),
            );
            if (hit) {
                const d = this.dungeonList().find((x) => x.id === hit[0])!;
                // Creador (2026-11-25): la reja de la Cripta no abre sola; se entra hablando con Berto.
                if (d.entranceNpc) {
                    this.host.world().commandTalk(d.entranceNpc);
                    return true;
                }
                // PN1-26: una boca sin guardián se cruza al llegar a ella.
                if (!this.select(d.id)) return false;
                feature = { kind: 'entrance' };
                pos = entranceExit(d);
            }
        }
        if (!feature || !pos) return false;
        this.pending = { feature, pos };
        this.host.world().commandMove(walk ?? pos);
        return true;
    }

    /** Cada fotograma: usa la puerta o el cofre pendiente al llegar y anima las llamas. */
    update(dt: number): void {
        this.floorView?.update(dt);
        this.checkAmbushes();
        // DUN-07: detectar si el guardián del piso acaba de morir.
        this.checkGuardianDefeated();
        const floor = this.floorData;
        const world = this.host.world();
        if (floor && world.player.alive && !world.character.spectral.active) {
            for (const id of proximityDoors(floor, this.openedDoors, world.player.pos, this.def.interactReach))
                this.openDoor(id);
        }
        if (this.stairWalk) {
            this.walkStairs(dt);
            return;
        }
        const p = this.pending;
        if (!p) return;
        const w = world;
        if (!w.player.alive || w.character.spectral.active) {
            this.pending = null;
            return;
        }
        const reach = p.feature.kind === 'entrance' ? this.def.entrance.reach : this.def.interactReach;
        if (Math.hypot(w.player.pos.x - p.pos.x, w.player.pos.y - p.pos.y) > reach) {
            // Si se ha parado lejos (otra orden, un golpe), se olvida.
            if (w.player.path.length === 0) this.pending = null;
            return;
        }
        this.pending = null;
        w.player.path = [];
        switch (p.feature.kind) {
            case 'down':
            case 'up': {
                const kind = p.feature.kind;
                const tall = (kind === 'up' ? floor?.upStairs : floor?.downStairs)?.tall;
                if (tall && floor) {
                    // Creador (2026-12-09): ir al primer peldaño, recorrer la escalera y cambiar
                    // de piso al entrar en la penumbra del final.
                    const pts = tallStairWalk(tall, floor.tileSize);
                    this.stairWalk = {
                        kind,
                        pts,
                        t: 0,
                        length: walkLength(pts),
                        darkFrom: tall.design.darkFrom,
                        used: false,
                    };
                } else this.useStairs(kind);
                break;
            }
            case 'return': {
                // No se puede usar en combate.
                if (this.isInCombat(w)) {
                    w.character.emit({ type: 'message', text: 'No puedes usar el hilo de retorno mientras peleas.' });
                } else {
                    this.veil('Volviendo a', null, () => this.leave());
                }
                break;
            }
            case 'chest':
                this.openChest(p.feature.id, p.pos);
                break;
            case 'door':
                this.openDoor(p.feature.id);
                break;
            case 'breakable':
                this.smash(p.feature.id, p.pos);
                break;
            case 'entrance':
                this.veil('Entrando en', 0, () => this.enter(0, 'above'));
                break;
        }
    }

    /** Cambia de piso por la escalera `kind`, tras la pantalla de carga. */
    private useStairs(kind: 'up' | 'down'): void {
        if (kind === 'down') {
            const destination = cryptStairDestination(this.floor!, 'down');
            this.veil('Bajando a', destination.index, () => this.enter(destination.index, destination.from));
            return;
        }
        const destination = cryptStairDestination(this.floor!, 'up');
        if (destination.kind === 'surface') this.veil('Volviendo a', null, () => this.leave());
        else this.veil('Subiendo a', destination.index, () => this.enter(destination.index, destination.from));
    }

    /** Lleva al jugador peldaño a peldaño; al entrar en la penumbra, cambia de piso. */
    private walkStairs(dt: number): void {
        const s = this.stairWalk!;
        const w = this.host.world();
        if (!w.player.alive || w.character.spectral.active) {
            this.endStairWalk();
            return;
        }
        s.t = Math.min(1, s.t + (dt * TALL_STAIR_WALK_SPEED) / Math.max(0.1, s.length));
        const at = walkAt(s.pts, s.t);
        const ahead = walkAt(s.pts, Math.min(1, s.t + 0.02));
        if (Math.hypot(ahead.x - at.x, ahead.y - at.y) > 1e-4)
            w.player.facing = Math.atan2(ahead.y - at.y, ahead.x - at.x);
        w.player.path = [];
        w.player.pos = { x: at.x, y: at.y };
        w.player.prevPos = { x: at.x, y: at.y };
        this.host.view.playerLift = at.h;
        if (!s.used && s.t >= s.darkFrom) {
            s.used = true;
            this.useStairs(s.kind);
        }
    }

    private endStairWalk(): void {
        this.stairWalk = null;
        this.host.view.playerLift = 0;
    }

    /**
     * Baja (o sube) al piso `index`; `from` dice por qué escalera se llega. Con
     * `at` (al cargar un guardado) aparece en ese punto del piso, o en la
     * casilla caminable más cercana. Devuelve false si el piso no existe.
     */
    enter(index: number, from: 'above' | 'below', at?: Vec2): boolean {
        if (this.host.world().character.spectral.active) return false;
        this.endStairWalk();
        const def = this.def;
        if (index < 0 || index >= def.floors.length) return false;
        this.keepFloor();
        const f = generateFloor(def, index);
        this.applyMapOverrides(f, f.map);
        const arrival = from === 'above' ? f.arrivalFromAbove : f.arrivalFromBelow;
        const inside = at && at.x >= 0 && at.y >= 0 && at.x <= f.width && at.y <= f.depth;
        const start = inside ? at : arrival;
        const kept = this.visited.get(index);
        this.visited.delete(index);
        if (kept && this.clock() - kept.leftAt < def.floorRespawnSeconds) {
            const w = kept.world;
            w.reopen();
            w.elapseAway(this.clock() - kept.leftAt);
            w.placePlayer(start);
            this.sprung.clear();
            for (const id of kept.sprung) this.sprung.add(id);
            this.baseBlocked = kept.baseBlocked;
            this.staff = kept.staff;
            this.showFloor(f);
            this.host.install(w);
            this.announceFloor(w, index, f);
            return true;
        }
        const w = this.carryOver(
            (ch) =>
                new World(floorGameData(this.host.data, f, start), {
                    seed: this.host.nextSeed(),
                    encounter: false,
                    interior: true,
                    character: ch,
                    pools: f.pools,
                }),
        );
        for (const s of f.spawns) this.spawnFoe(w, s, s.level);
        this.sprung.clear();
        this.baseBlocked = w.grid.blocked.slice();
        this.stampDoors(w, f);
        this.placeStaff(w, f);
        this.showFloor(f);
        this.host.install(w);
        this.announceFloor(w, index, f);
        return true;
    }

    private spawnFoe(w: World, s: DungeonFloor['spawns'][number], level: number): void {
        const e = w.spawnEnemy(s.archetype, s.pos, level, null, s.guardian);
        if (!s.size) return;
        // El cuerpo crece menos que el modelo: el jugador tiene que poder rodearlo.
        e.size *= s.size;
        e.radius *= Math.sqrt(s.size);
    }

    /** ENSAYO-01: deja el piso solo con su guardián, al nivel pedido, y al jugador dentro de su sala. */
    stageGuardian(level: number): boolean {
        const f = this.floorData;
        const boss = f?.spawns.find((s) => s.guardian);
        if (!f || !boss) return false;
        const w = this.host.world();
        for (const e of [...w.enemies.list]) w.removeEnemy(e.id);
        w.placePlayer(this.edgeOfArena(f, boss.pos, (p) => w.grid.walkable(p), 'near'));
        this.spawnFoe(w, boss, level);
        return true;
    }

    private clock(): number {
        return this.host.now ? this.host.now() : performance.now() / 1000;
    }

    /** Guarda el piso actual tal como queda para volver a él (MUN-PERSIST-01). */
    private keepFloor(): void {
        if (this.floor === null) return;
        this.visited.set(this.floor, {
            world: this.host.world(),
            leftAt: this.clock(),
            baseBlocked: this.baseBlocked,
            sprung: [...this.sprung],
            staff: this.staff,
        });
    }

    private announceFloor(w: World, index: number, f: DungeonFloor): void {
        const def = this.def;
        this.host.view.rig.jumpTo(def.camera.distance);
        w.character.emit({
            type: 'zoneEnter',
            zoneId: def.id === CRYPT_DUNGEON_ID ? `crypt-${index + 1}` : `${def.id}-${index + 1}`,
            name: floorTitle(def, index),
            levelMin: f.def.levelMin,
            levelMax: f.def.levelMax,
            safe: false,
            dungeon: true,
        });
        this.host.floorEntered?.(def.id, index, index === def.floors.length - 1);
    }

    /**
     * CLA-CRIPTA2 (creador 2026-11-25): en cada piso, junto a la llegada desde arriba, el mercader
     * y el guía que devuelve al pueblo (`crypt: true` en merchants.json / npcs.json).
     */
    private placeStaff(w: World, floor: DungeonFloor): void {
        this.staff = [];
        // ISLA-NAV-01: al fondo del último piso, junto al jefe, espera quien saca a la boca.
        const exit = this.def.exitNpc;
        if (exit && !floor.downStairs) {
            const boss = floor.spawns.find((s) => s.guardian)?.pos ?? floor.arrivalFromAbove;
            const [spot] = cryptStaffSpots(
                this.edgeOfArena(floor, boss, (p) => w.grid.walkable(p), 'far'),
                1,
                (p) => w.grid.walkable(p),
                floor.chests.map((chest) => chest.pos),
            );
            if (spot && w.placeInteriorNpc(exit, null, spot)) this.staff.push(exit);
        }
        if (!this.def.staff) return;
        const c = w.content;
        const who: { id: string; merchantId: string | null }[] = [
            ...Object.values(c.merchants)
                .filter((m) => m.crypt)
                .map((m) => ({ id: m.id, merchantId: m.id })),
            ...Object.values(c.npcs)
                .filter((n) => n.crypt && n.merchantId === null)
                .map((n) => ({ id: n.id, merchantId: null })),
        ];
        const reserved = [
            floor.upStairs,
            ...(floor.downStairs ? [floor.downStairs] : []),
            floor.arrivalFromAbove,
            ...floor.chests.map((chest) => chest.pos),
            ...floor.breakables.map((breakable) => breakable.pos),
            ...floor.doors.map((door) => ({ x: door.x, y: door.y })),
        ];
        const spots = cryptStaffSpots(floor.arrivalFromAbove, who.length, (p) => w.grid.walkable(p), reserved);
        who.forEach((n, i) => {
            const spot = spots[i];
            if (spot && w.placeInteriorNpc(n.id, n.merchantId, spot)) this.staff.push(n.id);
        });
    }

    /** Sitio junto al muro de la sala del jefe, al fondo o del lado por el que se llega: al lado de él, su cuerpo lo tapaba. */
    private edgeOfArena(floor: DungeonFloor, boss: Vec2, walkable: (p: Vec2) => boolean, side: 'near' | 'far'): Vec2 {
        const ts = floor.tileSize;
        const room = floor.rooms.find(
            (r) =>
                boss.x >= r.x0 * ts && boss.x < (r.x0 + r.w) * ts && boss.y >= r.y0 * ts && boss.y < (r.y0 + r.h) * ts,
        );
        if (!room) return boss;
        const reach = (Math.min(room.w, room.h) / 2) * ts - 3;
        const from = floor.arrivalFromAbove;
        const reachOf = (p: Vec2): number => Math.hypot(p.x - from.x, p.y - from.y) * (side === 'far' ? 1 : -1);
        let best: Vec2 | null = null;
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const p = { x: boss.x + Math.cos(a) * reach, y: boss.y + Math.sin(a) * reach };
            if (!walkable(p)) continue;
            if (!best || reachOf(p) > reachOf(best)) best = p;
        }
        return best ?? boss;
    }

    /** ¿Hay pelea cerca del jugador? (el guía no saca a nadie en combate). */
    get fighting(): boolean {
        return this.isInCombat(this.host.world());
    }

    /** Cambio de piso tapado por la pantalla de carga; `index` null = salida a la superficie. */
    veil(kicker: string, index: number | null, work: () => void): void {
        const def = this.def;
        const f = index === null ? null : def.floors[index];
        if (!this.host.loading || (index !== null && !f)) {
            work();
            return;
        }
        const outside = def.mapa ?? this.host.world().zoneMap.zoneAt(entranceExit(def))?.id;
        // La pantalla de carga de la Cripta es la suya; las demás mazmorras usan la de su zona.
        const inner = def.id === CRYPT_DUNGEON_ID ? 'crypt' : outside;
        const zone = index === null ? outside : inner;
        const text =
            index === null
                ? { kicker, title: def.mapa === NAVIDAD_STONE ? NAVIDAD.nombre : 'La superficie', zone }
                : {
                      kicker,
                      title: floorTitle(def, index),
                      sub: f ? levelBand(f.levelMin, f.levelMax) : undefined,
                      zone: inner,
                  };
        this.host.loading(text, work);
    }

    /** Vuelve al mundo abierto delante de la boca de la cripta. */
    leave(): void {
        this.endStairWalk();
        if (!this.inside) return;
        this.keepFloor();
        const data = this.host.data;
        const start = entranceExit(this.def);
        if (this.def.mapa && this.host.returnToMap) {
            this.showOutdoor();
            this.host.view.rig.jumpTo(this.outdoorZoom);
            if (this.host.returnToMap(this.def, start)) return;
        }
        const w =
            this.host.resumeOutdoor?.(start) ??
            this.carryOver(
                (ch) =>
                    new World(
                        { ...data, zone: { ...data.zone, playerStart: start } },
                        {
                            seed: this.host.nextSeed(),
                            zones: true,
                            character: ch,
                            timeOfDay: this.host.world().timeOfDay,
                        },
                    ),
            );
        this.showOutdoor();
        this.host.install(w);
        this.host.view.rig.jumpTo(this.outdoorZoom);
    }

    /**
     * Mundo nuevo creado por `main` (reinicio o partida nueva): vuelve a dibujar
     * el mundo abierto sin construir otro `World`.
     */
    reset(): void {
        this.pending = null;
        this.endStairWalk();
        this.visited.clear();
        if (this.inside) {
            this.showOutdoor();
            this.host.view.rig.jumpTo(this.outdoorZoom);
        }
    }

    /** Crea el mundo siguiente conservando la vida y el recurso (el constructor los llena). */
    private carryOver(make: (ch: World['character']) => World): World {
        const ch = this.host.world().character;
        const health = ch.health;
        const resource = ch.resource;
        const w = make(ch);
        ch.health = Math.min(health, ch.maxHealth);
        ch.resource = Math.min(resource, ch.maxResource);
        return w;
    }

    private openChest(id: string, at: Vec2): void {
        if (this.host.world().character.spectral.active) return;
        if (this.opened.has(id) || this.floor === null) return;
        const w = this.host.world();
        const base = w.content.lootTables[this.floorData!.def.chestTable];
        if (!base) return;
        this.opened.add(id);
        this.floorView?.setOpened(id);
        const drop = rollLoot(w.rng, w.content, chestLootTable(base, this.floor, this.def.chest));
        if (drop.gold > 0) w.dropLoot(at, null, drop.gold);
        for (const it of drop.items) w.dropLoot(at, w.character.items.create(it.itemId, it.quantity));
    }

    /** Rejilla del piso con las puertas cerradas tapando su hueco. */
    private stampDoors(w: World, f: DungeonFloor): void {
        if (!this.baseBlocked) return;
        applyDoors(w.grid, this.baseBlocked, f, this.openedDoors, this.host.data.zone.navRadius);
    }

    private openDoor(id: string): void {
        const f = this.floorData;
        if (!f || this.openedDoors.has(id)) return;
        this.openedDoors.add(id);
        this.floorView?.setDoorOpen(id, true);
        this.stampDoors(this.host.world(), f);
    }

    /** Rompe una jarra o un barril: unas monedas, a veces un objeto y, de vez en cuando, un bicho. */
    private smash(id: string, at: Vec2): void {
        const f = this.floorData;
        const w = this.host.world();
        if (!f || this.floor === null || this.broken.has(id) || w.character.spectral.active) return;
        this.broken.add(id);
        const kind = f.breakables.find((b) => b.id === id)?.kind ?? 'jar';
        this.floorView?.setBroken(id);
        const base = w.content.lootTables[f.def.chestTable];
        if (base) {
            const drop = rollLoot(w.rng, w.content, breakableLootTable(base, this.floor, this.def));
            if (drop.gold > 0) w.dropLoot(at, null, drop.gold);
            for (const it of drop.items) w.dropLoot(at, w.character.items.create(it.itemId, it.quantity));
        }
        if (w.rng.chance(this.def.breakable.monsterChance)) {
            const list = f.def.spawns;
            const total = list.reduce((a, s) => a + s.weight, 0);
            let x = w.rng.next() * total;
            const s = list.find((e) => (x -= e.weight) < 0) ?? list[list.length - 1]!;
            w.spawnEnemy(s.archetype, at, w.rng.int(f.def.levelMin, f.def.levelMax) + s.levelBonus);
            w.character.emit({
                type: 'message',
                text: kind === 'jar' ? '¡Algo sale reptando de la jarra rota!' : '¡Algo salta del barril reventado!',
            });
        }
    }

    /** Al pisar una sala con emboscada, salen sus bichos (una vez por visita). */
    private checkAmbushes(): void {
        const f = this.floorData;
        if (!f || f.ambushes.length === 0) return;
        const w = this.host.world();
        if (!w.player.alive) return;
        for (const a of f.ambushes) {
            if (this.sprung.has(a.id) || !inRoom(f.rooms[a.room]!, f.tileSize, w.player.pos)) continue;
            this.sprung.add(a.id);
            for (const s of a.spawns) w.spawnEnemy(s.archetype, s.pos, s.level);
            w.character.emit({ type: 'message', text: '¡Emboscada! Algo se arrastra fuera de las sombras.' });
        }
    }

    private showFloor(f: DungeonFloor): void {
        const v = this.host.view;
        if (!this.inside) {
            this.outdoorZoom = v.rig.zoom;
            const outdoor: TransformNode[] = [
                v.ground,
                ...[...this.entrances.values()].flatMap((e) => e.getChildMeshes()),
            ];
            this.hiddenOutdoor = outdoor.filter((m) => m.isEnabled(false));
            for (const m of this.hiddenOutdoor) m.setEnabled(false);
            v.vegetation.setVisible(false);
            v.grassBlocks.setVisible(false);
            v.ambient.setVisible(false);
            this.host.water.setVisible(false);
            this.host.npcs.setVisible(false);
            this.host.landmarks.setVisible(false);
        }
        this.floorView?.dispose();
        this.floor = f.index;
        this.floorData = f;
        this.addGuardianChest();
        this.floorView = new DungeonFloorView(v.scene, this.def, f, this.opened, this.openedDoors, this.broken);
        // El piso siguiente ya tiene su kit leído cuando se baje.
        void loadDungeonKit(this.def.themes[this.def.floors[f.index + 1]?.theme ?? '']?.kit);
        this.host.ground.flatHeight = 0;
        v.atmosphere.setInterior(themedLight(this.def.light, f.theme), this.floorView.lamps);
        v.rig.blockers = this.floorView.blockers;
        v.rig.blockerMode = 'inside';
        v.rig.distanceCap = this.def.camera.maxDistance;
        this.guardianExit = null;
        this.showGuardianExit();
    }

    /** PN1-26b: pone el hilo de retorno junto al guardián si ya cayó en este piso (también al volver). */
    private showGuardianExit(): void {
        const floor = this.floor;
        if (floor === null || !this.floorData || this.guardianExit || !this.defeatedGuardians.has(floor)) return;
        const guardian = this.floorData.spawns.find((s) => s.guardian);
        if (!guardian) return;
        const at = guardianExitPoint(this.floorData, guardian.pos);
        if (!at) return;
        this.guardianExit = at;
        this.floorView?.addReturn(at, at);
    }

    /** Cofre del guardián ya vencido y sin abrir: vuelve a la lista del piso. Devuelve el que añade. */
    private addGuardianChest(): { id: string; pos: Vec2 } | null {
        const f = this.floorData;
        if (!f || !this.defeatedGuardians.has(f.index)) return null;
        const id = `guardian:${f.index}`;
        const at = f.spawns.find((s) => s.guardian)?.pos;
        if (!at || this.opened.has(id) || f.chests.some((c) => c.id === id)) return null;
        const chest = { id, pos: { ...at } };
        f.chests.push(chest);
        return chest;
    }

    /** ¿Hay enemigos peleando cerca del jugador? */
    private isInCombat(w: World): boolean {
        const p = w.player.pos;
        for (const e of w.enemies.list) {
            if (ENGAGED_STATES.has(e.state) && Math.hypot(e.pos.x - p.x, e.pos.y - p.y) <= 20) return true;
        }
        return false;
    }

    /** Serializa el estado actual del piso para el guardado. */
    toSaveState(): DungeonSaveState | null {
        if (this.floor === null) return null;
        return {
            dungeon: this.def.id,
            floor: this.floor,
            opened: [...this.opened],
            openedDoors: [...this.openedDoors],
            broken: [...this.broken],
            sprung: [...this.sprung],
            defeatedGuardians: [...this.defeatedGuardians],
        };
    }

    /** Restaura el estado de un guardado. */
    restoreState(state: DungeonSaveState | null | undefined): void {
        if (!state) return;
        this.opened.clear();
        this.openedDoors.clear();
        this.broken.clear();
        this.sprung.clear();
        this.defeatedGuardians.clear();
        for (const id of state.opened) this.opened.add(id);
        for (const id of state.openedDoors) this.openedDoors.add(id);
        for (const id of state.broken) this.broken.add(id);
        for (const id of state.sprung) this.sprung.add(id);
        for (const f of state.defeatedGuardians ?? []) this.defeatedGuardians.add(f);
        // El piso ya está montado (`enter` corre antes): hay que ponerle encima lo que traía el guardado. Sin esto
        // las puertas abiertas seguían cerrando el paso y el guardián vencido se quedaba sin hilo ni cofre.
        if (this.floorData) {
            const chest = this.addGuardianChest();
            if (chest) this.floorView?.addChest(chest.id, chest.pos);
            for (const id of this.opened) this.floorView?.setOpened(id);
            for (const id of this.openedDoors) this.floorView?.setDoorOpen(id, true);
            for (const id of this.broken) this.floorView?.setBroken(id);
            this.stampDoors(this.host.world(), this.floorData);
        }
        this.showGuardianExit();
    }

    /** Limpia el estado al salir a la superficie. */
    clearState(): void {
        this.opened.clear();
        this.openedDoors.clear();
        this.broken.clear();
        this.sprung.clear();
        this.defeatedGuardians.clear();
    }

    /**
     * (DUN-07) Comprueba cada frame si el guardián del piso actual acaba de morir.
     * Si es así, aparece el cofre de recompensa y se emite el aviso.
     */
    private checkGuardianDefeated(): void {
        const floor = this.floor;
        if (floor === null || !this.floorData) return;
        // Ya recompensado este piso.
        if (this.defeatedGuardians.has(floor)) return;
        const world = this.host.world();
        const guardianSpawn = this.floorData.spawns.find((s) => s.guardian);
        if (!guardianSpawn) return;
        // Buscar el enemigo guardián muerto.
        for (const e of world.enemies.list) {
            if (e.guardian && e.state === 'dead' && e.def.id === guardianSpawn.archetype) {
                this.defeatedGuardians.add(floor);
                // Colocar el cofre de recompensa en la posición del guardián.
                const chestId = `guardian:${floor}`;
                if (!this.opened.has(chestId)) {
                    this.floorData.chests.push({ id: chestId, pos: { ...guardianSpawn.pos } });
                    this.floorView?.addChest(chestId, guardianSpawn.pos);
                }
                this.showGuardianExit();
                // Emitir el aviso «Piso N superado».
                const floorNum = floor + 1;
                world.character.emit({
                    type: 'guardianDefeated',
                    floor,
                    archetype: guardianSpawn.archetype,
                    level: guardianSpawn.level,
                });
                break;
            }
        }
    }

    /**
     * (DUN-07) Llamado desde main.ts cuando se detecta un guardián muerto.
     * La lógica real está en checkGuardianDefeated(), que se llama cada frame.
     * Este método es un respaldo por si el frame no llega a tiempo.
     */
    onGuardianDefeated(_archetype: string): void {
        // La lógica está en checkGuardianDefeated() que se ejecuta cada frame.
        // Este método se llama desde main.ts como respaldo inmediato.
        const floor = this.floor;
        if (floor === null || !this.floorData) return;
        if (this.defeatedGuardians.has(floor)) return;
        const guardianSpawn = this.floorData.spawns.find((s) => s.guardian);
        if (!guardianSpawn) return;
        this.defeatedGuardians.add(floor);
        const chestId = `guardian:${floor}`;
        if (!this.opened.has(chestId)) {
            this.floorData.chests.push({ id: chestId, pos: { ...guardianSpawn.pos } });
            this.floorView?.addChest(chestId, guardianSpawn.pos);
        }
        this.showGuardianExit();
        const floorNum = floor + 1;
        this.host.world().character.emit({
            type: 'guardianDefeated',
            floor,
            archetype: guardianSpawn.archetype,
            level: guardianSpawn.level,
        });
    }

    private showOutdoor(): void {
        const v = this.host.view;
        for (const id of this.staff) this.host.npcs.forget(id);
        this.staff = [];
        this.floorView?.dispose();
        this.floorView = null;
        this.floorData = null;
        this.guardianExit = null;
        this.baseBlocked = null;
        this.floor = null;
        for (const m of this.hiddenOutdoor) m.setEnabled(true);
        this.hiddenOutdoor = [];
        v.vegetation.setVisible(true);
        v.grassBlocks.setVisible(true);
        v.ambient.setVisible(true);
        this.host.water.setVisible(true);
        this.host.npcs.setVisible(true);
        this.host.landmarks.setVisible(true);
        this.host.ground.flatHeight = null;
        v.atmosphere.setInterior(null);
        v.rig.blockers = v.vegetation.solids;
        v.rig.blockerMode = 'ray';
        v.rig.distanceCap = null;
    }
}
