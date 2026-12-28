// MAPA-02: botones de acercar, alejar y centrar sobre un mapa (además de la rueda).
import { h } from '../menus/dom';

export function zoomButtons(onZoom: (factor: number) => void, onCenter: () => void): HTMLElement {
    const btn = (text: string, title: string, run: () => void): HTMLButtonElement => {
        const b = h('button.map-zoom-btn', { type: 'button', text, title });
        b.addEventListener('click', run);
        return b;
    };
    return h(
        'div.map-zoom',
        null,
        btn('+', 'Acercar', () => onZoom(1.5)),
        btn('−', 'Alejar', () => onZoom(1 / 1.5)),
        btn('⌖', 'Centrar en mí', onCenter),
    );
}
