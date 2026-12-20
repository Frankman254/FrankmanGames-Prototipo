// UI-EDIT-01 (creador, 2026-12-07: «necesitamos un editor de verdad de la interfaz y que no mueva
// las posiciones de las cosas de donde uno las deja»). Modelo de posición del HUD, sin DOM.
//
// Cada elemento guarda un ANCLA (un borde o el centro, por eje) y un DESPLAZAMIENTO desde ella,
// en proporción a la pantalla. Lo pegado abajo guarda «abajo, 0»: si el elemento crece, encoge o
// cambia la resolución, sigue pegado abajo. La posición solo se escribe cuando el jugador suelta un
// arrastre o un cambio de tamaño; colocar solo la lee (y recorta a la pantalla sin guardar nada).
import { fromFraction, type WindowPos } from '../menus/windows';
import { avoidCorner, type ReservedCorner } from '../menus/windowDrag';

/** Ancla horizontal: borde izquierdo, centro o borde derecho de la pantalla. */
export type AnchorX = 'l' | 'c' | 'r';
/** Ancla vertical: borde de arriba, centro o borde de abajo de la pantalla. */
export type AnchorY = 't' | 'm' | 'b';

export interface AnchorPos {
    ax: AnchorX;
    ay: AnchorY;
    /**
     * Desplazamiento en proporción al ancho de la pantalla: distancia del borde anclado al mismo
     * borde del elemento (l, r; siempre hacia dentro) o del centro de la pantalla al del elemento (c,
     * con signo; positivo a la derecha).
     */
    ox: number;
    /** Igual, en proporción al alto (t, b hacia dentro; m con signo, positivo hacia abajo). */
    oy: number;
}

/** Posición guardada: la de ancla, o la antigua (`WindowPos`), que se lee pero ya no se escribe. */
export type HudPos = AnchorPos | WindowPos;

export interface Rect {
    left: number;
    top: number;
    width: number;
    height: number;
}

/** Por debajo de esto (píxeles), el elemento está tocando el borde: se guarda 0 exacto. */
const EDGE_SNAP = 1;

export function isAnchorPos(p: unknown): p is AnchorPos {
    const o = p as Partial<AnchorPos> | null;
    return (
        !!o &&
        typeof o === 'object' &&
        (o.ax === 'l' || o.ax === 'c' || o.ax === 'r') &&
        (o.ay === 't' || o.ay === 'm' || o.ay === 'b') &&
        typeof o.ox === 'number' &&
        Number.isFinite(o.ox) &&
        typeof o.oy === 'number' &&
        Number.isFinite(o.oy)
    );
}

