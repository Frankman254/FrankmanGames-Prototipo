// RUMBO-01 (creador, 2026-12-20, preguntas 1–3): escenas de texto del inicio de la historia.
// El naufragio son frases sobre su imagen (`shipwreckArt.ts`) al entrar en una partida nueva; la marca de la
// orilla, una tarjeta breve al llegar a ella. Qué toca lo decide `src/rpg/rumbo.ts`; aquí solo
// se pinta. Clic, Espacio o Intro siguen; Esc salta. Al terminar no vuelve a salir.
// REB-19: la pregunta del tutorial es una tarjeta con dos botones; Esc elige el segundo (saltar).
import { tr } from '../../i18n';
import type { UiContext } from './context';
import { h } from './dom';
import { ShipwreckArt, shotFor } from './shipwreckArt';
import './storyScene.css';

type Scene = NonNullable<ReturnType<NonNullable<ReturnType<UiContext['session']>['storyScene']>>>;

/** Lo mismo que tarda `.story-scene.leaving` en desaparecer. */
const LEAVE_MS = 900;

export class StoryScenePanel {
    readonly el: HTMLElement;
    private scene: Scene | null = null;
    private index = 0;
    private art: ShipwreckArt | null = null;
    private closing: ReturnType<typeof setTimeout> | null = null;

    constructor(private readonly ctx: UiContext) {
        this.el = h('div.story-scene');
        this.el.dataset['testid'] = 'story-scene';
        this.el.hidden = true;
        this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.el.addEventListener('click', () => {
            if (!this.scene?.choices) this.next();
        });
        // En captura: mientras se lee, las teclas no llegan al juego.
        window.addEventListener('keydown', this.onKey, true);
    }

    get isOpen(): boolean {
        return this.scene !== null;
    }

    /** Cada fotograma: abre la escena pendiente de la sesión, si la hay. */
    update(): void {
        // Se espera a que el naufragio termine de fundirse antes de abrir la siguiente tarjeta.
        if (this.scene || this.closing !== null) return;
        const s = this.ctx.session().storyScene?.() ?? null;
        if (!s || s.lines.length === 0) return;
        this.clear();
        this.scene = s;
        this.index = 0;
        this.paint();
    }

    dispose(): void {
        window.removeEventListener('keydown', this.onKey, true);
        this.clear();
        this.el.remove();
    }

    private readonly onKey = (e: KeyboardEvent): void => {
        if (!this.scene) return;
        if (this.scene.choices) {
            // Ninguna tecla llega al juego. Intro, Espacio y Tab siguen siendo del navegador
            // (activan o mueven el foco de los botones); Esc salta el tutorial.
            e.stopImmediatePropagation();
            if (e.key === 'Escape') {
                e.preventDefault();
                this.finish(1);
            }
            return;
        }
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

    private finish(choice = 0): void {
        const s = this.scene;
        if (!s) return;
        this.scene = null;
        if (this.art) {
            // El naufragio se funde con el mundo; mientras se va, ya no recibe clics.
            this.el.classList.add('leaving');
            this.closing = setTimeout(() => this.clear(), LEAVE_MS);
        } else this.clear();
        this.ctx.session().closeStoryScene?.(s.id, choice);
    }

    private clear(): void {
        if (this.closing !== null) clearTimeout(this.closing);
        this.closing = null;
        this.art?.stop();
        this.art = null;
        this.el.hidden = true;
        this.el.replaceChildren();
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
        if (s.choices) {
            const buttons = s.choices.map((label, i) => {
                const b = h(`button.ss-choice${i === 0 ? '.primary' : ''}` as 'button', { text: label });
                b.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.finish(i);
                });
                return b;
            });
            this.el.replaceChildren(
                h(
                    'div.ss-card',
                    null,
                    h('p.ss-text', { text: s.lines[0]! }),
                    h('div.ss-choices', null, ...buttons),
                    h('div.ss-hint', { text: 'Esc para saltar' }),
                ),
            );
            buttons[0]!.focus();
            return;
        }
        const hint =
            s.style === 'shipwreck'
                ? tr(last ? 'Clic o Espacio para despertar' : 'Clic o Espacio para seguir · Esc para saltar')
                : tr('Clic o Espacio para continuar');
        if (s.style === 'shipwreck') {
            this.art ??= new ShipwreckArt();
            this.art.show(shotFor(this.index, s.lines.length));
        }
        this.el.replaceChildren(
            ...(this.art ? [this.art.el] : []),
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
