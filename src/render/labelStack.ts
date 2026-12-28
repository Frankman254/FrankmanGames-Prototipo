// ROTULOS-02: los carteles de nombre no se pisan. El más bajo en pantalla se queda en su sitio y
// los que lo tapan suben lo justo. Puro: sin Babylon.

/** Un cartel visto por la cámara: `across` y `up` en metros sobre sus ejes derecho y vertical. */
export interface StackedLabel {
    across: number;
    up: number;
    width: number;
    /** Cuánto ocupa por debajo y por encima de `up` (lo de encima cuenta el signo de misión). */
    below: number;
    above: number;
}

/** Aire entre dos carteles. */
const GAP = 0.06;

/** Cuánto sube cada cartel (en metros de pantalla, mismo orden) para no pisar a otro. */
export function stackLabels(labels: readonly StackedLabel[], maxLift = 3): number[] {
    const byHeight = labels.map((_, i) => i).sort((a, b) => labels[a]!.up - labels[b]!.up || a - b);
    // Quien lleva moneda o signo encima ocupa mucho: a veces conviene que suba él y no el vecino.
    const tallLast = [...byHeight].sort((a, b) => labels[a]!.above - labels[b]!.above);
    const [first, second] = [liftsInOrder(labels, byHeight), liftsInOrder(labels, tallLast)];
    const lifts = Math.max(0, ...second) < Math.max(0, ...first) - 1e-6 ? second : first;
    // Un corro muy apretado: mejor que se pisen a que el nombre se vaya lejos de su dueño.
    return lifts.map((l) => (l <= maxLift ? l : 0));
}

function liftsInOrder(labels: readonly StackedLabel[], order: readonly number[]): number[] {
    const lifts = labels.map(() => 0);
    const placed: number[] = [];
    for (const i of order) {
        const l = labels[i]!;
        let up = l.up;
        // Cada subida puede llevarlo contra otro ya puesto: se repasa hasta que no choque.
        for (let again = true; again;) {
            again = false;
            for (const j of placed) {
                const o = labels[j]!;
                const oUp = o.up + lifts[j]!;
                if (Math.abs(l.across - o.across) >= (l.width + o.width) / 2) continue;
                if (up - l.below >= oUp + o.above + GAP - 1e-6 || up + l.above <= oUp - o.below) continue;
                up = oUp + o.above + GAP + l.below;
                again = true;
            }
        }
        lifts[i] = up - l.up;
        placed.push(i);
    }
    return lifts;
}
