import { tr, trf } from '../../i18n';

export function presetName(name: string): string {
    const items = /^Catálogo de objetos (\d+)$/.exec(name);
    return items ? trf('Catálogo de objetos {index}', { index: items[1]! }) : name;
}

export function presetRole(role: string): string {
    return role
        .split(' · ')
        .map((label) => {
            switch (label) {
                case 'conjunto':
                    return tr('conjunto');
                case 'ver y probar el set':
                    return tr('ver y probar el set');
                case 'catálogo':
                    return tr('catálogo');
                case 'hechizos, iconos y efectos':
                    return tr('hechizos, iconos y efectos');
                case 'objetos e iconos':
                    return tr('objetos e iconos');
                default:
                    return tr(label);
            }
        })
        .join(' · ');
}

export function presetDescription(description: string): string {
    const set =
        /^Las (\d+) piezas puestas a nivel (\d+), con sus bonos de conjunto; puntos libres para repartir\.$/.exec(
            description,
        );
    if (set)
        return trf(
            'Las {pieces} piezas puestas a nivel {level}, con sus bonos de conjunto; puntos libres para repartir.',
            { pieces: set[1]!, level: set[2]! },
        );

    const spells =
        /^(\d+) hechizos actuales de clase y universales, incluidos los de QA; barra inicial con (\d+) para revisar iconos y efectos\.$/.exec(
            description,
        );
    if (spells)
        return trf(
            '{count} hechizos actuales de clase y universales, incluidos los de QA; barra inicial con {bar} para revisar iconos y efectos.',
            { count: spells[1]!, bar: spells[2]! },
        );

    const items = /^(\d+) objetos reales · niveles (.+) · desde (.+) hasta (.+)\.$/.exec(description);
    if (items)
        return trf('{count} objetos reales · niveles {levels} · desde {first} hasta {last}.', {
            count: items[1]!,
            levels: items[2]!,
            first: items[3]!,
            last: items[4]!,
        });

    return tr(description);
}
