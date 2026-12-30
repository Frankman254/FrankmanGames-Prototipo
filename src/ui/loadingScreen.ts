// Pantalla de carga: tapa el juego mientras se construye un sitio nuevo
// (piso de la cripta, partida cargada, viaje por Piedra Pintada) y hasta que
// los modelos terminan de llegar. Se pinta antes del trabajo pesado (dos
// fotogramas) para que se vea aunque el hilo quede congelado un momento.
import './styles/carga.css';
import { tr } from '../i18n';
import { UI_LAYER_Z } from './menus/windows';
import {
    LOADING_TIPS,
    loadingProgressPercent,
    nextLoadingTipIndexFor,
    resolveStage,
    selectLoadingBackground,
    type LoadingMotion,
    type StageStyle,
} from './loadingScreenLogic';
import { LoadingStage } from './loadingStage';

const LOADING_BACKGROUNDS: Record<string, string> = import.meta.glob('/assets/art/carga/*.jpg', {
    query: '?url',
    import: 'default',
    eager: true,
});
const LOADING_BACKGROUND_IMAGES = Object.values(LOADING_BACKGROUNDS).sort();

export interface LoadingText {
    /** Línea pequeña de arriba («Bajando a», «Viajando a», «Cargando partida»). */
    kicker: string;
    /** Destino, en grande. */
    title: string;
    /** Detalle opcional (franja de nivel, provincia). */
    sub?: string;
    /** Id de la zona de destino, o `crypt` para la cripta. */
    zone?: string;
}

export interface LoadingDeps {
    /** Modelos que aún se están cargando. */
    busy(): number;
    /** Se resuelve cuando la escena tiene sombreadores y texturas listos. */
    ready?(): Promise<unknown>;
    /** Detiene la simulación mientras la pantalla tapa el juego. */
    pause(on: boolean): void;
    /** Fuente aleatoria inyectable para las pruebas visuales. */
    random?(): number;
}

const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Si algo no termina de cargar, la pantalla se quita igual a los 15 s. */
const MAX_WAIT_MS = 15000;
const FADE_MS = 150;

export class LoadingScreen {
    private root: HTMLElement | null = null;
    /** Pantalla de Codex puesta ahora; null = tarjeta clásica, postal o panorámica. */
    private stage: LoadingStage | null = null;
    private background!: HTMLElement;
    private kicker!: HTMLElement;
    private title!: HTMLElement;
    private sub!: HTMLElement;
    private bar!: HTMLElement;
    private status!: HTMLElement;
    private tip!: HTMLElement;
    private active = false;
    private lastStage: StageStyle | null = null;
    private tipIndex = Math.floor(Math.random() * LOADING_TIPS.length);

    constructor(private readonly deps: LoadingDeps) {}

    /** La pantalla está puesta (el juego no debe aceptar órdenes). */
    get showing(): boolean {
        return this.active;
    }

    /**
     * Muestra la pantalla, hace `work` (síncrono, el que congela) y espera a que
     * los modelos y la escena estén listos antes de quitarla.
     */
    async run(text: LoadingText, work: () => void): Promise<void> {
        if (this.active) {
            // Ya hay una carga delante: se suma a ella.
            this.label(text);
            work();
            return;
        }
        this.active = true;
        this.deps.pause(true);
        try {
            this.show(text);
            this.progress(0.12, tr('Preparando el lugar…'));
            await nextFrame();
            await nextFrame();
            try {
                work();
            } catch (err) {
                console.error('[carga]', err);
            }
            this.progress(0.5, tr('Cargando modelos…'));
            await nextFrame();
            let peak = 1;
            let calm = 0;
            const limit = performance.now() + MAX_WAIT_MS;
            while (performance.now() < limit) {
                const n = this.deps.busy();
                peak = Math.max(peak, n);
                this.progress(
                    0.5 + 0.38 * (1 - n / peak),
                    n > 0 ? tr(`Cargando modelos (${n})…`) : tr('Preparando la escena…'),
                );
                calm = n === 0 ? calm + 1 : 0;
                if (calm >= 3) break;
                await nextFrame();
            }
            if (this.deps.ready)
                await Promise.race([
                    this.deps.ready().catch((e: unknown) => {
                        console.warn('[carga] deps.ready falló', e);
                        return undefined;
                    }),
                    wait(5000),
                ]);
            this.progress(1, tr('Listo'));
            await this.stage?.arrive();
        } finally {
            this.deps.pause(false);
            await this.hide();
            this.active = false;
        }
    }

