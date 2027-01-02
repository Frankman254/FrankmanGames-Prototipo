// Información del mundo sobre el HUD: arriba, el «mapa» [x, y] con la zona y su
// franja (como DOFUS); y la barra horizontal de enemigos en combate, que sólo
// muestra a los que te persiguen y agrupa los idénticos (mismo tipo y nivel).
// `main.ts` la alimenta cada fotograma con datos ya resueltos.
import type { ChallengeView } from '../../rpg/challenges';
import type { Element } from '../../rpg/contracts';
import type { UiContext } from './context';
import { h, setHidden } from './dom';
import { language, levelBand, tr, trf } from '../../i18n';
import { ELEMENT_LABEL } from './format';
import { ELEMENT_COLOR } from './icons';
import { ProgressBar } from './progressBar';

export interface WorldInfoView {
    coords: [number, number];
    zone: string | null;
    band: string | null;
    /** Diferencia entre el nivel mínimo de la zona y el del jugador (> 0 = peligrosa). */
    danger: number;
    /** Parte del día y tiempo, por ejemplo «Tarde · Lluvia»; vacío en interiores. */
    sky?: string | null;
}

/** Un enemigo con agro (ya resuelto por `main.ts`). */
export interface Combatant {
    /** Ya sale en la barra del jefe: aquí no se repite. */
    boss?: boolean;
    id?: number;
    archetype: string;
    name: string;
    level: number;
    health: number;
    maxHealth: number;
    /** Nivel del enemigo − nivel del jugador. */
    diff: number;
    /** Preparando un hechizo con nombre (o null). */
    casting: string | null;
    /** Elementos a los que teme. */
    fears?: readonly Element[];
}

export interface CombatGroup {
    key: string;
    /** El primero del grupo: es el que enseña su ficha. */
    id?: number;
    name: string;
    level: number;
    count: number;
    health: number;
    maxHealth: number;
    diff: number;
    casting: string | null;
    fears: readonly Element[];
}

export interface BossView {
    id?: number;
    name: string;
    /** Elementos a los que teme. */
    fears?: readonly Element[];
    phase: string;
    health: number;
    maxHealth: number;
    enraged?: boolean;
    /** Su protección, si tiene: qué hay que hacer para abrirla o cuánto le queda abierta. */
    seal?: { sealed: boolean; leak: number; text: string; done: number; total: number; openLeft: number } | null;
}

/** «Teme: fuego», en el color del elemento. Sin nada que temer, no se ve. */
function paintFear(el: HTMLElement, fears: readonly Element[]): HTMLElement {
    const text = fears.length
        ? trf('Teme: {element}', { element: fears.map((f) => tr(ELEMENT_LABEL[f])).join(', ') })
        : '';
    if (el.textContent !== text) el.textContent = text;
    el.hidden = !text;
    if (fears[0]) el.style.color = ELEMENT_COLOR[fears[0]];
    return el;
}

export class BossBar {
    readonly el: HTMLElement;
    private readonly name = h('strong.boss-name');
    private readonly phase = h('span.boss-phase');
    private readonly meter = new ProgressBar('boss-meter');
    private readonly fear = h('span.boss-fear');
    private readonly seal = h('div.boss-seal');
    private id: number | undefined;

    constructor(ctx?: UiContext) {
        this.el = h(
            'section.boss-bar',
            { 'aria-label': 'Vida del jefe' },
            h('div.boss-head', null, this.name, this.phase, this.fear),
            h('div.boss-frame', null, this.meter.el),
            this.seal,
        );
        this.el.hidden = true;
        ctx?.tooltip.bind(this.el, () => ctx.foeTip?.(this.id) ?? null, true);
    }

