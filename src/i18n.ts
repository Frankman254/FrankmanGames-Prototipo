// Idiomas de la interfaz. El español es el texto de origen y la clave: cada idioma
// es una tabla «español → traducción» en `data/i18n/`, y lo que no esté en la tabla
// se muestra en español. Añadir un idioma es añadir su archivo y su nombre aquí.
// `h()` traduce al crear cada elemento. F07: también el contenido de `data/`
// (`en.content.json`, que una prueba exige completo) y los textos compuestos con « · »
// («Cripta de la Tulivieja · piso 5», «Sato Cimarrón · niv. 4»), parte a parte.
import en from '../data/i18n/en.json';
import enContent from '../data/i18n/en.content.json';
import enUi from '../data/i18n/en.ui.json';

export const LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANGUAGE_NAMES: Record<Language, string> = { es: 'Español', en: 'English' };

const withoutNotes = (t: Readonly<Record<string, string>>): Record<string, string> =>
    Object.fromEntries(Object.entries(t).filter(([k]) => !k.startsWith('_')));

const TABLES: Record<Language, Readonly<Record<string, string>>> = {
    es: {},
    en: { ...withoutNotes(enContent), ...withoutNotes(enUi), ...withoutNotes(en) },
};

/** Trozos con número dentro: «niv. 4», «nivel 12», «piso 5», «ranura 2». */
const PATTERNS: Record<Language, readonly [RegExp, string][]> = {
    es: [],
    en: [
        [/^Daño ([\d.,]+)–([\d.,]+) de (tierra|fuego|aire|agua|hielo|rayo)$/, 'Damage $1–$2 of $3'],
        [/^([\d.,]+) golpes\/s$/, '$1 hits/s'],
        [/^alcance ([\d.,]+) m$/, 'range $1 m'],
        [/^1 briznas$/, '1 wisp'],
        [/^([\d.,]+) briznas$/, '$1 wisps'],
        [/^([\d.,]+) en esta pila$/, '$1 in this stack'],
        [/^Requiere nivel (\d+)$/, 'Requires level $1'],
        [
            /^Se aprende a cualquier nivel; va a la barra desde el nivel (\d+)$/,
            'Can be learned at any level; it goes on the bar starting at level $1',
        ],
        [/^Enseña «(.+)» \(o sube su rango\)$/, 'Teaches «$1» (or improves its rank)'],
        [/^Valor de venta: 1 monedas \(×(\d+)\)$/, 'Sale value: 1 coin (×$1)'],
        [/^Valor de venta: ([\d.,]+) monedas \(×(\d+)\)$/, 'Sale value: $1 coins (×$2)'],
        [/^Valor de venta: 1 monedas$/, 'Sale value: 1 coin'],
        [/^Valor de venta: ([\d.,]+) monedas$/, 'Sale value: $1 coins'],
        [/^\((\d+) piezas\)$/, '($1 pieces)'],
        [/^Daño de (tierra|fuego|aire|agua|hielo|rayo)$/, '$1 damage'],
        [/^Resistencia a (tierra|fuego|aire|agua|hielo|rayo)$/, '$1 resistance'],
        [/^(.+): ([\d.,]+) → ([\d.,]+)$/, '$1: $2 → $3'],
        [/^(\d+) piezas$/, '$1 pieces'],
        [/^niv\. (.+)$/, 'lv. $1'],
        [/^Nivel (\d+)–(\d+)$/, 'Level $1–$2'],
        [/^nivel (\d+)$/, 'level $1'],
        [/^Piso (\d+|\?)$/, 'Floor $1'],
        [/^Mapa \((.+)\)$/, 'Map ($1)'],
        [/^piso (\d+)$/, 'floor $1'],
        [/^1 casilla$/, '1 tile'],
        [/^(\d+) casillas$/, '$1 tiles'],
        [/^1 pila visible$/, '1 visible stack'],
        [/^(\d+) pilas visibles$/, '$1 visible stacks'],
        [/^1 seleccionada$/, '1 selected'],
        [/^(\d+) seleccionadas$/, '$1 selected'],
        [/^ranura (\d+)$/, 'slot $1'],
        [/^Explorado: (\d+) %$/, 'Explored: $1 %'],
        [/^Regiones: (\d+) \/ (\d+)$/, 'Regions: $1 / $2'],
        [/^Reiniciar puntos \((\d+)\)$/, 'Reset points ($1)'],
        [/^Cuesta (\d+) punto de capital por unidad$/, 'Costs $1 capital point per unit'],
        [/^Cuesta (\d+) puntos de capital por unidad$/, 'Costs $1 capital points per unit'],
        [/^(.+): (\d+) punto de capital por unidad$/, '$1: $2 capital point per unit'],
        [/^(.+): (\d+) puntos de capital por unidad$/, '$1: $2 capital points per unit'],
        [/^(.+)\. Gastar hasta (\d+) de capital \(≈ (\d+) unidad\)$/, '$1. Spend up to $2 capital (≈ $3 unit)'],
        [/^(.+)\. Gastar hasta (\d+) de capital \(≈ (\d+) unidades\)$/, '$1. Spend up to $2 capital (≈ $3 units)'],
        [
            /^Gastar todo el capital \((\d+)\) en (.+): (\d+) punto por unidad$/,
            'Spend all capital ($1) on $2: $3 point per unit',
        ],
        [
            /^Gastar todo el capital \((\d+)\) en (.+): (\d+) puntos por unidad$/,
            'Spend all capital ($1) on $2: $3 points per unit',
        ],
        [
            /^Girar: (.+) y arrastrar, rueda pulsada, mantener (.+) y mover el cursor, o (.+) \/ (.+)\. Zoom: rueda o pellizco\.$/,
            'Rotate: drag with $1, press the wheel, hold $2 and move the cursor, or use $3 / $4. Zoom: wheel or pinch.',
        ],
        [/^([Ff]uego|[Tt]ierra|[Aa]ire|[Aa]gua|[Hh]ielo|[Rr]ayo) \+(\d+) %$/, '$1 +$2 %'],
        [/^([Ff]uego|[Tt]ierra|[Aa]ire|[Aa]gua|[Hh]ielo|[Rr]ayo) (\d+)$/, '$1 $2'],
        [/^recarga (\d+) s$/, 'cooldown $1 s'],
        [/^(\d+) de (Vigor|Maná|Puntería)$/, '$1 $2'],
        [/^(.+) \(niv\. (\d+)\)$/, '$1 (lv. $2)'],
        [/^nv\. (.+)$/, 'lv. $1'],
        [/^(.+) XP para el nivel (\d+)$/, '$1 XP to level $2'],
        [/^(.+) \((\d+\/\d+)\)$/, '$1 ($2)'],
        [/^\((\d+)\) (.+)$/, '($1) $2'],
        [/^([+−-][\d.,]+ ?%?) (.+)$/, '$1 $2'],
        [/^da (.+)$/, 'gives $1'],
        [/^([^\p{L}\p{N}\s]+) (.+)$/u, '$1 $2'],
        [/^Entras en: (.+)$/, 'Entering: $1'],
        [/^(\d+) monedas$/, '$1 coins'],
        [/^(\d+) pilas$/, '$1 stacks'],
        [/^(\d+) de (\d+) pilas$/, '$1 of $2 stacks'],
        [/^Peso: (\S+) \/ (\S+) (.+)$/, 'Weight: $1 / $2 $3'],
        [/^Peso: (\S+) \/ (\S+)$/, 'Weight: $1 / $2'],
        [/^Por (.+)$/, 'By $1'],
        [/^Derrotado: (.+)$/, 'Defeated: $1'],
        [/^(.+) prepara (.+)$/, '$1 readies $2'],
        [/^¡Nivel (\d+)!$/, 'Level $1!'],
        [/^Pulso: (.+)$/, 'Pulse: $1'],
        [/^Quick potion: (.+); key (.+)$/, 'Quick potion: $1; key $2'],
        [/^Spell (\d+): (.+); key (.+)$/, 'Spell $1: $2; key $3'],
        [/^Item (\d+): (.+); key (.+)$/, 'Item $1: $2; key $3'],
        [/^Entregar: (.+)$/, 'Turn in: $1'],
        [/^Sobre «(.+)»…$/, 'About «$1»…'],
    ],
};

