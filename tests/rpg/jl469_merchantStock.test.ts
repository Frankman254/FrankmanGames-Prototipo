import { describe, expect, it } from 'vitest';
import { loadGameData, rpgRawFiles } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { parseRpgContent } from '../../src/rpg/content';
import { Shop } from '../../src/rpg/shop';
import { Rng } from '../../src/core/rng';

type StockMerchant = { stock: { itemId: string }[] };

function merchantStockIssues(
    merchants: Record<string, StockMerchant>,
    itemIds: ReadonlySet<string>,
    priceOf: (merchantId: string, itemId: string) => number,
): string[] {
    return Object.entries(merchants).flatMap(([merchantId, merchant]) =>
        merchant.stock.flatMap(({ itemId }, index) => {
            if (!itemIds.has(itemId)) return [`${merchantId}.stock[${index}]: objeto "${itemId}" no existe`];

            const price = priceOf(merchantId, itemId);
            return Number.isFinite(price) && price > 0
                ? []
                : [`${merchantId}.stock[${index}]: precio de "${itemId}" no es mayor que 0 (${price})`];
        }),
    );
}

const raw = rpgRawFiles();
const content = parseRpgContent(raw, Object.keys(loadGameData().enemies.archetypes));
const character = Character.create(content, 'ember_vanguard', 'JL-469', new Rng(42));

describe('JL-469: integridad del stock de mercaderes', () => {
    it('cada mercader ofrece objetos existentes con precio de compra efectivo mayor que 0', () => {
        const merchants = content.merchants;
        const itemIds = new Set(Object.keys(content.items));
        const shops = new Map(
            Object.entries(merchants).map(([merchantId, merchant]) => [
                merchantId,
                new Shop(content, merchant, character),
            ]),
        );

        expect(Object.keys(merchants), 'mercaderes definidos').not.toHaveLength(0);
        expect(
            Object.values(merchants).reduce((count, merchant) => count + merchant.stock.length, 0),
            'entradas de stock',
        ).toBeGreaterThan(0);

        const issues = merchantStockIssues(merchants, itemIds, (merchantId, itemId) =>
            shops.get(merchantId)!.priceOf(itemId),
        );
        expect(issues, 'problemas en stock de merchants.json').toEqual([]);
    });

    it('detecta objetos ausentes y precios de compra no positivos', () => {
        const issues = merchantStockIssues(
            {
                mercader_prueba: {
                    stock: [{ itemId: 'objeto_ausente' }, { itemId: 'precio_cero' }],
                },
            },
            new Set(['precio_cero']),
            () => 0,
        );

        expect(issues).toEqual([
            'mercader_prueba.stock[0]: objeto "objeto_ausente" no existe',
            'mercader_prueba.stock[1]: precio de "precio_cero" no es mayor que 0 (0)',
        ]);
    });
});
