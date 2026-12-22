// PERS-PUL-01 (a, 2.ª parte): ninguna pieza de cabeza deja calvo a un héroe VRoid salvo el yelmo.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dropsHair, hoodHairDrops, HOOD_HAIR_SUFFIX } from '../../src/render/characters/headHair';

const items = JSON.parse(readFileSync('data/rpg/items.json', 'utf8')) as {
    items: Record<string, { kind: string; slot?: string }>;
};
const HEROES = ['cazador', 'cazador_f', 'centinela', 'centinela_f', 'oraculo', 'oraculo_f'].map(
    (h) => `assets/models/heroes_vroid/${h}.glb`,
);

describe('PERS-PUL-01: pelo bajo la pieza de cabeza', () => {
    it('en los seis héroes, sombrero y capucha dejan el pelo; el yelmo lo tapa', () => {
        const heads = Object.entries(items.items).filter(([, i]) => i.slot === 'head');
        expect(heads.some(([, i]) => i.kind === 'hood')).toBe(true);
        for (const file of HEROES)
            for (const [id, { kind }] of heads) expect(dropsHair(kind, file), `${id} en ${file}`).toBe(kind === 'helmet');
    });

    it('los modelos viejos siguen la regla de antes: capucha y yelmo tapan el pelo', () => {
        const old = 'assets/models/heroe.glb';
        expect(dropsHair('hood', old)).toBe(true);
        expect(dropsHair('helmet', old)).toBe(true);
        expect(dropsHair('hat', old)).toBe(false);
        expect(dropsHair(undefined, HEROES[0]!)).toBe(false);
    });

    it('sin variante aplastada, el pelo normal se queda y se marca que puede atravesar', () => {
        expect(hoodHairDrops(['Cuerpo', 'Pelo_short'], true)).toEqual({ drop: [], clipping: ['Pelo_short'] });
        expect(hoodHairDrops(['Cuerpo', 'Pelo_short'], false)).toEqual({ drop: [], clipping: [] });
    });

    it('con variante aplastada, la capucha la usa y sin capucha sobra', () => {
        const v = `Pelo_long${HOOD_HAIR_SUFFIX}`;
        expect(hoodHairDrops(['Pelo_long', v], true)).toEqual({ drop: ['Pelo_long'], clipping: [] });
        expect(hoodHairDrops(['Pelo_long', v], false)).toEqual({ drop: [v], clipping: [] });
        // Variante de otro corte, o el corte ya quitado (yelmo): sobra.
        expect(hoodHairDrops(['Pelo_short', v], true)).toEqual({ drop: [v], clipping: ['Pelo_short'] });
        expect(hoodHairDrops([v], true)).toEqual({ drop: [v], clipping: [] });
    });
});
