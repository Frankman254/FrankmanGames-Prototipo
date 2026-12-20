// PERF-01: el minimapa solo se repinta si cambió algo de lo que pinta. Pintarlo cuesta poco JS,
// pero el lienzo se rasteriza y se sube a la GPU en cada dibujo (unos +11 fps al ocultarlo).
import type { MapFrame } from './mapState';

/**
 * Compara la huella del dibujo anterior con la de ahora, valor a valor (`Object.is`).
 * Las listas se reutilizan: comprobarlo no crea basura cada fotograma.
 */
export class RedrawGate {
    private prev: unknown[] = [];
    private cur: unknown[] = [];
    private force = true;

    /** El próximo `changed` dirá que sí, pase lo que pase (zoom, botones, tamaño). */
    invalidate(): void {
        this.force = true;
    }

    /** `fill` escribe en `out` todo lo que influye en el dibujo; true si hay que repintar. */
    changed(fill: (out: unknown[]) => void): boolean {
        const cur = this.cur;
        cur.length = 0;
        fill(cur);
        const prev = this.prev;
        let same = !this.force && cur.length === prev.length;
        for (let i = 0; same && i < cur.length; i++) same = Object.is(cur[i], prev[i]);
        if (same) return false;
        this.prev = cur;
        this.cur = prev;
        this.force = false;
        return true;
    }
}

/** Los campos propios de cada elemento, sea cual sea su tipo (un campo nuevo también cuenta). */
function pushItems(out: unknown[], items: readonly object[] | null | undefined): void {
    if (!items) {
        out.push(null);
        return;
    }
    out.push(items.length);
    for (const item of items) {
        for (const key in item) out.push((item as Record<string, unknown>)[key]);
    }
}

/** MAPA-RUTA-01: los puntos de la ruta, uno a uno (la lista es viva y se acorta al andar). */
function pushRoute(out: unknown[], route: MapFrame['route']): void {
    if (!route) {
        out.push(null);
        return;
    }
    out.push(route.length);
    for (const p of route) out.push(p.x, p.y);
}

/** Todo lo del fotograma que el minimapa usa al pintar. */
export function pushFrame(out: unknown[], f: MapFrame | null): void {
    if (!f) {
        out.push(null);
        return;
    }
    out.push(
        f.player.x,
        f.player.y,
        f.cameraYaw,
        f.heading,
        f.inside,
        f.interiorGrid,
        f.dungeonFloor,
    );
    pushItems(out, f.dungeonFeatures);
    pushItems(out, f.enemies);
    pushItems(out, f.npcs);
    pushItems(out, f.loot);
    pushItems(out, f.stones);
    pushItems(out, f.landmarks);
    pushItems(out, f.quest ? [f.quest] : null);
    pushRoute(out, f.route);
}

export { pushItems as pushMinimapItems };
