// ARQ-01: enrutador del clic de andar. En vez de una cadena de `if` en main.ts, una lista
// ordenada de objetivos clicables: el primero que reclama el clic lo consume y el resto no
// se mira. El orden de la lista ES la prioridad (cripta antes que enemigo, enemigo antes que
// PNJ…). Puro: sin DOM ni Babylon; cada objetivo trae su propio picking y su acción.

/** Un objetivo clicable: `claim` mira si el clic es suyo y, si lo es, actúa y devuelve true. */
export interface ClickTarget {
    readonly id: string;
    claim(): boolean;
}

/** Recorre los objetivos en orden; devuelve el id del que reclamó el clic, o null si ninguno. */
export function routeClick(targets: readonly ClickTarget[]): string | null {
    for (const t of targets) if (t.claim()) return t.id;
    return null;
}

/** Orden de prioridad del clic de andar en el mundo (lo comprueban las pruebas de ARQ-01). */
export const CLICK_PRIORITY = [
    'flight',
    'building',
    'enemy',
    'fishBite',
    'stone',
    'npc',
    'boat',
    'loot',
    'worldChest',
    'gatherNode',
    'station',
    'water',
    'ground',
] as const;
export type ClickTargetId = (typeof CLICK_PRIORITY)[number];
