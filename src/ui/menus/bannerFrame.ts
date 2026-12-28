// ROTULOS-01 (creador, 2026-12-27): el marco de los avisos grandes (zona, mazmorra, nivel, rango, misión y
// peligro). Aquí solo se arma el DOM; el dibujo y el movimiento están en `styles/rotulos.css`.
// MARCOS-01: el marco se elige en Opciones › Desarrollo; el texto y el emblema son los mismos en todos.
import { paletteColors, zonePattern } from '../../art/patterns';
import { bannerFrameOf, devVisual, isRelief, type BannerFrameId } from '../../render/devVisual';
import { beadArt, cloudArt, reliefArt } from './bannerArt';
import { h } from './dom';

export type BannerKind = 'zona' | 'segura' | 'mazmorra' | 'nivel' | 'rango' | 'hazana' | 'mision' | 'peligro';

/** Emblema de cada aviso, dibujado para este juego en una rejilla de 24 × 24. */
const EMBLEMS: Record<BannerKind, string> = {
    zona: '<path d="M2.5 19 9 8.5l3.2 5L14.6 10l6.9 9Z"/><circle cx="17" cy="6" r="2.1"/>',
    segura: '<path d="M12 3.5 21 11h-2.6v8.5h-4.2v-5.2H9.8v5.2H5.6V11H3Z"/>',
    mazmorra:
        '<path fill-rule="evenodd" d="M4 20.5V11a8 8 0 0 1 16 0v9.5Zm3-1.5h1.8v-9H7Zm4.1 0h1.8V7.2h-1.8Zm4.1 0H17v-9h-1.8Z"/>',
    nivel: '<path d="m12 3 7.5 7.5h-4.2V14H8.7v-3.5H4.5ZM8.7 16h6.6v1.9H8.7Zm0 3.2h6.6V21H8.7Z"/>',
    rango: '<path d="M12 2.5c1 5.3 3.2 7.5 8.5 8.5v2c-5.3 1-7.5 3.2-8.5 8.5-1-5.3-3.2-7.5-8.5-8.5v-2c5.3-1 7.5-3.2 8.5-8.5Z"/>',
    hazana: '<path d="m3 7 4.7 4L12 4.5 16.3 11 21 7l-1.8 9.5H4.8ZM5 18h14v2H5Z"/>',
    mision: '<path d="M9.7 18.8 3.5 12.5l2.3-2.3 3.9 4L18.2 5.5l2.3 2.3Z"/>',
    peligro: '<path d="M10.3 3h3.4l-.6 11.5h-2.2ZM12 16.7a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2Z"/>',
};

/** Color propio del aviso cuando la zona no trae el suyo. */
const ACCENTS: Record<BannerKind, string> = {
    zona: '#3fc4ae',
    segura: '#7fcf6a',
    mazmorra: '#a07bff',
    nivel: '#ffc941',
    rango: '#6db8ff',
    hazana: '#ff9d3c',
    mision: '#7fcf6a',
    peligro: '#ff4a38',
};

/**
 * Lo que destaca un color `#rrggbb` junto al oro del marco (0–1): cuenta lo vivo que es, y nada si es
 * amarillo, que se confundiría con el canto.
 */
function contrast(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    return r > b && g > 0.55 * r && r >= g ? 0 : chroma;
}

/** Color de la gema y del resplandor: el que más destaca de la paleta de la zona, o el del tipo de aviso. */
export function bannerAccent(kind: BannerKind, zoneId?: string): string {
    const zone = zoneId && kind !== 'mazmorra' ? zonePattern(zoneId) : null;
    if (!zone) return ACCENTS[kind];
    const best = [...paletteColors(zone.palette)].sort((a, b) => contrast(b) - contrast(a))[0];
    return best && contrast(best) > 0.35 ? best : ACCENTS[kind];
}

/** Tipo de aviso al entrar en un lugar. */
export function placeKind(e: { safe: boolean; dungeon?: boolean }): BannerKind {
    return e.dungeon ? 'mazmorra' : e.safe ? 'segura' : 'zona';
}

/** El marco completo, listo para colgar de `.levelup-banner` o de `.danger-flash`. */
export function bannerFrame(
    kind: BannerKind,
    text: string,
    sub: string,
    accent = ACCENTS[kind],
    style: Exclude<BannerFrameId, 'interfaz'> = bannerFrameOf(devVisual()),
): HTMLElement {
    const art = h('div.rot-art');
    if (style === 'nubes') art.innerHTML = cloudArt();
    else if (style === 'tembleque') art.innerHTML = beadArt();
    else if (isRelief(style)) art.innerHTML = reliefArt();
    const emblem = h('div.rot-emblem');
    emblem.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${EMBLEMS[kind]}</svg>`;
    const sparks = h('div.rot-sparks');
    // A los lados, para que no se crucen con el texto.
    for (const [i, x] of [2, 9, 17, 83, 91, 98].entries()) {
        const s = h('i');
        s.style.left = `${x}%`;
        s.style.animationDelay = `${0.35 + ((i * 5) % 7) * 0.16}s`;
        sparks.append(s);
    }
    const frame = h(
        isRelief(style) ? 'div.rotulo.relieve' : 'div.rotulo',
        { 'data-kind': kind, 'data-frame': style },
        art,
        h('div.rot-wing.left'),
        h('div.rot-wing.right'),
        h('div.rot-metal', null, h('div.rot-shine')),
        h('div.rot-plate'),
        h('div.rot-line'),
        sparks,
        h('div.rot-text', null, h('div.big', { text }), sub ? h('div.sub', { text: sub }) : null),
        emblem,
        h('div.rot-gem'),
    );
    frame.style.setProperty('--rot-accent', accent);
    return frame;
}
