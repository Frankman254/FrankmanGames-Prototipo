// CAM-PUL-01: zona muerta del clic para moverse. Lógica pura (sin DOM) para poder probarla.

export interface ClickMoveFeel {
    /** Radio (m) alrededor del personaje en el que un clic no lo mueve. */
    clickDeadZone: number;
    /** Al mantener el clic, metros que debe cambiar el destino para volver a trazar la ruta. */
    holdRepathMinDistance: number;
}

export const DEFAULT_CLICK_MOVE_FEEL: ClickMoveFeel = { clickDeadZone: 0.9, holdRepathMinDistance: 0.6 };

interface P2 {
    x: number;
    y: number;
}

/** ¿Un clic en `point` debe mover al personaje que está en `player`? */
export function clickMovesPlayer(player: P2, point: P2, feel: ClickMoveFeel): boolean {
    return Math.hypot(point.x - player.x, point.y - player.y) >= feel.clickDeadZone;
}

/**
 * Al mantener el botón, el destino sigue al cursor. No se vuelve a trazar si el
 * cursor está sobre el personaje (zona muerta) ni si el destino apenas cambia:
 * así no da tirones ni gira a cada fotograma.
 */
export function holdShouldRepath(
    player: P2,
    currentTarget: P2 | null,
    point: P2,
    feel: ClickMoveFeel,
): boolean {
    if (!clickMovesPlayer(player, point, feel)) return false;
    if (!currentTarget) return true;
    return Math.hypot(point.x - currentTarget.x, point.y - currentTarget.y) >= feel.holdRepathMinDistance;
}
