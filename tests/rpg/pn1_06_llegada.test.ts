// PN1-06 (REB-14): la llegada a Pedasol cierra el primer cruce, y desde entonces Nena pide
// 10 monedas para la gasolina. El cobro lo hace la lancha (stones.json); aquí, la misión y el diálogo.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { RpgContent } from '../../src/rpg/content';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';

const rpg: RpgContent = loadGameData().rpg;

function session(completed: string[]): GameSession {
    const rng = new Rng(3);
    const s = new GameSession(rpg, Character.create(rpg, 'ember_vanguard', 'Prueba', rng), rng);
    s.questLog.restore({ active: [], completed, tracked: null });
    return s;
}

describe('PN1-06 · llegada a Pedasol', () => {
    it('Nena ofrece el cruce tras cobrar el pasaje, y se cierra al hablarle en Pedasol', () => {
        const s = session(['a1_cruce']);
        const log = s.questLog;
        expect(log.state('a1_llegada')).toBe('available');
        expect(log.markerState('boat_igu')).toBe('available');
        expect(log.accept('a1_llegada').ok).toBe(true);
        // Hablarle antes de cruzar no cuenta: el cruce va primero (PN1-04).
        log.signal({ type: 'talk', npcId: 'boat_igu' });
        expect(log.view('a1_llegada')!.objectives.map((o) => o.done)).toEqual([false, false]);
        expect(log.markerState('boat_igu')).toBe('active');
        log.signal({ type: 'position', x: 525, y: 14.6 });
        expect(log.markerState('boat_igu')).toBe('ready');
        log.signal({ type: 'talk', npcId: 'boat_igu' });
        expect(log.turnIn('a1_llegada', 'boat_igu').ok).toBe(true);
        expect(log.state('a1_llegada')).toBe('completed');
    });

    it('tras el primer cruce Nena ya no quiere pescado: pide 10 monedas', () => {
        const antes = session(['a1_cruce']).talk('boat_igu')!;
        expect(antes.text).not.toContain('10 monedas');
        const despues = session(['a1_cruce', 'a1_llegada']).talk('boat_igu')!;
        expect(despues.text).toContain('10 monedas');
        expect(despues.text).toContain('gasolina');
    });

    it('«Vamos.» sube a la lancha, antes y después de que cobre', () => {
        for (const done of [['a1_cruce'], ['a1_cruce', 'a1_llegada']]) {
            const s = session(done);
            const seen: string[] = [];
            s.character.on((e) => seen.push(e.type));
            const go = s.talk('boat_igu')!.options.find((o) => o.text === 'Vamos.');
            expect(go, done.join()).toBeDefined();
            expect(s.chooseDialogue(go!.index)).toBeNull();
            expect(seen).toContain('boardBoat');
        }
        // Sin el pasaje pagado no lo ofrece.
        expect(session([]).talk('boat_igu')!.options.map((o) => o.text)).not.toContain('Vamos.');
    });
});
