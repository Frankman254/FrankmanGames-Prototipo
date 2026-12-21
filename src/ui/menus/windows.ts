// Ventanas que se arrastran por su cabecera (paneles y modales). La posición se
// guarda por ventana en este equipo y se recorta a la pantalla al volver a
// abrirla; «Bloquear ventanas» las deja fijas. La ventana que se toca pasa al
// frente.
import type { KeyValueStore } from './saveStore';
import { avoidCorner, clampDrag, type ReservedCorner } from './windowDrag';
export { avoidCorner, clampDrag } from './windowDrag';

/** UI-PUL-01: hueco del menú del sistema (arriba a la derecha) que ninguna ventana pisa. */
let reservedCorner: ReservedCorner = { w: 0, h: 0 };
export function setReservedCorner(box: ReservedCorner): void {
    reservedCorner = { w: Math.max(0, box.w), h: Math.max(0, box.h) };
    // UI-PUL-01: también al CSS, para que la X de una ventana a pantalla completa lo esquive.
    const root = (globalThis as { document?: Document }).document?.documentElement;
    root?.style.setProperty('--sys-corner-w', `${reservedCorner.w}px`);
    root?.style.setProperty('--sys-corner-h', `${reservedCorner.h}px`);
}
/** El hueco del menú del sistema en uso (lo lee el HUD al colocarse). */
export function getReservedCorner(): ReservedCorner {
    return reservedCorner;
}

export interface WindowPos {
    /** Esquina superior izquierda, en píxeles de pantalla. */
    x: number;
    y: number;
    /**
     * Proporción del hueco libre (0 = pegado a la izquierda o arriba, 1 = a la derecha o abajo,
     * 0,5 = centrado). Si está, manda sobre x e y: al cambiar el tamaño de la ventana del juego,
     * lo centrado sigue centrado y lo pegado a un borde sigue pegado (F03).
     */
    fx?: number;
    fy?: number;
}

/** Proporción del hueco libre que corresponde a una esquina en píxeles. */
export function toFraction(p: { x: number; y: number }, w: number, h: number, vw: number, vh: number): WindowPos {
    const f = (v: number, size: number, view: number): number =>
        view - size > 1 ? Math.max(0, Math.min(1, v / (view - size))) : 0;
    return { x: p.x, y: p.y, fx: f(p.x, w, vw), fy: f(p.y, h, vh) };
}

/** Esquina en píxeles de una posición guardada, para el tamaño actual de la ventana del juego. */
export function fromFraction(p: WindowPos, w: number, h: number, vw: number, vh: number): { x: number; y: number } {
    if (p.fx === undefined || p.fy === undefined) return { x: p.x, y: p.y };
    return { x: p.fx * Math.max(0, vw - w), y: p.fy * Math.max(0, vh - h) };
}

const STORE_KEY = 'frankmangames.windows';

/**
 * Capas raíz. Cada una crea su propio stacking context: el contador dinámico
 * de una ventana sólo ordena hermanas dentro de su capa y nunca rebasa un modal.
 */
export const UI_LAYER_Z = Object.freeze({
    screen: 10,
    game: 20,
    hudEdit: 30,
    modal: 40,
    toast: 50,
    auxiliary: 60,
});
/**
 * Recorta la posición para que la ventana quepa entera en la pantalla; si es
 * más grande que la pantalla, se pega arriba a la izquierda (la cabecera sigue
 * a la vista para poder moverla).
 */
export function clampWindow(p: WindowPos, w: number, h: number, vw: number, vh: number): WindowPos {
    return {
        x: Math.max(0, Math.min(vw - w, p.x)),
        y: Math.max(0, Math.min(vh - h, p.y)),
    };
}

/** Esquina que centra una ventana en el viewport, incluso si es mayor que él. */
export function centeredWindow(w: number, h: number, vw: number, vh: number): WindowPos {
    return clampWindow({ x: (vw - w) / 2, y: (vh - h) / 2 }, w, h, vw, vh);
}

/** Punto del elemento que se agarró: puntero menos esquina medida en pantalla. */
export function grabOffset(pointer: WindowPos, corner: WindowPos): WindowPos {
    return { x: pointer.x - corner.x, y: pointer.y - corner.y };
}

/** Esquina que deja el punto agarrado justo bajo el puntero. */
export function dragCorner(pointer: WindowPos, grab: WindowPos): WindowPos {
    return { x: pointer.x - grab.x, y: pointer.y - grab.y };
}

