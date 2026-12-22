// EQUIPO-AVISO (creador, 2026-12-20, pregunta 34): tarjeta muy visible que pide
// equipar el arma o la ropa recibidas. La decide `src/rpg/equipHint.ts`; aquí solo se
// pinta. Se va sola al equipar. Clic = abrir la mochila, donde la pieza brilla.
import { tr, trf } from '../../i18n';
import type { UiContext } from './context';
import { h } from './dom';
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
        const key = hint ? `${hint.uid}|${hint.more}|${bagOpen ? 1 : 0}` : '';
        if (key === this.key) return;
        this.key = key;
        this.el.hidden = hint === null;
        if (!hint) return;
        const def = this.ctx.session().content.items[hint.itemId];
        const icon = h('div.eh-icon');
        if (def) icon.innerHTML = itemIcon(def);
        const how = bagOpen
            ? trf('Haz doble clic en la pieza que brilla para ponértela.')
            : trf('Abre la mochila ({key}) y haz doble clic en la pieza que brilla.', {
                  key: this.ctx.keys.label('inventory'),
              });
        const text = h(
            'div.eh-text',
            null,
            h('div.eh-title', { text: trf('Equípate: {name}', { name: def?.name ?? hint.name }) }),
            h('div.eh-how', { text: how }),
        );
        if (hint.more > 0)
            text.appendChild(h('div.eh-more', { text: hint.more === 1 ? tr('Y 1 pieza más espera en la mochila.') : trf('Y {n} piezas más esperan en la mochila.', { n: hint.more }) }));
        this.el.replaceChildren(icon, text);
        this.el.classList.toggle('bag-open', bagOpen);
    }
}
