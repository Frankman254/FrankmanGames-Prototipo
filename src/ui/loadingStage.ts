// Las seis pantallas de carga de Codex aprobadas por el creador (2026-12-30): Bitácora, Horizonte y
// Umbral (`work/codex-identidad-carga/`) y las cinematográficas Piedra Pintada, Carta de los Dos Mares
// y Faro de Iguanera. Las usan la pantalla de viaje y la portada de arranque. La espera se mantiene
// hasta que el juego avisa de que está listo y entonces suena el remate; con movimiento reducido la
// escena queda fija y el avance sigue siendo el real.
import './styles/cargaEscenas.css';
import { tr } from '../i18n';
import { loadingProgressPercent, stageStep, type LoadingMotion, type StageStyle } from './loadingScreenLogic';
import { rosaUrl, scenePainter, type CanvasScene, type ScenePainter } from './loadingScenes';
import iguanera from '/assets/art/carga/iguanera.jpg?url';
import pedasol from '/assets/art/carga/pedasol.jpg?url';
import sabanas from '/assets/art/carga/sabanas.jpg?url';

/** Cada escena de lienzo va sobre su ilustración: los efectos están colocados encima de ella. */
const SCENES: Record<CanvasScene, { image: string; label: string }> = {
    piedra: { image: sabanas, label: 'Piedra Pintada' },
    carta: { image: pedasol, label: 'Carta de los Dos Mares' },
    faro: { image: iguanera, label: 'Faro de Iguanera' },
};
const IMAGES = [iguanera, pedasol, sabanas];
const OWN_MOTION: Record<string, Exclude<LoadingMotion, 'propia'>> = {
    bitacora: 'aguja',
    horizonte: 'marea',
    umbral: 'pulso',
};
const ARRIVAL_S = 0.5;

const isScene = (s: StageStyle): s is CanvasScene => s in SCENES;
const stillMotion = (): boolean =>
    document.documentElement.classList.contains('no-ui-anim') || matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface StageText {
    kicker: string;
    title: string;
    sub?: string;
    tip?: string;
}

export class LoadingStage {
    readonly root = document.createElement('div');
    private readonly painter: ScenePainter | null = null;
    private readonly canvas: HTMLCanvasElement | null = null;
    private readonly parts: Record<'kicker' | 'title' | 'sub' | 'status' | 'percent' | 'tip', HTMLElement>;
    private readonly track: HTMLElement;
    private target = 0.03;
    private shown = 0.03;
    private time = 0;
    private arrival = 0;
    private arriving = false;
    private last = 0;
    private raf = 0;
    private size = '';

    constructor(
        readonly style: StageStyle,
        moment: 'arranque' | 'viaje',
        motion: LoadingMotion = 'propia',
        random = Math.random(),
    ) {
        const scene = isScene(style) ? SCENES[style] : null;
        const image = scene?.image ?? IMAGES[Math.floor(random * IMAGES.length) % IMAGES.length]!;
        this.root.classList.add('carga', 'carga-escena', 'carga-con-imagen');
        this.root.dataset['escena'] = style;
        this.root.dataset['momento'] = moment;
        this.root.dataset['movimiento'] = motion === 'propia' ? (OWN_MOTION[style] ?? '') : motion;
        this.root.setAttribute('role', 'status');
        this.root.setAttribute('aria-live', 'polite');
        this.root.innerHTML = `
            <img class="ce-fondo" src="${image}" alt="">
            <div class="ce-velo"></div>
            <canvas class="ce-lienzo" aria-hidden="true"></canvas>
            <div class="ce-marco"></div>
            <div class="ce-marca"><img src="${rosaUrl}" alt=""><div><strong>El Compás del Istmo</strong><small>FrankmanGames</small></div></div>
            <div class="ce-rotulo" aria-hidden="true"><i></i><span></span></div>
            <div class="ce-canto" aria-hidden="true"><i></i></div>
            <div class="ce-carril">
                <div class="ce-lugar"><p class="ce-kicker"></p><h2 class="carga-titulo"></h2><p class="ce-sub"></p></div>
                <div class="ce-avance">
                    <div class="ce-motor" aria-hidden="true"><div class="aguja"><i></i><b></b></div><div class="marea"><i></i><i></i><i></i><b></b></div><div class="pulso"><i></i><b></b><em></em></div></div>
                    <div class="ce-medidor">
                        <div class="ce-texto"><span class="ce-estado"></span><strong class="ce-porcentaje"></strong></div>
                        <div class="ce-barra"><i></i></div>
                    </div>
                </div>
            </div>
            <p class="ce-consejo"></p>
            <div class="ce-remate" aria-hidden="true"></div>`;
        const q = (cls: string): HTMLElement => this.root.querySelector<HTMLElement>(cls)!;
        this.parts = {
            kicker: q('.ce-kicker'),
            title: q('.carga-titulo'),
            sub: q('.ce-sub'),
            status: q('.ce-estado'),
            percent: q('.ce-porcentaje'),
            tip: q('.ce-consejo'),
        };
        this.track = q('.ce-barra i');
        if (scene) q('.ce-rotulo span').textContent = tr(scene.label);
        for (const other of scene ? ['.ce-motor', '.ce-canto'] : ['.ce-lienzo', '.ce-rotulo']) q(other).remove();
        this.canvas = this.root.querySelector('canvas');
        if (this.canvas) this.painter = scenePainter(this.canvas);
    }