    update(boss: BossView | null): void {
        this.id = boss?.id;
        setHidden(this.el, !boss);
        if (!boss) return;
        this.name.textContent = tr(boss.name);
        this.phase.textContent = tr(`${boss.phase}${boss.enraged ? ' · FURIA' : ''}`);
        paintFear(this.fear, boss.fears ?? []);
        this.meter.update(
            boss.health,
            boss.maxHealth,
            `${Math.ceil(Math.max(0, boss.health))} / ${Math.ceil(boss.maxHealth)}`,
        );
        this.el.classList.toggle('enraged', !!boss.enraged);
        const s = boss.seal;
        this.seal.hidden = !s;
        this.el.classList.toggle('sealed', !!s?.sealed);
        if (!s) return;
        const count = s.total > 1 ? ` · ${s.done}/${s.total}` : '';
        const text = s.sealed
            ? `${s.leak > 0 ? tr('Casi no le entra el daño') : tr('Protegido')} · ${tr(s.text)}${count}`
            : trf('¡Sin protección! Pégale ahora: {n} s', { n: Math.ceil(s.openLeft) });
        if (this.seal.textContent !== text) this.seal.textContent = text;
    }
}

/** Cuánto lleva cada reto, en la unidad que cuenta. */
function goalProgress(c: ChallengeView): string {
    if (c.now === null) return '';
    const count = `${Math.min(c.now, 999)} / ${c.n}`;
    if (c.id === 'piel_entera') return `${count} %`;
    return c.id === 'de_un_tiron' || c.id === 'en_cadena' ? `${count} s` : count;
}

/** Retos del combate en curso: qué piden, cómo van y cuánto más dan. */
export class FightGoals {
    readonly el = h('section.fight-goals', { 'aria-label': 'Retos del combate' });
    private key = '';

    constructor() {
        this.el.hidden = true;
    }

    update(list: readonly ChallengeView[]): void {
        const key = `${language()}|${list.map((c) => `${c.id}:${c.now}:${c.n}:${c.broken}`).join('|')}`;
        if (key === this.key) return;
        this.key = key;
        this.el.hidden = list.length === 0;
        this.el.replaceChildren(
            ...list.map((c) =>
                h(
                    `div.fg-row${c.broken ? '.broken' : ''}` as 'div',
                    null,
                    h('b', { text: tr(c.name) }),
                    h('span.fg-text', { text: trf(c.text, { n: c.n }) }),
                    h('span.fg-now', { text: c.broken ? tr('Perdido') : goalProgress(c) }),
                    h('span.fg-prize', { text: goalPrize(c.xp, c.loot) }),
                ),
            ),
        );
    }
}

/** «+35 % XP · +35 % botín». */
export function goalPrize(xp: number, loot: number): string {
    return trf('+{xp} % XP · +{loot} % botín', { xp: Math.round(xp * 100), loot: Math.round(loot * 100) });
}

/** Agrupa los enemigos idénticos (tipo y nivel), en orden de aparición. */
export function groupCombatants(list: readonly Combatant[]): CombatGroup[] {
    const out = new Map<string, CombatGroup>();
    for (const c of list) {
        const key = `${c.archetype}:${c.level}`;
        const g = out.get(key);
        if (g) {
            g.count++;
            g.health += c.health;
            g.maxHealth += c.maxHealth;
            g.casting ??= c.casting;
        } else {
            out.set(key, {
                key,
                ...(c.id !== undefined ? { id: c.id } : {}),
                name: c.name,
                level: c.level,
                count: 1,
                health: c.health,
                maxHealth: c.maxHealth,
                diff: c.diff,
                casting: c.casting,
                fears: c.fears ?? [],
            });
        }
    }
    return [...out.values()];
}

/** Color por diferencia de nivel: gris (fácil), normal, naranja, rojo (peligro). */
export function diffClass(diff: number): string {
    if (diff >= 5) return 'deadly';
    if (diff >= 2) return 'hard';
    if (diff <= -4) return 'trivial';
    return 'even';
}

export class WorldInfo {
    readonly el: HTMLElement;
    private readonly coordsEl: HTMLElement;
    private readonly zoneEl: HTMLElement;
    private readonly skyEl: HTMLElement;
    private key = '';

    constructor() {
        this.coordsEl = h('div.wi-coords');
        this.zoneEl = h('div.wi-zone');
        this.skyEl = h('div.wi-sky');
        this.skyEl.hidden = true;
        this.el = h('div.world-info', null, this.coordsEl, this.zoneEl, this.skyEl);
    }

