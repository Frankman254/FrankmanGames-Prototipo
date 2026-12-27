// Muestra del marco de los avisos en Opciones › Desarrollo (MARCOS-01): el mismo marco del juego,
// repetido mientras la página está a la vista. Se para sola al cerrar el menú.
import { bannerAccent, bannerFrame, type BannerKind } from '../bannerFrame';
import { clear, h } from '../dom';

const SAMPLES: readonly { kind: BannerKind; text: string; sub: string; zone?: string }[] = [
    { kind: 'zona', text: 'Manglar de Azuero', sub: 'niv. 5–12', zone: 'azuero' },
    { kind: 'mazmorra', text: 'Cripta de la Tulivieja', sub: 'piso 5' },
    { kind: 'nivel', text: '¡Nivel 12!', sub: '+10 puntos · +20 vida' },
    { kind: 'segura', text: 'Muelle de Iguanera', sub: 'zona segura' },
    { kind: 'peligro', text: 'Zona de alto riesgo', sub: '8 niveles por encima del tuyo' },
];
const SHOW_MS = 3200;

export function bannerPreview(): { el: HTMLElement; restart(): void } {
    const el = h('div.frame-preview');
    el.style.setProperty('--rot-time', `${SHOW_MS}ms`);
    let at = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    function show(): void {
        if (timer !== null) clearTimeout(timer);
        timer = null;
        if (at > 0 && !el.isConnected) return;
        const s = SAMPLES[at % SAMPLES.length]!;
        clear(el);
        el.append(bannerFrame(s.kind, s.text, s.sub, bannerAccent(s.kind, s.zone)));
        at++;
        timer = setTimeout(show, SHOW_MS + 200);
    }
    show();
    return {
        el,
        restart: () => {
            // El mismo aviso con el marco nuevo, para comparar.
            at = Math.max(0, at - 1);
            show();
        },
    };
}
