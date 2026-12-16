// PN1-05 · Signos de misión sobre los PNJ, dibujados a trazos (no con letras de una fuente del
// sistema, creador 2026-12-15). Es el marcador PROVISIONAL: el arte propio lo modela Codex
// (CDX-PN1-01) y, cuando llegue, sustituye a este dibujo sin cambiar la lógica de estados.
import type { NpcMarkerState } from '../rpg/contracts';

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
