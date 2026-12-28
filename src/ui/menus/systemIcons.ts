// Siluetas originales con relleno temático y marcas interiores a un segundo tono.
const face = (d: string): string => `<path class="system-icon-face" fill-rule="evenodd" d="${d}"/>`;
const engraving = (d: string): string => `<path class="system-icon-engraving" d="${d}"/>`;
const inlay = (d: string): string => `<path class="system-icon-inlay" d="${d}"/>`;

const glyphs = {
    options:
        face(
            'M10 2h4l.8 3 2 .9 2.8-1.3 2.1 3.7-2.3 2.1v3.2l2.3 2.1-2.1 3.7-2.8-1.3-2 .9-.8 3h-4l-.8-3-2-.9-2.8 1.3-2.1-3.7 2.3-2.1v-3.2L2.3 8.3l2.1-3.7 2.8 1.3 2-.9zM12 8.7a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z',
        ) + engraving('M8 9a5 5 0 0 1 6-2m2 8a5 5 0 0 1-6 2'),
    pause:
        face('M4 4h16l2 2-2 2H4L2 6zm0 6h16l2 2-2 2H4l-2-2zm0 6h16l2 2-2 2H4l-2-2z') +
        engraving('M6 6h3m-3 6h3m-3 6h3'),
    more_menu: face('M5 7l7 6 7-6 2 3-9 8-9-8z') + engraving('M7 10l5 4 5-4'),
    expand_right: face('M6 5l3-2 9 9-9 9-3-2 7-7z') + engraving('M9 7l5 5-5 5'),
    save_game: face('M5 3h11l4 4v13l-1 1H5l-1-1V4z') + inlay('M8 3h8v6H8z') + engraving('M8 20v-7h8v7m-6-4h4'),
    edit_hud: face('M4 4h16l1 1v7l-9-2 2 10H4l-1-1V5zm9 8 9 3-5 2-2 5z') + engraving('M6 8h12M6 12h3m-3 4h3'),
    quit_to_title:
        face('M3 21V9l7-6 8 6v2h-6a2 2 0 0 0-2 2v8zm10-6h5v-3l5 5-5 5v-3h-5z') + engraving('M6 20v-7a3 3 0 0 1 3-3'),
    quit: face('M3 3h11v6H8v6h6v6H3zm7 7h7V6l6 6-6 6v-4h-7z') + engraving('M6 6v12'),
    new_game: face('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z') + engraving('M12 7v10m-5-5h10'),
    continue: face('M5 3l15 8q2 1 0 2L5 21z') + engraving('M7 7v10'),
    load_game: face('M3 8l1-1h6l2 2h8l1 1v10H3z') + engraving('M12 10v7m-3-3 3 3 3-3'),
    test_game: face('M8 3h8v2h-1v5l5 7a2 2 0 0 1-2 3H6a2 2 0 0 1-2-3l5-7V5H8z') + engraving('M7 15h10m-9 2h1m3-4h1'),
    inventory:
        face(
            'M7 6h2V5a3 3 0 0 1 6 0v1h2a3 3 0 0 1 3 3v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a3 3 0 0 1 3-3zm3.5 0h3V5a1.5 1.5 0 0 0-3 0z',
        ) + engraving('M6 11q6 4 12 0m-9 6h6'),
    character:
        face('M12 2a5 5 0 1 0 0 10 5 5 0 1 0 0-10zm0 11a8.5 8.5 0 0 0-8.5 8.5h17A8.5 8.5 0 0 0 12 13z') +
        engraving('M8 16l4 3 4-3'),
    spellbook:
        face('M3 4h5q3 0 4 2 1-2 4-2h5v15h-5q-3 0-4 2-1-2-4-2H3z') +
        engraving('M12 7v12M6 8h3m-3 4h3m-3 4h3m6-5h4m-2-2v4'),
    // PN1-13: botón «Misiones», un pergamino con su sello.
    journal:
        face('M7 3h11a3 3 0 0 1 3 3v2h-3v11a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3v-2h3V6a3 3 0 0 1 1-3z') +
        engraving('M9 8h6m-6 3h6m-6 3h4') +
        inlay('M16 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'),
    compendium: face('M6 3h11l3 3v14l-1 1H5V4z') + engraving('M8 5v14m3-11h5m-5 4h5m-5 4h3'),
    professions:
        face('M4 7l6-4 6 4-2 3-3-1 10 10-2 2L8 10 6 11zm12 3 4-5 2 2-4 5zM3 19l6-6 2 2-6 6z') +
        engraving('M7 7l3-2m5 9 4 4'),
    emotes: face('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z') + engraving('M8.5 9h.01m7 0h.01M7 13q5 7 10 0'),
    chat_combat: face('M4 4h16v7q0 6-8 10-8-4-8-10z') + engraving('M13 7l-4 5h5l-3 5'),
    chat_loot: face('M3 8 12 3l9 5v9l-9 5-9-5z') + engraving('M5 8l7 4 7-4m-7 4v7m-4-13 8 4'),
    chat_system: face('M3 4h18v14H3zm6 15h6v2H9z') + engraving('M6 8l3 3-3 3m6 0h5'),
    // CHAT-02: canales del chat, el filtro y el aviso de que hay líneas nuevas abajo.
    chat_all: face('M3 4h18v4H3zm0 6h18v4H3zm0 6h12v4H3z') + engraving('M5 6h4m-4 6h7m-7 6h3'),
    chat_general: face('M4 3h16l2 2v10l-2 2h-8l-6 5v-5H4l-2-2V5z') + engraving('M6 8h12M6 12h8'),
    chat_group:
        face(
            'M8 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8zm9 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6zM8 13a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7zm9 0q-1.6 0-2.6.8 2.4 2.6 2.6 6.2h6a6 6 0 0 0-6-7z',
        ) + engraving('M5 17q3-2 6 0'),
    chat_trade:
        face('M8 2h8l-2 4q7 4 7 10a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6Q3 10 10 6z') +
        engraving('M9 7h6m-3 4v7m-2.5-1.5q5 2 5-.7T9.5 13q0-2.5 5-1'),
    filter: face('M2 4h20l-8 9v6l-4 3v-9z') + engraving('M6 6.5h11'),
    split_bar: face('M3 6h7v12H3zm11 0h7v12h-7z') + engraving('M5 9h3m8 0h3'),
    lock: face('M5 10h2V6a5 5 0 0 1 10 0v4h2l1 1v9l-1 1H5l-1-1v-9zm4 0h6V6a3 3 0 0 0-6 0z') + engraving('M12 14v3'),
    unlock: face('M5 10h2V6a5 5 0 0 1 10 0h-2a3 3 0 0 0-6 0v4h10l1 1v9l-1 1H5l-1-1v-9z') + engraving('M12 14v3'),
    sound_on:
        face('M3 9h4l6-5v16l-6-5H3z') + face('M15.5 8.2q3 3.8 0 7.6l1.4 1.3q4.2-5.1 0-10.2zM18.3 5.4q5 6.6 0 13.2l1.4 1.3q6.2-7.9 0-15.8z'),
    sound_off:
        face('M3 9h4l6-5v16l-6-5H3z') + face('M15.4 9.6 16.8 8.2l2.2 2.3 2.2-2.3 1.4 1.4-2.3 2.4 2.3 2.4-1.4 1.4-2.2-2.3-2.2 2.3-1.4-1.4 2.3-2.4z'),
} as const;

export type SystemIconId = keyof typeof glyphs;

/** Marcado decorativo. El nombre accesible y el estado pertenecen al botón. */
export function systemIcon(id: SystemIconId): string {
    return `<svg class="system-icon" data-system-icon="${id}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${glyphs[id]}</svg>`;
}
