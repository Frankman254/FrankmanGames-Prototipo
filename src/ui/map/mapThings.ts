// MAPA-02 (creador, 2026-12-27): «si pasamos el mouse encima ver informaciones de los lugares e
// iconos». Qué hay bajo el ratón en los mapas y qué dice su tarjeta. Puro: sin DOM.
import { tr, trf } from '../../i18n';
import type { NpcMarkerState } from '../../rpg/contracts';
import type { TipLine } from '../menus/format';
import type { Vec } from './mapLogic';

/** Algo del mapa del que se puede enseñar una tarjeta. */
export interface MapThing extends Vec {
    /** Tipo de marcador (`MarkerKind`), 'zone' o una pieza de mazmorra ('down', 'up', 'return', 'chest'). */
    kind: string;
    name?: string | undefined;
    /** Oficio de un personaje, o la franja de niveles de una zona. */
    title?: string | undefined;
    level?: number | undefined;
    marker?: NpcMarkerState | null | undefined;
    known?: boolean | undefined;
    opened?: boolean | undefined;
    /** Datos propios del lugar (niveles y pisos de una mazmorra). */
    detail?: string | undefined;
    /** Aviso propio del lugar (de dónde sale su llave). */
    note?: string | undefined;
}

/** Dónde se dibujó algo, en píxeles, y hasta dónde lo «toca» el ratón. */
export interface ThingSpot {
    x: number;
    y: number;
    r: number;
    thing: MapThing;
}

interface KindText {
    label: string;
    use?: string;
}

/** Nombre de cada tipo y para qué sirve. */
export const KIND_TEXT: Readonly<Record<string, KindText>> = {
    npc: { label: 'Personaje', use: 'Acércate para hablar.' },
    merchant: { label: 'Mercader', use: 'Compra y vende.' },
    enemy: { label: 'Monstruo' },
    boss: { label: 'Jefe' },
    loot: { label: 'Botín', use: 'Acércate para recogerlo.' },
    stone: { label: 'Piedra de viaje' },
    flag: { label: 'Bandera tuya' },
    quest: { label: 'Misión que sigues' },
    bank: { label: 'Banco', use: 'Guarda tu dinero y tus cosas.' },
    house: { label: 'Edificio' },
    church: { label: 'Iglesia' },
    castle: { label: 'Castillo' },
    dungeon: { label: 'Mazmorra' },
    dock: { label: 'Muelle' },
    workshop: { label: 'Taller' },
    fishery: { label: 'Taller' },
    boat: { label: 'Lancha' },
    down: { label: 'Escalera de bajada', use: 'Lleva al piso siguiente.' },
    up: { label: 'Escalera de subida', use: 'Lleva al piso anterior.' },
    return: { label: 'Hilo de retorno' },
    chest: { label: 'Cofre cerrado', use: 'Acércate para abrirlo.' },
    chestOpened: { label: 'Cofre abierto' },
    hito: { label: 'Lugar descubierto' },
    zone: { label: 'Zona' },
};

const MARKER_TEXT: Readonly<Record<NpcMarkerState, string>> = {
    available: 'Tiene una misión para ti.',
    ready: 'Espera que le entregues una misión.',
    active: 'Tienes una misión suya en curso.',
};

/** Rumbo en palabras desde `from` hasta `to` (norte = +y). */
export function compassWord(from: Vec, to: Vec): string {
    const words = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
    const turn = Math.atan2(to.x - from.x, to.y - from.y) / (Math.PI / 4);
    return words[(Math.round(turn) + 8) % 8]!;
}

/** «A 34 m al norte»; null si ya se está ahí. */
export function distanceText(from: Vec, to: Vec): string | null {
    const m = Math.round(Math.hypot(to.x - from.x, to.y - from.y));
    if (m < 2) return null;
    return trf('A {metros} m al {rumbo}', { metros: m, rumbo: tr(compassWord(from, to)) });
}

/** Lo que hay bajo el ratón, de más cerca a más lejos. */
export function thingsUnder(spots: readonly ThingSpot[], at: Vec): MapThing[] {
    return spots
        .map((s) => ({ thing: s.thing, d: Math.hypot(s.x - at.x, s.y - at.y), r: s.r }))
        .filter((s) => s.d <= s.r)
        .sort((a, b) => a.d - b.d)
        .map((s) => s.thing);
}

export interface CardContext {
    player: Vec;
    /** Coordenadas de mapa del punto, si el mapa las tiene. */
    coords?: ((x: number, y: number) => [number, number]) | undefined;
    /** Zona donde está, con su franja. */
    zone?: { name: string; band: string } | null | undefined;
    /** Qué hace el clic en ese mapa. */
    hint?: string | undefined;
}

/** Cuántos vecinos se nombran en «También aquí». */
const ALSO_MAX = 4;

function nameOf(t: MapThing): string {
    return tr(t.name || (KIND_TEXT[t.kind]?.label ?? t.kind));
}

/** Líneas de la tarjeta de lo que hay bajo el ratón (`under[0]` es lo más cercano). */
export function thingCard(under: readonly MapThing[], ctx: CardContext): TipLine[] | null {
    const t = under[0];
    if (!t) return null;
    const kind = KIND_TEXT[t.kind];
    const name = nameOf(t);
    const out: TipLine[] = [{ kind: 'title', text: name, rarity: 'common' }];
    const label = t.kind === 'chest' && t.opened ? 'Cofre abierto' : (kind?.label ?? '');
    const sub = [label, t.title ?? '', t.level !== undefined ? `nivel ${t.level}` : '']
        .filter(Boolean)
        .map((s) => tr(s))
        .filter((s) => s !== name)
        .join(' · ');
    if (sub) out.push({ kind: 'sub', text: sub });
    if (t.detail) out.push({ kind: 'text', text: t.detail });
    if (t.kind === 'stone')
        out.push({
            kind: 'text',
            text: tr(
                t.known
                    ? 'Ya la conoces: puedes viajar aquí desde otra piedra.'
                    : 'Aún no la conoces: acércate y tócala para poder viajar aquí.',
            ),
        });
    else if (kind?.use && !(t.kind === 'chest' && t.opened)) out.push({ kind: 'text', text: tr(kind.use) });
    if (t.marker) out.push({ kind: 'text', text: tr(MARKER_TEXT[t.marker]), color: 'var(--gold-hi)' });
    if (t.note) out.push({ kind: 'text', text: t.note });
    const where = [
        ctx.zone && ctx.zone.name !== t.name ? `${tr(ctx.zone.name)} (${tr(ctx.zone.band)})` : '',
        ctx.coords ? `[${ctx.coords(t.x, t.y).join(', ')}]` : '',
        distanceText(ctx.player, t) ?? '',
    ].filter(Boolean);
    if (where.length) out.push({ kind: 'sub', text: where.join(' · ') });
    const others = [...new Set(under.slice(1).map(nameOf))].filter((n) => n !== name);
    if (others.length) {
        const list = others.slice(0, ALSO_MAX).join(', ') + (others.length > ALSO_MAX ? '…' : '');
        out.push({ kind: 'sub', text: trf('También aquí: {lista}', { lista: list }) });
    }
    if (ctx.hint) out.push({ kind: 'hint', text: tr(ctx.hint) });
    return out;
}

/** Los iconos crecen un poco al acercarse y menguan poco al alejarse: nunca se quedan en un punto. */
export function iconScale(zoom: number): number {
    return Math.min(1.5, Math.max(0.85, Math.pow(Math.max(zoom, 0.01), 0.3)));
}
