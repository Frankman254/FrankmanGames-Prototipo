// Lo que comparten las pantallas y paneles de la interfaz.
import type { PreviewMotion } from '../../world/previewMotion';
import type { GameSessionApi, ItemInstance } from '../../rpg/contracts';
import { fitsEquipSlot } from '../../rpg/items';
import type { ConfirmGate } from './confirmGate';
import { findItemByUid } from './contextLogic';
import type { DragController } from './drag';
import { itemTooltip, sourceLabel, type TipLine } from './format';
import type { KeyMap } from './keybindings';
import type { Tooltip } from './tooltip';
import type { WindowLayout } from './windows';

export type ToastTone = 'info' | 'loot' | 'gold' | 'level' | 'warn' | 'quest';

export interface UiContext {
    root: HTMLElement;
    /** Sesión en curso. Sólo se llama con partida activa. */
    session(): GameSessionApi;
    tooltip: Tooltip;
    drag: DragController;
    keys: KeyMap;
    /** Posición de las ventanas arrastrables. */
    windows: WindowLayout;
    toast(text: string, tone?: ToastTone, color?: string): void;
    /** Mercader con la tienda abierta (Slice 05), o null. */
    merchant(): string | null;
    /** Vender desde la mochila a la tienda abierta (pide cantidad si es una pila). */
    sell(uid: string): void;
    /**
     * Diálogo de confirmación modal. `input` añade un campo numérico (cantidad);
     * `skip` añade la casilla «no volver a preguntar en esta sesión» (llega en `onYes`).
     */
    confirm(opts: {
        title: string;
        text: string;
        yes: string;
        input?: { min: number; max: number; value: number };
        skip?: boolean;
        onYes: (n: number, skip: boolean) => void;
    }): void;
    /** Confirmaciones de compra y venta de esta partida (`muerte-botin`). */
    trade: ConfirmGate;
    /** MUE-02: entra en la cripta en el piso indicado (0-indexado). null = piso 1. PN1-26: `dungeon` = id; sin él, la Cripta. */
    enterDungeon(floor: number | null, dungeon?: string): void;
    /** HADA-02: skin y color del hada guía, que se cambian desde la mochila. */
    fairyLook?: {
        /** `unlocked`: PN1-02, el personaje ya se ganó el hada. */
        get(): { skin: string; color: string; enabled: boolean; unlocked: boolean };
        set(patch: { skin?: string; color?: string }): void;
    };
    /** CIFRAS-01: la ficha de un enemigo del mundo, o null si ya no está. */
    foeTip?(id: number | undefined): TipLine[] | null;
    /** UI-06: vista 3D del personaje para el muñeco de la mochila; sin ella, la silueta. */
    preview3d?: Preview3d;
}

/** Vista 3D del personaje: un lienzo que se pone en la página y se enciende al abrir. */
export interface Preview3d {
    readonly element: HTMLElement;
    start(): void;
    stop(): void;
    /** Rehace el modelo si cambió el equipo. */
    refresh(): void;
    /** Gira el personaje (radianes). */
    turn?(rad: number): void;
    /** Encuadra el cuerpo entero o la cabeza. */
    focus?(part: 'body' | 'face' | 'hair'): void;
    /** Enseña la espalda un momento (peinados) y vuelve solo. */
    showBack?(): void;
    /** Enseña un movimiento: reposo, caminar, correr, saludar, atacar o lanzar. */
    motion?(kind: PreviewMotion): void;
    /** Plataforma de presentación para el creador y la selección de personajes. */
    showcase?(): void;
    /** Suelta el lienzo y el motor (la de la creación se rehace cada vez). */
    dispose?(): void;
}

/** Busca un objeto por uid en la mochila o el equipo. */
export function findItem(s: GameSessionApi, uid: string): ItemInstance | null {
    return findItemByUid(s.inventory().slots, Object.values(s.equipment()), uid);
}

export function itemTip(ctx: UiContext, uid: string, equipped: boolean): TipLine[] | null {
    const s = ctx.session();
    const it = findItem(s, uid);
    if (!it) return null;
    const def = s.content.items[it.itemId];
    // Arma de una mano con otra ya en la derecha: también cómo quedaría en la izquierda.
    const dual = !equipped && !!def?.weapon && fitsEquipSlot(def, 'offhand') && s.equipment().weapon !== null;
    return itemTooltip(it, {
        content: s.content,
        equipment: s.equipment(),
        equipped,
        compare: equipped ? [] : s.compareEquip(uid, dual ? 'weapon' : undefined),
        compareOffhand: dual ? s.compareEquip(uid, 'offhand') : undefined,
        sellValue: s.sellValue(uid),
        playerLevel: s.player().level,
        showRollRanges: ctx.tooltip.detailsHeld,
    });
}

export function sourceName(ctx: UiContext, source: string): string {
    const s = ctx.session();
    return sourceLabel(source, s.content, (uid) => findItem(s, uid));
}
