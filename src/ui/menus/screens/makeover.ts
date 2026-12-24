// Ventanas de las pócimas de cambio (creador, 2026-12-24): nombre, colores o cuerpo entero.
// La pócima sólo se gasta al confirmar; cerrar la ventana la deja en la mochila.
import type { CommandResult, CharacterSex } from '../../../rpg/contracts';
import type { Appearance } from '../../../rpg/appearance';
import { NAME_MAX, validateName, type MakeoverChange, type MakeoverPart } from '../../../rpg/makeover';
import { tr } from '../../../i18n';
import type { Preview3d } from '../context';
import { button, h } from '../dom';
import { figureSvg, lookEditor } from './lookEditor';
import { modal } from './modals';
import type { CreationPick } from './creation';

export interface MakeoverOptions {
    part: MakeoverPart;
    name: string;
    classId: string;
    sex: CharacterSex;
    look: Appearance;
    preview?: (pick: () => CreationPick) => Preview3d;
    apply(change: MakeoverChange): CommandResult;
    close(): void;
}

const TITLE: Record<MakeoverPart, string> = {
    name: 'Cambiar de nombre',
    colors: 'Cambiar los colores',
    body: 'Cambiar el cuerpo',
};

export function makeoverModal(o: MakeoverOptions): { el: HTMLElement; dispose(): void } {
    const error = h('div.name-error', { role: 'alert' });
    const confirm = (change: MakeoverChange): void => {
        const r = o.apply(change);
        if (r.ok) o.close();
        else error.textContent = tr(r.reason);
    };
    const foot = (yes: () => void, ...extra: HTMLElement[]): HTMLElement =>
        h(
            'div.row-end',
            null,
            ...extra,
            button('Guardar la pócima', o.close),
            button('Beber y cambiar', yes, 'primary'),
        );

    if (o.part === 'name') {
        const input = h('input.name-input', {
            type: 'text',
            maxlength: NAME_MAX,
            spellcheck: 'false',
            autocomplete: 'off',
            value: o.name,
            'aria-label': 'Nombre nuevo',
        });
        const go = (): void => {
            const err = validateName(input.value);
            if (err) {
                error.textContent = tr(err);
                input.focus();
            } else confirm({ name: input.value });
        };
        input.addEventListener('input', () => (error.textContent = ''));
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') return;
            if (e.key === 'Enter') go();
            e.stopPropagation(); // que escribir no dispare atajos
        });
        setTimeout(() => input.select(), 0);
        return {
            el: modal(TITLE.name, 'makeover-name-modal', o.close, input, error, foot(go)),
            dispose: () => undefined,
        };
    }

    const preview = o.preview?.(() => ({ classId: o.classId, sex: editor.sex(), appearance: editor.look() })) ?? null;
    preview?.showcase?.();
    const figure = h('div.cr-figure-box');
    let ready = false;
    const refresh = (): void => {
        if (!ready) return;
        if (preview) preview.refresh();
        else figure.innerHTML = figureSvg(editor.look(), editor.sex());
    };
    const editor = lookEditor({
        part: o.part,
        classId: () => o.classId,
        sex: o.sex,
        look: o.look,
        preview,
        refresh,
        onSex: refresh,
    });
    ready = true;
    editor.classChanged();
    if (preview)
        setTimeout(() => {
            if (preview.element.isConnected) preview.start();
        }, 0);
    const el = modal(
        TITLE[o.part],
        'makeover-modal',
        o.close,
        h(
            'div.cr.makeover-body',
            null,
            h('div.cr-view', null, preview ? preview.element : figure),
            h('div.makeover-look', null, editor.tabsRow, editor.pane),
        ),
        error,
        foot(
            () => confirm({ appearance: editor.look(), sex: editor.sex() }),
            button('Aleatorio', editor.randomize),
            button('Como estaba', editor.reset),
        ),
    );
    return {
        el,
        dispose: () => {
            preview?.stop();
            preview?.dispose?.();
        },
    };
}