/**
 * Busca los valores CSS de `left`/`top` que dejan la esquina del elemento en
 * `target` (píxeles de pantalla). `render(css)` los aplica y devuelve dónde
 * quedó la esquina; `guess` es la primera estimación y `scale` los píxeles de
 * pantalla por píxel CSS (el `zoom` acumulado). No da nada por supuesto: con un
 * `transform`, márgenes o un zoom mal estimado, corrige con lo medido (como
 * mucho tres pasadas: estimación, corrección y secante).
 */
export function solvePlacement(
    render: (css: WindowPos) => WindowPos,
    target: WindowPos,
    guess: WindowPos,
    scale: number,
): WindowPos {
    const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
    const close = (a: WindowPos): boolean => Math.abs(a.x - target.x) < 0.5 && Math.abs(a.y - target.y) < 0.5;
    const c0 = guess;
    const s0 = render(c0);
    if (close(s0)) return c0;
    const c1 = { x: c0.x + (target.x - s0.x) / s, y: c0.y + (target.y - s0.y) / s };
    const s1 = render(c1);
    if (close(s1)) return c1;
    // Pendiente medida por eje (si el zoom estimado no era el bueno).
    const slope = (d: number, ds: number): number => (Math.abs(d) > 1e-6 && Math.abs(ds / d) > 1e-3 ? ds / d : s);
    const c2 = {
        x: c1.x + (target.x - s1.x) / slope(c1.x - c0.x, s1.x - s0.x),
        y: c1.y + (target.y - s1.y) / slope(c1.y - c0.y, s1.y - s0.y),
    };
    render(c2);
    return c2;
}

/** Lee las posiciones guardadas descartando lo que no tenga forma de posición. */
export function parseLayout(raw: unknown): Record<string, WindowPos> {
    const out: Record<string, WindowPos> = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        const p = v as Partial<WindowPos> | null;
        if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        const frac = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
        out[k] = frac(p.fx) && frac(p.fy) ? { x: p.x!, y: p.y!, fx: p.fx, fy: p.fy } : { x: p.x!, y: p.y! };
    }
    return out;
}

/** Ventanas que ocupan la pantalla y no se mueven (el mapa grande, PN1-16): llevan `win-fixed`. */
function isFixed(el: HTMLElement): boolean {
    return el.classList.contains('win-fixed');
}

export class WindowLayout {
    locked = false;
    /** Se llama al soltar una ventana arrastrada (p. ej. para apuntarla en un perfil del HUD). */
    onMoved: ((key: string, pos: WindowPos) => void) | null = null;
    private pos: Record<string, WindowPos>;
    private readonly attached = new Map<HTMLElement, string>();
    /** Asas ya enganchadas (volver a llamar a `attach` no duplica el arrastre). */
    private readonly handles = new WeakSet<HTMLElement>();
    private z = 10;

    constructor(private readonly store: KeyValueStore) {
        let raw: unknown = null;
        try {
            raw = JSON.parse(store.getItem(STORE_KEY) ?? 'null');
        } catch {
            raw = null;
        }
        this.pos = parseLayout(raw);
        // Al cambiar el tamaño de la ventana del juego, todo vuelve a su proporción.
        if (typeof window !== 'undefined') {
            window.addEventListener('resize', () => requestAnimationFrame(() => this.refresh()));
            // Una ventana colocada que crece después (barra de objetos desplegada, escala, contenido nuevo)
            // puede quedar asomando por un borde: se devuelve dentro sin tocar lo guardado.
            window.setInterval(() => this.keepInside(), 400);
        }
    }

