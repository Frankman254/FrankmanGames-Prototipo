// TRAZOS-01 (creador, 2027-01-01): una mejora propia de las características base, hasta 100 en cada una.
// Cada jefe vencido deja trazos para el dibujo del personaje. Unos son fijos y otros van frescos: se
// pierden al caer y se fijan al llegar a una Piedra Pintada. Encadenar jefes distintos sin pasar por una
// piedra da más frescos. Cifras en `data/rpg/strokes.json`. Puro: ni DOM ni Babylon.
import raw from '../../data/rpg/strokes.json';
import { PRIMARY_STATS, type PrimaryStat } from './contracts';

export interface StrokeRules {
    cap: number;
    sure: number;
    fresh: readonly number[];
    perChallenge: number;
    levelGap: number;
}

export const STROKES: StrokeRules = raw;

export interface StrokeSave {
    /** Fijos y sin pintar. */
    sure?: number;
    fresh?: number;
    /** Jefes distintos vencidos desde la última piedra o caída. */
    chain?: string[];
    /** Jefes vencidos alguna vez. */
    beaten?: string[];
    drawn?: Partial<Record<PrimaryStat, number>>;
}

/** Lo que dejó un jefe. */
export interface StrokeGain {
    sure: number;
    fresh: number;
}

const whole = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
const names = (v: unknown): string[] =>
    Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [];

export class StrokeBook {
    sure: number;
    fresh: number;
    readonly chain: string[];
    readonly beaten: Set<string>;
    readonly drawn: Partial<Record<PrimaryStat, number>> = {};

    constructor(
        save?: StrokeSave,
        readonly rules: StrokeRules = STROKES,
    ) {
        this.sure = whole(save?.sure);
        this.fresh = whole(save?.fresh);
        this.chain = names(save?.chain);
        this.beaten = new Set(names(save?.beaten));
        for (const s of PRIMARY_STATS) {
            const n = Math.min(rules.cap, whole(save?.drawn?.[s]));
            if (n > 0) this.drawn[s] = n;
        }
    }

    /** Frescos que dará el próximo jefe que no esté ya en la cadena. */
    nextFresh(): number {
        const f = this.rules.fresh;
        return f[Math.min(this.chain.length, f.length - 1)] ?? 0;
    }

    /** Un jefe vencido; `null` si queda demasiado por debajo del jugador y ya se le había vencido. */
    boss(id: string, bossLevel: number, playerLevel: number): StrokeGain | null {
        if (this.beaten.has(id) && bossLevel < playerLevel - this.rules.levelGap) return null;
        this.beaten.add(id);
        // Repetir el mismo jefe no alarga la cadena: solo da lo fijo.
        const again = this.chain.includes(id);
        const gain = { sure: this.rules.sure, fresh: again ? 0 : this.nextFresh() };
        if (!again) this.chain.push(id);
        this.sure += gain.sure;
        this.fresh += gain.fresh;
        return gain;
    }

    /** Retos cumplidos contra el jefe: más frescos. */
    challenges(done: number): number {
        const n = whole(done) * this.rules.perChallenge;
        this.fresh += n;
        return n;
    }

    /** Llegó a una Piedra Pintada: lo fresco se fija y la cadena vuelve a empezar. */
    fix(): number {
        const n = this.fresh;
        this.sure += n;
        this.fresh = 0;
        this.chain.length = 0;
        return n;
    }

    /** Cayó: pierde lo fresco y la cadena, nunca lo fijo ni lo pintado. */
    fall(): number {
        const n = this.fresh;
        this.fresh = 0;
        this.chain.length = 0;
        return n;
    }

    /** Pinta hasta `n` trazos en una característica; devuelve cuántos entraron. */
    draw(stat: PrimaryStat, n: number): number {
        if (!PRIMARY_STATS.includes(stat)) return 0;
        const have = this.drawn[stat] ?? 0;
        const put = Math.min(whole(n), this.sure, this.rules.cap - have);
        if (put <= 0) return 0;
        this.sure -= put;
        this.drawn[stat] = have + put;
        return put;
    }

    /** Borra el dibujo entero y devuelve sus trazos. */
    erase(): number {
        let n = 0;
        for (const s of PRIMARY_STATS) {
            n += this.drawn[s] ?? 0;
            delete this.drawn[s];
        }
        this.sure += n;
        return n;
    }

    toSave(): StrokeSave | null {
        if (!this.sure && !this.fresh && !this.beaten.size && !Object.keys(this.drawn).length) return null;
        return {
            sure: this.sure,
            fresh: this.fresh,
            chain: [...this.chain],
            beaten: [...this.beaten],
            drawn: { ...this.drawn },
        };
    }
}
