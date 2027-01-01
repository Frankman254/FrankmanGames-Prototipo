// HUD de partida, todo abajo como en DOFUS: marco del personaje (vida, recurso
// con el color de la clase, nombre y nivel) a la izquierda de la barra, XP,
// barra de hechizos con barrido de enfriamiento, pociones rápidas
// (Q/E), estados con tiempo, retrato de la mascota y accesos a los paneles.
// Se refresca cada fotograma con lo que dan las vistas de la sesión.
import { resizeWatch } from '../resizeWatch';
import { tr, trf } from '../../i18n';
import { artIcon, gameMenuIconUrl, portraitImg, type GameMenuIconId } from './artIcons';
import { systemIcon } from './systemIcons';
import type { HotbarSlotState, ItemInstance, QuickUseKind } from '../../rpg/contracts';
import { itemTip, type UiContext } from './context';
import { Vitals } from './vitals';
import { XpBar } from './xpBar';
import { h, clear, setAttributeIfChanged, setHidden } from './dom';
import { dropAttr } from './drag';
import { CAST_MODE_NAMES, CAST_MODES } from '../../sim/castModes';
import { finalPower } from './characterLogic';
import { spellCost } from '../../rpg/spells';
import { spellTooltip, type TipLine } from './format';
import { itemIcon, namedIcon, spellIcon, statusIcon } from './icons';
import { loadoutMark } from './loadoutIcons';
import { HOTBAR_ROW, HOTBAR_SLOTS, type Action } from './keybindings';
import { accessState, handLabel, thirdRowLabel } from '../spellAccess';
import { unusedHotbarRows } from './hotbarRows';
import {
    addRow,
    canAddRow,
    canRemoveRow,
    parseRowStates,
    removeRow,
    rowVisible,
    serializeRowStates,
    type RowState,
} from './hotbarRowControls';

interface HotSlot {
    root: HTMLElement;
    icon: HTMLElement;
    sweep: HTMLElement;
    time: HTMLElement;
    cost: HTMLElement;
    rank: HTMLElement;
    key: string;
    spellId: string | null | undefined;
}

interface Potion {
    kind: QuickUseKind;
    root: HTMLElement;
    icon: HTMLElement;
    count: HTMLElement;
    key: string;
    itemId: string | null | undefined;
}

interface ItemBarSlot {
    /** Conjunto fijado aquí, o null si lo ocupa un consumible. */
    loadout: number | null;
    root: HTMLElement;
    icon: HTMLElement;
    count: HTMLElement;
    key: string;
    uid: string | null;
    itemId: string | null;
}

function keyboardAction(root: HTMLElement, label: string): void {
    root.setAttribute('role', 'button');
    root.tabIndex = 0;
    root.setAttribute('aria-label', label);
    root.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        root.click();
    });
}

export class GameHud {
    readonly el: HTMLElement;
    private readonly portrait: HTMLElement;
    private readonly levelBadge: HTMLElement;
    private readonly nameEl: HTMLElement;
    private readonly vitals: Vitals;
    private readonly xpBar: XpBar;
    private readonly statusRow: HTMLElement;
    private readonly petBox: HTMLElement;
    private readonly reason: HTMLElement;
    private readonly slots: HotSlot[] = [];
    private readonly potions: Potion[] = [];
    /** U07: los demás consumibles de la mochila en la barra de objetos (uno por objeto). */
    private readonly itemSlots: ItemBarSlot[] = [];
    private extraKey = '';
    /** Despliega la barra de objetos: lo que se acaba de fijar tiene que quedar a la vista. */
    openItemBar: () => void = () => {};
    private readonly pointsDot: HTMLElement;
    private reasonTimer = 0;
    private statusKey = '';
    private petKey = '';
    private classKey = '';
    /** PN1-28: estado de cada fila de la barra (quitada, de serie o añadida). Se guarda en localStorage. */
    private rowStates: RowState[] = [1, 1, 0];
    /** UI-PUL-04: filas vacías sin nada debajo (de serie no se ven). */
    private unusedRows: boolean[] = [];
    private readonly rowsContainer: HTMLElement;
    /**
     * PN1-28: las filas por número. Con la barra separada las filas 2 y 3 salen del contenedor, y
     * buscarlas por su posición en él dejaba sin tocar justo esas (sus botones no hacían nada).
     */
    private readonly rowEls: HTMLElement[] = [];
    /** PN1-28: «−» y «+» de la barra unida (con la barra separada, cada fila lleva los suyos). */
    private readonly rowToggles: HTMLElement;
    private readonly rowButtons: { add: HTMLButtonElement; remove: HTMLButtonElement | null; row: number | null }[] = [];
    /** Posiciones absolutas guardadas para cada fila cuando está separada (modo split). */
    private readonly rowPositions: Map<number, number> = new Map();

