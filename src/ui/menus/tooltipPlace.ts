// JL-31 / ARQ-05: dónde va un tooltip de `w`×`h` junto al cursor en una ventana
// `vw`×`vh`. Lógica pura que usa `Tooltip.place()` (tooltip.ts).

export const TOOLTIP_MARGIN = 6;
export const TOOLTIP_PAD = 14;

export function placeTooltip(
    x: number,
    y: number,
    w: number,
    h: number,
    vw: number,
    vh: number,
): { left: number; top: number } {
    const margin = TOOLTIP_MARGIN;
    const pad = TOOLTIP_PAD;

    // ── Eje horizontal: derecha del cursor → izquierda → centrado ──
    let left = x + pad;
    if (left + w > vw - margin) left = x - pad - w;
    if (left < margin) left = Math.max(margin, (vw - w) / 2);

    // ── Eje vertical: abajo del cursor → arriba → forzado dentro ──
    let top = y + pad;
    if (top + h > vh - margin) top = y - pad - h;
    // Si cabe, arriba del todo; si es más alto que la ventana, se ve su parte superior.
    if (top < margin) top = Math.max(margin, vh - h - margin);

    // ── Clamp final: nunca se sale, ni en pantallas muy pequeñas ──
    left = Math.max(margin, Math.min(left, vw - w - margin));
    top = Math.max(margin, Math.min(top, vh - h - margin));
    return { left, top };
}
