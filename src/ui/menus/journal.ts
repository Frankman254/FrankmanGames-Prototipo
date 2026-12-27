// Diario de misiones (Slice 06, tecla J): en curso y por entregar con sus
// objetivos, recompensa y a quién entregarlas; seguir una en el HUD o
// abandonarla; y la lista de completadas. PN1-13: abre también desde el botón «Misiones» del
// HUD y enseña las misiones por zona, las hechas y (en otro color) las que faltan.
import zonesJson from '../../../data/zones.json';
import { tr, trf } from '../../i18n';
import { NAVIDAD } from '../../world/navidad';
import type { QuestView, StoryGateView } from '../../rpg/contracts';
import type { UiContext } from './context';
import { button, h } from './dom';
import { Panel } from './panel';
import { questJournalSections, questJournalText } from './questViewLogic';
import { questZoneSections, type QuestZoneRef } from './questZones';

// El mapa de Navidad está aparte del mundo: no es una zona de `zones.json`, pero sus misiones van juntas.
const ZONES: QuestZoneRef[] = [
    ...(zonesJson as unknown as { zones: QuestZoneRef[] }).zones,
    { id: 'navidad', name: NAVIDAD.nombre, areas: [] },
];

export class JournalPanel extends Panel {
    constructor(ctx: UiContext, onClose: () => void) {
        super(ctx, tr('Diario de misiones'), 'panel-journal', onClose);
    }

    render(): void {
        const s = this.ctx.session();
        const { open, done } = questJournalSections(s.quests?.() ?? []);
        this.body.replaceChildren();
        this.body.appendChild(h('h3', { text: tr('En curso') }));
        const gate = s.storyGate?.() ?? null;
        if (gate) this.body.appendChild(this.gateCard(gate));
        if (open.length === 0 && !gate)
            this.body.appendChild(h('p.hint', { text: tr('Ninguna. Busca a los PNJ con «!» encima y háblales.') }));
        for (const q of open) this.body.appendChild(this.card(q));
        if (done.length > 0) {
            this.body.appendChild(h('h3', { text: tr('Completadas') }));
            const ul = h('ul.journal-done');
            for (const q of done) ul.appendChild(h('li', { text: q.name }));
            this.body.appendChild(ul);
        }
        this.renderZones();
    }

    /** PN1-13: por zona, las hechas y (en otro color) las que faltan. */
    private renderZones(): void {
        const s = this.ctx.session();
        const defs = s.content.quests;
        if (!defs) return;
        const sections = questZoneSections(
            defs,
            s.content.npcs ?? {},
            ZONES,
            s.quests?.() ?? [],
            s.player().classId,
            tr('Otras'),
        );
        if (sections.length === 0) return;
        this.body.appendChild(h('h3', { text: tr('Por zona') }));
        for (const z of sections) {
            const complete = z.done === z.total;
            const ul = h('ul.journal-zone-list');
            for (const q of z.quests)
                ul.appendChild(
                    h(`li.${q.done ? 'zone-done' : 'zone-missing'}` as 'li', {
                        text: `${q.done ? '✓' : '·'} ${tr(q.name)}`,
                        'data-quest': q.id,
                    }),
                );
            this.body.appendChild(
                h(
                    `div.journal-zone${complete ? '.complete' : ''}` as 'div',
                    { 'data-zone': z.zoneId },
                    h(
                        'div.journal-zone-head',
                        null,
                        h('span.journal-zone-name', { text: tr(z.name) }),
                        h('span.journal-zone-count', { text: `${z.done}/${z.total}` }),
                    ),
                    ul,
                ),
            );
        }
    }

    /** PRIN-NIVEL: la principal que espera nivel, con su requisito y qué hacer mientras tanto. */
    private gateCard(g: StoryGateView): HTMLElement {
        const side = h('ul.journal-gate-side');
        for (const q of g.side)
            side.appendChild(
                h('li', {
                    text: `${tr(q.name)} · ${q.giver.name}${q.state === 'active' || q.state === 'ready' ? ` (${tr('en curso')})` : ''}`,
                    'data-quest': q.id,
                }),
            );
        return h(
            'div.journal-quest.journal-gate' as 'div',
            { 'data-quest': g.questId },
            h(
                'div.journal-head',
                null,
                h('span.journal-name', { text: tr(g.name) }),
                h('span.journal-state', { text: trf('Nivel {level}', { level: g.minLevel }) }),
            ),
            g.chain ? h('div.journal-chain', { text: tr(g.chain) }) : null,
            h('p.journal-summary', {
                text: trf('La historia sigue con {npc} cuando llegues a nivel {min} (tienes {level}).', {
                    npc: g.giver.name,
                    min: g.minLevel,
                    level: g.level,
                }),
            }),
            g.side.length > 0
                ? h('div.journal-meta', { text: tr('Mientras tanto, estos encargos te dan experiencia:') })
                : h('div.journal-meta', { text: tr('Mientras tanto, caza en las zonas de tu nivel.') }),
            g.side.length > 0 ? side : null,
        );
    }

    private card(q: QuestView): HTMLElement {
        const s = this.ctx.session();
        const text = questJournalText(q, s.content);
        const objectives = h('ul.journal-objectives');
        for (const o of text.objectives)
            objectives.appendChild(h(`li${o.done ? '.done' : ''}` as 'li', { text: o.text }));
        const track = button(
            q.tracked ? tr('Dejar de seguir') : tr('Seguir'),
            () => this.report(s.trackQuest?.(q.tracked ? null : q.id) ?? { ok: true }),
            'small',
        );
        const abandon = button(
            tr('Abandonar'),
            () =>
                this.ctx.confirm({
                    title: tr('Abandonar misión'),
                    text: tr(`¿Abandonar «${q.name}»? Se pierde el progreso; podrás aceptarla otra vez.`),
                    yes: tr('Abandonar'),
                    onYes: () => this.report(s.abandonQuest?.(q.id) ?? { ok: true }),
                }),
            'small danger',
        );
        return h(
            `div.journal-quest${q.tracked ? '.tracked' : ''}${q.state === 'ready' ? '.ready' : ''}` as 'div',
            null,
            h(
                'div.journal-head',
                null,
                h('span.journal-name', { text: text.name }),
                h('span.journal-state', { text: text.state }),
            ),
            text.chain ? h('div.journal-chain', { text: text.chain }) : null,
            h('p.journal-summary', { text: text.summary }),
            objectives,
            h('div.journal-meta', { text: text.meta }),
            h('div.journal-reward', { text: text.reward }),
            h('div.journal-actions', null, track, abandon),
        );
    }
}
