// Tabla para comparar los rangos de un hechizo (creador, 2026-12-24: «quiero ver los efectos por
// nivel del hechizo»). Sale de `spellTooltip`, la misma ficha del ratón, rango a rango: las dos no
// pueden decir cosas distintas.
import type { ContentDb, SpellDef } from '../../rpg/contracts';
import { capitalize, spellTooltip, type TipLine } from './format';

export interface RankRow {
    /** Texto común a todos los rangos, sin las cifras que cambian. */
    label: string;
    /** Una cifra por rango; vacío si la línea es igual en todos. */
    cells: string[];
    color?: string;
}
export interface RankTable {
    facts: RankRow[];
    effects: RankRow[];
    crit: RankRow[];
}

/** «+12,5 %», «6–9», «3 m», «8 s». La unidad va con la cifra. */
const NUMBER = /[+−]?\d+(?:[.,]\d+)?(?:–\d+(?:[.,]\d+)?)?(?: %| m(?![a-záéíóú/])| s(?![a-záéíóú]))?/g;

/** Separa lo que cambia entre rangos de lo que no. Las líneas llegan en el mismo orden en todos. */
export function rankRow(texts: string[], color?: string): RankRow {
    const first = texts[0]!;
    const base: RankRow = { label: first.trim(), cells: [], ...(color ? { color } : {}) };
    if (texts.every((t) => t === first)) return base;
    const parts = texts.map((t) => t.match(NUMBER) ?? []);
    // Con distinta forma no hay columnas que alinear: cada rango enseña su texto.
    if (parts.some((p) => p.length !== parts[0]!.length) || parts[0]!.length === 0)
        return { ...base, label: '', cells: texts.map((t) => t.trim()) };
    const varies = parts[0]!.map((v, i) => parts.some((p) => p[i] !== v));
    let i = 0;
    const label = first
        .replace(NUMBER, (m) => (varies[i++] ? '…' : m))
        .trim()
        .replace(/^…\s*(de )?/, '')
        .replace(/: …(?= de )/, '') // «Coste: … de puntería» → «Coste de puntería»
        .replace(/\s*…$/, '');
    return {
        ...base,
        label: capitalize(label),
        cells: parts.map((p) => p.filter((_, k) => varies[k]).join(' · ')),
    };
}

export function rankTable(
    sp: SpellDef,
    content: ContentDb,
    resourceName: string,
    player: { level: number; classId: string },
    /** Daño y cura finales del jugador a cada rango. */
    power: (
        rank: number,
    ) => Pick<NonNullable<Parameters<typeof spellTooltip>[4]>, 'final' | 'heal' | 'pulse'> = () => ({}),
): RankTable {
    const tips = Array.from({ length: sp.maxRank }, (_, i) =>
        spellTooltip(sp, i + 1, content, resourceName, { ...player, known: true, ...power(i + 1) }),
    );
    const section = (lines: TipLine[], which: 0 | 1 | 2): { text: string; color?: string }[] => {
        let at = 0;
        const out: { text: string; color?: string }[] = [];
        for (const l of lines) {
            if (l.kind === 'section') at++;
            else if (at !== which) continue;
            else if (at === 0 && l.kind === 'fact') out.push({ text: `${l.label}: ${l.value}` });
            else if (at > 0 && l.kind === 'stat') out.push({ text: l.text, ...(l.color ? { color: l.color } : {}) });
        }
        return out;
    };
    const rows = (which: 0 | 1 | 2): RankRow[] => {
        const byRank = tips.map((t) => section(t, which));
        return byRank[0]!.map((l, i) => {
            const row = rankRow(
                byRank.map((r) => r[i]?.text ?? '—'),
                l.color,
            );
            return { ...row, label: row.label.replace(/:$/, '') };
        });
    };
    return { facts: rows(0), effects: rows(1), crit: rows(2) };
}
