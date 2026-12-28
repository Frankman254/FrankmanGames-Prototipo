import { ISLA_SORPRESA, NAVIDAD } from '../../world/navidad';
import type { MapBackdrop, MapVectors } from './mapImage';
// Lo que comparten el minimapa y el mapa grande: el mundo (estático, una vez),
// el último fotograma que manda `main.ts`, y lo de cada personaje (niebla y
// banderas), guardado en este equipo como los zaaps de `main.ts`.
import type { KeyValueStore } from '../menus/saveStore';
import { FlagBook, loadFog, saveFog, type FogOfWar, type MapDef, type QuestTarget, type Vec } from './mapLogic';
import type { MapImage } from './mapImage';
import { InteriorMaps, type InteriorGrid } from './interiorMap';
import { regionAt, type AtlasDef } from '../../world/atlas';
import type { NpcMarkerState } from '../../rpg/contracts';
import type { ZoneShapes } from './zoneShapes';

/** Una zona con su franja de niveles (para la capa de zonas del mapa grande). */
export interface MapZone {
    id: string;
    name: string;
    /** "niv. 5–12" o "zona segura". */
    band: string;
    safe: boolean;
    areas: readonly (
        | { type: 'circle'; x: number; y: number; radius: number }
        | { type: 'rect'; x0: number; y0: number; x1: number; y1: number }
    )[];
}

/** El mundo para los mapas: se monta una vez al arrancar. */
export interface MapWorld {
    /** Panamá entera, para la vista de provincias. */
    atlas?: AtlasDef;
    /** Fondo de todo el mundo, fuera de la parcela de `image`. */
    backdrop?: () => MapBackdrop;
    width: number;
    depth: number;
    /** MAPA-01: senderos, estanques, casas y árboles en vectores, sobre la imagen base. */
    vectors?: () => MapVectors;
    /** Imagen base (se genera la primera vez que se pide). */
    image: () => MapImage;
    zones: readonly MapZone[];
    /** Coordenadas de mapa que se enseñan (el esquema puede cambiar: siempre por esta función). */
    coords: (x: number, y: number) => [number, number];
    /** Agua para pescar (para las misiones de pesca). */
    waters: readonly Vec[];
    /** UI-PUL-04: altura del terreno (x, z) para sombrear el relieve del minimapa. */
    height?: (x: number, z: number) => number;
    /** PN1-16: relieve de todo el mundo (parcela y relieve grande), para el mapa grande. */
    relief?: (x: number, z: number) => number;
    /** PN1-16: contornos de zona que siguen la costa y el relieve (se calculan la primera vez). */
    zoneShapes?: () => ZoneShapes;
}

export interface MapNpc extends Vec {
    id: string;
    name: string;
    /** Oficio que se ve bajo su nombre («Herrera»). */
    title?: string;
    merchant: boolean;
    /** «!» misión disponible, «?» por entregar, «?» apagado en curso (PN1-05). */
    marker: NpcMarkerState | null;
}

export interface MapStone extends Vec {
    id: string;
    name: string;
    known: boolean;
}

/** Un punto de interés del mundo (castillo, banco, taller, etc.). */
export interface MapLandmark extends Vec {
    /** Tipo de marcador: 'castle', 'bank', 'workshop', 'dock', 'boat', 'dungeon', 'house', 'church'. */
    kind: string;
    name?: string;
    /** MAPA-MAZ-01: se ve aunque esa parte del mapa siga sin explorar (las bocas de mazmorra). */
    known?: boolean;
    /** MAPA-02: niveles y pisos de una mazmorra, para su tarjeta. */
    detail?: string;
    /** MAPA-02: aviso del lugar (de dónde sale su llave). */
    note?: string;
}

/** Punto de interés de un piso de mazmorra (DUN-06). */
export interface DungeonFeature extends Vec {
    /** 'down', 'up', 'return', 'chest'. */
    kind: 'down' | 'up' | 'return' | 'chest';
    /** Id del cofre (solo kind === 'chest'). */
    id?: string;
    /** true si el cofre ya está abierto. */
    opened?: boolean;
}

/** Lo que cambia cada fotograma. */
export interface MapFrame {
    player: Vec;
    /** Giro de la cámara en radianes (avance = (sin, cos)). */
    cameraYaw: number;
    /**
     * MAPA-01: hacia dónde mira el personaje, en radianes con el mismo convenio que
     * `cameraYaw` (0 = norte, π/2 = este). Sin él, la flecha sigue a la cámara.
     */
    heading?: number;
    /** JL-103: modo de cámara actual para la etiqueta del minimapa. */
    cameraMode?: string;
    /** Dentro de una mazmorra: nombre del lugar (el mapa del exterior no vale). */
    inside: string | null;
    /** Rejilla de paso del interior (F26), para descubrir su mapa al andar. */
    interiorGrid?: InteriorGrid | null;
    /** Piso actual de la mazmorra (0 = primero), null fuera. */
    dungeonFloor?: number | null;
    /** Puntos de interés del piso: escaleras, hilo de retorno, cofres (DUN-06). */
    dungeonFeatures?: readonly DungeonFeature[] | null;
    enemies: readonly (Vec & { color: string; name?: string; level?: number; boss?: true })[];
    npcs: readonly MapNpc[];
    loot: readonly Vec[];
    stones: readonly MapStone[];
    /** Puntos de interés del mundo (castillo, banco, taller, etc.). */
    landmarks: readonly MapLandmark[];
    quest: QuestTarget | null;
    /**
     * MAPA-RUTA-01: puntos que le quedan por andar al jugador (los del buscador de caminos), o el
     * destino si vuela. Es la lista viva de la simulación, sin copiar: se acorta sola al avanzar.
     */
    route?: readonly Vec[] | null;
}

