// Los mapas propios que hay en `data/maps/propios/` (ED-MAPAS). El editor pone aquí lo recién guardado,
// así un mapa nuevo se puede visitar sin reiniciar.
import { ownMapStone, parseOwnMap, type OwnMapDef } from './ownMap';

const files: Record<string, unknown> = import.meta.glob('/data/maps/propios/*.json', {
    eager: true,
    import: 'default',
});
const maps = new Map<string, OwnMapDef>();
for (const [path, raw] of Object.entries(files)) {
    try {
        const m = parseOwnMap(raw);
        maps.set(m.id, m);
    } catch (e) {
        // Un mapa roto no debe impedir que el juego arranque.
        console.warn(`[mapas] ${path} no se puede leer`, e);
    }
}

export const ownMap = (id: string): OwnMapDef | null => maps.get(id) ?? null;
export const ownMaps = (): OwnMapDef[] => [...maps.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
export const setOwnMap = (def: OwnMapDef): void => void maps.set(def.id, def);

/** Destinos de la Piedra Pintada: los mapas abiertos; con `drafts`, también los que están en obras. */
export function ownMapDestinations(drafts: boolean): Array<{ id: string; name: string; from: string }> {
    return ownMaps()
        .filter((m) => m.abierto || drafts)
        .map((m) => ({
            id: ownMapStone(m.id),
            name: m.abierto ? m.nombre : `${m.nombre} (en obras)`,
            from: 'raspadura',
        }));
}