    /** Hace arrastrable `el` por `handle`; `key` identifica la ventana al guardar. */
    attach(el: HTMLElement, handle: HTMLElement, key: string): void {
        this.attached.set(el, key);
        if (this.handles.has(handle)) return;
        this.handles.add(handle);
        handle.classList.add('win-handle');
        el.addEventListener('pointerdown', () => this.front(el), true);
        handle.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || this.locked || isFixed(el)) return;
            // Los botones de la cabecera (cerrar) siguen funcionando.
            if ((e.target as HTMLElement).closest('button, input, select')) return;
            this.drag(el, handle, key, e);
        });
    }

    /**
     * PN1-28 (creador, 2026-12-16: «poder mover cada cosa sin tener que bloquear la interfaz todo el
     * rato y que todo funcione de la misma manera»): con Alt pulsado se arrastra la ventana desde
     * cualquier punto, esté o no «Bloquear ventanas». Devuelve si el clic era de una ventana.
     */
    dragFrom(e: PointerEvent): boolean {
        for (let n = e.target as HTMLElement | null; n; n = n.parentElement) {
            const key = this.attached.get(n);
            if (key === undefined) continue;
            if (isFixed(n)) return false;
            if (n.offsetParent === null && getComputedStyle(n).position !== 'fixed') return false;
            this.front(n);
            this.drag(n, n, key, e);
            return true;
        }
        return false;
    }

    /** Arrastra `el` desde el clic `e`; `handle` recibe el puntero. Al soltar se guarda dónde quedó. */
    private drag(el: HTMLElement, handle: HTMLElement, key: string, e: PointerEvent): void {
        e.preventDefault();
        // El punto agarrado se mide en pantalla (con transform y zoom incluidos)
        // y se mantiene bajo el puntero; `place` se encarga de traducirlo a CSS.
        const r = el.getBoundingClientRect();
        const start = { x: r.left, y: r.top };
        const grab = grabOffset({ x: e.clientX, y: e.clientY }, start);
        handle.setPointerCapture(e.pointerId);
        el.classList.add('win-dragging');
        const move = (ev: PointerEvent): void => this.place(el, dragCorner({ x: ev.clientX, y: ev.clientY }, grab), start);
        const up = (ev: PointerEvent): void => {
            if (handle.hasPointerCapture(ev.pointerId)) handle.releasePointerCapture(ev.pointerId);
            handle.removeEventListener('pointermove', move);
            handle.removeEventListener('pointerup', up);
            handle.removeEventListener('pointercancel', up);
            el.classList.remove('win-dragging');
            const now = el.getBoundingClientRect();
            this.pos[key] = toFraction({ x: now.left, y: now.top }, now.width, now.height, window.innerWidth, window.innerHeight);
            this.save();
            this.onMoved?.(key, this.pos[key]);
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
        handle.addEventListener('pointercancel', up);
    }

    /** Coloca la ventana en su posición guardada (llamar tras mostrarla). */
    restore(el: HTMLElement): void {
        const key = this.attached.get(el);
        const p = key ? this.pos[key] : undefined;
        if (p && !isFixed(el)) this.place(el, p);
        this.front(el);
    }

    /** Guarda dónde se ve ahora una ventana (tras cambiarle el tamaño), en proporción a la pantalla. */
    capture(key: string): void {
        for (const [el, k] of this.attached) {
            if (k !== key || el.offsetParent === null) continue;
            const r = el.getBoundingClientRect();
            this.pos[key] = toFraction(
                { x: r.left, y: r.top },
                r.width,
                r.height,
                window.innerWidth,
                window.innerHeight,
            );
            this.save();
            this.onMoved?.(key, this.pos[key]);
        }
    }

    /** Centra una ventana visible sin alterar la posición guardada del usuario. */
    center(el: HTMLElement): void {
        const r = el.getBoundingClientRect();
        this.place(el, centeredWindow(r.width, r.height, window.innerWidth, window.innerHeight));
        this.front(el);
    }

    /** Devuelve dentro de la pantalla las ventanas colocadas que asoman por algún borde. */
    keepInside(): void {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        for (const el of this.attached.keys()) {
            if (el.classList.contains('win-dragging') || el.offsetParent === null || isFixed(el)) continue;
            // Las que siguen en su sitio de la hoja de estilos solo se tocan si pisan el menú (UI-PUL-01).
            if (!el.classList.contains('win-placed') && !WindowLayout.underMenu(el.getBoundingClientRect(), vw))
                continue;
            const r = el.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) continue;
            const q = avoidCorner(
                clampWindow({ x: r.left, y: r.top }, r.width, r.height, vw, vh),
                r.width,
                r.height,
                vw,
                vh,
                reservedCorner,
            );
            if (Math.abs(q.x - r.left) > 1 || Math.abs(q.y - r.top) > 1) this.place(el, q);
        }
    }

    private static underMenu(r: DOMRect, vw: number): boolean {
        return r.width > 0 && reservedCorner.w > 0 && r.right > vw - reservedCorner.w && r.top < reservedCorner.h;
    }

    /** Vuelve a colocar las ventanas visibles (p. ej. tras cambiar la escala de la interfaz). */
    refresh(): void {
        for (const [el, key] of this.attached) {
            const p = this.pos[key];
            if (p && el.offsetParent !== null && !isFixed(el)) this.place(el, p);
        }
    }

    /** Olvida todas las posiciones y devuelve cada ventana a su sitio de la hoja de estilos. */
    reset(): void {
        this.pos = {};
        this.save();
        for (const el of this.attached.keys()) WindowLayout.unplace(el);
    }

    /**
     * Pone de golpe las posiciones de `keys` (las que falten en `pos` vuelven a
     * su sitio de la hoja de estilos) y recoloca lo que esté a la vista. Lo usan
     * los perfiles del HUD; las demás ventanas no se tocan.
     */
    setPositions(keys: readonly string[], pos: Readonly<Record<string, WindowPos>>): void {
        for (const k of keys) {
            const p = pos[k];
            if (p) this.pos[k] = { ...p };
            else delete this.pos[k];
        }
        this.save();
        for (const [el, key] of this.attached) {
            if (!keys.includes(key)) continue;
            const p = this.pos[key];
            if (!p) WindowLayout.unplace(el);
            else if (el.offsetParent !== null) this.place(el, p);
        }
    }

    /** Posición guardada de una ventana (o undefined si va en su sitio de siempre). */
    position(key: string): WindowPos | undefined {
        return this.pos[key];
    }

    private static unplace(el: HTMLElement): void {
        unplaceElement(el);
    }

    detach(el: HTMLElement): void {
        this.attached.delete(el);
    }

    private front(el: HTMLElement): void {
        el.style.zIndex = String(++this.z);
    }

    /**
     * Pone la esquina de `el` en `p` (píxeles de pantalla), recortada a la pantalla y fuera del
     * hueco del menú. Con `dragStart` (arrastrando) el recorte es `clampDrag`.
     */
    private place(el: HTMLElement, p: WindowPos, dragStart?: WindowPos): void {
        const r = el.getBoundingClientRect();
        const corner = dragStart ? p : fromFraction(p, r.width, r.height, window.innerWidth, window.innerHeight);
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const q = avoidCorner(
            dragStart
                ? clampDrag(corner, r.width, r.height, vw, vh, dragStart)
                : clampWindow(corner, r.width, r.height, vw, vh),
            r.width,
            r.height,
            vw,
            vh,
            reservedCorner,
        );
        placeElement(el, q);
    }

    /** UI-PUL-03: en una partida de prueba lo que se mueve dura la sesión y no se escribe. */
    private scratch = false;

    /**
     * UI-PUL-03: `true` = partida de prueba: cada ventana vuelve a su sitio por defecto
     * (calculado con la pantalla actual) y nada de lo que se mueva se guarda.
     * `false` = vuelve la disposición guardada del jugador.
     */
    useScratch(on: boolean): void {
        if (on === this.scratch) return;
        this.scratch = on;
        let raw: unknown = null;
        if (!on) {
            try {
                raw = JSON.parse(this.store.getItem(STORE_KEY) ?? 'null');
            } catch {
                raw = null;
            }
        }
        this.pos = parseLayout(raw);
        for (const [el, key] of this.attached) {
            const p = this.pos[key];
            if (!p) WindowLayout.unplace(el);
            else if (el.offsetParent !== null) this.place(el, p);
        }
    }

    private save(): void {
        if (this.scratch) return;
        this.store.setItem(STORE_KEY, JSON.stringify(this.pos));
    }
}

