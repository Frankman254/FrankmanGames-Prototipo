// Muestra animada de los números de daño y del aviso de crítico en Opciones › Desarrollo. Usa los
// mismos dibujos y movimientos que el juego (`fx/damageLook`, `fx/critArt`), así que no hace falta
// salir a pelear para elegir. Se para sola al cerrar el menú.
import fxJson from '../../../../data/fx.json';
import type { DamageInk } from '../../../data/fxSchema';
import { DAMAGE_FONTS, damagePaint, devVisual } from '../../../render/devVisual';
import { CRIT_ART, critPose, drawCritSign, drawCritWave } from '../../../render/fx/critArt';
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
const SAMPLES: Sample[] = [
    { x: 250, at: 0, side: -1, text: '137', ink: inkOf('fire') },
    { x: 350, at: 0.15, side: 1, text: '84', ink: inkOf('water') },
    { x: 250, at: 0.75, side: 1, text: '512', ink: golden(inkOf('lightning')), crit: true },
    {
        x: 420,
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
    canvas.setAttribute('aria-label', 'Muestra de los números de daño');
    const layer = (w: number, hh: number): HTMLCanvasElement => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = hh;
        return c;
    };
    let faces: { main: HTMLCanvasElement; below: HTMLCanvasElement | null }[] = [];
    let sign: HTMLCanvasElement | null = null;
    let wave: HTMLCanvasElement | null = null;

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
        }
    }

    const body = (g: CanvasRenderingContext2D, x: number, tone: string): void => {
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.beginPath();
        g.ellipse(x, FEET, 22, 6, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = tone;
        g.beginPath();
        g.roundRect(x - 13, FEET - 52, 26, 52, 11);
        g.fill();
        g.beginPath();
        g.arc(x, FEET - 64, 13, 0, Math.PI * 2);
        g.fill();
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
        body(g, 90, '#e8d9b8');
        for (const x of [250, 350, 420]) body(g, x, '#7a4a3c');
        const put = (img: HTMLCanvasElement, x: number, y: number, w: number, hh: number, a: number): void => {
            g.globalAlpha = Math.max(0, a);
            g.drawImage(img, x - w / 2, y - hh / 2, w, hh);
            g.globalAlpha = 1;
        };
        const now = t % LOOP;
        SAMPLES.forEach((s, i) => {
            const total = D.seconds * v.damageTime * (s.crit ? 1.5 : s.runs ? 1.35 : 1);
            const k = (now - s.at) / total;
            if (k < 0 || k >= 1) return;
            const p = floatPose(v.damageMotion, k, s.crit ? D.critPop : 0);
            const size = D.size * v.damageSize * (s.runs ? 1.25 : 1) * (s.crit ? D.critScale * v.critNumber : 1);
            const x = s.x + s.side * 0.75 * v.damageSize * METER * p.side;
            const y = FEET - 92 - D.rise * (s.crit || s.runs ? 1.2 : 1) * METER * p.up;
            const hh = size * METER * p.scale;
            put(faces[i]!.main, x, y, (hh * TEX_W) / TEX_H, hh, p.alpha);
            const below = faces[i]!.below;
            const bh = D.size * v.damageSize * 1.1 * METER * p.scale;
            if (below) put(below, x, y + size * METER * 0.64, (bh * TEX_W) / TEX_H, bh, p.alpha);
        });
        // El aviso, solo sobre quien golpea.
        const total = 0.95 * v.critMarkTime;
        const k = (now - 0.75) / total;
        if (v.critMark !== 'ninguno' && k >= 0 && k < 1 && sign && wave) {
            const p = critPose(k);
            const unit = 1.5 * v.critMarkSize * METER;
            const y = FEET - 92 - unit * 0.45 - p.lift * METER;
            if (v.critWaves)
                for (let i = 0; i < 2; i++) {
                    const q = (k - 0.12 - i * 0.12) / 0.5;
                    if (q <= 0 || q >= 1) continue;
                    const r = unit * (0.5 + 1.25 * (1 - (1 - q) ** 2));
                    put(wave, 90, y, r, r, (1 - q) * 0.75);
                }
            const w = unit * (v.critMark === 'letrero' ? 1.75 : 1) * p.scale;
            put(sign, 90, y, w, w, p.alpha);
        }
    }

    let start = performance.now();
    let seen = false;
    const tick = (at: number): void => {
        // Antes de entrar en la página se espera; al salir de ella, se acaba.
        if (canvas.isConnected) seen = true;
        else if (seen) return;
        if (seen) frame((at - start) / 1000);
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