/** Lee una posición guardada (de ancla o antigua); lo que no tenga forma, `null`. */
export function parseHudPos(raw: unknown): HudPos | null {
    if (isAnchorPos(raw)) {
        const clamp = (v: number): number => Math.max(-1, Math.min(1, v));
        return { ax: raw.ax, ay: raw.ay, ox: clamp(raw.ox), oy: clamp(raw.oy) };
    }
    const p = raw as Partial<WindowPos> | null;
    if (!p || typeof p !== 'object' || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    const frac = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
    return frac(p.fx) && frac(p.fy) ? { x: p.x!, y: p.y!, fx: p.fx, fy: p.fy } : { x: p.x!, y: p.y! };
}

/**
 * Ancla y desplazamiento de un rectángulo de pantalla. El ancla es el borde que el elemento toca o,
 * si no toca ninguno, el tercio de la pantalla donde cae su centro (izquierda, centro, derecha; y
 * arriba, centro, abajo).
 */
export function anchorFromRect(r: Rect, vw: number, vh: number): AnchorPos {
    const axis = (
        start: number,
        size: number,
        view: number,
    ): { a: 0 | 1 | 2; o: number } => {
        const end = view - (start + size);
        const centre = start + size / 2;
        let a: 0 | 1 | 2;
        if (start <= EDGE_SNAP && end > EDGE_SNAP) a = 0;
        else if (end <= EDGE_SNAP && start > EDGE_SNAP) a = 2;
        else a = centre < view / 3 ? 0 : centre > (view * 2) / 3 ? 2 : 1;
        const px = a === 0 ? start : a === 2 ? end : centre - view / 2;
        const snapped = Math.abs(px) <= EDGE_SNAP ? 0 : px;
        return { a, o: view > 0 ? snapped / view : 0 };
    };
    const x = axis(r.left, r.width, vw);
    const y = axis(r.top, r.height, vh);
    return { ax: (['l', 'c', 'r'] as const)[x.a], ay: (['t', 'm', 'b'] as const)[y.a], ox: x.o, oy: y.o };
}

/** Esquina de arriba a la izquierda (píxeles) de un elemento `w`×`h` con esa ancla. Sin recortar. */
export function cornerFromAnchor(
    p: AnchorPos,
    w: number,
    h: number,
    vw: number,
    vh: number,
): { x: number; y: number } {
    const dx = p.ox * vw;
    const dy = p.oy * vh;
    const x = p.ax === 'l' ? dx : p.ax === 'r' ? vw - dx - w : vw / 2 + dx - w / 2;
    const y = p.ay === 't' ? dy : p.ay === 'b' ? vh - dy - h : vh / 2 + dy - h / 2;
    return { x, y };
}

/** Esquina de una posición guardada, sea de ancla o antigua. Sin recortar. */
export function cornerOf(p: HudPos, w: number, h: number, vw: number, vh: number): { x: number; y: number } {
    return isAnchorPos(p) ? cornerFromAnchor(p, w, h, vw, vh) : fromFraction(p, w, h, vw, vh);
}

/** Recorta la esquina para que el elemento quepa entero (si es más grande, pegado arriba a la izquierda). */
export function clampCorner(c: { x: number; y: number }, w: number, h: number, vw: number, vh: number): { x: number; y: number } {
    return { x: Math.max(0, Math.min(vw - w, c.x)), y: Math.max(0, Math.min(vh - h, c.y)) };
}

/**
 * UI-PUL-04 (creador, 2026-12-07: «el chat nunca debe salirse de la pantalla»): sitio final de un
 * elemento, entero dentro de la pantalla y fuera del hueco reservado del menú del sistema. Sirve
 * tanto para lo guardado como para lo que la hoja de estilos deja en su sitio.
 */
export function placeOnScreen(
    c: { x: number; y: number },
    w: number,
    h: number,
    vw: number,
    vh: number,
    reserved: ReservedCorner,
): { x: number; y: number } {
    return clampCorner(avoidCorner(clampCorner(c, w, h, vw, vh), w, h, vw, vh, reserved), w, h, vw, vh);
}

/** Hueco entre el minimapa y lo que se aparta de él, en píxeles. */
const CLEAR_GAP = 6;

/**
 * Sitio de un elemento que no debe quedar bajo otro (`r`, en píxeles de pantalla): si no se pisan,
 * el suyo; si se pisan, justo debajo de él; y si ahí no cabe, a su izquierda.
 */
export function clearOf(c: { x: number; y: number }, w: number, h: number, r: Rect, vh: number): { x: number; y: number } {
    const right = r.left + r.width;
    const bottom = r.top + r.height;
    if (r.width <= 0 || r.height <= 0) return c;
    if (c.x >= right || c.x + w <= r.left || c.y >= bottom + CLEAR_GAP || c.y + h <= r.top) return c;
    const below = bottom + CLEAR_GAP;
    if (below + h <= vh) return { x: c.x, y: below };
    const left = r.left - CLEAR_GAP - w;
    return left >= 0 ? { x: left, y: c.y } : c;
}

// ─── Posiciones por defecto ─────────────────────────────────────────────────

/**
 * Sitio por defecto de los elementos que lo tienen (JL-60), como ancla. Los demás (chat, minimapa,
 * registro de combate) van donde los pone la hoja de estilos (JL-73). Los desplazamientos salen de
 * la tabla de 1920×1080 (y de la zona segura 16:9 en pantallas anchas): `right: 8` → «r, 8/1920».
 */
export function defaultAnchors(vw: number, vh: number): Record<string, AnchorPos> {
    const ratio = vh > 0 ? vw / vh : 16 / 9;
    // Ancho de la zona segura (16:9 centrada) en pantallas más anchas que 21:9 y parecidas (JL-60).
    const safeW = ratio > 1.85 ? Math.min(vw, vh * (16 / 9)) : vw;
    const side = (vw - safeW) / 2 / Math.max(1, vw);
    const px = (n: number, ref: number): number => n / ref;
    return {
        'hud-bar': { ax: 'c', ay: 'b', ox: 0, oy: px(8, 1080) },
        'world-info': { ax: 'c', ay: 't', ox: 0, oy: px(6, 1080) },
        'combat-bar': { ax: 'c', ay: 't', ox: 0, oy: px(34, 1080) },
        'quest-tracker': { ax: 'r', ay: 't', ox: side + (px(8, 1920) * safeW) / Math.max(1, vw), oy: px(234, 1080) },
        'hud-pet': { ax: 'r', ay: 'b', ox: side + (px(8, 1920) * safeW) / Math.max(1, vw), oy: px(8, 1080) },
    };
}
