// Ventana de diálogo con un PNJ (Slice 06): nombre y oficio, lo que dice, la
// misión de la que se habla (objetivos y recompensa) y las opciones. Clic en
// una opción, su número o las flechas para elegir; Esc cierra.
import type { DialogueOptionKind, DialogueView } from '../../rpg/contracts';
import { tr } from '../../i18n';
import type { UiContext } from './context';
import { clear, h, retranslate } from './dom';
import { dialogueChoiceIndex, dialogueOptionsPage, dialoguePortraitId, dialogueTransition } from './dialogueLogic';
import { objectiveText, rewardText } from './questFormat';
import { portraitImg } from './artIcons';
import keywordsJson from '../../../data/rpg/keywords.json';
import { keywordSegments, parseKeywords, type KeywordClass } from '../../rpg/keywords';

/** PN1-11: palabras clave de los diálogos, con su color y en negrita. */
const KEYWORDS = parseKeywords(keywordsJson);

const KIND_MARK: Record<DialogueOptionKind, string> = {
    talk: '',
    offer: '!',
    accept: '✓',
    turnIn: '?',
    progress: '…',
    shop: '¤',
    bye: '',
};

export class DialogueWindow {
    readonly el: HTMLElement;
    private readonly portraitEl: HTMLElement;
    private readonly nameEl: HTMLElement;
    private readonly titleEl: HTMLElement;
    private readonly textEl: HTMLElement;
    private readonly questEl: HTMLElement;
    private readonly optionsEl: HTMLElement;
    private view: DialogueView | null = null;
    private expanded = false;
    private selectedOptionIndex = 0;

    constructor(private readonly ctx: UiContext) {
        this.portraitEl = h('span.dlg-portrait');
        this.nameEl = h('div.dlg-name');
        this.titleEl = h('div.dlg-title');
        this.textEl = h('p.dlg-text');
        this.questEl = h('div.dlg-quest');
        this.optionsEl = h('ol.dlg-options');
        this.optionsEl.id = 'dlg-options';
        this.optionsEl.addEventListener('keydown', (event) => {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
            event.preventDefault();
            event.stopPropagation();
            this.moveOption(event.key === 'ArrowDown' ? 1 : -1);
        });
        this.el = h(
            'div.dialogue',
            null,
            h('header.dlg-head', null, this.portraitEl, this.nameEl, this.titleEl),
            this.textEl,
            this.questEl,
            this.optionsEl,
        );
        this.el.hidden = true;
        this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.el.addEventListener('contextmenu', (e) => e.preventDefault());
        window.addEventListener('resize', () => this.place());
    }

    /** PNJ con la conversación abierta. */
    get npcId(): string | null {
        return this.el.hidden ? null : (this.view?.npcId ?? null);
    }

    open(view: DialogueView): void {
        if (!this.view || this.view.npcId !== view.npcId || this.view.text !== view.text) {
            this.expanded = false;
            this.selectedOptionIndex = 0;
        }
        this.view = view;
        this.el.hidden = false;
        this.render();
        this.place();
        this.focusSelectedOption();
    }

    /**
     * Encima de la barra de abajo, esté donde esté: el hueco de la hoja de estilos sirve para la
     * barra de serie, pero escalada, desplegada o movida la tapaba. Si no cabe, se desplaza dentro.
     */
    private place(): void {
        if (this.el.hidden) return;
        this.el.style.removeProperty('bottom');
        this.el.style.removeProperty('max-height');
        this.el.style.removeProperty('overflow-y');
        const me = this.el.getBoundingClientRect();
        if (me.width === 0) return;
        const vh = window.innerHeight;
        let top = vh;
        for (const bar of document.querySelectorAll<HTMLElement>('.hud-actionbar:not(.split), .hud-section')) {
            const r = bar.getBoundingClientRect();
            if (r.width === 0 || r.height === 0 || r.top < vh / 2) continue;
            if (r.right <= me.left || r.left >= me.right) continue;
            top = Math.min(top, r.top);
        }
        // Píxeles de pantalla → CSS: la interfaz puede ir con zoom.
        const scale = this.el.offsetWidth > 0 ? me.width / this.el.offsetWidth : 1;
        const bottomY = Math.min(me.bottom, top - 8);
        if (bottomY < me.bottom)
            this.el.style.bottom = `${Math.round((parseFloat(getComputedStyle(this.el).bottom) || 0) + (me.bottom - bottomY) / scale)}px`;
        const room = bottomY - 8;
        if (room > 40 && me.height > room) {
            this.el.style.maxHeight = `${Math.round(room / scale)}px`;
            this.el.style.overflowY = 'auto';
        }
    }

    close(): void {
        if (this.el.hidden) return;
        this.el.hidden = true;
        this.view = null;
        this.expanded = false;
        this.selectedOptionIndex = 0;
        this.ctx.session().endDialogue?.();
    }

    /** Elige la opción `index` (0 = la primera). */
    choose(index: number): void {
        const s = this.ctx.session();
        const page = this.view ? dialogueOptionsPage(this.view.options, this.expanded) : null;
        const choiceIndex = dialogueChoiceIndex(this.view, index, page?.options.length ?? 0);
        if (choiceIndex === null) return;
        const transition = dialogueTransition(s.chooseDialogue?.(choiceIndex) ?? null);
        if (transition.type === 'next') {
            this.expanded = false;
            this.selectedOptionIndex = 0;
            this.open(transition.view);
        } else {
            this.el.hidden = true;
            this.view = null;
            this.expanded = false;
            this.selectedOptionIndex = 0;
        }
    }

