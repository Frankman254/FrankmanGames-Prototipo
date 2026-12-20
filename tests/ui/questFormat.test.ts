import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../../src/i18n';
import keybindingsJson from '../../data/ui/keybindings.json';
import { KeyMap, parseKeybindings, UI_ACTIONS } from '../../src/ui/menus/keybindings';
import { nextStepText, objectiveText, rewardText } from '../../src/ui/menus/questFormat';
import { session } from '../rpg/helpers';

describe('textos de misiones', () => {
    afterEach(() => void setLanguage('es'));

    it('recompensa, objetivos y siguiente paso', () => {
        const s = session();
        const c = s.content;
        expect(
            rewardText(
                { xp: 40, gold: 12, items: [{ itemId: 'minor_health_potion', quantity: 3 }], learnSpell: 'gust' },
                c,
            ),
        ).toBe('40 XP · 12 monedas · Poción de vida menor ×3 · Hechizo: Ráfaga');
        expect(rewardText({ xp: 0, gold: 0, items: [], learnSpell: null }, c)).toBe('Nada más que las gracias');
        expect(objectiveText({ text: 'Lobos', current: 2, required: 3, done: false })).toBe('Lobos 2/3');
        expect(objectiveText({ text: 'Habla con Celso', current: 0, required: 1, done: false })).toBe(
            'Habla con Celso',
        );
        s.questLog.accept('q_perch_supper');
        expect(nextStepText(s.trackedQuest()!)).toBeNull();
        for (let i = 0; i < 3; i++) s.character.emit({ type: 'fished', itemId: 'fish_silver_perch' });
        s.character.give('fish_silver_perch', 2);
        expect(nextStepText(s.questLog.view('q_perch_supper')!)).toBe('Entrégasela a Marina Junco');
    });

    it('en inglés traduce el objetivo con cuenta y los objetos de la recompensa', () => {
        const c = session().content;
        setLanguage('en');
        const text = c.quests['a1_despertar']!.objectives[1]!.text;
        expect(objectiveText({ text, current: 1, required: 2, done: false })).toBe(
            'Frigatebirds pecking at your things 1/2',
        );
        expect(
            rewardText({ xp: 40, gold: 5, items: [{ itemId: 'minor_health_potion', quantity: 2 }], learnSpell: null }, c),
        ).toBe('40 XP · 5 coins · Minor health potion ×2');
    });

    it('N abre el diario y lo resuelve la interfaz', () => {
        const keys = new KeyMap(parseKeybindings(keybindingsJson));
        expect(keys.action('KeyN')).toBe('journal');
        expect(UI_ACTIONS.has('journal')).toBe(true);
    });
});
