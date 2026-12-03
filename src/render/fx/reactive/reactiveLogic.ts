// Lógica pura de los efectos reactivos al audio (VIBRIX-VFX-01): forma base,
// modulación, LOD por distancia y pool de ondas. Sin Babylon, para probarla.
//
// Regla: la señal solo **suma** sobre una forma base. Con los efectos apagados
// o en silencio, cada efecto vuelve exactamente a su base: el indicador de
// juego (anillo del área, contorno del portal) no desaparece nunca.

export type ReactiveLod = 'full' | 'reduced' | 'off';

/** Distancias (m) a la cámara a partir de las que se baja el detalle. */
export const LOD_DISTANCES = { reduced: 28, off: 60 } as const;

export function lodFor(distance: number): ReactiveLod {
    if (!(distance < LOD_DISTANCES.off)) return 'off';
    return distance < LOD_DISTANCES.reduced ? 'full' : 'reduced';
}

/** Cuánto de la señal llega al efecto según su LOD. */
export function lodWeight(lod: ReactiveLod): number {
    return lod === 'full' ? 1 : lod === 'reduced' ? 0.5 : 0;
}

/**
 * `base + amount · señal`, con la señal recortada a 0–1. Si `enabled` es falso
 * devuelve `base` exacto.
 */
export function modulate(base: number, signal: number, amount: number, enabled: boolean): number {
    if (!enabled || !(signal > 0)) return base;
    return base + amount * Math.min(1, signal);
}

/** Onda que crece y se apaga. `age` < 0 = libre. */
export interface Ring {
    age: number;
    power: number;
}

/**
 * Pool fijo de ondas (sin asignar en el bucle): dispara una nueva cuando
 * aumenta el contador de golpes y ha pasado el enfriamiento.
 */
export class RingPool {
    readonly rings: Ring[];
    private lastPulses = 0;
    private cool = 0;

    constructor(
        size: number,
        readonly lifeSec: number,
        readonly cooldownSec: number,
    ) {
        this.rings = Array.from({ length: size }, () => ({ age: -1, power: 0 }));
    }

    /** Avanza; `pulses` es el contador de golpes de `AudioSignals`. Devuelve cuántas ondas hay vivas. */
    update(dt: number, pulses: number, power: number, enabled: boolean): number {
        this.cool -= dt;
        const fresh = pulses !== this.lastPulses;
        this.lastPulses = pulses;
        if (enabled && fresh && this.cool <= 0) {
            this.cool = this.cooldownSec;
            this.spawn(power);
        }
        let alive = 0;
        for (const r of this.rings) {
            if (r.age < 0) continue;
            r.age += dt;
            if (r.age >= this.lifeSec) r.age = -1;
            else alive++;
        }
        return alive;
    }

    /** Dispara una onda (reutiliza la más vieja si están todas ocupadas). */
    spawn(power: number): void {
        let pick = this.rings[0]!;
        for (const r of this.rings) {
            if (r.age < 0) {
                pick = r;
                break;
            }
            if (r.age > pick.age) pick = r;
        }
        pick.age = 0;
        pick.power = Math.max(0, Math.min(1, power));
    }

    clear(): void {
        for (const r of this.rings) r.age = -1;
    }
}

/** Progreso 0–1 de una onda y su opacidad (sube rápido, se apaga lento). */
export function ringShape(age: number, life: number): { t: number; alpha: number } {
    const t = Math.max(0, Math.min(1, age / life));
    const alpha = t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9;
    return { t, alpha: Math.max(0, alpha) };
}
