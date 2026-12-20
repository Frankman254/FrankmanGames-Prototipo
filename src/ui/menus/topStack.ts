// Q04: arriba en el centro conviven el rótulo de zona, la barra de jefe, la ficha
// del objetivo, la guía espectral, el anuncio de nivel/zona, los avisos y el botín.
// Cada uno tenía su `top` fijo en CSS y se pisaban. Aquí forman una sola cola: cada
// visible empieza debajo del anterior. El que el jugador haya movido a mano (perfil
// de interfaz o arrastre) queda fuera de la cola y no se toca, pero la cola se aparta de él
// si se cruza con lo que va colocando (la barra de zona la pone siempre el perfil, UI-EDIT-01).

export interface StackItem {
    visible: boolean;
    /** Movido a mano: no entra en la cola. */
    pinned: boolean;
    /** Alto en píxeles de pantalla. */
    height: number;
    /** Dónde está ahora en pantalla; sin esto, lo movido a mano no aparta a nadie. */
    box?: { left: number; right: number; top: number };
}

/**
 * Posición superior (píxeles de pantalla) de cada elemento de la cola, en orden.
 * Los ocultos o fijados reciben null y no ocupan sitio.
 */
export function stackTops(items: readonly StackItem[], start: number, gap: number): (number | null)[] {
    let y = start;
    const fixed = items
        .flatMap((it) => (it.visible && it.pinned && it.box ? [{ left: it.box.left, right: it.box.right, top: it.box.top, bottom: it.box.top + it.height }] : []))
        .sort((a, b) => a.top - b.top);
    return items.map((it) => {
        if (!it.visible || it.pinned) return null;
        for (const f of fixed)
            if (it.box && it.box.left < f.right && it.box.right > f.left && y < f.bottom + gap && y + it.height > f.top)
                y = f.bottom + gap;
        const top = y;
        y += it.height + gap;
        return top;
    });
}

/** Cómo se coloca cada elemento: por `top` o, para la capa de avisos, por su relleno superior. */
interface Slot {
    selector: string;
    mode: 'top' | 'padding';
    isVisible(el: HTMLElement): boolean;
}

const shown = (el: HTMLElement): boolean => !el.hidden && el.offsetParent !== null && el.offsetHeight > 0;

const SLOTS: readonly Slot[] = [
    { selector: '.world-info', mode: 'top', isVisible: shown },
    { selector: '.boss-bar', mode: 'top', isVisible: shown },
    { selector: '.combat-bar', mode: 'top', isVisible: shown },
    { selector: '.spectral-guide', mode: 'top', isVisible: shown },
    { selector: '.levelup-banner', mode: 'top', isVisible: (el) => el.classList.contains('on') && el.offsetHeight > 0 },
    { selector: '.layer-toast', mode: 'padding', isVisible: (el) => el.childElementCount > 0 },
    { selector: '.panel-spoils', mode: 'top', isVisible: shown },
];

const START = 10;
const GAP = 6;
const MARK = 'stackTop';

/** Zoom efectivo (interfaz × elemento): píxeles de pantalla por píxel CSS propio. */
function zoomOf(el: HTMLElement, rect: DOMRect): number {
    return el.offsetHeight > 0 && rect.height > 0 ? rect.height / el.offsetHeight : 1;
}

/** Fijado si su `top` en línea no es el que puso la cola (lo puso el perfil o un arrastre). */
function pinnedOf(el: HTMLElement, mode: Slot['mode']): boolean {
    if (mode === 'padding') return false;
    const top = el.style.top;
    return top !== '' && top !== el.dataset[MARK];
}

/** Lo que ocupa en pantalla: de la capa de avisos, sólo lo que llenan sus mensajes. */
function spanOf(el: HTMLElement, mode: Slot['mode'], rect: DOMRect): { height: number; box: NonNullable<StackItem['box']> } {
    if (mode === 'top') return { height: rect.height, box: rect };
    // El anuncio de nivel o zona vive en la misma capa, pero tiene su propio puesto en la cola.
    const avisos = [...el.children].filter((c) => !c.classList.contains('levelup-banner'));
    const rows = avisos.map((c) => c.getBoundingClientRect()).filter((r) => r.height > 0);
    if (rows.length === 0) return { height: 0, box: rect };
    return {
        height: rows[rows.length - 1]!.bottom - rows[0]!.top,
        box: {
            left: Math.min(...rows.map((r) => r.left)),
            right: Math.max(...rows.map((r) => r.right)),
            top: rows[0]!.top,
        },
    };
}

/** Coloca la cola. Barato si nada cambia: sólo escribe estilos cuando difieren. */
export function layoutTopStack(root: ParentNode = document): void {
    const els = SLOTS.map((s) => root.querySelector<HTMLElement>(s.selector));
    const rects = els.map((el) => el?.getBoundingClientRect() ?? null);
    const items: StackItem[] = SLOTS.map((s, i) => {
        const el = els[i];
        if (!el) return { visible: false, pinned: false, height: 0 };
        return { visible: s.isVisible(el), pinned: pinnedOf(el, s.mode), ...spanOf(el, s.mode, rects[i]!) };
    });
    const tops = stackTops(items, START, GAP);
    SLOTS.forEach((s, i) => {
        const el = els[i];
        const top = tops[i];
        if (!el || top === null || top === undefined) return;
        const css = `${Math.round(top / zoomOf(el, rects[i]!))}px`;
        if (s.mode === 'padding') {
            if (el.style.paddingTop !== css) el.style.paddingTop = css;
            return;
        }
        if (el.style.top !== css) {
            el.style.top = css;
            el.dataset[MARK] = css;
        }
    });
}
