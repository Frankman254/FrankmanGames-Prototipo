// Del mundo y la sesión a lo que piden los mapas. `main.ts` sólo llama a
// `buildMapWorld` una vez y a `buildMapFrame` cada fotograma.
import type { ZonesDef } from '../../data/zonesSchema';
import type { GameSession } from '../../rpg/session';
import { bandLabel } from '../../sim/zones';
import type { World } from '../../sim/world';
import type { Overworld } from '../../world/overworld';
import { HeightField } from '../../world/terrain';
import { atlasToShape } from '../../world/pageContext';
import { plotFade } from '../../world/shape';
import { buildZoneShapes, type ZoneShapes } from './zoneShapes';
import { MAP_DEF } from './mapData';
import { mapEnemyMarkers, mapStones } from './mapFeedLogic';
import { headingFromFacing, questTarget } from './mapLogic';
import { buildMapBackdrop, buildMapImage, buildMapVectors, type MapBackdrop, type MapImage, type MapVectors } from './mapImage';
import type { DungeonFeature, MapFrame, MapLandmark, MapStone, MapWorld } from './mapState';

export function buildMapWorld(
    ow: Overworld,
    zones: ZonesDef,
    coords: (x: number, y: number) => [number, number],
): MapWorld {
    // Copia del relieve: el suelo compartido pasa a ser plano dentro de las mazmorras.
    const g = ow.heights;
    const heights = new HeightField(g.width, g.depth, g.step, g.heights, g.originX, g.originZ, g.paging);
    let image: MapImage | null = null;
    const trees: { x: number; y: number; r: number }[] = [];
    for (const [id, list] of ow.scatter.byKind) {
        if (ow.vegetation.kinds[id]?.shape === 'tree')
            for (const t of list) trees.push({ x: t.x, y: t.z, r: 1.6 * t.scale });
    }
    let backdrop: MapBackdrop | null = null;
    let vectors: MapVectors | null = null;
    const bounds = ow.def.world;
    // PN1-16: relieve de todo el mundo para el mapa grande. Dentro de la parcela, sus alturas;
    // fuera (donde las páginas aún no llegaron), el relieve grande de la forma del mundo.
    const shape = bounds ? atlasToShape(ow.stream.ctx) : null;
    const relief = (x: number, z: number): number => {
        if (!shape) return heights.sample(x, z);
        const k = plotFade(ow.def, x, z);
        return k <= 0 ? heights.sample(x, z) : heights.sample(x, z) * (1 - k) + shape.macro(x, z) * k;
    };
    const mapZones = zones.zones.map((z) => ({ id: z.id, name: z.name, band: bandLabel(z), safe: z.safe, areas: z.areas }));
    let zoneShapes: ZoneShapes | null = null;
    return {
        width: ow.def.width,
        depth: ow.def.depth,
        atlas: ow.atlas,
        ...(bounds
            ? {
                  backdrop: () =>
                      (backdrop ??= buildMapBackdrop(ow.atlas, bounds, ow.def.paths, {
                          water: MAP_DEF.colors.water,
                          land: '#7d8a4e',
                          closed: '#59604f',
                          path: '#c8b48a',
                      })),
              }
            : {}),
        image: () =>
            (image ??= buildMapImage({
                terrain: ow.def,
                heights,
                // MAPA-01: casas y árboles van en vectores (`vectors`), nítidos a cualquier zoom.
                props: [],
                trees: [],
                villages: zones.zones.filter((z) => z.safe).flatMap((z) => z.areas),
                pixelsPerMeter: MAP_DEF.pixelsPerMeter,
                colors: MAP_DEF.colors,
            })),
        vectors: () => (vectors ??= buildMapVectors(ow.def, ow.vegetation.props, trees)),
        height: (x, z) => heights.sample(x, z),
        relief,
        zones: mapZones,
        zoneShapes: () =>
            (zoneShapes ??= buildZoneShapes(mapZones, {
                relief,
                // Sin forma del mundo (pruebas, parcela sola), todo es tierra.
                land: (x, y) => (shape ? shape.coast(x, y) > 0 : true),
            })),
        coords,
        waters: ow.def.ponds.map((p) => ({ x: p.x, y: p.y })),
    };
}

