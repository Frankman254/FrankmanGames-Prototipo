// HZ-PUL-FX: pinta la firma de cada hechizo (data/spell-fx.json → `signatures`) con las piezas
// compartidas de `FxPieces`: qué sale del lanzador, cómo se cubre el área real, qué vuela y cómo
// golpea. Las medidas del área son siempre las del hechizo; aquí sólo se decide el aspecto.
import { Vector3, type Scene } from '@babylonjs/core';
import type { ShapeDef } from '../../data/schema';
import type { AirPattern, GroundPattern, PieceDef, SpellSignature } from '../../data/spellFxTypes';
import type { Rgb } from '../../world/dayNight';
import { arcPoint } from './arcShot';
import { FxPieces, type AirLook } from './fxPieces';
import { particleDetail } from './particles';

/** Lanzador de un hechizo en el momento de soltarlo. */
export interface CasterPose {
    x: number;
    z: number;
    dir: number;
    hand: Vector3;
    /** ¿Es el jugador de esta pantalla? Los demás se ven más tenues y con menos piezas. */
    own: boolean;
}

/** Proyectil con silueta: teledirigido (`target`) o en parábola hasta un punto. */
interface Shot {
    at: Vector3;
    last: Vector3;
    dir: Vector3;
    pattern: AirPattern;
    width: number;
    length: number;
    color: Rgb;
    alpha: number;
    trail: number;
    target?: { id: number; speed: number };
    arc?: { from: Vector3; to: Vector3; apex: number; t: number; total: number };
}

const OTHER_ALPHA = 0.6;
const OTHER_COUNT = 0.5;
/** Un mismo golpe sobre el mismo objetivo no se repinta antes de este tiempo (s). */
const HIT_GAP = 0.09;
/** Segundos en los que un golpe del mismo hechizo cuenta como salto de la cadena. */
const CHAIN_WINDOW = 0.6;
/** Golpes con piezas propias por fotograma: con una multitud, los que sobran sólo echan chispas. */
const HITS_PER_FRAME = 14;
const MAX_SHOTS = 48;
const TRAIL_EVERY = 0.03;

/** ¿Está el punto local (x hacia delante) dentro de la forma? Mismas cuentas que `sim/shapes`. */
export function insideShape(s: ShapeDef, x: number, y: number): boolean {
    const r = Math.hypot(x, y);
    switch (s.type) {
        case 'circle':
            return r <= s.radius;
        case 'cone':
            return r <= s.length && Math.abs(Math.atan2(y, x)) <= (s.angleDeg * Math.PI) / 360;
        case 'line':
            return x >= 0 && x <= s.length && Math.abs(y) <= s.width / 2;
        case 'square':
            return Math.max(Math.abs(x), Math.abs(y)) <= s.size / 2;
        default: {
            const w = (s.width ?? 1) / 2;
            const bar = (a: number, b: number): boolean => Math.abs(a) <= s.arm && Math.abs(b) <= w;
            if (bar(x, y) || bar(y, x)) return true;
            if (s.type === 'cross') return false;
            const p = (x + y) * Math.SQRT1_2;
            const q = (y - x) * Math.SQRT1_2;
            return bar(p, q) || bar(q, p);
        }
    }
}

/** Alcance de la forma desde su origen (m). */
export function shapeReach(s: ShapeDef): number {
    if (s.type === 'circle') return s.radius;
    if (s.type === 'cone' || s.type === 'line') return s.length;
    return s.type === 'square' ? s.size / 2 : s.arm;
}

export class SignatureFx {
    readonly pieces: FxPieces;
    private shots: Shot[] = [];
    private readonly lastHit = new Map<string, number>();
    private readonly chains = new Map<string, { t: number; id: number; at: Vector3 }>();
    private hitsLeft = HITS_PER_FRAME;
    private readonly a = new Vector3();
    private readonly b = new Vector3();

    constructor(
        scene: Scene,
        private readonly signatures: Record<string, SpellSignature>,
        private readonly height: (x: number, z: number) => number,
        private readonly posOf: (id: number, out: Vector3) => Vector3 | null,
    ) {
        this.pieces = new FxPieces(scene, height);
    }

    get(id: string | null): SpellSignature | null {
        return id !== null && Object.hasOwn(this.signatures, id) ? this.signatures[id]! : null;
    }

