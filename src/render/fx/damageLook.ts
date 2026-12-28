// Aspecto de los números de daño (creador, 2026-12-26: «no me gusta como sale los daños in game»):
// cómo se dibuja la cifra y cómo se mueve. Sin Babylon: lo usan el juego (`floatingText.ts`) y la
// muestra de Opciones › Desarrollo, así que lo que se ve al elegir es lo que sale en la pelea.
import type { DamageInk } from '../../data/fxSchema';
import type { DamageMotion, DamageStyle } from '../devVisual';
import type { Rgb } from '../../world/dayNight';
import { is3d, paint3d, STYLE_DEPTH } from './damage3d';
import { blend, css, lighten, scaled } from './inkMath';

/** Medidas lógicas del dibujo; la textura real es `TEX_RES` veces mayor para que el filo salga limpio. */
export const TEX_W = 256;
export const TEX_H = 96;
export const TEX_RES = 2;

export interface DamagePaint {
    style: DamageStyle;
    family: { css: string; weight: string };
    /** Grosor del contorno: 1 = lo propuesto, 0 = sin contorno. */
    outline: number;
    /** Volumen: 1 = lo propuesto; el ángulo es hacia dónde cae el fondo (90 = abajo). */
    depth: number;
    depthAngle: number;
    /** Grados: girado en fuga y letra tumbada. */
    turn: number;
    lean: number;
}

const asInk = (color: Rgb | DamageInk): DamageInk =>
    'top' in color ? color : { top: lighten(color, 0.55), bottom: scaled(color, 0.7), edge: scaled(color, 0.14) };

/**
 * Dibuja el número con la letra y el acabado elegidos:
 *  - limpio: color vivo, contorno fino del tono del elemento y sombra corta;
 *  - resplandor: cara casi blanca con un halo del color del elemento;
 *  - relieve: degradado biselado; bloque: extruido; plano: relleno y contorno;
 *  - los de volumen, en `damage3d.ts`.
 * Si el texto no cabe, la letra se reduce.
 */
export function paintText(
    ctx: CanvasRenderingContext2D,
    text: string,
    color: Rgb | DamageInk,
    px: number,
    look: DamagePaint,
): void {
    ctx.font = `${look.family.weight} ${px}px ${look.family.css}`;
    turned(ctx, look, ctx.measureText(text).width, px, () => paintFace(ctx, text, color, px, look, TEX_W / 2));
}

/** Gira y tumba lo que se dibuja dentro, encogiéndolo lo justo para que no se salga del cuadro. */
function turned(ctx: CanvasRenderingContext2D, look: DamagePaint, width: number, px: number, draw: () => void): void {
    if (!look.turn && !look.lean) return draw();
    const t = (look.turn * Math.PI) / 180;
    // En fuga: se estrecha y sube hacia un lado, como un cartel visto de esquina.
    const across = Math.cos(t);
    const climb = -Math.sin(t) * 0.36;
    const lean = -Math.tan((look.lean * Math.PI) / 180);
    const w = Math.min(width, TEX_W - 24) + px * 0.3;
    const tall = px * 1.1 + w * Math.abs(climb);
    const wide = w * across + px * Math.abs(lean);
    const fit = Math.min(1, TEX_H / tall, TEX_W / wide);
    ctx.save();
    ctx.translate(TEX_W / 2, TEX_H / 2);
    ctx.transform(across * fit, climb * fit, lean * fit, fit, 0, 0);
    ctx.translate(-TEX_W / 2, -TEX_H / 2);
    draw();
    ctx.restore();
}

