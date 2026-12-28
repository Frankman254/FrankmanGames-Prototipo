// MAPA-02: la tarjeta de lo que hay bajo el ratón en un mapa. Usa la misma tarjeta flotante que el
// resto de la interfaz; el lienzo dice en cada dibujo qué pintó y dónde.
import type { TipLine } from '../menus/format';
import { thingCard, thingsUnder, type CardContext, type ThingSpot } from './mapThings';

/** Lo que hace falta de `Tooltip`. */
export interface CardTip {
    showFor(owner: HTMLElement, lines: TipLine[], x: number, y: number): void;
    moveFor(owner: HTMLElement, x: number, y: number): void;
    hideFor(owner: HTMLElement): void;
}

export class MapCard {
    private client: { x: number; y: number } | null = null;
    private movedAt = 0;
    private shown = '';

    constructor(
        private readonly canvas: HTMLElement,
        private readonly tip: () => CardTip | null,
        /** Avisa de que el ratón se movió (para volver a mirar qué hay debajo). */
        private readonly onMove: () => void = () => undefined,
    ) {
        canvas.addEventListener('pointermove', (e) => {
            // Arrastrando el mapa no se enseña nada.
            if (e.buttons !== 0) {
                this.clear();
                return;
            }
            this.client = { x: e.clientX, y: e.clientY };
            this.movedAt = performance.now();
            if (this.shown) this.tip()?.moveFor(this.canvas, e.clientX, e.clientY);
            this.onMove();
        });
        canvas.addEventListener('pointerleave', () => this.clear());
    }

    get hovering(): boolean {
        return this.client !== null;
    }

    /** Milisegundos con el ratón quieto sobre el mapa. */
    get stillFor(): number {
        return this.client ? performance.now() - this.movedAt : 0;
    }

    private clear(): void {
        this.client = null;
        this.hide();
    }

    private hide(): void {
        if (!this.shown) return;
        this.shown = '';
        this.tip()?.hideFor(this.canvas);
    }

    /**
     * Tras cada dibujo: `spots` en píxeles de `unit` por píxel de pantalla (la densidad del lienzo).
     * `otherwise`: tarjeta del terreno si no hay ningún icono debajo.
     */
    refresh(
        spots: readonly ThingSpot[],
        ctx: CardContext | ((x: number, y: number) => CardContext),
        otherwise?: () => TipLine[] | null,
    ): void {
        if (!this.client) return;
        const box = this.canvas.getBoundingClientRect();
        if (!(box.width > 0)) return this.hide();
        const unit = this.unitWidth() / box.width;
        const under = thingsUnder(spots, {
            x: (this.client.x - box.left) * unit,
            y: (this.client.y - box.top) * unit,
        });
        const first = under[0];
        const lines = first
            ? thingCard(under, typeof ctx === 'function' ? ctx(first.x, first.y) : ctx)
            : (otherwise?.() ?? null);
        if (!lines) return this.hide();
        const key = JSON.stringify(lines);
        if (key === this.shown) return;
        this.shown = key;
        this.tip()?.showFor(this.canvas, lines, this.client.x, this.client.y);
    }

    /** Ancho del lienzo en las unidades de los `spots` (píxeles CSS internos; el minimapa, los suyos). */
    unitWidth: () => number = () => this.canvas.offsetWidth;
}
