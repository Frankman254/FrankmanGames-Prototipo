// Lleva la protección de los jefes que pelean ahora (`bossSeal.ts`): la crea al empezar la pelea, pone
// sus objetos y guardias, y la olvida si el jefe cae o vuelve a su sitio. Sin DOM ni Babylon.
import type { Vec2 } from '../core/vec2';
import { BOSS_SEALS, BossSeal, sealOf, sealSpots, type SealDef, type SealKind, type SealObject } from './bossSeal';
import type { Enemy, EnemySystem } from './enemies';
import type { GameEvent } from './events';
import type { NavGrid } from './navGrid';
import type { PlacedShape } from './shapes';

export interface SealHost {
    readonly grid: NavGrid;
    readonly enemies: EnemySystem;
    /** Posición de cada participante con vida. */
    players(): Vec2[];
    /** Pone `count` guardias alrededor del jefe y devuelve sus ids. */
    spawnGuards(boss: Enemy, archetype: string, count: number, distance: number): number[];
    /** Deja al jefe sin moverse ni actuar unos segundos. */
    stun(boss: Enemy, seconds: number): void;
    emit(e: GameEvent): void;
}

/** Lo que enseñan la barra del jefe y el dibujo de los objetos. */
export interface SealView {
    enemyId: number;
    sealed: boolean;
    /** Parte del daño que le entra protegido (0 = ninguna). */
    leak: number;
    text: string;
    kind: SealKind;
    done: number;
    total: number;
    /** Segundos que le quedan abierto (0 si está protegido). */
    openLeft: number;
    objects: readonly SealObject[];
}

export class SealKeeper {
    private readonly live = new Map<number, { seal: BossSeal; guards: number[]; turn: number }>();
    private blows = new Map<number, PlacedShape[]>();

    constructor(
        private readonly host: SealHost,
        private readonly defs: ReadonlyMap<string, SealDef> = BOSS_SEALS,
    ) {}

    /** Parte del daño que recibe este enemigo ahora: 0 si no le entra nada, 1 si está abierto o no es de estos. */
    damageShare(enemyId: number): number {
        const seal = this.live.get(enemyId)?.seal;
        return seal?.sealed ? (seal.def.deja ?? 0) : 1;
    }

    /** Un ataque avisado de un enemigo acaba de caer. */
    blow(e: Enemy, shape: PlacedShape): void {
        if (!this.live.has(e.id)) return;
        const list = this.blows.get(e.id);
        if (list) list.push(shape);
        else this.blows.set(e.id, [shape]);
    }

    tick(dt: number): void {
        for (const e of this.host.enemies.list) {
            const def = sealOf(e, this.defs);
            if (!def) continue;
            const fighting = e.state !== 'idle' && e.state !== 'dead' && !e.returning;
            const cur = this.live.get(e.id);
            if (!fighting) {
                if (cur) this.forget(e.id);
                continue;
            }
            const entry = cur ?? { seal: new BossSeal(def), guards: [], turn: 0 };
            if (!cur) this.live.set(e.id, entry);
            if (entry.seal.needsSetup) this.setup(e, entry);
            const what = entry.seal.tick(dt, {
                boss: { pos: e.pos, radius: e.radius },
                players: this.host.players(),
                blows: this.blows.get(e.id) ?? [],
                guards: entry.guards.filter((id) => this.alive(id)).length,
            });
            if (what === 'open' && def.aturde) this.host.stun(e, def.aturde);
            if (what) this.host.emit({ type: 'bossSeal', enemyId: e.id, state: what });
        }
        for (const id of this.live.keys()) if (!this.host.enemies.get(id)) this.forget(id);
        this.blows.clear();
    }

    views(): SealView[] {
        return [...this.live].map(([enemyId, { seal }]) => ({
            enemyId,
            sealed: seal.sealed,
            leak: seal.def.deja ?? 0,
            text: seal.step.texto,
            kind: seal.step.tipo,
            done: seal.done,
            total: seal.step.cantidad,
            openLeft: seal.openLeft,
            objects: seal.objects,
        }));
    }

    private alive(id: number): boolean {
        const m = this.host.enemies.get(id);
        return m !== undefined && m.state !== 'dead';
    }

    /** Se acabó la pelea: los guardias que queden se van con ella. */
    private forget(enemyId: number): void {
        for (const id of this.live.get(enemyId)?.guards ?? []) {
            const m = this.host.enemies.get(id);
            if (!m || m.state === 'dead') continue;
            m.state = 'dead';
            m.stateTime = 0;
            m.path.length = 0;
        }
        this.live.delete(enemyId);
    }

    private setup(e: Enemy, entry: { seal: BossSeal; guards: number[]; turn: number }): void {
        const step = entry.seal.step;
        // Los guardias de antes que sigan vivos cuentan: no se amontonan.
        entry.guards = entry.guards.filter((id) => this.alive(id));
        if (step.tipo === 'guardias') {
            const missing = step.cantidad - entry.guards.length;
            if (missing > 0) entry.guards.push(...this.host.spawnGuards(e, step.guardia!, missing, step.distancia));
            entry.seal.setup([]);
            return;
        }
        const grid = this.host.grid;
        entry.turn += 1.1;
        const spots = sealSpots(e.pos, step.puestos!, step.distancia, e.facing + entry.turn, (p) => {
            const cell = grid.nearestWalkable(p, 3);
            if (cell < 0) return null;
            const at = grid.center(cell);
            return grid.lineOfSight(e.pos, at) ? at : null;
        });
        entry.seal.setup(spots);
    }
}
