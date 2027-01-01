// ARQ-01: el clic de andar pasa por una lista ordenada de objetivos, no por 15 `if` en main.ts.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CLICK_PRIORITY, repeatsOnHold, routeClick, type ClickTarget } from '../../src/input/clickRouter';

/** Objetivos falsos: `hits` dice cuáles reclaman el clic; `seen` registra cuáles se miraron. */
function fake(hits: string[], seen: string[]): ClickTarget[] {
    return CLICK_PRIORITY.map((id) => ({
        id,
        claim: () => {
            seen.push(id);
            return id === 'ground' || hits.includes(id);
        },
    }));
}

describe('ARQ-01 · enrutador de clics', () => {
    it('gana el primero de la lista y no se mira ninguno de después', () => {
        const seen: string[] = [];
        expect(routeClick(fake(['npc', 'loot'], seen))).toBe('npc');
        expect(seen).toEqual(['flight', 'building', 'enemy', 'fishBite', 'stone', 'npc']);
    });

    it('sin nada bajo el cursor, el clic es para andar', () => {
        expect(routeClick(fake([], []))).toBe('ground');
    });

    it('prioridades que importan al jugador', () => {
        const before = (a: string, b: string) =>
            expect(CLICK_PRIORITY.indexOf(a as never), `${a} antes que ${b}`).toBeLessThan(CLICK_PRIORITY.indexOf(b as never));
        before('flight', 'enemy'); // en vuelo todo clic es destino
        before('enemy', 'npc'); // un enemigo delante de un PNJ se ataca
        before('fishBite', 'stone'); // con el pez picado, cualquier clic tira del sedal
        before('npc', 'loot');
        before('gatherNode', 'water');
        expect(CLICK_PRIORITY.at(-1)).toBe('ground');
        expect(new Set(CLICK_PRIORITY).size).toBe(CLICK_PRIORITY.length);
    });

    it('mantener el botón no borra la orden de una puerta, un cofre o un PNJ', () => {
        for (const id of ['building', 'npc', 'stone', 'boat', 'loot', 'worldChest', 'gatherNode', 'station', 'water'])
            expect(repeatsOnHold(id), id).toBe(false);
        for (const id of ['ground', 'enemy', 'flight']) expect(repeatsOnHold(id), id).toBe(true);
    });

    it('una lista vacía no reclama nada', () => {
        expect(routeClick([])).toBeNull();
    });

    it('main.ts usa el enrutador con un objetivo por cada id de la prioridad', () => {
        const src = readFileSync('src/main.ts', 'utf8');
        expect(src).toContain('routeClick(worldClickTargets(e));');
        for (const id of CLICK_PRIORITY) expect(src, id).toMatch(new RegExp(`\\n        ${id}: \\(\\) => \\{`));
    });
});
