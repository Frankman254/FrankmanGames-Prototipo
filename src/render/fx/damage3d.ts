// DANO-02 (creador, 2026-12-28: «agregar mas formas 3D con angulos levemente inclinados o seleccionar
// la rotacion que queramos y el estilo de letra 3d»): acabados con volumen de los números de daño.
// Solo dibujo en 2D: el fondo es el mismo texto repetido hacia un lado, aclarado u oscurecido por capas.
import type { DamageInk } from '../../data/fxSchema';
import type { DamageStyle } from '../devVisual';
import type { Rgb } from '../../world/dayNight';
import { blend, css, lighten } from './inkMath';

/** Fondo propuesto de cada acabado, en partes del tamaño de la letra. */
export const STYLE_DEPTH: Partial<Record<DamageStyle, number>> = {
    bloque: 0.1,
    macizo: 0.15,
    oro: 0.12,
    gema: 0.1,
    caramelo: 0.1,
    escalones: 0.13,
    neon: 0.12,
};
const SOLID = ['macizo', 'oro', 'gema', 'caramelo', 'escalones', 'tallado', 'neon'] as const;
export type Style3d = (typeof SOLID)[number];
export const is3d = (s: DamageStyle): s is Style3d => (SOLID as readonly string[]).includes(s);

export interface Block {
    text: string;
    ink: DamageInk;
    size: number;
    x: number;
    y: number;
    depth: number;
    dirX: number;
    dirY: number;
    outline: number;
}
type Ctx = CanvasRenderingContext2D;
type Stops = readonly [number, string][];

const GOLD: Stops = [
    [0, 'rgb(255,250,214)'],
    [0.3, 'rgb(255,216,96)'],
    [0.49, 'rgb(214,138,26)'],
    [0.52, 'rgb(255,240,170)'],
    [0.75, 'rgb(246,180,48)'],
    [1, 'rgb(168,92,14)'],
];

