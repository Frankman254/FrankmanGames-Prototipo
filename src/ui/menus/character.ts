// Hoja de personaje (UI-FICHA-01): quién soy y cómo de fuerte soy, repartir puntos viendo qué
// gano, y de dónde sale cada cifra. Las cuentas están en `characterLogic.ts`.
import { grouped, tr, trf } from '../../i18n';
import {
    ELEMENTS,
    PRIMARY_STATS,
    type Element,
    type PlayerView,
    type PrimaryStat,
    type StatId,
    type StatLine,
} from '../../rpg/contracts';
import { setCounts, setSize, setTiers } from '../../rpg/items';
import { artIcon, portraitImg } from './artIcons';
import { playerPowers, previewSpend, sheetFrom, type PowerLine, type SpendPreview } from './characterLogic';
import { sourceName, type UiContext } from './context';
import { button, clear, h } from './dom';
import {
    ELEMENT_LABEL,
    formatModValue,
    formatModifier,
    formatStatValue,
    pulseText,
    setBonusLines,
    statColor,
    statLabel,
    type TipLine,
} from './format';
import { ELEMENT_COLOR, namedIcon, statusIcon } from './icons';
import { Panel } from './panel';

/** Para qué sirve cada característica, en una frase corta. */
const PRIMARY_HINT: Record<PrimaryStat, string> = {
    strength: 'Daño de tierra y carga',
    agility: 'Daño de aire, placaje y huida',
    intellect: 'Daño de fuego y curaciones',
    calm: 'Daño de hielo y más aguante',
    flow: 'Daño de agua y hallazgo de botín',
    will: 'Daño de rayo y concentración',
    vitality: 'Vida máxima',
    spirit: 'Regeneración de recurso',
};

/** Qué significa cada cifra derivada; sale al pasar el ratón. */
const DERIVED_HINT: Partial<Record<StatId, string>> = {
    // La fila dice «carga» a secas porque no cabe más; aquí, entera.
    strength: 'Daño de tierra y capacidad de carga',
    power: 'Aumenta todo el daño que haces',
    weaponPower: 'Potencia que solo cuenta para los ataques con arma',
    elementalDamage: 'Se suma a cada golpe, sea del elemento que sea',
    ward: 'Resta esta cantidad a cada golpe que recibes, hasta la mitad del golpe',
    critChance: 'Se suma al crítico propio de cada hechizo',
    critBonus: 'Daño extra cuando un golpe es crítico',
    cooldownReduction: 'Tus hechizos vuelven antes',
    castStability: 'Resiste los fallos y retrasos al lanzar',
    healingPower: 'Aumenta la vida que curas',
    flatHealing: 'Vida que se suma a cada cura y a cada pulso de una cura continua',
    healthRegen: 'Vida que recuperas cada segundo',
    resourceRegen: 'Recurso que recuperas cada segundo',
    tackle: 'Te ayuda a retener a los enemigos que tienes al lado',
    escape: 'Te ayuda a soltarte de quien te retiene',
    slowResist: 'Acorta lo que te frena o te deja quieto',
    moveSpeed: 'Metros que recorres por segundo',
    discovery: 'Encuentras botín raro más a menudo',
    pickupRadius: 'Distancia a la que recoges el botín',
    experienceGain: 'Experiencia extra que ganas',
};

/** Nombre corto para las cifras derivadas; el completo sale en la ficha emergente. */
const SHORT_LABEL: Partial<Record<StatId, string>> = {
    critChance: 'Crítico',
    elementalDamage: 'Daño a todo',
    cooldownReduction: 'Enfriamiento',
    healingPower: 'Curación',
    flatHealing: 'Curas fijas',
    healthRegen: 'Regenera vida',
    resourceRegen: 'Regenera recurso',
    slowResist: 'Contra controles',
    pickupRadius: 'Recogida',
};

const GROUPS: { id: string; title: string; stats: StatId[] }[] = [
    {
        id: 'offense',
        title: 'Ofensa',
        stats: [
            'power',
            'elementalDamage',
            'critChance',
            'critBonus',
            'weaponPower',
            'cooldownReduction',
            'castStability',
            'healingPower',
            'flatHealing',
        ],
    },
    { id: 'defense', title: 'Defensa', stats: ['ward', 'healthRegen', 'slowResist', 'tackle', 'escape'] },
    {
        id: 'utility',
        title: 'Utilidad',
        stats: ['moveSpeed', 'resourceRegen', 'discovery', 'experienceGain', 'pickupRadius'],
    },
];

