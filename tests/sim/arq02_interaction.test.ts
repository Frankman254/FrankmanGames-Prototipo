import { describe, expect, it } from 'vitest';
import { Interaction, TALK_REACH, type InteractionHost } from '../../src/sim/interaction';
import type { Player } from '../../src/sim/world';
import type { Character } from '../../src/rpg/character';

/** ARQ-02: la interacción funciona con un puerto estrecho, sin `World`. */
function fake(opts: { inCombat?: boolean; spectral?: boolean } = {}) {
    const events: unknown[] = [];
    const walked: { x: number; y: number }[] = [];
    const collected: number[] = [];
    let fishingStops = 0;
    let castCancels = 0;
    const player = {
        alive: true,
        pos: { x: 0, y: 0 },
        path: [{ x: 1, y: 1 }],
        moveTarget: { x: 1, y: 1 },
        attackTarget: 7,
        pickupTarget: null as number | null,
        casting: null,
        facing: 0,
    } as unknown as Player;
    const character = { spectral: { active: opts.spectral ?? false }, emit: (e: unknown) => events.push(e) } as unknown as Character;
    const host: InteractionHost = {
        player,
        character,
        npcs: [
            { npcId: 'charla', merchantId: null, pos: { x: 10, y: 0 } },
            { npcId: 'tienda', merchantId: 'm1', pos: { x: 0, y: 10 } },
        ],
        loot: [{ id: 3, pos: { x: 5, y: 0 } }],
        inCombat: opts.inCombat ?? false,
        pickupReach: 1.5,
        hasDialogue: (id) => id === 'charla',
        walkTo: (to) => walked.push(to),
        stopFishing: () => fishingStops++,
        cancelPendingCast: () => castCancels++,
        collect: (id) => collected.push(id),
    };
    return { host, player, events, walked, collected, counts: () => ({ fishingStops, castCancels }) };
}

describe('ARQ-02: interacción fuera de World', () => {
    it('hablar: anda hasta el PNJ y, al llegar, abre su diálogo mirándolo', () => {
        const f = fake();
        const it = new Interaction(f.host);
        expect(it.commandTalk('charla')).toBeNull();
        expect(f.walked).toEqual([{ x: 10, y: 0 }]);
        expect(f.counts()).toEqual({ fishingStops: 1, castCancels: 1 });
        it.tickArrivals(1);
        expect(f.events).toEqual([]);
        f.player.pos = { x: 10 - TALK_REACH + 0.1, y: 0 };
        it.tickArrivals(1);
        expect(f.events).toEqual([{ type: 'talkNpc', npcId: 'charla' }]);
        expect(it.talkTarget).toBeNull();
        expect(f.player.facing).toBeCloseTo(0);
    });

    it('un mercader sin diálogo abre su tienda', () => {
        const f = fake();
        const it = new Interaction(f.host);
        f.player.pos = { x: 0, y: 9 };
        it.commandTalk('tienda');
        it.tickArrivals(1);
        expect(f.events).toEqual([{ type: 'openMerchant', merchantId: 'm1' }]);
    });

    it('en combate, espectral o con un diálogo abierto no se habla', () => {
        expect(new Interaction(fake({ inCombat: true }).host).commandTalk('charla')).toBe('combat');
        expect(new Interaction(fake({ spectral: true }).host).commandTalk('charla')).toBe('spectral');
        const f = fake();
        const it = new Interaction(f.host);
        it.setDialogue('charla');
        expect(it.commandTalk('tienda')).toBe('dialogue');
        expect(it.commandTalk('nadie')).toBe('dialogue');
        it.setDialogue(null);
        expect(it.commandTalk('nadie')).toBe('none');
    });

    it('abrir un diálogo detiene al jugador; recoger anda hasta el botín y lo coge al llegar', () => {
        const f = fake();
        const it = new Interaction(f.host);
        it.setDialogue('charla');
        expect(f.player.path).toEqual([]);
        expect(f.player.attackTarget).toBeNull();
        it.commandPickup(3);
        expect(f.player.pickupTarget).toBeNull();
        it.setDialogue(null);
        it.commandPickup(3);
        expect(f.player.pickupTarget).toBe(3);
        expect(f.walked).toEqual([{ x: 5, y: 0 }]);
        f.player.pos = { x: 4, y: 0 };
        it.tickArrivals(0.5);
        expect(f.collected).toEqual([3]);
        expect(f.player.pickupTarget).toBeNull();
    });
});
