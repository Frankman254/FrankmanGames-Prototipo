// HADA-02: apartado «Hada guía» de la mochila. Skin (cocuyo, vela, semilla) y color del brillo;
// la luz que da el hada sigue siendo blanca. Las skins sin modelo todavía salen deshabilitadas.
import { FAIRY } from '../../render/fairyData';
import { fairySkinOptions } from '../../render/fairyLook';
import { hasModelFile } from '../../render/modelFiles';
import type { UiContext } from './context';
import { button, clear, h } from './dom';

export function renderFairyLookBox(ctx: UiContext, box: HTMLElement): void {
    clear(box);
    const look = ctx.fairyLook;
    if (!look) return;
    const cur = look.get();
    box.append(h('h4', { text: 'Hada guía' }));
    // PN1-02: hasta ganarla, el apartado solo lo dice.
    if (!cur.unlocked) {
        box.append(h('p.hint', { text: 'Aún no te acompaña ningún hada.' }));
        return;
    }
    if (!cur.enabled) box.append(h('p.hint', { text: 'Apagada en Opciones › Juego.' }));

    const skins = h('div.fairy-skins', { role: 'group', 'aria-label': 'Skin del hada' });
    skins.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px';
    for (const o of fairySkinOptions(FAIRY.skins, hasModelFile)) {
        const b = button(
            o.name,
            () => {
                look.set({ skin: o.id });
                renderFairyLookBox(ctx, box);
            },
            'small',
            o.available ? o.name : 'Falta su modelo (CDX-HADA-02)',
        );
        b.dataset['fairySkin'] = o.id;
        b.disabled = !o.available;
        b.setAttribute('aria-pressed', String(o.id === cur.skin));
        if (o.id === cur.skin) b.style.outline = '2px solid var(--accent, #e8b04a)';
        skins.append(b);
    }
    box.append(skins);

    const colors = h('div.fairy-colors', { role: 'group', 'aria-label': 'Color del hada' });
    colors.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-top:4px';
    const pickColor = (c: string): void => {
        look.set({ color: c });
        renderFairyLookBox(ctx, box);
    };
    for (const c of FAIRY.palette) {
        const sw = h('button.fairy-swatch', { type: 'button', title: c, 'aria-label': c });
        sw.dataset['fairyColor'] = c;
        const on = c.toLowerCase() === cur.color;
        sw.style.cssText = `width:20px;height:20px;padding:0;border-radius:50%;background:${c};border:${on ? '2px solid var(--accent, #e8b04a)' : '1px solid #0008'};cursor:pointer`;
        sw.setAttribute('aria-pressed', String(on));
        sw.addEventListener('click', (e) => {
            e.stopPropagation();
            pickColor(c);
        });
        colors.append(sw);
    }
    const free = h('input', { type: 'color', value: cur.color, title: 'Otro color' }) as HTMLInputElement;
    free.dataset['fairyColor'] = 'libre';
    free.style.cssText = 'width:28px;height:22px;padding:0;border:none;background:none;cursor:pointer';
    free.addEventListener('change', () => pickColor(free.value));
    colors.append(free);
    box.append(colors, h('p.hint', { text: 'El color tiñe el brillo; la luz que da el hada es siempre blanca.' }));
}