export function paint3d(c: Ctx, b: Block, style: Style3d): void {
    const { text, ink, size, x, y, depth, dirX, dirY } = b;
    const mid = blend(ink.top, ink.bottom, 0.5);
    const line = (w: number, paint: string, dx = 0, dy = 0): void => {
        c.lineWidth = w;
        c.strokeStyle = paint;
        c.strokeText(text, x + dx, y + dy);
    };
    const rim = (w: number, paint: string): void => {
        if (b.outline <= 0) return;
        // El contorno abraza la pieza entera: del fondo a la cara.
        const steps = Math.max(1, Math.ceil(depth / 3));
        for (let i = steps; i >= 0; i--)
            line(w * b.outline, paint, (depth * i * dirX) / steps, (depth * i * dirY) / steps);
    };
    const side = (near: Rgb, far: Rgb): void => {
        for (let i = depth; i >= 1; i--) {
            c.fillStyle = css(blend(near, far, i / depth));
            c.fillText(text, x + i * dirX, y + i * dirY);
        }
    };
    const fill = (stops: Stops): void => {
        const g = c.createLinearGradient(0, y - size * 0.42, 0, y + size * 0.42);
        for (const [at, p] of stops) g.addColorStop(at, p);
        c.fillStyle = g;
        c.fillText(text, x, y);
    };
    /** Trazo recortado a la mitad de arriba o de abajo: el filo del bisel. */
    const bevel = (top: boolean, w: number, paint: string): void => {
        c.save();
        c.beginPath();
        c.rect(x - 400, top ? y - size : y + size * 0.04, 800, size);
        c.clip();
        line(w, paint, 0, top ? w * 0.4 : -w * 0.4);
        c.restore();
    };
    const dark: Rgb = [ink.edge[0] * 0.8, ink.edge[1] * 0.8, ink.edge[2] * 0.8];

    if (style === 'macizo') {
        rim(size * 0.13, css(dark));
        side(blend(ink.bottom, dark, 0.25), blend(ink.bottom, dark, 0.8));
        bevel(true, size * 0.06, css(lighten(ink.top, 0.75)));
        bevel(false, size * 0.06, css(blend(ink.bottom, dark, 0.35)));
        fill([
            [0, css(lighten(ink.top, 0.25))],
            [0.55, css(mid)],
            [1, css(ink.bottom)],
        ]);
        return;
    }
    if (style === 'oro') {
        rim(size * 0.13, css(dark));
        // Los costados llevan el color del elemento; la cara es metal.
        side(mid, blend(ink.bottom, dark, 0.7));
        line(size * 0.07, 'rgb(120,62,8)');
        bevel(true, size * 0.045, 'rgb(255,253,232)');
        fill(GOLD);
        return;
    }
    if (style === 'gema') {
        rim(size * 0.12, css(dark));
        side(blend(ink.bottom, dark, 0.15), blend(ink.bottom, dark, 0.7));
        line(size * 0.05, css(lighten(ink.top, 0.8)));
        // Cortes duros: cada banda es una cara de la piedra.
        fill([
            [0, css(lighten(ink.top, 0.7))],
            [0.3, css(ink.top)],
            [0.3, css(lighten(mid, 0.12))],
            [0.52, css(mid)],
            [0.52, css(blend(ink.bottom, dark, 0.22))],
            [0.78, css(ink.bottom)],
            [0.78, css(lighten(ink.bottom, 0.3))],
            [1, css(mid)],
        ]);
        return;
    }
    if (style === 'caramelo') {
        rim(size * 0.13, css(dark));
        side(ink.bottom, blend(ink.bottom, dark, 0.55));
        fill([
            [0, css(lighten(mid, 0.2))],
            [1, css(ink.bottom)],
        ]);
        // Brillo mojado en la mitad de arriba, sin llegar al borde.
        c.save();
        c.beginPath();
        c.ellipse(x, y - size * 0.34, 400, size * 0.3, 0, 0, Math.PI * 2);
        c.clip();
        fill([
            [0, 'rgba(255,255,255,0.95)'],
            [0.5, 'rgba(255,255,255,0.35)'],
            [1, 'rgba(255,255,255,0)'],
        ]);
        c.restore();
        line(size * 0.02, css(lighten(ink.top, 0.7), 1, 0.7));
        return;
    }
    if (style === 'escalones') {
        // Capas de tela, como una mola: cada escalón de un tono, separados por un hilo oscuro.
        rim(size * 0.15, css(dark));
        const steps: Rgb[] = [blend(ink.bottom, dark, 0.45), lighten(ink.top, 0.55), ink.bottom];
        const each = Math.max(1, Math.round(depth / steps.length));
        steps.forEach((tone, i) => {
            const from = (steps.length - i) * each;
            for (let d = from; d > from - each; d--) {
                if (d === from) line(size * 0.05, css(dark), d * dirX, d * dirY);
                c.fillStyle = css(tone);
                c.fillText(text, x + d * dirX, y + d * dirY);
            }
        });
        line(size * 0.05, css(dark));
        fill([
            [0, css(lighten(ink.top, 0.45))],
            [1, css(mid)],
        ]);
        return;
    }
    if (style === 'tallado') {
        // Hundido en una placa clara: sombra dentro arriba, luz en el labio de abajo.
        line(size * 0.22 * Math.max(0.4, b.outline), css(dark));
        line(size * 0.15, css(lighten(ink.top, 0.45)));
        line(size * 0.035, css(dark, 1, 0.8), 0, -size * 0.012);
        fill([
            [0, css(blend(ink.bottom, dark, 0.75))],
            [0.4, css(blend(ink.bottom, dark, 0.2))],
            [1, css(ink.top)],
        ]);
        return;
    }
    // Neón: tubo de luz con su estela detrás.
    c.save();
    c.shadowColor = css(ink.bottom);
    c.shadowBlur = size * 0.4;
    rim(size * 0.1, css(dark));
    c.restore();
    for (let i = depth; i >= 1; i -= 2)
        line(size * 0.03, css(ink.bottom, 1, 0.65 * (1 - (i / depth) * 0.6)), i * dirX, i * dirY);
    c.fillStyle = css(dark);
    c.fillText(text, x, y);
    line(size * 0.085, css(ink.bottom));
    line(size * 0.05, css(ink.top));
    line(size * 0.022, 'rgb(255,255,255)');
}
