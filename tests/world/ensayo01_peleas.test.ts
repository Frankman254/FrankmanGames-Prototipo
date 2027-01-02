import { describe, expect, it } from 'vitest';
import { buildData, rawData } from '../../scripts/balance/data';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { rehearsalBosses, rehearsalFoes } from '../../src/world/rehearsal';

// Creador (2027-01-01): «necesito un lugar de pruebas en el juego para probar rapidamente los nuevos contenidos
// sin tener que pasarme una mazmorra completa para probar un boss».
describe('ENSAYO-01: a quién se puede ensayar', () => {
    const data = buildData(rawData());
    const dungeons = Object.values(loadDungeons(data));
    const bosses = rehearsalBosses(dungeons, data.rpg.enemies);

    it('salen todos los guardianes de todas las mazmorras, con el nivel que tienen allí', () => {
        const all = dungeons.flatMap((d) => d.floors.filter((f) => f.guardian).map((f) => `${d.id} ${f.guardian!.archetype} ${f.guardian!.level}`));
        expect(bosses.map((b) => `${b.dungeon} ${b.archetype} ${b.level}`).sort()).toEqual(all.sort());
        for (const name of ['Capataz del Cafetal']) expect(bosses.map((b) => b.name)).toContain(name);
        expect(bosses.map((b) => b.level)).toEqual(bosses.map((b) => b.level).sort((a, b) => a - b));
    });

    it('cada uno sale con nombre y sin repetirse, y los monstruos no incluyen a quien se saltó', () => {
        expect(new Set(bosses.map((b) => b.id)).size).toBe(bosses.length);
        const skip = new Set([...bosses.map((b) => b.archetype), 'saco_practica']);
        const foes = rehearsalFoes(data.rpg.enemies, skip);
        expect(foes.length + skip.size).toBe(Object.keys(data.rpg.enemies).length + (data.rpg.enemies['saco_practica'] ? 0 : 1));
        for (const p of [...bosses, ...foes]) {
            expect(p.name, p.id).not.toBe(p.archetype);
            expect(data.enemies.archetypes[p.archetype], p.id).toBeDefined();
        }
    });
});
