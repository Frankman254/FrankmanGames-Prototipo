import type { FxDef } from '../../data/fxSchema';
import type { BodyLook } from '../../data/spellFxTypes';
import { selfStackStatusId } from '../../rpg/effects';
import type { StatusDef } from '../../rpg/contracts';

export function statusVisualFor(
    def: Pick<StatusDef, 'id' | 'kind'>,
    configuredStatuses: FxDef['statuses'],
): FxDef['statuses'][string] | null {
    const visual = configuredStatuses[def.id];
    if (visual) return visual;
    return def.kind === 'buff' ? { visual: 'aura', color: [0.9, 0.9, 0.6] } : null;
}

/** Piezas que lleva encima quien tiene el estado; la carga acumulativa es una sola para todos los hechizos. */
export function bodyLookFor(id: string, looks: Record<string, BodyLook>): BodyLook | null {
    if (Object.hasOwn(looks, id)) return looks[id]!;
    return id.startsWith(selfStackStatusId('')) ? (looks['self_stack'] ?? null) : null;
}
