// ENSAYO-01 (creador, 2027-01-01: «necesito un lugar de pruebas en el juego para probar rapidamente los nuevos
// contenidos sin tener que pasarme una mazmorra completa para probar un boss»). Puro, sin Babylon: a quién se
// puede ensayar y cómo. Lo monta `main.ts`; la partida de antes vuelve tal cual al salir.
import type { DungeonDef } from '../data/dungeonSchema';

export interface RehearsalPick {
    /** Identidad en la lista. */
    id: string;
    archetype: string;
    name: string;
    level: number;
    /** Dónde se le encuentra en la partida normal; null = suelto por el mundo. */
    dungeon: string | null;
    dungeonName: string;
    floor: number;
}

/** Un ensayo en marcha: a quién, a qué nivel y cuántos. */
export interface Rehearsal {
    pick: RehearsalPick;
    level: number;
    count: number;
}

export const REHEARSAL_COUNTS = [1, 3, 5] as const;

type Foes = Readonly<Record<string, { name: string; level: number }>>;

/** Los jefes de cada mazmorra, del más bajo al más alto. El mismo jefe en dos pisos sale dos veces. */
export function rehearsalBosses(dungeons: readonly DungeonDef[], foes: Foes): RehearsalPick[] {
    return dungeons
        .flatMap((d) =>
            d.floors.flatMap((f, floor) =>
                f.guardian
                    ? [
                          {
                              id: `${d.id}:${floor}`,
                              archetype: f.guardian.archetype,
                              name: foes[f.guardian.archetype]?.name ?? f.guardian.archetype,
                              level: f.guardian.level,
                              dungeon: d.id,
                              dungeonName: d.name,
                              floor,
                          },
                      ]
                    : [],
            ),
        )
        .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
}

/** Los demás monstruos. `skip`: los sacos de práctica y quien ya sale como jefe. */
export function rehearsalFoes(foes: Foes, skip: ReadonlySet<string>): RehearsalPick[] {
    return Object.entries(foes)
        .filter(([id]) => !skip.has(id))
        .map(([id, f]) => ({ id, archetype: id, name: f.name, level: f.level, dungeon: null, dungeonName: '', floor: 0 }))
        .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
}
