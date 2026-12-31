// MAPA-SITIOS-01: lo que un personaje sabe de los sitios del mundo. Cada uno lleva su cuenta: que otro
// abra un cofre no se lo quita. Puro: la hora llega de fuera.
export interface SiteLogSave {
    seen?: string[];
    /** Cofre → hora (ms de reloj) en que lo abrió. */
    opened?: Record<string, number>;
}

export class SiteLog {
    readonly seen = new Set<string>();
    readonly opened = new Map<string, number>();

    constructor(save?: SiteLogSave) {
        for (const id of Array.isArray(save?.seen) ? save.seen : []) if (typeof id === 'string') this.seen.add(id);
        for (const [id, at] of Object.entries(save?.opened ?? {}))
            if (typeof at === 'number' && Number.isFinite(at)) this.opened.set(id, at);
    }

    /** Milisegundos que faltan para que el cofre vuelva a tener algo (0 = lleno, Infinity = una sola vez). */
    waitMs(chest: { id: string; secret: boolean }, refillMinutes: number, now: number): number {
        const at = this.opened.get(chest.id);
        if (at === undefined) return 0;
        if (chest.secret) return Infinity;
        // Un reloj del equipo atrasado no deja el cofre cerrado para siempre.
        if (now < at) return 0;
        return Math.max(0, at + refillMinutes * 60_000 - now);
    }

    toSave(): SiteLogSave | null {
        if (this.seen.size === 0 && this.opened.size === 0) return null;
        return {
            ...(this.seen.size ? { seen: [...this.seen] } : {}),
            ...(this.opened.size ? { opened: Object.fromEntries(this.opened) } : {}),
        };
    }
}
