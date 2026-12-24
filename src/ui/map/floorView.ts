// Encuadre del mapa del piso: de metros del mundo a píxeles del lienzo. Puro, para que el suelo,
// los iconos y la flecha del jugador salgan siempre de la misma cuenta.
import type { InteriorGrid } from './interiorMap';

interface Point {
    x: number;
    y: number;
}

export interface FloorView {
    pixelsPerMeter: number;
    /** El norte (y mayor) queda arriba. */
    toScreen(p: Point): Point;
}

/** El piso entero cabe con zoom 1; el centro es el jugador más lo que se haya arrastrado. */
export function floorView(
    g: Pick<InteriorGrid, 'cols' | 'rows' | 'cellSize'>,
    player: Point,
    size: { w: number; h: number },
    zoom: number,
    pan: Point,
): FloorView {
    const k = Math.min(size.w / (g.cols * g.cellSize), size.h / (g.rows * g.cellSize)) * zoom;
    const { x: px, y: py } = player;
    return {
        pixelsPerMeter: k,
        toScreen: (p) => ({ x: size.w / 2 + pan.x + (p.x - px) * k, y: size.h / 2 + pan.y - (p.y - py) * k }),
    };
}

export const MAX_FLOOR_ZOOM = 12;
/** Metros de margen alrededor de lo descubierto. */
const FIT_MARGIN = 4;

/** Zoom con el que cabe todo lo descubierto con el jugador en el centro. */
export function fitZoom(
    g: Pick<InteriorGrid, 'cols' | 'rows' | 'cellSize' | 'originX' | 'originY'>,
    revealed: (col: number, row: number) => boolean,
    player: Point,
    size: { w: number; h: number },
): number {
    let halfW = FIT_MARGIN;
    let halfH = FIT_MARGIN;
    for (let r = 0; r < g.rows; r++)
        for (let c = 0; c < g.cols; c++) {
            if (!revealed(c, r)) continue;
            halfW = Math.max(halfW, Math.abs(g.originX + (c + 0.5) * g.cellSize - player.x) + FIT_MARGIN);
            halfH = Math.max(halfH, Math.abs(g.originY + (r + 0.5) * g.cellSize - player.y) + FIT_MARGIN);
        }
    const whole = Math.min(size.w / (g.cols * g.cellSize), size.h / (g.rows * g.cellSize));
    const wanted = Math.min(size.w / (2 * halfW), size.h / (2 * halfH));
    return Math.min(MAX_FLOOR_ZOOM, Math.max(0.3, wanted / whole));
}
