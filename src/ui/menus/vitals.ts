// UI-LOTE-24 (creador, 2026-12-24): vida, recurso y cifras de la barra de abajo. El Pulso sale de aquí
// (sigue en Características y avisa al bajar). Varios diseños para que el creador elija: se cambian
// pulsando el recuadro. La elección es de la máquina, como el resto del HUD.
import type { PlayerView, StatId } from '../../rpg/contracts';
import { tr, trf } from '../../i18n';
import type { UiContext } from './context';
import { h } from './dom';
import { formatStatValue, statLabel } from './format';

export const VITAL_DESIGNS = [
    { id: 'corazon', name: 'Corazón y gota' },
    { id: 'partido', name: 'Corazón partido' },
    { id: 'esferas', name: 'Esferas' },
    { id: 'espejos', name: 'Espejos' },
    { id: 'tembleque', name: 'Tembleque' },
    { id: 'abanico', name: 'Abanico' },
    { id: 'canas', name: 'Cañas' },
] as const;
export type VitalDesign = (typeof VITAL_DESIGNS)[number]['id'];

/** Cifras que se pueden enseñar junto a la vida, en su orden. */
export const VITAL_FIGURES: readonly StatId[] = [
    'cooldownReduction',
    'moveSpeed',
    'critChance',
    'power',
    'healthRegen',
    'resourceRegen',
];
export const MAX_FIGURES = 3;

