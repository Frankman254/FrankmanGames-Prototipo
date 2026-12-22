// HECHIZO-AVISO: textos de la tarjeta, en el idioma actual (también el nombre del hechizo).
// Puro, sin DOM, para probarlo en inglés.
import { tr, trf } from '../../i18n';

export interface SpellHintTexts {
    title: string;
    how: string;
}

export function spellHintTexts(name: string, keyLabel: string): SpellHintTexts {
    return {
        title: trf('Lanza tu primer hechizo: {name}', { name: tr(name) }),
        how: trf('Pulsa {key}, apunta a un bicho con el ratón y haz clic.', { key: keyLabel }),
    };
}
