// Portada de arranque (creador, 2026-12-24: «que se vea más profesional y no solo una pantalla en
// negro con textos raros»). El dibujo está en index.html para verse desde el primer fotograma;
// aquí sólo se mueve la barra y se retira cuando el título ya está pintado debajo.
import { setLanguage, tr } from '../i18n';
import { startupErrorLanguage } from './startupError';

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

    constructor() {
        let saved: string | null = null;
        try {
            saved = localStorage.getItem('frankmangames.options');
        } catch {
            saved = null;
        }
        setLanguage(startupErrorLanguage(saved));
        this.say('Cargando modelos…');
    }

    models(fraction: number): void {
        this.fill(splashProgress('models', fraction));
    }

    /** Montar el juego bloquea el hilo: la barra avanza con una transición, que no depende de él. */
    async game(): Promise<void> {
        this.say('Preparando el mundo…');
        if (this.bar) this.bar.className = 'lenta';
        this.fill(splashProgress('game'));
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
        root.classList.add('fuera');
        setTimeout(() => root.remove(), 600);
    }

    private say(text: string): void {
        if (this.status) this.status.textContent = tr(text);
    }

    private fill(f: number): void {
        if (this.bar) this.bar.style.transform = `scaleX(${f})`;
    }
}
