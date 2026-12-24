// PN1-26: luciérnagas (cocuyos) de ambiente. Puro: sin DOM ni render.
// Cada enjambre reparte sus luces con una semilla fija; cada luz deriva alrededor de su sitio
// y parpadea con su propio periodo. El brillo de todas sube al anochecer y baja al amanecer.
import { Rng } from '../core/rng';

export interface FireflySwarm {
    id: string;
    x: number;
    /** z del mundo. */
    y: number;
    radius: number;
    count: number;
    height: [number, number];
}

export interface FirefliesDef {
    seed: number;
    /** Fracción del día que dura el encendido (antes de la noche) y el apagado (después). */
    fade: number;
    drawDistance: number;
    color: [number, number, number];
    size: number;
    drift: { radius: number; speed: number };
    blink: { period: [number, number]; on: number };
    swarms: FireflySwarm[];
}

/** Una luz: su sitio de reposo y lo que la hace distinta de las vecinas. */
export interface Firefly {
    x: number;
    z: number;
    /** Altura sobre el suelo. */
    lift: number;
    phase: number;
    period: number;
    /** Frecuencias de la deriva en x, y, z. */
    fx: number;
    fy: number;
    fz: number;
}

const num = (o: Record<string, unknown>, k: string, where: string): number => {
    const v = o[k];
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`[fireflies] ${where}.${k} debe ser un número`);
    return v;
};
const pair = (o: Record<string, unknown>, k: string, where: string): [number, number] => {
    const v = o[k];
    if (!Array.isArray(v) || v.length !== 2 || v.some((n) => typeof n !== 'number') || v[0] > v[1])
        throw new Error(`[fireflies] ${where}.${k} debe ser [mín, máx]`);
    return [v[0], v[1]];
};

/** Lee y valida `data/fireflies.json`. */
export function loadFireflies(raw: unknown): FirefliesDef {
    const o = raw as Record<string, unknown>;
    const drift = o['drift'] as Record<string, unknown>;
    const blink = o['blink'] as Record<string, unknown>;
    const color = o['color'] as number[];
    if (!Array.isArray(color) || color.length !== 3) throw new Error('[fireflies] color debe ser [r, g, b]');
    const ids = new Set<string>();
    const swarms = (o['swarms'] as Record<string, unknown>[]).map((s, i) => {
        const where = `swarms[${i}]`;
        const id = s['id'];
        if (typeof id !== 'string' || ids.has(id)) throw new Error(`[fireflies] ${where}.id falta o se repite`);
        ids.add(id);
        const count = num(s, 'count', where);
        if (!Number.isInteger(count) || count < 1 || count > 400) throw new Error(`[fireflies] ${where}.count fuera de 1–400`);
        return { id, x: num(s, 'x', where), y: num(s, 'y', where), radius: num(s, 'radius', where), count, height: pair(s, 'height', where) };
    });
    const fade = num(o, 'fade', 'fireflies');
    if (fade <= 0 || fade >= 0.25) throw new Error('[fireflies] fade fuera de (0, 0,25)');
    return {
        seed: num(o, 'seed', 'fireflies'),
        fade,
        drawDistance: num(o, 'drawDistance', 'fireflies'),
        color: [color[0]!, color[1]!, color[2]!],
        size: num(o, 'size', 'fireflies'),
        drift: { radius: num(drift, 'radius', 'drift'), speed: num(drift, 'speed', 'drift') },
        blink: { period: pair(blink, 'period', 'blink'), on: num(blink, 'on', 'blink') },
        swarms,
    };
}

/** Las luces de un enjambre, siempre las mismas para la misma semilla. */
export function swarmFireflies(def: FirefliesDef, swarm: FireflySwarm): Firefly[] {
    let h = def.seed >>> 0;
    for (const c of swarm.id) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
    const rng = new Rng(h);
    const out: Firefly[] = [];
    for (let i = 0; i < swarm.count; i++) {
        // Más luces hacia el centro, sin vaciar el borde.
        const r = swarm.radius * Math.sqrt(rng.next()) ** 1.2;
        const a = rng.next() * Math.PI * 2;
        out.push({
            x: swarm.x + Math.cos(a) * r,
            z: swarm.y + Math.sin(a) * r,
            lift: swarm.height[0] + (swarm.height[1] - swarm.height[0]) * rng.next(),
            phase: rng.next(),
            period: def.blink.period[0] + (def.blink.period[1] - def.blink.period[0]) * rng.next(),
            fx: 0.6 + rng.next() * 0.8,
            fy: 0.5 + rng.next() * 0.7,
            fz: 0.6 + rng.next() * 0.8,
        });
    }
    return out;
}

const smooth = (e0: number, e1: number, x: number): number => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
};

/**
 * Brillo de las luciérnagas a la hora `t` (0 = medianoche): 0 de día, 1 de noche, con una rampa de
 * `fade` antes de que empiece la noche y otra después de que acabe.
 */
export function fireflyGlow(def: Pick<FirefliesDef, 'fade'>, night: { start: number; end: number }, t: number): number {
    const wrap = (v: number): number => v - Math.floor(v);
    const inNight = night.start > night.end ? t >= night.start || t < night.end : t >= night.start && t < night.end;
    if (inNight) return 1;
    // Fracción de día que falta para que empiece la noche y la que pasó desde que acabó.
    const toStart = wrap(night.start - t);
    const sinceEnd = wrap(t - night.end);
    return Math.max(1 - smooth(0, def.fade, toStart), 1 - smooth(0, def.fade, sinceEnd));
}

/** Posición y encendido (0–1) de una luz a los `seconds` de juego. `ground` es la altura del suelo bajo su sitio. */
export function fireflyAt(
    def: Pick<FirefliesDef, 'drift' | 'blink'>,
    f: Firefly,
    ground: number,
    seconds: number,
): { x: number; y: number; z: number; light: number } {
    const w = def.drift.speed * seconds;
    const r = def.drift.radius;
    const cycle = (seconds / f.period + f.phase) % 1;
    // Encendida la fracción `on` del ciclo, con subida y bajada suaves.
    const on = def.blink.on;
    const light = cycle < on ? Math.sin((cycle / on) * Math.PI) : 0;
    return {
        x: f.x + Math.sin(w * f.fx + f.phase * 6.283) * r,
        y: ground + f.lift + Math.sin(w * f.fy * 1.3 + f.phase * 3.1) * r * 0.4,
        z: f.z + Math.cos(w * f.fz + f.phase * 4.7) * r,
        light,
    };
}