export interface MapFrameInput {
    world: World;
    session: GameSession;
    cameraYawDeg: number;
    /** JL-103: modo de cámara actual para la etiqueta del minimapa. */
    cameraMode?: string;
    inside: string | null;
    zones: ZonesDef;
    waters: readonly { x: number; y: number }[];
    /** Nombres de PNJ y mercaderes. */
    names: Readonly<Record<string, { name: string; title?: string } | undefined>>;
    stones: readonly MapStone[];
    /** Puntos de interés del mundo (castillo, banco, taller, etc.). */
    landmarks: readonly MapLandmark[];
    /** Piso de la mazmorra (0 = primero), null fuera (DUN-06). */
    dungeonFloor?: number | null;
    /** Puntos de interés del piso: escaleras, hilo de retorno, cofres (DUN-06). */
    dungeonFeatures?: readonly DungeonFeature[] | null;
    /** MAPA-RUTA-01: opción «Mostrar la trayectoria del personaje». */
    showRoute?: boolean;
}

/** Destino del vuelo como ruta de un punto; se reutiliza para no crear una lista por fotograma. */
const flightRoute: { x: number; y: number }[] = [{ x: 0, y: 0 }];

/** MAPA-RUTA-01: lo que le queda por recorrer al jugador; en vuelo, la recta hasta el destino. */
export function playerRoute(p: {
    path: readonly { x: number; y: number }[];
    moveTarget: { x: number; y: number } | null;
    flight?: unknown;
}): readonly { x: number; y: number }[] | null {
    if (p.path.length > 0) return p.path;
    if (!p.flight || !p.moveTarget) return null;
    flightRoute[0]!.x = p.moveTarget.x;
    flightRoute[0]!.y = p.moveTarget.y;
    return flightRoute;
}

export function buildMapFrame(i: MapFrameInput): MapFrame {
    const w = i.world;
    const lvl = w.character.level;
    const npcPos = (id: string): { x: number; y: number } | null => {
        const n = w.npcs.find((x) => x.npcId === id);
        if (n) return { x: n.pos.x, y: n.pos.y };
        // INTERIORES-01: desde la calle, a quien vive dentro de un edificio se le busca en su puerta.
        const def = i.inside ? undefined : w.content.npcs?.[id];
        return def?.interior ? { x: def.position.x, y: def.position.y } : null;
    };
    const q = i.session.trackedQuest?.() ?? null;
    return {
        player: { x: w.player.pos.x, y: w.player.pos.y },
        cameraYaw: (i.cameraYawDeg * Math.PI) / 180,
        heading: headingFromFacing(w.player.facing),
        cameraMode: i.cameraMode,
        inside: i.inside,
        // F26: solo rejillas de interior pequeñas; el mundo abierto y la barriada (JL-217)
        // tienen su propia imagen. Un tope de 16 K celdas cubre casas y banco, pero excluye la
        // barriada (~160 K celdas). Los pisos de la cripta van siempre: desde el 6.º pasan de 36 K
        // celdas (el 100.º, 147 K) y con el tope el mapa del piso y el minimapa salían vacíos.
        interiorGrid:
            i.inside && (i.dungeonFloor != null || w.grid.cols * w.grid.rows <= 1 << 14) ? w.grid : null,
        // DUN-06: piso y puntos de interés de la mazmorra.
        dungeonFloor: i.dungeonFloor ?? null,
        dungeonFeatures: i.dungeonFeatures ?? null,
        enemies: mapEnemyMarkers(w.enemies.list, lvl, i.zones.levelColors, w.content.enemies),
        npcs: w.npcs.map((n) => ({
            id: n.npcId,
            name: i.names[n.npcId]?.name ?? n.npcId,
            title: i.names[n.npcId]?.title ?? '',
            merchant: n.merchantId !== null,
            x: n.pos.x,
            y: n.pos.y,
            // PN1-16: el mismo estado que los signos sobre las cabezas (PN1-05), «?» apagado incluido.
            marker: i.session.questLog?.markerState(n.npcId) ?? null,
        })),
        loot: w.loot.map((l) => ({ x: l.pos.x, y: l.pos.y })),
        stones: mapStones(i.stones),
        landmarks: i.landmarks,
        quest: questTarget(q, q ? w.content.quests?.[q.id] : undefined, npcPos, i.waters, w.player.pos),
        route: i.showRoute === false ? null : playerRoute(w.player),
    };
}