const AMOUNTS = [10, 100, 200, 300];

const range = ([min, max]: readonly [number, number]): string =>
    Math.round(min) === Math.round(max) ? `${Math.round(min)}` : `${Math.round(min)}–${Math.round(max)}`;

/** Cifra de la hoja: a partir de 10 el decimal ya no dice nada. */
function sheetValue(stat: StatId, value: number): string {
    const plain = Math.abs(value) >= 10 && !/Chance|Bonus|Reduction|Speed|Regen/.test(stat);
    return formatStatValue(stat, plain ? Math.round(value) : value);
}

interface StatRowEls {
    row: HTMLElement;
    value: HTMLElement;
    cost: HTMLElement;
    plus: HTMLButtonElement;
    all: HTMLButtonElement;
}

export class CharacterPanel extends Panel {
    private readonly head = h('div.char-head');
    private readonly stage = h('div.char-stage');
    private readonly face = h('div.char-face');
    private readonly level = h('div.char-level');
    private readonly who = h('div.char-who');
    private readonly points = h('div.points');
    private readonly pointsRow = h('div.points-row');
    private readonly primary = h('div.char-primary');
    private readonly secondary = h('div.char-secondary');
    private readonly amount: HTMLInputElement;
    private readonly chips = new Map<number, HTMLButtonElement>();
    private readonly rows = new Map<PrimaryStat, StatRowEls>();
    private readonly reset: HTMLButtonElement;
    /** Puntos que gasta cada «+»; se conserva entre repintados. */
    private spendAmount = 10;
    /** Lo último pintado como retrato, para no recargarlo en cada repintado. */
    private faceHtml = '';
    /** Huella de lo pintado y última vez que se comparó. */
    private painted = '';
    private lastLook = 0;
    private showZeros = false;
    private setsOpen = false;
    /** Cifras a la vista que la vista previa puede cambiar. */
    private readonly figures = new Map<string, { el: HTMLElement; text: string }>();
    /** Botón de reparto señalado, con el ratón o el teclado. */
    private aim: { stat: PrimaryStat; all: boolean } | null = null;

    constructor(ctx: UiContext, onClose: () => void) {
        super(ctx, 'Personaje', 'panel-character', onClose);
        this.stage.appendChild(this.face);
        this.head.append(h('div.char-niche', null, this.stage, this.level), this.who);
        this.amount = h('input.points-amount', {
            type: 'number',
            min: '1',
            step: '1',
            'aria-label': 'Puntos que gasta cada «+»',
        }) as HTMLInputElement;
        this.reset = button('', () => this.askReset(), 'small char-reset');
        this.buildSpending();
        this.body.append(this.head, this.pointsRow, this.primary, this.secondary);
    }

    // ─── Reparto: se construye una vez y después solo cambian las cifras, para que el foco y el
    //     ratón sigan sobre el mismo botón mientras se gastan puntos ──────────────────────────

    private buildSpending(): void {
        const strip = h('div.points-strip', { role: 'group', 'aria-label': 'Puntos que gasta cada «+»' });
        const tools = h('div.points-tools', null, h('span', { text: 'Cada + gasta' }), strip);
        for (const n of AMOUNTS) {
            const chip = button(String(n), () => this.setAmount(n), 'small points-chip');
            this.chips.set(n, chip);
            strip.appendChild(chip);
        }
        this.amount.addEventListener('change', () => this.setAmount(Math.floor(Number(this.amount.value))));
        // Que escribir la cantidad no dispare atajos del juego.
        this.amount.addEventListener('keydown', (ev) => ev.stopPropagation());
        strip.appendChild(this.amount);
        this.pointsRow.append(this.points, tools);

        for (const stat of PRIMARY_STATS) {
            const icon = artIcon('stats', stat);
            const slot = h('span.stat-icon');
            if (icon) slot.innerHTML = icon;
            const value = h('b');
            const cost = h('span.cost');
            const plus = h('button.plus', { type: 'button', text: '+', 'data-stat': stat });
            const all = h('button.plus.all', { type: 'button', text: 'Todo', 'data-stat': stat });
            const row = h(
                'div.stat-row.primary',
                { 'data-stat': stat },
                slot,
                h(
                    'div.stat-words',
                    null,
                    h('span.n', { text: statLabel(stat) }),
                    cost,
                    h('small', { text: PRIMARY_HINT[stat] }),
                ),
                value,
                h('span.stat-buy', null, plus, all),
            );
            row.style.setProperty('--stat', statColor(stat));
            this.bindBreakdown(row, stat);
            this.bindSpend(plus, stat, false);
            this.bindSpend(all, stat, true);
            this.rows.set(stat, { row, value, cost, plus, all });
            this.primary.appendChild(row);
        }
        this.primary.appendChild(this.reset);
    }