    update(v: WorldInfoView): void {
        const key = `${language()}|${v.coords.join(',')}|${v.zone}|${v.band}|${v.danger > 0}|${v.sky}`;
        if (key === this.key) return;
        this.key = key;
        this.coordsEl.textContent = trf('[{x}, {y}]', { x: v.coords[0], y: v.coords[1] });
        const bandLabel = v.band ?? '';
        const bandRange = /^niv\. (\d+)–(\d+)$/.exec(bandLabel);
        const band = bandRange ? levelBand(+bandRange[1]!, +bandRange[2]!) : tr(bandLabel);
        this.zoneEl.textContent = v.zone
            ? tr(v.zone) + (v.band ? trf(' · {band}', { band }) : '')
            : tr('Tierras salvajes');
        this.el.classList.toggle('danger', v.danger >= 5);
        this.skyEl.hidden = !v.sky;
        this.skyEl.textContent = tr(v.sky ?? '');
    }
}

/** Grupos que caben a la vez; el resto se resume en «+N». */
const MAX_GROUPS = 8;

export class CombatBar {
    readonly el: HTMLElement;
    /** Asa por la que se arrastra fuera de «Editar interfaz». */
    readonly grip: HTMLElement;
    private readonly list: HTMLElement;
    private key = '';

    constructor(private readonly ctx: UiContext) {
        this.grip = h('div.cb-grip', { title: 'Arrastrar' });
        this.list = h('div.cb-list');
        this.el = h('div.combat-bar.hud-bar-zone', null, this.grip, this.list);
        this.el.hidden = true;
        // UI-EDIT-01: se arrastra por `grip` desde HudLayout (la posición vive en el perfil del HUD).
    }

    update(list: readonly Combatant[]): void {
        const groups = groupCombatants(list);
        // Las tarjetas se rehacen si cambia quién pelea; la vida solo cambia su cifra y su barra.
        const key = `${language()}|${groups.map((g) => `${g.key}:${g.id}x${g.count}:${g.casting ?? ''}`).join('|')}`;
        if (key !== this.key) {
            this.key = key;
            this.rebuild(groups);
        }
        groups.slice(0, MAX_GROUPS).forEach((g, i) => {
            const text = `${Math.ceil(Math.max(0, g.health))} / ${Math.ceil(g.maxHealth)}`;
            const life = this.life[i]!;
            if (life.text.textContent === text) return;
            life.text.textContent = text;
            life.fill.style.width = `${g.maxHealth > 0 ? Math.max(0, Math.min(100, (100 * g.health) / g.maxHealth)) : 0}%`;
        });
    }

    private rebuild(groups: readonly CombatGroup[]): void {
        const wasHidden = this.el.hidden;
        this.el.hidden = groups.length === 0;
        this.life = [];
        this.list.replaceChildren();
        for (const g of groups.slice(0, MAX_GROUPS)) {
            const fill = h('div.fill');
            const text = h('span.cb-life');
            this.life.push({ fill, text });
            const card = h(
                `div.cb-enemy.${diffClass(g.diff)}${g.casting ? '.casting' : ''}` as 'div',
                null,
                h(
                    'div.cb-head',
                    null,
                    h('span.cb-name', { text: g.name }),
                    g.count > 1 ? h('span.cb-count', { text: `×${g.count}` }) : null,
                ),
                h(
                    'div.cb-sub',
                    null,
                    h('span.cb-level', { text: levelBand(g.level, g.level) }),
                    g.casting ? h('span.cb-cast', { text: g.casting }) : paintFear(h('span.cb-fear'), g.fears),
                ),
                h('div.cb-hp', null, fill),
                text,
            );
            this.ctx.tooltip.bind(card, () => this.ctx.foeTip?.(g.id) ?? null, true);
            this.list.appendChild(card);
        }
        if (groups.length > MAX_GROUPS)
            this.list.appendChild(h('div.cb-more', { text: `+${groups.length - MAX_GROUPS}` }));
        if (wasHidden && !this.el.hidden) this.ctxRestore?.();
    }

    /** Cifra y barra de cada tarjeta, en orden. */
    private life: { fill: HTMLElement; text: HTMLElement }[] = [];

    /** Lo pone el montaje: recoloca la barra en su sitio guardado al aparecer. */
    ctxRestore: (() => void) | null = null;
}
