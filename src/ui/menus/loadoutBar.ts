// CONJ-01 — «Mis conjuntos»: cinco botones para guardar y ponerse de una vez el equipo y la barra de
// hechizos. Sale en la mochila y en el libro de hechizos. La lógica está en `src/rpg/loadouts.ts`.
import type { CommandResult } from '../../rpg/contracts';
import { LOADOUT_ICONS, LOADOUT_NAME_MAX } from '../../rpg/loadouts';
import { tr, trf } from '../../i18n';
import { spellAccess } from '../spellAccess';
import { button, clear, h } from './dom';
import type { UiContext } from './context';
import { loadoutIconName, loadoutIconHtml, loadoutMark } from './loadoutIcons';

/** Conjunto señalado en la caja; compartido por la mochila y el libro. */
let selected = 0;
/** La fila de iconos está desplegada. */
let picking = false;

export function renderLoadoutBar(ctx: UiContext, box: HTMLElement): void {
    const s = ctx.session();
    const list = s.loadouts?.();
    clear(box);
    box.hidden = !list;
    if (!list) return;
    const hand = spellAccess().mode === 'mano';
    const again = (r: CommandResult | undefined, ok: string): void => {
        if (r) { if (!r.ok) ctx.toast(r.reason, 'warn'); else if (ok) ctx.toast(ok, 'info'); }
        renderLoadoutBar(ctx, box);
    };
    const chips = h('div.loadout-chips');
    list.forEach((l, i) => {
        const chip = h(`button.loadout-chip${l ? '' : '.empty'}${l?.active ? '.active' : ''}${i === selected ? '.sel' : ''}` as 'button', {
            type: 'button',
            'aria-pressed': String(i === selected),
        });
        const mark = h('b', { text: String(i + 1) });
        if (l?.icon) mark.innerHTML = loadoutIconHtml(l.icon);
        chip.append(mark, h('span', { text: l ? l.name : tr('Vacío') }));
        chip.title = l
            ? (l.pieces === 1 ? trf('1 pieza y {spells} hechizos', { spells: l.spells }) : trf('{pieces} piezas y {spells} hechizos', { pieces: l.pieces, spells: l.spells }))
            : tr('Pulsa Guardar para meter aquí lo que llevas puesto y tu barra');
        chip.addEventListener('click', () => {
            selected = i;
            picking = false;
            if (l && !l.active) again(s.useLoadout?.(i), '');
            else renderLoadoutBar(ctx, box);
        });
        if (l && s.pinLoadout)
            ctx.drag.draggable(
                chip,
                () => ({ kind: 'loadout', index: i }),
                () => loadoutMark(l.icon, i),
            );
        chips.appendChild(chip);
    });
    const cur = list[selected] ?? null;
    const name = h('input.loadout-name', {
        type: 'text',
        maxlength: LOADOUT_NAME_MAX,
        placeholder: tr('Nombre del conjunto'),
        'aria-label': tr('Nombre del conjunto'),
    });
    name.value = cur?.name ?? '';
    name.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') name.blur();
        e.stopPropagation();
    });
    name.addEventListener('change', () => {
        if (!cur) return;
        // Sin repintar: el clic en «Guardar» que quitó el foco debe encontrar su botón donde estaba.
        const r = s.renameLoadout?.(selected, name.value);
        if (r && !r.ok) return ctx.toast(r.reason, 'warn');
        const now = s.loadouts?.()[selected]?.name ?? name.value;
        name.value = now;
        chips.children[selected]!.querySelector('span')!.textContent = now;
        ctx.toast(tr('Nombre cambiado'), 'info');
    });
    const icons = h('div.loadout-icons');
    if (cur && picking) {
        const pick = (id: (typeof LOADOUT_ICONS)[number] | null, label: string): void => {
            const b = h(`button.loadout-icon${(cur.icon ?? null) === id ? '.sel' : ''}` as 'button', {
                type: 'button',
                title: tr(label),
                'aria-label': tr(label),
            });
            if (id) b.innerHTML = loadoutIconHtml(id);
            else b.textContent = String(selected + 1);
            b.addEventListener('click', () => {
                picking = false;
                again(s.setLoadoutIcon?.(selected, id), '');
            });
            icons.append(b);
        };
        pick(null, 'Sin icono: enseña el número');
        for (const id of LOADOUT_ICONS) pick(id, loadoutIconName(id));
    }
    const save = (): void => again(s.saveLoadout?.(selected, name.value), tr('Conjunto guardado'));
    const tools = h(
        'div.loadout-tools',
        null,
        name,
        button(
            'Guardar',
            () =>
                cur && !cur.active
                    ? ctx.confirm({
                          title: 'Guardar conjunto',
                          text: trf('«{name}» pasará a ser lo que llevas puesto y tu barra de ahora.', { name: cur.name }),
                          yes: 'Guardar',
                          onYes: save,
                      })
                    : save(),
            'small',
        ),
    );
    if (cur && s.setLoadoutIcon)
        tools.append(
            button(
                'Icono',
                () => {
                    picking = !picking;
                    renderLoadoutBar(ctx, box);
                },
                'small',
            ),
        );
    if (cur)
        tools.append(
            button(
                'Vaciar',
                () =>
                    ctx.confirm({
                        title: 'Vaciar conjunto',
                        text: trf('Se borra «{name}». Tus objetos y hechizos no se tocan.', { name: cur.name }),
                        yes: 'Vaciar',
                        onYes: () => again(s.clearLoadout?.(selected), tr('Conjunto vaciado')),
                    }),
                'small',
            ),
        );
    const hint = hand
        ? 'Cada conjunto guarda tu equipo y tu barra. Un clic se lo pone; también Mayús + 1 a 5. Arrástralo a la barra de objetos para tenerlo a mano. Fuera de combate.'
        : 'Cada conjunto guarda tu equipo y tu barra. Un clic se lo pone. Arrástralo a la barra de objetos para tenerlo a mano. Fuera de combate.';
    const title = h('h4', { text: 'Mis conjuntos' });
    title.title = tr(hint);
    box.append(title, chips, tools, ...(icons.childElementCount ? [icons] : []), h('p.hint', { text: hint }));
}
