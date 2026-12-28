// HZ-ENE-01: los cuatro estilos de hechizo enemigo que eligió el creador (2026-12-28). Cada uno tiene
// dos momentos: `warn`, mientras dura el aviso, y `land`, cuando el golpe sale de verdad. Se separan
// porque un enemigo aturdido no llega a golpear: entonces se apaga el aviso y no se pinta nada más.
import { Vector3 } from '@babylonjs/core';
import type { ShapeDef } from '../../data/schema';
import type { ElementKit, EnemyStyle } from '../../data/enemyStyles';
import type { GroundPattern, PieceDef } from '../../data/spellFxTypes';
import type { Rgb } from '../../world/dayNight';
import type { GroundLook } from './fxPieces';
import { shapeReach, type SignatureFx } from './spellSignature';

export interface EnemyCast {
    shape: ShapeDef;
    /** Centro del área y dirección. */
    x: number;
    z: number;
    dir: number;
    /** Dónde está quien lo lanza, y a qué altura tiene la carga. */
    ex: number;
    ez: number;
    lift: number;
    color: Rgb;
    ground: GroundPattern;
    kit: ElementKit;
    /** Segundos de aviso. */
    seconds: number;
    /** Persigue al jugador: el suelo no recibe el golpe. */
    homing: boolean;
}

const DANGER: Rgb = [1, 0.16, 0.1];
const GOLD: Rgb = [1, 0.75, 0.3];
const PALE: Rgb = [0.85, 0.9, 1];

const piece = (o: Partial<PieceDef> & Pick<PieceDef, 'form' | 'pattern'>): PieceDef => ({
    count: 1,
    width: 1,
    height: o.width ?? 1,
    seconds: 0.8,
    delay: 0,
    place: 'fill',
    speed: 0,
    rise: 0,
    lift: 0,
    curve: 'pop',
    sweep: 360,
    alpha: 1,
    ...o,
});

/** Lápiz de un hechizo: las piezas de `SignatureFx` con las medidas de su área ya puestas. */
class Pen {
    readonly reach: number;
    /** Cuánto cubre el área: las grandes llevan más piezas y las de un metro, menos. */
    private readonly crowd: number;

    constructor(
        private readonly fx: SignatureFx,
        readonly c: EnemyCast,
    ) {
        this.reach = shapeReach(c.shape);
        const s = c.shape;
        const m2 =
            s.type === 'line'
                ? s.length * s.width
                : s.type === 'cone'
                  ? (Math.PI * s.length * s.length * s.angleDeg) / 360
                  : 2.4 * this.reach * this.reach;
        this.crowd = Math.min(1.5, Math.max(0.35, m2 / 20));
    }

    /** Pieza repartida por el área; `front` es lo que tarda en llegar al borde. */
    put(o: Partial<PieceDef> & Pick<PieceDef, 'form' | 'pattern'>, delay = 0, front = 0, color = this.c.color): void {
        const p = piece(o);
        if (p.place === 'fill' && p.count > 1) p.count = Math.max(2, Math.round(p.count * this.crowd));
        this.fx.piece(p, color, this.c.x, this.c.z, this.c.dir, true, delay, this.c.shape, front);
    }

    /** Pieza sobre un punto, sin contar con el área. */
    on(
        x: number,
        z: number,
        o: Partial<PieceDef> & Pick<PieceDef, 'form' | 'pattern'>,
        delay = 0,
        color = this.c.color,
    ): void {
        this.fx.piece(piece(o), color, x, z, this.c.dir, true, delay, null, 0);
    }

    area(o: Partial<GroundLook> & Pick<GroundLook, 'seconds'>): void {
        this.fx.pieces.area(this.c.shape, this.c.x, this.c.z, this.c.dir, {
            pat: this.c.ground,
            motion: 'expand',
            front: 0.2,
            color: this.c.color,
            alpha: 1,
            delay: 0,
            own: true,
            ...o,
        });
    }