    get flying(): number {
        return this.shots.length;
    }

    private look(p: PieceDef, color: Rgb, own: boolean, delay: number): AirLook {
        return {
            pat: p.pattern as AirPattern,
            color: p.color ?? color,
            alpha: p.alpha * (own ? 1 : OTHER_ALPHA),
            seconds: p.seconds,
            delay: delay + p.delay,
            curve: p.curve,
        };
    }

    /**
     * Pinta una pieza en (x, z). Con `shape`, `fill` reparte por el área real y cada tarjeta sale
     * cuando la alcanza el frente (`frontSeconds`).
     */
    private piece(
        p: PieceDef,
        color: Rgb,
        x: number,
        z: number,
        dir: number,
        own: boolean,
        delay: number,
        shape: ShapeDef | null,
        frontSeconds: number,
        scale = 1,
    ): void {
        const reach = p.radius ?? (shape ? shapeReach(shape) : 0.6);
        const cos = Math.cos(dir);
        const sin = Math.sin(dir);
        const look = this.look(p, color, own, delay);
        const w = p.width * scale;
        const h = p.height * scale;
        if (p.form === 'mark') {
            this.pieces.area({ type: 'circle', radius: reach * scale }, x, z, dir, {
                pat: p.pattern as GroundPattern,
                motion: 'expand',
                front: 0.3,
                color: look.color,
                alpha: look.alpha,
                seconds: p.seconds,
                delay: look.delay,
                own,
                plain: true,
            });
            return;
        }
        if (p.form === 'curtain') {
            const sweep = (p.sweep * Math.PI) / 180;
            this.pieces.curtain(x, this.height(x, z) + p.lift, z, reach, h, look, dir - sweep / 2, sweep);
            return;
        }
        if (p.form === 'slash') {
            const sweep = (p.sweep * Math.PI) / 180;
            for (let i = 0; i < p.count; i++)
                this.pieces.slash(
                    x,
                    this.height(x, z) + p.lift,
                    z,
                    dir + (p.count > 1 ? (i / p.count) * Math.PI * 2 : 0),
                    reach * scale,
                    Math.max(0, reach - p.width) * scale,
                    sweep,
                    p.rise * 0.2,
                    { ...look, delay: look.delay + i * 0.05 },
                );
            return;
        }
        // Tarjetas sueltas: la densidad de partículas del jugador manda en las que vuelan.
        const loose = p.form === 'fly' || p.form === 'fall';
        const share =
            (loose ? particleDetail.density : Math.max(0.4, particleDetail.density)) * (own ? 1 : OTHER_COUNT);
        const n =
            p.form === 'glyph'
                ? p.count
                : loose
                  ? Math.round(p.count * share)
                  : Math.max(1, Math.round(p.count * share));
        for (let i = 0; i < n; i++) {
            let lx = 0;
            let ly = 0;
            let u = 0;
            const turn = (i / n) * Math.PI * 2 + (i * 0.7 + 0.3) * 0.35;
            if (p.place === 'fill' && shape && p.radius === undefined) {
                for (let k = 0; k < 14; k++) {
                    const rr = Math.sqrt(Math.random()) * reach * 0.94;
                    const an =
                        shape.type === 'cone'
                            ? ((Math.random() - 0.5) * shape.angleDeg * Math.PI) / 180
                            : Math.random() * Math.PI * 2;
                    lx = shape.type === 'line' ? Math.random() * reach : Math.cos(an) * rr;
                    ly = shape.type === 'line' ? (Math.random() - 0.5) * shape.width : Math.sin(an) * rr;
                    if (insideShape(shape, lx, ly)) break;
                }
                u = Math.hypot(lx, ly) / reach;
            } else if (p.place === 'ring') {
                const cone = shape?.type === 'cone' && p.radius === undefined ? (shape.angleDeg * Math.PI) / 180 : 0;
                const an = cone ? ((i + 0.5) / n - 0.5) * cone : turn;
                lx = Math.cos(an) * reach;
                ly = Math.sin(an) * reach;
                u = 1;
            } else if (p.place === 'ahead') {
                lx = ((i + 0.5) / n) * reach;
                u = lx / Math.max(reach, 0.1);
            } else if (p.radius !== undefined && p.place === 'fill') {
                const rr = Math.sqrt(Math.random()) * reach;
                lx = Math.cos(turn) * rr;
                ly = Math.sin(turn) * rr;
            }
            const wx = x + lx * cos - ly * sin;
            const wz = z + lx * sin + ly * cos;
            const y = this.height(wx, wz) + p.lift;
            const vary = 0.75 + Math.random() * 0.5;
            const l = {
                ...look,
                delay: look.delay + u * frontSeconds + (p.form === 'glyph' ? i * 0.12 : Math.random() * 0.05),
            };
            if (p.form === 'cards') {
                this.pieces.card(wx, y - 0.05, wz, w * vary, h * vary, true, l, [0, p.rise, 0]);
            } else if (p.form === 'fall') {
                // Cae desde `rise` metros y llega al suelo al acabar su vida.
                const from = Math.max(1, p.rise);
                l.delay = Math.max(0, l.delay - p.seconds) + Math.random() * 0.25;
                this.pieces.card(wx, y + from, wz, w, h, true, l, [0, -from / p.seconds, 0], 0);
            } else if (p.form === 'glyph') {
                this.pieces.card(wx, y, wz, w, h, false, l, [0, p.rise, 0], 0);
            } else {
                // Salen en todas direcciones (o en el abanico del cono) desde su sitio.
                const flat = Math.hypot(lx, ly);
                const an =
                    flat > 0.05 && p.place !== 'ahead'
                        ? Math.atan2(ly, lx) + dir
                        : shape?.type === 'line'
                          ? dir
                          : shape?.type === 'cone'
                            ? dir + ((Math.random() - 0.5) * shape.angleDeg * Math.PI) / 180
                            : turn + dir;
                const v = p.speed * (0.6 + Math.random() * 0.8);
                this.pieces.card(
                    wx,
                    y + Math.random() * 0.2,
                    wz,
                    w * vary,
                    h * vary,
                    false,
                    l,
                    [Math.cos(an) * v, p.rise * (0.5 + Math.random()), Math.sin(an) * v],
                    p.pattern === 'arrow' || p.pattern === 'drop' ? 0 : Math.random() * 6.28,
                );
            }
        }
    }

