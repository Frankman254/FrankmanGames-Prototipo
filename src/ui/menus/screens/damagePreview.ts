// Muestra animada de los números de daño y del aviso de crítico en Opciones › Desarrollo. Usa los
// mismos dibujos y movimientos que el juego (`fx/damageLook`, `fx/critArt`), así que no hace falta
// salir a pelear para elegir. Se para sola al cerrar el menú.
import { tr } from '../../../i18n';
import fxJson from '../../../../data/fx.json';
import type { DamageInk } from '../../../data/fxSchema';
import { DAMAGE_FONTS, damagePaint, damageTiltOf, devVisual } from '../../../render/devVisual';
import {
    CRIT_ART,
    critPose,
    critSparkPose,
    critWide,
    drawCritSign,
    drawCritSparks,
    drawCritWave,
} from '../../../render/fx/critArt';
import { floatPose, paintRuns, paintText, TEX_H, TEX_RES, TEX_W, type TextRun } from '../../../render/fx/damageLook';
import { loadGameFonts } from '../../../render/fx/gameFonts';
import { h } from '../dom';

const W = 520;
const H = 230;
/** Píxeles de la muestra por metro del juego. */
const METER = 62;
const LOOP = 2.6;
const FEET = H - 26;

const D = fxJson.damageNumbers;
const inkOf = (id: keyof typeof D.elements): DamageInk => D.elements[id] as unknown as DamageInk;
const golden = (i: DamageInk): DamageInk => ({ ...i, top: D.critTop as unknown as DamageInk['top'] });
const MULTI = D.multi as unknown as DamageInk;

/** Quién pega y quién recibe: figuras del propio juego, fotografiadas de sus modelos. */
const FIGURES: Record<string, string> = import.meta.glob('/assets/art/muestra/*.webp', {
    query: '?url',
    import: 'default',
    eager: true,
});
/** Alto de cada una en la muestra (px). El que pega y los tres que reciben cambian en cada vuelta. */
const CASTS: { hero: [string, number]; foes: [string, number][] }[] = [
    {
        hero: ['cazador', 104],
        foes: [
            ['duende_tirapiedras', 78],
            ['saco_practica', 88],
            ['la_espeja', 112],
        ],
    },
    {
        hero: ['oraculo', 102],
        foes: [
            ['juguete_soldadito', 84],
            ['gallote_rey', 96],
            ['cripta_bruto', 122],
        ],
    },
];

interface Sample {
    /** Quién lo recibe (posición en la muestra) y cuándo sale dentro del bucle. */
    x: number;
    at: number;
    side: number;
    text: string;
    ink: DamageInk;
    crit?: boolean;
    runs?: TextRun[];
}
const SPOTS = [230, 335, 440];
const SAMPLES: Sample[] = [
    { x: 230, at: 0, side: -1, text: '137', ink: inkOf('fire') },
    { x: 335, at: 0.15, side: 1, text: '84', ink: inkOf('water') },
    { x: 230, at: 0.75, side: 1, text: '512', ink: golden(inkOf('lightning')), crit: true },
    {
        x: 440,
        at: 1.15,
        side: 1,
        text: '2500',
        ink: MULTI,
        runs: [
            { text: '(', ink: null },
            { text: '1520', ink: inkOf('water') },
            { text: ' + ', ink: null },
            { text: '980', ink: inkOf('lightning') },
            { text: ')', ink: null },
        ],
    },
];

