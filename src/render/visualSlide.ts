// Empujes, atracciones, embestidas y retrocesos suaves (creador, 2026-12-24: «los empujes y
// atracciones deben verse mas suaves … casi que se teletransportan»).
// La simulación mueve el cuerpo entero en un paso, y así debe seguir: el golpe, el alcance y las
// colisiones cuentan desde el sitio nuevo. Aquí sólo se decide dónde se DIBUJA: el modelo sale de
// donde se le veía y llega al sitio real frenando. Un teletransporte de verdad no se suaviza.
import type { Vec2 } from '../core/vec2';

/** Salto en un solo paso (m) a partir del cual es un desplazamiento y no una carrera. */
const MIN_JUMP = 0.5;
/** Lo más rápido (m/s) que alguien corre o salta por sus medios. */
const MAX_OWN_SPEED = 32;
/** Más lejos que esto (m) es un cambio de sitio (otra escena, viaje), no un empujón. */
const MAX_JUMP = 16;
/** Metros por segundo a los que se recorre, con mínimo y máximo de duración (s). */
const SLIDE_SPEED = 16;
const MIN_SECONDS = 0.2;
const MAX_SECONDS = 0.45;

interface Track {
    raw: Vec2;
    shown: Vec2;
    offset: Vec2;
    t: number;
    total: number;
}

export interface Slider {
    pos: Vec2;
    prevPos: Vec2;
}

export class VisualSlide {
    private readonly tracks = new Map<number, Track>();
    private readonly cut = new Set<number>();

    /** Esta entidad se ha teletransportado: su próximo salto se ve de golpe. */
    teleported(id: number): void {
        this.cut.add(id);
    }

    /** Dónde se dibuja el cuerpo en este fotograma. Se llama una vez por fotograma y entidad. */
    at(id: number, body: Slider, alpha: number, seconds: number, out: Vec2): Vec2 {
        const dx = body.pos.x - body.prevPos.x;
        const dy = body.pos.y - body.prevPos.y;
        // El salto se toma entero: interpolarlo en 1/60 s es lo que se veía como un teletransporte.
        const k = Math.hypot(dx, dy) > MIN_JUMP ? 1 : alpha;
        const x = body.prevPos.x + dx * k;
        const y = body.prevPos.y + dy * k;
        let tr = this.tracks.get(id);
        if (!tr) {
            tr = { raw: { x, y }, shown: { x, y }, offset: { x: 0, y: 0 }, t: 1, total: 1 };
            this.tracks.set(id, tr);
        }
        const jump = Math.hypot(x - tr.raw.x, y - tr.raw.y);
        const cut = this.cut.delete(id);
        if (cut || jump > MAX_JUMP) {
            tr.offset.x = tr.offset.y = 0;
            tr.t = tr.total;
        } else if (jump > Math.max(MIN_JUMP, MAX_OWN_SPEED * seconds)) {
            tr.offset.x = tr.shown.x - x;
            tr.offset.y = tr.shown.y - y;
            tr.t = 0;
            tr.total = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.hypot(tr.offset.x, tr.offset.y) / SLIDE_SPEED));
        } else tr.t += seconds;
        tr.raw.x = x;
        tr.raw.y = y;
        const left = 1 - Math.min(1, tr.t / tr.total);
        // Sale con fuerza y frena al llegar.
        const w = left * left;
        tr.shown.x = out.x = x + tr.offset.x * w;
        tr.shown.y = out.y = y + tr.offset.y * w;
        return out;
    }

    /** Dónde se le ve mientras se desliza; null si ya está en su sitio (auras y números lo siguen). */
    shown(id: number): Vec2 | null {
        const tr = this.tracks.get(id);
        return tr && tr.t < tr.total ? tr.shown : null;
    }

    forget(id: number): void {
        this.tracks.delete(id);
    }

    reset(): void {
        this.tracks.clear();
        this.cut.clear();
    }
}
