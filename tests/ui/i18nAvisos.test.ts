// REVISION-09: los avisos que nacen en las reglas (src/rpg, src/sim y src/scenes) también se leen
// en inglés. `scripts/i18nUi.mjs` solo mira src/ui y main.ts, así que estos se le escapaban.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage, tr } from '../../src/i18n';

const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
    );

/** Avisos fijos: `fail('…')` con un solo argumento y mensajes del personaje. */
function avisos(): string[] {
    const out = new Set<string>();
    for (const f of ['src/rpg', 'src/sim', 'src/scenes'].flatMap(files)) {
        const src = readFileSync(f, 'utf8');
        for (const re of [/\bfail\(\s*'([^']+)',?\s*\)/g, /type: 'message',\s*text: '([^']+)'/g])
            for (const m of src.matchAll(re)) out.add(m[1]!);
    }
    return [...out].sort();
}

describe('avisos de las reglas en inglés', () => {
    afterEach(() => setLanguage('es'));

    it('todo aviso fijo tiene su traducción', () => {
        const todos = avisos();
        expect(todos.length).toBeGreaterThan(40);
        setLanguage('en');
        expect(todos.filter((t) => tr(t) === t)).toEqual([]);
    });

    it('los avisos con números y nombres también', () => {
        setLanguage('en');
        const casos = [
            'Hacen falta 3 puntos',
            'Minero sube a nivel 4',
            'Aprendes Ráfaga',
            'Ráfaga sube a rango 2',
            'Requiere nivel 12',
            'Necesitas Minero 5',
            'Ve a: Yunque',
            'Te falta Mineral',
            'Ya tienes el pulso lleno',
            'Recuperas el pulso: se acabó «Sin pulso»',
        ];
        expect(casos.filter((t) => tr(t) === t)).toEqual([]);
        expect(tr('Sin pulso: Estás muerto: busca un Alzador para revivir.')).toBe(
            'No pulse: You are dead: find a Raiser to come back.',
        );
    });
});
