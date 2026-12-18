// PN1-11 (creador, 2026-12-15): palabras clave de los diálogos, con color y en negrita,
// definidas en data/rpg/keywords.json; el texto se adapta a la clase del personaje.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { keywordPlain, keywordSegments, keywordTokens, parseKeywords, type KeywordClass } from '../../src/rpg/keywords';

const read = (f: string): any => JSON.parse(readFileSync(f, 'utf8'));
const table = parseKeywords(read('data/rpg/keywords.json'));
const classes = read('data/rpg/classes.json').classes as Record<
    string,
    { name: string; mainStat: string; resource: { id: string; name: string } }
>;
const clsOf = (id: string): KeywordClass => ({ resourceId: classes[id]!.resource.id, mainStat: classes[id]!.mainStat });

/** Textos de diálogo: los de misión que dice un PNJ y los nodos de conversación. */
const DIALOGUE_FIELDS = ['offerText', 'progressText', 'readyText', 'waitText', 'completeText'];
function dialogueTexts(): { where: string; text: string }[] {
    const out: { where: string; text: string }[] = [];
    for (const [id, q] of Object.entries(read('data/rpg/quests.json').quests as Record<string, any>))
        for (const f of DIALOGUE_FIELDS) if (typeof q[f] === 'string') out.push({ where: `${id}.${f}`, text: q[f] });
    const walk = (v: unknown, where: string): void => {
        if (typeof v === 'string') out.push({ where, text: v });
        else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
        else if (v && typeof v === 'object')
            for (const [k, x] of Object.entries(v)) if (!k.startsWith('_')) walk(x, `${where}.${k}`);
    };
    for (const [id, n] of Object.entries(read('data/rpg/npcs.json').npcs as Record<string, any>))
        walk(n.dialogue ?? null, `npcs.${id}.dialogue`);
    return out;
}

describe('PN1-11: palabras clave de los diálogos', () => {
    it('cada palabra clave coincide con el nombre de su fuente', () => {
        const chars = read('data/rpg/characteristics.json').characteristics as Record<string, { label: string }>;
        const statuses = read('data/rpg/statuses.json').statuses as Record<string, { name: string }>;
        const energy = read('data/rpg/energy.json') as { id: string; name: string };
        const resources = new Map(Object.values(classes).map((c) => [c.resource.id, c.resource.name]));
        for (const k of Object.values(table.keywords)) {
            const source =
                k.kind === 'resource'
                    ? resources.get(k.id)
                    : k.kind === 'characteristic'
                      ? chars[k.id]?.label
                      : k.kind === 'status'
                        ? statuses[k.id]?.name
                        : energy.id === k.id
                          ? energy.name
                          : undefined;
            expect(source, `${k.id}`).toBe(k.label);
        }
        // Cada recurso y cada característica principal de clase tiene su palabra.
        for (const [id, c] of Object.entries(classes)) {
            expect(table.keywords[c.resource.id], id).toBeDefined();
            expect(table.keywords[c.mainStat], id).toBeDefined();
        }
    });

    it('cada [[ficha]] de los diálogos existe en el JSON', () => {
        const known = new Set([...Object.keys(table.keywords), ...table.classTokens]);
        const bad = dialogueTexts().flatMap(({ where, text }) =>
            keywordTokens(text)
                .filter((t) => !known.has(t))
                .map((t) => `${where}: [[${t}]]`),
        );
        expect(bad).toEqual([]);
    });

    it('las fichas sólo van en textos de diálogo, que es donde se dibujan', () => {
        const quests = read('data/rpg/quests.json').quests as Record<string, any>;
        const bad: string[] = [];
        for (const [id, q] of Object.entries(quests))
            for (const [f, v] of Object.entries(q))
                if (!DIALOGUE_FIELDS.includes(f) && JSON.stringify(v).includes('[[')) bad.push(`${id}.${f}`);
        expect(bad).toEqual([]);
    });

    it('«Piedras desde el monte» le habla a cada clase de su propio recurso, en su color y en negrita', () => {
        const text = (read('data/rpg/quests.json').quests as Record<string, any>)['q_igu_duendes'].offerText as string;
        expect(text).toContain('[[resource]]');
        expect(text).not.toMatch(/correr/);
        const hunter = keywordSegments(text, table, clsOf('mangrove_hunter'));
        const kw = hunter.find((s) => 'keyword' in s)!;
        expect(kw.text).toBe('Puntería');
        expect('keyword' in kw && kw.keyword.color).toBe(table.keywords['aim']!.color);
        expect(keywordPlain(text, table, clsOf('mangrove_hunter'))).toMatch(/gasta Puntería/);
        expect(keywordPlain(text, table, clsOf('ember_vanguard'))).toMatch(/gasta Vigor/);
        expect(keywordPlain(text, table, clsOf('storm_weaver'))).toMatch(/gasta Maná/);
    });

    it('las fichas fijas y la característica principal; una ficha desconocida queda como texto', () => {
        expect(keywordPlain('Sube [[mainStat]] y vigila tu [[pulse]].', table, clsOf('storm_weaver'))).toBe(
            'Sube Calma y vigila tu Pulso.',
        );
        expect(keywordPlain('Ojo con [[nada]].', table, null)).toBe('Ojo con nada.');
        expect(keywordPlain('[[aim]]', table, null, (s) => (s === 'Puntería' ? 'Aim' : s))).toBe('Aim');
        expect(() => parseKeywords({ keywords: { x: { label: 'X', color: 'verde', kind: 'status' } } })).toThrow();
    });
});