const FOG_PREFIX = 'frankmangames.mapFog.';
const FLAGS_PREFIX = 'frankmangames.mapFlags.';
const REGIONS_PREFIX = 'frankmangames.mapRegions.';
const INSIDE_PREFIX = 'frankmangames.mapInside.';
/** Metros que se descubren alrededor del jugador dentro (menos que fuera: las salas son pequeñas). */
export const INSIDE_REVEAL_RADIUS = 9;
/** Segundos entre comprobaciones de la región bajo el jugador. */
const REGION_CHECK = 1;

export class MapState {
    world: MapWorld | null = null;
    frame: MapFrame | null = null;
    fog: FogOfWar | null = null;
    /** Mapas de los interiores de este personaje (F26). */
    interiors = new InteriorMaps();
    private insideDirty = false;
    flags: FlagBook | null = null;
    /** Provincias y comarcas que este personaje ya pisó. */
    regions = new Set<string>();
    /** Sube cuando cambian la niebla o las banderas (para repintar). */
    version = 0;
    private character = '';
    private fogDirty = false;
    private saveTimer = 0;
    private regionTimer = 0;

    constructor(
        readonly def: MapDef,
        private readonly store: KeyValueStore,
    ) {}

    /** Personaje en curso: carga su niebla y sus banderas. */
    setCharacter(name: string): void {
        this.character = name;
        this.load();
    }

    setWorld(w: MapWorld): void {
        this.world = w;
        this.load();
    }

    private read(key: string): unknown {
        try {
            return JSON.parse(this.store.getItem(key + this.character) ?? 'null');
        } catch {
            return null;
        }
    }

    private write(key: string, v: unknown): void {
        try {
            this.store.setItem(key + this.character, JSON.stringify(v));
        } catch {
            /* sin almacenamiento: dura la sesión */
        }
    }

    private load(): void {
        const w = this.world;
        if (!w || !this.character) return;
        this.fog = loadFog(this.read(FOG_PREFIX), w.width, w.depth, this.def.fogCellMeters);
        this.flags = new FlagBook(w.width, w.depth, this.def.maxFlags, this.read(FLAGS_PREFIX));
        const known = this.read(REGIONS_PREFIX);
        this.regions = new Set(Array.isArray(known) ? known.filter((id): id is string => typeof id === 'string') : []);
        this.interiors = new InteriorMaps(this.read(INSIDE_PREFIX));
        this.regionTimer = 0;
        this.version++;
    }

    /** Cada fotograma: guarda lo último y descubre alrededor del jugador (se guarda cada pocos segundos). */
    update(f: MapFrame, dt: number): void {
        this.frame = f;
        if (this.fog && !f.inside && this.fog.reveal(f.player.x, f.player.y, this.def.revealRadius)) {
            this.fogDirty = true;
            this.version++;
        }
        if (
            f.inside &&
            f.interiorGrid &&
            this.character &&
            this.interiors.reveal(f.inside, f.interiorGrid, f.player.x, f.player.y, INSIDE_REVEAL_RADIUS)
        ) {
            this.insideDirty = true;
            this.version++;
        }
        this.regionTimer -= dt;
        if (this.regionTimer <= 0) {
            this.regionTimer = REGION_CHECK;
            this.discoverRegion(f);
        }
        this.saveTimer -= dt;
        if ((this.fogDirty || this.insideDirty) && this.saveTimer <= 0) this.flush();
    }

    private discoverRegion(f: MapFrame): void {
        const atlas = this.world?.atlas;
        if (!atlas || !this.character) return;
        // ISLA-NAV-01: la isla sorpresa no es una región del atlas; se recuerda igual al pisarla.
        if (f.inside === NAVIDAD.nombre) return this.addRegion(ISLA_SORPRESA.id);
        if (f.inside) return;
        const r = regionAt(atlas, f.player.x, f.player.y);
        if (r && r.kind !== 'pais') this.addRegion(r.id);
    }

    private addRegion(id: string): void {
        if (this.regions.has(id)) return;
        this.regions.add(id);
        this.write(REGIONS_PREFIX, [...this.regions]);
        this.version++;
    }

    flush(): void {
        if (this.insideDirty) {
            this.insideDirty = false;
            this.write(INSIDE_PREFIX, this.interiors.toJSON());
        }
        if (!this.fog) return;
        this.fogDirty = false;
        this.saveTimer = 3;
        this.write(FOG_PREFIX, saveFog(this.fog));
    }

    saveFlags(): void {
        if (!this.flags) return;
        this.write(FLAGS_PREFIX, this.flags.toJSON());
        this.version++;
    }
}
