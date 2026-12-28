// Dibujos del aviso de crítico (creador, 2026-12-26: «aun se ve feo el efecto de critico»; que se
// pueda elegir en Opciones › Desarrollo). Todos dibujados aquí, en un cuadrado de `CRIT_ART` de lado.
import type { CritMarkStyle, CritMotion } from '../devVisual';
import { drawCartel, drawDiablico, drawEstrella, drawGarra, drawRayo } from './critArt3d';
import { CRIT_ART, type Ctx } from './critCanvas';

export { CRIT_ART };
/** Los letreros son anchos y bajos: necesitan más lado para leerse. */
export const critWide = (style: CritMarkStyle): number => (style === 'letrero' || style === 'cartel' ? 1.75 : 1);

function gold(c: Ctx, top: number, bottom: number): CanvasGradient {
    const g = c.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, 'rgb(255,252,226)');
    g.addColorStop(0.38, 'rgb(255,222,104)');
    g.addColorStop(0.62, 'rgb(250,184,40)');
    g.addColorStop(1, 'rgb(206,104,12)');
    return g;
}

/** Destello de puntas finas: cada rayo es un rombo muy largo. */
function rays(
    c: Ctx,
    cx: number,
    cy: number,
    list: readonly { deg: number; len: number; w: number }[],
    paint: string,
): void {
    c.fillStyle = paint;
    for (const r of list) {
        c.save();
        c.translate(cx, cy);
        c.rotate((r.deg * Math.PI) / 180);
        c.beginPath();
        c.moveTo(0, -r.w);
        c.quadraticCurveTo(r.len * 0.25, -r.w * 0.35, r.len, 0);
        c.quadraticCurveTo(r.len * 0.25, r.w * 0.35, 0, r.w);
        c.closePath();
        c.fill();
        c.restore();
    }
}

/** «!» de hoja: ancho arriba, afilado abajo, algo inclinado, con el punto en rombo. */
function blade(c: Ctx, cx: number, cy: number, h: number): void {
    c.save();
    c.translate(cx, cy);
    c.transform(1, 0, -0.14, 1, 0, 0);
    const u = h / 100;
    c.beginPath();
    c.moveTo(-15 * u, -46 * u);
    c.bezierCurveTo(-6 * u, -53 * u, 9 * u, -53 * u, 16 * u, -47 * u);
    c.bezierCurveTo(15 * u, -24 * u, 9 * u, 0, 4 * u, 17 * u);
    c.quadraticCurveTo(0, 21 * u, -4 * u, 17 * u);
    c.bezierCurveTo(-8 * u, 0, -14 * u, -24 * u, -15 * u, -46 * u);
    c.closePath();
    c.moveTo(0, 26 * u);
    c.lineTo(11 * u, 38 * u);
    c.lineTo(0, 50 * u);
    c.lineTo(-11 * u, 38 * u);
    c.closePath();
    c.restore();
}

function bladeFilled(c: Ctx, cx: number, cy: number, h: number): void {
    c.lineJoin = 'round';
    blade(c, cx, cy, h);
    c.lineWidth = h * 0.085;
    c.strokeStyle = 'rgb(84,34,6)';
    c.stroke();
    c.lineWidth = h * 0.03;
    c.strokeStyle = 'rgb(255,250,214)';
    c.stroke();
    c.fillStyle = gold(c, cy - h / 2, cy + h / 2);
    c.fill();
    // Media cara en sombra: lee como metal tallado.
    c.save();
    blade(c, cx, cy, h);
    c.clip();
    c.fillStyle = 'rgba(150,62,4,0.28)';
    c.beginPath();
    c.moveTo(cx + h * 0.075, cy - h * 0.6);
    c.lineTo(cx + h * 0.5, cy - h * 0.6);
    c.lineTo(cx + h * 0.4, cy + h * 0.6);
    c.lineTo(cx - h * 0.07, cy + h * 0.6);
    c.closePath();
    c.fill();
    c.restore();
}

