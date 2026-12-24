// Efectos de los hechizos de los enemigos (creador, 2026-12-24: «ni siquiera tienen efectos los
// hechizos de los enemigos»). Hasta ahora sólo se veía el aviso rojo del suelo y nada al caer.
// Usan las mismas piezas que los del jugador, con una firma por elemento (data/spell-fx.json →
// `enemySignatures`); la forma y el tamaño son siempre los del aviso que ya decidió la simulación.
import { Vector3 } from '@babylonjs/core';
import type { SpellSignature } from '../../data/spellFxTypes';
import type { Enemy } from '../../sim/enemies';
import type { PlacedShape } from '../../sim/shapes';
import type { SignatureFx } from './spellSignature';

/** Segundos en los que un golpe al jugador cuenta como el del último hechizo soltado. */
const HIT_WINDOW = 0.25;

interface Watch {
    shape: PlacedShape;
    attack: Enemy['current'];
    element: string;
    seen: number;
}

export class EnemySpellFx {
    private readonly watch = new Map<number, Watch>();
    private readonly released = new Map<number, { sig: SpellSignature; key: string; t: number }>();
    private time = 0;

    constructor(
        private readonly fx: SignatureFx,
        private readonly signatures: Record<string, SpellSignature>,
        private readonly ground: (x: number, z: number) => number,
    ) {}

    /** Firma del hechizo que ese enemigo acaba de soltar (para pintar su golpe), o null. */
    hitOf(enemyId: number): { sig: SpellSignature; key: string } | null {
        const r = this.released.get(enemyId);
        return r && this.time - r.t <= HIT_WINDOW ? r : null;
    }

    sync(enemies: readonly Enemy[], elementOf: (e: Enemy) => string, seconds: number): void {
        this.time += seconds;
        for (const e of enemies) {
            const w = this.watch.get(e.id);
            if (e.state === 'telegraph' && e.telegraph) {
                if (w?.shape === e.telegraph) {
                    w.seen = this.time;
                    continue;
                }
                // Los golpes básicos no son hechizos: siguen con su aviso y su animación.
                if (!e.def.spells.includes(e.current)) continue;
                const element = e.current.element ?? elementOf(e);
                const sig = this.signatures[element];
                if (!sig) continue;
                this.watch.set(e.id, { shape: e.telegraph, attack: e.current, element, seen: this.time });
                this.cast({ ...sig, land: [] }, e, null);
            } else if (w) {
                this.watch.delete(e.id);
                // Aturdido o muerto durante el aviso: el hechizo no llegó a salir.
                if (e.state === 'attack' || e.state === 'recover') this.release(e, w);
            }
        }
        for (const [id, w] of this.watch) if (this.time - w.seen > 1) this.watch.delete(id);
        for (const [id, r] of this.released) if (this.time - r.t > HIT_WINDOW) this.released.delete(id);
    }

    private release(e: Enemy, w: Watch): void {
        // Una trampa no se delata: el jugador no debe saber que está ahí.
        if (w.attack.effect === 'trap') return;
        const base = this.signatures[w.element]!;
        this.released.set(e.id, { sig: base, key: `enemy:${e.id}`, t: this.time });
        // El teledirigido ya lleva su proyectil; el suelo no recibe el golpe.
        if (w.attack.homing) return;
        this.cast({ ...base, cast: [] }, e, w);
        const push = w.attack.push ?? 0;
        const extra = push === 0 ? null : this.signatures[push > 0 ? 'push' : 'pull'];
        if (extra) this.cast({ ...extra, cast: [] }, e, w);
    }

    private cast(sig: SpellSignature, e: Enemy, w: Watch | null): void {
        const at = w ? { x: w.shape.origin.x, z: w.shape.origin.y } : { x: e.pos.x, z: e.pos.y };
        this.fx.cast(
            'enemy',
            sig,
            {
                x: e.pos.x,
                z: e.pos.y,
                dir: w ? w.shape.dir : e.facing,
                hand: new Vector3(e.pos.x, this.ground(e.pos.x, e.pos.y) + 1.1, e.pos.y),
                own: true,
            },
            w ? w.shape.def : null,
            at,
            0,
            null,
            false,
            null,
        );
    }

    reset(): void {
        this.watch.clear();
        this.released.clear();
    }
}
