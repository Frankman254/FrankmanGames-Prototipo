// Desplazamientos de combate (ARQ-09, extraído de `World`): empujar, atraer, saltar,
// teletransportar, intercambiar y levantar muros. Sin DOM ni Babylon. `World` da un
// `DisplacementHost` estrecho y sigue siendo quien sabe de quién es cada cuerpo.
// Las funciones que solo calculan (`blinkPoint`, `teleportPoint`, `pullDistance`…) las usa
// también la vista previa, para que enseñe lo mismo que hará el hechizo.
import type { Actor } from '../rpg/actor';
import { EnemyActor } from '../rpg/enemy';
import type { EnemySystem } from './enemies';
import type { GameEvent } from './events';
import { slide } from './movement';
import type { NavGrid } from './navGrid';
import type { PlayerSlot } from './participants';
import { clamp, copy, dist, type Vec2 } from '../core/vec2';
import { wallDistance, type Wall, type WallSpec, type WallSystem } from './walls';
import type { Player } from './world';

/** Paso (m) con el que se avanza en línea recta sin atravesar paredes. */
const MOVE_STEP = 0.25;

/** Cuerpo que se puede mover: su sitio y el camino que llevaba. */
export interface MovableBody {
    pos: Vec2;
    path: Vec2[];
}

/** Lo mínimo que `Displacement` necesita de `World`. */
export interface DisplacementHost {
    readonly grid: NavGrid;
    readonly zone: { width: number; depth: number; originX?: number; originY?: number };
    /** Cuerpo del participante que se está simulando ahora. */
    readonly player: Player;
    readonly slots: readonly PlayerSlot[];
    readonly enemies: EnemySystem;
    readonly walls: WallSystem;
    bodyOf(a: Actor): MovableBody | null;
    radiusOf(a: Actor): number;
    isImmune(a: Actor): boolean;
    emit(e: GameEvent): void;
}

export class Displacement {
    constructor(private readonly host: DisplacementHost) {}

    private isStationaryEnemy(a: Actor): boolean {
        return a instanceof EnemyActor && a.body.def.speed === 0;
    }

    /** Mueve en línea recta por pasos cortos, deslizando por paredes. */
    push(body: { pos: Vec2 }, dir: number, distance: number): void {
        const n = Math.max(1, Math.ceil(distance / MOVE_STEP));
        const sx = (Math.cos(dir) * distance) / n;
        const sy = (Math.sin(dir) * distance) / n;
        for (let i = 0; i < n; i++) body.pos = slide(this.host.grid, body.pos, { x: body.pos.x + sx, y: body.pos.y + sy });
    }

    /** Rumbo con el que un empujón aleja `pos` de `from`. */
    awayFrom(pos: Vec2, from: Vec2): number {
        const dx = pos.x - from.x;
        const dy = pos.y - from.y;
        return dx * dx + dy * dy > 1e-9 ? Math.atan2(dy, dx) : this.host.player.facing;
    }

    /** Empuja a `t` desde `from` por `distance` metros. Devuelve la distancia no recorrida (0 si llegó). */
    knockback(t: Actor, from: Vec2, distance: number): number {
        const b = this.host.bodyOf(t);
        if (!b || !t.alive || this.isStationaryEnemy(t) || this.host.isImmune(t)) return 0;
        const posBefore = copy(b.pos);
        const dir = this.awayFrom(b.pos, from);
        this.push(b, dir, distance);
        const actual = dist(posBefore, b.pos);
        b.path.length = 0;
        return Math.max(0, distance - actual);
    }

    dash(caster: Actor, dir: number, distance: number): void {
        const b = this.host.bodyOf(caster);
        if (!b) return;
        this.push(b, dir, distance);
        b.path.length = 0;
        if (b === this.host.player) this.host.player.moveTarget = null;
    }

    /** Pone un cuerpo en `to` sin interpolar (teletransportes, intercambios, retroceso). */
    place(a: Actor, b: { pos: Vec2; path: Vec2[] }, to: Vec2): void {
        const from = copy(b.pos);
        b.pos = copy(to);
        b.path.length = 0;
        if (b === this.host.player) {
            this.host.player.prevPos = copy(to);
            this.host.player.moveTarget = null;
        } else if ('prevPos' in b) {
            (b as { prevPos: Vec2 }).prevPos = copy(to);
        }
        this.host.emit({ type: 'teleport', from, to: copy(to), entityId: a.id });
    }

    /** Blink: al punto apuntado (como mucho `maxDistance`), sin línea de visión; si no se pisa, a la celda libre más cercana. */
    blink(caster: Actor, aim: Vec2, maxDistance: number): void {
        const b = this.host.bodyOf(caster);
        if (!b) return;
        const to = this.blinkPoint(b.pos, aim, maxDistance);
        if (to) this.place(caster, b, to);
    }

    blinkPoint(from: Vec2, aim: Vec2, maxDistance: number): Vec2 | null {
        const z = this.host.zone;
        const d = dist(from, aim);
        const k = d > maxDistance ? maxDistance / d : 1;
        const ox = z.originX ?? 0;
        const oy = z.originY ?? 0;
        const to = {
            x: clamp(from.x + (aim.x - from.x) * k, ox, ox + z.width),
            y: clamp(from.y + (aim.y - from.y) * k, oy, oy + z.depth),
        };
        if (this.host.grid.walkable(to)) return to;
        const cell = this.host.grid.nearestWalkable(to);
        return cell === -1 ? null : this.host.grid.center(cell);
    }

