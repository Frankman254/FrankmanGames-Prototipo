// Ayudantes mínimos de DOM para los menús (sin framework).
import { tr } from '../../i18n';
import { emitUiSound } from './uiSound';

/** WIN-04: escribir aunque no cambie obliga a Chromium a repasar los estilos en cada fotograma. */
export function setHidden(el: { hidden: boolean | string }, hidden: boolean): void {
    if (el.hidden !== hidden) el.hidden = hidden;
}

/** WIN-04: como `setHidden`, para un atributo que se revisa en cada fotograma. */
export function setAttributeIfChanged(
    el: Pick<Element, 'getAttribute' | 'setAttribute'>,
    key: string,
    value: string,
): void {
    if (el.getAttribute(key) !== value) el.setAttribute(key, value);
}

type Child = Node | string | null | undefined | false;

/** F07: texto original (español) de lo traducido al crear, para volver a traducirlo al cambiar de idioma. */
const ORIGINAL = new WeakMap<Node, string>();
const ORIGINAL_ATTR = new WeakMap<Element, Record<string, string>>();

function translatedText(text: string): Text {
    const node = document.createTextNode(tr(text));
    ORIGINAL.set(node, text);
    return node;
}

/**
 * Vuelve a traducir, en el idioma actual, todo lo que `h()` creó dentro de `root`
 * (textos y atributos title/placeholder/aria-label). Así los paneles ya abiertos cambian de idioma.
 */
export function retranslate(root: Node): void {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
        const text = ORIGINAL.get(n);
        if (text !== undefined) n.textContent = tr(text);
        if (!(n instanceof Element)) continue;
        const attrs = ORIGINAL_ATTR.get(n);
        if (attrs) {
            for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, tr(v));
            continue;
        }
        const untracked: Record<string, string> = {};
        for (const key of ['title', 'placeholder', 'aria-label']) {
            const original = n.getAttribute(key);
            if (!original) continue;
            const translated = tr(original);
            if (translated === original) continue;
            n.setAttribute(key, translated);
            untracked[key] = original;
        }
        if (Object.keys(untracked).length > 0) ORIGINAL_ATTR.set(n, untracked);
    }
}

export function setTranslatedAttribute(el: Element, key: 'title' | 'placeholder' | 'aria-label', text: string): void {
    el.setAttribute(key, tr(text));
    const attrs = ORIGINAL_ATTR.get(el) ?? {};
    attrs[key] = text;
    ORIGINAL_ATTR.set(el, attrs);
}

/** `h('div.panel.dark', { title: 'x' }, hijo1, 'texto')`. Clases con puntos tras la etiqueta. */
export function h<K extends keyof HTMLElementTagNameMap>(
    spec: K | `${K}.${string}`,
    attrs: Record<string, string | number | boolean | undefined> | null = null,
    ...children: Child[]
): HTMLElementTagNameMap[K] {
    const [tag, ...classes] = spec.split('.') as [K, ...string[]];
    const el = document.createElement(tag);
    if (classes.length) el.className = classes.join(' ');
    if (attrs) {
        for (const [k, v] of Object.entries(attrs)) {
            if (v === undefined || v === false) continue;
            if (k === 'text') el.append(translatedText(String(v)));
            else if (k === 'html') el.innerHTML = String(v);
            // Se suma a las clases de la etiqueta: `setAttribute` las borraba.
            else if (k === 'class') el.classList.add(...String(v).split(' ').filter(Boolean));
            else if (k === 'title' || k === 'placeholder' || k === 'aria-label')
                setTranslatedAttribute(el, k, String(v));
            else el.setAttribute(k, v === true ? '' : String(v));
        }
    }
    for (const c of children)
        if (c !== null && c !== undefined && c !== false) el.append(typeof c === 'string' ? translatedText(c) : c);
    if (tag === 'button') el.addEventListener('click', () => emitUiSound({ type: 'click' }), true);
    return el;
}

export function clear(el: HTMLElement): void {
    while (el.firstChild) el.removeChild(el.firstChild);
}

export function button(label: string, onClick: () => void, cls = '', title?: string): HTMLButtonElement {
    const b = h(`button.btn${cls ? '.' + cls.split(' ').join('.') : ''}` as 'button', {
        type: 'button',
        text: label,
        title,
    });
    b.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
    });
    return b;
}

/** Opción activable reutilizable (capas, filtros y ajustes compactos). */
export function toggleChoice(
    label: string,
    checked: boolean,
    onChange: (checked: boolean) => void,
    cls = '',
): { el: HTMLLabelElement; input: HTMLInputElement } {
    const input = h('input', { type: 'checkbox' });
    input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));
    const classes = `label.choice-toggle${cls ? '.' + cls.trim().split(/\s+/).join('.') : ''}` as 'label';
    return {
        el: h(
            classes,
            null,
            input,
            h('span.choice-toggle-mark', { 'aria-hidden': 'true' }),
            h('span.choice-toggle-label', { text: label }),
        ),
        input,
    };
}
