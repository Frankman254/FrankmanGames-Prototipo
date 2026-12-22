// EQUIPO-AVISO (creador, 2026-12-20, pregunta 34): tarjeta muy visible que pide
// equipar el arma o la ropa recibidas. La decide `src/rpg/equipHint.ts`; aquí solo se
// pinta. Se va sola al equipar. Clic = abrir la mochila, donde la pieza brilla.
import { language } from '../../i18n';
import type { UiContext } from './context';
import { h } from './dom';
import { equipHintTexts } from './equipHintText';
import { itemIcon } from './icons';
import './equipHintCard.css';

export class EquipHintCard {
    readonly el: HTMLElement;
    private key = '';

    constructor(
        private readonly ctx: UiContext,
        onClick: () => void,
    ) {
        this.el = h('div.equip-hint-card', { role: 'status' });
        this.el.dataset['testid'] = 'equip-hint';
        this.el.hidden = true;
        this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.el.addEventListener('click', onClick);
    }

    /** uid de la pieza avisada (la mochila la resalta), o null. */
    get uid(): string | null {
        return this.ctx.session().equipHint?.()?.uid ?? null;
    }

    /** Cada fotograma: repinta solo si cambió algo. */
    update(bagOpen: boolean): void {
        const hint = this.ctx.session().equipHint?.() ?? null;
        // Con el idioma: al cambiarlo, la tarjeta se repinta (sus frases son compuestas).
        const key = hint ? `${language()}|${hint.uid}|${hint.more}|${bagOpen ? 1 : 0}` : '';
        if (key === this.key) return;
        this.key = key;
        this.el.hidden = hint === null;
        if (!hint) return;
        const def = this.ctx.session().content.items[hint.itemId];
        const icon = h('div.eh-icon');
        if (def) icon.innerHTML = itemIcon(def);
        const t = equipHintTexts(def?.name ?? hint.name, hint.more, bagOpen, this.ctx.keys.label('inventory'));
        const text = h('div.eh-text', null, h('div.eh-title', { text: t.title }), h('div.eh-how', { text: t.how }));
        if (t.more) text.appendChild(h('div.eh-more', { text: t.more }));
        this.el.replaceChildren(icon, text);
        this.el.classList.toggle('bag-open', bagOpen);
    }
}
