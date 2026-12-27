// Criaturas fijas de un mapa aparte (los mapas propios, la Isla de Navidad): cada una vuelve a su sitio un
// rato después de caer. Los mapas aparte no usan las zonas del mundo, así que no tienen su reparto. Puro.
import type { Vec2 } from '../core/vec2';

export interface Resident {
    archetype: string;
    at: Vec2;
    level: number;
    /** Segundos hasta volver; por defecto, `RESIDENT_RESPAWN`. */
    respawn?: number;
}

/** PROPUESTA: segundos que tarda en volver una criatura fija. */
export const RESIDENT_RESPAWN = 60;

export interface ResidentWorld {
    spawn(archetype: string, at: Vec2, level: number): number;
    alive(id: number): boolean;
    /** Metros del jugador a un punto. */
    playerDistance(at: Vec2): number;
}

export class Residents {
    private readonly slots: Array<{ r: Resident; id: number; wait: number }>;

    constructor(
        list: readonly Resident[],
        private readonly world: ResidentWorld,
    ) {
        this.slots = list.map((r) => ({ r, id: world.spawn(r.archetype, r.at, r.level), wait: 0 }));
    }

    update(dt: number): void {
        for (const s of this.slots) {
            if (this.world.alive(s.id)) continue;
            s.wait += dt;
            // Nunca encima del jugador: espera a que se aparte.
            if (s.wait < (s.r.respawn ?? RESIDENT_RESPAWN) || this.world.playerDistance(s.r.at) < 9) continue;
            s.wait = 0;
            s.id = this.world.spawn(s.r.archetype, s.r.at, s.r.level);
        }
    }
}