    /** Repinta con el estado actual (el progreso o la mochila pueden cambiar las opciones). */
    refresh(): void {
        if (this.el.hidden) return;
        const v = this.ctx.session().dialogue?.() ?? null;
        if (v) this.open(v);
        else this.close();
    }

    private render(): void {
        const v = this.view;
        if (!v) return;
        const portrait = portraitImg(dialoguePortraitId(v.npcId));
        this.portraitEl.hidden = !portrait;
        this.portraitEl.innerHTML = portrait ?? '';
        this.nameEl.textContent = tr(v.name);
        this.titleEl.textContent = tr(v.title);
        this.renderText(tr(v.text));
        clear(this.questEl);
        this.questEl.hidden = v.quest === null;
        if (v.quest) {
            const q = v.quest;
            const s = this.ctx.session();
            const list = h('ul.dlg-objectives');
            for (const o of q.objectives)
                list.appendChild(h(`li${o.done ? '.done' : ''}` as 'li', { text: tr(objectiveText(o)) }));
            this.questEl.append(
                h('div.dlg-quest-name', { text: tr(q.name) }),
                list,
                h('div.dlg-reward', { text: tr(`${tr('Recompensa:')} ${rewardText(q.rewards, s.content)}`) }),
            );
        }
        this.renderOptions();
    }

    /** El texto del PNJ con sus [[palabras clave]] resueltas para la clase del personaje. */
    private renderText(text: string): void {
        const s = this.ctx.session();
        const def = s.content.classes[s.player().classId];
        const cls: KeywordClass | null = def ? { resourceId: def.resource.id, mainStat: def.mainStat ?? 'strength' } : null;
        clear(this.textEl);
        this.textEl.append('«');
        for (const seg of keywordSegments(text, KEYWORDS, cls, tr)) {
            if ('keyword' in seg) {
                const b = h('b.dlg-kw', { text: seg.text });
                b.style.color = seg.keyword.color;
                b.dataset['keyword'] = seg.keyword.id;
                this.textEl.append(b);
            } else this.textEl.append(seg.text);
        }
        this.textEl.append('»');
    }

    private renderOptions(focusSelected = false): void {
        const v = this.view;
        if (!v) return;
        clear(this.optionsEl);
        const page = dialogueOptionsPage(v.options, this.expanded);
        if (!page.options.length) this.selectedOptionIndex = 0;
        else if (this.selectedOptionIndex >= page.options.length) this.selectedOptionIndex = page.options.length - 1;
        page.options.forEach((o, i) => {
            const li = h(`li.dlg-opt.k-${o.kind}` as 'li');
            const choice = h('button.dlg-choice', {
                type: 'button',
                'data-option-index': i,
                'aria-current': i === this.selectedOptionIndex ? 'true' : undefined,
            });
            choice.append(h('span.n', { text: `${i + 1}.` }));
            const mark = KIND_MARK[o.kind];
            if (mark) choice.append(h('span.mark', { text: mark }));
            choice.append(h('span.t', { text: o.text }));
            choice.addEventListener('click', () => this.choose(i));
            li.appendChild(choice);
            this.optionsEl.appendChild(li);
        });
        if (page.canToggle) {
            const toggle = h('button.dlg-toggle', {
                type: 'button',
                text: page.expanded ? 'Ver menos' : 'Ver más',
                'aria-expanded': page.expanded ? 'true' : 'false',
                'aria-controls': this.optionsEl.id,
            });
            toggle.addEventListener('click', () => this.toggleOptions());
            this.optionsEl.appendChild(h('li.dlg-more', null, toggle));
        }
        if (focusSelected) this.focusSelectedOption();
    }

    private toggleOptions(): void {
        if (!this.view) return;
        const page = dialogueOptionsPage(this.view.options, this.expanded);
        if (!page.canToggle) return;
        this.expanded = !page.expanded;
        const visible = dialogueOptionsPage(this.view.options, this.expanded).options.length;
        this.selectedOptionIndex = Math.min(this.selectedOptionIndex, visible - 1);
        this.renderOptions(true);
    }

    private moveOption(direction: 1 | -1): void {
        if (!this.view) return;
        const page = dialogueOptionsPage(this.view.options, this.expanded);
        const count = page.options.length;
        if (!count) return;
        if (direction > 0 && !page.expanded && page.canToggle && this.selectedOptionIndex === count - 1) {
            this.expanded = true;
            this.selectedOptionIndex = count;
        } else {
            this.selectedOptionIndex = (this.selectedOptionIndex + direction + count) % count;
        }
        this.renderOptions(true);
    }

    private focusSelectedOption(): void {
        this.optionsEl
            .querySelector<HTMLButtonElement>(`button[data-option-index="${this.selectedOptionIndex}"]`)
            ?.focus();
    }

    /** Vuelve a traducir el diálogo abierto cuando cambia el idioma. */
    retranslate(): void {
        if (this.el.hidden) return;
        this.render();
        retranslate(this.el);
    }
}