export function damagePreview(): { el: HTMLElement; restart(): void } {
    const canvas = h('canvas.dmg-preview', { width: W * 2, height: H * 2 }) as HTMLCanvasElement;
    canvas.setAttribute('aria-label', tr('Muestra de los números de daño'));
    const layer = (w: number, hh: number): HTMLCanvasElement => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = hh;
        return c;
    };
    let faces: { main: HTMLCanvasElement; below: HTMLCanvasElement | null }[] = [];
    let sign: HTMLCanvasElement | null = null;
    let wave: HTMLCanvasElement | null = null;
    let sparks: HTMLCanvasElement | null = null;

    /** Pinta cada número y el aviso una vez por cambio de ajuste; el bucle solo los mueve. */
    function repaint(): void {
        const v = devVisual();
        const look = damagePaint(v);
        const text = (draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement => {
            const c = layer(TEX_W * TEX_RES, TEX_H * TEX_RES);
            const g = c.getContext('2d')!;
            g.scale(TEX_RES, TEX_RES);
            draw(g);
            return c;
        };
        faces = SAMPLES.map((s) => ({
            main: text((g) => paintText(g, s.text, s.ink, 64, look)),
            below: s.runs ? text((g) => paintRuns(g, s.runs!, 58, look)) : null,
        }));
        sign = layer(CRIT_ART, CRIT_ART);
        drawCritSign(sign.getContext('2d')!, v.critMark, DAMAGE_FONTS[v.damageFont]);
        if (!wave) {
            wave = layer(CRIT_ART, CRIT_ART);
            drawCritWave(wave.getContext('2d')!);
            sparks = layer(CRIT_ART, CRIT_ART);
            drawCritSparks(sparks.getContext('2d')!);
        }
    }

    const images = new Map<string, HTMLImageElement>();
    const figure = (g: CanvasRenderingContext2D, [id, tall]: [string, number], x: number, hit: number): void => {
        g.fillStyle = 'rgba(0,0,0,0.26)';
        g.beginPath();
        g.ellipse(x, FEET, tall * 0.27, 6, 0, 0, Math.PI * 2);
        g.fill();
        let img = images.get(id);
        if (!img) {
            img = new Image();
            img.src = FIGURES[`/assets/art/muestra/${id}.webp`] ?? '';
            images.set(id, img);
        }
        if (!img.complete || !img.naturalWidth) return;
        // El golpe la echa atrás y la aplasta un poco; luego vuelve.
        const shove = Math.sin(hit * Math.PI);
        const w = (tall * img.naturalWidth) / img.naturalHeight;
        g.save();
        g.translate(x + shove * 7, FEET + 3);
        g.rotate(shove * 0.09);
        g.scale(1 + shove * 0.05, 1 - shove * 0.07);
        if (shove > 0.05) g.filter = `brightness(${1 + shove * 0.7})`;
        g.drawImage(img, -w / 2, -tall, w, tall);
        g.restore();
    };

    function frame(t: number): void {
        const g = canvas.getContext('2d');
        if (!g) return;
        const v = devVisual();
        g.setTransform(2, 0, 0, 2, 0, 0);
        // Mitad pasto claro, mitad cripta: el número tiene que leerse en los dos.
        g.fillStyle = '#7d9a52';
        g.fillRect(0, 0, W / 2 + 50, H);
        g.fillStyle = '#2a2733';
        g.fillRect(W / 2 + 50, 0, W, H);
        const now = t % LOOP;
        const cast = CASTS[Math.floor(t / LOOP) % CASTS.length]!;
        // El que pega se adelanta en cada golpe suyo.
        const strike = Math.max(0, 1 - Math.abs(now - 0.7) / 0.16);
        figure(g, cast.hero, 90 + strike * 10, 0);
        SPOTS.forEach((x, i) => {
            const last = Math.max(...SAMPLES.filter((s) => s.x === x && s.at <= now).map((s) => s.at));
            figure(g, cast.foes[i]!, x, Math.min(1, (now - last) / 0.3) % 1 || 0);
        });
        const put = (
            img: HTMLCanvasElement,
            x: number,
            y: number,
            w: number,
            hh: number,
            a: number,
            turn = 0,
        ): void => {
            g.save();
            g.globalAlpha = Math.max(0, a);
            g.translate(x, y);
            // En pantalla el giro positivo del juego sube hacia la derecha.
            g.rotate(-turn);
            if (w < 0) g.scale(-1, 1);
            g.drawImage(img, -Math.abs(w) / 2, -hh / 2, Math.abs(w), hh);
            g.restore();
        };
        SAMPLES.forEach((s, i) => {
            const total = D.seconds * v.damageTime * (s.crit ? 1.5 : s.runs ? 1.35 : 1);
            const k = (now - s.at) / total;
            if (k < 0 || k >= 1) return;
            const p = floatPose(v.damageMotion, k, s.crit ? D.critPop : 0);
            const size = D.size * v.damageSize * (s.runs ? 1.25 : 1) * (s.crit ? D.critScale * v.critNumber : 1);
            const x = s.x + s.side * 0.75 * v.damageSize * METER * p.side;
            const y = FEET - 92 - D.rise * (s.crit || s.runs ? 1.2 : 1) * METER * p.up;
            const hh = size * METER * p.scale;
            const tilt = damageTiltOf(v, s.side);
            put(faces[i]!.main, x, y, (hh * TEX_W) / TEX_H, hh, p.alpha, tilt);
            const below = faces[i]!.below;
            const bh = D.size * v.damageSize * 1.1 * METER * p.scale;
            const gap = size * METER * 0.64;
            if (below)
                put(below, x + gap * Math.sin(tilt), y + gap * Math.cos(tilt), (bh * TEX_W) / TEX_H, bh, p.alpha, tilt);
        });
        // El aviso, solo sobre quien golpea.
        const total = 0.95 * v.critMarkTime;
        const k = (now - 0.75) / total;
        if (v.critMark !== 'ninguno' && k >= 0 && k < 1 && sign && wave) {
            const p = critPose(k, v.critMotion);
            const unit = 1.5 * v.critMarkSize * METER;
            const y = FEET - 92 - unit * 0.45;
            if (v.critWaves)
                for (let i = 0; i < 2; i++) {
                    const q = (k - 0.12 - i * 0.12) / 0.5;
                    if (q <= 0 || q >= 1) continue;
                    const r = unit * (0.5 + 1.25 * (1 - (1 - q) ** 2));
                    put(wave, 90, y, r, r, (1 - q) * 0.75);
                }
            const s = v.critSparks ? critSparkPose(k) : null;
            if (s && sparks) put(sparks, 90, y, unit * s.scale, unit * s.scale, s.alpha, s.turn);
            const w = unit * critWide(v.critMark) * p.scale;
            put(sign, 90 + p.side * unit, y - p.lift * METER, w * p.squash, w, p.alpha, p.turn);
        }
    }

    let start = performance.now();
    let seen = false;
    const tick = (at: number): void => {
        // Antes de entrar en la página se espera; al salir de ella, se acaba.
        if (canvas.isConnected) seen = true;
        else if (seen) return;
        if (seen) frame(Math.max(0, at - start) / 1000);
        requestAnimationFrame(tick);
    };
    repaint();
    requestAnimationFrame(tick);
    void loadGameFonts().then(repaint);
    return {
        el: canvas,
        restart() {
            repaint();
            start = performance.now();
        },
    };
}
