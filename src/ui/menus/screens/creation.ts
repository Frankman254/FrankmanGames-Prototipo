// Creación de personaje (UI-CR): tres columnas.
// - Clase: tarjetas y su ficha (rol, de qué vive, recurso, afinidades, hechizos de inicio y los
//   que llegan después). Todo sale de data/rpg/classes.json y spells.json; nada inventado.
// - Escenario: el personaje en 3D (la vista de la mochila, UI-06) con lo elegido, girando; el
//   sexo con iconos encima; el nombre y «Empezar» debajo.
// - Aspecto por pestañas: cuerpo (piel, altura, complexión), cara (cara, ojos, cejas), pelo
//   (peinado y color) y ropa. Lo que el modelo aún no enseña se guarda y lo dice (COLA_OMP).
import { PREVIEW_MOTIONS } from '../../../world/previewMotion';
import type { CharacterSex, ClassDef, ContentDb, Element, SpellDef } from '../../../rpg/contracts';
import { defaultAppearance, type Appearance } from '../../../rpg/appearance';
import { spellCost } from '../../../rpg/spells';
import { validateName, NAME_MAX } from '../../../rpg/makeover';
import { tr, trf } from '../../../i18n';
import { notice } from '../../devConsole';
import type { Preview3d } from '../context';
import { button, clear, h, setTranslatedAttribute } from '../dom';
import { artIcon, portraitImg } from '../artIcons';
import { figureSvg, lookEditor, type LookEditor } from './lookEditor';
import { frontBackdrop, compassMark } from './frontArt';
import { ELEMENT_LABEL, capitalize, formatStatValue, spellElements, spellTooltip, statLabel } from '../format';
import { ELEMENT_COLOR, namedIcon, spellIcon } from '../icons';
import type { Tooltip } from '../tooltip';

export { NAME_MAX, NAME_MIN, validateName } from '../../../rpg/makeover';

/** Lo elegido en cada momento (lo lee la vista 3D). */
export interface CreationPick {
    classId: string;
    sex: CharacterSex;
    appearance: Appearance;
}

export interface CreationOptions {
    /** Vista 3D con lo elegido; sin ella, una silueta teñida. */
    preview?: (pick: () => CreationPick) => Preview3d;
    /** Se llama al salir de la pantalla (para soltar la vista 3D). */
    onCleanup?: (fn: () => void) => void;
}

// ─── Resumen de la clase (sólo datos reales) ──────────────────────────────────────────────

/** Hechizos propios de una clase, por nivel de aprendizaje. */
export function classSpells(content: ContentDb, classId: string): SpellDef[] {
    return Object.values(content.spells)
        .filter((s) => s.classId === classId)
        .sort((a, b) => (a.unlockLevel ?? 1) - (b.unlockLevel ?? 1) || a.name.localeCompare(b.name));
}

export interface KitSummary {
    total: number;
    maxLevel: number;
    /** Cuántos hechizos de cada elemento, de más a menos. */
    elements: { element: Element; count: number }[];
    /** Cuántos golpean en área, controlan, protegen, mejoran o mueven. */
    styles: { id: 'area' | 'control' | 'defense' | 'buff' | 'mobility'; label: string; count: number }[];
}

const MOBILITY = new Set(['dash', 'blink', 'swap']);
const DEFENSE = new Set(['shield', 'heal']);

/** Recuento del repertorio de una clase: elementos y estilo de sus hechizos. */
export function kitSummary(spells: readonly SpellDef[]): KitSummary {
    const el = new Map<Element, number>();
    const st = { area: 0, control: 0, defense: 0, buff: 0, mobility: 0 };
    let maxLevel = 1;
    for (const s of spells) {
        el.set(s.element, (el.get(s.element) ?? 0) + 1);
        maxLevel = Math.max(maxLevel, s.unlockLevel ?? 1);
        const types = new Set(s.effects.map((e) => e.type));
        if (s.area.type !== 'single' && s.area.type !== 'self') st.area++;
        if (s.tags.includes('control')) st.control++;
        if (s.tags.includes('defense') || [...types].some((t) => DEFENSE.has(t))) st.defense++;
        if (s.tags.includes('buff')) st.buff++;
        if ([...types].some((t) => MOBILITY.has(t))) st.mobility++;
    }
    const LABEL = {
        area: 'En área',
        control: 'Control',
        defense: 'Defensa',
        buff: 'Mejoras',
        mobility: 'Movilidad',
    } as const;
    return {
        total: spells.length,
        maxLevel,
        elements: [...el].map(([element, count]) => ({ element, count })).sort((a, b) => b.count - a.count),
        styles: (Object.keys(st) as (keyof typeof st)[])
            .map((id) => ({ id, label: LABEL[id], count: st[id] }))
            .filter((s) => s.count > 0),
    };
}