function halo(c: Ctx, cx: number, cy: number, r: number, a: number): void {
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(255,214,92,${a})`);
    g.addColorStop(0.5, `rgba(255,170,40,${a * 0.35})`);
    g.addColorStop(1, 'rgba(255,150,20,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, CRIT_ART, CRIT_ART);
}

const M = CRIT_ART / 2;
const even = (
    n: number,
    from: number,
    len: (i: number) => number,
    w: number,
): { deg: number; len: number; w: number }[] =>
    Array.from({ length: n }, (_, i) => ({ deg: from + (360 / n) * i, len: len(i), w }));

/** Filo: la hoja dorada delante de un destello de cuatro puntas. */
function drawFilo(c: Ctx): void {
    halo(c, M, M, 190, 0.5);
    rays(
        c,
        M,
        M,
        [
            { deg: 0, len: 245, w: 13 },
            { deg: 180, len: 245, w: 13 },
            { deg: 90, len: 245, w: 13 },
            { deg: 270, len: 245, w: 13 },
        ],
        'rgba(255,240,180,0.95)',
    );
    rays(
        c,
        M,
        M,
        even(4, 45, () => 130, 9),
        'rgba(255,206,90,0.85)',
    );
    bladeFilled(c, M, M, 330);
}

/** Sol: estallido de rayos alternos, como el de una mola, con el «!» dentro. */
function drawSol(c: Ctx): void {
    const star = (r1: number, r2: number, paint: string | CanvasGradient): void => {
        c.beginPath();
        for (let i = 0; i < 32; i++) {
            const a = (i / 32) * Math.PI * 2 - Math.PI / 2;
            const r = i % 2 ? r2 : i % 4 ? r1 * 0.82 : r1;
            c.lineTo(M + Math.cos(a) * r, M + Math.sin(a) * r);
        }
        c.closePath();
        c.fillStyle = paint;
        c.fill();
    };
    c.lineJoin = 'round';
    star(250, 168, 'rgb(84,30,8)');
    star(234, 158, gold(c, 20, 490));
    star(196, 140, 'rgb(188,44,24)');
    c.beginPath();
    c.arc(M, M, 132, 0, Math.PI * 2);
    c.fillStyle = 'rgb(112,20,20)';
    c.fill();
    bladeFilled(c, M, M, 236);
}

/** Sello: medallón en rombo con marco fino. */
function drawSello(c: Ctx): void {
    const diamond = (r: number, paint: string | CanvasGradient): void => {
        c.beginPath();
        c.moveTo(M, M - r);
        c.quadraticCurveTo(M + r * 0.42, M - r * 0.42, M + r * 0.86, M);
        c.quadraticCurveTo(M + r * 0.42, M + r * 0.42, M, M + r);
        c.quadraticCurveTo(M - r * 0.42, M + r * 0.42, M - r * 0.86, M);
        c.quadraticCurveTo(M - r * 0.42, M - r * 0.42, M, M - r);
        c.closePath();
        c.fillStyle = paint;
        c.fill();
    };
    halo(c, M, M, 250, 0.55);
    diamond(250, 'rgb(70,28,8)');
    diamond(238, gold(c, 20, 490));
    diamond(208, 'rgb(38,20,44)');
    diamond(196, 'rgb(66,30,72)');
    bladeFilled(c, M, M, 238);
}

/** Letrero: «¡CRÍTICO!» inclinado, con la letra elegida para los números. */
function drawLetrero(c: Ctx, font: { css: string; weight: string }): void {
    rays(
        c,
        M,
        M + 6,
        [
            { deg: 0, len: 250, w: 44 },
            { deg: 180, len: 250, w: 44 },
        ],
        'rgba(255,176,36,0.4)',
    );
    rays(
        c,
        M,
        M + 62,
        [
            { deg: 0, len: 230, w: 5 },
            { deg: 180, len: 230, w: 5 },
        ],
        'rgba(255,236,160,0.95)',
    );
    const text = '¡CRÍTICO!';
    let px = 130;
    c.font = `${font.weight} ${px}px ${font.css}`;
    px *= Math.min(1, 440 / c.measureText(text).width);
    c.font = `${font.weight} ${px}px ${font.css}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.save();
    c.translate(M, M);
    c.transform(1, -0.05, -0.16, 1, 0, 0);
    c.lineWidth = px * 0.2;
    c.strokeStyle = 'rgb(84,28,6)';
    c.strokeText(text, 0, 0);
    c.lineWidth = px * 0.07;
    c.strokeStyle = 'rgb(255,250,216)';
    c.strokeText(text, 0, 0);
    c.fillStyle = gold(c, -px * 0.5, px * 0.5);
    c.fillText(text, 0, 0);
    c.restore();
}

/** El de antes: gota ancha con rombo. */
function drawClasico(c: Ctx): void {
    const k = CRIT_ART / 256;
    c.save();
    c.scale(k, k);
    const cx = 128;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(cx - 34, 38);
    c.quadraticCurveTo(cx, 8, cx + 34, 38);
    c.lineTo(cx + 13, 158);
    c.quadraticCurveTo(cx, 172, cx - 13, 158);
    c.closePath();
    c.moveTo(cx, 184);
    c.lineTo(cx + 26, 211);
    c.lineTo(cx, 238);
    c.lineTo(cx - 26, 211);
    c.closePath();
    c.lineWidth = 20;
    c.strokeStyle = 'rgb(92,46,4)';
    c.stroke();
    c.lineWidth = 9;
    c.strokeStyle = 'rgb(255,248,205)';
    c.stroke();
    c.fillStyle = gold(c, 16, 238);
    c.fill();
    c.restore();
}

export function drawCritSign(c: Ctx, style: CritMarkStyle, font: { css: string; weight: string }): void {
    if (style === 'filo') drawFilo(c);
    else if (style === 'sol') drawSol(c);
    else if (style === 'sello') drawSello(c);
    else if (style === 'letrero') drawLetrero(c, font);
    else if (style === 'clasico') drawClasico(c);
    else if (style === 'estrella') drawEstrella(c);
    else if (style === 'rayo') drawRayo(c);
    else if (style === 'garra') drawGarra(c);
    else if (style === 'diablico') drawDiablico(c);
    else if (style === 'cartel') drawCartel(c, font);
}

