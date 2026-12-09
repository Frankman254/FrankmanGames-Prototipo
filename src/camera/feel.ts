// CAM-PUL-01: lógica pura del pulido de cámara (zoom suave, cámara baja, muros de
// interiores, cámara que sigue al caminar y fijado isométrico). Sin DOM ni Babylon.
import { distanceBeforeBlocker, type CameraBlocker } from './collision';
import { moveAngleTowards, shortestAngleDelta, wrapDegrees } from './damping';
import type { CameraPoint } from './types';

/** Valores de tacto de la cámara; los de `data/camera.json` (PROPUESTA) mandan. */
export interface CameraFeel {
    /** Factor de distancia por muesca de rueda (1.12 = 12 % por muesca). */
    zoomStepFactor: number;
    /** Muescas por segundo al mantener las teclas de zoom. */
    zoomKeyNotchesPerSecond: number;
    /** Velocidad (1/s) con la que la distancia que se ve persigue la pedida. */
    zoomRate: number;
    /** Por debajo de esta inclinación la cámara baja al ras y mira hacia arriba. */
    lowPitchStartDeg: number;
    /** Metros que sube el punto de mira en la inclinación mínima. */
    lowLookLift: number;
    /** Altura mínima sobre el terreno con la cámara al ras. */
    lowGroundClearance: number;
    /** Distancia mínima con la que la cámara se queda en interiores al entrar. */
    interiorMinDistance: number;
    /** Tope de alejamiento en casas y edificios. */
    interiorMaxDistance: number;
    /** Grados que la cámara puede subir sola para ver por encima de un muro. */
    wallLiftMaxDeg: number;
    /** Velocidad (1/s) con la que vuelve a bajar cuando el muro deja de estorbar. */
    wallLiftRate: number;
    /** Velocidad (1/s) de la subida: rápida, para no quedarse junto a la cabeza al girar contra un muro. */
    wallLiftUpRate: number;
    /** Velocidad (m/s) a partir de la cual la cámara semiautomática sigue la marcha. */
    followMinSpeed: number;
    /** Pose del fijado isométrico para apuntar hechizos. */
    lockPitchDeg: number;
    lockDistance: number;
    /** Peso del objetivo fijado en el foco (0 = personaje, 0.5 = punto medio). */
    lockTargetWeight: number;
    /** Más allá de esta distancia el objetivo deja de contar para el foco. */
    lockMaxRange: number;
}

export const DEFAULT_CAMERA_FEEL: CameraFeel = {
    zoomStepFactor: 1.12,
    zoomKeyNotchesPerSecond: 6,
    zoomRate: 6,
    lowPitchStartDeg: 14,
    lowLookLift: 1.1,
    lowGroundClearance: 0.35,
    interiorMinDistance: 12,
    interiorMaxDistance: 20,
    wallLiftMaxDeg: 70,
    wallLiftRate: 3,
    wallLiftUpRate: 10,
    followMinSpeed: 1.5,
    lockPitchDeg: 64,
    lockDistance: 22,
    lockTargetWeight: 0.4,
    lockMaxRange: 26,
};

/**
 * Muescas de rueda de un evento `wheel`. El ratón da ±100 píxeles por muesca y el
 * panel táctil muchos eventos pequeños: así los dos zoomean igual de rápido.
 * `deltaMode`: 0 píxeles, 1 líneas, 2 páginas.
 */
export function wheelNotches(deltaY: number, deltaMode = 0): number {
    if (!Number.isFinite(deltaY) || deltaY === 0) return 0;
    const raw = deltaMode === 1 ? deltaY / 3 : deltaMode === 2 ? deltaY : deltaY / 100;
    return Math.max(-1.5, Math.min(1.5, raw));
}

/** Distancia pedida tras `notches` muescas: multiplicativa, igual de cómoda de cerca y de lejos. */
export function zoomDistance(current: number, notches: number, factor: number, min: number, max: number): number {
    const next = current * Math.pow(Math.max(1.0001, factor), notches);
    return Math.min(max, Math.max(min, next));
}

/**
 * Altura extra del punto de mira con la cámara baja: de 0 en `startDeg` a `maxLift`
 * en `minDeg`. Así al ras del suelo la cámara mira hacia arriba, al cielo.
 */
export function lowLookLift(pitchDeg: number, startDeg: number, minDeg: number, maxLift: number): number {
    if (pitchDeg >= startDeg || startDeg <= minDeg) return 0;
    const t = Math.min(1, (startDeg - pitchDeg) / (startDeg - minDeg));
    return maxLift * t * t * (3 - 2 * t);
}

/** Altura mínima sobre el terreno: la normal arriba y la del ras abajo, con transición suave. */
export function groundClearanceAt(
    pitchDeg: number,
    startDeg: number,
    minDeg: number,
    normal: number,
    low: number,
): number {
    if (pitchDeg >= startDeg || startDeg <= minDeg) return normal;
    const t = Math.min(1, (startDeg - pitchDeg) / (startDeg - minDeg));
    return normal + (low - normal) * t;
}

