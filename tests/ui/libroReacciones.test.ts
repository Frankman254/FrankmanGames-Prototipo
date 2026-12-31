// El libro leía `reactions.json` con una ruta equivocada y la lista salía siempre vacía, sin avisar.
import { describe, expect, it } from 'vitest';
import { loadReactions } from '../../src/sim/reactions';
import { REACTIONS } from '../../src/ui/menus/spellbook';

describe('Libro de hechizos: pestaña Reacciones', () => {
    it('enseña las 15 reacciones con el mismo multiplicador que usa el combate', () => {
        const combat = loadReactions().reactions;
        expect(REACTIONS.reactions).toHaveLength(15);
        for (const r of REACTIONS.reactions) {
            const real = combat.find((x) => x.id === r.id);
            expect(r.damageMultiplier, r.id).toBe(real?.damageMultiplier);
            expect(r.damageMultiplier, r.id).toBeGreaterThan(1);
            expect(r.description, r.id).not.toBe('');
        }
    });
});
