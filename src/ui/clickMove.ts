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
export function holdShouldRepath(player: P2, currentTarget: P2 | null, point: P2, feel: ClickMoveFeel): boolean {
    if (!clickMovesPlayer(player, point, feel)) return false;
    if (!currentTarget) return true;
    return Math.hypot(point.x - currentTarget.x, point.y - currentTarget.y) >= feel.holdRepathMinDistance;
}

/**
 * JUG-04 / ARQ-05: el clic en el suelo ataca si cae a menos de `radius` de un
 * enemigo vivo; devuelve el id del más cercano o `null`. A un PNJ se le habla
 * clicando su malla (CLA-NPC-01), no por proximidad.
 */
export function enemyNearClick(
    enemies: Iterable<{ id: number; pos: P2; state: string }>,
    point: P2,
    radius: number,
): number | null {
    let bestId: number | null = null;
    let bestDist = radius;
    for (const e of enemies) {
        if (e.state === 'dead') continue;
        const d = Math.hypot(e.pos.x - point.x, e.pos.y - point.y);
        if (d < bestDist) {
            bestDist = d;
            bestId = e.id;
        }
    }
    return bestId;
}
