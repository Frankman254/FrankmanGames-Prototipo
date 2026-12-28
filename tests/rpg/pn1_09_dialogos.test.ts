// PN1-09 (creador, 2026-12-15): cada PNJ habla según el momento de la misión (mientras falta
// algo, al cumplir y en genérico cuando no tiene nada), y con dos misiones a la vez no chocan.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { RpgContent } from '../../src/rpg/content';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';

const rpg: RpgContent = loadGameData().rpg;
const q = rpg.quests;

/** Iguanera hasta la cena de Nena, nivel 3: puede llevar a la vez el pasaje (de Nena) y la anguila (de Eligio, para Nena). */
function session(): GameSession {
    const rng = new Rng(9);
    const c = Character.create(rpg, 'mangrove_hunter', 'Prueba', rng);
    while (c.level < 3) c.gainXp(50);
    const s = new GameSession(rpg, c, rng);
    s.questLog.restore({
        active: [],
        completed: ['a1_despertar', 'a1_piedra', 'q_igu_marcas', 'q_igu_ronda', 'q_igu_satos', 'q_igu_pesca'],
        tracked: null,
    });
    return s;
}
const options = (s: GameSession, npc: string) => s.talk(npc)!.options.map((o) => o.text);
const choose = (s: GameSession, npc: string, text: string) => {
    const v = s.talk(npc)!;
    const o = v.options.find((x) => x.text === text);
    expect(o, `${npc}: «${text}» en ${v.options.map((x) => x.text).join(' | ')}`).toBeDefined();
    return s.chooseDialogue(o!.index)!;
};

describe('PN1-09 · diálogos según el estado', () => {
    it('Iguanera: cada misión tiene qué decir al cumplirla, y quien la recibe sin darla, mientras falta', () => {
        for (const d of Object.values(q).filter((d) => d.giver === 'warden_igu' || d.giver === 'boat_igu')) {
            expect(d.readyText, d.id).toBeTruthy();
            if (d.turnIn !== d.giver) expect(d.waitText, d.id).toBeTruthy();
        }
    });

    it('dos misiones a la vez sobre Nena: saluda con una y la otra queda en su opción, cada una con su voz', () => {
        const s = session();
        const log = s.questLog;
        expect(log.accept('a1_cruce').ok).toBe(true); // de Nena
        expect(log.accept('s_igu_anguila').ok).toBe(true); // de Eligio, se entrega a Nena
        // Sin seguir ninguna: va la primera aceptada, con el encargo de Nena.
        let v = s.talk('boat_igu')!;
        expect(v.text).toBe(q['a1_cruce']!.progressText);
        expect(v.quest?.id).toBe('a1_cruce');
        expect(options(s, 'boat_igu')).toContain('Sobre «La apuesta de la anguila»…');
        expect(options(s, 'boat_igu')).not.toContain('Sobre «El pasaje de Nena»…');
        // La anguila, en boca de Nena, no repite el encargo de Eligio.
        v = choose(s, 'boat_igu', 'Sobre «La apuesta de la anguila»…');
        expect(v.text).toBe(q['s_igu_anguila']!.waitText);
        expect(v.text).not.toBe(q['s_igu_anguila']!.progressText);
        // Siguiendo la anguila, el saludo es ése y el pasaje pasa a la opción.
        log.track('s_igu_anguila');
        expect(s.talk('boat_igu')!.text).toBe(q['s_igu_anguila']!.waitText);
        expect(options(s, 'boat_igu')).toContain('Sobre «El pasaje de Nena»…');
        // Eligio, que la dio, repite su encargo; del pasaje de Nena no tiene nada que decir.
        expect(s.talk('warden_igu')!.text).toBe(q['s_igu_anguila']!.progressText);
        expect(options(s, 'warden_igu').some((t) => t.includes('El pasaje de Nena'))).toBe(false);
    });

    it('al cumplir: quien la recibe lo dice al saludar y ofrece entregar; luego, el texto de entrega', () => {
        const s = session();
        const log = s.questLog;
        log.accept('a1_cruce');
        log.accept('s_igu_anguila');
        const c = s.character;
        c.pickUp(c.items.create('fish_storm_eel'), true);
        log.signal({ type: 'fish', itemId: 'fish_storm_eel' });
        log.signal({ type: 'talk', npcId: 'boat_igu' }); // abrir la conversación ya cuenta
        expect(log.state('s_igu_anguila')).toBe('ready');
        // REVISION-05: entregar va delante de la charla, nunca escondido tras «Ver más».
        expect(options(s, 'boat_igu')[0]).toBe('Entregar: La apuesta de la anguila');
        // Lo que está para entregar va antes que lo que falta, aunque se aceptó después.
        expect(s.talk('boat_igu')!.text).toBe(q['s_igu_anguila']!.readyText);
        expect(options(s, 'boat_igu')).toContain('Entregar: La apuesta de la anguila');
        expect(options(s, 'boat_igu')).toContain('Sobre «El pasaje de Nena»…');
        // Eligio ya no tiene nada que decir de una misión que se entrega a Nena.
        expect(s.talk('warden_igu')!.text).not.toBe(q['s_igu_anguila']!.progressText);
        const done = choose(s, 'boat_igu', 'Entregar: La apuesta de la anguila');
        expect(done.text).toBe(q['s_igu_anguila']!.completeText);
        // Después vuelve al pasaje, que sigue en curso.
        expect(s.talk('boat_igu')!.text).toBe(q['a1_cruce']!.progressText);
    });

    it('genérico: sin nada en curso, el PNJ dice lo suyo según la historia', () => {
        const s = session();
        const generic = s.talk('boat_igu')!;
        expect(generic.quest).toBeNull();
        expect(generic.text).toBe(rpg.npcs['boat_igu']!.dialogue.nodes['hello']!.text);
        s.questLog.restore({ active: [], completed: ['a1_cruce', 'a1_llegada'], tracked: null });
        expect(s.talk('boat_igu')!.text).toBe(rpg.npcs['boat_igu']!.dialogue.nodes['fare']!.text);
    });

    it('MIS-RESPUESTAS-01: a quien te mandan a preguntar contesta sobre la misión mientras dura', () => {
        const s = session();
        s.questLog.accept('v_igl_vela');
        const o = q['v_igl_vela']!.objectives.flatMap((x) => (x.type === 'talk' ? [x] : []));
        const talk = (id: string) => {
            s.questLog.signal({ type: 'talk', npcId: id }); // abrir la conversación ya cuenta
            return s.talk(id)!.text;
        };
        // Odila no tiene nada que decir hasta que Nieves te manda a ella.
        expect(talk('guard')).not.toBe(o[1]!.reply);
        expect(talk('iglesia_vecina')).toBe(o[0]!.reply);
        expect(talk('guard')).toBe(o[1]!.reply);
        talk('iglesia_sacristana');
        expect(s.questLog.state('v_igl_vela')).toBe('ready');
        s.questLog.turnIn('v_igl_vela');
        expect(s.talk('iglesia_vecina')!.text).not.toBe(o[0]!.reply);
    });

    it('todo paso intermedio de «habla con» tiene su respuesta', () => {
        for (const [id, d] of Object.entries(q))
            d!.objectives.slice(0, -1).forEach((o) => {
                if (o.type === 'talk') expect(o.reply, `${id}: ${o.npcId}`).toBeTruthy();
            });
    });
});