    private setAmount(n: number): void {
        this.spendAmount = Number.isFinite(n) && n >= 1 ? n : 1;
        this.amount.value = String(this.spendAmount);
        this.renderSpending();
    }

    private bindSpend(btn: HTMLButtonElement, stat: PrimaryStat, all: boolean): void {
        btn.addEventListener('click', () => {
            const value = this.rows.get(stat)!.value;
            const byKeyboard = btn.matches(':focus-visible');
            const r = this.ctx.session().spendStatPoints(stat, all ? Infinity : this.spendAmount);
            this.report(r);
            if (!r.ok) return;
            // Se repinta ya, sin esperar al fotograma: lo que enseñaba la vista previa es lo que queda.
            this.render();
            value.classList.remove('gained');
            void value.offsetWidth;
            value.classList.add('gained');
            // Sin puntos los botones se van: quien va con el teclado sigue en lo único que queda.
            if (byKeyboard && this.ctx.session().player().unspentStatPoints <= 0) this.reset.focus();
        });
        btn.addEventListener('pointerenter', () => {
            this.aim = { stat, all };
            this.showPreview();
        });
        btn.addEventListener('pointerleave', () => this.endPreview());
        btn.addEventListener('focus', () => {
            if (!btn.matches(':focus-visible') || this.aim) return;
            this.aim = { stat, all };
            this.showPreview();
        });
        btn.addEventListener('blur', () => this.endPreview());
    }

    private askReset(): void {
        const allocated = this.ctx.session().allocatedStatCapital();
        this.ctx.confirm({
            title: 'Reiniciar características',
            text: `¿Devolver ${allocated} punto${allocated === 1 ? '' : 's'} de capital a la reserva para repartirlos otra vez?`,
            yes: 'Reiniciar',
            onYes: () => this.report(this.ctx.session().resetStatPoints()),
        });
    }

    // ─── Vista previa de un reparto ──────────────────────────────────────────

    private showPreview(): void {
        this.clearFigures();
        if (!this.aim) return;
        const { stat, all } = this.aim;
        const s = this.ctx.session();
        if (s.player().unspentStatPoints <= 0) {
            this.ctx.tooltip.hide();
            return;
        }
        const pv = previewSpend(s, stat, all ? Infinity : this.spendAmount);
        const put = (key: string, before: string, after: string): void => {
            const f = this.figures.get(key);
            if (!f || before === after) return;
            clear(f.el);
            f.el.append(h('i.was', { 'aria-hidden': 'true' }, before), h('span.will', null, after));
            f.el.classList.add('preview');
        };
        if (pv.units) {
            for (const d of pv.changes) {
                put(d.stat, sheetValue(d.stat, d.before), this.after(d.stat, d.before, d.after));
                const max = s.inventory().maxWeight;
                if (d.stat === 'carryCapacity' && max !== undefined)
                    put('carry', `${Math.round(max)}`, `${Math.round(max + d.after - d.before)}`);
            }
            for (const d of pv.powers) put(`power:${d.line.id}:${d.line.kind}`, range(d.before), range(d.after));
        }
        // Pegada al borde de la ventana: no tapa los demás «+» y no baila al moverse por ellos.
        const y = this.rows.get(stat)!.row.getBoundingClientRect().top;
        this.ctx.tooltip.hide();
        this.ctx.tooltip.show(this.previewLines(pv), this.el.getBoundingClientRect().right - 6, y - 14);
    }

