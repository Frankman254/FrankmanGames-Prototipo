// PN1-11: palabras clave de los diálogos (data/rpg/keywords.json). Un texto lleva
// [[id]] y se dibuja con la etiqueta y el color de esa palabra, en negrita.
// [[resource]] y [[mainStat]] dependen de la clase del personaje: el Cazador oye
// «Puntería» donde la Vanguardia oye «Vigor». Puro: sin DOM.

export type KeywordKind = 'resource' | 'energy' | 'characteristic' | 'status';

export interface KeywordDef {
    id: string;
    label: string;
    color: string;
    kind: KeywordKind;
}

export interface KeywordTable {
    keywords: Readonly<Record<string, KeywordDef>>;
    /** Fichas que se resuelven con la clase: `resource` y `mainStat`. */
    classTokens: readonly string[];
}

/** Lo que hace falta de la clase para resolver [[resource]] y [[mainStat]]. */
export interface KeywordClass {
    resourceId: string;
    mainStat: string;
}

export type KeywordSegment = { text: string } | { text: string; keyword: KeywordDef };

const TOKEN = /\[\[([A-Za-z_][A-Za-z0-9_]*)\]\]/g;
const KINDS: readonly KeywordKind[] = ['resource', 'energy', 'characteristic', 'status'];

export function parseKeywords(raw: unknown): KeywordTable {
    const o = raw as { keywords?: unknown; classTokens?: unknown };
    if (!o || typeof o !== 'object' || !o.keywords || typeof o.keywords !== 'object')
        throw new Error('keywords.json: falta «keywords»');
    const keywords: Record<string, KeywordDef> = {};
    for (const [id, v] of Object.entries(o.keywords as Record<string, unknown>)) {
        const e = v as { label?: unknown; color?: unknown; kind?: unknown };
        if (typeof e.label !== 'string' || !e.label) throw new Error(`keywords.json: ${id} sin «label»`);
        if (typeof e.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(e.color))
            throw new Error(`keywords.json: ${id} con «color» inválido`);
        if (!KINDS.includes(e.kind as KeywordKind)) throw new Error(`keywords.json: ${id} con «kind» inválido`);
        keywords[id] = { id, label: e.label, color: e.color, kind: e.kind as KeywordKind };
    }
    const classTokens = Array.isArray(o.classTokens) ? o.classTokens.filter((x): x is string => typeof x === 'string') : [];
    return { keywords, classTokens };
}

/** Ids de las fichas [[…]] de un texto, en orden. */
export function keywordTokens(text: string): string[] {
    return [...text.matchAll(TOKEN)].map((m) => m[1]!);
}

/** La palabra de una ficha, resolviendo las que dependen de la clase. Null si no existe. */
export function resolveKeyword(table: KeywordTable, token: string, cls: KeywordClass | null): KeywordDef | null {
    let id = token;
    if (token === 'resource') id = cls?.resourceId ?? 'vigor';
    else if (token === 'mainStat') id = cls?.mainStat ?? 'strength';
    return table.keywords[id] ?? null;
}

/**
 * Parte un texto en trozos llanos y palabras clave. `label` traduce la etiqueta
 * (la UI pasa `tr`). Una ficha desconocida queda como texto, sin corchetes.
 */
export function keywordSegments(
    text: string,
    table: KeywordTable,
    cls: KeywordClass | null,
    label: (s: string) => string = (s) => s,
): KeywordSegment[] {
    const out: KeywordSegment[] = [];
    let at = 0;
    for (const m of text.matchAll(TOKEN)) {
        if (m.index > at) out.push({ text: text.slice(at, m.index) });
        const k = resolveKeyword(table, m[1]!, cls);
        out.push(k ? { text: label(k.label), keyword: k } : { text: m[1]! });
        at = m.index + m[0].length;
    }
    if (at < text.length) out.push({ text: text.slice(at) });
    return out;
}

/** El texto sin marcas, para el chat o un aviso. */
export function keywordPlain(
    text: string,
    table: KeywordTable,
    cls: KeywordClass | null,
    label: (s: string) => string = (s) => s,
): string {
    return keywordSegments(text, table, cls, label)
        .map((s) => s.text)
        .join('');
}
