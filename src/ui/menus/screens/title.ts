// Vestíbulo local. Seleccionar un personaje permite inspeccionarlo antes de entrar en el mundo.
import { button, clear, h } from '../dom';
import { systemIcon, type SystemIconId } from '../systemIcons';
import { artIcon, portraitImg } from '../artIcons';
import type { SlotSummary } from '../saveStore';
import type { Preview3d } from '../context';
import type { CreationPick } from './creation';
import { compassMark, frontBackdrop } from './frontArt';
import { titleBackgroundUrl } from './titleLogic';

const TITLE_BACKGROUNDS: Record<string, string> = import.meta.glob('/assets/art/portada/*.jpg', {
    query: '?url',
    import: 'default',
    eager: true,
});
import { tr } from '../../../i18n';

export interface TitleActions {
    newGame(): void;
    continueLatest(): void;
    load(): void;
    options(): void;
    quit(): void;
    presets?: () => void;
}

export interface TitleRoster {
    slots: readonly SlotSummary[];
    selectSlot?: number | null;
    pick(slot: number): CreationPick | null;
    play(slot: number): void;
    /** Elimina el personaje (pide confirmación). */
    remove?(slot: number): void;
    preview?: (pick: () => CreationPick) => Preview3d;
    onCleanup(fn: () => void): void;
}