    /** Si al redondear parece que no cambia nada, se enseña la cifra exacta. */
    private after(stat: StatId, before: number, after: number): string {
        const short = sheetValue(stat, after);
        return short === sheetValue(stat, before) ? formatStatValue(stat, after) : short;
    }

    private endPreview(): void {
        this.aim = null;
        this.clearFigures();
        this.ctx.tooltip.hide();
    }

    private clearFigures(): void {
        for (const f of this.figures.values()) {
            if (!f.el.classList.contains('preview')) continue;
            f.el.textContent = f.text;
            f.el.classList.remove('preview');
        }
    }

    private previewLines(pv: SpendPreview): TipLine[] {
        const name = tr(statLabel(pv.stat));
        const free = this.ctx.session().player().unspentStatPoints;
        const out: TipLine[] = [
            {
                kind: 'title',
                text: pv.units ? trf('+{units} de {stat}', { units: pv.units, stat: name }) : name,
                rarity: 'common',
            },
        ];
        if (!pv.units) {
            out.push({
                kind: 'req',
                met: false,
                text:
                    free < pv.nextCost
                        ? trf('Cuesta {cost} puntos y te quedan {free}', { cost: pv.nextCost, free })
                        : trf('Cuesta {cost} puntos: sube la cantidad de cada +', { cost: pv.nextCost }),
            });
            return out;
        }
        out.push(
            { kind: 'sub', text: trf('Gastas {spent} de {free} puntos', { spent: pv.spent, free }) },
            { kind: 'sep' },
        );
        for (const d of pv.changes)
            out.push({
                kind: 'fact',
                label: tr(statLabel(d.stat)),
                value: `${formatStatValue(d.stat, d.before)} → ${formatStatValue(d.stat, d.after)}`,
                color: 'var(--good)',
            });
        if (pv.powers.length) {
            out.push({ kind: 'sep' });
            for (const d of pv.powers.slice(0, 4))
                out.push({
                    kind: 'fact',
                    label: tr(d.line.name),
                    value: `${range(d.before)} → ${range(d.after)}`,
                    color: d.line.kind === 'heal' ? 'var(--good)' : ELEMENT_COLOR[d.line.elements[0]!],
                });
            if (pv.powers.length > 4)
                out.push({ kind: 'hint', text: trf('y {n} hechizos más', { n: pv.powers.length - 4 }) });
        } else if (pv.stat !== 'vitality' && pv.stat !== 'spirit') {
            out.push({
                kind: 'hint',
                text: pv.used
                    ? 'Tus ataques aún no notan este aumento: gasta algún punto más'
                    : 'Ninguno de tus ataques usa esta característica',
            });
        }
        return out;
    }

    // ─── Pintado ─────────────────────────────────────────────────────────────

    override open(): void {
        super.open();
        this.claimPreview();
    }

    override close(): void {
        if (this.isOpen) {
            this.endPreview();
            const p3 = this.ctx.preview3d;
            if (p3 && this.stage.contains(p3.element)) p3.stop();
        }
        super.close();
    }

    override flush(): void {
        // Un potenciador que empieza o se acaba no avisa a los paneles: se mira cuatro veces por segundo.
        const now = performance.now();
        if (this.isOpen && now - this.lastLook > 250) {
            this.lastLook = now;
            if (this.fingerprint() !== this.painted) this.invalidate();
        }
        super.flush();
        if (this.isOpen) this.claimPreview();
    }

    /** Lo que cambia sin orden del jugador: efectos y las cifras que tocan. */
    private fingerprint(): string {
        const p = this.ctx.session().player();
        return `${p.statuses.map((st) => `${st.statusId}×${st.stacks}`).join()}|${p.stats.map((l) => l.value).join()}`;
    }