    label(text: StageText): void {
        this.parts.kicker.textContent = tr(text.kicker);
        this.parts.kicker.hidden = !text.kicker;
        this.parts.title.textContent = tr(text.title);
        this.parts.sub.textContent = tr(text.sub ?? '');
        this.parts.sub.hidden = !text.sub;
        if (text.tip !== undefined) this.parts.tip.textContent = tr(text.tip);
        this.parts.tip.hidden = !this.parts.tip.textContent;
    }

    /** Avance real, 0–1. `slow`: lo siguiente ocupa el hilo; la barra corre con una transición propia. */
    progress(f: number, status: string, slow = false): void {
        this.target = Math.max(0, Math.min(1, f));
        this.parts.status.textContent = status;
        this.track.classList.toggle('lenta', slow);
        this.track.style.transform = `scaleX(${this.target})`;
        if (stillMotion()) {
            this.shown = this.target;
            this.paint();
        }
    }

    start(): void {
        this.time = 0;
        this.arrival = 0;
        this.arriving = false;
        this.target = this.shown = 0.03;
        this.size = '';
        this.root.style.setProperty('--llegada', '0');
        this.last = performance.now();
        cancelAnimationFrame(this.raf);
        this.paint();
        this.raf = requestAnimationFrame(this.tick);
    }

    /** Remate: el juego ya está listo debajo. */
    async arrive(): Promise<void> {
        this.progress(1, tr('Listo'));
        if (stillMotion()) return;
        this.arriving = true;
        await new Promise((r) => setTimeout(r, ARRIVAL_S * 1000));
    }

    stop(): void {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
    }

    private readonly tick = (now: number): void => {
        // Tras un tirón del hilo la escena sigue donde estaba, sin saltar.
        const dt = Math.min(0.05, (now - this.last) / 1000);
        this.last = now;
        if (!stillMotion()) {
            this.time += dt;
            this.shown = stageStep(this.shown, this.target, dt, this.arriving);
            if (this.arriving) this.arrival = Math.min(1, this.arrival + dt / ARRIVAL_S);
            this.paint();
        }
        this.raf = requestAnimationFrame(this.tick);
    };

    private paint(): void {
        this.parts.percent.textContent = `${loadingProgressPercent(this.shown)} %`;
        if (this.arrival > 0) this.root.style.setProperty('--llegada', String(this.arrival));
        if (!this.painter || !this.canvas || !isScene(this.style)) return;
        const w = this.root.clientWidth;
        const h = this.root.clientHeight;
        if (!w || !h) return;
        // Sin pasar de 1920 puntos de ancho: mientras se carga, la tarjeta gráfica tiene otro trabajo.
        const density = Math.min(devicePixelRatio || 1, 1920 / w);
        const size = `${w}x${h}x${density}`;
        if (size !== this.size) {
            this.size = size;
            this.painter.resize(w, h, density);
        }
        const smooth = (x: number): number => {
            const v = Math.max(0, Math.min(1, x));
            return v * v * (3 - 2 * v);
        };
        const still = stillMotion();
        this.painter.draw(
            this.style,
            {
                time: still ? 2.2 : this.time,
                progress: this.shown,
                enter: still ? 1 : Math.max(0.13, smooth(this.time / 0.6)),
                charge: smooth((this.shown - 0.18) / 0.78),
                arrival: still ? 0 : smooth(this.arrival),
            },
            this.parts.title.textContent ?? '',
        );
    }
}