    /**
     * Lanzamiento. `shape`/`at` es el área real colocada (null si no la hay); `travel`, los segundos
     * que tarda en llegar el golpe; `target`, el objetivo de los hechizos de uno solo.
     */
    cast(
        id: string,
        sig: SpellSignature,
        who: CasterPose,
        shape: ShapeDef | null,
        at: { x: number; z: number },
        travel: number,
        target: { id: number; speed: number | null } | null,
        /** El hechizo no hace daño: su golpe se pinta ya, sobre el objetivo o sobre el lanzador. */
        blessing: boolean,
        /** m/s del frente en líneas y conos con proyectil (null = al instante). */
        frontSpeed: number | null,
        /** Dónde ha quedado el lanzador si el hechizo lo ha trasladado: la salida se repite allí. */
        arrived: { x: number; z: number } | null = null,
    ): void {
        const c = sig.color;
        // Forma propia del lanzador para las piezas de salida: si el área sale de él, la misma.
        for (const p of sig.cast)
            this.piece(p, c, who.x, who.z, who.dir, who.own, 0, at.x === who.x && at.z === who.z ? shape : null, 0);
        if (arrived) for (const p of sig.cast) this.piece(p, c, arrived.x, arrived.z, who.dir, who.own, 0, null, 0);
        if (shape && sig.area) {
            const reach = shapeReach(shape);
            const front = frontSpeed ? reach / frontSpeed : sig.area.seconds * sig.area.front;
            const seconds = frontSpeed ? front + sig.area.seconds * (1 - sig.area.front) : sig.area.seconds;
            this.pieces.area(shape, at.x, at.z, who.dir, {
                pat: sig.area.pattern,
                motion: sig.area.motion,
                front: Math.min(1, front / seconds),
                color: c,
                alpha: sig.area.alpha * (who.own ? 1 : OTHER_ALPHA),
                seconds,
                delay: travel,
                own: who.own,
            });
            const wave =
                sig.area.motion === 'expand' || sig.area.motion === 'advance' ? front * (frontSpeed ? 1 : 0.6) : 0;
            for (const p of sig.land) this.piece(p, c, at.x, at.z, who.dir, who.own, travel, shape, wave);
        }
        if (sig.shot && travel > 0) {
            const to = new Vector3(at.x, this.height(at.x, at.z) + 0.1, at.z);
            const dist = Math.hypot(to.x - who.hand.x, to.z - who.hand.z);
            this.shoot(sig, who, {
                arc: {
                    from: who.hand.clone(),
                    to,
                    apex: sig.shot.arc ? Math.min(3.5, 0.5 + dist * 0.25) : 0.1,
                    t: 0,
                    total: travel,
                },
            });
        }
        if (target) {
            if (sig.shot && target.speed) this.shoot(sig, who, { target: { id: target.id, speed: target.speed } });
            else if (sig.link && this.posOf(target.id, this.a)) this.tie(sig, who.hand, this.a, who.own);
            if (sig.link?.chain && this.posOf(target.id, this.a))
                this.chains.set(id, { t: this.pieces.time - 10, id: target.id, at: this.a.clone() });
        }
        if (blessing) {
            const on = target && this.posOf(target.id, this.a) ? { x: this.a.x, z: this.a.z } : { x: who.x, z: who.z };
            for (const p of sig.hit) this.piece(p, c, on.x, on.z, who.dir, who.own, 0, null, 0);
        }
    }

