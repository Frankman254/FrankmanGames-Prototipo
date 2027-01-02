// ENSAYO-01: la ventana para elegir a quién ensayar, el cartel que recuerda que es un ensayo y lo que sale al caer.
import { tr, trf } from '../../../i18n';
import { REHEARSAL_COUNTS, type Rehearsal, type RehearsalPick } from '../../../world/rehearsal';
import { button, clear, h } from '../dom';
import { modal } from './modals';

/** Lo que la interfaz necesita del juego para ensayar. */
export interface RehearsalSource {
    bosses: readonly RehearsalPick[];
    foes: readonly RehearsalPick[];
    /** Qué se monta al cargar la próxima partida; null = la partida normal. */
    stage(r: Rehearsal | null): void;
}

const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** ¿Pasa la búsqueda? Por nombre, por mazmorra o por nivel. */
export function rehearsalMatches(p: RehearsalPick, text: string): boolean {
    const t = fold(text.trim());
    return !t || fold(tr(p.name)).includes(t) || fold(tr(p.dungeonName)).includes(t) || String(p.level) === t;
}

export function rehearsalModal(
    src: Pick<RehearsalSource, 'bosses' | 'foes'>,
    playerLevel: number,
    a: { start(r: Rehearsal): void; back(): void },
): HTMLElement {
    let bosses = true;
    let count = 1;
    const list = h('div.slot-list');
    const search = h('input.preset-search', {
        type: 'text',
        placeholder: tr('Buscar por nombre, mazmorra o nivel'),
        'aria-label': tr('Buscar por nombre, mazmorra o nivel'),
    });
    const tabs = h('div.preset-class-filters');
    const counts = h('div.preset-class-filters');

    const draw = (): void => {
        tabs.replaceChildren(
            button('Jefes', () => pick(true), bosses ? 'small primary' : 'small'),
            button('Monstruos', () => pick(false), bosses ? 'small' : 'small primary'),
        );
        counts.hidden = bosses;
        counts.replaceChildren(
            h('span', { text: tr('Cuántos:') }),
            ...REHEARSAL_COUNTS.map((n) =>
                button(String(n), () => {
                    count = n;
                    draw();
                }, n === count ? 'small primary' : 'small'),
            ),
        );
        clear(list);
        const found = (bosses ? src.bosses : src.foes).filter((p) => rehearsalMatches(p, search.value));
        for (const p of found) {
            const go = (level: number) => (): void => a.start({ pick: p, level, count: bosses ? 1 : count });
            list.appendChild(
                h(
                    'div.slot-row.rehearsal-row',
                    null,
                    h('div.slot-num', { text: String(p.level) }),
                    h(
                        'div.slot-info',
                        null,
                        h('div.slot-name', { text: tr(p.name) }),
                        h('div.slot-meta', {
                            text: p.dungeon
                                ? trf('{dungeon} · piso {floor}', { dungeon: tr(p.dungeonName), floor: p.floor + 1 })
                                : tr('En el Patio de los Sacos'),
                        }),
                    ),
                    button(trf('A su nivel ({level})', { level: p.level }), go(p.level), 'small primary'),
                    p.level === playerLevel
                        ? null
                        : button(trf('A mi nivel ({level})', { level: playerLevel }), go(playerLevel), 'small'),
                ),
            );
        }
        if (!found.length) list.appendChild(h('p.hint', { text: tr('No hay ninguno con esa búsqueda.') }));
    };
    const pick = (b: boolean): void => {
        bosses = b;
        draw();
    };
    search.addEventListener('input', draw);
    draw();
    return modal(
        'Ensayar una pelea',
        'slots-modal.presets-modal.rehearsal-modal',
        a.back,
        h('p.hint', {
            text: 'Entras directo a la pelea con tu personaje, la vida y el recurso llenos. Al salir vuelves a donde estabas: nada de lo que pase aquí se gana ni se pierde.',
        }),
        tabs,
        search,
        counts,
        list,
    );
}

export interface RehearsalActions {
    again(): void;
    other(): void;
    leave(): void;
}

const choices = (a: RehearsalActions, cls: string): HTMLElement[] => [
    button('Repetir', a.again, `${cls} primary`.trim()),
    button('Elegir otro', a.other, cls),
    button('Salir del ensayo', a.leave, cls),
];

/** Cartel fijo mientras dura: qué se ensaya y los tres botones. */
export function rehearsalBar(r: Rehearsal, a: RehearsalActions): HTMLElement {
    return h(
        'section.rehearsal-bar',
        { 'aria-label': tr('Ensayo') },
        h('b', { text: trf('Ensayo · {name} · nivel {level}', { name: tr(r.pick.name), level: r.level }) }),
        h('span', { text: tr('Nada se gana ni se pierde') }),
        h('div.rehearsal-actions', null, ...choices(a, 'small')),
    );
}

/** Al caer en un ensayo: ni Pulso ni Piedra Pintada, solo volver a intentarlo. */
export function rehearsalDefeat(attempt: HTMLElement | null, a: RehearsalActions): HTMLElement {
    return modal(
        'Has caído en el ensayo',
        'death-modal',
        undefined,
        attempt,
        h('p.death-text', { text: 'Es un ensayo: no pierdes Pulso ni nada tuyo.' }),
        h('div.row-end', null, ...choices(a, '')),
    );
}
