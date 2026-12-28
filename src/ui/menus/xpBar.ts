// Barra de experiencia del HUD (creador, 2026-12-24): grosor fijo y, al pulsarla, se elige si
// enseña la del personaje o la de un oficio. La elección es de la máquina, como el resto del HUD.
import type { ProfessionView } from '../../rpg/professions';
import { grouped, tr, trf } from '../../i18n';
import { artIcon } from './artIcons';
import type { UiContext } from './context';
import { h } from './dom';

const KEY = 'frankmangames.xpBar';

export interface XpLine {
    percent: number;
    text: string;
    job: boolean;
}

/** Lo que enseña la barra: el oficio elegido o, si no existe, el personaje. */
export function xpLine(
    choice: string | null,
    p: { level: number; xp: number; xpToNext: number },
    jobs: readonly ProfessionView[],
): XpLine {
    const job = choice ? jobs.find((j) => j.id === choice) : undefined;
    const s = job ?? p;
    const top = s.xpToNext <= 0;
    const vars = { name: job ? tr(job.name) : '', level: s.level, xp: grouped(s.xp), xpToNext: grouped(s.xpToNext) };
    const text = top
        ? job
            ? trf('{name} · nivel {level} · al máximo', vars)
            : trf('Nivel {level} · al máximo', vars)
        : job
          ? trf('{name} · nivel {level} · {xp} / {xpToNext} XP', vars)
          : trf('Nivel {level} · {xp} / {xpToNext} XP', vars);
    return { percent: top ? 100 : Math.min(100, (100 * s.xp) / s.xpToNext), text, job: !!job };
}

export class XpBar {
    readonly el: HTMLElement;
    private readonly fill = h('div.fill');
    private readonly text = h('div.txt');
    private readonly menu = h('div.hud-xp-menu', { role: 'menu' });
    private choice: string | null = null;
    private painted = '';

    constructor(private readonly ctx: UiContext) {
        try {
            this.choice = localStorage.getItem(KEY) || null;
        } catch {
            /* sin almacenamiento */
        }
        this.menu.hidden = true;
        this.el = h('div.hud-xp', { role: 'button', tabindex: '0', 'aria-haspopup': 'menu' }, this.fill, this.text);
        ctx.tooltip.bind(this.el, () =>
            this.menu.hidden
                ? [
                      { kind: 'title', text: this.text.textContent ?? '', rarity: 'common' },
                      { kind: 'hint', text: 'Pulsa para elegir: personaje u oficio' },
                  ]
                : null,
        );
        this.el.addEventListener('click', (ev) => {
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
        const s = this.ctx.session();
        const row = (id: string | null, icon: string, name: string, level: number): HTMLElement => {
            const b = h(
                'button',
                { type: 'button', role: 'menuitemradio', 'aria-checked': String(id === this.choice) },
                h('span', { html: icon }),
                h('span', { text: name }),
                h('small', { text: trf('nivel {level}', { level }) }),
            );
            b.addEventListener('click', () => this.choose(id));
            return b;
        };
        const jobs = s.professions?.() ?? [];
        this.menu.replaceChildren(
            row(null, artIcon('ui', 'characteristics') ?? '', tr('Personaje'), s.player().level),
            ...jobs.map((j) => row(j.id, artIcon('professions', j.id) ?? '', tr(j.name), j.level)),
        );
        // Fuera de la barra, que recorta lo que se sale de ella; encima o debajo, según quepa.
        (this.el.closest('.menus-root') ?? document.body).appendChild(this.menu);
        const bar = this.el.getBoundingClientRect();
        const box = this.menu.getBoundingClientRect();
        const k = box.width / Math.max(1, this.menu.offsetWidth);
        const above = bar.top - box.height - 6;
        const left = Math.max(4, Math.min(window.innerWidth - box.width - 4, bar.left + (bar.width - box.width) / 2));
        this.menu.style.left = `${left / k}px`;
        this.menu.style.top = `${(above > 4 ? above : bar.bottom + 6) / k}px`;
    }

    private choose(id: string | null): void {
        this.choice = id;
        try {
            localStorage.setItem(KEY, id ?? '');
        } catch {
            /* sin almacenamiento */
        }
        this.toggle(false);
        this.update();
    }

    update(): void {
        const s = this.ctx.session();
        const l = xpLine(this.choice, s.player(), this.choice ? (s.professions?.() ?? []) : []);
        const key = `${l.percent.toFixed(2)}|${l.text}`;
        if (key === this.painted) return;
        this.painted = key;
        this.fill.style.width = `${l.percent}%`;
        this.text.textContent = l.text;
        this.el.classList.toggle('job', l.job);
    }
}