    /** Borde levantado del área: cortina en círculos y conos, dos cintas en las líneas. */
    wall(pattern: PieceDef['pattern'], height: number, o: Partial<PieceDef>, delay = 0, color = this.c.color): void {
        const { shape: s, x, z, dir } = this.c;
        if (s.type === 'circle' || s.type === 'cone') {
            const sweep = s.type === 'cone' ? s.angleDeg : 360;
            this.put({ form: 'curtain', pattern, height, radius: this.reach * 0.97, sweep, ...o }, delay, 0, color);
        } else if (s.type === 'line') {
            const cos = Math.cos(dir);
            const sin = Math.sin(dir);
            for (const side of [-0.5, 0.5]) {
                const ax = x - sin * s.width * side;
                const az = z + cos * s.width * side;
                const bx = ax + cos * s.length;
                const bz = az + sin * s.length;
                this.beam(ax, az, height / 2, bx, bz, height / 2, height, {
                    pat: pattern as PieceDef['pattern'],
                    seconds: o.seconds ?? 0.8,
                    delay,
                    alpha: o.alpha ?? 1,
                    color,
                });
            }
        } else this.put({ form: 'curtain', pattern, height, radius: this.reach * 0.35, ...o }, delay, 0, color);
    }

    beam(
        ax: number,
        az: number,
        ay: number,
        bx: number,
        bz: number,
        by: number,
        width: number,
        o: { pat: PieceDef['pattern']; seconds: number; delay?: number; alpha?: number; color?: Rgb },
    ): void {
        const a = new Vector3(ax, this.fx.height(ax, az) + ay, az);
        const b = new Vector3(bx, this.fx.height(bx, bz) + by, bz);
        this.fx.pieces.beam(a, b, width, {
            pat: o.pat as 'bolt',
            color: o.color ?? this.c.color,
            alpha: o.alpha ?? 1,
            seconds: o.seconds,
            delay: o.delay ?? 0,
            curve: 'still',
        });
    }

    /** Puntos a los que apunta el lanzador: el centro, el final de la línea o un abanico. */
    aims(): { x: number; z: number }[] {
        const { shape: s, x, z, dir, ex, ez } = this.c;
        const at = (a: number, r: number): { x: number; z: number } => ({
            x: x + Math.cos(a) * r,
            z: z + Math.sin(a) * r,
        });
        const fan = (n: number, sweep: number): { x: number; z: number }[] =>
            Array.from({ length: n }, (_, i) => at(dir + ((i + 0.5) / n - 0.5) * sweep, this.reach));
        if (s.type === 'line') return [at(dir, s.length)];
        if (s.type === 'cone') return fan(Math.max(3, Math.round(s.angleDeg / 12)), (s.angleDeg * Math.PI) / 180);
        // Un área alrededor de sí mismo: los rayos salen hacia fuera, a cada punta si las tiene.
        if (Math.hypot(x - ex, z - ez) < 1) {
            const n = s.type === 'cross' ? 4 : 8;
            return Array.from({ length: n }, (_, i) => at(dir + (i / n) * Math.PI * 2, this.reach));
        }
        return [{ x, z }];
    }
}

interface Look {
    warn(p: Pen): void;
    land(p: Pen): void;
}

