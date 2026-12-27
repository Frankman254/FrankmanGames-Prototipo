// Las tarjetas de la izquierda: qué se puede poner en cada tipo de mapa, con su nombre y su familia.
import type { EditorDoc } from '../../editor/doc';
import { prefabRegistry } from '../../editor/prefabRegistry';
import { SUELO_NOMBRE, SUELOS, PIEZAS, piezaDe, type Suelo } from '../../world/ownMap';
import { kindIcon, type EditorIcon } from './editorIcons';
import type { Card, WorkspaceState } from './workspace';

interface Sorted extends Card {
    category: string;
}
export interface Shelf {
    categories: WorkspaceState['categories'];
    cards: Sorted[];
}

const FAMILIES: Array<[string, string, EditorIcon]> = [
    ['casas', 'Casas', 'house'],
    ['arboles', 'Árboles', 'tree'],
    ['plantas', 'Plantas', 'plant'],
    ['pasto', 'Pasto', 'grass'],
    ['rocas', 'Rocas', 'rock'],
    ['caminos', 'Caminos', 'fence'],
    ['utileria', 'Utilería', 'crate'],
    ['costa', 'Costa', 'boat'],
    ['navidad', 'Navidad', 'gift'],
    ['mazmorras', 'Mazmorra', 'wall'],
    ['cripta', 'Cripta', 'chest'],
    ['simbolos', 'Símbolos', 'symbol'],
];
const LIFE: WorkspaceState['categories'] = [
    { id: 'criaturas', label: 'Criaturas', icon: 'monster' },
    { id: 'personajes', label: 'Personajes', icon: 'person' },
];
const iconOf = (category: string): EditorIcon => FAMILIES.find((f) => f[0] === category)?.[2] ?? 'crate';

/** Icono de una pieza del catálogo, por su familia. */
export const pieceIcon = (id: string): EditorIcon => iconOf(piezaDe(id)?.category ?? '');

const meters = (w: number, d: number): string => {
    const n = (v: number): string => v.toFixed(1).replace('.0', '').replace('.', ',');
    return `${n(w)} × ${n(d)} m`;
};

export function ownShelf(
    enemies: ReadonlyArray<{ id: string; name: string; level: number }>,
    npcs: ReadonlyArray<{ id: string; name: string }>,
): Shelf {
    return {
        categories: [...FAMILIES.map(([id, label, icon]) => ({ id, label, icon })), ...LIFE],
        cards: [
            ...PIEZAS.map((p) => ({
                id: `pieza:${p.id}`,
                name: p.name,
                category: p.category,
                icon: iconOf(p.category),
                sub: meters(p.w, p.d),
                thumb: p.id,
            })),
            ...enemies.map((e) => ({
                id: `criatura:${e.id}`,
                name: e.name,
                category: 'criaturas',
                icon: 'monster' as const,
                sub: `Nivel ${e.level}`,
            })),
            ...npcs.map((n) => ({
                id: `personaje:${n.id}`,
                name: n.name,
                category: 'personajes',
                icon: 'person' as const,
            })),
        ],
    };
}

const PROP: Record<string, [string, string]> = {
    house: ['Casa', 'casas'],
    log: ['Tronco caído', 'plantas'],
    boulder: ['Peñasco', 'rocas'],
    lamp: ['Farola', 'utileria'],
};
const capital = (s: string): string => {
    const t = s.replaceAll('_', ' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
};

export function worldShelf(doc: EditorDoc): Shelf {
    const whole = new Map(
        PIEZAS.filter((p) => p.parts.length === 1 && !p.parts[0]!.node).map((p) => [p.parts[0]!.model, p]),
    );
    const blocks = new Map(
        PIEZAS.filter((p) => p.parts.length === 1 && p.parts[0]!.node).map((p) => [p.parts[0]!.node!, p]),
    );
    const cards = doc.palette().map((e): Sorted => {
        const [t, what = ''] = e.id.split(':');
        if (t === 'prop')
            return {
                id: e.id,
                name: PROP[what]?.[0] ?? capital(e.label),
                category: PROP[what]?.[1] ?? 'utileria',
                icon: kindIcon(what),
            };
        if (t === 'pasto')
            return { id: e.id, name: capital(e.label), category: 'pasto', icon: 'grass', thumb: blocks.get(what)?.id };
        if (t === 'model') {
            const p = whole.get(what);
            const category = p?.category ?? 'utileria';
            return {
                id: e.id,
                name: p?.name ?? capital(what),
                category,
                icon: iconOf(category),
                sub: p && meters(p.w, p.d),
                thumb: p?.id,
            };
        }
        if (t === 'plant') return { id: e.id, name: capital(e.label), category: 'arboles', icon: 'tree' };
        if (t === 'npc') return { id: e.id, name: 'Personaje nuevo', category: 'zonas', icon: 'person' };
        if (t === 'pond') return { id: e.id, name: 'Estanque', category: 'zonas', icon: 'water' };
        return { id: e.id, name: capital(e.label), category: 'zonas', icon: 'zone' };
    });
    const used = new Set(cards.map((c) => c.category));
    return {
        categories: [
            ...FAMILIES.filter((f) => used.has(f[0])).map(([id, label, icon]) => ({ id, label, icon })),
            { id: 'zonas', label: 'Zonas', icon: 'zone' },
        ],
        cards,
    };
}

export function dungeonShelf(): Shelf {
    const icons: Record<string, EditorIcon> = {
        Contenedores: 'chest',
        Estructural: 'wall',
        Iluminación: 'lamp',
        Juego: 'monster',
        Decoración: 'crate',
        Navegación: 'door',
    };
    return {
        categories: prefabRegistry.getCategories().map((c) => ({ id: c, label: c, icon: icons[c] ?? 'crate' })),
        cards: prefabRegistry
            .getAll()
            .map((e) => ({ id: e.kind, name: e.name, category: e.category, icon: kindIcon(e.kind) })),
    };
}

/** Las de la familia abierta o, si se busca, las de todas. */
export function filterCards(shelf: Shelf, category: string, query: string): Card[] {
    const plain = (s: string): string =>
        s
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
    const q = plain(query.trim());
    return shelf.cards.filter((c) => (q ? plain(`${c.name} ${c.id}`).includes(q) : c.category === category));
}

export const SUELO_COLOR: Record<Suelo, string> = {
    pasto: '#5f8a3a',
    tierra: '#85694a',
    arena: '#d1bd8f',
    nieve: '#e8ecef',
    losa: '#8f8a80',
    agua: '#2f7f94',
};
export const GROUNDS = SUELOS.map((s) => ({ id: s as string, label: SUELO_NOMBRE[s], color: SUELO_COLOR[s] }));
export const PASSES = [
    { id: 'block', label: 'No se pisa', color: '#c4483a' },
    { id: 'clear', label: 'Se pisa', color: '#5c9c4a' },
    { id: 'erase', label: 'Quitar pintura', color: '#7a6f66' },
];
