// PN1-13 (creador, 2026-12-15): botón «Misiones» con las misiones por zona: las completadas y,
// en otro color, las que faltan. La zona de una misión es la de quien la da (su sitio en el
// mapa), salvo que `quests.json` diga otra con `zone` (el muelle de Iguanera cuenta como Iguanera).
import type { NpcDef, QuestDef, QuestState, QuestView } from '../../rpg/contracts';

type Area = { type: 'circle'; x: number; y: number; radius: number } | { type: 'rect'; x0: number; y0: number; x1: number; y1: number };
export interface QuestZoneRef {
    id: string;
    name: string;
    areas: readonly Area[];
}

export interface QuestZoneEntry {
    id: string;
    name: string;
    /** completed = hecha; las demás faltan (en curso, por entregar o sin empezar). */
    state: QuestState;
    done: boolean;
}

export interface QuestZoneSection {
    zoneId: string;
    name: string;
    done: number;
    total: number;
    quests: QuestZoneEntry[];
}

const OTHER = '_otras';

function inArea(a: Area, p: { x: number; y: number }): boolean {
    if (a.type === 'circle') return (p.x - a.x) ** 2 + (p.y - a.y) ** 2 <= a.radius * a.radius;
    return p.x >= a.x0 && p.x <= a.x1 && p.y >= a.y0 && p.y <= a.y1;
}

/** Zona de una misión: la que fija `zone`, o la primera que contiene a quien la da. */
export function questZoneId(
    d: QuestDef,
    npcs: Readonly<Record<string, NpcDef>>,
    zones: readonly QuestZoneRef[],
): string {
    if (d.zone) return d.zone;
    const at = npcs[d.giver]?.position;
    if (!at) return OTHER;
    return zones.find((z) => z.areas.some((a) => inArea(a, at)))?.id ?? OTHER;
}

/**
 * Secciones por zona, en el orden de `zones` (las sin zona, al final). Dentro, primero las
 * hechas y luego las que faltan, cada grupo en el orden de `quests.json`.
 */
export function questZoneSections(
    defs: Readonly<Record<string, QuestDef>>,
    npcs: Readonly<Record<string, NpcDef>>,
    zones: readonly QuestZoneRef[],
    views: readonly QuestView[],
    /** Las misiones de otras clases no cuentan (ni como hechas ni como que faltan). */
    classId: string | null = null,
    otherName = 'Otras',
): QuestZoneSection[] {
    const stateOf = new Map(views.map((v) => [v.id, v.state]));
    const byZone = new Map<string, QuestZoneEntry[]>();
    for (const d of Object.values(defs)) {
        if (classId !== null && d.classes.length > 0 && !d.classes.includes(classId)) continue;
        const zone = questZoneId(d, npcs, zones);
        const state = stateOf.get(d.id) ?? 'available';
        const list = byZone.get(zone) ?? [];
        list.push({ id: d.id, name: d.name, state, done: state === 'completed' });
        byZone.set(zone, list);
    }
    const order = [...zones.map((z) => z.id), OTHER];
    const nameOf = new Map(zones.map((z) => [z.id, z.name]));
    return order
        .filter((id) => byZone.has(id))
        .map((id) => {
            const all = byZone.get(id)!;
            const quests = [...all.filter((q) => q.done), ...all.filter((q) => !q.done)];
            return {
                zoneId: id,
                name: nameOf.get(id) ?? otherName,
                done: quests.filter((q) => q.done).length,
                total: quests.length,
                quests,
            };
        });
}
