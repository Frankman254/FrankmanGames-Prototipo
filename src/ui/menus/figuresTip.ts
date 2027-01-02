// CIFRAS-01: las fichas que salen al pasar el puntero por un efecto o por un enemigo. Solo ponen en
// palabras lo que calcula `src/sim/figures.ts`.
import type { ContentDb, StatusDef } from '../../rpg/contracts';
import type { FoeCard, PulseFigures, StatusFigures } from '../../sim/figures';
import { tr, trf } from '../../i18n';
import type { UiContext } from './context';
import { ELEMENT_COLOR } from './icons';
import {
    ELEMENT_LABEL,
    formatModValue,
    formatStatValue,
    setBonusLines,
    statColor,
    statLabel,
    statusMechanics,
    type TipLine,
} from './format';

const STACK_PREFIX = 'selfStack_';
const GOOD = '#9fe0a0';
const BAD = '#f08a3c';

const secs = (n: number): string => n.toFixed(1).replace('.', ',');
const range = (a: number, b: number): string => (a === b ? `${a}` : `${a}–${b}`);

/** Hechizo de una carga acumulada, o null si es otro estado. */
function stackSpell(id: string, content: ContentDb): ContentDb['spells'][string] | null {
    return id.startsWith(STACK_PREFIX) ? (content.spells[id.slice(STACK_PREFIX.length)] ?? null) : null;
}

/** Nombre que se lee; los aumentos sueltos llevan el de la característica que suben. */
export function statusName(f: Pick<StatusFigures, 'id' | 'def'>, content: ContentDb): string {
    const spell = stackSpell(f.id, content);
    if (spell) return `${tr(f.def.name)}: ${tr(spell.name)}`;
    const stat = content.statuses[f.id] ? undefined : f.def.modifiers[0]?.stat;
    return stat ? tr(statLabel(stat)) : tr(f.def.name);
}

function pulseText(p: PulseFigures): string {
    const values = { n: range(p.min, p.max), s: secs(p.every).replace(',0', '') };
    return p.kind === 'heal' ? trf('Cura {n} cada {s} s', values) : trf('Quita {n} cada {s} s', values);
}

/** Cada cosa que hace el efecto, con su cifra. */
function effectLines(f: StatusFigures, content: ContentDb): TipLine[] {
    const out: TipLine[] = [];
    const grouped = setBonusLines(f.changes);
    if (grouped.length < f.changes.length)
        for (const g of grouped) out.push({ kind: 'stat', text: g.text, tone: 'rolled' });
    else
        for (const c of f.changes) {
            out.push({
                kind: 'fact',
                label: tr(statLabel(c.stat)),
                value: `${formatModValue(c)}  (${formatStatValue(c.stat, c.before)} → ${formatStatValue(c.stat, c.after)})`,
                color: statColor(c.stat),
            });
        }
    const stack = stackSpell(f.id, content)?.effects.find((e) => e.type === 'selfStack');
    if (stack?.type === 'selfStack')
        out.push({
            kind: 'fact',
            label: tr('Próximo lanzamiento'),
            value: trf('+{n} % de daño', { n: stack.percent * f.stacks }),
            color: GOOD,
        });
    if (f.shield > 0) out.push({ kind: 'fact', label: tr('Aún absorbe'), value: trf('{n} de daño', { n: f.shield }) });
    if (f.sharePercent > 0)
        out.push({
            kind: 'fact',
            label: tr('Pasa a tu aliado'),
            value: trf('{n} % del daño', { n: Math.round(f.sharePercent) }),
        });
    if (f.pulse) {
        const color = f.pulse.element ? ELEMENT_COLOR[f.pulse.element] : GOOD;
        out.push({ kind: 'stat', text: pulseText(f.pulse), tone: 'rolled', color });
        if (f.pulse.left > 0)
            out.push({
                kind: 'fact',
                label: tr(f.pulse.kind === 'heal' ? 'Te falta por curar' : 'Te falta por perder'),
                value: trf('{n} de vida', { n: range(f.pulse.min * f.pulse.left, f.pulse.max * f.pulse.left) }),
                color,
            });
    }
    for (const t of statusMechanics({ ...f.def, tick: undefined }, content, 1))
        out.push({ kind: 'stat', text: t, tone: 'implicit' });
    return out;
}

