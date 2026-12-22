// PN1-05 · Signos de misión sobre los PNJ. CDX-PN1-01: sobre la cabeza van las mallas de esmalte,
// metal y gema que modeló Codex (`assets/models/mision/`); el dibujo a trazos de abajo queda de
// respaldo mientras cargan, y para el mapa (`mapDraw.ts`), que sigue con él.
import type { NpcMarkerState } from '../rpg/contracts';

/** CDX-PN1-01: una malla por estado («!», «?» dorado y «?» apagado). */
export const QUEST_MARKER_MODELS: Record<NpcMarkerState, string> = {
    available: '/assets/models/mision/mision_available.glb',
    ready: '/assets/models/mision/mision_ready.glb',
    active: '/assets/models/mision/mision_active.glb',
};

/** Tamaño en el juego (el modelo mide unos 0,7 m de alto): ~1 m, se lee a la distancia de la cámara. */
export const QUEST_MARKER_SCALE = 1.5;
/**
 * Los mismos números que los clips `giro` y `vaiven` de Codex: ±24° y ±6,5 cm (a escala 1) en un
 * ciclo de 2 s. El signo mira a la cámara y se mece alrededor: una vuelta entera lo dejaba de
 * canto, una raya, la mitad del tiempo.
 */
const SWAY_RAD = (24 * Math.PI) / 180;
const BOB_M = 0.065 * QUEST_MARKER_SCALE;
const CYCLE_S = 2;

/**
 * Giro y vaivén del signo en el instante `t` (s). `phase` desfasa a cada PNJ para que no se
 * mezan todos a la vez. `yaw`: radianes respecto a mirar a la cámara; `bob`: metros, alrededor de 0.
 */
export function questMarkerPose(t: number, phase = 0): { yaw: number; bob: number } {
    const a = (t / CYCLE_S) * Math.PI * 2 + phase;
    return { yaw: Math.sin(a) * SWAY_RAD, bob: Math.sin(a) * BOB_M };
}

/** Giro que pone de frente a la cámara un signo en (x, z) (el frente del GLB mira a +Z). */
export function questMarkerFacing(x: number, z: number, camX: number, camZ: number): number {
    return Math.atan2(camX - x, camZ - z);
}

/** Parte de la elevación de la cámara que el signo se inclina hacia ella: la cámara de juego mira
 *  muy desde arriba y, derecho, el signo se veía aplastado; del todo tumbado perdería el relieve. */
const TILT_SHARE = 0.6;

/** Inclinación (rad; en Babylon se aplica con signo menos para que la parte de arriba vaya hacia la cámara) de un signo a `dy` m bajo la cámara y a `dist` m en planta. */
export function questMarkerTilt(dy: number, dist: number): number {
    return Math.atan2(Math.max(0, dy), Math.max(dist, 0.001)) * TILT_SHARE;
}

/** Desfase estable por PNJ (0–2π), a partir de su id. */
export function questMarkerPhase(id: string): number {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return ((h % 1000) / 1000) * Math.PI * 2;
}

export const QUEST_MARKER_STYLE: Record<NpcMarkerState, { glyph: '!' | '?'; color: string; glow: number }> = {
    available: { glyph: '!', color: '#ffd34d', glow: 18 },
    ready: { glyph: '?', color: '#ffe98a', glow: 22 },
    // «?» apagado: misión en curso con ese PNJ, todavía falta algo.
    active: { glyph: '?', color: '#9aa3ab', glow: 0 },
};

/** Traza el signo en un lienzo cuadrado de `size` px. */
export function drawQuestMarker(ctx: CanvasRenderingContext2D, kind: NpcMarkerState, size: number): void {
    const st = QUEST_MARKER_STYLE[kind];
    const k = size / 128;
    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.scale(k, k);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const shape = (): void => {
        ctx.beginPath();
        if (st.glyph === '!') {
            ctx.moveTo(64, 16);
            ctx.lineTo(64, 78);
        } else {
            // Gancho: arco por arriba y bajada al centro.
            ctx.arc(64, 44, 24, Math.PI * 1.08, Math.PI * 0.32, false);
            ctx.quadraticCurveTo(64, 66, 64, 80);
        }
    };
    const dot = (r: number): void => {
        ctx.beginPath();
        ctx.arc(64, 104, r, 0, Math.PI * 2);
    };
    // Borde oscuro, para que se lea sobre el cielo y sobre la arena.
    ctx.strokeStyle = 'rgba(40, 24, 6, 0.95)';
    ctx.fillStyle = 'rgba(40, 24, 6, 0.95)';
    ctx.lineWidth = 30;
    shape();
    ctx.stroke();
    dot(16);
    ctx.fill();
    // Trazo de color, con halo si lo lleva.
    ctx.shadowColor = st.color;
    ctx.shadowBlur = st.glow;
    ctx.strokeStyle = st.color;
    ctx.fillStyle = st.color;
    ctx.lineWidth = 17;
    shape();
    ctx.stroke();
    dot(9.5);
    ctx.fill();
    ctx.restore();
}
