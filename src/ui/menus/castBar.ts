// Barrita de preparación del jugador (creador, 2026-12-30): qué hechizo se está cargando y cuánto le falta.
import { h, setHidden } from './dom';

export interface CastView {
    name: string;
    remaining: number;
    total: number;
    color: string;
}

export class CastBar {
    readonly el: HTMLElement;
    private readonly fill = h('div.cast-fill');
    private readonly name = h('span.cast-name');

    constructor() {
        this.el = h('div.cast-bar', { 'aria-hidden': 'true' }, this.name, h('div.cast-track', null, this.fill));
        this.el.hidden = true;
    }

    update(c: CastView | null): void {
        setHidden(this.el, !c);
        if (!c) return;
        this.name.textContent = c.name;
        this.el.style.setProperty('--cast', c.color);
        this.fill.style.transform = `scaleX(${castPart(c.remaining, c.total)})`;
    }
}

/** Parte ya preparada, de 0 a 1. */
export function castPart(remaining: number, total: number): number {
    return total > 0 ? Math.min(1, Math.max(0, 1 - remaining / total)) : 1;
}
