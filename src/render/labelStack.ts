// ROTULOS-02: los carteles de nombre no se pisan. El más bajo en pantalla se queda en su sitio y
// los que lo tapan suben lo justo. Puro: sin Babylon.

/**
 * Un cartel visto por la cámara: `across` y `up` sobre sus ejes derecho y vertical, en metros
 * vistos a 10 m (`labelInView`), para comparar carteles cercanos con lejanos.
 */
export interface StackedLabel {
    across: number;
    up: number;
    width: number;
    /** Cuánto ocupa por debajo y por encima de `up` (lo de encima cuenta el signo de misión). */
    below: number;
    above: number;
    /** Medio alto del nombre solo, que es lo que debe librar la barra de arriba. */
    text?: number;
    /** Lo más que puede bajar para librarla. */
    maxDrop?: number;
}

/** Aire entre dos carteles. */
const GAP = 0.06;

/** Cuánto sube cada cartel (en metros de pantalla, mismo orden) para no pisar a otro. */
export function stackLabels(labels: readonly StackedLabel[], maxLift = 3, ceiling = Infinity): number[] {
    const byHeight = labels.map((_, i) => i).sort((a, b) => labels[a]!.up - labels[b]!.up || a - b);
    // Quien lleva moneda o signo encima ocupa mucho: a veces conviene que suba él y no el vecino.
    const tallLast = [...byHeight].sort((a, b) => labels[a]!.above - labels[b]!.above);
    const [first, second] = [liftsInOrder(labels, byHeight), liftsInOrder(labels, tallLast)];
    const lifts = Math.max(0, ...second) < Math.max(0, ...first) - 1e-6 ? second : first;
    // Un corro muy apretado: mejor que se pisen a que el nombre se vaya lejos de su dueño.
    return underCeiling(
        labels,
        lifts.map((l) => (l <= maxLift ? l : 0)),
        ceiling,
    );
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

/**
 * ROTULOS-03: de arriba abajo, baja lo que quede tras la barra y lo que ese cartel empuje. Quien
 * tendría que bajar más de `maxDrop` ya está fuera de la vista y se queda donde estaba.
 */
function underCeiling(labels: readonly StackedLabel[], lifts: number[], ceiling: number): number[] {
    if (ceiling === Infinity) return lifts;
    const lowered: { label: StackedLabel; up: number }[] = [];
    const order = labels.map((_, i) => i).sort((a, b) => labels[b]!.up + lifts[b]! - labels[a]!.up - lifts[a]!);
    for (const i of order) {
        const l = labels[i]!;
        const start = l.up + lifts[i]!;
        let up = Math.min(start, ceiling - (l.text ?? l.above));
        for (const o of lowered) {
            if (Math.abs(l.across - o.label.across) >= (l.width + o.label.width) / 2) continue;
            up = Math.min(up, o.up - o.label.below - GAP - l.above);
        }
        if (up >= start || l.up - up > (l.maxDrop ?? 0)) continue;
        lifts[i] = up - l.up;
        lowered.push({ label: l, up });
    }
    return lifts;
}

/** Alto de la barra de zona, en píxeles, con un poco de aire. */
const TOP_BAR = 36;

/** Altura de la barra de arriba en las unidades de `StackedLabel`. */
export function topBarCeiling(fov: number, screenHeight: number): number {
    return screenHeight > 0 ? (1 - (2 * TOP_BAR) / screenHeight) * 10 * Math.tan(fov / 2) : Infinity;
}

/**
 * ROTULOS-03: dónde ve la cámara un punto. `scale` pasa de metros en su sitio a metros vistos a
 * 10 m: un cartel a 5 m ocupa en pantalla el doble que uno igual a 10 m. Es 0 detrás de la cámara.
 */
export function labelInView(
    view: ArrayLike<number>,
    p: { x: number; y: number; z: number },
): { across: number; up: number; depth: number; scale: number } {
    const axis = (i: number): number => view[i]! * p.x + view[i + 4]! * p.y + view[i + 8]! * p.z + view[i + 12]!;
    const depth = axis(2);
    return { across: axis(0), up: axis(1), depth, scale: depth > 0.1 ? 10 / depth : 0 };
}

/** Más cerca que esto, el cartel deja de crecer: pegado a la cámara tapaba media pantalla. */
const NEAREST = 11;

/** REVISION-04: por cuánto se encoge un cartel a `depth` metros de la cámara. */
export function nearShrink(depth: number): number {
    return depth > 0 ? Math.min(1, depth / NEAREST) : 1;
}