function paintFace(
    ctx: CanvasRenderingContext2D,
    text: string,
    color: Rgb | DamageInk,
    px: number,
    look: DamagePaint,
    cx: number,
): void {
    const ink = asInk(color);
    const mid = blend(ink.top, ink.bottom, 0.5);
    const { style, family } = look;
    const depth = Math.round(px * (STYLE_DEPTH[style] ?? 0) * look.depth);
    const angle = (look.depthAngle * Math.PI) / 180;
    // A 45° son (1, 1) por paso, como siempre.
    const dirX = Math.cos(angle) * Math.SQRT2;
    const dirY = Math.sin(angle) * Math.SQRT2;
    let size = px;
    ctx.font = `${family.weight} ${size}px ${family.css}`;
    const room = TEX_W - 24 - Math.abs(depth * dirX);
    const w = ctx.measureText(text).width;
    if (w > room) {
        size = Math.floor((size * room) / w);
        ctx.font = `${family.weight} ${size}px ${family.css}`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const x = cx - (depth * dirX) / 2;
    const y = TEX_H / 2 - (depth * dirY) / 2;
    if (is3d(style)) return paint3d(ctx, { text, ink, size, x, y, depth, dirX, dirY, outline: look.outline }, style);
    const stroke = (width: number, paint: string, dx = 0, dy = 0): void => {
        if (width * look.outline <= 0) return;
        ctx.lineWidth = width * look.outline;
        ctx.strokeStyle = paint;
        ctx.strokeText(text, x + dx, y + dy);
    };
    const face = (stops: readonly [number, string][]): void => {
        const g = ctx.createLinearGradient(0, y - size * 0.42, 0, y + size * 0.42);
        for (const [at, c] of stops) g.addColorStop(at, c);
        ctx.fillStyle = g;
        ctx.fillText(text, x, y);
    };
    if (style === 'limpio') {
        stroke(size * 0.17, css(ink.edge, 1, 0.55), 0, size * 0.045);
        stroke(size * 0.13, css(ink.edge));
        face([
            [0, css(lighten(ink.top, 0.35))],
            [0.5, css(blend(ink.top, ink.bottom, 0.35))],
            [1, css(ink.bottom)],
        ]);
        return;
    }
    if (style === 'resplandor') {
        ctx.save();
        ctx.shadowColor = css(ink.bottom);
        // La sombra no sigue la escala del lienzo: se cuenta en píxeles reales.
        ctx.shadowBlur = size * 0.32 * TEX_RES;
        stroke(size * 0.07, css(ink.bottom, 0.6));
        ctx.restore();
        // Filo oscuro de su tono: sin él se pierde sobre el suelo claro.
        stroke(size * 0.12, css(ink.edge));
        stroke(size * 0.035, css(ink.bottom));
        face([
            [0, 'rgb(255,255,255)'],
            [0.55, css(lighten(ink.top, 0.5))],
            [1, css(lighten(ink.bottom, 0.25))],
        ]);
        return;
    }
    if (style === 'plano') {
        stroke(8, css(ink.edge));
        ctx.fillStyle = css(mid);
        ctx.fillText(text, x, y);
        return;
    }
    // Contorno exterior de toda la pieza (la cara y, en bloque, su fondo).
    stroke(9, css(ink.edge), depth * dirX, depth * dirY);
    stroke(9, css(ink.edge));
    // Capas de la extrusión: más oscuras hacia el fondo.
    for (let i = depth; i >= 1; i--) {
        ctx.fillStyle = css(ink.bottom, 0.45 + 0.3 * (1 - i / depth));
        ctx.fillText(text, x + i * dirX, y + i * dirY);
    }
    face([
        [0, css(ink.top)],
        [0.45, css(mid)],
        [1, css(ink.bottom)],
    ]);
    // Filo de luz arriba: el mismo texto, recortado a su mitad alta, con un trazo fino claro.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, TEX_W, y - size * 0.05);
    ctx.clip();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.strokeText(text, x, y + 1);
    ctx.restore();
}

/** Trozo de una cifra compuesta; sin tinta = signo claro. */
export interface TextRun {
    text: string;
    ink: DamageInk | null;
}
const SIGN_INK: DamageInk = { top: [1, 1, 1], bottom: [0.86, 0.8, 0.94], edge: [0.1, 0.04, 0.16] };

/** «(120 + 80)»: cada sumando con su tinta, centrado. */
export function paintRuns(
    ctx: CanvasRenderingContext2D,
    runs: readonly TextRun[],
    px: number,
    look: DamagePaint,
): void {
    let size = px;
    const widths = (): number[] => {
        ctx.font = `${look.family.weight} ${size}px ${look.family.css}`;
        return runs.map((r) => ctx.measureText(r.text).width);
    };
    let w = widths();
    const total = w.reduce((a, b) => a + b, 0);
    const room = TEX_W - 28;
    if (total > room) {
        size = Math.floor((size * room) / total);
        w = widths();
    }
    const all = w.reduce((a, b) => a + b, 0);
    turned(ctx, look, all, size, () => {
        let x = (TEX_W - all) / 2;
        runs.forEach((r, i) => {
            paintFace(ctx, r.text, r.ink ?? SIGN_INK, size, look, x + w[i]! / 2);
            x += w[i]!;
        });
    });
}

export interface FloatPose {
    /** Fracción de la subida y del desvío lateral. */
    up: number;
    side: number;
    scale: number;
    alpha: number;
}

/** Dónde está el número en el momento `k` (0 = sale, 1 = se va). `pop` = salto extra del crítico. */
export function floatPose(motion: DamageMotion, k: number, pop = 0): FloatPose {
    const t = Math.min(1, Math.max(0, k));
    // Aparece de golpe: pasa un poco de su tamaño y se asienta.
    const over = 1.18 + pop;
    const scale = t < 0.1 ? 0.45 + (over - 0.45) * (t / 0.1) : t < 0.24 ? over - (over - 1) * ((t - 0.1) / 0.14) : 1;
    const alpha = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
    if (motion === 'quieto') return { up: 0.3 * (1 - (1 - t) ** 3), side: 0, scale, alpha };
    if (motion === 'sube') return { up: 1 - (1 - t) ** 2, side: t * 0.35, scale, alpha };
    // «salta»: sale hacia un lado en arco y cae un poco al final.
    return { up: 3.3 * t * (1 - 0.76 * t), side: 1 - (1 - t) ** 1.6, scale, alpha };
}
