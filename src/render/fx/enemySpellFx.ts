// Efectos de los hechizos de los enemigos (creador, 2026-12-24: «ni siquiera tienen efectos los
// hechizos de los enemigos»). Hasta ahora sólo se veía el aviso rojo del suelo y nada al caer.
// Usan las mismas piezas que los del jugador, con una firma por elemento (data/spell-fx.json →
// `enemySignatures`); la forma y el tamaño son siempre los del aviso que ya decidió la simulación.
import { Vector3 } from '@babylonjs/core';
import type { SpellSignature } from '../../data/spellFxTypes';
import { styleOf, type EnemyStyle, type EnemyStyleData } from '../../data/enemyStyles';
import type { Enemy } from '../../sim/enemies';
import type { PlacedShape } from '../../sim/shapes';
import { devVisual } from '../devVisual';
import { landEnemy, warnEnemy, type EnemyCast } from './enemyStyles';
import type { PieceTicket } from './fxPieces';
import type { SignatureFx } from './spellSignature';

/** Segundos en los que un golpe al jugador cuenta como el del último hechizo soltado. */
const HIT_WINDOW = 0.25;

interface Watch {
    shape: PlacedShape;
    attack: Enemy['current'];
    element: string;
    seen: number;
    /** Estilo propio de la criatura (HZ-ENE-01), o null si se pinta como antes. */
    own: { style: EnemyStyle; cast: EnemyCast; ticket: PieceTicket } | null;
}

/** Un llamado de refuerzos se distingue por su color, como su aviso del suelo. */
const SUMMON: [number, number, number] = [0.7, 0.4, 1];

export class EnemySpellFx {
    private readonly watch = new Map<number, Watch>();
    private readonly released = new Map<number, { sig: SpellSignature; key: string; t: number }>();
    private time = 0;

    constructor(
        private readonly fx: SignatureFx,
        private readonly signatures: Record<string, SpellSignature>,
        private readonly ground: (x: number, z: number) => number,
        private readonly styles: EnemyStyleData,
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
                if (w?.own) this.fx.pieces.cut(w.own.ticket);
                const own = this.warn(e, e.telegraph, element, sig);
                this.watch.set(e.id, { shape: e.telegraph, attack: e.current, element, seen: this.time, own });
                if (!own) this.cast({ ...sig, land: [] }, e, null);
            } else if (w) {
                this.watch.delete(e.id);
                // Aturdido o muerto durante el aviso: el hechizo no llegó a salir.
                if (e.state === 'attack' || e.state === 'recover') this.release(e, w);
                else if (w.own) this.fx.pieces.cut(w.own.ticket);
            }
        }
        for (const [id, w] of this.watch)
            if (this.time - w.seen > (w.own ? 0.1 : 1)) {
                // Desapareció a mitad del aviso (murió y se retiró, o cambió la zona).
                if (w.own) this.fx.pieces.cut(w.own.ticket);
                this.watch.delete(id);
            }
        for (const [id, r] of this.released) if (this.time - r.t > HIT_WINDOW) this.released.delete(id);
    }

    /** Aviso con el estilo de la criatura. Las trampas siguen como antes: no se delatan. */
    private warn(e: Enemy, t: PlacedShape, element: string, sig: SpellSignature): Watch['own'] {
        const chosen = devVisual().enemySpells;
        const kit = this.styles.kits[element];
        if (chosen === 'actual' || e.current.effect === 'trap' || !kit) return null;
        const summon = e.current.effect === 'summon';
        const style = summon
            ? 'sello'
            : chosen === 'criatura'
              ? styleOf(this.styles, e.def.id, e.def.spells.indexOf(e.current))
              : chosen;
        const cast: EnemyCast = {
            shape: t.def,
            x: t.origin.x,
            z: t.origin.y,
            dir: t.dir,
            ex: e.pos.x,
            ez: e.pos.y,
            lift: 1 + e.def.radius * 1.6,
            color: summon ? SUMMON : sig.color,
            ground: sig.area?.pattern ?? 'light',
            kit,
            seconds: e.current.telegraphSeconds,
            homing: !!e.current.homing,
        };
        return { style, cast, ticket: this.fx.pieces.recorded(() => warnEnemy(this.fx, style, cast)) };
    }

    private release(e: Enemy, w: Watch): void {
        // Una trampa no se delata: el jugador no debe saber que está ahí.
        if (w.attack.effect === 'trap') return;
        const base = this.signatures[w.element]!;
        this.released.set(e.id, { sig: base, key: `enemy:${e.id}`, t: this.time });
        // El teledirigido ya lleva su proyectil; el suelo no recibe el golpe.
        if (w.attack.homing) return;
        if (w.own) landEnemy(this.fx, w.own.style, w.own.cast);
        else this.cast({ ...base, cast: [] }, e, w);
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