    /** Intercambio de posiciones con el objetivo (no con uno inmune). */
    swap(caster: Actor, target: Actor): void {
        if (caster === target || !target.alive || this.isStationaryEnemy(target) || this.host.isImmune(target)) return;
        const a = this.host.bodyOf(caster);
        const b = this.host.bodyOf(target);
        if (!a || !b) return;
        const pa = copy(a.pos);
        this.place(caster, a, b.pos);
        this.place(target, b, pa);
    }

    /** Atrae al objetivo hacia el lanzador hasta `distance` m, parándose al tocarlo. */
    pull(caster: Actor, target: Actor, distance: number): void {
        if (caster === target || !target.alive || this.isStationaryEnemy(target) || this.host.isImmune(target)) return;
        const c = this.host.bodyOf(caster);
        const b = this.host.bodyOf(target);
        if (!c || !b) return;
        const move = this.pullDistance(b.pos, c.pos, this.host.radiusOf(caster) + this.host.radiusOf(target), distance);
        if (move <= 0) return;
        this.push(b, Math.atan2(c.pos.y - b.pos.y, c.pos.x - b.pos.x), move);
        b.path.length = 0;
    }

    /** Atrae al objetivo hacia un punto del suelo (el centro de un área), sin pasarse. */
    pullTo(target: Actor, to: Vec2, distance: number): void {
        const b = this.host.bodyOf(target);
        if (!b || !target.alive || this.isStationaryEnemy(target) || this.host.isImmune(target)) return;
        // Se para a un cuerpo del centro, por el lado en que estaba: si todos cayeran en el mismo punto,
        // al separarse quedarían en fila en vez de apiñados.
        const move = Math.min(distance, dist(b.pos, to) - this.host.radiusOf(target));
        if (move <= 1e-3) return;
        this.push(b, Math.atan2(to.y - b.pos.y, to.x - b.pos.x), move);
        b.path.length = 0;
    }

    pullDistance(pos: Vec2, to: Vec2, radii: number, distance: number): number {
        return Math.min(distance, Math.max(0, dist(pos, to) - radii - 0.05));
    }

    /** El lanzador salta hacia atrás, lejos del punto apuntado (o de espaldas, si apunta a sus pies). */
    recoil(caster: Actor, aim: Vec2, distance: number): void {
        const b = this.host.bodyOf(caster);
        if (!b) return;
        this.push(b, this.recoilDir(b.pos, aim, b === this.host.player ? this.host.player.facing : 0), distance);
        b.path.length = 0;
        if (b === this.host.player) this.host.player.moveTarget = null;
    }

    /**
     * RD-06: levanta un muro donde estaba el lanzador, de cara a `dir`. Quien quede dentro sale
     * hacia el lado en que estaba, y los enemigos vuelven a buscar camino para rodearlo.
     */
    raiseWall(at: Vec2, dir: number, spec: WallSpec): void {
        const w = this.host.walls.add(at, dir, spec);
        const bodies: { pos: Vec2; path: Vec2[] }[] = this.host.enemies.list.filter((e) => e.state !== 'dead');
        for (const s of this.host.slots) bodies.push(s.player);
        for (const b of bodies) this.leaveWall(w, b);
        for (const e of this.host.enemies.list) {
            if (e.state === 'dead' || dist(e.pos, w.center) > 40) continue;
            e.path.length = 0;
            e.repathTimer = 0;
        }
    }

    private leaveWall(w: Wall, b: { pos: Vec2; path: Vec2[] }): void {
        if (this.host.grid.walkable(b.pos)) return;
        const reach = w.thickness / 2 + this.host.grid.cellSize * 2 + 2;
        if (wallDistance(w, b.pos) > reach) return;
        const c = Math.cos(w.dir);
        const s = Math.sin(w.dir);
        const side = (b.pos.x - w.center.x) * c + (b.pos.y - w.center.y) * s >= 0 ? 1 : -1;
        for (let d = MOVE_STEP; d <= w.thickness + 2 * reach; d += MOVE_STEP) {
            const p = { x: b.pos.x + side * c * d, y: b.pos.y + side * s * d };
            if (this.host.grid.walkable(p)) {
                b.pos = p;
                b.path.length = 0;
                return;
            }
        }
    }

    recoilDir(pos: Vec2, aim: Vec2, facing: number): number {
        const dx = pos.x - aim.x;
        const dy = pos.y - aim.y;
        return dx * dx + dy * dy > 1e-6 ? Math.atan2(dy, dx) : facing + Math.PI;
    }

    /** Teletransporte hacia el punto apuntado (como mucho `maxDistance`), al último punto caminable con línea de visión. */
    teleport(caster: Actor, aim: Vec2, dir: number, maxDistance: number): void {
        const b = this.host.bodyOf(caster);
        if (!b) return;
        this.place(caster, b, this.teleportPoint(copy(b.pos), aim, dir, maxDistance));
    }

    teleportPoint(from: Vec2, aim: Vec2, dir: number, maxDistance: number): Vec2 {
        for (let d = Math.min(maxDistance, dist(from, aim)); d > 0; d -= MOVE_STEP) {
            const p = { x: from.x + Math.cos(dir) * d, y: from.y + Math.sin(dir) * d };
            if (this.host.grid.walkable(p) && this.host.grid.lineOfSight(from, p)) return p;
        }
        return from;
    }
}
