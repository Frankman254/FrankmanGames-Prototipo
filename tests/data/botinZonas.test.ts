// Creador, 2026-12-31 («Zonas viejas»): los monstruos de Chame a Ancón también sueltan piezas de conjunto, de su nivel.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';

const { rpg } = loadGameData();
const ZONES = ['chame', 'boquete', 'cerro_punta', 'baru', 'darien', 'bocas', 'perlas', 'fortuna', 'ancon'];
const KINDS = ['beast', 'ranged', 'caster', 'elite'];
/** Probabilidad de que un monstruo suelte alguna pieza de conjunto. */
function setChance(id: string): number {
    const t = rpg.lootTables[id]!;
    const heft = (e: { itemId: string; weight: number }): number => e.weight * rpg.items[e.itemId]!.dropWeight;
    const all = t.entries.reduce((a, e) => a + heft(e), 0);
    const sets = t.entries.filter((e) => rpg.items[e.itemId]!.setId).reduce((a, e) => a + heft(e), 0);
    return 1 - (1 - (t.chance * sets) / all) ** t.rolls;
}

describe('piezas de conjunto en las zonas viejas', () => {
    it.each(ZONES.flatMap((z) => KINDS.map((k) => `${z}_${k}`)))('%s suelta conjuntos', (id) => {
        expect(setChance(id)).toBeGreaterThan(id.endsWith('elite') ? 0.3 : 0.07);
    });

    it('todo conjunto cae en algún sitio, menos el de empezar', () => {
        const falls = new Set(
            Object.values(rpg.lootTables).flatMap((t) => t.entries.map((e) => rpg.items[e.itemId]!.setId)),
        );
        const never = new Set(
            Object.values(rpg.items)
                .map((i) => i.setId)
                .filter((s) => s && !falls.has(s)),
        );
        expect([...never]).toEqual(['iguanera']);
    });
});
