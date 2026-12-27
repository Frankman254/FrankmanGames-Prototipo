// Constructor de elementos del editor: `h('button', { class: 'x', on: { click } }, 'texto')`.
type Child = Node | string | null | undefined | false;
interface Attrs {
    class?: string;
    title?: string;
    html?: string;
    on?: Partial<Record<keyof HTMLElementEventMap, (e: Event) => void>>;
    [attr: string]: unknown;
}

export function h<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attrs: Attrs = {},
    ...children: Array<Child | Child[]>
): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'on')
            for (const [ev, fn] of Object.entries(v as object)) el.addEventListener(ev, fn as EventListener);
        else if (k === 'html') el.innerHTML = String(v);
        else if (k === 'value') (el as unknown as HTMLInputElement).value = String(v);
        else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of children.flat()) if (c) el.append(c);
    return el;
}
