// Portada de arranque (creador, 2026-12-24: «que se vea más profesional y no solo una pantalla en
// negro con textos raros»). El dibujo está en index.html para verse desde el primer fotograma;
// aquí sólo se mueve la barra y se retira cuando el título ya está pintado debajo.
import { setLanguage, tr } from '../i18n';
import { startupErrorLanguage } from './startupError';
import { LoadingStage } from './loadingStage';
import { LOADING_MOTIONS, resolveStage, savedLoadingStyle, type LoadingMotion } from './loadingScreenLogic';

/** Parte de la barra que ocupan los modelos; el resto es montar el juego. */
const MODELS_SHARE = 0.55;

export function splashProgress(stage: 'models' | 'game' | 'ready', fraction = 0): number {
    if (stage === 'ready') return 1;
    if (stage === 'game') return 0.94;
    return 0.03 + (MODELS_SHARE - 0.03) * Math.max(0, Math.min(1, fraction));
}

const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));

export class StartupSplash {
    private readonly root = document.getElementById('arranque');
    private readonly bar = this.root?.querySelector<HTMLElement>('.arranque-barra i') ?? null;
    private readonly status = this.root?.querySelector<HTMLElement>('.arranque-estado') ?? null;

    /** Pantalla de Codex elegida en Opciones; null = portada anterior, la de index.html. */
    private readonly stage: LoadingStage | null;
    private value = 0.03;
    private text = '';

    constructor() {
        let saved: string | null = null;
        try {
            saved = localStorage.getItem('frankmangames.options');
        } catch {
            saved = null;
        }
        setLanguage(startupErrorLanguage(saved));
        this.stage = this.root ? this.build(saved) : null;
        this.say('Cargando modelos…');
    }

    models(fraction: number): void {
        this.fill(splashProgress('models', fraction));
    }

    /** Montar el juego bloquea el hilo: la barra avanza con una transición, que no depende de él. */
    async game(): Promise<void> {
        this.say('Preparando el mundo…');
        if (this.bar) this.bar.className = 'lenta';
        this.fill(splashProgress('game'), true);
        await frame();
        await frame();
    }

    /** Se quita cuando lo de debajo lleva dos fotogramas pintado. */
    async finish(): Promise<void> {
        const root = this.root;
        if (!root) return;
        if (this.bar) this.bar.className = '';
        this.fill(splashProgress('ready'));
        await frame();
        await frame();
        await this.stage?.arrive();
        root.classList.add('fuera');
        setTimeout(() => {
            this.stage?.stop();
            root.remove();
        }, 600);
    }

    private say(text: string): void {
        this.text = tr(text);
        if (this.status) this.status.textContent = this.text;
        this.stage?.progress(this.value, this.text);
    }

    private fill(f: number, slow = false): void {
        this.value = f;
        this.stage?.progress(f, this.text, slow);
        if (this.bar) this.bar.style.transform = `scaleX(${f})`;
    }

    /** Sustituye el dibujo de index.html por la escena elegida, antes de que se llegue a ver. */
    private build(saved: string | null): LoadingStage | null {
        let raw: Record<string, unknown> = {};
        try {
            raw = (JSON.parse(saved ?? '{}') ?? {}) as Record<string, unknown>;
        } catch {
            raw = {};
        }
        const style = resolveStage(savedLoadingStyle(raw), Math.random());
        this.root!.classList.add('visto');
        if (!style) return null;
        const motion = LOADING_MOTIONS.find((m) => m === raw['loadingMotion']) as LoadingMotion | undefined;
        if (raw['uiAnimations'] === false) document.documentElement.classList.add('no-ui-anim');
        const stage = new LoadingStage(style, 'arranque', motion);
        stage.label({ kicker: '', title: 'El Compás del Istmo' });
        this.root!.classList.add('escena');
        this.root!.replaceChildren(stage.root);
        stage.start();
        return stage;
    }
}