    /**
     * El personaje vivo es un solo lienzo que comparte con la mochila: aquí se usa mientras ella
     * esté cerrada, y si se abre se lo lleva y queda el retrato pintado.
     */
    private claimPreview(): void {
        const p3 = this.ctx.preview3d;
        if (!p3) return;
        if (this.stage.contains(p3.element)) {
            // El retrato pintado cubre la espera de la primera carga del modelo.
            if (p3.element.getAttribute('aria-busy') === 'false') this.stage.classList.add('alive');
            return;
        }
        const owner = p3.element.parentElement;
        if (owner?.isConnected && !owner.closest('[hidden]')) return;
        this.stage.appendChild(p3.element);
        p3.start();
        p3.refresh();
    }

    render(): void {
        const p = this.ctx.session().player();
        this.painted = this.fingerprint();
        this.figures.clear();
        this.renderHead(p);
        this.renderSpending();
        this.renderSecondary(p);
        if (this.aim) this.showPreview();
    }

    private figure(key: string, el: HTMLElement, text: string): HTMLElement {
        el.textContent = text;
        el.classList.remove('preview');
        this.figures.set(key, { el, text });
        return el;
    }

    private renderHead(p: PlayerView): void {
        const s = this.ctx.session();
        const cls = s.content.classes[p.classId];
        const p3 = this.ctx.preview3d;
        if (p3 && this.stage.contains(p3.element)) p3.refresh();
        const portrait =
            portraitImg(`${p.classId}_${p.sex === 'femenino' ? 'f' : 'm'}`) ?? portraitImg('adventurer_default');
        const face =
            portrait ??
            artIcon('classes', cls?.id) ??
            namedIcon(cls?.icon ?? 'class_ember', cls?.resource.color ?? '#d9b26a');
        if (this.faceHtml !== face) this.face.innerHTML = this.faceHtml = face;
        this.level.replaceChildren(h('span', null, String(p.level)));
        this.level.setAttribute('aria-label', trf('Nivel {level}', { level: p.level }));

        clear(this.who);
        const atTop = p.xpToNext <= 0;
        this.who.append(
            h('div.char-name', null),
            h('div.char-class', {
                text: cls?.name ?? p.classId,
            }),
            h('div.char-xp', null, h('div.fill', { style: `width:${atTop ? 100 : (100 * p.xp) / p.xpToNext}%` })),
            h('div.char-xptext', {
                text: atTop
                    ? 'Nivel máximo'
                    : trf('{xp} / {xpToNext} XP para el nivel {next}', {
                          xp: grouped(p.xp),
                          xpToNext: grouped(p.xpToNext),
                          next: p.level + 1,
                      }),
            }),
        );
        // El nombre lo escribe el jugador: no se traduce.
        this.who.querySelector('.char-name')!.textContent = p.name;

        const pool = (stat: 'maxHealth' | 'maxResource', label: string, color: string): HTMLElement => {
            const box = h(
                'div.char-pool',
                null,
                this.figure(stat, h('b'), sheetValue(stat, stat === 'maxHealth' ? p.maxHealth : p.maxResource)),
                h('span', { text: label }),
            );
            box.style.setProperty('--pool', color);
            this.bindBreakdown(box, stat);
            return box;
        };
        this.who.append(
            h(
                'div.char-pools',
                null,
                pool('maxHealth', 'Vida', 'var(--hp)'),
                pool('maxResource', cls?.resource.name ?? 'Recurso', cls?.resource.color ?? 'var(--gold)'),
            ),
        );
        if (p.energy) {
            const energy = p.energy;
            const card = h(
                'div.energy-card',
                null,
                h('div', { text: pulseText(energy.name, energy.value, energy.max) }),
                h(
                    'div.char-xp',
                    null,
                    h('div.fill', {
                        style: `width:${(100 * energy.value) / Math.max(1, energy.max)}%;background:${energy.color}`,
                    }),
                ),
                energy.penalty ? h('small', { text: `${energy.penalty.name}: ${energy.penalty.description}` }) : null,
            );
            this.ctx.tooltip.bind(card, () => [
                { kind: 'title', text: energy.name, rarity: 'common' },
                { kind: 'text', text: energy.description },
            ]);
            this.who.appendChild(card);
        }

        const active = p.statuses.filter((st) => s.content.statuses[st.statusId]);
        if (active.length) {
            const list = h('div.char-statuses', { role: 'list', 'aria-label': 'Efectos activos' });
            for (const st of active) {
                const def = s.content.statuses[st.statusId]!;
                const chip = h(`div.char-status.${def.kind === 'buff' ? 'good' : 'bad'}` as 'div', {
                    role: 'listitem',
                });
                chip.innerHTML = statusIcon(def);
                chip.append(h('span', { text: st.stacks > 1 ? `${tr(def.name)} ×${st.stacks}` : def.name }));
                this.ctx.tooltip.bind(chip, () => [
                    { kind: 'title', text: def.name, rarity: 'common' },
                    ...(def.modifiers ?? []).map((m): TipLine => ({
                        kind: 'stat',
                        text: formatModifier(m),
                        tone: 'rolled',
                    })),
                ]);
                list.appendChild(chip);
            }
            this.head.querySelector('.char-statuses')?.remove();
            this.head.appendChild(list);
        } else this.head.querySelector('.char-statuses')?.remove();
    }

