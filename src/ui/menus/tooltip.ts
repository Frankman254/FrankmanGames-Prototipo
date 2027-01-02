// Un único tooltip flotante para toda la interfaz. Los elementos lo piden con
// `bind(el, () => líneas)`; las líneas se calculan al pasar el ratón, así
// siempre reflejan el estado actual (comparación con lo equipado incluida).
import { h, clear } from './dom';
import type { TipLine } from './format';
import { RARITY_COLOR } from './icons';
import { UI_LAYER_Z } from './windows';
import { placeTooltip } from './tooltipPlace';

export class Tooltip {
    readonly el: HTMLElement;
    /** Alt en Windows/Linux y ⌥ Option en macOS: revela rangos y datos avanzados. */
    detailsHeld = false;
    private owner: HTMLElement | null = null;
    private provider: (() => TipLine[] | null) | null = null;
    private live = false;
    private hoverKey: unknown = null;
    private suppressed = false;
    private watching = false;
    /** Milisegundos con el ratón quieto encima antes de mostrarse (opción de la interfaz). */
    delay = 0;
    private pending: ReturnType<typeof setTimeout> | null = null;
    private last = { x: 0, y: 0 };

    constructor(root: HTMLElement) {
        this.el = h('div.tooltip', { role: 'tooltip' });
        this.el.style.zIndex = String(UI_LAYER_Z.auxiliary);
        this.el.hidden = true;
        root.appendChild(this.el);
        const details = (e: KeyboardEvent): void => this.setDetails(e.altKey);
        window.addEventListener('keydown', details);
        window.addEventListener('keyup', details);
        window.addEventListener('blur', () => this.setDetails(false));
    }

    /** `live`: sus cifras cambian solas (tiempo que queda, vida): se rehace cuatro veces por segundo. */
    bind(target: HTMLElement, lines: () => TipLine[] | null, live = false): void {
        target.addEventListener('pointerenter', (e) => {
            if (this.suppressed) return;
            this.cancel();
            this.owner = target;
            this.provider = lines;
            this.live = live;
            this.last = { x: e.clientX, y: e.clientY };
            const open = (): void => {
                this.pending = null;
                if (this.owner !== target || this.suppressed) return;
                const ls = lines();
                if (ls) this.show(ls, this.last.x, this.last.y);
            };
            if (this.delay > 0) this.pending = setTimeout(open, this.delay);
            else open();
        });
        target.addEventListener('pointermove', (e) => {
            if (this.owner !== target) return;
            this.last = { x: e.clientX, y: e.clientY };
            if (!this.el.hidden) this.place(e.clientX, e.clientY);
        });
        target.addEventListener('pointerleave', () => {
            if (this.owner === target) this.hide();
        });
    }

    private cancel(): void {
        if (this.pending !== null) clearTimeout(this.pending);
        this.pending = null;
    }

    /** Mientras se arrastra no se muestran tooltips. */
    suppress(on: boolean): void {
        this.suppressed = on;
        if (on) this.hide();
    }

    show(lines: TipLine[], x: number, y: number): void {
        clear(this.el);
        // Título con icono: el subtítulo que le sigue entra en la misma cabecera.
        let headText: HTMLElement | null = null;
        for (const l of lines) {
            if (l.kind === 'title' && l.icon) {
                const icon = h('div.tip-icon');
                icon.innerHTML = l.icon;
                headText = h('div.tip-head-text', null, renderLine(l));
                this.el.appendChild(h('div.tip-head', null, icon, headText));
            } else if (l.kind === 'sub' && headText) {
                headText.appendChild(renderLine(l));
                headText = null;
            } else {
                headText = null;
                this.el.appendChild(renderLine(l));
            }
        }
        this.el.hidden = false;
        this.place(x, y);
        this.watch();
    }

    /** Tarjeta de algo dibujado en un lienzo (los mapas): lo que hay bajo el ratón no es un elemento. */
    showFor(owner: HTMLElement, lines: TipLine[], x: number, y: number): void {
        if (this.suppressed) return;
        this.cancel();
        this.owner = owner;
        this.provider = null;
        this.live = false;
        this.last = { x, y };
        this.show(lines, x, y);
    }

