// HECHIZO-AVISO (creador, 2026-12-21: «Sí, enseñarlo»): tarjeta corta que enseña la tecla y
// el primer hechizo de la clase antes de la primera pelea. La decide `src/rpg/spellHint.ts`;
// aquí solo se pinta, con el estilo de la de EQUIPO-AVISO. Se va sola al lanzar el hechizo.
import { language } from '../../i18n';
import type { Action } from './keybindings';
import type { UiContext } from './context';
import { h } from './dom';
import { spellIcon } from './icons';
import { spellHintTexts } from './spellHintText';
import './equipHintCard.css';

export class SpellHintCard {
    readonly el: HTMLElement;
    private key = '';

    constructor(private readonly ctx: UiContext) {
        this.el = h('div.equip-hint-card.spell-hint-card', { role: 'status' });
        this.el.dataset['testid'] = 'spell-hint';
        this.el.hidden = true;
        this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    }

    /** Cada fotograma: repinta solo si cambió algo. */
    update(): void {
        const hint = this.ctx.session().spellHint?.() ?? null;
        const keyLabel = hint ? this.ctx.keys.label(`hotbar${hint.slot + 1}` as Action) : '';
        const key = hint ? `${language()}|${hint.spellId}|${keyLabel}` : '';
        if (key === this.key) return;
        this.key = key;
        this.el.hidden = hint === null;
        if (!hint) return;
        const def = this.ctx.session().content.spells[hint.spellId];
        const icon = h('div.eh-icon');
        if (def) icon.innerHTML = spellIcon(def);
        const t = spellHintTexts(def?.name ?? hint.name, keyLabel);
        const text = h('div.eh-text', null, h('div.eh-title', { text: t.title }), h('div.eh-how', { text: t.how }));
        this.el.replaceChildren(icon, text);
    }
}
