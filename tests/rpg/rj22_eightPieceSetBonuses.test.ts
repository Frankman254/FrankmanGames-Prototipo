import { describe, expect, it } from 'vitest';
import { Character } from '../../src/rpg/character';
import type { EquipSlot, ItemInstance } from '../../src/rpg/contracts';
import { slotsFor } from '../../src/rpg/items';
import { Rng } from '../../src/core/rng';
import { content } from '../rpg/helpers';

function placeablePieces(
    character: Character,
    itemIds: string[],
    setId: string,
): { slot: EquipSlot; item: ItemInstance }[] {
    const pieces = itemIds
        .map((itemId) => {
            const def = character.content.items[itemId];
            if (!def) throw new Error(`objeto desconocido en ${setId}: ${itemId}`);
            return { item: character.items.create(itemId), slots: slotsFor(def) };
        })
        .sort((a, b) => a.slots.length - b.slots.length);
    const usedSlots = new Set<EquipSlot>();
    const placements: { slot: EquipSlot; item: ItemInstance }[] = [];

    function place(index: number): boolean {
        if (index === pieces.length) return true;
        const piece = pieces[index]!;
        for (const slot of piece.slots) {
            if (usedSlots.has(slot)) continue;
            usedSlots.add(slot);
            placements.push({ slot, item: piece.item });
            if (place(index + 1)) return true;
            placements.pop();
            usedSlots.delete(slot);
        }
        return false;
    }

    if (!place(0)) throw new Error(`las ocho piezas de ${setId} no caben en huecos de equipo distintos`);
    return placements;
}

function compareModifiers(
    a: { stat: string; op: string; value: number },
    b: { stat: string; op: string; value: number },
): number {
    return a.stat.localeCompare(b.stat) || a.op.localeCompare(b.op) || a.value - b.value;
}

describe('RJ-22: bonos de sets de ocho piezas', () => {
    it('activa en el personaje cada bono al alcanzar el umbral exacto de sus datos', () => {
        const c = content();
        const eightPieceSets = Object.entries(c.sets).flatMap(([setId, set]) => {
            const pieces = Object.values(c.items)
                .filter((item) => item.setId === setId)
                .sort((a, b) => a.id.localeCompare(b.id));
            return pieces.length === 8 ? [{ setId, set, pieces }] : [];
        });

        expect(eightPieceSets, 'sets de ocho piezas').not.toHaveLength(0);

        for (const { setId, set, pieces } of eightPieceSets) {
            const character = Character.create(c, 'ember_vanguard', 'Prueba', new Rng(22));
            const placements = placeablePieces(
                character,
                pieces.map((piece) => piece.id),
                setId,
            );
            expect(placements, setId).toHaveLength(8);

            for (let equippedCount = 0; equippedCount <= pieces.length; equippedCount++) {
                if (equippedCount > 0) {
                    const placement = placements[equippedCount - 1]!;
                    character.equipment.put(placement.slot, placement.item);
                    character.applyContent();
                }

                const source = `set:${setId}`;
                const expected = set.bonuses
                    .filter((bonus) => bonus.pieces <= equippedCount)
                    .flatMap((bonus) => bonus.modifiers.map(({ stat, op, value }) => ({ stat, op, value })))
                    .sort(compareModifiers);
                const stats = new Set(set.bonuses.flatMap((bonus) => bonus.modifiers.map(({ stat }) => stat)));
                const actual = [...stats]
                    .flatMap((stat) =>
                        character.stats
                            .line(stat)
                            .breakdown.filter((modifier) => modifier.source === source)
                            .map(({ op, value }) => ({ stat, op, value })),
                    )
                    .sort(compareModifiers);

                expect(character.stats.has(source), `${setId} con ${equippedCount} piezas`).toBe(expected.length > 0);
                expect(actual, `${setId} con ${equippedCount} piezas`).toEqual(expected);
            }
        }
    });
});
