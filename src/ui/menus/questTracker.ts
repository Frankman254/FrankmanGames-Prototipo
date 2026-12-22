// Seguimiento de la misión activa en el HUD (Slice 06): nombre, objetivos con
// su progreso y, si está lista, a quién entregarla. Clic = abrir el diario.
// RUMBO-01: arriba, la línea de rumbo de la historia (sin elementos nuevos en el HUD).
// REB-19: debajo, el paso en curso del tutorial opcional, con el mismo formato.
import { tr } from '../../i18n';
import type { UiContext } from './context';
import { h } from './dom';
import { questTrackerPresentation } from './questViewLogic';
import './storyScene.css';

export class QuestTracker {
    readonly el: HTMLElement;
    private key = '';

    constructor(
        private readonly ctx: UiContext,
        onClick: () => void,
    ) {
        this.el = h('div.quest-tracker.hud-bar-zone', {
            title: tr(`Diario de misiones (${ctx.keys.label('journal')})`),
        });
        this.el.hidden = true;
        this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.el.addEventListener('click', onClick);
    }

    /** Cada fotograma: repinta sólo si cambió algo. */
    update(): void {
        const q = this.ctx.session().trackedQuest?.() ?? null;
        const rumbo = this.ctx.session().rumbo?.() ?? null;
        const tut = this.ctx.session().tutorial?.() ?? null;
        const view = q ? questTrackerPresentation(q) : null;
        const key = `${rumbo ?? ''}|${tut ? `${tut.step}/${tut.total}` : ''}|${view?.key ?? ''}`;
        if (key === this.key) return;
        this.key = key;
        this.el.hidden = q === null && rumbo === null && tut === null;
        this.el.replaceChildren();
        if (rumbo !== null)
            this.el.appendChild(
                h('div.qt-rumbo', null, h('span.qt-rumbo-label', { text: 'Rumbo' }), h('span', { text: rumbo })),
            );
        if (tut !== null)
            this.el.appendChild(
                h(
                    'div.qt-rumbo.qt-tutorial',
                    null,
                    h('span.qt-rumbo-label', { text: `Tutorial ${tut.step}/${tut.total}` }),
                    h('span', { text: tut.text }),
                ),
            );
        this.el.classList.toggle('ready', q?.state === 'ready');
        if (!q || !view) return;
        const list = h('ul');
        for (const o of view.objectives) list.appendChild(h(`li${o.done ? '.done' : ''}` as 'li', { text: o.text }));
        this.el.append(h('div.qt-name', { text: view.name }), list);
        if (view.next) this.el.appendChild(h('div.qt-next', { text: view.next }));
    }
}
