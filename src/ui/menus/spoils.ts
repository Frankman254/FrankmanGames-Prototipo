// Ventana de botín de fin de combate (`muerte-botin`): monedas, XP y objetos
// que le tocaron al jugador. No es modal (el juego sigue). Clic en un objeto =
// tomarlo; «Tomar todo» se lleva lo que quepa; se cierra sola tras
// `autoCloseSeconds` y entonces recoge lo que quepa (lo demás cae a los pies).
import { grouped, tr, trf } from '../../i18n';
import type { SpoilsView } from '../../rpg/contracts';
import type { RpgContent } from '../../rpg/content';
import type { UiContext } from './context';
import { button, clear, h } from './dom';
import { itemTooltip } from './format';
import { RARITY_COLOR, itemIcon, namedIcon } from './icons';
import { Panel } from './panel';
import { goalPrize } from './worldHud';

/** Si los datos no lo dicen (sesiones sin `spoils.json`). */
const DEFAULT_AUTO_CLOSE = 12;

export class SpoilsPanel extends Panel {
    private readonly foes: HTMLElement;
    private readonly summary: HTMLElement;
    private readonly grid: HTMLElement;
    private readonly countdown: HTMLElement;
    /** Segundos hasta cerrarse sola. */
    private remaining = 0;
    private shownId = -1;

    constructor(ctx: UiContext) {
        super(ctx, tr('Botín del combate'), 'panel-spoils', () => this.finish());
        this.foes = h('ul.spoils-foes');
        this.summary = h('div.spoils-summary');
        this.grid = h('div.shop-grid.spoils-grid');
        this.countdown = h('span.hint');
        this.body.append(
            h('h4', { text: tr('Enemigos derrotados') }),
            this.foes,
            h('h4', { text: tr('Has conseguido') }),
            this.summary,
            this.grid,
            h(
                'div.inv-footer',
                null,
                this.countdown,
                button(tr('Tomar todo'), () => this.takeAll(), 'primary small'),
            ),
        );
    }

    /** Hay botín nuevo: abre (o rehace) la ventana y reinicia la cuenta atrás. */
    show(): void {
        const v = this.ctx.session().spoils?.() ?? null;
        if (!v) return;
        if (v.id !== this.shownId) this.remaining = v.autoCloseSeconds ?? DEFAULT_AUTO_CLOSE;
        this.shownId = v.id;
        if (this.isOpen) this.invalidate();
        else this.open();
    }

    /** Cada fotograma con el tiempo real; `running` = sin ventanas modales (en pausa no cuenta). */
    update(dt: number, running: boolean): void {
        if (!this.isOpen || !running) return;
        if (this.ctx.session().player().spectral?.active) {
            this.countdown.textContent = tr('Recupera tu forma viva para recoger el botín');
            return;
        }
        this.remaining -= dt;
        const n = Math.max(0, Math.ceil(this.remaining));
        const text = `${tr('Se cierra en')} ${n} s`;
        if (this.countdown.textContent !== text) this.countdown.textContent = text;
        if (this.remaining <= 0) this.finish();
    }

    private takeAll(): void {
        const r = this.ctx.session().takeSpoils?.('all');
        if (r) this.report(r);
        this.afterTake();
    }

    /** Cerrar (botón, tiempo): recoge lo que quepa; lo demás cae al suelo. */
    private finish(): void {
        if (this.ctx.session().player().spectral?.active) return;
        this.ctx.session().closeSpoils?.();
        this.close();
    }

    private afterTake(): void {
        if (this.ctx.session().spoils?.()) this.invalidate();
        else this.close();
    }

    render(): void {
        const s = this.ctx.session();
        const v: SpoilsView | null = s.spoils?.() ?? null;
        if (!v) {
            this.close();
            return;
        }
        clear(this.summary);
        const coin = h('span.coin');
        coin.innerHTML = namedIcon('coin', '#e7c25a');
        const gold = h(
            'button.spoils-gold',
            { type: 'button', disabled: v.gold <= 0, title: tr('Tomar las monedas') },
            coin,
            h('b', { text: grouped(v.gold) }),
            ' ' + tr('monedas'),
        );
        gold.addEventListener('click', () => {
            this.report(s.takeSpoils!('gold'));
            this.afterTake();
        });
        const total = v.items.reduce((n, it) => n + it.quantity, 0);
        const who = v.participants.length > 1 ? ` · ${tr('tu parte')} ${Math.round(v.share * 100)} %` : '';
        this.summary.append(
            gold,
            h('span.spoils-total', { text: `${grouped(total)} ${total === 1 ? tr('objeto') : tr('objetos')}` }),
            ...(v.xp > 0 ? [h('span.spoils-total', { text: `+${grouped(v.xp)} XP` })] : []),
        );
        for (const c of v.challenges ?? [])
            this.summary.append(
                h(
                    `div.spoils-goal${c.won ? '.won' : ''}` as 'div',
                    null,
                    h('b', { text: `${c.won ? '✓' : '✗'} ${tr(c.name)}` }),
                    h('span', { text: c.won ? goalPrize(c.xp, c.loot) : tr('Reto perdido') }),
                ),
            );
        if (v.bonusXp || v.bonusItems)
            this.summary.append(
                h('div.spoils-goal.won', { text: trf('Por los retos: +{xp} XP y {n} objetos de más', { xp: grouped(v.bonusXp ?? 0), n: v.bonusItems ?? 0 }) }),
            );
        clear(this.foes);
        for (const f of v.foes ?? []) {
            const name = (s.content as Partial<RpgContent>).enemies?.[f.archetype]?.name ?? f.archetype;
            this.foes.append(
                h('li', null, h('b', { text: `${f.count} ×` }), h('span', { text: tr(name) }), h('small', { text: `${tr('niv.')} ${f.level}` })),
            );
        }
        // Un botín guardado antes de llevar la lista solo sabe cuántos fueron.
        if (!v.foes?.length)
            this.foes.append(h('li', null, h('span', { text: `${v.kills} ${v.kills === 1 ? tr('baja') : tr('bajas')}` })));
        this.foes.append(h('li.spoils-time', { text: `${tr('Combate')} · ${Math.round(v.seconds)} s${who}` }));
        clear(this.grid);
        for (const it of v.items) {
            const def = s.content.items[it.itemId];
            if (!def) continue;
            const cell = h('div.cell.filled.shop-cell');
            cell.innerHTML = itemIcon(def);
            cell.style.setProperty('--rar', RARITY_COLOR[def.rarity]);
            cell.classList.add(`r-${def.rarity}`);
            if (it.quantity > 1) cell.appendChild(h('span.qty', { text: String(it.quantity) }));
            this.ctx.tooltip.bind(cell, () =>
                itemTooltip(it, {
                    content: s.content,
                    equipment: s.equipment(),
                    equipped: false,
                    compare: [],
                    sellValue: 0,
                    playerLevel: s.player().level,
                    showRollRanges: this.ctx.tooltip.detailsHeld,
                    priceLine: tr('Clic: tomar'),
                }),
            );
            cell.addEventListener('click', () => {
                this.ctx.tooltip.hide();
                this.report(s.takeSpoils!(it.uid));
                this.afterTake();
            });
            this.grid.appendChild(cell);
        }
        if (v.items.length === 0) this.grid.appendChild(h('span.hint', { text: tr('Sin objetos esta vez.') }));
    }
}