    private build(): HTMLElement {
        const el = (cls: string, parent: HTMLElement, tag = 'div'): HTMLElement => {
            const e = document.createElement(tag);
            e.className = cls;
            parent.appendChild(e);
            return e;
        };
        const root = document.createElement('div');
        root.className = 'carga';
        root.style.zIndex = String(UI_LAYER_Z.auxiliary + 5);
        root.setAttribute('role', 'status');
        root.setAttribute('aria-live', 'polite');
        this.background = el('carga-fondo', root);
        el('carga-cenefa arriba', root);
        el('carga-cenefa abajo', root);
        const card = el('carga-tarjeta', root);
        const emblem = el('carga-emblema', card);
        for (let i = 0; i < 4; i++) el('carga-capa', emblem);
        this.kicker = el('carga-kicker', card);
        this.title = el('carga-titulo', card);
        this.sub = el('carga-sub', card);
        const track = el('carga-barra', card);
        this.bar = el('carga-relleno', track);
        this.status = el('carga-estado', card);
        this.tip = el('carga-consejo', root);
        document.body.appendChild(root);
        return root;
    }

    private show(text: LoadingText): void {
        this.tipIndex = nextLoadingTipIndexFor(this.tipIndex, text.zone);
        const { loadingStyle, loadingMotion } = document.documentElement.dataset;
        const random = this.deps.random ?? Math.random;
        const style = resolveStage(loadingStyle, random(), this.lastStage);
        if (style) {
            this.lastStage = style;
            this.stage = new LoadingStage(style, 'viaje', loadingMotion as LoadingMotion | undefined, random());
            this.stage.root.style.zIndex = String(UI_LAYER_Z.auxiliary + 5);
            this.label(text);
            document.body.appendChild(this.stage.root);
            this.stage.start();
            return;
        }
        this.root ??= this.build();
        this.label(text);
        this.tip.textContent = tr(LOADING_TIPS[this.tipIndex]!);
        this.root.classList.remove('fuera');
        this.root.hidden = false;
    }

    private label(text: LoadingText): void {
        this.stage?.label({ ...text, tip: LOADING_TIPS[this.tipIndex]! });
        if (this.stage) return;
        if (!this.root) return;
        this.kicker.textContent = tr(text.kicker);
        this.title.textContent = tr(text.title);
        this.sub.textContent = tr(text.sub ?? '');
        this.sub.hidden = !text.sub;
        const image = selectLoadingBackground(LOADING_BACKGROUND_IMAGES, this.deps.random?.() ?? Math.random());
        this.root.classList.toggle('carga-con-imagen', !!image);
        if (image) this.background.style.setProperty('--carga-imagen', `url(${JSON.stringify(image)})`);
        else this.background.style.removeProperty('--carga-imagen');
    }

    private progress(f: number, status: string): void {
        if (this.stage) return this.stage.progress(f, status);
        this.bar.style.width = `${loadingProgressPercent(f)}%`;
        this.status.textContent = status;
    }

    private async hide(): Promise<void> {
        const stage = this.stage;
        if (stage) {
            stage.root.classList.add('fuera');
            await wait(FADE_MS);
            stage.stop();
            stage.root.remove();
            this.stage = null;
            return;
        }
        if (!this.root) return;
        this.root.classList.add('fuera');
        await wait(FADE_MS);
        this.root.hidden = true;
    }
}
