// EQUIPO-AVISO: textos de la tarjeta, en el idioma actual (también el nombre de la pieza).
// Puro, sin DOM, para probarlo en inglés.
import { tr, trf } from '../../i18n';

export interface EquipHintTexts {
    title: string;
    how: string;
    more: string | null;
}

export function equipHintTexts(name: string, more: number, bagOpen: boolean, keyLabel: string): EquipHintTexts {
    return {
        title: trf('Equípate: {name}', { name: tr(name) }),
        how: bagOpen
            ? tr('Haz doble clic en la pieza que brilla para ponértela.')
            : trf('Abre la mochila ({key}) y haz doble clic en la pieza que brilla.', { key: keyLabel }),
        more:
            more <= 0
                ? null
                : more === 1
                  ? tr('Y 1 pieza más espera en la mochila.')
                  : trf('Y {n} piezas más esperan en la mochila.', { n: more }),
    };
}
