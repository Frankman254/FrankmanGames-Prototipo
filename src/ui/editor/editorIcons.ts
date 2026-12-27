// Iconos del editor, dibujados aquí a mano como SVG de línea (24 × 24). Toman el color del texto.

const PATHS = {
    select: '<path d="M6 3.5 18.5 11l-5.6 1.4L10.4 18z"/><path d="m13 13 4.5 6"/>',
    move: '<path d="M12 3v18M3 12h18"/><path d="m9.5 5.5 2.5-2.5 2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>',
    rotate: '<path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.7"/><path d="M17.5 2.5v4.2h-4.2"/><circle cx="12" cy="12" r="1.6"/>',
    scale: '<rect x="3.5" y="12.5" width="8" height="8" rx="1"/><path d="M8 8.5V3.5h12.5V16h-5"/><path d="m13 11 4-4M13.8 7H17v3.2"/>',
    add: '<path d="m12 3.5 7.5 4.2v8.6L12 20.5l-7.5-4.2V7.700z"/><path d="M12 8.500v7M8.500 12h7"/>',
    paint: '<path d="M14.500 4.500 19.500 9.500 11 16l-3-3z"/><path d="M8 13c-3 .3-2.500 4-5 5.500 3 1.800 8 1.500 8-2.500"/>',
    undo: '<path d="M8.500 5 4 9.500 8.500 14"/><path d="M4.500 9.500H14a5.500 5.500 0 0 1 0 11h-3"/>',
    redo: '<path d="M15.500 5 20 9.500 15.500 14"/><path d="M19.500 9.500H10a5.500 5.500 0 0 0 0 11h3"/>',
    save: '<path d="M4 4.500h12.500L20 8v11.500H4z"/><path d="M8 4.500v5h7v-5M8 19.500v-6h8v6"/>',
    exportar: '<path d="M12 3.500v11M7.500 8 12 3.500 16.500 8"/><path d="M4.500 13.500v6h15v-6"/>',
    play: '<path d="M7 4.500 19 12 7 19.500z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1.500"/>',
    close: '<path d="m5.500 5.500 13 13M18.500 5.500l-13 13"/>',
    help: '<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.600 2.300c-.8.400-1.100.9-1.100 1.700"/><path d="M12 16.600v.1"/>',
    map: '<path d="m3.500 6 5.500-2 6 2 5.500-2v14l-5.500 2-6-2-5.500 2z"/><path d="M9 4v14M15 6v14"/>',
    grid: '<path d="M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16"/>',
    layers: '<path d="m12 3.500 8.500 4.500-8.500 4.500L3.500 8z"/><path d="m3.500 12 8.500 4.500 8.500-4.500M3.500 16l8.500 4.500 8.500-4.500"/>',
    search: '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5.500 5.500"/>',
    focus: '<path d="M4 8.500V4h4.500M15.500 4H20v4.500M20 15.500V20h-4.500M8.500 20H4v-4.500"/><circle cx="12" cy="12" r="2.500"/>',
    duplicate:
        '<rect x="8.500" y="8.500" width="11.500" height="11.500" rx="1.500"/><path d="M15.500 5.500V4H4v11.500h1.500"/>',
    trash: '<path d="M4.500 7h15M9.500 7V4h5v3M6.500 7l1 13h9l1-13M10.300 11v5M13.700 11v5"/>',
    eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
    eyeOff: '<path d="M5 8.500C3.400 10.200 2.500 12 2.500 12S6 18.500 12 18.500c1.500 0 2.800-.4 4-1M9 6c1-.300 2-.5 3-.5 6 0 9.500 6.500 9.500 6.500s-.8 1.500-2.300 3M4 4l16 16"/>',
    house: '<path d="M3.500 11.500 12 4l8.500 7.500"/><path d="M6 10v10h12V10M10 20v-5.500h4V20"/>',
    tree: '<path d="M12 21v-7"/><path d="M12 3.500c3.500 0 5 2.500 4.500 4.500 2.500.5 3 5-.5 5.800H8C4.500 13 5 8.500 7.500 8 7 6 8.500 3.500 12 3.500z"/>',
    pine: '<path d="M12 3 7.500 9H10l-4.500 6H18.500L14 9h2.500z"/><path d="M12 15v6"/>',
    palm: '<path d="M12.500 21c-.5-4-.5-8 .5-11"/><path d="M13 10c-1-3-4-4.500-7-3 1.500.300 2 1 2.500 2M13 10c-3-.5-6 1-6.500 4 1.200-1 2.500-1 3.500-.5M13 10c.5-3.500 3.500-5 6.500-3.500-1.500.5-2 1.200-2.200 2.200M13 10c3-.5 5.500 1.500 5.500 4.500-1-1.200-2.200-1.500-3.300-1"/>',
    plant: '<path d="M12 20.500V11"/><path d="M12 13C7.500 13 5 10.500 5 6.500 9.500 6.500 12 9 12 13zM12 15.500c0-3.500 2.500-5.500 7-5.500 0 4-2.500 5.500-7 5.500z"/>',
    grass: '<path d="M4 20.500h16"/><path d="M7 20.500C7 15 6 11.500 4.500 9M9.500 20.500C9.500 14 10 9 12 5M13.500 20.500c0-5 1-8.500 3-11.500M17 20.500c0-3 .8-5 2.500-7"/>',
    rock: '<path d="m4 18.500 2-7.500 5-5 5.500 2.500 3.500 7-2 3z"/><path d="m11 6 1.500 5.500-6.500-.5M12.500 11.500l4 7M12.500 11.500 16.500 8.500"/>',
    crate: '<rect x="4" y="6" width="16" height="13" rx="1"/><path d="M4 10.500h16M9 10.500V19M15 10.500V19"/>',
    fence: '<path d="M5 20V8l2-2.500L9 8v12M15 20V8l2-2.500L19 8v12"/><path d="M3 11.500h18M3 16h18"/>',
    lamp: '<path d="M12 21v-9M8.500 21h7"/><path d="M9 5.500h6l-1 6.500h-4zM10.500 3h3"/>',
    boat: '<path d="M3.500 14h17l-2.500 5.500H6z"/><path d="M11 14V4l6.500 7H11"/>',
    gift: '<rect x="4.500" y="10" width="15" height="10" rx="1"/><path d="M3.500 7h17v3h-17zM12 7v13M12 7C9 7 7.500 5.500 8.500 4c1.200-1.500 3.500 0 3.500 3 0-3 2.300-4.500 3.500-3 1 1.500-.5 3-3.500 3z"/>',
    wall: '<path d="M3.500 5.500h17v13h-17zM3.500 10h17M3.500 14.300h17M9 5.500V10M15 5.500V10M12 10v4.300M6.500 10v4.300M17.500 10v4.300M9 14.300v4.200M15 14.300v4.200"/>',
    symbol: '<path d="m12 3.500 2.400 5.300 5.600.7-4.200 3.900 1.200 5.900-5-3-5 3 1.200-5.900L4 9.500l5.600-.7z"/>',
    person: '<circle cx="12" cy="7.500" r="3.500"/><path d="M5 20.500c.5-5 3-7 7-7s6.500 2 7 7"/>',
    monster:
        '<path d="M5 4.500 8 8M19 4.500 16 8"/><path d="M5.500 13c0-3.500 2.500-6 6.500-6s6.500 2.500 6.500 6-2.500 7-6.500 7-6.500-3.500-6.500-7z"/><path d="m8.500 12 2 1M15.500 12l-2 1M9 16.500l1.500-1 1.500 1 1.500-1 1.500 1"/>',
    water: '<path d="M12 3.500c4 5 6 7.800 6 11a6 6 0 0 1-12 0c0-3.200 2-6 6-11z"/><path d="M9 15a3 3 0 0 0 2.500 2.700"/>',
    zone: '<path d="M5 5h3M11 5h3M17 5h2v2M19 10v3M19 16v3h-2M14 19h-3M8 19H5v-2M5 14v-3M5 8V5"/>',
    start: '<path d="M6 21V4"/><path d="M6 4.500c4-2 7 2 12.500 0v8c-5.500 2-8.500-2-12.500 0"/>',
    stone: '<path d="M7 20.500 8.500 6 12 3l3.500 3L17 20.500z"/><path d="M12 8v5M9.800 10.500h4.400M4 20.500h16"/>',
    station:
        '<path d="M4 9h11c0 3-2 5-4.500 5.500V18H14v2.500H6V18h2.500v-3.500C6 14 4 12 4 9z"/><path d="m15.500 5 4 4M18.500 3.500 21 6"/>',
    chest: '<path d="M4 11V8.500C4 6.500 5.500 5 7.500 5h9c2 0 3.500 1.500 3.500 3.500V11z"/><path d="M4 11h16v8.500H4zM10.500 9.500h3v4h-3z"/>',
    door: '<path d="M6 20.500V8a6 6 0 0 1 12 0v12.500M3.500 20.500h17M14.500 13v.1"/>',
    snap: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M5.300 18.700 7 17M17 7l1.700-1.700"/>',
    warn: '<path d="M12 4 21 19.500H3z"/><path d="M12 10v4.500M12 17v.1"/>',
} as const;

export type EditorIcon = keyof typeof PATHS;

export function edIcon(id: EditorIcon, size = 18): string {
    return `<svg class="ed-ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[id]}</svg>`;
}

/** Icono de cada tipo de objeto en la lista y el inspector. */
export function kindIcon(kind: string, category = ''): EditorIcon {
    const byKind: Record<string, EditorIcon> = {
        house: 'house',
        lamp: 'lamp',
        log: 'plant',
        boulder: 'rock',
        barrel: 'crate',
        jar: 'crate',
        chest: 'chest',
        door: 'door',
        entrance: 'door',
        exit: 'door',
        enemy: 'monster',
        npc: 'person',
        spawn: 'monster',
    };
    const byCategory: Record<string, EditorIcon> = {
        props: 'crate',
        trees: 'tree',
        npcs: 'person',
        water: 'water',
        zones: 'zone',
        start: 'start',
        stones: 'stone',
        stations: 'station',
        enemies: 'monster',
    };
    return byKind[kind] ?? byCategory[category] ?? 'crate';
}
