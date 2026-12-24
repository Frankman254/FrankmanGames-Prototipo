// UI-LOTE-24: la barra de experiencia enseña la del personaje o la del oficio elegido.
import { describe, expect, it } from 'vitest';
import type { ProfessionView } from '../../src/rpg/professions';
import { xpLine } from '../../src/ui/menus/xpBar';

const p = { level: 12, xp: 50, xpToNext: 200 };
const jobs = [{ id: 'miner', name: 'Minero', level: 4, xp: 30, xpToNext: 40 }] as ProfessionView[];

describe('barra de experiencia', () => {
    it('sin elección, la del personaje; con un oficio, la suya', () => {
        expect(xpLine(null, p, jobs)).toMatchObject({ percent: 25, job: false, text: 'Nivel 12 · 50 / 200 XP' });
        expect(xpLine('miner', p, jobs)).toMatchObject({ percent: 75, job: true, text: 'Minero · nivel 4 · 30 / 40 XP' });
    });
    it('un oficio que ya no existe vuelve al personaje y el nivel tope se enseña lleno', () => {
        expect(xpLine('borrado', p, jobs).job).toBe(false);
        expect(xpLine(null, { level: 200, xp: 0, xpToNext: 0 }, [])).toMatchObject({ percent: 100, text: 'Nivel 200 · al máximo' });
    });
});
