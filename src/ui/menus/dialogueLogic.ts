import type { DialogueView } from '../../rpg/contracts';

const MAX_VISIBLE_OPTIONS = 5;

export function dialoguePortraitId(npcId: string): string {
    return `npc_${npcId}`;
}

export function dialogueOptionsPage<T>(
    options: readonly T[],
    expanded: boolean,
): { options: readonly T[]; expanded: boolean; canToggle: boolean } {
    const canToggle = options.length > MAX_VISIBLE_OPTIONS;
    const showAll = canToggle && expanded;
    return {
        options: options.slice(0, showAll ? options.length : MAX_VISIBLE_OPTIONS),
        expanded: showAll,
        canToggle,
    };
}

export function dialogueChoiceIndex(
    view: DialogueView | null,
    index: number,
    visibleCount = MAX_VISIBLE_OPTIONS,
): number | null {
    if (
        !view ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= Math.min(visibleCount, view.options.length) ||
        !view.options[index]
    )
        return null;
    return index;
}

export type DialogueTransition = { type: 'next'; view: DialogueView } | { type: 'close' };

export function dialogueTransition(next: DialogueView | null): DialogueTransition {
    return next ? { type: 'next', view: next } : { type: 'close' };
}