const PLACED_PROPS = ['left', 'top', 'right', 'bottom', 'margin', 'position', 'transform', 'translate'];

/** Devuelve el elemento a su sitio de la hoja de estilos. */
export function unplaceElement(el: HTMLElement): void {
    for (const prop of PLACED_PROPS) el.style.removeProperty(prop);
    el.classList.remove('win-placed');
}

/**
 * Pone la esquina de `el` exactamente en `q` (píxeles de pantalla), sin recortar. Quita el centrado
 * con `transform` (la barra de abajo, las coordenadas y la barra de combate van con
 * `translateX(-50%)`) y convierte a CSS dividiendo por el zoom medido; luego mide dónde quedó y
 * corrige, así ningún desfase (transform, zoom de la escala de la interfaz o de las media queries,
 * padres) separa el elemento del sitio pedido.
 */
export function placeElement(el: HTMLElement, q: WindowPos): void {
    const r = el.getBoundingClientRect();
    const scale = el.offsetWidth > 0 && r.width > 0 ? r.width / el.offsetWidth : 1;
    const parent = (el.offsetParent as HTMLElement | null)?.getBoundingClientRect() ?? { left: 0, top: 0 };
    el.classList.add('win-placed');
    el.style.setProperty('position', 'absolute', 'important');
    el.style.setProperty('margin', '0', 'important');
    el.style.setProperty('right', 'auto', 'important');
    el.style.setProperty('bottom', 'auto', 'important');
    el.style.setProperty('transform', 'none', 'important');
    el.style.setProperty('translate', 'none', 'important');
    const render = (css: WindowPos): WindowPos => {
        el.style.setProperty('left', `${css.x}px`, 'important');
        el.style.setProperty('top', `${css.y}px`, 'important');
        const now = el.getBoundingClientRect();
        return { x: now.left, y: now.top };
    };
    solvePlacement(render, q, { x: (q.x - parent.left) / scale, y: (q.y - parent.top) / scale }, scale);
}
