// Modo «Editar interfaz»: cada elemento del HUD (barra de abajo y sus secciones, coordenadas, barra
// de combate, seguimiento de misión, minimapa, chat, mascota y registro de combate) lleva un asa que
// solo aparece en este modo (o con la barra suelta) y se arrastra; una barra arriba deja crear,
// renombrar, borrar y cambiar de perfil.
//
// UI-EDIT-01 (creador, 2026-12-07: «necesitamos un editor de verdad de la interfaz y que no mueva las
// posiciones de las cosas de donde uno las deja»). Reglas de este archivo:
// - Una sola fuente de verdad: la posición de cada elemento vive en el perfil activo
//   (`HudProfileBook`), como ancla + desplazamiento (`hudAnchor.ts`). `WindowLayout` ya no guarda
//   ni mueve nada del HUD (sus paneles siguen como estaban).
// - Solo escriben posiciones las acciones del jugador: soltar un arrastre, soltar un cambio de
//   tamaño, separar o unir la barra y «Restablecer».
// - Colocar solo lee: el candado, «Listo», cambiar de perfil, recargar, cambiar la resolución o que
//   un elemento crezca o encoja vuelven a calcular el sitio desde el ancla, sin guardar nada.
import { resizeWatch } from '../resizeWatch';
import type { UiContext } from '../menus/context';
import { systemIcon } from '../menus/systemIcons';
import { button, h, setTranslatedAttribute } from '../menus/dom';
import { avoidCorner, clampDrag } from '../menus/windowDrag';
import { getReservedCorner, placeElement, unplaceElement, type WindowLayout } from '../menus/windows';
import { anchorFromRect, clearOf, cornerOf, defaultAnchors, placeOnScreen, type HudPos } from './hudAnchor';
import { clampHudScale, HUD_ELEMENTS, PROFILE_NAME_MAX, type HudProfileBook, type HudScale } from './hudProfiles';
import type { Minimap } from './minimap';

/** Lo que usa del contexto de la interfaz (avisos y confirmaciones). */
export type HudLayoutHost = Pick<UiContext, 'toast' | 'confirm'>;

/** Claves de la barra de abajo y sus secciones (se mueven también con la barra suelta). */
const isBarKey = (key: string): boolean => key === 'hud-bar' || key.startsWith('hud-sec-');

/** Elementos que, sin posición guardada, van donde los pone la hoja de estilos (JL-73). */
const CSS_DEFAULT = new Set(['chat', 'minimap', 'combat-log']);

/** Asas del modo edición que este archivo pone en cada elemento (mover y cambiar tamaño). */
const EDIT_CHROME = ['.hud-grip', '.hud-scale', '.hud-scale-w', '.hud-scale-h'] as const;

/** PN1-28: escribiendo (chat, nombre de perfil) Alt no es para mover. */
function isTyping(t: EventTarget | null): boolean {
    return t instanceof HTMLElement && (t.isContentEditable || t.matches('input:not([type="range"]):not([type="checkbox"]), textarea, select'));
}

/** PN1-15: las asas que el contenido del elemento quitó al repintarse y hay que volver a poner. */
export function missingChrome<T>(nodes: readonly T[], isChild: (n: T) => boolean): T[] {
    return nodes.filter((n) => !isChild(n));
}

export class HudLayout {
    readonly toolbar: HTMLElement;
    private readonly select: HTMLSelectElement;
    private readonly nameInput: HTMLInputElement;
    /** Elemento de cada clave, y clave de cada elemento. */
    private readonly els = new Map<string, HTMLElement>();
    private readonly keyOf = new WeakMap<HTMLElement, string>();
    private minimap: Minimap | null = null;
    /** «Bloquear ventanas» de las opciones. */
    private userLocked = false;
    /** Elemento que se está arrastrando o cambiando de tamaño ahora (no se recoloca solo). */
    private busy: HTMLElement | null = null;
    private z = 10;
    private bar: {
        root: HTMLElement;
        main: HTMLElement;
        box: HTMLElement;
        sections: { el: HTMLElement; key: string; home: Comment }[];
        split: HTMLButtonElement;
        pin: HTMLButtonElement;
    } | null = null;
    editing = false;