const CONTENT_VALUE_FIELDS: Readonly<Record<string, string>> = {
    'Hechizo {slot}: {spell}; tecla {key}': 'spell',
    'Objeto {slot}: {item}; tecla {key}': 'item',
    'Poción rápida: {name}; tecla {key}': 'name',
};

let current: Language = 'es';
const composed = new Map<string, string>();

/** Devuelve true si cambió. */
export function setLanguage(language: Language): boolean {
    if (language === current) return false;
    current = language;
    composed.clear();
    return true;
}

export function language(): Language {
    return current;
}

/** Un trozo: la tabla, o uno de los patrones con número (con su nombre traducido). */
function piece(text: string): string {
    const direct = TABLES[current][text];
    if (direct !== undefined) return direct;
    for (const [re, out] of PATTERNS[current]) {
        const m = re.exec(text);
        if (m) return out.replace(/\$(\d)/g, (_, i: string) => piece(m[Number(i)]!));
    }
    // Listas («+5 Agilidad, +3 % Probabilidad de crítico»): elemento a elemento.
    if (text.includes(', ')) {
        const parts = text.split(', ');
        const done = parts.map(piece);
        if (done.some((p, i) => p !== parts[i])) return done.join(', ');
    }
    return text;
}

/** Texto en el idioma actual; si no hay traducción, tal cual. */
export function tr(text: string): string {
    if (current === 'es') return text;
    const direct = TABLES[current][text];
    if (direct !== undefined) return direct;
    let out = composed.get(text);
    if (out === undefined) {
        out = text.includes(' · ') ? text.split(' · ').map(piece).join(' · ') : piece(text);
        if (composed.size > 5000) composed.clear();
        composed.set(text, out);
    }
    return out;
}

/** Traduce y reemplaza marcadores {name} con valores de vars. */
export function trf(template: string, vars: Readonly<Record<string, string | number>> = {}): string {
    const translated = tr(template);
    const field = current === 'en' ? CONTENT_VALUE_FIELDS[template] : undefined;
    const value = field ? vars[field] : undefined;
    const values = field && typeof value === 'string' ? { ...vars, [field]: tr(value) } : vars;
    return translated.replace(/\{([^\}]*)\}/g, (match, name) => {
        if (Object.prototype.hasOwnProperty.call(values, name)) {
            return String(values[name]);
        }
        return match;
    });
}

/** Para las pruebas: ¿tiene este texto su traducción directa en ese idioma? */
export function hasTranslation(language: Language, text: string): boolean {
    return language === 'es' || TABLES[language][text] !== undefined;
}

/** Número con separador de miles según el idioma: 1.400.000 o 1,400,000. */
export function grouped(n: number): string {
    return Math.round(n).toLocaleString(current === 'en' ? 'en-US' : 'es-ES');
}

/** «niv. 5–12», o «niv. 50» cuando es un solo nivel. */
export function levelBand(min: number, max: number): string {
    return min === max ? trf('niv. {level}', { level: min }) : trf('niv. {min}–{max}', { min, max });
}