    /** Zona persistente: su radio real mientras dure. Devuelve el hueco de la marca. */
    zone(sig: SpellSignature, x: number, z: number, radius: number, seconds: number, own: boolean): number {
        const shape: ShapeDef = { type: 'circle', radius };
        for (const p of sig.land) this.piece(p, sig.color, x, z, 0, own, 0, shape, 0.15);
        return this.pieces.area(shape, x, z, 0, {
            pat: sig.area?.pattern ?? 'smoke',
            motion: 'expand',
            front: Math.min(1, 0.35 / seconds),
            color: sig.color,
            alpha: 0.6 * (own ? 1 : OTHER_ALPHA + 0.15),
            seconds,
            delay: 0,
            own,
            keep: true,
        });
    }

    /** La zona sigue viva: un tercio de sus piezas, para que se note sin llenar la pantalla. */
    linger(sig: SpellSignature, x: number, z: number, radius: number, own: boolean): void {
        const shape: ShapeDef = { type: 'circle', radius };
        for (const p of sig.land) {
            if (p.place !== 'fill' || p.radius !== undefined) continue;
            this.piece({ ...p, count: Math.max(1, Math.round(p.count / 3)) }, sig.color, x, z, 0, own, 0, shape, 0.3);
        }
    }

    /** Trampa propia: su radio real, tenue, mientras esté puesta. */
    trap(sig: SpellSignature, x: number, z: number, radius: number): number {
        return this.pieces.area({ type: 'circle', radius }, x, z, 0, {
            pat: sig.area?.pattern ?? 'mola',
            motion: 'fade',
            front: 0.1,
            color: sig.color,
            alpha: 0.5,
            seconds: 600,
            delay: 0,
            own: true,
            keep: true,
        });
    }

    private shoot(sig: SpellSignature, who: CasterPose, way: Pick<Shot, 'target' | 'arc'>): void {
        if (this.shots.length >= MAX_SHOTS) this.shots.shift();
        const s = sig.shot!;
        this.shots.push({
            at: who.hand.clone(),
            last: who.hand.clone(),
            dir: new Vector3(Math.cos(who.dir), 0, Math.sin(who.dir)),
            pattern: s.pattern,
            width: s.width,
            length: s.length,
            color: sig.color,
            alpha: who.own ? 1 : OTHER_ALPHA + 0.15,
            trail: 0,
            ...way,
        });
    }

    private tie(sig: SpellSignature, from: Vector3, to: Vector3, own: boolean): void {
        const l = sig.link!;
        this.pieces.beam(from, to, l.width, {
            pat: l.pattern,
            color: sig.color,
            alpha: own ? 1 : OTHER_ALPHA,
            seconds: l.seconds,
            delay: 0,
            curve: 'still',
        });
    }

