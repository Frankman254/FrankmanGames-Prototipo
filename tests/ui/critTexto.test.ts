// CRIT-TEXTO: el daño de varios elementos sale sumado, con sus sumandos, y el crítico aparte.
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../../src/sim/events';
import { groupDamage } from '../../src/sim/damageGroups';
import type { World } from '../../src/sim/world';
import { CombatLog } from '../../src/ui/combatLog';
import type { ChatPart } from '../../src/ui/chatLog';
import type { Element } from '../../src/rpg/contracts';

const hit = (element: Element, amount: number, crit = false, targetId = 2): GameEvent => ({
    type: 'damage', sourceId: 1, targetId, amount, crit, element, toPlayer: false, ability: 'double_monsoon',
});
const world = { enemies: { get: () => undefined }, labelOf: () => 'Doble Diluvio' } as unknown as World;
const chat = (events: GameEvent[]): ChatPart[][] => {
    const out: ChatPart[][] = [];
    new CombatLog((_c, parts) => out.push(parts)).handle(world, events);
    return out;
};

describe('CRIT-TEXTO: texto del daño', () => {
    it('agua y rayo del mismo lanzamiento dan un total morado y cada sumando de su color', () => {
        const [line, ...rest] = chat([hit('water', 120), hit('lightning', 80)]);
        expect(rest).toHaveLength(0);
        expect(line!.map((p) => p.text).join('')).toBe('Doble Diluvio → 200 (120 + 80)');
        expect(line!.filter((p) => p.kind?.startsWith('dmg-')).map((p) => p.kind)).toEqual(['dmg-multi', 'dmg-water', 'dmg-lightning']);
    });
    it('dos golpes del mismo elemento, o en dos objetivos, no se suman', () => {
        expect(groupDamage([hit('water', 10), hit('water', 10)]).size).toBe(2);
        expect(groupDamage([hit('water', 10), hit('lightning', 10, false, 3)]).size).toBe(2);
    });
    it('el crítico lleva su propia marca y no toca la cifra', () => {
        const [line] = chat([hit('fire', 50, true)]);
        expect(line!.find((p) => p.kind === 'dmg-fire')!.text).toBe('50');
        expect(line!.at(-1)).toEqual({ text: '¡Crítico!', kind: 'crit' });
    });
});