    /** Lo que hay bajo el puntero en un lienzo, con cifras vivas. Se llama cada fotograma. */
    hover(owner: HTMLElement, lines: (() => TipLine[] | null) | null, key: unknown, x: number, y: number): void {
        if (!lines || this.suppressed) {
            this.hoverKey = null;
            return this.hideFor(owner);
        }
        // Otro elemento de la interfaz tiene la suya puesta: manda ese.
        if (this.owner && this.owner !== owner) return;
        if (this.owner === owner && this.hoverKey === key) {
            if (x === this.last.x && y === this.last.y) return;
            return this.moveFor(owner, x, y);
        }
        const first = lines();
        if (!first) return this.hideFor(owner);
        this.hoverKey = key;
        this.showFor(owner, first, x, y);
        this.provider = lines;
        this.live = true;
    }

    /** Quita la tarjeta si es la de ese lienzo (no la de otro elemento). */
    hideFor(owner: HTMLElement): void {
        if (this.owner === owner) this.hide();
    }

    /** Mueve la tarjeta ya puesta de ese lienzo, sin rehacerla. */
    moveFor(owner: HTMLElement, x: number, y: number): void {
        if (this.owner !== owner || this.el.hidden) return;
        this.last = { x, y };
        this.place(x, y);
    }

    /**
     * Si la pantalla se cierra con el ratón encima, el elemento desaparece sin avisar y su tarjeta se
     * quedaba flotando sobre la siguiente (creador, 2026-12-24). Se vigila sólo mientras se ve.
     */
    private watch(): void {
        if (this.watching || typeof requestAnimationFrame === 'undefined') return;
        this.watching = true;
        let painted = performance.now();
        const look = (): void => {
            if (this.el.hidden || !this.owner) {
                this.watching = false;
                return;
            }
            if (!this.owner.isConnected || this.owner.getClientRects().length === 0) {
                this.watching = false;
                this.hide();
                return;
            }
            if (this.live && this.provider && performance.now() - painted > 250) {
                painted = performance.now();
                const lines = this.provider();
                if (lines) this.show(lines, this.last.x, this.last.y);
                else {
                    this.watching = false;
                    return this.hide();
                }
            }
            requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
    }

    hide(): void {
        this.cancel();
        this.el.hidden = true;
        this.owner = null;
        this.provider = null;
    }

    private setDetails(on: boolean): void {
        if (this.detailsHeld === on) return;
        this.detailsHeld = on;
        if (this.el.hidden || !this.provider) return;
        const lines = this.provider();
        if (lines) this.show(lines, this.last.x, this.last.y);
    }

    private place(x: number, y: number): void {
        // Forzar lectura del tamaño real antes de posicionar.
        void this.el.offsetWidth;
        const r = this.el.getBoundingClientRect();
        const { left, top } = placeTooltip(x, y, r.width, r.height, window.innerWidth, window.innerHeight);

        // Crece con la escala de la interfaz: sus medidas CSS van antes del zoom.
        const zoom = (this.el as unknown as { currentCSSZoom?: number }).currentCSSZoom ?? 1;
        this.el.style.left = `${left / zoom}px`;
        this.el.style.top = `${top / zoom}px`;
    }
}

function renderLine(l: TipLine): HTMLElement {
    switch (l.kind) {
        case 'title': {
            const e = h('div.tip-title', { text: l.text });
            e.style.color = RARITY_COLOR[l.rarity];
            return e;
        }
        case 'sub':
            return h('div.tip-sub', { text: l.text });
        case 'stat': {
            const e = h(`div.tip-stat.${l.tone}` as 'div', { text: l.text });
            if (l.color) e.style.color = l.color;
            return e;
        }
        case 'text': {
            const e = h('div.tip-text', { text: l.text });
            if (l.color) e.style.color = l.color;
            return e;
        }
        case 'set': {
            const e = h(`div.tip-set${l.active ? '.on' : ''}` as 'div', { text: l.text });
            if (l.color) e.style.color = l.color;
            return e;
        }
        case 'compare':
            return h(`div.tip-cmp.${l.tone}` as 'div', { text: l.text });
        case 'hint':
            return h('div.tip-hint', { text: l.text });
        case 'req':
            return h(`div.tip-req${l.met ? '.met' : ''}` as 'div', { text: l.text });
        case 'fact': {
            const e = h('div.tip-fact', null, h('span', { text: l.label }), h('b', { text: l.value }));
            if (l.color) e.style.color = l.color;
            return e;
        }
        case 'section': {
            const e = h('div.tip-section', { text: l.text });
            if (l.color) e.style.color = l.color;
            return e;
        }
        case 'sep':
            return h('div.tip-sep');
    }
}