    private renderSpending(): void {
        const s = this.ctx.session();
        const p = s.player();
        const pts = p.unspentStatPoints;
        this.el.classList.toggle('no-points', pts <= 0);
        this.points.classList.toggle('has', pts > 0);
        clear(this.points);
        if (pts > 0) {
            this.points.append(
                h('b', null, String(pts)),
                h('span', { text: pts === 1 ? 'punto libre' : 'puntos libres' }),
            );
        } else {
            const more = p.level < s.content.progression.maxLevel;
            this.points.append(
                h('span', {
                    text: more
                        ? trf('Sin puntos por repartir. Ganas {n} al subir de nivel.', {
                              n: s.content.progression.statPointsPerLevel,
                          })
                        : 'Sin puntos por repartir',
                }),
            );
        }
        if (document.activeElement !== this.amount) this.amount.value = String(this.spendAmount);
        for (const [n, chip] of this.chips) chip.setAttribute('aria-pressed', String(n === this.spendAmount));

        for (const stat of PRIMARY_STATS) {
            const els = this.rows.get(stat)!;
            const line = p.stats.find((x) => x.stat === stat);
            const nextCost = s.statPointCost(stat);
            this.figure(stat, els.value, sheetValue(stat, line?.value ?? 0));
            // El coste normal es 1; solo se avisa cuando una unidad cuesta más.
            els.row.dataset['cost'] = String(nextCost);
            els.cost.textContent = nextCost > 1 ? trf('cuesta {cost}', { cost: nextCost }) : '';
            const name = tr(statLabel(stat));
            els.plus.setAttribute('aria-label', trf('Subir {stat}', { stat: name }));
            els.all.setAttribute('aria-label', trf('Gastar todo en {stat}', { stat: name }));
            els.plus.disabled = els.all.disabled = pts < nextCost;
        }
        // El reinicio devuelve CAPITAL según la regla vigente del catálogo, no el recuento de
        // unidades: con tramos y fijos, 150 unidades ≠ 150 de coste.
        const allocated = s.allocatedStatCapital();
        this.reset.hidden = allocated <= 0;
        this.reset.textContent = trf('Reiniciar puntos ({n})', { n: allocated });
    }

    private renderSecondary(p: PlayerView): void {
        const s = this.ctx.session();
        clear(this.secondary);
        const powers = playerPowers(s, sheetFrom(p.stats, s.content as never));
        let hiddenCount = 0;
        for (const g of GROUPS) {
            const list = h('div.stat-list');
            if (g.id === 'offense') for (const line of this.bestPowers(powers)) list.appendChild(this.powerRow(line));
            for (const stat of g.stats) {
                const line = p.stats.find((x) => x.stat === stat);
                if (!line) continue;
                if (!line.value && !this.showZeros) {
                    hiddenCount++;
                    continue;
                }
                const row = h(
                    `div.stat-row${line.value ? '' : '.zero'}` as 'div',
                    null,
                    h('span.n', { text: SHORT_LABEL[stat] ?? statLabel(stat) }),
                    this.figure(stat, h('b'), sheetValue(stat, line.value)),
                );
                this.bindBreakdown(row, stat);
                list.appendChild(row);
            }
            if (g.id === 'utility') this.carryRow(p, list);
            if (list.childElementCount)
                this.secondary.appendChild(
                    h(`section.stat-group.${g.id}` as 'section', null, h('h4', { text: g.title }), list),
                );
        }
        this.renderElements(p);
        this.renderSets();
        if (hiddenCount || this.showZeros) {
            const more = button(
                this.showZeros ? 'Ocultar lo que está a cero' : trf('Ver lo que está a cero ({n})', { n: hiddenCount }),
                () => {
                    this.showZeros = !this.showZeros;
                    this.render();
                    this.secondary.querySelector<HTMLElement>('.char-more')?.focus();
                },
                'small char-more',
            );
            more.setAttribute('aria-expanded', String(this.showZeros));
            this.secondary.appendChild(more);
        }
    }

