import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import en from '../../data/i18n/en.json';
import { language, LANGUAGE_NAMES, LANGUAGES, setLanguage, tr, trf } from '../../src/i18n';

afterEach(() => setLanguage('es'));

describe('textos con datos dentro', () => {
    it('rellena los marcadores, también con cero y repetidos', () => {
        expect(trf('Nivel {n}', { n: 3 })).toBe('Nivel 3');
        expect(trf('Nivel {n}', { n: 0 })).toBe('Nivel 0');
        expect(trf('{x}+{x}', { x: 'a' })).toBe('a+a');
    });

    it('lo que falta queda visible y los valores son texto literal', () => {
        expect(trf('Hola {nombre}')).toBe('Hola {nombre}');
        expect(trf('{toString}')).toBe('{toString}');
        expect(trf('Oro: {v}', { v: '$& $1' })).toBe('Oro: $& $1');
        expect(trf('{a} {b}', { a: '{b}', b: 'x' })).toBe('{b} x');
    });

    it('traduce la plantilla antes de rellenarla', () => {
        setLanguage('en');
        expect(trf('Nueva partida')).toBe('New game');
        expect(trf('Sin traducir {n}', { n: 1 })).toBe('Sin traducir 1');
        expect(tr('Mapa (M)')).toBe('Map (M)');
        expect(trf('Hechizo {slot}: {spell}; tecla {key}', { slot: 1, spell: 'Embestida', key: 'Q' })).toBe(
            'Spell 1: Charge; key Q',
        );
        expect(trf('Poción rápida: {name}; tecla {key}', { name: 'Tónico de recurso', key: 2 })).toBe(
            'Quick potion: Resource tonic; key 2',
        );
        expect(trf('Objeto {slot}: {item}; tecla {key}', { slot: 3, item: 'Poción de vida menor', key: 3 })).toBe(
            'Item 3: Minor health potion; key 3',
        );
    });
});

function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) return f === 'fake' ? [] : sources(p);
        return p.endsWith('.ts') ? [p] : [];
    });
}

/** Textos fijos que la interfaz pasa por `h()`. */
function fixedUiStrings(): string[] {
    const found = new Set<string>();
    const patterns = [
        /\btext: '([^'\n]+)'/g,
        /\bbutton\('([^'\n]+)'/g,
        /\bsuper\(ctx, '([^'\n]+)'/g,
        /\b(?:select|check|range)\('([^'\n]+)'/g,
    ];
    for (const file of sources('src/ui/menus')) {
        const src = readFileSync(file, 'utf8');
        for (const p of patterns)
            for (const m of src.matchAll(p)) if (/[a-zA-Záéíóúñ]{2}/.test(m[1]!)) found.add(m[1]!);
    }
    return [...found];
}

describe('idiomas', () => {
    it('en español el texto no cambia', () => {
        expect(tr('Nueva partida')).toBe('Nueva partida');
    });

    it('cambia de idioma y lo que no está en la tabla se ve en español', () => {
        expect(setLanguage('en')).toBe(true);
        expect(setLanguage('en')).toBe(false);
        expect(language()).toBe('en');
        expect(tr('Nueva partida')).toBe('New game');
        expect(tr('Algo sin traducir')).toBe('Algo sin traducir');
    });

    it('traduce las etiquetas dinámicas del HUD y los mapas', () => {
        setLanguage('en');
        expect(tr('Pulso: 100 / 100')).toBe('Pulse: 100 / 100');
        expect(tr('Piso 4')).toBe('Floor 4');
        expect(tr('Explorado: 4 %')).toBe('Explored: 4 %');
        expect(tr('Apagado')).toBe('Off');
        expect(tr('1 casilla')).toBe('1 tile');
        expect(tr('4 casillas')).toBe('4 tiles');
        expect(tr('13 pilas visibles · 0 seleccionadas')).toBe('13 visible stacks · 0 selected');
        expect(tr('conjunto · ver y probar el set')).toBe('set · view and try the set');
        expect(tr('catálogo · objetos e iconos')).toBe('catalog · items and icons');
        expect(tr('Regiones: 2 / 13')).toBe('Regions: 2 / 13');
        expect(tr('Reiniciar puntos')).toBe('Reset points');
        expect(tr('Reiniciar puntos (3)')).toBe('Reset points (3)');
        expect(tr('15 de Vigor · recarga 5 s')).toBe('15 Vigor · cooldown 5 s');
        expect(tr('3 de Maná')).toBe('3 Mana');
        expect(tr('3 de Puntería')).toBe('3 Aim');
        expect(tr('Fuego 8')).toBe('Fire 8');
        expect(tr('Fuego +10 %')).toBe('Fire +10 %');
        expect(tr('Cuesta 1 punto de capital por unidad')).toBe('Costs 1 capital point per unit');
        expect(
            tr(
                'Fuerza: 1 punto de capital por unidad · Daño de tierra y capacidad de carga. Gastar hasta 1 de capital (≈ 1 unidad)',
            ),
        ).toBe(
            'Strength: 1 capital point per unit · Earth damage and carry capacity. Spend up to 1 capital (≈ 1 unit)',
        );
        expect(
            tr(
                'Girar: Clic derecho y arrastrar, rueda pulsada, mantener X y mover el cursor, o , / .. Zoom: rueda o pellizco.',
            ),
        ).toBe(
            'Rotate: drag with Right click, press the wheel, hold X and move the cursor, or use , / .. Zoom: wheel or pinch.',
        );
        expect(tr('Tu personaje (arrastra para girarlo)')).toBe('Your character (drag to rotate it)');
        expect(tr('Vivo')).toBe('Vivid');
        expect(tr('Cálido')).toBe('Warm');
        expect(tr('Zona segura')).toBe('Safe zone');
        expect(tr(' · sin explorar')).toBe(' · unexplored');
        expect(tr('FrankmanGames')).toBe('FrankmanGames');
    });

    it('cada idioma tiene nombre', () => {
        for (const l of LANGUAGES) expect(LANGUAGE_NAMES[l]).toBeTruthy();
    });

    it('la tabla no tiene traducciones vacías', () => {
        for (const [k, v] of Object.entries(en)) expect(v.trim(), k).not.toBe('');
    });

    it('el inglés cubre casi toda la interfaz fija', () => {
        const table: Record<string, string> = en;
        const all = fixedUiStrings();
        const missing = all.filter((s) => !table[s] && s !== 'FrankmanGames');
        expect(all.length).toBeGreaterThan(100);
        expect(missing.length / all.length, `sin traducir: ${missing.join(' | ')}`).toBeLessThan(0.05);
    });
});
