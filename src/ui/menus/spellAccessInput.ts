// HZ-UX-01 — Entrada de los modos de acceso a los hechizos (ver `ui/spellAccess.ts`): cambia de
// página, mantiene la capa o abre la rueda radial, y marca en la barra a qué fila van Q…P.
// Las teclas del modo se escuchan en captura para que no disparen además su acción normal.
import { accessState, mouseCode, onSpellAccess, spellAccess, wheelSector, wheelSlots } from '../spellAccess';
import { h } from './dom';

export interface SpellAccessHost {
    /** ¿Está el jugador en la partida, sin ventana que se quede el teclado? */
    playing(): boolean;
    hotbar(): readonly (string | null)[];
    /** El hueco tiene tecla propia asignada. */
    hasKey(slot: number): boolean;
    /** HTML del icono y nombre del hechizo de un hueco. */
    icon(slot: number): string;
    name(slot: number): string;
    cast(slot: number): void;
    /** Marca la fila a la que van ahora Q…P (0 = la suya). */
    markRow(row: number): void;
}

const STYLE = `
.spell-wheel{position:fixed;inset:0;z-index:60;pointer-events:none}
.spell-wheel .sw-ring{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(20,12,8,.55) 0,rgba(20,12,8,.35) 60%,transparent 72%);transform:translate(-50%,-50%)}
.spell-wheel .sw-item{position:absolute;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:10px;border:2px solid rgba(255,220,150,.35);background:#2a1a12;pointer-events:auto;cursor:pointer;overflow:hidden;transition:transform .06s}
.spell-wheel .sw-item.sel{border-color:#ffd35a;transform:scale(1.22);box-shadow:0 0 12px rgba(255,200,80,.8)}
.spell-wheel .sw-item > *{width:100%;height:100%}
.spell-wheel .sw-name{position:absolute;transform:translate(-50%,-50%);color:#ffe9b0;font:600 14px system-ui,sans-serif;text-shadow:0 1px 3px #000;white-space:nowrap}
.hud-slot-row.access-active .hot-slot{box-shadow:inset 0 0 0 2px rgba(255,211,90,.85)}
.hud-slot-row.hidden.access-shown{display:flex !important}
`;

export function installSpellAccess(host: SpellAccessHost): void {
    document.head.appendChild(h('style', { text: STYLE }));
    let mouse = { x: innerWidth / 2, y: innerHeight / 2 };
    let wheel: { root: HTMLElement; items: HTMLElement[]; slots: number[]; name: HTMLElement; cx: number; cy: number; sel: number | null } | null = null;

    const typing = (t: EventTarget | null): boolean =>
        t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);

    function closeWheel(cast: boolean): void {
        if (!wheel) return;
        const slot = wheel.sel === null ? null : wheel.slots[wheel.sel]!;
        wheel.root.remove();
        wheel = null;
        if (cast && slot !== null) host.cast(slot);
    }
    function select(i: number | null): void {
        if (!wheel) return;
        wheel.sel = i;
        wheel.items.forEach((el, k) => el.classList.toggle('sel', k === i));
        wheel.name.textContent = i === null ? '' : host.name(wheel.slots[i]!);
    }
    function openWheel(): void {
        closeWheel(false);
        const slots = wheelSlots(host.hotbar(), spellAccess().wheelSource, host.hasKey);
        if (slots.length === 0) return;
        const r = Math.max(70, slots.length * 11);
        const cx = Math.min(innerWidth - r - 40, Math.max(r + 40, mouse.x));
        const cy = Math.min(innerHeight - r - 40, Math.max(r + 40, mouse.y));
        const root = h('div.spell-wheel');
        const ring = h('div.sw-ring');
        ring.style.cssText = `left:${cx}px;top:${cy}px;width:${r * 2 + 90}px;height:${r * 2 + 90}px`;
        const name = h('div.sw-name');
        name.style.cssText = `left:${cx}px;top:${cy}px`;
        root.append(ring, name);
        const items = slots.map((slot, k) => {
            const a = (k / slots.length) * 2 * Math.PI;
            const el = h('div.sw-item');
            el.innerHTML = host.icon(slot);
            el.style.left = `${cx + Math.sin(a) * r}px`;
            el.style.top = `${cy - Math.cos(a) * r}px`;
            el.addEventListener('pointerenter', () => select(k));
            el.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                select(k);
                closeWheel(true);
            });
            root.appendChild(el);
            return el;
        });
        document.body.appendChild(root);
        wheel = { root, items, slots, name, cx, cy, sel: null };
    }

    const down = (code: string, e: Event): boolean => {
        if (!accessState.owns(code)) return false;
        if (!host.playing()) return false;
        const what = accessState.down(code);
        if (what === 'wheel') openWheel();
        host.markRow(accessState.activeRow());
        e.preventDefault();
        e.stopImmediatePropagation();
        return true;
    };
    const up = (code: string, e: Event): void => {
        if (!accessState.owns(code)) return;
        const what = accessState.up(code);
        if (what === 'wheel' && spellAccess().wheelReleaseCasts) closeWheel(true);
        host.markRow(accessState.activeRow());
        e.preventDefault();
        e.stopImmediatePropagation();
    };

    window.addEventListener(
        'keydown',
        (e) => {
            if (typing(e.target)) return;
            if (wheel && e.code === 'Escape') {
                closeWheel(false);
                e.preventDefault();
                e.stopImmediatePropagation();
                return;
            }
            if (e.repeat && accessState.owns(e.code)) {
                e.preventDefault();
                e.stopImmediatePropagation();
                return;
            }
            down(e.code, e);
        },
        true,
    );
    window.addEventListener('keyup', (e) => up(e.code, e), true);
    window.addEventListener(
        'pointerdown',
        (e) => {
            if (down(mouseCode(e.button), e)) return;
            // Rueda abierta esperando clic: un clic fuera de los iconos la cierra sin lanzar.
            const onItem = e.target instanceof Element && e.target.closest('.sw-item') !== null;
            if (wheel && e.button === 0 && !onItem) {
                closeWheel(false);
                e.preventDefault();
                e.stopImmediatePropagation();
            }
        },
        true,
    );
    window.addEventListener('pointerup', (e) => up(mouseCode(e.button), e), true);
    // Los botones laterales del ratón no deben navegar hacia atrás.
    window.addEventListener('mouseup', (e) => {
        if (e.button === 3 || e.button === 4) e.preventDefault();
    });
    window.addEventListener('pointermove', (e) => {
        mouse = { x: e.clientX, y: e.clientY };
        if (wheel) select(wheelSector(e.clientX - wheel.cx, e.clientY - wheel.cy, wheel.slots.length));
    });
    window.addEventListener('blur', () => {
        if (accessState.layerHeld) accessState.up(spellAccess().layerKey);
        if (accessState.wheelOpen) accessState.up(spellAccess().wheelKey);
        closeWheel(false);
        host.markRow(accessState.activeRow());
    });
    onSpellAccess(() => {
        closeWheel(false);
        host.markRow(accessState.activeRow());
    });
}