    /** El golpe básico, el hechizo que más pega y la mejor cura: con eso se sabe cómo de fuerte se está. */
    private bestPowers(powers: readonly PowerLine[]): PowerLine[] {
        const spell = powers.find((l) => l.id !== 'weapon' && l.kind === 'damage');
        const heal = powers.find((l) => l.kind === 'heal');
        return [powers.find((l) => l.id === 'weapon'), spell, heal].filter((l): l is PowerLine => !!l);
    }

    private powerRow(line: PowerLine): HTMLElement {
        const label = line.id === 'weapon' ? 'Ataque básico' : line.kind === 'heal' ? 'Mejor cura' : 'Mejor hechizo';
        const row = h(
            'div.stat-row.power',
            null,
            h('span.n', null, h('span', { text: label }), h('small', { text: line.name })),
            this.figure(`power:${line.id}:${line.kind}`, h('b'), range([line.min, line.max])),
        );
        row.style.setProperty('--stat', line.elements[0] ? ELEMENT_COLOR[line.elements[0]] : 'var(--good)');
        this.ctx.tooltip.bind(row, () => [
            { kind: 'title', text: line.name, rarity: 'common' },
            {
                kind: 'sub',
                text: line.elements.length
                    ? trf('Daño de {elements}', {
                          elements: line.elements.map((e) => tr(ELEMENT_LABEL[e])).join(' + '),
                      })
                    : 'Curación',
            },
            { kind: 'sep' },
            {
                kind: 'hint',
                text:
                    line.kind === 'heal'
                        ? 'Con tus cifras de ahora'
                        : 'Con tus cifras de ahora, sin crítico ni resistencias del enemigo',
            },
        ]);
        return row;
    }

    private carryRow(p: PlayerView, list: HTMLElement): void {
        const s = this.ctx.session();
        const inv = s.inventory();
        if (inv.maxWeight === undefined) return;
        const max = inv.maxWeight;
        const base = s.content.progression.inventoryMaxWeight ?? s.content.progression.inventorySize;
        const perLevel = s.content.progression.inventoryWeightPerLevel * (p.level - 1);
        const bonus = Math.max(0, Math.round((max - base - perLevel) * 100) / 100);
        const row = h(
            'div.stat-row',
            null,
            h('span.n', { text: 'Carga (briznas)' }),
            this.figure('carry', h('b'), `${Math.round(max)}`),
        );
        this.ctx.tooltip.bind(row, () => [
            { kind: 'title', text: 'Capacidad de carga', rarity: 'common' },
            { kind: 'sep' },
            {
                kind: 'hint',
                text: trf('Base {base} + {perLevel} por nivel + {bonus} de bonos (Fuerza, equipo, bolsas)', {
                    base,
                    perLevel,
                    bonus,
                }),
            },
        ]);
        list.appendChild(row);
    }

    /** Resistencia y daño añadido de los seis elementos, como una cenefa de seis paños. */
    private renderElements(p: PlayerView): void {
        const cap = this.ctx.session().content.progression.resistCap;
        const val = (id: StatId): number => p.stats.find((x) => x.stat === id)?.value ?? 0;
        const band = h('div.char-elements');
        for (const el of ELEMENTS) {
            const res = val(`resist.${el}`);
            const dmg = val(`damage.${el}`);
            const shown = Math.min(res, cap);
            const extra = dmg ? '+' + formatStatValue(`damage.${el}`, Math.round(dmg)) : '';
            const cell = h(
                `div.char-element${res >= cap ? '.capped' : ''}${res || dmg ? '' : '.zero'}` as 'div',
                null,
                h('span', { text: ELEMENT_LABEL[el].replace(/^./, (c) => c.toUpperCase()) }),
                h('b', null, formatStatValue(`resist.${el}`, Math.round(shown))),
                h('small', null, extra),
            );
            cell.style.setProperty('--stat', ELEMENT_COLOR[el]);
            this.ctx.tooltip.bind(cell, () => this.elementTip(el, cap));
            band.appendChild(cell);
        }
        this.secondary.appendChild(
            h('section.stat-group', null, h('h4', { text: 'Resistencia y daño por elemento' }), band),
        );
    }