/** Iconos propios de trazo: reloj de arena, paso doble, estallido, sol, hoja y gota. */
const PATHS: Partial<Record<StatId, string>> = {
    cooldownReduction:
        '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/><path d="M9 20c0-3 3-4 3-4s3 1 3 4z" fill="currentColor"/>',
    moveSpeed: '<path d="M5 5l7 7-7 7M13 5l7 7-7 7" stroke-width="3"/>',
    critChance:
        '<path d="M12 2l2.4 6.2L21 6l-3.4 5.6L22 16l-6.500.3L15 22l-3.500-4.500L7 21l.200-5.500L2 14l5-3L4 5l6 2.600z"/>',
    power: '<circle cx="12" cy="12" r="4.500" fill="currentColor"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4.200 4.200L7 7M17 17l2.800 2.800M4.200 19.800L7 17M17 7l2.800-2.800"/>',
    healthRegen: '<path d="M20 3C9 3 4 8 4 14c0 3 2 6 6 6 7 0 10-6 10-17z"/><path d="M3 22L14 10"/>',
    resourceRegen: '<path d="M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z"/><path d="M12 11v7M8.500 14.500h7"/>',
};
const figIcon = (id: StatId): string =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[id] ?? ''}</svg>`;

export interface VitalChoice {
    design: VitalDesign;
    figures: StatId[];
}

const KEY = 'frankmangames.vitals';
const DEFAULT: VitalChoice = { design: 'corazon', figures: ['cooldownReduction', 'moveSpeed'] };

/** Lee la elección guardada; lo que no exista vuelve a lo de serie. */
export function parseVitalChoice(raw: string | null): VitalChoice {
    try {
        const o = JSON.parse(raw ?? 'null') as Partial<VitalChoice> | null;
        const figures = Array.isArray(o?.figures) ? VITAL_FIGURES.filter((f) => o.figures!.includes(f)) : [];
        return {
            design: VITAL_DESIGNS.find((d) => d.id === o?.design)?.id ?? DEFAULT.design,
            figures: figures.length ? figures.slice(0, MAX_FIGURES) : [...DEFAULT.figures],
        };
    } catch {
        return { ...DEFAULT, figures: [...DEFAULT.figures] };
    }
}

/** Pone o quita una cifra: siempre queda una y nunca pasan de tres. */
export function toggleFigure(figures: readonly StatId[], id: StatId): StatId[] {
    const next = figures.includes(id) ? figures.filter((f) => f !== id) : [...figures, id];
    if (!next.length || next.length > MAX_FIGURES) return [...figures];
    return VITAL_FIGURES.filter((f) => next.includes(f));
}

const part = (value: number, max: number): number => Math.max(0, Math.min(1, value / Math.max(1, max)));

class Gauge {
    readonly el: HTMLElement;
    private readonly now = h('b');
    private readonly max = h('small');
    private painted = '';
    private still = 0;

    constructor(kind: 'hp' | 'res') {
        this.el = h(
            `div.vital.${kind}`,
            null,
            h('i.vital-shell'),
            h('i.vital-fill', null, h('i.vital-liquid')),
            h('i.vital-glass'),
            h('div.vital-txt', null, this.now, this.max),
        );
    }

    paint(value: number, max: number): void {
        const key = `${value}/${max}`;
        if (key === this.painted) return;
        this.painted = key;
        const p = part(value, max);
        this.el.style.setProperty('--p', p.toFixed(4));
        this.el.classList.toggle('low', p <= 0.25);
        // El oleaje solo corre mientras la cifra cambia: en reposo la barra no gasta.
        this.el.classList.add('moving');
        window.clearTimeout(this.still);
        this.still = window.setTimeout(() => this.el.classList.remove('moving'), 1200);
        this.now.textContent = String(value);
        this.max.textContent = ` / ${max}`;
    }
}

export class Vitals {
    readonly el: HTMLElement;
    private readonly hp = new Gauge('hp');
    private readonly res = new Gauge('res');
    private readonly figs = h('div.vital-figs');
    private readonly menu = h('div.hud-xp-menu.vital-menu', { role: 'menu' });
    private choice: VitalChoice;
    private figKey = '';

    constructor(
        private readonly ctx: UiContext,
        portrait: HTMLElement,
        private readonly name: HTMLElement,
    ) {
        let raw: string | null = null;
        try {
            raw = localStorage.getItem(KEY);
        } catch {
            /* sin almacenamiento */
        }
        this.choice = parseVitalChoice(raw);
        this.menu.hidden = true;
        this.el = h(
            'div.hud-frame',
            {
                role: 'button',
                tabindex: '0',
                'aria-haspopup': 'menu',
                'aria-label': tr('Vida y recurso: elegir diseño y cifras'),
            },
            portrait,
            h('div.vitals', null, name, this.hp.el, this.res.el, this.figs),
        );
        this.el.dataset.design = this.choice.design;
        ctx.tooltip.bind(this.el, () => (this.menu.hidden ? this.tip() : null));
        this.el.addEventListener('click', () => {
            if (document.body.classList.contains('hud-editing')) return;
            this.toggle(this.menu.hidden);
        });
        this.el.addEventListener('keydown', (ev) => {
            if (ev.key === 'Escape' && !this.menu.hidden) {
                ev.stopPropagation();
                this.toggle(false);
            } else if (ev.target === this.el && (ev.key === 'Enter' || ev.key === ' ')) {
                ev.preventDefault();
                ev.stopPropagation();
                this.toggle(this.menu.hidden);
            }
        });
    }

    private tip() {
        const s = this.ctx.session();
        const p = s.player();
        const stat = (id: StatId): string =>
            `${statLabel(id)}: ${formatStatValue(id, p.stats.find((l) => l.stat === id)?.value ?? 0)}`;
        return [
            { kind: 'title' as const, text: this.name.textContent ?? '', rarity: 'common' as const },
            { kind: 'text' as const, text: trf('Vida {value} / {max}', { value: p.health, max: p.maxHealth }) },
            {
                kind: 'text' as const,
                text: trf('{resource} {value} / {max}', {
                    resource: s.content.classes[p.classId]?.resource.name ?? 'Recurso',
                    value: p.resource,
                    max: p.maxResource,
                }),
            },
            ...this.choice.figures.map((id) => ({ kind: 'text' as const, text: stat(id) })),
            { kind: 'hint' as const, text: 'Pulsa para elegir el diseño y las cifras' },
        ];
    }

    private readonly outside = (ev: Event): void => {
        const t = ev.target;
        if (!(t instanceof Node) || !(this.el.contains(t) || this.menu.contains(t))) this.toggle(false);
    };

    private toggle(open: boolean): void {
        this.menu.hidden = !open;
        document.removeEventListener('pointerdown', this.outside, true);
        if (!open) {
            this.menu.remove();
            return;
        }
        this.ctx.tooltip.hide();
        document.addEventListener('pointerdown', this.outside, true);
        this.fillMenu();
        // Fuera de la barra, que recorta lo que se sale de ella.
        (this.el.closest('.menus-root') ?? document.body).appendChild(this.menu);
        const bar = this.el.getBoundingClientRect();
        const box = this.menu.getBoundingClientRect();
        const k = box.width / Math.max(1, this.menu.offsetWidth);
        const above = bar.top - box.height - 14;
        const left = Math.max(4, Math.min(window.innerWidth - box.width - 4, bar.left));
        this.menu.style.left = `${left / k}px`;
        this.menu.style.top = `${(above > 4 ? above : bar.bottom + 6) / k}px`;
    }

    private fillMenu(): void {
        const row = (role: string, on: boolean, icon: string, text: string, pick: () => VitalChoice): HTMLElement => {
            const b = h(
                'button',
                { type: 'button', role, 'aria-checked': String(on) },
                h('span', { html: icon }),
                h('span', { text }),
            );
            b.addEventListener('click', () => this.choose(pick()));
            return b;
        };
        const { design, figures } = this.choice;
        this.menu.replaceChildren(
            h('p', { text: tr('Diseño') }),
            ...VITAL_DESIGNS.map((d, i) =>
                row('menuitemradio', d.id === design, String(i + 1), tr(d.name), () => ({ design: d.id, figures })),
            ),
            h('p', { text: trf('Cifras (hasta {max})', { max: MAX_FIGURES }) }),
            ...VITAL_FIGURES.map((f) =>
                row('menuitemcheckbox', figures.includes(f), figIcon(f), statLabel(f), () => ({
                    design,
                    figures: toggleFigure(figures, f),
                })),
            ),
        );
    }

    private choose(choice: VitalChoice): void {
        this.choice = choice;
        this.el.dataset.design = choice.design;
        try {
            localStorage.setItem(KEY, JSON.stringify(choice));
        } catch {
            /* sin almacenamiento */
        }
        this.fillMenu();
        this.update(this.ctx.session().player());
    }

    update(p: PlayerView): void {
        this.hp.paint(p.health, p.maxHealth);
        this.res.paint(p.resource, p.maxResource);
        const figs = this.choice.figures.map((id) => {
            const value = p.stats.find((l) => l.stat === id)?.value ?? 0;
            return { id, text: formatStatValue(id, value) };
        });
        const key = figs.map((f) => `${f.id}${f.text}`).join('|');
        if (key === this.figKey) return;
        this.figKey = key;
        this.figs.replaceChildren(
            ...figs.map((f) =>
                h('span.vital-fig', { 'data-stat': f.id }, h('i', { html: figIcon(f.id) }), h('b', { text: f.text })),
            ),
        );
    }
}