/** Onda: un aro fino y nítido con un borde de luz por dentro. */
export function drawCritWave(c: Ctx): void {
    const g = c.createRadialGradient(M, M, CRIT_ART * 0.36, M, M, CRIT_ART * 0.49);
    g.addColorStop(0, 'rgba(255,190,40,0)');
    g.addColorStop(0.72, 'rgba(255,200,70,0.28)');
    g.addColorStop(0.86, 'rgba(255,244,196,1)');
    g.addColorStop(0.93, 'rgba(255,206,84,0.9)');
    g.addColorStop(1, 'rgba(255,190,40,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, CRIT_ART, CRIT_ART);
}

/** Chispas sueltas en corro: se abren solas al crecer el plano. */
export function drawCritSparks(c: Ctx): void {
    for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.12;
        const r = CRIT_ART * (0.34 + 0.1 * ((i * 7) % 5) * 0.2);
        const len = i % 2 ? 26 : 44;
        c.save();
        c.translate(M + Math.cos(a) * r, M + Math.sin(a) * r);
        c.rotate(a);
        c.beginPath();
        c.moveTo(-len, 0);
        c.quadraticCurveTo(0, -len * 0.16, len * 0.5, 0);
        c.quadraticCurveTo(0, len * 0.16, -len, 0);
        c.closePath();
        c.lineWidth = 5;
        c.strokeStyle = 'rgba(190,84,10,0.75)';
        c.stroke();
        c.fillStyle = i % 3 ? 'rgb(255,226,120)' : 'rgb(255,252,232)';
        c.fill();
        c.restore();
    }
}

/** Dónde van las chispas a los `k` de la vida del aviso, o null si no se ven. */
export function critSparkPose(k: number): { scale: number; alpha: number; turn: number } | null {
    const q = (k - 0.1) / 0.42;
    if (q <= 0 || q >= 1) return null;
    const out = 1 - (1 - q) ** 3;
    return { scale: 0.6 + 1.7 * out, alpha: q < 0.5 ? 1 : 1 - (q - 0.5) / 0.5, turn: q * 0.5 };
}

export interface CritPose {
    scale: number;
    alpha: number;
    lift: number;
    /** Ancho sobre alto: 1 = normal, negativo = visto por detrás (la moneda que gira). */
    squash: number;
    /** Giro en pantalla (radianes) y corrimiento a un lado, en partes de su tamaño. */
    turn: number;
    side: number;
}

/** Cómo está el aviso a los `k` (0–1) de su vida. A partir de 0,45 todos están quietos y se van subiendo. */
export function critPose(k: number, motion: CritMotion = 'sello'): CritPose {
    const t = Math.min(1, Math.max(0, k));
    const p: CritPose = {
        scale: 1,
        alpha: t < 0.08 ? t / 0.08 : t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3,
        lift: t < 0.7 ? 0 : ((t - 0.7) / 0.3) * 0.35,
        squash: 1,
        turn: 0,
        side: 0,
    };
    const u = Math.min(1, t / 0.45);
    if (u >= 1) return p;
    const out = 1 - (1 - u) ** 3;
    if (motion === 'moneda') {
        // Dos vueltas y media de moneda que se frena de cara.
        p.scale = 0.5 + 0.5 * Math.min(1, u * 2.4);
        p.squash = Math.cos((1 - out) * Math.PI * 4);
        p.lift += Math.sin(u * Math.PI) * 0.4;
    } else if (motion === 'resorte') {
        p.scale = 1 - Math.exp(-5.2 * u) * Math.cos(u * 17) * (1 - u);
        p.squash = 1 + Math.exp(-4 * u) * Math.sin(u * 17) * 0.35 * (1 - u);
    } else if (motion === 'zarpazo') {
        const q = Math.min(1, u / 0.4);
        p.side = -1.5 * (1 - q) ** 2;
        p.squash = q < 1 ? 1 + 1.1 * (1 - q) : 1 - 0.18 * Math.sin(((u - 0.4) / 0.6) * Math.PI);
        p.turn = -0.35 * (1 - q);
    } else if (motion === 'latido') {
        const beat = (at: number): number => Math.max(0, 1 - Math.abs(u - at) / 0.17);
        p.scale = u < 0.15 ? 0.6 + u * 2.7 : 1 + 0.42 * beat(0.3) + 0.24 * beat(0.68);
    } else if (motion === 'temblor') {
        p.scale = u < 0.25 ? 2.3 - 1.3 * (u / 0.25) : 1;
        const shake = u < 0.25 ? 0 : (1 - (u - 0.25) / 0.75) ** 2;
        p.turn = Math.sin(u * 60) * 0.2 * shake;
        p.side = Math.sin(u * 47) * 0.09 * shake;
    } else p.scale = t < 0.12 ? 1.9 - t / 0.12 : t < 0.22 ? 0.9 + 0.1 * ((t - 0.12) / 0.1) : 1;
    return p;
}
