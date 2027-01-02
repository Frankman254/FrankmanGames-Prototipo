// TRAZOS-01: los trazos en la ventana del personaje (los que llevas y los que pintas) y sus avisos.
import { tr, trf } from '../../i18n';
import { PRIMARY_STATS, type CommandResult, type PrimaryStat, type SessionEvent } from '../../rpg/contracts';
import type { UiContext } from './context';
import { button, clear, h } from './dom';
import { statColor, statLabel } from './format';

type StrokeEvent = Extract<SessionEvent, { type: 'strokes' }>;

/** El aviso de cada cambio, con sus cifras. `next`: frescos del próximo jefe distinto. */
export function strokeNews(e: StrokeEvent, next: number): string {
    switch (e.why) {
        case 'boss':
            return trf(
                'Trazos ganados: fijos {sure}, frescos {fresh}. Los frescos se fijan en una Piedra Pintada. Si sigues, otro jefe distinto te da {next}.',
                { sure: e.sure, fresh: e.fresh, next },
            );
        case 'challenge':
            return trf('Retos cumplidos. Trazos frescos de más: {n}.', { n: e.fresh });
        case 'fixed':
            return trf('La piedra fijó tus trazos frescos ({n}): ya no se pierden.', { n: e.sure });
        case 'lost':
            return trf('Al caer se borraron tus trazos frescos ({n}). Los fijos siguen contigo.', { n: e.fresh });
        case 'low':
            return tr('Este jefe ya no te da trazos: está muy por debajo de tu nivel.');
    }
}

const AMOUNTS = [1, 10, 100];

/** El bloque plegable de la ventana del personaje. */
export class StrokesBox {
    readonly el = h('details.stat-group.char-strokes') as HTMLDetailsElement;
    private readonly count = h('span');
    private readonly body = h('div.stroke-body');
    private amount = 10;

    constructor(
        private readonly ctx: UiContext,
        private readonly report: (r: CommandResult) => void,
    ) {
        this.el.append(h('summary', null, h('h4', { text: 'Trazos' }), this.count), this.body);
    }

    render(): void {
        const s = this.ctx.session();
        const v = s.strokes?.();
        this.el.hidden = !v;
        if (!v) return;
        this.count.textContent = trf('fijos {sure} · frescos {fresh}', { sure: v.sure, fresh: v.fresh });
        clear(this.body);
        this.body.append(
            h('p.hint', {
                text: trf(
                    'Los dejan los jefes. Cada trazo fijo pinta 1 punto de una característica, hasta {cap} en cada una. Los frescos se fijan en una Piedra Pintada y se pierden si caes. El próximo jefe distinto te da {next} frescos.',
                    { cap: v.cap, next: v.next },
                ),
            }),
            h(
                'div.stroke-amounts',
                { role: 'group', 'aria-label': tr('Trazos que pinta cada botón') },
                h('span', { text: 'Pintar de' }),
                ...AMOUNTS.map((n) => {
                    const b = button(
                        String(n),
                        () => {
                            this.amount = n;
                            this.render();
                        },
                        'small points-chip',
                    );
                    b.setAttribute('aria-pressed', String(n === this.amount));
                    return b;
                }),
            ),
            ...PRIMARY_STATS.map((stat) => this.row(stat, v.drawn[stat] ?? 0, v.cap, v.sure)),
        );
        const drawn = PRIMARY_STATS.reduce((n, stat) => n + (v.drawn[stat] ?? 0), 0);
        if (drawn > 0)
            this.body.append(button(trf('Borrar el dibujo ({n})', { n: drawn }), () => this.askErase(drawn), 'small'));
    }

    private row(stat: PrimaryStat, have: number, cap: number, sure: number): HTMLElement {
        const name = tr(statLabel(stat));
        const go = button('Pintar', () => this.report(this.ctx.session().drawStrokes!(stat, this.amount)), 'small');
        go.disabled = sure <= 0 || have >= cap;
        go.setAttribute('aria-label', trf('Pintar trazos de {stat}', { stat: name }));
        const fill = h('i');
        fill.style.width = `${(have / cap) * 100}%`;
        const row = h(
            'div.stroke-row',
            { 'data-stat': stat },
            h('span.n', { text: name }),
            h('span.stroke-bar', { 'aria-hidden': 'true' }, fill),
            h('b', { text: trf('{n} de {max}', { n: have, max: cap }) }),
            go,
        );
        row.style.setProperty('--stat', statColor(stat));
        return row;
    }

    private askErase(n: number): void {
        this.ctx.confirm({
            title: 'Borrar el dibujo',
            text: trf('¿Borrar los {n} trazos pintados? Vuelven a ti como trazos fijos para pintarlos de otra forma.', {
                n,
            }),
            yes: 'Borrar',
            onYes: () => this.report(this.ctx.session().eraseStrokes!()),
        });
    }
}