    private elementTip(el: Element, cap: number): TipLine[] {
        const res = this.breakdown(`resist.${el}`);
        const dmg = this.breakdown(`damage.${el}`);
        return [
            { kind: 'title', text: ELEMENT_LABEL[el].replace(/^./, (c) => c.toUpperCase()), rarity: 'common' },
            { kind: 'sep' },
            { kind: 'text', text: 'Resistencia' },
            ...(res.length ? res : [{ kind: 'hint', text: 'Nada la aumenta todavía' } as TipLine]),
            { kind: 'hint', text: trf('Nunca pasa del {cap} %', { cap }) },
            { kind: 'sep' },
            { kind: 'text', text: 'Daño añadido a cada golpe' },
            ...(dmg.length ? dmg : [{ kind: 'hint', text: 'Nada lo aumenta todavía' } as TipLine]),
        ];
    }

    /** Conjuntos con piezas puestas: cuántas y qué escalones están activos (plegado). */
    private renderSets(): void {
        const s = this.ctx.session();
        const worn = setCounts(s.content, s.equipment());
        if (worn.size === 0) return;
        const names: string[] = [];
        const body = h('div');
        for (const [setId, count] of worn) {
            const set = s.content.sets[setId]!;
            const total = setSize(s.content, setId);
            const title = trf('{set} ({count}/{total})', { set: tr(set.name), count, total });
            names.push(title);
            body.appendChild(h('div.eq-set-name', { text: title }));
            for (const b of setTiers(set, count))
                body.appendChild(
                    h(`div.eq-set-bonus${b.active ? '.on' : ''}` as 'div', {
                        text: `(${b.pieces}) ${setBonusLines(b.modifiers)
                            .map((l) => l.text)
                            .join(', ')}`,
                    }),
                );
        }
        const box = h(
            'details.stat-group.char-sets',
            { open: this.setsOpen },
            h('summary', null, h('h4', { text: 'Conjuntos' }), h('span', null, names.join(', '))),
            body,
        ) as HTMLDetailsElement;
        box.addEventListener('toggle', () => (this.setsOpen = box.open));
        this.secondary.appendChild(box);
    }

    // ─── De dónde sale una cifra ─────────────────────────────────────────────

    private breakdown(stat: StatId): TipLine[] {
        const line = this.line(stat);
        return (line?.breakdown ?? []).map((b) => ({
            kind: 'fact',
            label: tr(sourceName(this.ctx, b.source)),
            value: formatModValue({ stat, op: b.op, value: b.value }),
        }));
    }

    private line(stat: StatId): StatLine | undefined {
        return this.ctx
            .session()
            .player()
            .stats.find((x) => x.stat === stat);
    }

    private bindBreakdown(row: HTMLElement, stat: StatId): void {
        this.ctx.tooltip.bind(row, () => {
            const line = this.line(stat);
            if (!line) return null;
            const about = DERIVED_HINT[stat] ?? PRIMARY_HINT[stat as PrimaryStat];
            const out: TipLine[] = [
                { kind: 'title', text: statLabel(stat), rarity: 'common' },
                { kind: 'sub', text: trf('Total: {value}', { value: formatStatValue(stat, line.value) }) },
            ];
            if (about) out.push({ kind: 'text', text: about });
            out.push({ kind: 'sep' });
            const parts = this.breakdown(stat);
            if (parts.length) out.push(...parts);
            else out.push({ kind: 'hint', text: 'Nada lo modifica todavía' });
            if (line.breakdown.some((b) => b.op === 'percent'))
                out.push({ kind: 'hint', text: 'Los % multiplican la suma de los valores planos' });
            return out;
        });
    }
}
