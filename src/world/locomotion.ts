// Selección de marcha del jugador (2026-11-12). Los GLB del héroe traen el
// clip «Caminar» y el juego nunca lo pedía: pasaba de reposo a correr sea
// cual sea la velocidad (ralentizado por peso, clima o formas). La regla vive
// aquí, pura y sin escena, para poder probarla: velocidad baja → walk, alta →
// run, y una banda de histéresis que impide el parpadeo cuando el jugador
// baila justo sobre el umbral. No cambia ninguna velocidad de la simulación.
export type Gait = 'walk' | 'run';

/**
 * Fracciones del paso natural de correr del modelo (`runSpeed` de
 * data/assets.json). Para volver a correr hay que superar `runEnter`; para
 * caer a andar basta bajar de `runExit`. Con el héroe (2,75 m/s): corre si
 * va a ≥2,34 y anda por debajo de 2,06; entre medias conserva la marcha.
 */
export const GAIT_BAND = { runEnter: 0.85, runExit: 0.75 } as const;

/**
 * Marcha del siguiente tramo andado. `canWalk` es falso si el modelo no tiene
 * clip propio de caminar: entonces se conserva el comportamiento antiguo
 * (siempre correr) sin tocar nada más. `naturalRun ≤ 0` (modelo sin datos)
 * también corre: sin referencia no hay banda.
 */
export function pickGait(prev: Gait, speed: number, naturalRun: number, canWalk: boolean): Gait {
    if (!canWalk || naturalRun <= 0) return 'run';
    const r = speed / naturalRun;
    if (prev === 'run') return r < GAIT_BAND.runExit ? 'walk' : 'run';
    return r >= GAIT_BAND.runEnter ? 'run' : 'walk';
}

/** Un estilo de marcha: su clip, la velocidad (m/s) a la que va a su ritmo y desde cuál se usa. */
export interface Stride {
    clip: string;
    speed: number;
    from: number;
}

/** Margen (fracción) que hay que rebasar para cambiar de estilo: sin él parpadearía justo en el corte. */
export const STRIDE_MARGIN = 0.04;

/**
 * MARCHA-02 (creador, 2026-12-29): «conforme se aumenta la velocidad se aumentaría la inclinacion».
 * Estilo que toca a `speed`, con `strides` ordenados por `from`; `prev` es el índice en uso (-1 si
 * no había ninguno).
 */
export function pickStride(strides: readonly Stride[], prev: number, speed: number): number {
    let at = 0;
    for (let i = 1; i < strides.length; i++) {
        const from = strides[i]!.from;
        // Subir pide pasar el corte con holgura; bajar, quedarse por debajo con holgura.
        const cut = prev < 0 ? from : prev >= i ? from * (1 - STRIDE_MARGIN) : from * (1 + STRIDE_MARGIN);
        if (speed >= cut) at = i;
    }
    return at;
}