    constructor(
        private readonly ctx: HudLayoutHost,
        private readonly windows: WindowLayout,
        readonly profiles: HudProfileBook,
    ) {
        this.select = h('select.hl-select');
        this.select.addEventListener('change', () => {
            this.profiles.switchTo(this.select.value);
            this.apply();
            this.sync();
        });
        this.nameInput = h('input.hl-name', { type: 'text', maxlength: PROFILE_NAME_MAX, title: 'Nombre del perfil' });
        this.nameInput.addEventListener('change', () => {
            this.profiles.rename(this.profiles.active.id, this.nameInput.value);
            this.sync();
        });
        this.nameInput.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') this.nameInput.blur();
        });
        this.toolbar = h(
            'div.hud-layout-bar',
            null,
            h('span.hl-title', { text: 'Editar interfaz' }),
            h('span.hl-hint', { text: 'Arrastra cada elemento por su asa. Fuera de este modo, Alt + arrastrar.' }),
            h('label.hl-field', null, h('span', { text: 'Perfil' }), this.select),
            this.nameInput,
            button(
                'Nuevo',
                () => {
                    this.profiles.create();
                    this.apply();
                    this.sync();
                    this.nameInput.select();
                },
                'small',
                'Nuevo',
            ),
            button('Borrar', () => this.removeActive(), 'small', 'Borrar'),
            button(
                'Restablecer',
                () => {
                    this.profiles.resetActive();
                    this.apply();
                },
                'small',
                'Restablecer',
            ),
            button('Listo', () => this.setEditing(false), 'small primary', 'Listo'),
        );
        this.toolbar.hidden = true;
        this.toolbar.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.sync();
        // Al cambiar el tamaño de la ventana del juego, cada elemento sigue a su ancla (solo lectura).
        if (typeof window !== 'undefined') {
            window.addEventListener('resize', () => requestAnimationFrame(() => this.placeAll()));
            this.installMoveMode();
        }
    }

    /**
     * Registra un elemento del HUD: le pone el asa del modo edición y lo coloca según el perfil
     * activo. Se puede volver a llamar si el elemento se rehace.
     */
    attach(el: HTMLElement, key: string): void {
        const label = HUD_ELEMENTS.find((e) => e.key === key)?.label ?? key;
        el.classList.add('hud-editable');
        el.dataset['hudLabel'] = label;
        let grip = el.querySelector<HTMLElement>(':scope > .hud-grip');
        if (!grip) {
            grip = h('div.hud-grip', { title: `Mover: ${label}` }, h('span', { text: label }));
            // PN1-15: el clic del asa no llega al elemento (el seguimiento abría el diario al soltar).
            grip.addEventListener('click', (e) => e.stopPropagation());
            el.appendChild(grip);
        }
        // Tamaño: asas por eje (JL-59); el minimapa trae las suyas y el chat cambia de tamaño por su esquina.
        if (key !== 'minimap' && key !== 'chat') {
            const handle = (cls: string, title: string, glyph: string, axis: 'x' | 'y' | 'both'): void => {
                if (el.querySelector(`:scope > .${cls}`)) return;
                const node = h(`div.${cls}`, { title }, h('span', { text: glyph }));
                el.appendChild(node);
                this.bindScale(node, el, key, axis);
            };
            handle('hud-scale', `Tamaño: ${label} (arrastra esquina; Mayús mantiene proporción; doble clic, el de siempre)`, '⇲', 'both');
            handle('hud-scale-w', `Ancho: ${label} (arrastra; doble clic, el de siempre)`, '↔', 'x');
            handle('hud-scale-h', `Alto: ${label} (arrastra; doble clic, el de siempre)`, '↕', 'y');
        }
        this.keepChrome(el);
        this.applyScale(el, key);
        const old = this.els.get(key);
        if (old && old !== el) this.windows.detach(old);
        this.els.set(key, el);
        this.keyOf.set(el, key);
        this.bindDrag(el, grip);
        this.watch(el);
        this.place(key);
    }

    /**
     * PN1-15 (creador, 2026-12-15): el seguimiento de misión y la ventanita de la mascota rehacen
     * su contenido al cambiar (`replaceChildren`, `clear`) y se llevaban por delante el asa y las
     * de tamaño, así que en «Editar interfaz» no había por dónde moverlos. Las asas del modo
     * edición son de este archivo: si el contenido las quita, se vuelven a poner (los mismos nodos,
     * con sus escuchas).
     */
    private readonly chrome = new Map<HTMLElement, { nodes: HTMLElement[]; observer: MutationObserver | null }>();
    private keepChrome(el: HTMLElement): void {
        const nodes = EDIT_CHROME.map((sel) => el.querySelector<HTMLElement>(`:scope > ${sel}`)).filter(
            (n): n is HTMLElement => n !== null,
        );
        const known = this.chrome.get(el);
        if (known) {
            known.nodes = nodes;
            return;
        }
        const entry = { nodes, observer: null as MutationObserver | null };
        if (typeof MutationObserver !== 'undefined') {
            entry.observer = new MutationObserver(() => {
                for (const n of missingChrome(entry.nodes, (c) => c.parentElement === el)) el.appendChild(n);
            });
            entry.observer.observe(el, { childList: true });
        }
        this.chrome.set(el, entry);
    }

    /** Quita las asas de un elemento que deja de moverse por su cuenta (sección de la barra al unirla). */
    private dropChrome(el: HTMLElement): void {
        this.chrome.get(el)?.observer?.disconnect();
        this.chrome.delete(el);
        for (const sel of EDIT_CHROME) el.querySelector(`:scope > ${sel}`)?.remove();
    }

    /** Otra asa por la que se arrastra un elemento ya registrado (la cabecera del minimapa). */
    attachHandle(el: HTMLElement, handle: HTMLElement): void {
        this.bindDrag(el, handle);
    }

    // ─── Colocar (solo lee) ───────────────────────────────────────────────

    /** Sitio de un elemento: el del perfil, o el de por defecto; nunca escribe nada. */
    private positionOf(key: string): HudPos | null {
        return (
            this.profiles.active.positions[key] ??
            (CSS_DEFAULT.has(key) ? null : (defaultAnchors(window.innerWidth, window.innerHeight)[key] ?? null))
        );
    }

    /**
     * Pone un elemento en su sitio, recortado a la pantalla y fuera del hueco del menú del sistema.
     * Solo lee el perfil: nada de lo que hace se guarda. Oculto (sin tamaño) no se toca; se colocará
     * al aparecer.
     */
    private place(key: string): void {
        this.placeOne(key);
        // El seguimiento sin sitio guardado va debajo del minimapa: si este cambia, se recoloca.
        if (key === 'minimap') this.placeOne('quest-tracker');
    }

    private placeOne(key: string): void {
        const el = this.els.get(key);
        if (!el || el === this.busy || !el.isConnected) return;
        const pos = this.positionOf(key);
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (!pos) {
            // En su sitio de la hoja de estilos, salvo que quede bajo el menú del sistema (UI-PUL-01).
            unplaceElement(el);
            const r = el.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) return;
            // UI-PUL-04: también entero dentro de la pantalla (el chat crecido se salía por abajo).
            const q = placeOnScreen({ x: r.left, y: r.top }, r.width, r.height, vw, vh, getReservedCorner());
            if (Math.abs(q.x - r.left) > 0.5 || Math.abs(q.y - r.top) > 0.5) placeElement(el, q);
            return;
        }
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        let c = cornerOf(pos, r.width, r.height, vw, vh);
        // Solo el sitio por defecto se aparta del minimapa; el que guardó el jugador se respeta.
        const map = key === 'quest-tracker' && !this.profiles.active.positions[key] ? this.els.get('minimap') : undefined;
        if (map) c = clearOf(c, r.width, r.height, map.getBoundingClientRect(), vh);
        placeElement(el, placeOnScreen(c, r.width, r.height, vw, vh, getReservedCorner()));
    }

    /** Vuelve a poner un elemento en su sitio (p. ej. al aparecer). Solo lee. */
    refresh(key: string): void {
        this.place(key);
    }

    /** Coloca todos los elementos según el perfil activo (solo lee). */
    placeAll(): void {
        for (const key of this.els.keys()) this.place(key);
    }

    /**
     * Si un elemento cambia de tamaño (barra de objetos plegada, candado, zoom, contenido nuevo,
     * aparece o se esconde), se vuelve a colocar desde su ancla: lo pegado abajo sigue abajo.
     * El chat cambia de tamaño por su esquina: eso sí es del jugador, y se guarda dónde quedó.
     */
    private readonly watched = new WeakSet<HTMLElement>();
    private watch(el: HTMLElement): void {
        if (typeof ResizeObserver === 'undefined' || this.watched.has(el)) return;
        this.watched.add(el);
        let inline = `${el.style.width}|${el.style.height}`;
        let timer = 0;
        resizeWatch(() => {
            const key = this.keyOf.get(el);
            if (!key || this.els.get(key) !== el) return;
            const now = `${el.style.width}|${el.style.height}`;
            if (key === 'chat' && now !== inline) {
                inline = now;
                // UI-PUL-04: al crecer, que no se salga de la pantalla (sin moverlo si cabe).
                const r = el.getBoundingClientRect();
                const q = placeOnScreen({ x: r.left, y: r.top }, r.width, r.height, window.innerWidth, window.innerHeight, getReservedCorner());
                if (Math.abs(q.x - r.left) > 0.5 || Math.abs(q.y - r.top) > 0.5) placeElement(el, q);
                window.clearTimeout(timer);
                timer = window.setTimeout(() => this.save(key), 300);
                return;
            }
            if (el.classList.contains('mm-resizing')) return;
            this.place(key);
        }).observe(el);
    }

    // ─── Acciones del jugador (las únicas que escriben) ─────────────────────

    /** Guarda dónde se ve ahora un elemento, como ancla + desplazamiento. */
    private save(key: string): void {
        const el = this.els.get(key);
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        this.profiles.setPosition(key, anchorFromRect(r, window.innerWidth, window.innerHeight));
    }

    /** Moverse se permite editando, con la barra suelta o sin «Bloquear ventanas». */
    private canDrag(): boolean {
        return this.editing || this.profiles.active.barPinned === false || !this.userLocked;
    }

    /** Arrastrar por `handle`: mientras se arrastra solo se pinta; al soltar se guarda. */
    private readonly dragHandles = new WeakSet<HTMLElement>();
    private bindDrag(el: HTMLElement, handle: HTMLElement): void {
        if (this.dragHandles.has(handle)) return;
        this.dragHandles.add(handle);
        handle.classList.add('win-handle');
        el.addEventListener('pointerdown', () => (el.style.zIndex = String(++this.z)), true);
        handle.addEventListener('pointerdown', (e) => {
            const key = this.keyOf.get(el);
            if (!key || e.button !== 0 || !this.canDrag()) return;
            if ((e.target as HTMLElement).closest('button, input, select')) return;
            this.drag(el, handle, key, e);
        });
    }

    /** Arrastra `el` desde el clic `e`; `handle` recibe el puntero. Al soltar se guarda dónde quedó. */
    private drag(el: HTMLElement, handle: HTMLElement, key: string, e: PointerEvent): void {
        e.preventDefault();
        el.style.zIndex = String(++this.z);
        const r = el.getBoundingClientRect();
        const start = { x: r.left, y: r.top };
        const grab = { x: e.clientX - r.left, y: e.clientY - r.top };
        handle.setPointerCapture(e.pointerId);
        el.classList.add('win-dragging');
        this.busy = el;
        const move = (ev: PointerEvent): void => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const now = el.getBoundingClientRect();
            const c = clampDrag({ x: ev.clientX - grab.x, y: ev.clientY - grab.y }, now.width, now.height, vw, vh, start);
            placeElement(el, avoidCorner(c, now.width, now.height, vw, vh, getReservedCorner()));
        };
        const up = (ev: PointerEvent): void => {
            if (handle.hasPointerCapture(ev.pointerId)) handle.releasePointerCapture(ev.pointerId);
            handle.removeEventListener('pointermove', move);
            handle.removeEventListener('pointerup', up);
            handle.removeEventListener('pointercancel', up);
            el.classList.remove('win-dragging');
            this.busy = null;
            this.save(key);
            if (key === 'minimap') this.placeOne('quest-tracker');
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
        handle.addEventListener('pointercancel', up);
    }

    // ─── Mover con Alt (PN1-28) ─────────────────────────────────────────────

    /**
     * PN1-28 (creador, 2026-12-16): «al final lo que queremos es poder mover cada cosa sin tener que
     * bloquear la interfaz todo el rato y que todo funcione de la misma manera, no que en la del chat
     * aparece un boton de mover y en las demas interfaces no». Una sola forma, igual para todo:
     * con Alt pulsado se ven los recuadros de lo que se mueve (como en «Editar interfaz») y se
     * arrastra cualquier elemento del HUD o ventana desde cualquier punto. No hace falta desbloquear
     * nada y lo que se suelta se queda donde se deja (UI-EDIT-01). Las ventanas siguen moviéndose
     * también por su cabecera, como siempre.
     */
    private installMoveMode(): void {
        const set = (on: boolean): void => {
            if (document.body.classList.contains('ui-move-mode') !== on) document.body.classList.toggle('ui-move-mode', on);
        };
        window.addEventListener(
            'keydown',
            (e) => {
                if (e.key !== 'Alt') return;
                // En Windows, Alt suelto lleva el foco a la barra de menús de la ventana.
                e.preventDefault();
                if (!isTyping(e.target)) set(true);
            },
            true,
        );
        window.addEventListener('keyup', (e) => e.key === 'Alt' && set(false), true);
        window.addEventListener('blur', () => set(false));
        // Si Alt se soltó fuera de la ventana del juego, el siguiente movimiento lo nota.
        window.addEventListener('pointermove', (e) => set(e.altKey && !isTyping(document.activeElement)), true);
        window.addEventListener(
            'pointerdown',
            (e) => {
                if (!e.altKey || e.button !== 0 || isTyping(e.target)) return;
                if (this.dragFrom(e) || this.windows.dragFrom(e)) e.stopPropagation();
            },
            true,
        );
    }

    /** Alt + arrastrar sobre un elemento del HUD: el más de dentro que se mueve por su cuenta. */
    private dragFrom(e: PointerEvent): boolean {
        for (let n = e.target as HTMLElement | null; n; n = n.parentElement) {
            const key = this.keyOf.get(n);
            if (!key || this.els.get(key) !== n) continue;
            const r = n.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) return false;
            this.drag(n, n, key, e);
            return true;
        }
        return false;
    }

    /** Arrastrar el asa cambia el tamaño por eje; doble clic, el de siempre. */
    private bindScale(handle: HTMLElement, el: HTMLElement, key: string, axis: 'x' | 'y' | 'both'): void {
        handle.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            if (axis === 'x') this.profiles.setScale(key, 1, null);
            else if (axis === 'y') this.profiles.setScale(key, null, 1);
            else this.profiles.setScale(key, null);
            this.applyScale(el, key);
            this.place(key);
        });
        handle.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || !this.canScale(key)) return;
            e.preventDefault();
            e.stopPropagation();
            const current = this.profiles.active.scales?.[key] ?? { x: 1, y: 1 };
            const r = el.getBoundingClientRect();
            // Tamaño a escala 1 por eje.
            const unitW = Math.max(1, r.width / current.x);
            const unitH = Math.max(1, r.height / current.y);
            const x0 = e.clientX;
            const y0 = e.clientY;
            const shiftKey = e.shiftKey; // Mayús = mantener proporción (solo en asa esquina).
            handle.setPointerCapture(e.pointerId);
            this.busy = el;
            const move = (ev: PointerEvent): void => {
                const dx = axis === 'y' ? 0 : (ev.clientX - x0) / unitW;
                const dy = axis === 'x' ? 0 : (ev.clientY - y0) / unitH;
                let scaleX = current.x;
                let scaleY = current.y;
                if (shiftKey && axis === 'both') {
                    const maxDelta = Math.max(dx, dy);
                    scaleX += maxDelta;
                    scaleY += maxDelta;
                } else {
                    scaleX += dx;
                    scaleY += dy;
                }
                // Sin salirse de la pantalla.
                scaleX = Math.min(scaleX, (window.innerWidth - 4 - r.left) / unitW);
                scaleY = Math.min(scaleY, (window.innerHeight - 4 - r.top) / unitH);
                this.profiles.setScale(key, clampHudScale(scaleX), clampHudScale(scaleY));
                this.applyScale(el, key);
                // Mientras crece, la esquina de arriba a la izquierda se queda donde estaba.
                placeElement(el, { x: r.left, y: r.top });
            };
            const up = (ev: PointerEvent): void => {
                handle.releasePointerCapture(ev.pointerId);
                handle.removeEventListener('pointermove', move);
                handle.removeEventListener('pointerup', up);
                this.busy = null;
                this.save(key);
                this.place(key);
            };
            handle.addEventListener('pointermove', move);
            handle.addEventListener('pointerup', up);
        });
    }

    /**
     * Pone el tamaño guardado del elemento por eje con la propiedad CSS `scale`.
     * CLA-BAR1 (2026-11-22): antes iba en `transform`, pero colocar pone `transform: none
     * !important`; la escala aparecía y desaparecía. `scale` no la toca la colocación, y
     * getBoundingClientRect la incluye siempre, así que medir y colocar coinciden.
     */
    private applyScale(el: HTMLElement, key: string): void {
        const s: HudScale = this.profiles.active.scales?.[key] ?? { x: 1, y: 1 };
        el.style.removeProperty('transform');
        if (Math.abs(s.x - 1) < 0.01 && Math.abs(s.y - 1) < 0.01) {
            el.style.removeProperty('scale');
            el.style.removeProperty('transform-origin');
        } else {
            el.style.setProperty('scale', `${s.x} ${s.y}`);
            el.style.setProperty('transform-origin', 'bottom left');
        }
    }

    /** Engancha la barra recién creada: sus secciones y los botones de separar y fijar. */
    bindBar(root: HTMLElement): void {
        const q = (s: string): HTMLElement => root.querySelector<HTMLElement>(s)!;
        const main = q('.hud-bar-main');
        const tools = h('div.hud-tools', { role: 'group', 'aria-label': 'Editar interfaz' });
        q('.hud-menu').appendChild(tools);
        const tool = (kind: 'split' | 'unlock', onClick: () => void): HTMLButtonElement => {
            const b = h('button.hud-menu-btn.hud-bar-tool', { type: 'button' });
            b.innerHTML = kind === 'split' ? systemIcon('split_bar') : systemIcon('lock') + systemIcon('unlock');
            b.addEventListener('click', onClick);
            tools.appendChild(b);
            return b;
        };
        // Cada sección deja un marcador donde vive: al unir vuelve justo ahí y el orden no se altera.
        const section = (sel: string, key: string): { el: HTMLElement; key: string; home: Comment } => {
            const el = q(sel);
            const home = document.createComment(key);
            el.before(home);
            return { el, key, home };
        };
        this.bar = {
            root,
            main,
            box: q('.hud-actionbar'),
            sections: [
                section('.hud-frame', 'hud-sec-character'),
                section('.hud-itembar', 'hud-sec-items'),
                // Las filas 2 y 3 salen de «Hechizos» y se mueven solas (la 1 se queda con los botones de fila).
                section('.hud-slot-row[data-row="1"]', 'hud-sec-spells-2'),
                section('.hud-slot-row[data-row="2"]', 'hud-sec-spells-3'),
                section('.hud-slots', 'hud-sec-spells'),
                section('.hud-xp', 'hud-sec-xp'),
                section('.hud-menu', 'hud-sec-menu'),
            ],
            split: tool('split', () => this.setBar(!this.profiles.active.barSplit, this.profiles.active.barPinned !== false)),
            // El candado solo fija o suelta: no mueve ni guarda posiciones.
            pin: tool('unlock', () =>
                this.setBar(this.profiles.active.barSplit === true, this.profiles.active.barPinned === false),
            ),
        };
        this.applyBar();
    }

    /** Separar o unir (y fijar o soltar) la barra, por el jugador. */
    private setBar(split: boolean, pinned: boolean): void {
        const b = this.bar;
        if (!b) return;
        // Al separar, cada sección nace donde se ve ahora: así nada salta de sitio.
        if (split && !this.profiles.active.barSplit) {
            for (const s of b.sections) {
                // «Hechizos» suelta se queda solo con la fila 1: su sitio se mide con ella.
                const row1 = s.key === 'hud-sec-spells' ? s.el.querySelector('.hud-slot-row[data-row="0"]') : null;
                const r = (row1 ?? s.el).getBoundingClientRect();
                // Lo que no se ve (p. ej. una fila de hechizos apagada) no tiene sitio que guardar.
                if (r.width > 0 && r.height > 0)
                    this.profiles.setPosition(s.key, anchorFromRect(r, window.innerWidth, window.innerHeight));
                else this.profiles.setPosition(s.key, null);
            }
        }
        if (!split) for (const s of b.sections) this.profiles.setPosition(s.key, null);
        this.profiles.setBar(split, pinned);
        this.applyBar();
    }

    /** Pone la barra como dice el perfil activo (solo lee). */
    private applyBar(): void {
        const b = this.bar;
        if (!b) return;
        const split = this.profiles.active.barSplit === true;
        const pinned = this.profiles.active.barPinned !== false;
        b.box.classList.toggle('split', split);
        for (const s of b.sections) {
            s.el.classList.toggle('hud-section', split);
            if (split) {
                if (s.el.parentElement !== b.root) b.root.appendChild(s.el);
                this.attach(s.el, s.key);
            } else if (s.home.nextSibling !== s.el) {
                this.dropChrome(s.el);
                s.el.classList.remove('hud-editable');
                this.els.delete(s.key);
                s.home.after(s.el);
                unplaceElement(s.el);
                for (const prop of ['transform-origin', 'scale', 'zoom', 'inset']) s.el.style.removeProperty(prop);
            }
        }
        document.body.classList.toggle('hud-bar-unpinned', !pinned);
        setTranslatedAttribute(b.split, 'title', split ? 'Unir la barra' : 'Separar la barra en secciones');
        setTranslatedAttribute(b.pin, 'title', pinned ? 'Soltar la barra para moverla' : 'Fijar la barra');
        const setToolState = (button: HTMLButtonElement, active: boolean): void => {
            button.classList.toggle('on', active);
            button.setAttribute('aria-pressed', String(active));
        };
        setToolState(b.split, split);
        setToolState(b.pin, !pinned);
        this.syncLock();
        // El cambio de clase puede cambiar tamaños (asas a la vista): se recoloca desde el ancla.
        requestAnimationFrame(() => this.placeAll());
    }

    /** El tamaño se cambia editando o, con la barra suelta, el de la barra y sus secciones. */
    private canScale(key: string): boolean {
        return this.editing || (this.profiles.active.barPinned === false && isBarKey(key));
    }

    /** Las ventanas (paneles) se mueven editando o con la barra suelta; si no, manda «Bloquear ventanas». */
    private syncLock(): void {
        this.windows.locked = this.editing || this.profiles.active.barPinned === false ? false : this.userLocked;
    }

    setMinimap(m: Minimap): void {
        this.minimap = m;
        // Cambiar el tamaño del minimapa es del jugador: se guarda el tamaño y dónde quedó.
        m.onResize = (size) => {
            this.profiles.setMinimapSize(size);
            this.save('minimap');
            this.placeOne('quest-tracker');
        };
        m.setSize(this.profiles.active.minimapSize);
    }

    /** Pone todo como dice el perfil activo: tamaños, barra y posiciones (solo lee). */
    apply(): void {
        this.minimap?.setSize(this.profiles.active.minimapSize);
        for (const [key, el] of this.els) this.applyScale(el, key);
        this.applyBar();
        this.placeAll();
    }

    toggle(): void {
        this.setEditing(!this.editing);
    }

    /** Entrar o salir de «Editar interfaz» («Listo»): no mueve nada. */
    setEditing(on: boolean): void {
        if (on === this.editing) return;
        this.editing = on;
        // Mientras se edita las ventanas se mueven aunque estén bloqueadas.
        this.syncLock();
        document.body.classList.toggle('hud-editing', on);
        this.toolbar.hidden = !on;
        this.sync();
        if (on) this.ctx.toast('Editar interfaz: arrastra los elementos. «Listo» para terminar.');
    }

    /** Las opciones bloquearon o desbloquearon las ventanas: se respeta al salir del modo. */
    lockChanged(locked: boolean): void {
        this.userLocked = locked;
        this.syncLock();
    }

    private removeActive(): void {
        const p = this.profiles.active;
        if (this.profiles.list.length <= 1) {
            this.ctx.toast('Tiene que quedar al menos un perfil', 'warn');
            return;
        }
        this.ctx.confirm({
            title: 'Borrar perfil',
            text: `¿Borrar el perfil «${p.name}»?`,
            yes: 'Borrar',
            onYes: () => {
                this.profiles.remove(p.id);
                this.apply();
                this.sync();
            },
        });
    }

    private sync(): void {
        this.select.replaceChildren(
            ...this.profiles.list.map((p) => {
                const o = h('option', { value: p.id, text: p.name });
                o.selected = p.id === this.profiles.active.id;
                return o;
            }),
        );
        this.nameInput.value = this.profiles.active.name;
    }
}
