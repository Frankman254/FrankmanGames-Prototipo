// Interacción con PNJ y botín (ARQ-02): hablar, recoger y el diálogo abierto, extraídos de `World`.
// El módulo es puro (sin DOM ni Babylon): recibe un `InteractionHost` estrecho y guarda el estado
// de la conversación. `World` sigue siendo quien expone los comandos; el contrato externo no cambia.
import type { Character } from '../rpg/character';
import type { Vec2 } from '../core/vec2';
import { dist } from '../core/vec2';
import type { Player } from './world';

/** Distancia (m) a la que se habla con un PNJ. */
export const TALK_REACH = 2.6;

export interface InteractionNpc {
    readonly npcId: string;
    readonly merchantId: string | null;
    readonly pos: Vec2;
}

export interface InteractionLoot {
    readonly id: number;
    readonly pos: Vec2;
}

/** Lo que la interacción necesita del mundo. `player` y `character` son los de la plaza activa. */
export interface InteractionHost {
    readonly player: Player;
    readonly character: Character;
    readonly npcs: readonly InteractionNpc[];
    readonly loot: readonly InteractionLoot[];
    readonly inCombat: boolean;
    /** Alcance (m) para recoger un botín pedido con clic. */
    readonly pickupReach: number;
    /** ¿Tiene el PNJ diálogo propio? (si no, y es mercader, se abre su tienda). */
    hasDialogue(npcId: string): boolean;
    walkTo(to: Vec2): void;
    stopFishing(): void;
    /** Olvida el hechizo que esperaba objetivo o alcance. */
    cancelPendingCast(): void;
    collect(lootId: number): void;
}

export class Interaction {
    /** PNJ al que va a hablar (clic). */
    talkTarget: string | null = null;
    /**
     * CLA-NPC-01: PNJ con el que hay un diálogo abierto (lo fija la interfaz con `setDialogue`).
     * Mientras no es null, el jugador no anda, no ataca ni recoge.
     */
    dialogueNpc: string | null = null;

    constructor(private readonly host: InteractionHost) {}

    /** CLA-NPC-01: abre (id) o cierra (null) el diálogo; al abrirlo, el jugador se detiene. */
    setDialogue(npcId: string | null): void {
        if (npcId === this.dialogueNpc) return;
        this.dialogueNpc = npcId;
        if (npcId === null) return;
        const p = this.host.player;
        p.path = [];
        p.moveTarget = null;
        p.attackTarget = null;
        p.pickupTarget = null;
        this.talkTarget = null;
        this.host.cancelPendingCast();
    }

    /**
     * Clic sobre un PNJ: acercarse y, al llegar, hablarle (suceso de la sesión):
     * `talkNpc` si tiene diálogo; si es un mercader sin diálogo, `openMerchant`.
     * Devuelve por qué no se pudo (`combat`, `spectral`, `dialogue`, `none`) o null si va.
     */
    commandTalk(npcId: string): 'combat' | 'spectral' | 'dialogue' | 'none' | null {
        const h = this.host;
        if (this.dialogueNpc !== null) return 'dialogue';
        h.cancelPendingCast();
        if (h.character.spectral.active) return 'spectral';
        const p = h.player;
        const n = h.npcs.find((x) => x.npcId === npcId);
        if (!p.alive || !n) return 'none';
        // CLA-NPC-01: en combate no se habla con nadie.
        if (h.inCombat) return 'combat';
        p.attackTarget = null;
        p.pickupTarget = null;
        p.casting = null;
        this.talkTarget = npcId;
        h.stopFishing();
        if (dist(p.pos, n.pos) > TALK_REACH) h.walkTo(n.pos);
        return null;
    }

    /** Clic sobre un botín: ir a por él y recogerlo. */
    commandPickup(lootId: number): void {
        const h = this.host;
        if (this.dialogueNpc !== null) return;
        h.cancelPendingCast();
        if (h.character.spectral.active) return;
        const p = h.player;
        const l = h.loot.find((x) => x.id === lootId);
        if (!p.alive || !l) return;
        p.attackTarget = null;
        p.casting = null;
        p.pickupTarget = lootId;
        this.talkTarget = null;
        h.stopFishing();
        if (dist(p.pos, l.pos) > h.pickupReach) h.walkTo(l.pos);
    }

    /**
     * Cada paso, con el jugador vivo: recoge el botín pedido al llegar a él y habla con el PNJ
     * pedido al llegar a su lado. `pickupRadius` es el radio de recogida del personaje.
     */
    tickArrivals(pickupRadius: number): void {
        const h = this.host;
        const p = h.player;
        if (p.pickupTarget !== null) {
            const l = h.loot.find((x) => x.id === p.pickupTarget);
            if (!l) p.pickupTarget = null;
            else if (dist(p.pos, l.pos) <= Math.max(pickupRadius, h.pickupReach)) {
                p.pickupTarget = null;
                p.path = [];
                p.moveTarget = null;
                h.collect(l.id);
            }
        }
        if (this.talkTarget !== null) {
            const n = h.npcs.find((x) => x.npcId === this.talkTarget);
            if (!n) this.talkTarget = null;
            else if (h.inCombat) {
                // Si el combate empieza mientras se acerca, no se abre la conversación.
                this.talkTarget = null;
            } else if (dist(p.pos, n.pos) <= TALK_REACH) {
                this.talkTarget = null;
                p.path = [];
                p.moveTarget = null;
                p.facing = Math.atan2(n.pos.y - p.pos.y, n.pos.x - p.pos.x);
                if (h.hasDialogue(n.npcId)) h.character.emit({ type: 'talkNpc', npcId: n.npcId });
                else if (n.merchantId !== null) h.character.emit({ type: 'openMerchant', merchantId: n.merchantId });
            }
        }
    }
}