/**
 * Distancia más larga, hasta `distance`, a la que la cámara queda por encima del
 * terreno en todo el tramo desde el pivote. Con la cámara baja se acerca en vez de
 * atravesar una loma; `minDistance` es lo mínimo que se acerca.
 */
export function groundSafeDistance(
    origin: CameraPoint,
    dir: CameraPoint,
    distance: number,
    sample: (x: number, z: number) => number,
    clearance: number,
    minDistance = 0.5,
): number {
    const at = (t: number): { y: number; ground: number } => ({
        y: origin.y + dir.y * t,
        ground: sample(origin.x + dir.x * t, origin.z + dir.z * t),
    });
    // 1) El rayo no puede meterse en el terreno (una loma entre el personaje y la cámara).
    const steps = Math.max(8, Math.ceil(distance / 0.5));
    let limit = distance;
    for (let i = 1; i <= steps; i++) {
        const t = (distance * i) / steps;
        const p = at(t);
        if (p.y < p.ground) {
            limit = (distance * (i - 1)) / steps;
            break;
        }
    }
    // 2) La cámara queda al menos `clearance` por encima del suelo que tiene debajo.
    for (let t = limit; t > minDistance; t -= 0.25) {
        const p = at(t);
        if (p.y >= p.ground + clearance) return t;
    }
    return Math.min(distance, minDistance);
}

/** Dirección de la cámara desde el foco para un giro e inclinación. */
export function cameraDirection(yawDeg: number, pitchDeg: number): CameraPoint {
    const pitch = (pitchDeg * Math.PI) / 180;
    const yaw = (yawDeg * Math.PI) / 180;
    return { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
}

/**
 * Grados que hay que subir la cámara para que ningún muro tape el rayo hasta
 * `distance`. En interiores la cámara sube por encima del muro en vez de pegarse a
 * la cabeza. Si ni subiendo `maxLiftDeg` se libra, devuelve la subida que más aleja.
 */
export function wallLiftDeg(
    origin: CameraPoint,
    yawDeg: number,
    pitchDeg: number,
    distance: number,
    blockers: readonly CameraBlocker[],
    maxPitchDeg: number,
    maxLiftDeg: number,
    padding = 0.35,
): number {
    if (blockers.length === 0) return 0;
    const reach = (lift: number): number => {
        const d = cameraDirection(yawDeg, Math.min(maxPitchDeg, pitchDeg + lift));
        return distanceBeforeBlocker({ ...origin, dx: d.x, dy: d.y, dz: d.z }, distance, blockers, padding);
    };
    const enough = distance * 0.97;
    if (reach(0) >= enough) return 0;
    const top = Math.max(0, Math.min(maxLiftDeg, maxPitchDeg - pitchDeg));
    let best = 0;
    let bestReach = reach(0);
    for (let lift = 2; lift <= top + 1e-6; lift += 2) {
        const r = reach(lift);
        if (r >= enough) return lift;
        if (r > bestReach + 0.25) {
            best = lift;
            bestReach = r;
        }
    }
    return best;
}

/**
 * Cámara semiautomática: gira despacio para quedar detrás de la marcha. No gira
 * si el personaje va casi de frente a la cámara (evita el volteo al recular) ni
 * por debajo de `minSpeed`. Frena al acercarse al giro ideal, sin cortes.
 */
export function followHeadingYaw(
    yawDeg: number,
    velocity: { x: number; z: number },
    turnRateDeg: number,
    dt: number,
    minSpeed: number,
): number {
    const speed = Math.hypot(velocity.x, velocity.z);
    if (speed < minSpeed || !(dt > 0)) return yawDeg;
    const ideal = wrapDegrees((Math.atan2(velocity.x, velocity.z) * 180) / Math.PI);
    const delta = Math.abs(shortestAngleDelta(yawDeg, ideal));
    if (delta > 150) return yawDeg;
    const ease = Math.min(1, delta / 35);
    return moveAngleTowards(yawDeg, ideal, turnRateDeg * ease * dt);
}

/** Foco del fijado: el personaje, desplazado hacia el objetivo si está a tiro. */
export function lockFocus(
    player: CameraPoint,
    target: { x: number; z: number } | null,
    weight: number,
    maxRange: number,
): CameraPoint {
    if (!target) return player;
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    if (Math.hypot(dx, dz) > maxRange) return player;
    const w = Math.max(0, Math.min(0.5, weight));
    return { x: player.x + dx * w, y: player.y, z: player.z + dz * w };
}

/** Distancia del fijado: la isométrica, o más si hace falta para ver al objetivo. */
export function lockDistance(
    player: { x: number; z: number },
    target: { x: number; z: number } | null,
    base: number,
    maxRange: number,
): number {
    if (!target) return base;
    const sep = Math.hypot(target.x - player.x, target.z - player.z);
    if (sep > maxRange) return base;
    return Math.max(base, 10 + sep * 1.1);
}
