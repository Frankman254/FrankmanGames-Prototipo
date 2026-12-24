// PRIN-NIVEL (creador, 2026-12-20, preguntas 35 y 36): la principal que pide nivel 5 u 8 sigue en el
// diario con su requisito y señala secundarias cercanas; Aurelio se queda en la fonda y los textos lo dicen.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { isMainQuest, QuestLog } from '../../src/rpg/quests';
import { Rng } from '../../src/core/rng';

const rpg = loadGameData().rpg;

function log(level: number, completed: string[]): QuestLog {
    const h = Character.create(rpg, 'ember_vanguard', 'Prueba', new Rng(35));
    while (h.level < level) h.gainXp(h.xpToNext - h.xp);
    const q = new QuestLog(rpg, h);
    q.restore({ active: [], completed, tracked: null });
    return q;
}

const ANTES_DUENDES = ['a1_despertar', 'a1_piedra', 'q_igu_marcas', 'a1_cruce', 'a1_llegada'];

describe('PRIN-NIVEL · la historia no se acaba por nivel', () => {
    it('las principales son las del acto y las dos que piden nivel siguen siendo de 5 y 8', () => {
        expect(isMainQuest(rpg.quests['a1_duendes']!)).toBe(true);
        expect(isMainQuest(rpg.quests['q_coc_cerro']!)).toBe(false);
        expect(rpg.quests['a1_duendes']!.minLevel).toBe(5);
        expect(rpg.quests['a1_estacas']!.minLevel).toBe(8);
    });

    it('a nivel 4 en Pedasol, la siguiente principal sale con su requisito y con secundarias para hacer ya', () => {
        const q = log(4, ANTES_DUENDES);
        expect(q.state('a1_duendes')).toBe('locked');
        const g = q.storyGate()!;
        expect(g).toMatchObject({ questId: 'a1_duendes', minLevel: 5, level: 4, giver: { id: 'tienda_ped' } });
        expect(g.side.length).toBeGreaterThan(0);
        for (const s of g.side) {
            expect(isMainQuest(rpg.quests[s.id]!), s.id).toBe(false);
            expect(['available', 'active', 'ready']).toContain(q.state(s.id));
        }
        // La más cercana al PNJ de la principal va primero.
        const at = rpg.npcs['tienda_ped']!.position;
        const d = g.side.map((s) => {
            const p = rpg.npcs[s.giver.id]!.position;
            return Math.hypot(p.x - at.x, p.y - at.y);
        });
        expect([...d].sort((a, b) => a - b)).toEqual(d);
    });

    it('con el nivel ya alcanzado no hay aviso: la misión está disponible y el PNJ lleva su «!»', () => {
        const q = log(5, ANTES_DUENDES);
        expect(q.state('a1_duendes')).toBe('available');
        expect(q.storyGate()).toBeNull();
    });

    it('a nivel 6 al final, la que espera es la de las estacas, con nivel 8 y la fondera', () => {
        const g = log(6, [...ANTES_DUENDES, 'a1_duendes']).storyGate()!;
        expect(g).toMatchObject({ questId: 'a1_estacas', minLevel: 8, level: 6, giver: { id: 'fonda_sab' } });
    });

    it('sin principal pendiente por requisitos (aún en Iguanera) no hay aviso', () => {
        expect(log(1, []).storyGate()).toBeNull();
    });

    it('Aurelio está en la fonda, y el resumen y el objetivo mandan a la fonda', () => {
        const fonda = rpg.npcs['fonda_sab']!.position;
        const topo = rpg.npcs['topo_sab']!.position;
        expect(Math.hypot(topo.x - fonda.x, topo.y - fonda.y)).toBeLessThan(10);
        const e = rpg.quests['a1_estacas']!;
        expect(e.turnIn).toBe('topo_sab');
        expect(e.summary).toMatch(/fonda/);
        expect(e.summary).not.toMatch(/al final de la línea/);
        const talk = e.objectives.find((o) => o.type === 'talk')!;
        expect(talk.text).toMatch(/fonda/);
        expect(talk.text).toMatch(/Aurelio/);
    });
});
