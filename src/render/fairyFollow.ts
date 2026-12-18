// HADA-01: hada guía. Lógica pura (sin Babylon): a dónde vuela y de qué color brilla.
// Sólo render: no toca la simulación ni el combate. Cifras PROPUESTA en `data/fairy.json`.
//
// Creador (2026-12-09): «no debe ser tan robusta, debe tener libertad de movimiento en cierto
// rango al rededor del personaje y no debe ser predecible ni bruscos sus movimientos». Por eso
// el hada no tiene un punto fijo: deambula dentro de un anillo alrededor del personaje siguiendo
// un ruido suave que no se repite, y llega a él con un resorte amortiguado de velocidad acotada.

export type Rgb = [number, number, number];

export interface FairyDef {
    /** Modelo de `assets/models/` (CDX-HADA-01). */
    model: string;
    /** Escala del modelo (0,25 m de envergadura a escala 1). */
    scale: number;
    /**
     * Zona por la que deambula junto al personaje: anillo entre `minRadius` y `radius` (m) y
     * altura entre `heightMin` y `heightMax` sobre la cabeza (negativo = por debajo).
     * `drift`: cuántas vueltas del ruido por segundo (más alto = más inquieta).
     */
    wander: { radius: number; minRadius: number; heightMin: number; heightMax: number; drift: number };
    /** Resorte: rigidez (1/s²), amortiguación (1/s) y velocidad máxima (m/s). */
    spring: { stiffness: number; damping: number; maxSpeed: number };
    /** Al volar al objetivo: radio en que revolotea sobre él y velocidad máxima. */
    target: { above: number; radius: number; maxSpeed: number };
    /** Rapidez del cambio de color (1/s). */
    colorRate: number;
    colors: { follow: Rgb; target: Rgb };
    /** HADA-02: skins elegibles en la mochila y muestras de color del brillo. */
    skins: { id: string; name: string; model: string; tintBody?: boolean }[];
    palette: string[];
    /** Tamaño del halo (m). */
    halo: number;
    /** Luz propia del hada (toma su color). */
    light: { intensity: number; range: number; color: Rgb };
    /** Luz de prueba sobre los enemigos vivos más cercanos. */
    enemyLight: { count: number; intensity: number; range: number; color: Rgb; height: number; maxDistance: number };
}

export interface Vec3 {
    x: number;
    y: number;
    z: number;
}

/** Objetivo fijado: posición del suelo bajo él y su altura. */
export interface FairyTarget {
    x: number;
    z: number;
    ground: number;
    height: number;
}

/**
 * Ruido suave en [-1, 1]: suma de senos con frecuencias que no guardan proporción entre sí, así
 * el recorrido no se repite a la vista. `seed` separa los ejes.
 */
export function smoothNoise(t: number, seed: number): number {
    const a = Math.sin(t * 0.731 + seed * 1.93);
    const b = Math.sin(t * 1.377 + seed * 4.11);
    const c = Math.sin(t * 2.239 + seed * 7.37);
    return a * 0.5 + b * 0.32 + c * 0.18;
}

/** Desplazamiento del deambular en el instante `time` (relativo al personaje). */
export function wanderOffset(def: FairyDef, time: number): Vec3 {
    const w = def.wander;
    const t = time * w.drift;
    // Ángulo que avanza y retrocede sin patrón; radio que respira dentro del anillo.
    const angle = t * 0.3 + 3.6 * smoothNoise(t, 1);
    const r = w.minRadius + (w.radius - w.minRadius) * (0.5 + 0.5 * smoothNoise(t, 2));
    const h = w.heightMin + (w.heightMax - w.heightMin) * (0.5 + 0.5 * smoothNoise(t, 3));
    return { x: Math.cos(angle) * r, y: h, z: Math.sin(angle) * r };
}

/** Punto al que tiende el hada: alrededor del personaje o, con objetivo, sobre el enemigo. */
export function fairyGoal(
    def: FairyDef,
    player: Vec3,
    playerHeight: number,
    target: FairyTarget | null,
    time: number,
): Vec3 {
    const o = wanderOffset(def, time);
    if (target) {
        const k = def.target.radius / Math.max(1e-6, def.wander.radius);
        return {
            x: target.x + o.x * k,
            y: target.ground + target.height + def.target.above + o.y * 0.3,
            z: target.z + o.z * k,
        };
    }
    return { x: player.x + o.x, y: player.y + playerHeight + o.y, z: player.z + o.z };
}

export interface FairyMotion {
    pos: Vec3;
    vel: Vec3;
}

/**
 * Un paso del resorte amortiguado hacia `goal`, con la velocidad acotada: nunca da saltos,
 * acelera y frena con suavidad. Muta y devuelve `m`.
 */
export function springStep(
    m: FairyMotion,
    goal: Vec3,
    stiffness: number,
    damping: number,
    maxSpeed: number,
    dt: number,
): FairyMotion {
    const h = Math.min(Math.max(0, dt), 0.1);
    // Subpasos para que el resorte sea estable aunque el fotograma sea largo.
    const n = Math.max(1, Math.ceil(h / (1 / 120)));
    const s = h / n;
    for (let i = 0; i < n; i++) {
        m.vel.x += ((goal.x - m.pos.x) * stiffness - m.vel.x * damping) * s;
        m.vel.y += ((goal.y - m.pos.y) * stiffness - m.vel.y * damping) * s;
        m.vel.z += ((goal.z - m.pos.z) * stiffness - m.vel.z * damping) * s;
        const sp = Math.hypot(m.vel.x, m.vel.y, m.vel.z);
        if (sp > maxSpeed) {
            const k = maxSpeed / sp;
            m.vel.x *= k;
            m.vel.y *= k;
            m.vel.z *= k;
        }
        m.pos.x += m.vel.x * s;
        m.pos.y += m.vel.y * s;
        m.pos.z += m.vel.z * s;
    }
    return m;
}

/**
 * PN1-03: el hada viaja con el personaje. Suma a su posición lo que el personaje se movió
 * desde el fotograma anterior, así el resorte sólo se ocupa del revoloteo alrededor de él y
 * nunca se queda atrás, corra o vaya montado. Devuelve el desplazamiento sumado. Muta `m`.
 */
export function carryWithPlayer(m: FairyMotion, prev: Vec3, player: Vec3): Vec3 {
    const d = { x: player.x - prev.x, y: player.y - prev.y, z: player.z - prev.z };
    m.pos.x += d.x;
    m.pos.y += d.y;
    m.pos.z += d.z;
    return d;
}

/**
 * Si el personaje se aleja de golpe (teletransporte, cambio de piso), el hada aparece a su
 * lado en lugar de cruzar el mapa volando.
 */
export function needsSnap(pos: Vec3, player: Vec3, maxDistance: number): boolean {
    return Math.hypot(pos.x - player.x, pos.z - player.z) > maxDistance;
}

/** Mezcla 0 (seguir) → 1 (objetivo) hacia `on`. */
export function blendToward(blend: number, on: boolean, rate: number, dt: number): number {
    const step = rate * Math.max(0, dt);
    return on ? Math.min(1, blend + step) : Math.max(0, blend - step);
}

export function fairyColor(def: FairyDef, blend: number, follow: Rgb = def.colors.follow): Rgb {
    const a = follow;
    const b = def.colors.target;
    const t = Math.min(1, Math.max(0, blend));
    if (t <= 0) return [a[0], a[1], a[2]];
    if (t >= 1) return [b[0], b[1], b[2]];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
