// CLA-MON1 (creador, 2026-11-22: los jinetes parecen flotar sobre la montura).
// Medido en Electron (work/claude-mon1/): con el anclaje `rider_root` de las aves y la fracción
// `seatDrop`, el jinete quedaba de 23 a 42 cm por encima del lomo; en mula, tapir y caballo se
// hundía de 5 a 8 cm. En vez de afinar cifras a mano por montura, se mide una vez con dos rayos
// (lomo bajo la cadera y parte de abajo del jinete) y se corrige la altura del jinete.
// Cuando OMP-PJ-03 traiga el anclaje `Asiento` con `pose_jinete`, la medida seguirá valiendo.

/** Cuánto se hunde el jinete en la silla o el plumaje para que no parezca posado encima (m). */
export const SEAT_SINK = 0.03;
/** Fotogramas de espera tras montar, para que la postura de jinete ya esté puesta. */
export const SEAT_SETTLE_FRAMES = 12;
/** Corrección máxima, por si un rayo da en un ala o en la cabeza de la montura. */
const MAX_UP = 0.3;
const MAX_DOWN = 0.8;

/** Lo que hay que subir (positivo) o bajar al jinete para que su parte de abajo quede en el lomo. */
export function seatCorrection(back: number, riderBottom: number, sink = SEAT_SINK): number {
    return Math.min(MAX_UP, Math.max(-MAX_DOWN, back - sink - riderBottom));
}

/** Ajustes medidos en Blender sobre el asiento animado de cada modelo. Valores en metros de juego. */
export interface MountSeatFit {
    forward: number;
    height: number;
}
const MOUNT_SEATS: Readonly<Record<string, MountSeatFit>> = {
    montura_mula: { forward: 0.11, height: 0.016 },
    montura_tapir: { forward: 0.14, height: 0.060 },
    montura_caballo: { forward: 0.13, height: 0.064 },
    aguila_arpia: { forward: 0, height: -0.054 },
    diostede: { forward: 0, height: 0.010 },
    crestalba: { forward: 0, height: 0.096 },
    // En estas dos variantes un rayo vertical da en la cabeza o atraviesa la silla.
    falcopama: { forward: 0, height: 0 },
    falcopama_v2: { forward: 0, height: 0 },
    falcopama_v3: { forward: 0, height: -0.021 },
};

export function mountSeatFit(model: string | undefined): MountSeatFit | undefined {
    return model ? MOUNT_SEATS[model] : undefined;
}

/** Corrección por montura y modelo de jinete, medida una sola vez y guardada. */
export class RiderSeat {
    private key = '';
    private frames = 0;
    private done = false;
    private dy = 0;

    /** `key` cambia al cambiar de montura o de modelo de jinete; `measure` mide con la corrección actual puesta. */
    update(key: string, measure: () => { back: number; riderBottom: number } | null): number {
        if (key !== this.key) {
            this.key = key;
            this.frames = 0;
            this.done = false;
            this.dy = 0;
        }
        if (!this.done && ++this.frames >= SEAT_SETTLE_FRAMES) {
            const m = measure();
            if (m) {
                this.dy = seatCorrection(m.back, m.riderBottom - this.dy);
                this.done = true;
            }
        }
        return this.dy;
    }

    /** El asiento y la pelvis tienen una medida anatómica conocida; no hace falta esperar a los rayos. */
    calibrated(key: string): number {
        this.key = key;
        this.frames = 0;
        this.done = true;
        this.dy = -SEAT_SINK;
        return this.dy;
    }

    reset(): void {
        this.key = '';
        this.frames = 0;
        this.done = false;
        this.dy = 0;
    }

    get settled(): boolean {
        return this.done;
    }
}