/** Ficha de un efecto que llevas encima. */
export function statusTip(f: StatusFigures, content: ContentDb): TipLine[] {
    const buff = f.def.kind === 'buff';
    const stacks = f.def.maxStacks > 1 ? ` · ${trf('{n} de {max} cargas', { n: f.stacks, max: f.def.maxStacks })}` : '';
    return [
        { kind: 'title', text: statusName(f, content), rarity: buff ? 'uncommon' : 'common' },
        { kind: 'sub', text: tr(buff ? 'Beneficio' : 'Perjuicio') + stacks },
        ...effectLines(f, content),
        ...(content.statuses[f.id] ? [{ kind: 'text', text: tr(f.def.description) } satisfies TipLine] : []),
        { kind: 'hint', text: trf('Quedan {time} de {total} s', { time: secs(f.remaining), total: secs(f.duration) }) },
    ];
}

/** Pone la ficha de un efecto del personaje en un elemento. Se rehace sola mientras se mira. */
export function bindStatusTip(ctx: UiContext, el: HTMLElement, id: string, def: StatusDef): void {
    ctx.tooltip.bind(
        el,
        () => {
            const s = ctx.session();
            const now = s.statusFigures?.().find((f) => f.id === id);
            if (now) return statusTip(now, s.content);
            return [
                { kind: 'title', text: tr(def.name), rarity: 'common' },
                { kind: 'text', text: tr(def.description) },
            ];
        },
        true,
    );
}

/** Un efecto en una sola línea, para la ficha del enemigo: «Quemadura ×2 · Quita 24–30 cada 1 s». */
function statusShort(f: StatusFigures, content: ContentDb): string {
    const parts = [
        ...setBonusLines(f.changes).map((c) => c.text),
        ...(f.shield > 0 ? [trf('absorbe {n}', { n: f.shield })] : []),
        ...(f.pulse ? [pulseText(f.pulse)] : []),
    ];
    return [`${statusName(f, content)}${f.stacks > 1 ? ` ×${f.stacks}` : ''}`, ...parts].join(' · ');
}

/** Golpes que caben en la ficha. */
const MAX_BLOWS = 4;

/** Ficha de un enemigo: vida, lo que le entra, lo que te hace y lo que lleva encima. */
export function foeTip(c: FoeCard, content: ContentDb): TipLine[] {
    const out: TipLine[] = [
        { kind: 'title', text: tr(c.name), rarity: 'common' },
        { kind: 'sub', text: trf('Nivel {level}', { level: c.level }) },
        { kind: 'fact', label: tr('Vida'), value: `${c.health} / ${c.maxHealth}`, color: '#ff8f80' },
    ];
    if (c.resists.length) {
        out.push({ kind: 'section', text: tr('Cuánto le entra') });
        for (const r of [...c.resists].sort((a, b) => a.value - b.value))
            out.push({
                kind: 'fact',
                label: tr(ELEMENT_LABEL[r.element]),
                value:
                    r.value < 0
                        ? trf('{n} % más de daño', { n: -r.value })
                        : trf('{n} % menos de daño', { n: r.value }),
                color: ELEMENT_COLOR[r.element],
            });
    }
    if (c.blows.length) {
        out.push({ kind: 'section', text: tr('Lo que te quita') });
        for (const b of [...c.blows].sort((x, y) => y.max - x.max).slice(0, MAX_BLOWS))
            out.push({
                kind: 'fact',
                label: tr(b.name ?? 'Golpe'),
                value: `${range(b.min, b.max)} · ${tr(ELEMENT_LABEL[b.element])}`,
                color: ELEMENT_COLOR[b.element],
            });
    }
    if (c.statuses.length) {
        out.push({ kind: 'section', text: tr('Lleva encima') });
        for (const s of c.statuses)
            out.push({
                kind: 'fact',
                label: statusShort(s, content),
                value: `${secs(s.remaining)} s`,
                color: s.def.kind === 'buff' ? BAD : GOOD,
            });
    }
    return out;
}
