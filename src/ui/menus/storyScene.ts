// RUMBO-01 (creador, 2026-12-20, preguntas 1–3): escenas de texto del inicio de la historia.
// El naufragio son tarjetas sobre fondo negro al entrar en una partida nueva; la marca de la
// orilla, una tarjeta breve al llegar a ella. Qué toca lo decide `src/rpg/rumbo.ts`; aquí solo
// se pinta. Clic, Espacio o Intro siguen; Esc salta. Al terminar no vuelve a salir.
import { tr } from '../../i18n';
import type { UiContext } from './context';
import { h } from './dom';
import './storyScene.css';

type Scene = NonNullable<ReturnType<NonNullable<ReturnType<UiContext['session']>['storyScene']>>>;

export class StoryScenePanel {
    readonly el: HTMLElement;
    private scene: Scene | null = null;
    private index = 0;

    constructor(private readonly ctx: UiContext) {
        this.el = h('div.story-scene');
        this.el.dataset['testid'] = 'story-scene';
        this.el.hidden = true;
        this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.el.addEventListener('click', () => this.next());
        // En captura: mientras se lee, las teclas no llegan al juego.
        window.addEventListener('keydown', this.onKey, true);
    }

    get isOpen(): boolean {
        return this.scene !== null;
    }

    /** Cada fotograma: abre la escena pendiente de la sesión, si la hay. */
    update(): void {
        if (this.scene) return;
        const s = this.ctx.session().storyScene?.() ?? null;
        if (!s || s.lines.length === 0) return;
        this.scene = s;
        this.index = 0;
        this.paint();
    }

    dispose(): void {
        window.removeEventListener('keydown', this.onKey, true);
        this.el.remove();
    }

    private readonly onKey = (e: KeyboardEvent): void => {
        if (!this.scene) return;
        if (e.key === 'Escape') this.finish();
        else if (e.key === ' ' || e.key === 'Enter') this.next();
        else return;
        e.preventDefault();
        e.stopImmediatePropagation();
    };

    private next(): void {
        if (!this.scene) return;
        if (this.index + 1 < this.scene.lines.length) {
            this.index++;
            this.paint();
        } else this.finish();
    }

    private finish(): void {
        const s = this.scene;
        if (!s) return;
        this.scene = null;
        this.el.hidden = true;
        this.el.replaceChildren();
        this.ctx.session().closeStoryScene?.(s.id);
    }

    private paint(): void {
        const s = this.scene!;
        const last = this.index === s.lines.length - 1;
        this.el.className = `story-scene ${s.style}`;
        this.el.dataset['scene'] = s.id;
        this.el.hidden = false;
        const dots = h('div.ss-dots');
        if (s.lines.length > 1)
            s.lines.forEach((_, i) => dots.appendChild(h(`span${i <= this.index ? '.on' : ''}` as 'span')));
        const hint =
            s.style === 'shipwreck'
                ? tr(last ? 'Clic o Espacio para despertar' : 'Clic o Espacio para seguir · Esc para saltar')
                : tr('Clic o Espacio para continuar');
        this.el.replaceChildren(
            h(
                'div.ss-card',
                null,
                // La clave cambia en cada tarjeta: la animación de entrada vuelve a correr.
                h('p.ss-text', { text: s.lines[this.index]! }),
                dots,
                h('div.ss-hint', { text: hint }),
            ),
        );
    }
}