// ─── Pantalla ─────────────────────────────────────────────────────────────────────────────

export function creationScreen(
    content: ContentDb,
    tooltip: Tooltip,
    onStart: (classId: string, name: string, sex: CharacterSex, appearance: Appearance) => void,
    onBack: () => void,
    opts: CreationOptions = {},
): HTMLElement {
    const classes = Object.values(content.classes);
    let chosen = classes[0]!.id;
    const firstLook = defaultAppearance(chosen, 'masculino');
    let editor: LookEditor | null = null;
    const sexNow = (): CharacterSex => editor?.sex() ?? 'masculino';
    const lookNow = (): Appearance => editor?.look() ?? firstLook;

    // Escenario: vista 3D (o silueta) y su giro.
    const preview = opts.preview?.(() => ({ classId: chosen, sex: sexNow(), appearance: lookNow() })) ?? null;
    preview?.showcase?.();
    const figure = h('div.cr-figure-box');
    const stageView = h(
        'div.cr-view',
        null,
        preview ? preview.element : figure,
        preview ? h('span.front-model-loading', { text: 'Cargando personaje…', role: 'status' }) : null,
    );
    if (preview?.motion) {
        const moves = PREVIEW_MOTIONS.map(({ id, label }) =>
            button(
                label,
                () => {
                    preview.motion!(id);
                    // Solo quedan marcados los que siguen hasta que se pide otro.
                    const held = id === 'walk' || id === 'run' ? id : 'idle';
                    moves.forEach((b, i) => {
                        const on = PREVIEW_MOTIONS[i]!.id === held;
                        b.classList.toggle('on', on);
                        b.setAttribute('aria-pressed', String(on));
                    });
                },
                `small cr-move${id === 'idle' ? ' on' : ''}`,
            ),
        );
        stageView.append(h('div.cr-moves', { role: 'group', 'aria-label': tr('Movimientos') }, ...moves));
    }
    const stageClass = h('div.cr-stage-class');
    const refresh = (): void => {
        if (preview) preview.refresh();
        else figure.innerHTML = figureSvg(lookNow(), sexNow());
    };
    if (preview) {
        opts.onCleanup?.(() => {
            preview.stop();
            preview.dispose?.();
        });
        setTimeout(() => {
            if (preview.element.isConnected) preview.start();
        }, 0);
    }
    const turnBtn = (label: string, rad: number, title: string): HTMLButtonElement => {
        const b = button(label, () => preview?.turn?.(rad), 'small cr-turn');
        setTranslatedAttribute(b, 'title', title);
        setTranslatedAttribute(b, 'aria-label', title);
        return b;
    };

    // ── Aspecto ──
    const aspect = lookEditor({
        part: 'all',
        classId: () => chosen,
        sex: 'masculino',
        look: firstLook,
        preview,
        refresh,
        onSex: () => updateClassPortraits(),
    });
    editor = aspect;

    // ── Clase ──
    const cards = h('div.class-cards.cr-cards', { role: 'radiogroup', 'aria-label': 'Clase' });
    const info = h('div.cr-info');

    const spellRow = (sp: SpellDef, resName: string): HTMLElement => {
        const row = h(
            'div.cr-spell',
            null,
            h('span.cr-spell-ic', { html: spellIcon(sp) }),
            h(
                'div.cr-spell-txt',
                null,
                h(
                    'div.cr-spell-name',
                    null,
                    h('b', { text: sp.name }),
                    ...spellElements(sp).map((e) =>
                        h('span.cr-el', { style: `--el:${ELEMENT_COLOR[e]}`, text: ELEMENT_LABEL[e] }),
                    ),
                ),
                h('div.cr-spell-desc', { text: sp.description }),
                h('div.cr-spell-meta', {
                    text: [
                        sp.resourceCost > 0 ? `${spellCost(content, sp, 1, 1)} de ${resName}` : 'sin coste',
                        sp.cooldown > 0 ? `recarga ${sp.cooldown} s` : 'sin recarga',
                    ].join(' · '),
                }),
            ),
        );
        tooltip.bind(row, () => spellTooltip(sp, 1, content, resName));
        return row;
    };

    const renderInfo = (c: ClassDef): void => {
        clear(info);
        const res = c.resource;
        const all = classSpells(content, c.id);
        const kit = kitSummary(all);
        const starting = c.startingSpells.map((id) => content.spells[id]).filter((s): s is SpellDef => !!s);
        const later = all.filter((s) => !c.startingSpells.includes(s.id)).slice(0, 8);
        const remaining = all.length - starting.length - later.length;

        const tags = h(
            'div.cr-tags',
            null,
            h('span.cr-tag.role', { text: capitalize(c.role) }),
            c.mainStat
                ? h('span.cr-tag', { text: trf('Escala con {stat}', { stat: tr(statLabel(c.mainStat)) }) })
                : null,
            ...c.affinity.map((e) =>
                h('span.cr-tag.el', {
                    style: `--el:${ELEMENT_COLOR[e]}`,
                    text: `${capitalize(ELEMENT_LABEL[e])} +${c.affinityBonus} %`,
                    title: trf('Afinidad: los hechizos de {element} hacen +{bonus} % de daño', {
                        element: tr(ELEMENT_LABEL[e]),
                        bonus: c.affinityBonus,
                    }),
                }),
            ),
        );

        const elBar = h('div.cr-elbar');
        for (const e of kit.elements)
            elBar.append(
                h('i', {
                    style: `--el:${ELEMENT_COLOR[e.element]};flex:${e.count}`,
                    title: `${capitalize(ELEMENT_LABEL[e.element])}: ${e.count}`,
                }),
            );
        const elLegend = h(
            'div.cr-legend',
            null,
            ...kit.elements.map((e) =>
                h(
                    'span',
                    { style: `--el:${ELEMENT_COLOR[e.element]}` },
                    h('i'),
                    `${capitalize(ELEMENT_LABEL[e.element])} ${e.count}`,
                ),
            ),
        );

        const laterGrid = h('div.cr-later');
        for (const sp of later) {
            const cell = h(
                'div.cr-later-cell',
                null,
                h('span.cr-later-ic', { html: spellIcon(sp) }),
                h('span.cr-later-lv', { text: trf('Nv {n}', { n: sp.unlockLevel ?? 1 }) }),
            );
            tooltip.bind(cell, () => [
                ...spellTooltip(sp, 1, content, res.name),
                { kind: 'hint', text: `Se aprende al llegar al nivel ${sp.unlockLevel ?? 1}` },
            ]);
            laterGrid.append(cell);
        }

        info.append(
            h(
                'div.cr-info-head',
                null,
                h('div.cr-info-ic', { html: artIcon('classes', c.id) ?? namedIcon(c.icon, res.color) }),
                h('div', null, h('h3', { text: c.name }), tags),
            ),
            h('p.cr-desc', { text: c.description }),
            h(
                'details.cr-kit-details',
                null,
                h('summary', { text: 'Mecánicas' }),
                h(
                    'div.cr-mech',
                    null,
                    h(
                        'div.cr-mech-row',
                        null,
                        h('span.cr-mech-k', { text: 'Recurso' }),
                        h(
                            'div.res-preview.cr-res',
                            { style: `--c:${res.color}` },
                            h('div.fill'),
                            h('span', { text: `${res.name} · ${res.max} · +${res.regenPerSecond}/s` }),
                        ),
                    ),
                    h(
                        'div.cr-mech-row',
                        null,
                        h('span.cr-mech-k', { text: 'Vida' }),
                        h('span.cr-mech-v', {
                            text: `${formatStatValue('maxHealth', c.baseStats.maxHealth ?? 0)} · +${c.baseStats.healthRegen ?? 0}/s`,
                        }),
                    ),
                    h(
                        'div.cr-mech-row',
                        null,
                        h('span.cr-mech-k', { text: 'Repertorio' }),
                        h('span.cr-mech-v', {
                            text: trf('{n} hechizos propios, hasta el nivel {level}', {
                                n: kit.total,
                                level: kit.maxLevel,
                            }),
                        }),
                    ),
                    elBar,
                    elLegend,
                    h(
                        'div.cr-styles',
                        null,
                        ...kit.styles.map((s) =>
                            h('span.cr-style', { 'data-style': s.id }, h('b', { text: String(s.count) }), s.label),
                        ),
                    ),
                ),
            ),
            h('h4', { text: 'Hechizos de inicio' }),
            h('div.cr-spells', null, ...starting.map((sp) => spellRow(sp, res.name))),
            ...(later.length ? [h('h4', { text: 'Más adelante' }), laterGrid] : []),
            ...(remaining > 0
                ? [h('div.cr-more', { text: trf('y {n} más al subir de nivel', { n: remaining }) })]
                : []),
        );
        clear(stageClass);
        stageClass.append(
            h('b', { text: c.name }),
            h('span', { text: `${capitalize(c.role)} · ${c.affinity.map((e) => ELEMENT_LABEL[e]).join(' y ')}` }),
        );
    };

    const select = (id: string): void => {
        chosen = id;
        for (const card of cards.children) {
            const el = card as HTMLElement;
            const on = el.dataset['id'] === id;
            el.classList.toggle('on', on);
            el.setAttribute('aria-checked', String(on));
        }
        renderInfo(content.classes[id]!);
        aspect.classChanged();
    };

    const updateClassPortraits = (): void => {
        for (const tile of cards.querySelectorAll<HTMLElement>('.cc-portrait')) {
            const id = tile.dataset['classId'];
            if (id) tile.innerHTML = portraitImg(`${id}_${sexNow() === 'femenino' ? 'f' : 'm'}`) ?? '';
        }
    };
    for (const c of classes) {
        const card = h(
            'button.class-card.cr-card',
            { type: 'button', role: 'radio', 'data-id': c.id, style: `--c:${c.resource.color}` },
            h('div.cc-portrait', { 'data-class-id': c.id, html: portraitImg(`${c.id}_m`) ?? '' }),
            h('div.cc-icon', { html: artIcon('classes', c.id) ?? namedIcon(c.icon, c.resource.color) }),
            h('div.cc-name', { text: c.name }),
            h('div.cc-role', { text: `${capitalize(c.role)} · ${c.resource.name}` }),
        );
        card.addEventListener('click', () => select(c.id));
        cards.appendChild(card);
    }

    // ── Nombre ──
    const input = h('input.name-input', {
        type: 'text',
        maxlength: NAME_MAX,
        placeholder: 'Nombre del personaje',
        spellcheck: 'false',
        autocomplete: 'off',
        'aria-label': 'Nombre del personaje',
    });
    const error = h('div.name-error', { role: 'alert' });
    const start = button('Crear personaje', () => submit(), 'primary front-play');
    start.dataset['testid'] = 'create-character';
    const submit = (): void => {
        const err = validateName(input.value);
        error.textContent = err ?? '';
        if (err) {
            // A la consola oculta (F8 / __consola): QA ve por qué no empieza la partida.
            notice(`Creación de personaje: nombre «${input.value}» rechazado: ${err}`, 'warn');
            input.focus();
            return;
        }
        onStart(chosen, input.value.trim().replace(/\s+/g, ' '), sexNow(), { ...lookNow() });
    };
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            onBack();
        } else if (e.key === 'Enter') submit();
        e.stopPropagation(); // que escribir no dispare atajos
    });
    input.addEventListener('input', () => (error.textContent = ''));

    select(chosen);
    setTimeout(() => input.focus(), 0);

    return frontBackdrop(
        h(
            'div.screen.creation-screen.front-screen',
            null,
            h(
                'div.creation-panel.cr.front-shell',
                null,
                h(
                    'header.front-header',
                    null,
                    h(
                        'div.front-brand',
                        null,
                        h('span', { html: compassMark() }),
                        h('span', { text: 'El Compás del Istmo' }),
                    ),
                    h('h2', { text: 'Nuevo personaje' }),
                    button('Volver', onBack, 'front-secondary'),
                ),
                h(
                    'div.cr-body',
                    null,
                    h('section.cr-col.cr-class.front-card', null, h('h4', { text: 'Elige tu clase' }), cards, info),
                    h(
                        'section.cr-col.cr-stage',
                        null,
                        stageClass,
                        stageView,
                        h(
                            'div.cr-stage-foot',
                            null,
                            preview ? turnBtn('⟲', -0.5, 'Girar a la izquierda') : null,
                            aspect.sexRow,
                            preview ? turnBtn('⟳', 0.5, 'Girar a la derecha') : null,
                        ),
                        preview ? h('div.cr-hint', { text: 'Arrastra para girarlo · doble clic: de frente' }) : null,
                        h('div.cr-name.front-name', null, h('div.name-row', null, input, start), error),
                    ),
                    h(
                        'section.cr-col.cr-look.front-card',
                        null,
                        h('h4', { text: 'Aspecto' }),
                        aspect.tabsRow,
                        aspect.pane,
                        h(
                            'div.cr-look-tools',
                            null,
                            button('Aleatorio', aspect.randomize, 'small'),
                            button('Por defecto', aspect.reset, 'small'),
                        ),
                    ),
                ),
            ),
        ),
    );
}
