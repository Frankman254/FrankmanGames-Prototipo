// TRAZOS-01 (creador, 2027-01-01): «con pergaminos podemos subir las caracteristicas base hasta 100 pero no
// quiero copiarme del juego asi que inventa algo similar». Lo fijo no se pierde; lo fresco se arriesga.
import { describe, expect, it } from 'vitest';
import type { SpoilsView } from '../../src/rpg/contracts';
import { RpgSessionFactory } from '../../src/rpg/session';
import { StrokeBook } from '../../src/rpg/strokes';
import { strokeNews } from '../../src/ui/menus/strokes';
import { content, session } from './helpers';

describe('trazos: ganarlos', () => {
    it('encadenar jefes distintos da más frescos; repetir jefe solo da los fijos', () => {
        const b = new StrokeBook();
        expect(b.boss('a', 50, 50)).toEqual({ sure: 2, fresh: 1 });
        expect(b.boss('a', 50, 50)).toEqual({ sure: 2, fresh: 0 });
        expect(['b', 'c', 'd', 'e'].map((x) => b.boss(x, 50, 50)!.fresh)).toEqual([2, 3, 4, 4]);
        expect([b.sure, b.fresh]).toEqual([12, 14]);
    });

    it('caer borra lo fresco y la cadena; una piedra lo fija y también la corta', () => {
        const b = new StrokeBook();
        b.boss('a', 50, 50);
        b.boss('b', 50, 50);
        expect(b.fall()).toBe(3);
        expect([b.sure, b.fresh, b.nextFresh()]).toEqual([4, 0, 1]);
        b.boss('a', 50, 50);
        expect(b.fix()).toBe(1);
        expect([b.sure, b.fresh, b.nextFresh()]).toEqual([7, 0, 1]);
    });

    it('un jefe muy por debajo cuenta la primera vez y después ya no', () => {
        const b = new StrokeBook();
        expect(b.boss('a', 20, 200)).not.toBeNull();
        expect(b.boss('a', 20, 200)).toBeNull();
        expect(b.boss('a', 180, 200)).not.toBeNull();
    });
});

describe('trazos: pintarlos', () => {
    it('suben la característica base, con tope de 100 y sin tocar los puntos de nivel', () => {
        const s = session();
        const c = s.character;
        const agility = c.stats.get('agility');
        const points = c.unspentStatPoints;
        const cost = s.statPointCost('agility');
        c.strokes.sure = 130;
        expect(s.drawStrokes('agility', 1000).ok).toBe(true);
        expect(c.stats.get('agility')).toBe(agility + 100);
        expect([c.strokes.sure, c.unspentStatPoints, s.statPointCost('agility')]).toEqual([30, points, cost]);
        expect(s.drawStrokes('agility', 1).ok).toBe(false);
        expect(s.eraseStrokes().ok).toBe(true);
        expect([c.stats.get('agility'), c.strokes.sure]).toEqual([agility, 130]);
    });

    it('se guardan y vuelven; una partida vieja empieza sin trazos', () => {
        const s = session();
        s.character.strokes.boss('a', 1, 1);
        s.drawStrokes('vitality', 1);
        const save = JSON.parse(JSON.stringify(s.save()));
        const f = new RpgSessionFactory(content());
        const back = f.load(save, 1);
        expect(back.strokes()).toEqual(s.strokes());
        expect(back.character.maxHealth).toBe(s.character.maxHealth);
        delete save.strokes;
        expect(f.load(save, 1).strokes()).toMatchObject({ sure: 0, fresh: 0, drawn: {} });
    });

    it('lo guardado roto no da trazos de más', () => {
        const b = new StrokeBook({ sure: -5, fresh: NaN, chain: [3 as never], drawn: { agility: 900 } });
        expect([b.sure, b.fresh, b.chain.length, b.drawn.agility]).toEqual([0, 0, 0, 100]);
    });
});

describe('trazos en la sesión', () => {
    it('jefe, retos, piedra y caída, cada uno con su aviso', () => {
        const s = session();
        const news: string[] = [];
        s.on((e) => {
            if (e.type === 'strokes') news.push(strokeNews(e, s.strokes().next));
        });
        const boss = (archetype: string) =>
            s.character.emit({ type: 'guardianDefeated', floor: 0, archetype, level: s.character.level });
        const won = { name: 'x', won: true, xp: 0, loot: 0 };
        const spoils = {
            id: 0,
            gold: 1,
            xp: 0,
            kills: 1,
            seconds: 9,
            share: 1,
            items: [],
            participants: [],
            foes: [{ archetype: 'a', level: 1, count: 1 }],
            challenges: [won, { ...won, won: false }, won],
        } as unknown as SpoilsView;
        boss('a');
        s.character.emit({ type: 'spoils', spoils });
        expect(s.strokes()).toMatchObject({ sure: 2, fresh: 3 });
        // Otra pelea cualquiera ya no suma retos a los trazos.
        s.character.emit({ type: 'spoils', spoils });
        expect(s.strokes().fresh).toBe(3);
        s.fixStrokes();
        s.fixStrokes();
        boss('b');
        s.onDeath();
        expect(s.strokes()).toMatchObject({ sure: 7, fresh: 0 });
        expect(news.map((t) => t.match(/\d+/g))).toEqual([['2', '1', '2'], ['2'], ['3'], ['2', '1', '2'], ['1']]);
    });
});