    constructor(
        private readonly ctx: UiContext,
        onButton: (a: Action) => void,
    ) {
        // Cargar posiciones de filas si existen en localStorage
        try {
            const saved = localStorage.getItem('frankmangames.rowPositions');
            if (saved) {
                const positions = JSON.parse(saved);
                for (const [key, val] of Object.entries(positions)) {
                    this.rowPositions.set(Number(key), Number(val));
                }
            }
        } catch {
            /* sin almacenamiento */
        }
        this.el = h('div.game-hud');

        // Marco del personaje (arriba a la izquierda).
        this.portrait = h('div.hud-portrait');
        this.levelBadge = h('div.hud-level');
        this.nameEl = h('div.hud-name');
        this.statusRow = h('div.hud-statuses');
        this.petBox = h('div.hud-pet');
        this.petBox.hidden = true;
        this.ctx.tooltip.bind(this.petBox, () => {
            const s = this.ctx.session();
            const d = s.content.pets[s.pet()?.petId ?? ''];
            return d
                ? [
                      { kind: 'title', text: d.name, rarity: 'rare' },
                      {
                          kind: 'sub',
                          text: {
                              fighter: 'Combate a tu lado',
                              collector: 'Recoge botín',
                              guardian: 'Protege con su aura',
                          }[d.behavior],
                      },
                      { kind: 'text', text: d.description },
                      { kind: 'hint', text: 'Para retirarla, clic derecho en su amuleto (mochila)' },
                  ]
                : null;
        });
        this.vitals = new Vitals(
            this.ctx,
            h('div.hud-portrait-wrap', null, this.portrait, this.levelBadge),
            this.nameEl,
        );
        const frame = this.vitals.el;

        // Barra de acción (abajo, centro): personaje | pociones y hechizos | paneles.
        const bar = h('div.hud-actionbar.hud-bar-zone');
        // Las pistas («Equípate») se apoyan encima de la barra, mida lo que mida: no la tapan.
        if (typeof ResizeObserver !== 'undefined')
            resizeWatch(() => {
                const alto = bar.getBoundingClientRect().height;
                if (alto > 0) document.documentElement.style.setProperty('--barra-alto', `${Math.round(alto)}px`);
            }).observe(bar);
        // Estados y mascota, encima de la barra.
        bar.appendChild(h('div.hud-above', null, this.statusRow, this.petBox));
        const row = h('div.hud-slots');
        const keys = this.ctx.keys;
        // BAR-01: hasta 5 filas de 10 huecos, con control de visibilidad.
        this.rowsContainer = h('div.hud-slot-rows');
        const rowEls = this.rowEls;
        for (let r = 0; r * HOTBAR_ROW < HOTBAR_SLOTS; r++) {
            const line = h('div.hud-slot-row', { 'data-row': String(r) });
            for (let i = r * HOTBAR_ROW; i < Math.min(HOTBAR_SLOTS, (r + 1) * HOTBAR_ROW); i++)
                line.appendChild(this.hotSlot(i, keys.label(`hotbar${i + 1}` as Action)).root);
            this.rowsContainer.appendChild(line);
            rowEls.push(line);
        }
        row.appendChild(this.rowsContainer);

        // PN1-28: «−» y «+» quitan y añaden filas. Un juego para la barra unida y otro en cada fila,
        // que solo se ve con la barra separada (cada barra suelta lleva sus controles).
        this.rowStates = this.loadRowStates();
        this.unusedRows = rowEls.map(() => false);
        const rowControls = (cls: string, row: number | null): HTMLElement => {
            const box = h(`div.${cls}`);
            const remove =
                row === 0
                    ? null
                    : h('button.hud-row-toggle.hud-row-remove', { type: 'button', text: '−' });
            const add = h('button.hud-row-toggle.hud-row-add', { type: 'button', text: '+' });
            remove?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.removeHotbarRow(row ?? undefined);
            });
            add.addEventListener('click', (e) => {
                e.stopPropagation();
                this.addHotbarRow();
            });
            // El clic no arrastra la sección ni mueve al personaje.
            box.addEventListener('pointerdown', (e) => e.stopPropagation());
            box.append(add, ...(remove ? [remove] : []));
            this.rowButtons.push({ add, remove, row });
            return box;
        };
        this.rowToggles = rowControls('hud-row-toggles', null);
        rowEls.forEach((line, r) => line.appendChild(rowControls('hud-row-ctl', r)));
        this.updateRowVisibility();
        row.appendChild(this.rowToggles);
        this.xpBar = new XpBar(this.ctx);
        const xp = this.xpBar.el;
        this.reason = h('div.hud-reason');
        // U07: barra de objetos plegable encima de los hechizos (pociones con sus teclas y otros consumibles).
        const qh = this.potion('health', keys.label('itembar1'));
        const qr = this.potion('resource', keys.label('itembar2'));
        const itemSlots = h('div.hud-itembar-slots', null, qh.root, qr.root);
        for (let i = 2; i < 10; i++)
            itemSlots.appendChild(this.itemSlot(i, keys.label(`itembar${i + 1}` as Action)).root);
        const fold = h('button.hud-itembar-fold', {
            type: 'button',
            title: 'Plegar o desplegar la barra de objetos',
            'aria-expanded': 'true',
        });
        const itembar = h('div.hud-itembar', null, fold, itemSlots);
        const setFolded = (on: boolean): void => {
            itembar.classList.toggle('folded', on);
            fold.innerHTML = systemIcon(on ? 'expand_right' : 'more_menu');
            const label = tr(on ? 'Desplegar barra de objetos' : 'Plegar barra de objetos');
            fold.setAttribute('aria-label', label);
            fold.title = label;
            fold.setAttribute('aria-expanded', String(!on));
            try {
                localStorage.setItem('frankmangames.itembarFolded', on ? '1' : '0');
            } catch {
                /* sin almacenamiento: dura la sesión */
            }
        };
        let folded = false;
        try {
            folded = localStorage.getItem('frankmangames.itembarFolded') === '1';
        } catch {
            folded = false;
        }
        setFolded(folded);
        this.openItemBar = () => setFolded(false);
        fold.addEventListener('click', (e) => {
            e.stopPropagation();
            setFolded(!itembar.classList.contains('folded'));
        });
        const centre = h('div.hud-bar-centre', null, itembar, row, xp);

        // Accesos a los paneles.
        const menu = h('nav.hud-menu', { 'aria-label': tr('Accesos de la partida') });
        const btn = (action: GameMenuIconId, label: string): HTMLElement => {
            const accessibleLabel = `${tr(label)} (${keys.label(action)})`;
            const b = h('button.hud-menu-btn', {
                type: 'button',
                title: accessibleLabel,
                'aria-label': accessibleLabel,
                'aria-expanded': 'false',
            });
            b.classList.add(`hud-btn-${action}`);
            const icon = gameMenuIconUrl(action);
            if (icon) b.append(h('img.game-menu-icon.art-icon', { src: icon, alt: '', draggable: 'false', 'data-game-icon': action }));
            else if (action !== 'map') b.innerHTML = systemIcon(action);
            // UI-PUL-01: la tecla solo en la ayuda; en pantalla, solo la barra de hechizos la enseña.
            b.addEventListener('click', () => onButton(action));
            menu.appendChild(b);
            return b;
        };
        btn('inventory', 'Mochila');
        const c = btn('character', 'Características');
        this.pointsDot = h('span.dot');
        c.appendChild(this.pointsDot);
        btn('spellbook', 'Libro de hechizos');
        // PN1-13: las misiones por zona (el diario).
        btn('journal', 'Misiones');
        btn('compendium', 'Compendio');
        btn('professions', 'Oficios');
        btn('map', 'Mapa');
        bar.append(this.reason, h('div.hud-bar-main', null, frame, centre, menu));
        this.el.appendChild(bar);
    }

    setMenuExpanded(id: GameMenuIconId, expanded: boolean): void {
        const button = this.el.querySelector(`.hud-btn-${id}`);
        const value = String(expanded);
        if (button && button.getAttribute('aria-expanded') !== value) button.setAttribute('aria-expanded', value);
    }

    private hotSlot(index: number, key: string): HotSlot {
        const root = h('div.hot-slot', { 'data-drop': dropAttr({ kind: 'hotbar', index }) });
        keyboardAction(
            root,
            trf('Hechizo {slot}: {spell}; tecla {key}', {
                slot: index + 1,
                spell: tr('Hueco vacío'),
                key: key || tr('Sin tecla asignada'),
            }),
        );
        const icon = h('div.icon');
        const sweep = h('div.sweep');
        const time = h('div.time');
        const cost = h('div.cost');
        const rank = h('div.rank');
        root.append(icon, sweep, time, cost, rank, h('div.key', { text: key }));
        const slot: HotSlot = { root, icon, sweep, time, cost, rank, key, spellId: undefined };
        this.slots.push(slot);
        root.addEventListener('click', () => this.cast(index));
        // JL-66: clic derecho abre el menú de modo de lanzamiento para este hueco.
        root.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.showCastModeMenu(e.clientX, e.clientY, index);
        });
        root.addEventListener('keydown', (e) => {
            if (e.key !== 'ContextMenu' && !(e.key === 'F10' && e.shiftKey)) return;
            e.preventDefault();
            e.stopPropagation();
            const rect = root.getBoundingClientRect();
            this.showCastModeMenu(rect.left + rect.width / 2, rect.top + rect.height / 2, index);
        });
        this.ctx.drag.draggable(
            root,
            () => (slot.spellId ? { kind: 'hotbar', index, spellId: slot.spellId } : null),
            () => (slot.spellId ? spellIcon(this.ctx.session().content.spells[slot.spellId]!) : ''),
        );
        this.ctx.tooltip.bind(root, () => this.spellTip(slot.spellId ?? null));
        return slot;
    }

    /** JL-66: menú contextual para elegir el modo de lanzamiento de un hueco. */
    private showCastModeMenu(x: number, y: number, slotIndex: number): void {
        // Cierra cualquier menú anterior.
        this.closeCastModeMenu?.();
        const menu = h('div.hot-slot-cast-mode-menu', {
            role: 'menu',
            'aria-label': tr('Modo de lanzamiento'),
            tabindex: '-1',
        });
        menu.style.cssText =
            'position:fixed;display:flex;flex-direction:column;gap:2px;padding:4px;min-width:180px;font-size:12px;background:var(--paper-1);color:var(--ink);border:1px solid #000;border-radius:6px;box-shadow:0 8px 24px #0009;pointer-events:auto;z-index:10000';
        // Posición: asegura que quepa en pantalla.
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const mw = 180;
        const mh = CAST_MODES.length * 28 + 8;
        menu.style.left = `${Math.min(x, vw - mw - 8)}px`;
        menu.style.top = `${Math.min(y, vh - mh - 8)}px`;
        const items: HTMLButtonElement[] = [];
        const focusItem = (index: number): void => {
            const target = (index + items.length) % items.length;
            items.forEach((item, i) => (item.tabIndex = i === target ? 0 : -1));
            items[target]?.focus();
        };
        for (const mode of CAST_MODES) {
            const item = h('button', {
                type: 'button',
                role: 'menuitem',
                tabindex: '-1',
                text: CAST_MODE_NAMES[mode],
                'data-mode': mode,
            }) as HTMLButtonElement;
            item.style.cssText =
                'padding:6px 10px;cursor:pointer;border-radius:3px;border:0;text-align:left;background:transparent;color:inherit;font:inherit;';
            item.addEventListener('mouseenter', () => (item.style.background = 'var(--paper-2)'));
            item.addEventListener('mouseleave', () => (item.style.background = ''));
            item.addEventListener('click', () => {
                // Emite evento custom para que main.ts lo capture.
                window.dispatchEvent(
                    new CustomEvent('frankmangames:slotCastMode', {
                        detail: { slot: slotIndex, mode },
                    }),
                );
                this.closeCastModeMenu?.();
                this.slots[slotIndex]?.root.focus();
            });
            menu.appendChild(item);
            items.push(item);
        }
        menu.addEventListener('keydown', (e) => {
            const current = items.indexOf(document.activeElement as HTMLButtonElement);
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                e.stopPropagation();
                focusItem(current + (e.key === 'ArrowDown' ? 1 : -1));
            } else if (e.key === 'Home' || e.key === 'End') {
                e.preventDefault();
                e.stopPropagation();
                focusItem(e.key === 'Home' ? 0 : items.length - 1);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                this.closeCastModeMenu?.();
                this.slots[slotIndex]?.root.focus();
            }
        });
        document.body.appendChild(menu);
        let onClose: (e: MouseEvent) => void;
        const close = (): void => {
            menu.remove();
            document.removeEventListener('mousedown', onClose);
            this.closeCastModeMenu = undefined;
        };
        this.closeCastModeMenu = close;
        // Cierra al hacer clic fuera.
        onClose = (e: MouseEvent) => {
            if (!menu.contains(e.target as Node)) {
                close();
            }
        };
        document.addEventListener('mousedown', onClose);
        focusItem(0);
    }

    private closeCastModeMenu: (() => void) | undefined;

    private itemSlot(index: number, key: string): ItemBarSlot {
        const root = h('div.hot-slot.item-slot.empty');
        keyboardAction(
            root,
            trf('Objeto {slot}: {item}; tecla {key}', {
                slot: index + 1,
                item: tr('Hueco vacío'),
                key: key || tr('Sin tecla asignada'),
            }),
        );
        const icon = h('div.icon');
        const count = h('div.count');
        const slot: ItemBarSlot = { root, icon, count, key, uid: null, itemId: null, loadout: null };
        root.append(icon, count, h('div.key', { text: key }));
        const pin = index - 2;
        root.dataset['drop'] = dropAttr({ kind: 'itembar', index: pin });
        this.ctx.drag.draggable(
            root,
            () => (slot.loadout === null ? null : { kind: 'loadout', index: slot.loadout, pin }),
            () => icon.innerHTML,
        );
        root.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            if (slot.loadout !== null) this.ctx.session().pinLoadout?.(pin, null);
        });
        root.addEventListener('click', (e) => {
            e.stopPropagation();
            this.useItemSlot(index);
        });
        this.ctx.tooltip.bind(root, () =>
            slot.loadout !== null
                ? this.loadoutTip(slot.loadout)
                : slot.uid
                ? itemTip(this.ctx, slot.uid, false)
                : [{ kind: 'hint', text: trf('Hueco {key}: sin objeto utilizable', { key }) }],
        );
        this.itemSlots.push(slot);
        return slot;
    }

    /** Otros consumibles de la mochila (ocho huecos, uno por objeto, con su cantidad). */
    private loadoutTip(index: number): TipLine[] {
        const l = this.ctx.session().loadouts?.()[index];
        if (!l) return [];
        return [
            { kind: 'title', text: l.name, rarity: 'common' },
            { kind: 'text', text: l.pieces === 1 ? trf('1 pieza y {spells} hechizos', { spells: l.spells }) : trf('{pieces} piezas y {spells} hechizos', { pieces: l.pieces, spells: l.spells }) },
            { kind: 'hint', text: tr(l.active ? 'Lo llevas puesto' : 'Clic o su tecla para ponértelo, fuera de combate') },
            { kind: 'hint', text: tr('Clic derecho o arrastrarlo fuera lo quita de la barra') },
        ];
    }

    private updateExtraItems(): void {
        const s = this.ctx.session();
        const shown = new Set(this.potions.map((p) => p.itemId).filter((x): x is string => !!x));
        const totals = new Map<string, { uid: string; count: number }>();
        for (const it of s.inventory().slots) {
            const def = it ? s.content.items[it.itemId] : undefined;
            if (!it || !def || def.use?.kind !== 'effects' || shown.has(it.itemId)) continue;
            const t = totals.get(it.itemId);
            if (t) t.count += it.quantity;
            else totals.set(it.itemId, { uid: it.uid, count: it.quantity });
        }
        const sets = s.loadouts?.() ?? [];
        const pins = this.itemSlots.map((_, i) => s.loadoutPins?.()[i] ?? null);
        const list = [...totals.entries()].slice(0, pins.filter((p) => p === null).length);
        const key =
            list.map(([id, t]) => `${id}:${t.count}`).join('|') +
            pins.map((p) => (p === null ? '' : `/${p}${sets[p]?.icon ?? ''}${sets[p]?.name}${sets[p]?.active}`)).join(';');
        if (key === this.extraKey) return;
        this.extraKey = key;
        let next = 0;
        this.itemSlots.forEach((slot, i) => {
            const pin = pins[i] ?? null;
            const set = pin === null ? null : (sets[pin] ?? null);
            slot.loadout = set ? pin : null;
            slot.root.classList.toggle('loadout-slot', !!set);
            slot.root.classList.toggle('active', !!set?.active);
            const entry = pin === null ? list[next++] : undefined;
            const id = entry?.[0] ?? null;
            const total = entry?.[1] ?? null;
            slot.uid = total?.uid ?? null;
            slot.itemId = id;
            slot.icon.innerHTML = set ? loadoutMark(set.icon, pin!) : id ? itemIcon(s.content.items[id]!) : '';
            slot.count.textContent = total ? String(total.count) : '';
            slot.root.classList.toggle('empty', !id && !set);
            slot.root.setAttribute(
                'aria-label',
                trf('Objeto {slot}: {item}; tecla {key}', {
                    slot: i + 3,
                    item: set ? set.name : id ? s.content.items[id]!.name : tr('Hueco vacío'),
                    key: slot.key || tr('Sin tecla asignada'),
                }),
            );
        });
    }

    /** Usa el hueco 1–0 de la barra de objetos. Los dos primeros conservan la selección automática de poción. */
    useItemSlot(index: number): void {
        if (index === 0) return this.quickUse('health');
        if (index === 1) return this.quickUse('resource');
        const slot = this.itemSlots[index - 2];
        if (slot && slot.loadout !== null) {
            const used = this.ctx.session().useLoadout?.(slot.loadout);
            if (used && !used.ok) this.flashReason(used.reason);
            return;
        }
        const uid = slot?.uid;
        if (!uid) return this.flashReason('No hay un objeto utilizable en ese hueco');
        const r = this.ctx.session().useItem(uid);
        if (r && !r.ok) this.flashReason(r.reason);
    }

    private potion(kind: QuickUseKind, key: string): Potion {
        const root = h(`div.hot-slot.potion.${kind}` as 'div');
        keyboardAction(
            root,
            trf('Poción rápida: {name}; tecla {key}', {
                name: tr(kind === 'health' ? 'Poción de vida' : 'Tónico de recurso'),
                key: key || tr('Sin tecla asignada'),
            }),
        );
        const icon = h('div.icon');
        const count = h('div.count');
        root.append(icon, count, h('div.key', { text: key }));
        const p: Potion = { kind, root, icon, count, key, itemId: undefined };
        this.potions.push(p);
        root.addEventListener('click', () => this.quickUse(kind));
        this.ctx.tooltip.bind(root, () => {
            const it = this.bestPotion(kind);
            return it
                ? itemTip(this.ctx, it.uid, false)
                : [{ kind: 'text', text: tr(kind === 'health' ? 'Sin pociones de vida' : 'Sin tónicos de recurso') }];
        });
        return p;
    }

    private spellTip(spellId: string | null): TipLine[] | null {
        if (!spellId) return [{ kind: 'hint', text: tr('Hueco libre: arrastra aquí un hechizo del libro (K)') }];
        const s = this.ctx.session();
        const sp = s.content.spells[spellId];
        if (!sp) return null;
        const known = s.spellbook().known.find((k) => k.spellId === spellId);
        const p = s.player();
        const critChance =
            (s as unknown as { character?: { stats?: { get(k: string): number } } }).character?.stats?.get?.(
                'critChance',
            ) ?? 0;
        const tip = spellTooltip(
            sp,
            known?.rank ?? 1,
            s.content,
            s.content.classes[p.classId]?.resource.name ?? 'recurso',
            {
                level: p.level,
                classId: p.classId,
                known: !!known,
                critChance,
                ...finalPower(s, spellId, known?.rank ?? 1),
            },
        );
        // UI-15: si el objetivo está fuera de alcance, añadir aviso al tooltip.
        const st = s.hotbarState?.()?.find((st) => st.spellId === spellId);
        if (st?.inRange === false && tip) {
            tip.push({ kind: 'hint', text: tr('Fuera de alcance') });
        }
        return tip;
    }

    cast(index: number): void {
        const s = this.ctx.session();
        const r = s.castHotbar?.(index);
        if (r && !r.ok) this.flashReason(r.reason);
        const slot = this.slots[index];
        if (slot && r?.ok) {
            slot.root.classList.remove('fired');
            void slot.root.offsetWidth;
            slot.root.classList.add('fired');
        }
    }

    quickUse(kind: QuickUseKind): void {
        const r = this.ctx.session().quickUse?.(kind);
        if (r && !r.ok) this.flashReason(r.reason);
    }

    flashReason(text: string): void {
        this.reason.textContent = text;
        this.reason.classList.add('on');
        this.reasonTimer = 1.4;
    }

    /** El consumible que usaría la tecla rápida (el de menor valor, como la sesión falsa). */
    private bestPotion(kind: QuickUseKind): ItemInstance | null {
        const s = this.ctx.session();
        const want = kind === 'health' ? 'heal' : 'restoreResource';
        let best: ItemInstance | null = null;
        for (const it of s.inventory().slots) {
            const def = it ? s.content.items[it.itemId] : undefined;
            if (!it || def?.use?.kind !== 'effects' || !def.use.effects.some((e) => e.type === want)) continue;
            if (!best || def.value < s.content.items[best.itemId]!.value) best = it;
        }
        return best;
    }

    update(dt: number): void {
        const s = this.ctx.session();
        const p = s.player();
        const cls = s.content.classes[p.classId];
        const portraitKey = `${p.classId}_${p.sex === 'femenino' ? 'f' : 'm'}`;
        if (this.classKey !== portraitKey && cls) {
            this.classKey = portraitKey;
            // U02-INT: retrato PNG con respaldo al SVG de la clase.
            const portrait = portraitImg(portraitKey) ?? portraitImg('adventurer_default');
            this.portrait.innerHTML = portrait ?? artIcon('classes', cls.id) ?? namedIcon(cls.icon, cls.resource.color);
            this.el.style.setProperty('--res-color', cls.resource.color);
        }
        this.nameEl.textContent = p.spectral?.active ? trf('Espectro · ', {}) + p.name : p.name;
        this.levelBadge.textContent = String(p.level);
        this.vitals.update(p);
        this.xpBar.update();
        setHidden(this.pointsDot, p.unspentStatPoints <= 0);

        // Barra de hechizos.
        const book = s.spellbook();
        const state: HotbarSlotState[] =
            s.hotbarState?.() ??
            book.hotbar.map((spellId) => ({ spellId, cooldownRemaining: 0, cooldownTotal: 0, affordable: true }));
        const rankOf = new Map(book.known.map((k) => [k.spellId, k.rank]));
        let spellsChanged = false;
        this.slots.forEach((slot, i) => {
            const st = state[i];
            const id = st?.spellId ?? null;
            if (slot.spellId !== id) {
                spellsChanged = true;
                slot.spellId = id;
                const sp = id ? s.content.spells[id] : undefined;
                slot.icon.innerHTML = sp ? spellIcon(sp) : '';
                slot.root.classList.toggle('empty', !sp);
                slot.root.setAttribute(
                    'aria-label',
                    trf('Hechizo {slot}: {spell}; tecla {key}', {
                        slot: i + 1,
                        spell: sp?.name ?? tr('Hueco vacío'),
                        key: slot.key || tr('Sin tecla asignada'),
                    }),
                );
                const rk = rankOf.get(id ?? '') ?? 1;
                // BAR-01: badge de rango (solo si > 1).
                slot.rank.textContent = rk > 1 ? String(rk) : '';
            }
            // El coste sube con el nivel: se mira siempre, no sólo al cambiar de hechizo.
            const spell = id ? s.content.spells[id] : undefined;
            const cost = spell ? String(spellCost(s.content, spell, rankOf.get(spell.id) ?? 1, p.level)) : '';
            if (slot.cost.textContent !== cost) slot.cost.textContent = cost;
            const rem = st?.cooldownRemaining ?? 0;
            const tot = st?.cooldownTotal ?? 0;
            if (rem > 0 && tot > 0) {
                const deg = Math.round((360 * rem) / tot);
                slot.sweep.style.background = `conic-gradient(rgba(8,6,3,.78) 0deg ${deg}deg, transparent ${deg}deg 360deg)`;
                slot.time.textContent = rem >= 1 ? String(Math.ceil(rem)) : rem.toFixed(1);
            } else {
                slot.sweep.style.background = '';
                slot.time.textContent = '';
            }
            slot.root.classList.toggle('poor', !!id && st?.affordable === false);
            slot.root.classList.toggle('ready', !!id && rem <= 0 && st?.affordable !== false);
            // UI-15: aviso de «fuera de alcance».
            slot.root.classList.toggle('queued', !!id && st?.queued === true);
            slot.root.classList.toggle('outOfRange', !!id && st?.inRange === false);
        });
        if (spellsChanged) {
            // UI-PUL-04: las filas vacías que aún no se usan no se enseñan (sí al arrastrar un hechizo).
            const unused = unusedHotbarRows(
                this.slots.map((sl) => sl.spellId),
                HOTBAR_ROW,
            );
            const lines = this.rowEls;
            for (let r = 0; r < lines.length; r++) lines[r]!.classList.toggle('unused', unused[r] === true);
            this.unusedRows = unused;
            this.updateRowVisibility();
        }

        for (const pot of this.potions) {
            const it = this.bestPotion(pot.kind);
            const id = it?.itemId ?? null;
            if (pot.itemId !== id) {
                pot.itemId = id;
                const def = id ? s.content.items[id] : undefined;
                pot.icon.innerHTML = def ? itemIcon(def) : '';
                pot.root.classList.toggle('empty', !def);
            }
            setAttributeIfChanged(
                pot.root,
                'aria-label',
                trf('Poción rápida: {name}; tecla {key}', {
                    name: id
                        ? (s.content.items[id]?.name ?? id)
                        : tr(pot.kind === 'health' ? 'Poción de vida' : 'Tónico de recurso'),
                    key: pot.key || tr('Sin tecla asignada'),
                }),
            );
            // Cuenta total de ese tipo (todas las pilas del mismo objeto).
            const total = id ? s.inventory().slots.reduce((a, x) => a + (x?.itemId === id ? x.quantity : 0), 0) : 0;
            pot.count.textContent = total ? String(total) : '';
        }

        this.updateExtraItems();
        this.updateStatuses(p.statuses);
        this.updatePet();

        if (this.reasonTimer > 0) {
            this.reasonTimer -= dt;
            if (this.reasonTimer <= 0) {
                this.reason.classList.remove('on');
                // JL-46: limpiar el texto para que no quede fantasma tras la transición.
                this.reason.textContent = '';
            }
        }
    }

    private updateStatuses(list: { statusId: string; remaining: number; stacks: number }[]): void {
        const s = this.ctx.session();
        const key = list.map((x) => `${x.statusId}:${x.stacks}`).join('|');
        if (key !== this.statusKey) {
            this.statusKey = key;
            clear(this.statusRow);
            for (const st of list) {
                const chargePrefix = 'selfStack_';
                const spellId = st.statusId.startsWith(chargePrefix) ? st.statusId.slice(chargePrefix.length) : null;
                const def = s.content.statuses[st.statusId] ?? (spellId ? s.content.statuses['self_stack'] : undefined);
                if (!def) continue;
                const name = spellId ? `${def.name}: ${s.content.spells[spellId]?.name ?? spellId}` : def.name;
                const el = h(`div.hud-status.${def.kind}` as 'div', { 'data-status': st.statusId });
                el.innerHTML = statusIcon(def);
                el.append(h('div.t'));
                if (st.stacks > 1) el.append(h('div.n', { text: String(st.stacks) }));
                this.ctx.tooltip.bind(el, () => {
                    const cur = this.ctx
                        .session()
                        .player()
                        .statuses.find((x) => x.statusId === st.statusId);
                    return [
                        { kind: 'title', text: name, rarity: def.kind === 'buff' ? 'uncommon' : 'common' },
                        { kind: 'sub', text: def.kind === 'buff' ? 'Beneficio' : 'Perjuicio' },
                        { kind: 'text', text: def.description },
                        {
                            kind: 'hint',
                            text: cur ? trf('Quedan {time} s', { time: cur.remaining.toFixed(1) }) : tr('Terminado'),
                        },
                    ];
                });
                this.statusRow.appendChild(el);
            }
        }
        // Tiempo restante en cada icono.
        const els = this.statusRow.children;
        for (let i = 0; i < els.length; i++) {
            const el = els[i] as HTMLElement;
            const st = list.find((x) => x.statusId === el.dataset['status']);
            const t = el.querySelector<HTMLElement>('.t');
            if (st && t) t.textContent = st.remaining >= 10 ? `${Math.ceil(st.remaining)}` : st.remaining.toFixed(1);
        }
    }

    private updatePet(): void {
        const s = this.ctx.session();
        const pet = s.pet();
        const key = pet ? `${pet.petId}:${pet.itemUid}` : '';
        if (key !== this.petKey) {
            this.petKey = key;
            clear(this.petBox);
            this.petBox.hidden = !pet;
            if (pet) {
                const def = s.content.pets[pet.petId];
                const face = h('div.pet-face');
                face.innerHTML = artIcon('pets', pet.petId) ?? namedIcon(def?.icon ?? 'pet_fox', '#d9b26a');
                this.petBox.append(
                    face,
                    h(
                        'div.pet-info',
                        null,
                        h('div.pet-name', { text: def?.name ?? pet.petId }),
                        h('div.hud-meter.pet', null, h('div.fill')),
                    ),
                );
            }
        }
        if (pet) {
            const fill = this.petBox.querySelector<HTMLElement>('.fill');
            if (fill) fill.style.width = `${(100 * pet.health) / Math.max(1, pet.maxHealth)}%`;
        }
    }

    /** Filas guardadas en localStorage («2» de antes o una cifra por fila). */
    private loadRowStates(): RowState[] {
        let raw: string | null = null;
        try {
            raw = localStorage.getItem('frankmangames.hotbarRows');
        } catch {
            /* sin almacenamiento */
        }
        return parseRowStates(raw, Math.ceil(HOTBAR_SLOTS / HOTBAR_ROW));
    }

    private saveRowStates(): void {
        try {
            localStorage.setItem('frankmangames.hotbarRows', serializeRowStates(this.rowStates));
        } catch {
            /* sin almacenamiento */
        }
    }

    /** PN1-28: «+» enseña la primera fila que no se ve, aunque esté vacía. */
    addHotbarRow(): void {
        const next = addRow(this.rowStates, this.unusedRows);
        if (!next) return;
        this.rowStates = next;
        this.saveRowStates();
        this.updateRowVisibility();
    }

    /** PN1-28: «−» quita esa fila (barra separada) o la última que se ve (barra unida). La 1 se queda. */
    removeHotbarRow(row?: number): void {
        const next = removeRow(this.rowStates, this.unusedRows, row);
        if (!next) return;
        this.rowStates = next;
        this.saveRowStates();
        this.updateRowVisibility();
    }

    private updateRowVisibility(): void {
        const children = this.rowEls;
        for (let r = 0; r < children.length; r++) {
            const line = children[r]!;
            line.classList.toggle('hidden', this.rowStates[r] === 0 && r > 0);
            // Añadida con «+»: se ve aunque esté vacía (UI-PUL-04 no la esconde).
            line.classList.toggle('chosen', this.rowStates[r] === 2);
        }
        const canAdd = canAddRow(this.rowStates, this.unusedRows);
        for (const b of this.rowButtons) {
            b.add.disabled = !canAdd;
            const addLabel = tr('Añadir una fila de hechizos');
            b.add.title = addLabel;
            b.add.setAttribute('aria-label', addLabel);
            if (!b.remove) continue;
            b.remove.disabled = !canRemoveRow(this.rowStates, this.unusedRows, b.row ?? undefined);
            const removeLabel =
                b.row === null ? tr('Quitar la última fila de hechizos') : trf('Quitar la fila {n} de hechizos', { n: b.row + 1 });
            b.remove.title = removeLabel;
            b.remove.setAttribute('aria-label', removeLabel);
        }
    }

    /** Devuelve el número de filas visibles (para pruebas). */
    /**
     * HZ-UX-01: marca la fila a la que llevan ahora las teclas de la fila 1 (páginas o capa) y le
     * pone esas teclas; la muestra aunque esté oculta. 0 = cada fila con las suyas.
     */
    markAccessRow(row: number): void {
        const lines = this.rowEls;
        const hand = accessState.opts.mode === 'mano';
        this.rowsContainer.classList.toggle('hand', hand);
        for (let r = 0; r < lines.length; r++) {
            const line = lines[r]!;
            const on = hand ? accessState.rowsHeld === r >= 2 : row > 0 && r === row;
            line.classList.toggle('access-active', on && (!hand || accessState.rowsHeld));
            line.classList.toggle('access-off', hand && !on);
            line.classList.toggle(
                'access-shown',
                on && (!hand || (r > 1 && this.unusedRows[r] !== true)) && !rowVisible(this.rowStates, this.unusedRows, r),
            );
        }
        if (hand) {
            // Media fila bajo la mano izquierda (Q–T, A–G, Z–B): un filo dorado que cambia de mitad con Alt.
            const near = accessState.swapped ? 1 : 0;
            this.slots.forEach((slot, i) => {
                slot.root.classList.toggle('near', Math.floor((i % HOTBAR_ROW) / (HOTBAR_ROW / 2)) === near);
                const el = slot.root.querySelector('.key');
                if (el) el.textContent = handLabel(accessState, i, (k) => this.slots[k]!.key, thirdRowLabel);
            });
            return;
        }
        this.slots.forEach((slot, i) => {
            slot.root.classList.remove('near');
            const r = Math.floor(i / HOTBAR_ROW);
            const label = row > 0 && (r === row || r === 0) ? (r === row ? this.slots[i - r * HOTBAR_ROW]!.key : '') : slot.key;
            const el = slot.root.querySelector('.key');
            if (el) el.textContent = label;
        });
    }

    /** HZ-UX-01: icono y nombre del hechizo de un hueco (para la rueda). */
    slotIcon(index: number): string {
        return this.slots[index]?.icon.innerHTML ?? '';
    }

    getVisibleRows(): number {
        return this.rowStates.filter((_, r) => rowVisible(this.rowStates, this.unusedRows, r)).length;
    }
}
