// GRP-01 (creador, 2026-11-24): participantes del bando del jugador dentro de un mismo `World`.
// Cada uno tiene su cuerpo (`Player`), su `Character` y su estado de órdenes (cola, hechizo
// pendiente, placajes…). El mundo simula a cada uno con el mismo código que al jugador: mientras
// lo hace, `world.player` y `world.character` apuntan a esa plaza (ver `World.as`).
// La plaza 0 es el jugador de siempre; las demás solo existen con `WorldOptions.lab.companions`
// o en un mapa compartido (`WorldOptions.shared`), donde la 0 queda vacía y nadie la usa.
import type { LevelZoneDef } from '../data/zonesSchema';
import type { Character } from '../rpg/character';
import type { Vec2 } from '../core/vec2';
import { copy } from '../core/vec2';
import type { Aim, Player } from './world';

export interface PlayerSlot {
    readonly player: Player;
    readonly character: Character;
    /** Hechizo pedido fuera de alcance: anda hasta poder lanzarlo (ver `World.approachToCast`). */
    pendingCast: { spellId: string; targetId: number | null; point: Vec2 } | null;
    /** JUG-06 / CLA-COLA: hechizos guardados, en orden. */
    readonly castQueue: { spellId: string; aim: Aim }[];
    /** Regeneración acumulada hasta emitir un `heal` de al menos 1. */
    regenAccum: number;
    /** RD-05: segundos que sigue delatado por haber atacado desde una nube. */
    exposed: number;
    /** Segundos sin avanzar por su camino (re-planificar). */
    stuckTime: number;
    /** Espera para volver a buscar camino hacia el objetivo del ataque básico. */
    attackRepath: number;
    /** Rivales pegados que ya dieron su placaje en este contacto. */
    readonly tackles: Set<string>;
    /** Instante hasta el que su mascota del amuleto no vuelve (murió por fuego amigo). */
    petRespawnAt: number;
    /** Zona en la que está (la última anunciada), y la que pisa sin contar aún. */
    zone: LevelZoneDef | null;
    zoneCandidate: LevelZoneDef | null;
    zoneDwell: number;
    /** Grupo al que pertenece en un mapa compartido (null = va solo). */
    party: string | null;
}

/** Cuerpo de simulación de un personaje: vida y recurso son los del `Character`. */
export function makePlayerBody(ch: Character, id: number, start: Vec2, radius: number, basicCharges: number): Player {
    return {
        id,
        pos: copy(start),
        prevPos: copy(start),
        radius,
        speed: ch.stats.get('moveSpeed'),
        facing: 0,
        path: [],
        moveTarget: null,
        get health() {
            return ch.health;
        },
        set health(v: number) {
            ch.health = v;
        },
        get maxHealth() {
            return ch.maxHealth;
        },
        alive: true,
        get spectral() {
            return ch.spectral.active;
        },
        get concealed() {
            return ch.statuses.list.some((s) => s.def.conceal);
        },
        invulnerable: 0,
        get resource() {
            return ch.resource;
        },
        set resource(v: number) {
            ch.resource = v;
        },
        get maxResource() {
            return ch.maxResource;
        },
        cooldowns: {},
        gcd: 0,
        gcdTotal: 0,
        basicCharges,
        basicRecharge: 0,
        casting: null,
        attackTarget: null,
        lastTarget: null,
        pickupTarget: null,
    };
}

export function makeSlot(player: Player, character: Character): PlayerSlot {
    return {
        player,
        character,
        pendingCast: null,
        castQueue: [],
        regenAccum: 0,
        exposed: 0,
        stuckTime: 0,
        attackRepath: 0,
        tackles: new Set(),
        petRespawnAt: 0,
        zone: null,
        zoneCandidate: null,
        zoneDwell: 0,
        party: null,
    };
}

/** Lo que un enemigo sabe de un participante para elegirlo como objetivo. */
export interface TargetRef {
    readonly id: number;
    readonly pos: Vec2;
    readonly radius: number;
    readonly alive: boolean;
    readonly hidden?: boolean;
    /** RD-05: oculto en una nube: solo lo ve quien esté a esta distancia, borde a borde. Sin él, se ve normal. */
    readonly seenWithin?: number | undefined;
    readonly health?: number;
    readonly maxHealth?: number;
    /** CARACTER-01: nivel del personaje, para los monstruos que respetan al fuerte. Sin él, cuenta como no más fuerte. */
    readonly level?: number;
}

/** RD-05: a qué distancia se le ve (borde a borde) si una nube lo oculta; undefined si no, o si se acaba de delatar. */
export function concealment(sl: PlayerSlot): number | undefined {
    if (sl.exposed > 0) return undefined;
    return sl.character.statuses.list.find((s) => s.def.conceal)?.def.conceal?.seenWithin;
}