const LOOKS: Record<EnemyStyle, Look> = {
    // El suelo se va prendiendo desde dentro y revienta entero.
    suelo: {
        warn(p) {
            const T = p.c.seconds;
            const k = p.c.kit;
            p.area({ front: 0.98, alpha: 0.8, seconds: T + 0.1 });
            p.put(
                { form: 'fly', pattern: k.mote, count: 20, width: 0.24, seconds: 0.8, rise: 1.3, speed: 0.1 },
                0,
                T * 0.7,
            );
            const h = k.height * 0.45;
            const tall = { form: 'cards', pattern: k.tall, count: 14, width: k.width * 0.6, height: h } as const;
            p.put({ ...tall, seconds: T * 0.6, curve: 'open' }, T * 0.3, T * 0.4);
        },
        land(p) {
            const k = p.c.kit;
            p.area({ seconds: 1 });
            p.put(
                { form: 'cards', pattern: k.tall, count: 26, width: k.width * 1.3, height: k.height * 1.6, seconds: 1 },
                0,
                0.12,
            );
            p.wall('smoke', 1.1, { seconds: 0.7, curve: 'open', alpha: 0.6 });
            p.area({ motion: 'fade', alpha: 0.5, seconds: 1.6, delay: 0.6, own: false, plain: true });
        },
    },
    // Un sello de mola gira bajo el jugador y se levanta de golpe.
    sello: {
        warn(p) {
            const T = p.c.seconds;
            p.area({ pat: 'mola', motion: 'spin', front: 0.35, seconds: T + 0.2 });
            p.wall('mola', 0.5, { seconds: T + 0.1, curve: 'still', alpha: 0.9 });
            p.wall('mola', 0.36, { seconds: T, curve: 'close', alpha: 0.8, radius: p.reach * 0.88 }, 0, GOLD);
            p.on(p.c.ex, p.c.ez, {
                form: 'glyph',
                pattern: p.c.kit.symbol,
                width: 1.4,
                seconds: T + 0.1,
                lift: p.c.lift + 0.9,
                curve: 'open',
            });
        },
        land(p) {
            const k = p.c.kit;
            p.wall('mola', Math.min(2.6, 0.9 + p.reach * 0.6), { seconds: 0.8, curve: 'grow' });
            p.area({ pat: 'light', front: 0.25, seconds: 0.9 });
            p.put(
                {
                    form: 'cards',
                    pattern: k.tall,
                    count: 14,
                    width: k.width * 1.2,
                    height: k.height * 1.4,
                    seconds: 0.9,
                },
                0,
                0.1,
            );
            const c = p.c.shape.type === 'line' || p.c.shape.type === 'cone' ? p.reach * 0.55 : 0;
            p.on(p.c.x + Math.cos(p.c.dir) * c, p.c.z + Math.sin(p.c.dir) * c, {
                form: 'glyph',
                pattern: k.symbol,
                width: Math.min(2.6, 1 + p.reach * 0.5),
                seconds: 0.8,
                lift: 1.4,
                rise: 1.4,
                curve: 'grow',
            });
            p.area({ pat: 'mola', motion: 'spin', alpha: 0.3, seconds: 1.4, delay: 0.5, own: false, plain: true });
        },
    },
    // Una sombra crece en el suelo y algo grande cae encima.
    cielo: {
        warn(p) {
            const T = p.c.seconds;
            const k = p.c.kit;
            p.area({ pat: 'smoke', front: 0.98, color: [0.05, 0.05, 0.09], alpha: 0.75, seconds: T + 0.1, own: false });
            const line = p.c.shape.type === 'line';
            const size = line ? 1.2 : Math.min(2.6, 0.8 + p.reach * 0.55);
            const fall = Math.min(0.75, T * 0.7);
            const tint: Rgb = k.sky === 'rock' ? [0.8, 0.85, 0.9] : p.c.color;
            const spots = line ? 5 : 1;
            const c = p.c.shape.type === 'cone' ? p.reach * 0.6 : 0;
            for (let i = 0; i < spots; i++) {
                const d = line ? ((i + 0.5) / spots) * p.reach : c;
                p.on(
                    p.c.x + Math.cos(p.c.dir) * d,
                    p.c.z + Math.sin(p.c.dir) * d,
                    {
                        form: 'fall',
                        pattern: k.sky,
                        width: size,
                        seconds: fall,
                        rise: 10,
                        place: 'center',
                        curve: 'still',
                    },
                    Math.max(0, T - 0.12),
                    tint,
                );
            }
        },
        land(p) {
            const k = p.c.kit;
            const c = p.c.shape.type === 'line' || p.c.shape.type === 'cone' ? p.reach * 0.55 : 0;
            const x = p.c.x + Math.cos(p.c.dir) * c;
            const z = p.c.z + Math.sin(p.c.dir) * c;
            p.on(
                x,
                z,
                {
                    form: 'glyph',
                    pattern: 'burst',
                    width: Math.min(4, 1.4 + p.reach),
                    seconds: 0.4,
                    lift: 0.8,
                    curve: 'grow',
                },
                0,
                [1, 1, 0.9],
            );
            p.area({ pat: 'earth', color: [0.6, 0.62, 0.7], seconds: 1.1 });
            p.wall('smoke', Math.min(1.9, 0.7 + p.reach * 0.4), { seconds: 0.9, curve: 'open', alpha: 0.85 }, 0, PALE);
            p.on(x, z, {
                form: 'fly',
                pattern: 'rock',
                count: 14,
                width: 0.32,
                seconds: 0.8,
                speed: 3.6,
                rise: 3.4,
                radius: 0.6,
                place: 'ring',
            });
            p.put(
                {
                    form: 'cards',
                    pattern: k.tall,
                    count: 9,
                    width: k.width * 1.5,
                    height: k.height * 1.1,
                    seconds: 1.5,
                },
                0.05,
            );
            p.area({ pat: 'earth', motion: 'fade', alpha: 0.5, seconds: 1.6, delay: 0.7, own: false, plain: true });
        },
    },
    // El enemigo junta la fuerza en el cuerpo y la suelta en un rayo hasta el área.
    emisor: {
        warn(p) {
            const { ex, ez, lift, seconds: T, kit: k, homing } = p.c;
            if (!homing) p.area({ motion: 'sweep', front: 0.98, alpha: 0.45, seconds: T + 0.05 });
            p.on(ex, ez, {
                form: 'glyph',
                pattern: 'glow',
                width: 2.6,
                seconds: T + 0.05,
                lift,
                curve: 'open',
                alpha: 0.8,
            });
            p.on(ex, ez, { form: 'glyph', pattern: 'spiral', width: 1.5, seconds: T + 0.05, lift, curve: 'open' });
            for (let i = 0; i < 4; i++) {
                const o = { form: 'fly', pattern: k.mote, count: 8, width: 0.26, seconds: 0.45, speed: -3.2 } as const;
                p.on(ex, ez, { ...o, rise: 1.4, radius: 1.7, place: 'ring', lift: lift * 0.35 }, i * T * 0.22);
            }
            const aims = p.aims();
            if (!homing && aims.length === 1)
                p.beam(ex, ez, lift, aims[0]!.x, aims[0]!.z, 0.3, 0.4, { pat: 'thread', alpha: 0.7, seconds: T });
        },
        land(p) {
            const { ex, ez, lift, kit: k } = p.c;
            const aims = p.aims();
            const many = aims.length > 1;
            for (const a of aims)
                p.beam(ex, ez, lift, a.x, a.z, 0.3, many ? 0.9 : 1.5, {
                    pat: 'bolt',
                    alpha: many ? 0.75 : 1,
                    seconds: 0.45,
                });
            p.area({ motion: 'advance', front: 0.3, seconds: 0.95 });
            for (let i = 0; i < 3; i++) p.wall('wave', 1.2 - i * 0.3, { seconds: 0.6, curve: 'open' }, i * 0.12);
            p.put(
                {
                    form: 'cards',
                    pattern: k.tall,
                    count: 14,
                    width: k.width * 1.2,
                    height: k.height * 1.2,
                    seconds: 0.8,
                },
                0,
                0.15,
            );
            p.area({ motion: 'fade', alpha: 0.35, seconds: 1.3, delay: 0.6, own: false, plain: true });
        },
    },
};

/** Aviso: el dibujo del estilo y, en todos, el mismo borde rojo del peligro. */
export function warnEnemy(fx: SignatureFx, style: EnemyStyle, c: EnemyCast): void {
    const p = new Pen(fx, c);
    LOOKS[style].warn(p);
    if (!c.homing)
        p.area({
            pat: 'light',
            motion: 'fade',
            front: 0.1,
            color: DANGER,
            alpha: 0.32,
            seconds: c.seconds + 0.05,
            keep: true,
        });
}

export function landEnemy(fx: SignatureFx, style: EnemyStyle, c: EnemyCast): void {
    LOOKS[style].land(new Pen(fx, c));
}
