// VENTANAS-01 (creador, 2026-12-28): textura sobre el color liso de las ventanas. El dibujo trae solo
// blanco y negro con transparencia, así que el color sigue siendo el del tema. La fuerza se aplica una vez,
// al elegirla, repintando la baldosa; después es un fondo CSS corriente (`styles/acabados.css`).
import type { DevVisual, UiTexture } from '../../render/devVisual';

const FILES: Record<string, string> = import.meta.glob('/assets/art/texturas-ui/*.webp', {
    eager: true,
    query: '?url',
    import: 'default',
});
export const textureUrl = (id: UiTexture): string | null => FILES[`/assets/art/texturas-ui/${id}.webp`] ?? null;

/** Dibujos con mucho contraste: a fuerza 1 competían con el texto. */
const SOFT: Partial<Record<UiTexture, number>> = { marmol: 0.55 };
const painted = new Map<string, Promise<string | null>>();

/** Baldosa con la fuerza pedida, como dirección `blob:`; null si no hay dibujo. */
function tile(id: UiTexture, force: number): Promise<string | null> {
    const key = `${id}:${force}`;
    let job = painted.get(key);
    if (!job) {
        job = paint(id, force).catch(() => null);
        painted.set(key, job);
    }
    return job;
}

async function paint(id: UiTexture, force: number): Promise<string | null> {
    const url = textureUrl(id);
    if (!url) return null;
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return null;
    // Por encima de 1 se pinta otra vez encima.
    for (let left = force * (SOFT[id] ?? 1); left > 0.01; left -= 1) {
        g.globalAlpha = Math.min(1, left);
        g.drawImage(img, 0, 0);
    }
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    return blob ? URL.createObjectURL(blob) : null;
}

let turn = 0;
let last = '';

/** Pone en `<html>` la textura elegida. Si se cambia otra vez antes de acabar, manda la última. */
export function applyUiTexture(v: DevVisual): void {
    const html = document.documentElement;
    html.dataset['finish'] = v.uiFinish;
    const head = v.uiHeadTexture === 'igual' ? v.uiTexture : v.uiHeadTexture;
    html.classList.toggle('textura', v.uiTexture !== 'ninguna');
    html.classList.toggle('textura-cabecera', head !== 'ninguna');
    html.classList.toggle('textura-hud', v.uiTexture !== 'ninguna' && v.uiTextureHud);
    const key = `${v.uiTexture}|${head}|${v.uiTextureForce}`;
    if (key === last) return;
    last = key;
    const mine = ++turn;
    void Promise.all([tile(v.uiTexture, v.uiTextureForce), tile(head, v.uiTextureForce)]).then(([body, top]) => {
        if (mine !== turn) return;
        html.style.setProperty('--textura', body ? `url("${body}")` : 'none');
        html.style.setProperty('--textura-cabecera', top ? `url("${top}")` : 'none');
    });
}
