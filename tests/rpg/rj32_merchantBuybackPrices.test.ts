import { describe, expect, it } from 'vitest';
import { Shop } from '../../src/rpg/shop';
import { content, session } from '../rpg/helpers';

describe('RJ-32: precios de venta y recompra de mercaderes', () => {
    it('ninguna tienda paga más por recomprar un objeto que su precio de venta', () => {
        const c = content();
        const s = session('ember_vanguard', 32);
        let checked = 0;

        for (const [merchantId, merchant] of Object.entries(c.merchants)) {
            if (merchant.buybackSize === 0) continue;

            const shop = new Shop(c, merchant, s.character);
            for (const [index, entry] of merchant.stock.entries()) {
                const itemDef = c.items[entry.itemId]!;
                if (itemDef.category === 'quest') continue;

                const item = s.character.items.create(entry.itemId);
                item.rolled = itemDef.rolls.map((roll) => ({
                    stat: roll.stat,
                    op: roll.op,
                    value: roll.max,
                }));
                s.character.inventory.slots.fill(null);
                s.character.inventory.addTransferred(item);

                const salePrice = s.sellValue(item.uid);
                const purchasePrice = shop.priceOf(entry.itemId);
                const label = `${merchantId}.stock[${index}] (${entry.itemId})`;

                expect(
                    purchasePrice,
                    `${label}: vende por ${purchasePrice}, pero la venta pagaría ${salePrice}`,
                ).toBeGreaterThanOrEqual(salePrice);
                expect(s.sell(merchantId, item.uid, 1), label).toEqual({ ok: true });

                const buyback = s.merchant(merchantId)!.buyback[0]!;
                expect(buyback.price, `${label}: el precio de recompra debe ser el pagado al vender`).toBe(salePrice);
                expect(purchasePrice, `${label}: no debe haber margen para un bucle de oro`).toBeGreaterThanOrEqual(
                    buyback.price,
                );
                checked++;
            }
        }

        expect(checked, 'artículos revendibles de tiendas con recompra').toBeGreaterThan(0);
    });
});
