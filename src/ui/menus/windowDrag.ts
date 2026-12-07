export interface WindowDragPosition {
    x: number;
    y: number;
}

/**
 * Recorte mientras se arrastra. Creador (2026-11-08): ninguna ventana sale de la
 * pantalla, ni aunque ya asomara al agarrarla; si cabe, se queda entera dentro.
 * Solo si es más grande que la pantalla se puede deslizar entre sus dos bordes
 * para ver cualquiera de ellos. (`start` se conserva por compatibilidad.)
 */
export function clampDrag(
    p: WindowDragPosition,
    w: number,
    h: number,
    vw: number,
    vh: number,
    _start?: WindowDragPosition,
): WindowDragPosition {
    const axis = (v: number, size: number, view: number): number => {
        const lo = Math.min(0, view - size);
        const hi = Math.max(0, view - size);
        return Math.max(lo, Math.min(hi, v));
    };
    return { x: axis(p.x, w, vw), y: axis(p.y, h, vh) };
}
/** Hueco reservado en la esquina superior derecha (el menú del sistema), en píxeles de pantalla. */
export interface ReservedCorner {
    w: number;
    h: number;
}

/**
 * UI-PUL-01 (creador, 2026-12-07: «el menu superior derecho tapa la ventana del mapa y eso no
 * deberia pasar»): ninguna ventana queda debajo del menú del sistema. Si la ventana pisa el hueco,
 * baja justo por debajo; si no cabe bajando, se aparta a la izquierda; si tampoco cabe (es más
 * grande que la pantalla), se queda donde estaba.
 */
export function avoidCorner(
    p: WindowDragPosition,
    w: number,
    h: number,
    vw: number,
    vh: number,
    box: ReservedCorner,
): WindowDragPosition {
    if (box.w <= 0 || box.h <= 0) return p;
    const left = vw - box.w;
    if (p.x + w <= left || p.y >= box.h) return p;
    if (vh - h >= box.h) return { x: p.x, y: box.h };
    if (left - w >= 0) return { x: Math.min(p.x, left - w), y: p.y };
    return p;
}

/** Rectángulo de pantalla (lo que hace falta de un `DOMRect`). */
export interface ScreenRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/**
 * CHAT-01: dónde abrir una ventanita (`w`×`h`) que pertenece a `anchor` sin taparlo:
 * encima si cabe, si no debajo, y si tampoco a un lado; siempre dentro de la pantalla.
 */
export function popOutside(
    anchor: ScreenRect,
    w: number,
    h: number,
    vw: number,
    vh: number,
    m = 6,
): WindowDragPosition {
    const clampX = (x: number): number => Math.max(m, Math.min(x, vw - w - m));
    const clampY = (y: number): number => Math.max(m, Math.min(y, vh - h - m));
    if (anchor.top - h - m >= m) return { x: clampX(anchor.left), y: anchor.top - h - m };
    if (anchor.bottom + m + h <= vh - m) return { x: clampX(anchor.left), y: anchor.bottom + m };
    if (anchor.right + m + w <= vw - m) return { x: anchor.right + m, y: clampY(anchor.bottom - h) };
    if (anchor.left - m - w >= m) return { x: anchor.left - m - w, y: clampY(anchor.bottom - h) };
    return { x: clampX(anchor.left), y: clampY(anchor.top - h - m) };
}
