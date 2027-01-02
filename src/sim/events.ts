// Sucesos de la simulación para el render, el HUD y la telemetría. `World`
// los acumula y quien dibuja los recoge con `drainEvents()`.
import type { CastBlock } from './combat';
import type { Vec2 } from '../core/vec2';
import type { Element } from '../rpg/contracts';

type GameEventBody =
    | {
          type: 'damage';
          sourceId: number;
          targetId: number;
          /** Daño que llegó a la vida tras resistencia y escudos. */
          effectiveAmount?: number;
          amount: number;
          crit: boolean;
          /** Elemento del golpe (los sucesos antiguos o compartidos pueden no traerlo). */
          element?: Element;
          /** El monstruo teme a ese elemento: el número sale con otro acabado. */
          weak?: true;
          toPlayer: boolean;
          ability: string | null;
      }
    | { type: 'avoided'; sourceId: number }
    | { type: 'telegraph'; enemyId: number }
    | { type: 'summon'; enemyId: number; count: number }
    | { type: 'stagger'; enemyId: number }
    | { type: 'enemyDeath'; enemyId: number; archetype: string }
    /** Objetivo de ese lanzamiento; opcional para consumidores/sucesos antiguos. `hand` indica la mano en ataques básicos. */
    | {
          type: 'cast';
          ability: string;
          targetId?: number | null;
          hand?: 'weapon' | 'offhand';
          /** VFX-04: punto del suelo donde cae un área apuntada (ya recortado al alcance). */
          aim?: Vec2;
      }
    | { type: 'castBlocked'; ability: string; reason: CastBlock }
    | { type: 'playerDeath' }
    | { type: 'outcome'; outcome: 'victory' | 'defeat' }
    // Slice 03 (contenido RPG)
    | { type: 'heal'; targetId: number; amount: number; source: string }
    | { type: 'status'; targetId: number; statusId: string }
    | { type: 'lootDrop'; lootId: number }
    | { type: 'lootPickup'; lootId: number; byPet: boolean }
    | { type: 'xp'; amount: number }
    | { type: 'levelUp'; level: number }
    | { type: 'petSpawn'; petId: string; entityId: number }
    | { type: 'teleport'; from: { x: number; y: number }; to: { x: number; y: number }; entityId?: number }
    // Combate v2
    /** Un hechizo de un objetivo rebota en `fromId` (reenvío) y vuelve a `toId`. */
    | { type: 'reflect'; fromId: number; toId: number; ability: string }
    /** El golpe no hizo nada por inmunidad. */
    | { type: 'immune'; targetId: number; sourceId: number }
    /** La contra devolvió daño (el daño va en su propio suceso `damage`). */
    | { type: 'counter'; targetId: number; sourceId: number }
    /** Retroceso: `targetId` vuelve a donde estaba (y a la vida que tenía). */
    | { type: 'rewind'; targetId: number; from: { x: number; y: number }; to: { x: number; y: number } }
    /** Proyectil teledirigido lanzado (render): de `sourceId` a `targetId`. */
    | { type: 'homing'; sourceId: number; targetId: number; ability: string | null; speed: number }
    // Combate táctico
    /** Trampa puesta. El render sólo la dibuja si el jugador la ve (`World.visibleTraps`). */
    | { type: 'trapPlaced'; trapId: number; casterId: number; team: 'player' | 'enemy' }
    /** No cupo la trampa (suelo no pisable o demasiado cerca de otra del mismo bando). */
    | { type: 'trapBlocked'; casterId: number }
    | { type: 'trapTriggered'; trapId: number; targetId: number; x: number; y: number; team: 'player' | 'enemy' }
    | { type: 'trapGone'; trapId: number; reason: 'triggered' | 'expired' | 'replaced' }
    /** Revelar: `count` trampas rivales quedan a la vista. */
    | { type: 'reveal'; casterId: number; x: number; y: number; radius: number; count: number }
    /** Rendimientos decrecientes: el control no hizo nada (inmune un rato). */
    | { type: 'hinderResisted'; targetId: number; statusId: string }
    /** El embotamiento hizo fallar un lanzamiento de `targetId`. */
    | { type: 'dazeFail'; targetId: number }
    /** Placaje o bloqueo: `targetId` se separó de `sourceId` y va más lento. */
    | { type: 'lock'; mode: 'body' | 'free'; sourceId: number; targetId: number }
    // Slice 05 (pesca)
    | { type: 'fishCast'; spotId: string; x: number; y: number }
    | { type: 'fishNibble' }
    | { type: 'fishBite' }
    | { type: 'fishCatch'; itemId: string | null; gold: number }
    | { type: 'fishEscape'; reason: 'early' | 'late' }
    /** Se intentó pescar en agua sin banco de peces. */
    | { type: 'fishNoShoal' }
    | { type: 'siteFound'; siteId: string }
    | { type: 'siteCleared'; chestId: string }
    | { type: 'siteChest'; chestId: string }
    | { type: 'gatherStart'; nodeId: number }
    | { type: 'gatherDone'; nodeId: number; itemId: string; quantity: number }
    | { type: 'gatherStop' }
    | { type: 'fishStop' }
    // Zonas con franja de niveles: el jugador entra en otra zona (null = fuera de todas).
    | { type: 'zoneEnter'; zoneId: string | null }
    /** La protección de un jefe avanzó, se abrió (`gaveUp` = sola, por tiempo) o volvió a cerrarse. */
    | { type: 'bossSeal'; enemyId: number; state: 'open' | 'gaveUp' | 'closed' | 'progress' }
    // HZ-04b: reacciones elementales.
    | { type: 'reaction'; reactionId: string; targetId: number; sourceId: number };

/**
 * SRV-01: `actor` dice de qué participante es el suceso cuando hay varios (el id de su cuerpo):
 * quién lanzó, quién cayó, quién ganó la XP. Sin él, es del jugador de siempre o del mundo.
 */
export type GameEvent = GameEventBody & { actor?: number };

/** La regeneración natural no se anuncia: ni número flotante, ni chispas, ni chat
 *  (creador 2026-11-24: «el +1 de la regeneración básica … satura el juego de información»). */
export function isQuietHeal(e: GameEvent): boolean {
    return e.type === 'heal' && e.source === 'regen';
}
