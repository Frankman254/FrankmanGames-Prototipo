// Glifos originales de la interfaz. El arte del juego se resuelve en artIcons.ts.
const glyphs = {
    options:
        '<circle cx="12" cy="12" r="7" class="system-icon-shade"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2.1 2.1m9.8 9.8L19 19M19 5l-2.1 2.1m-9.8 9.8L5 19"/><circle cx="12" cy="12" r="2.6"/>',
    pause: '<path class="system-icon-shade" d="M4 7h16v10H4z"/><path d="M4 6h16M4 12h16M4 18h16"/>',
    more_menu: '<path class="system-icon-shade" d="m5 8 7 4 7-4-7 9z"/><path d="m5 9 7 7 7-7"/>',
    expand_right: '<path class="system-icon-shade" d="m8 5 9 7-9 7 4-7z"/><path d="m9 5 7 7-7 7"/>',
    save_game:
        '<path class="system-icon-shade" d="M5 3h11l3 3v15H5z"/><path d="M5 3h11l3 3v15H5zM8 3v6h7V3m-7 18v-7h8v7"/>',
    edit_hud:
        '<rect class="system-icon-shade" x="3" y="4" width="18" height="16" rx="2"/><path d="M20 9H4m7 1v9"/><path fill="currentColor" d="m13 12 8 3-4 1-1 4z"/>',
    quit_to_title:
        '<path class="system-icon-shade" d="M4 21V9l7-6 7 6v12z"/><path d="M10 21H4V9l7-6 7 6m-5 7h9m-4-4 4 4-4 4"/>',
    quit: '<path class="system-icon-shade" d="M3 4h11v16H3z"/><path d="M12 4H3v16h9m-3-8h12m-4-4 4 4-4 4"/>',
    new_game: '<circle class="system-icon-shade" cx="12" cy="12" r="9"/><path d="M12 8v8m-4-4h8"/>',
    continue: '<path class="system-icon-shade" d="M6 4v16l14-8z"/><path d="M6 4v16l14-8z"/>',
    load_game:
        '<path class="system-icon-shade" d="M3 7h7l2 2h9v11H3z"/><path d="M3 7h7l2 2h9v11H3zM12 5v10m-3-3 3 3 3-3"/>',
    test_game:
        '<path class="system-icon-shade" d="M9 4v6l-5 7a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-5-7V4z"/><path d="M8 4h8m-7 0v6l-5 7a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-5-7V4M6 15h12"/>',
    inventory:
        '<rect class="system-icon-shade" x="5" y="7" width="14" height="14" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M5 13h14m-9 3h4"/><rect x="5" y="7" width="14" height="14" rx="3"/>',
    character:
        '<path class="system-icon-shade" d="M4 21v-3a8 8 0 0 1 16 0v3z"/><circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3z"/>',
    spellbook:
        '<path class="system-icon-shade" d="M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3z"/><path d="M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3zm9 2v15m4-10h2m-1-1v2M6 9h3m-3 4h3"/>',
    compendium:
        '<path class="system-icon-shade" d="M5 3h12l2 2v16H5z"/><path d="M5 3h12l2 2v16H5zm4 0v18m3-13h4m-4 4h4m-4 4h4"/>',
    professions:
        '<path class="system-icon-shade" d="m5 6 5-3 6 4-4 4z"/><path d="m5 6 5-3 6 4-4 4zm5 3 10 11m-5-8 4-5 2 2-3 4M9 15l-5 6-2-2 5-5"/>',
    emotes: '<circle class="system-icon-shade" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><path d="M9 10h.01m6 0h.01M8 14q4 5 8 0"/>',
    chat_combat:
        '<path class="system-icon-shade" d="M5 4h14v9l-7 7-7-7z"/><path d="M5 4h14v9l-7 7-7-7zm7 3-2 5h4l-2 4"/>',
    chat_loot:
        '<path class="system-icon-shade" d="M4 8 12 4l8 4v9l-8 4-8-4z"/><path d="M4 8 12 4l8 4v9l-8 4-8-4zm0 0 8 4 8-4m-8 4v9"/>',
    chat_system:
        '<rect class="system-icon-shade" x="3" y="4" width="18" height="13" rx="2"/><path d="M3 4h18v13H3zm5 17h8m-4-4v4M6 8l3 3-3 3m6 0h5"/>',
    split_bar: '<path class="system-icon-shade" d="M3 7h7v10H3zm11 0h7v10h-7z"/><path d="M3 7h7v10H3zm11 0h7v10h-7z"/>',
    lock: '<rect class="system-icon-shade" x="5" y="10" width="14" height="12" rx="2"/><rect x="5" y="10" width="14" height="12" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3"/>',
    unlock: '<rect class="system-icon-shade" x="5" y="10" width="14" height="12" rx="2"/><rect x="5" y="10" width="14" height="12" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0m-4 8v3"/>',
} as const;

export type SystemIconId = keyof typeof glyphs;

/** Marcado decorativo. El nombre accesible y el estado pertenecen al botón. */
export function systemIcon(id: SystemIconId): string {
    return `<svg class="system-icon" data-system-icon="${id}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyphs[id]}</svg>`;
}
