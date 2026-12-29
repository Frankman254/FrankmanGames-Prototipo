import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MENU_STYLES, THEMES } from '../../src/ui/menus/saveStore';

// UI-PUL-02 (creador, 2026-12-07): «veo que hay letras en negro cuando la interfaz es oscura y no
// se ve el contraste correctamente con el fondo». Ningún texto por debajo de 4,5:1 (WCAG AA) en
// ningún tema ni diseño de menú. Esta prueba lee las hojas en el orden en que las carga el juego,
// resuelve las variables de cada tema y mide cada pareja tinta/fondo que usan las ventanas.
// La auditoría del DOM real (10 temas × 3 diseños) está en work/claude-uipul02/.

const css = (f: string): string => readFileSync(`src/ui/styles/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
// Orden de `src/ui/menus/index.ts` (solo las hojas que definen variables de :root).
const SHEETS = ['menus.css', 'themes.css', 'options.css', 'ventanas.css'].map(css);
const ALL = SHEETS.join('\n');

type Rgb = [number, number, number];
const hex = (h: string): Rgb => {
    let s = h.replace('#', '');
    if (s.length === 3) s = [...s].map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as Rgb;
};
const lum = ([r, g, b]: Rgb): number => {
    const f = (c: number): number => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a: Rgb, b: Rgb): number => {
    const x = lum(a);
    const y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

function blocks(src: string): Array<{ sel: string[]; body: string }> {
    return [...src.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
        sel: m[1]!.split(',').map((s) => s.trim()),
        body: m[2]!,
    }));
}
function decls(body: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
    return out;
}

/** Variables de :root para un tema, en orden de cascada (especificidad igual o mayor gana después). */
function themeVars(theme: string): Record<string, string> {
    const appliesTo = (s: string): boolean =>
        s === ':root' ||
        s === ':root:root' ||
        s === ':root:root[data-theme]' ||
        s === `:root[data-theme='${theme}']` ||
        (theme === 'pergamino' && s === ':root:not([data-theme])');
    const spec = (s: string): number => (s === ':root' ? 0 : 1);
    const found: Array<{ spec: number; i: number; d: Record<string, string> }> = [];
    let i = 0;
    for (const sheet of SHEETS)
        for (const b of blocks(sheet)) {
            const hit = b.sel.filter(appliesTo);
            if (hit.length) found.push({ spec: Math.max(...hit.map(spec)), i: i++, d: decls(b.body) });
        }
    found.sort((a, b) => a.spec - b.spec || a.i - b.i);
    return Object.assign({}, ...found.map((f) => f.d));
}

function resolve(v: string, vars: Record<string, string>, depth = 0): Rgb {
    if (depth > 12) throw new Error(`variable circular: ${v}`);
    const t = v.trim();
    const ref = t.match(/^var\((--[\w-]+)(?:\s*,\s*(.+))?\)$/);
    if (ref) {
        const val = vars[ref[1]!] ?? ref[2];
        if (val === undefined) throw new Error(`sin valor: ${ref[1]}`);
        return resolve(val, vars, depth + 1);
    }
    const mix = t.match(/^color-mix\(in srgb,\s*(.+?)\s+(\d+)%\s*,\s*(.+)\)$/);
    if (mix) {
        const a = resolve(mix[1]!, vars, depth + 1);
        const b = resolve(mix[3]!, vars, depth + 1);
        const p = Number(mix[2]) / 100;
        return a.map((c, k) => c * p + b[k]! * (1 - p)) as Rgb;
    }
    if (/^#[0-9a-f]{3,6}$/i.test(t)) return hex(t);
    throw new Error(`color no reconocido: ${t}`);
}

const PAPERS = ['--paper-0', '--paper-1', '--paper-2', '--btn-0', '--btn-1', '--well'];
const INKS = ['--ink', '--ink-dim', '--ink-faint'];

describe('UI-PUL-02: contraste de los textos en todos los temas', () => {
    it('cubre los 10 temas y los 3 diseños de menú de Opciones', () => {
        expect(THEMES.length).toBe(10);
        expect([...MENU_STYLES]).toEqual(['clasico', 'tallado', 'limpio']);
    });

    for (const theme of THEMES) {
        it(`${theme}: tinta sobre papel, botones y huecos ≥ 4,5:1`, () => {
            const v = themeVars(theme);
            const bad: string[] = [];
            for (const ink of INKS)
                for (const bg of PAPERS) {
                    const r = ratio(resolve(`var(${ink})`, v), resolve(`var(${bg})`, v));
                    if (r < 4.5) bad.push(`${ink} sobre ${bg}: ${r.toFixed(2)}`);
                }
            for (const bg of ['--paper-0', '--paper-1']) {
                const r = ratio(resolve('var(--gold-hi)', v), resolve(`var(${bg})`, v));
                if (r < 4.5) bad.push(`--gold-hi sobre ${bg}: ${r.toFixed(2)}`);
            }
            expect(bad).toEqual([]);
        });

        it(`${theme}: título y cierre sobre la banda ≥ 4,5:1`, () => {
            const v = themeVars(theme);
            const ink = resolve('var(--band-ink)', v);
            const bands = [resolve('var(--band)', v)];
            // Temas cuya cabecera lleva degradado propio: se mide cada parada.
            const grad = ALL.match(new RegExp(`:root\\[data-theme='${theme}'\\] \\.panel-head\\s*\\{[^}]*\\}`));
            if (grad) for (const m of grad[0].matchAll(/#[0-9a-f]{6}/gi)) bands.push(hex(m[0]));
            for (const b of bands) expect(ratio(ink, b), `banda ${b.join(',')}`).toBeGreaterThanOrEqual(4.5);
        });

        it(`${theme}: botón principal legible sobre su degradado`, () => {
            const v = themeVars(theme);
            const ink = resolve('var(--btn-primary-ink, #2a1d08)', v);
            for (const bg of ['--gold', '--gold-hi'])
                expect(ratio(ink, resolve(`var(${bg})`, v)), bg).toBeGreaterThanOrEqual(4.5);
        });
    }

    it('lo que flota sobre el mundo (HUD, chat) lleva tinta clara sobre su fondo oscuro', () => {
        const hud = blocks(css('ventanas.css')).find(
            (b) => b.sel.join(', ').startsWith(':is(.chat, .hud-log-wrap') && b.body.includes('--muted'),
        );
        expect(hud).toBeDefined();
        const v = decls(hud!.body);
        for (const ink of ['--ink', '--ink-dim', '--muted', '--gold-hi'])
            for (const bg of ['--paper-0', '--paper-1', '--paper-2', '--well', '--btn-0'])
                expect(
                    ratio(resolve(`var(${ink})`, v), resolve(`var(${bg})`, v)),
                    `${ink}/${bg}`,
                ).toBeGreaterThanOrEqual(4.5);
    });

    it('ningún texto fijo claro u oscuro queda sobre un fondo que cambia con el tema', () => {
        const v = css('ventanas.css');
        const last = (sel: string): string => {
            const all = blocks(v).filter((b) => b.sel.includes(sel));
            return all.map((b) => b.body).join('\n');
        };
        // El cierre de la ventana usa la tinta de la banda, entera.
        expect(last('.panel-close')).toMatch(/color:\s*var\(--band-ink\)/);
        // Las monedas siguen al tema (antes, oro claro fijo sobre el pergamino claro).
        expect(last('.gold b')).toMatch(/color:\s*var\(--gold-hi\)/);
        // La tecla del hechizo va sobre su chapa negra fija: tinta clara fija.
        expect(last('.on-bar')).toMatch(/color:\s*#ffd777/);
        // Con el ratón encima o con el foco del teclado, el botón dorado conserva su tinta oscura.
        expect(css('buttonsMola.css')).toMatch(
            /\.btn\.primary:enabled:is\(:hover, :focus-visible\) \{\s*color: var\(--mola-primary-text\)/,
        );
        // El botón principal toma la tinta del tema.
        expect(last('.btn.primary')).toMatch(/color:\s*var\(--btn-primary-ink/);
    });
});
