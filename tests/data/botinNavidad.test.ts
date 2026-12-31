// Creador, 2026-12-31: «hay bichos en la isla de navidad que no dropean partes de set revisa los nuevos bichos si
// tienen drop en el bestiadario».
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';

const { rpg } = loadGameData();
const NEW = /^(nav_|don_cascabelon$|gran_pino_prendido$|espeja_nochebuena$|papa_nico$|pascua_|juguete_|frio_|cripta_|espejo_)/;

describe('piezas de conjunto en los bichos de Navidad, la cripta y los espejos', () => {
    const foes = Object.values(rpg.enemies).filter((e) => NEW.test(e.id));
    it.each(foes.map((e) => [e.id, e] as const))('%s suelta alguna pieza de conjunto', (_, e) => {
        const table = rpg.lootTables[e.lootTable!]!;
        const total = (list: typeof table.entries) =>
            list.reduce((a, x) => a + x.weight * rpg.items[x.itemId]!.dropWeight, 0);
        const gear = table.entries.filter((x) => rpg.items[x.itemId]!.setId);
        expect(gear.length).toBeGreaterThan(0);
        // Cada pieza puede salir de verdad: ninguna con peso cero.
        for (const g of gear) expect(g.weight * rpg.items[g.itemId]!.dropWeight, g.itemId).toBeGreaterThan(0);
        const perKill = 1 - (1 - (total(gear) / total(table.entries)) * table.chance) ** table.rolls;
        expect(perKill).toBeGreaterThan(0.03);
    });
});