function playTimeText(seconds: number): string {
    const m = Math.floor(seconds / 60);
    if (m < 1) return seconds > 0 ? '< 1 min' : '';
    const hh = Math.floor(m / 60);
    return hh > 0 ? `${hh} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}

export function titleScreen(
    latest: SlotSummary | null,
    className: (id: string) => string,
    a: TitleActions,
    hasUnreadable = false,
    roster?: TitleRoster,
): HTMLElement {
    const menuButton = (label: string, icon: SystemIconId, action: () => void, cls = ''): HTMLButtonElement => {
        const b = button(label, action, cls);
        b.replaceChildren(h('span.title-btn-icon', { html: systemIcon(icon) }), h('span', { text: label }));
        return b;
    };
    const newGameStyle = latest ? 'front-secondary' : 'primary front-play';
    const newGame = menuButton('Nueva partida', 'new_game', a.newGame, newGameStyle);
    newGame.dataset['testid'] = 'new-game';
    const cont = menuButton('Continuar', 'continue', a.continueLatest, 'primary front-play');
    const load = menuButton('Cargar partida', 'load_game', a.load, 'front-secondary');
    load.disabled = !latest && !hasUnreadable;
    const options = menuButton('Opciones', 'options', a.options, 'front-secondary');
    const quit = menuButton('Salir', 'quit', a.quit, 'front-secondary');

    const entries = roster?.slots ?? [];
    let selected = entries.find((s) => s.slot === roster?.selectSlot) ?? latest ?? entries[0] ?? null;
    let pick = selected && roster ? roster.pick(selected.slot) : null;
    const preview = roster?.preview && pick ? roster.preview(() => pick!) : null;
    preview?.showcase?.();
    if (preview) {
        roster?.onCleanup(() => {
            preview.stop();
            preview.dispose?.();
        });
        setTimeout(() => {
            if (preview.element.isConnected) preview.start();
        }, 0);
    }

    const list = h('div.roster-list', { role: 'radiogroup', 'aria-label': 'Mis personajes' });
    const name = h('h2.roster-character-name');
    const meta = h('div.roster-meta');
    const portrait = h('div.roster-fallback');
    const stageIcon = h('span.roster-class-emblem');
    const play = menuButton(
        'Jugar',
        'continue',
        () => {
            if (selected && roster) roster.play(selected.slot);
        },
        'primary front-play',
    );
    play.dataset['testid'] = 'play-character';
    const cards = new Map<number, HTMLButtonElement>();

    const show = (slot: SlotSummary): void => {
        selected = slot;
        pick = roster?.pick(slot.slot) ?? null;
        for (const [id, card] of cards) {
            card.classList.toggle('on', id === slot.slot);
            card.setAttribute('aria-checked', String(id === slot.slot));
        }
        name.textContent = slot.name;
        clear(meta);
        meta.append(
            h('span', { text: className(slot.classId) }),
            h('span.roster-level', { text: `${tr('Nivel')} ${slot.level}` }),
        );
        if (slot.place) meta.append(h('span.roster-place', { text: slot.place }));
        const played = playTimeText(slot.playSeconds);
        if (played) meta.append(h('span.roster-place', { text: played }));
        stageIcon.innerHTML = artIcon('classes', slot.classId) ?? '';
        portrait.innerHTML = portraitImg(`${slot.classId}_${pick?.sex === 'femenino' ? 'f' : 'm'}`) ?? '';
        preview?.refresh();
    };
    for (const slot of entries) {
        const look = roster?.pick(slot.slot);
        const card = h(
            'button.roster-row',
            { type: 'button', role: 'radio', 'aria-checked': 'false', 'data-slot': slot.slot },
            h('span.roster-avatar', {
                html:
                    portraitImg(`${slot.classId}_${look?.sex === 'femenino' ? 'f' : 'm'}`) ??
                    artIcon('classes', slot.classId) ??
                    '',
            }),
            h(
                'span.roster-row-info',
                null,
                h('b', { text: slot.label }),
                h('span', { text: className(slot.classId) }),
                slot.place ? h('small', { text: slot.place }) : null,
            ),
            h('span.roster-row-level', null, h('small', { text: 'Nivel' }), h('b', { text: String(slot.level) })),
        );
        card.addEventListener('click', () => show(slot));
        card.addEventListener('dblclick', () => roster?.play(slot.slot));
        card.addEventListener('keydown', (e) => {
            if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
            e.preventDefault();
            const index = entries.indexOf(slot);
            const next =
                e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? entries.length - 1
                      : (index + (e.key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length;
            const target = entries[next];
            if (target) {
                show(target);
                cards.get(target.slot)?.focus();
            }
        });
        cards.set(slot.slot, card);
        list.append(card);
    }
    if (selected) show(selected);

    const turn = (label: string, rad: number, title: string): HTMLButtonElement => {
        const control = button(label, () => preview?.turn?.(rad), 'front-secondary', title);
        control.classList.add('roster-turn');
        return control;
    };
    const brand = h(
        'div.front-brand',
        null,
        h('span', { html: compassMark() }),
        h('span', { text: 'El Compás del Istmo' }),
    );
    const stage =
        selected && roster
            ? h(
                  'section.roster-stage',
                  null,
                  h('header.roster-character-heading', null, stageIcon, name, meta),
                  h(
                      'div.roster-view',
                      null,
                      preview ? preview.element : portrait,
                      preview ? h('span.front-model-loading', { text: 'Cargando personaje…', role: 'status' }) : null,
                  ),
                  h(
                      'div.roster-stage-actions',
                      null,
                      preview ? turn('⟲', -0.5, 'Girar a la izquierda') : null,
                      play,
                      preview ? turn('⟳', 0.5, 'Girar a la derecha') : null,
                  ),
                  roster.remove
                      ? button(
                            'Eliminar personaje',
                            () => {
                                if (selected) roster.remove!(selected.slot);
                            },
                            'small danger roster-delete',
                        )
                      : null,
              )
            : h(
                  'section.roster-welcome',
                  null,
                  h('div.welcome-compass', { html: compassMark() }),
                  h('h1', { text: 'El Compás del Istmo' }),
                  h('p', { text: 'Tu aventura comienza en Iguanera.' }),
                  !roster && latest ? cont : null,
              );

    return frontBackdrop(
        h(
            'div.screen.title-screen.front-screen.roster-screen',
            null,
            h(
                'div.front-shell.roster-shell',
                null,
                h('header.front-header', null, brand, h('div.roster-header-actions', null, options, quit)),
                h(
                    'main.roster-body',
                    null,
                    h(
                        'section.front-card.roster-panel',
                        null,
                        h(
                            'header.roster-list-head',
                            null,
                            h('h2', { text: 'Mis personajes' }),
                            h('span', { text: String(entries.length) }),
                        ),
                        entries.length ? list : h('p.roster-empty', { text: 'Aún no tienes personajes.' }),
                        h(
                            'nav.title-menu',
                            null,
                            newGame,
                            !load.disabled ? load : null,
                            a.presets
                                ? menuButton('Partidas de prueba', 'test_game', a.presets, 'front-secondary')
                                : null,
                        ),
                    ),
                    stage,
                ),
            ),
        ),
        titleBackgroundUrl(TITLE_BACKGROUNDS) ?? undefined,
    );
}
