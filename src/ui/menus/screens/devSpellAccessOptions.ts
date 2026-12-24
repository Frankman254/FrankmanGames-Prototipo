// Opciones › Controles › Acceso a los hechizos (HZ-UX-01): modos de prueba para llegar a la fila 3
// sin quitar hechizos ni combinaciones raras, y apoyos «sobre ti» con indicador. Son de esta
// máquina (localStorage) y se aplican al momento.
import {
    ACCESS_KEY_NAMES,
    ACCESS_KEYS,
    ACCESS_MODE_NAMES,
    ACCESS_MODES,
    SELF_BUFF_REACH_MAX,
    SPELL_ACCESS_DEFAULTS,
    WHEEL_SOURCE_NAMES,
    WHEEL_SOURCES,
    setSpellAccess,
    spellAccess,
    type SpellAccess,
} from '../../spellAccess';
import { button, h } from '../dom';

const ROW_NAMES: Record<number, string> = { 1: 'Fila 2', 2: 'Fila 3', 3: 'Fila 4', 4: 'Fila 5' };

export function devSpellAccessOptions(): HTMLElement[] {
    const refreshers: (() => void)[] = [];
    const rows: Partial<Record<keyof SpellAccess, HTMLElement>> = {};
    const showFor = (): void => {
        const m = spellAccess().mode;
        const vis: Partial<Record<keyof SpellAccess, boolean>> = {
            rowsKey: m === 'mano',
            halfKey: m === 'mano',
            pageKey: m === 'pagina',
            layerKey: m === 'capa',
            layerRow: m === 'capa',
            wheelKey: m === 'rueda',
            wheelSource: m === 'rueda',
            wheelReleaseCasts: m === 'rueda',
        };
        for (const [k, el] of Object.entries(rows)) el.hidden = vis[k as keyof SpellAccess] === false;
    };
    const pick = <K extends keyof SpellAccess>(
        label: string,
        key: K,
        list: readonly SpellAccess[K][],
        name: (v: SpellAccess[K]) => string,
    ): HTMLElement => {
        const sel = h('select', { 'data-opt': `dev.access.${key}` });
        list.forEach((v, i) => sel.appendChild(h('option', { value: String(i), text: name(v) })));
        const sync = (): void => void (sel.value = String(list.indexOf(spellAccess()[key])));
        sync();
        sel.addEventListener('change', () => {
            setSpellAccess({ [key]: list[Number(sel.value)] } as Partial<SpellAccess>);
            for (const r of refreshers) r();
            showFor();
        });
        refreshers.push(sync);
        const row = h('label.opt-row.pick', null, h('span', { text: label }), sel);
        rows[key] = row;
        return row;
    };
    const release = h('input', { type: 'checkbox', 'data-opt': 'dev.access.wheelReleaseCasts' });
    release.checked = spellAccess().wheelReleaseCasts;
    release.addEventListener('change', () => setSpellAccess({ wheelReleaseCasts: release.checked }));
    refreshers.push(() => (release.checked = spellAccess().wheelReleaseCasts));
    rows.wheelReleaseCasts = h('label.opt-row.check', null, h('span', { text: 'Soltar la tecla lanza lo señalado' }), release);

    const reachOut = h('output');
    const reach = h('input', { type: 'range', min: 0, max: SELF_BUFF_REACH_MAX, step: 1, 'data-opt': 'dev.access.selfBuffReach' });
    const reachSync = (): void => {
        const v = spellAccess().selfBuffReach;
        reach.value = String(v);
        reachOut.replaceChildren(
            h('span', { text: v === 0 ? 'Apagado' : `${v} ${v === 1 ? 'casilla' : 'casillas'}` }),
        );
    };
    reachSync();
    reach.addEventListener('input', () => {
        setSpellAccess({ selfBuffReach: Number(reach.value) });
        reachSync();
    });
    refreshers.push(reachSync);

    const out = [
        h('h4', { text: 'Acceso a los hechizos' }),
        pick('Modo', 'mode', ACCESS_MODES, (v) => ACCESS_MODE_NAMES[v]),
        pick('Tecla de filas 3, 4 y 5 (se mantiene)', 'rowsKey', ACCESS_KEYS, (v) => ACCESS_KEY_NAMES[v]),
        pick('Tecla de media fila (mantener o un toque)', 'halfKey', ACCESS_KEYS, (v) => ACCESS_KEY_NAMES[v]),
        pick('Tecla para pasar de fila', 'pageKey', ACCESS_KEYS, (v) => ACCESS_KEY_NAMES[v]),
        pick('Tecla que se mantiene', 'layerKey', ACCESS_KEYS, (v) => ACCESS_KEY_NAMES[v]),
        pick('Fila de la capa', 'layerRow', [1, 2, 3, 4], (v) => ROW_NAMES[v] ?? String(v)),
        pick('Tecla de la rueda', 'wheelKey', ACCESS_KEYS, (v) => ACCESS_KEY_NAMES[v]),
        pick('Qué sale en la rueda', 'wheelSource', WHEEL_SOURCES, (v) => WHEEL_SOURCE_NAMES[v]),
        rows.wheelReleaseCasts,
        h('p.hint', {
            text: 'Mano izquierda: con Mayús mantenida, Q…P lanzan la fila 3, A…Ñ la 4 y Z…- la 5. Alt pone en Q W E R T (y A S D F G, Z X C V B) los cinco hechizos de la derecha: mantenida, solo mientras tanto; con un toque, se queda así hasta el siguiente. En Windows, si Mayús cinco veces seguidas abre «Teclas especiales», desactívalo en Accesibilidad. Páginas: Q…P lanzan la fila marcada en la barra; la tecla pasa de la 1 a la 5. Capa: mientras se mantiene la tecla, Q…P lanzan la otra fila. Rueda: mantener la tecla abre una rueda junto al cursor; se señala moviendo el ratón y se lanza al soltar o con clic (Esc la cierra). Las teclas propias de cada fila siguen funcionando. Es de esta máquina, no de la partida.',
        }),
        h('label.opt-row', null, h('span', { text: 'Apoyos «sobre ti» con indicador' }), reach, reachOut),
        h('p.hint', {
            text: 'Con alcance, los hechizos de mejora que caían sólo en ti se apuntan: van al aliado bajo el cursor y, si no hay ninguno, a ti. Apagado: como siempre (salen al pulsar, sobre ti).',
        }),
        h(
            'div.opt-row.check',
            null,
            h('span', { text: 'Acceso como estaba' }),
            button('Restablecer', () => {
                setSpellAccess({ ...SPELL_ACCESS_DEFAULTS });
                for (const r of refreshers) r();
                showFor();
            }),
        ),
    ];
    showFor();
    return out;
}
