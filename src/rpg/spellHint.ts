// HECHIZO-AVISO (creador, 2026-12-21: «Sí, enseñarlo»). PELEAS-01 midió que con solo golpes
// básicos se muere contra las tijeretas de `a1_despertar` y que con hechizos las tres clases
// ganan. Antes de esa pelea el jugador aprende a lanzar el primer hechizo de su barra.
//
// El aviso no tiene estado propio salvo la bandera `hechizo.lanzado`, que pone la sesión al
// primer hechizo (no el golpe básico). Sale solo en la partida nueva (bandera `rumbo.inicio`),
// cuando ya no queda arma ni prenda por ponerse (EQUIPO-AVISO va primero) y, con el tutorial
// en marcha, cuando el paso en curso es el del hechizo. Puro: sin DOM ni Babylon.
import type { Character } from './character';
import { RUMBO_FLAGS } from './rumbo';
import { hotbarFillOrder, requiredLevel } from './spells';
import { SPELL_FLAG, TUTORIAL, TUTORIAL_FLAGS, currentStep, needsChoice, type TutorialDef } from './tutorial';

export { SPELL_FLAG };

export interface SpellHint {
    /** Hueco de la barra (0 = primero); la tecla es la de `hotbar{slot + 1}`. */
    slot: number;
    spellId: string;
    name: string;
}

type Has = (flag: string) => boolean;

/** Primer hechizo que se puede lanzar ya, en el orden en que se llena la barra. */
export function firstSpell(c: Character): SpellHint | null {
    const sb = c.spellbook;
    for (const i of hotbarFillOrder(sb.hotbar.length)) {
        const id = sb.hotbar[i];
        if (!id) continue;
        const def = c.content.spells[id];
        if (!def || c.level < requiredLevel(def)) continue;
        return { slot: i, spellId: id, name: def.name };
    }
    return null;
}

/** El aviso que se muestra, o null. `equipPending` = EQUIPO-AVISO tiene algo que enseñar. */
export function spellHint(c: Character, has: Has, equipPending: boolean, def: TutorialDef = TUTORIAL): SpellHint | null {
    if (!has(RUMBO_FLAGS.inicio) || has(SPELL_FLAG)) return null;
    if (needsChoice(has) || equipPending) return null;
    if (has(TUTORIAL_FLAGS.si)) {
        // Con tutorial, la tarjeta acompaña su paso; antes no se adelanta.
        const step = def.steps.findIndex((s) => s.check === 'hechizo');
        if (step >= 0 && currentStep(has, def) < step) return null;
    }
    return firstSpell(c);
}