    /** Golpe sobre un objetivo. Devuelve si pintó algo (para no doblar las chispas genéricas). */
    hit(id: string, sig: SpellSignature, targetId: number, dir: number, crit: boolean, own: boolean): boolean {
        const now = this.pieces.time;
        const key = `${id}:${targetId}`;
        if (now - (this.lastHit.get(key) ?? -1) < HIT_GAP) return false;
        if (this.lastHit.size > 200) this.lastHit.clear();
        this.lastHit.set(key, now);
        if (!this.posOf(targetId, this.a)) return false;
        if (sig.link?.chain) {
            const c = this.chains.get(id);
            if (c && c.id !== targetId && now - c.t < CHAIN_WINDOW) this.tie(sig, c.at, this.a, own);
            this.chains.set(id, { t: now, id: targetId, at: this.a.clone() });
        }
        if (this.hitsLeft <= 0) return false;
        this.hitsLeft--;
        const { x, z } = this.a;
        for (const p of sig.hit) this.piece(p, sig.color, x, z, dir, own, 0, null, 0, crit ? 1.35 : 1);
        return true;
    }

    /** Curación: luz que sube y cruces suaves; nunca un estallido hacia fuera. */
    heal(x: number, z: number, own: boolean): void {
        const base = { count: 3, height: 0.3, seconds: 0.95, delay: 0, speed: 0, sweep: 360, alpha: 1 } as const;
        const green: Rgb = [0.38, 0.95, 0.5];
        this.piece(
            {
                ...base,
                form: 'glyph',
                pattern: 'heal',
                width: 0.3,
                place: 'ring',
                radius: 0.5,
                rise: 1.1,
                lift: 0.6,
                curve: 'pop',
            },
            green,
            x,
            z,
            0,
            own,
            0,
            null,
            0,
        );
        this.piece(
            {
                ...base,
                form: 'curtain',
                pattern: 'wind',
                width: 1,
                height: 0.9,
                place: 'center',
                radius: 0.6,
                rise: 0,
                lift: 0,
                curve: 'still',
                alpha: 0.6,
            },
            green,
            x,
            z,
            0,
            own,
            0,
            null,
            0,
        );
    }

    /** Primero en cada fotograma: reloj y vuelos. */
    sync(seconds: number): void {
        this.pieces.begin(seconds);
        this.hitsLeft = HITS_PER_FRAME;
        this.shots = this.shots.filter((s) => {
            s.last.copyFrom(s.at);
            let done = false;
            if (s.arc) {
                s.arc.t += seconds;
                const k = Math.min(1, s.arc.t / s.arc.total);
                arcPoint(s.arc.from, s.arc.to, s.arc.apex, k, s.at);
                done = k >= 1;
            } else if (s.target) {
                const to = this.posOf(s.target.id, this.a);
                if (!to) return false;
                to.subtractToRef(s.at, this.b);
                const len = this.b.length();
                const step = s.target.speed * seconds;
                if (len <= step + 0.3) done = true;
                else s.at.addInPlace(this.b.scaleInPlace(step / len));
            }
            if (done) return false;
            s.at.subtractToRef(s.last, this.b);
            if (this.b.lengthSquared() > 1e-8) s.dir.copyFrom(this.b).normalize();
            this.draw(s, seconds);
            return true;
        });
    }

    private draw(s: Shot, seconds: number): void {
        const look: AirLook = {
            pat: s.pattern,
            color: s.color,
            alpha: s.alpha,
            seconds: 1e4,
            delay: -1,
            curve: 'still',
        };
        s.dir.scaleToRef(s.length / 2, this.b);
        const tail = s.at.subtractToRef(this.b, this.a);
        const head = s.at.addToRef(this.b, this.b);
        this.pieces.beam(tail, head, s.width, look, true, 0.37);
        this.pieces.card(
            s.at.x,
            s.at.y,
            s.at.z,
            s.width * 2.2,
            s.width * 2.2,
            false,
            { ...look, pat: 'glow', alpha: 0.55 * s.alpha },
            [0, 0, 0],
            0,
            true,
            0.1,
        );
        s.trail += seconds;
        if (s.trail < TRAIL_EVERY || particleDetail.density <= 0) return;
        s.trail = 0;
        this.pieces.card(s.at.x, s.at.y, s.at.z, s.width * 1.3, s.width * 1.3, false, {
            pat: 'glow',
            color: s.color,
            alpha: 0.7 * s.alpha,
            seconds: 0.34,
            delay: 0,
            curve: 'close',
        });
    }

    reset(): void {
        this.shots = [];
        this.lastHit.clear();
        this.chains.clear();
        this.pieces.reset();
    }

    dispose(): void {
        this.pieces.dispose();
    }
}
