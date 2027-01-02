// Interiores modelados en Blender (scripts/blender/interiores.py): dos tipos de casa y el
// salón del castillo. Cada edificio del mapa lleva una puerta que se usa al llegar.
import { DungeonFog, ROOM_FOG_TINT, ROOM_FOG_Y, roomFogFloor } from '../render/dungeonFog';
import { AbstractMesh, MeshBuilder, TransformNode, type Mesh, type StandardMaterial } from '@babylonjs/core';
import type { GameData } from '../data';
import { goldOutline } from '../render/interactOutline';
import { solidMaterial } from '../render/materials';
import { modelFile } from '../render/modelFiles';
import { pickEntrance } from '../render/dungeonView';
import { OcclusionPlugin } from '../render/occlusion';
import { staticMesh, staticTexture } from '../render/staticModels';
import { BarriadaView } from '../render/barriadaView';
import { NavidadView } from '../render/navidadView';
import { OwnMapView } from '../render/ownMapView';
import { RoomPieces } from '../render/roomPieces';
import { buildZoneGrid, NavGrid } from '../sim/navGrid';
import { World } from '../sim/world';
import type { Vec2 } from '../core/vec2';
import {
    CASA_CELL,
    CASA_NAV_RADIUS,
    casaCreadorDoor,
    casaRoomExit,
    casaRoomSize,
    casaRoomSolids,
    casaRoomStart,
} from '../world/casaCreador';
import { BARRIADA, barriadaInicio, barriadaPiedra, barriadaSolids } from '../world/barriada';
import { BAG_ARCHETYPE, PRACTICA, bagSpots, practicaSolids } from '../world/practica';
import { OWN_MAP_ORIGIN, ownMapSolids, type OwnMapDef } from '../world/ownMap';
import { Residents, type Resident } from '../world/residents';
import {
    NAVIDAD,
    navidadCriaturas,
    navidadInicio,
    navidadNiveles,
    navidadSitio,
    navidadPiedra,
    navidadSolids,
} from '../world/navidad';
import { CASTILLO, CASTILLO_CELL, CASTILLO_NAV_RADIUS, IGLESIA, type RoomSolid } from '../world/interioresVilla';
import {
    esSalaEditable,
    interiorEdit,
    obstaculosDe,
    setInteriorEdit,
    sinCambios,
    type InteriorEdit,
} from '../world/interiorEdit';
import { surfaceHeight, type Platform } from '../world/steps';
import type { SwitchableHeightField } from '../world/switchableGround';
import type { BankHost } from './bankScene';

export type HouseHost = Omit<BankHost, 'onBank' | 'ground' | 'switchInside'> & {
    ground?: SwitchableHeightField;
    /** `outdoor`: zona al aire libre (CLA-BARR1), con cielo y sol en vez de la luz de interior. */
    switchInside(inside: boolean, outdoor?: boolean): void;
    /** Quién guarda la boca de la mazmorra `id` (se le habla al pulsarla). */
    mouthNpc?(id: string): string | null;
    /** Cuánto se mece el pasto en los mapas propios (como el del mundo). */
    grassWind?(): number;
    /** CDX-PN1-03: una mesa de oficio de una sala (la del taller de pescadores) abre ese oficio. */
    onStation?(profession: string): void;
};

export interface HouseProp {
    x: number;
    y: number;
    w: number;
    d: number;
    rotDeg: number;
}

export interface HouseDoor {
    /** Centro de la puerta, sobre la pared. */
    door: Vec2;
    /** Donde se planta el personaje para usarla y donde reaparece al salir. */
    outside: Vec2;
    rotDeg: number;
}

/** Puerta de una casa, en el mismo lado en que la dibuja la vegetación (0 = −Z, 90 = −X…). */
export function houseDoor(p: HouseProp): HouseDoor {
    const a = (p.rotDeg * Math.PI) / 180;
    const dx = -Math.sin(a);
    const dz = -Math.cos(a);
    const half = Math.abs(dx) > 0.5 ? p.w / 2 : p.d / 2;
    return {
        door: { x: p.x + dx * (half + 0.06), y: p.y + dz * (half + 0.06) },
        outside: { x: p.x + dx * (half + 1.6), y: p.y + dz * (half + 1.6) },
        rotDeg: p.rotDeg,
    };
}

/** Distancia del centro del castillo a la cara exterior de su portón (`scripts/blender/castillo.py`). */
const CASTLE_GATE_REACH = 11.6;

/** Portón del castillo: va en la muralla, más adentro que el borde del obstáculo. */
export function castleGate(p: HouseProp): HouseDoor {
    const base = houseDoor(p);
    const a = (p.rotDeg * Math.PI) / 180;
    return { ...base, door: { x: p.x - Math.sin(a) * CASTLE_GATE_REACH, y: p.y - Math.cos(a) * CASTLE_GATE_REACH } };
}

/** La iglesia se modeló con la fachada en +Z, al revés que las casas. */
export function churchDoor(p: HouseProp): HouseDoor {
    return houseDoor({ ...p, rotDeg: p.rotDeg + 180 });
}

/** Metros hasta los que un clic alcanza la boca de una mazmorra de la isla. */
const MOUTH_CLICK = 30;
const REACH = 1.6;

type RoomId =
    | 'hogar'
    | 'taller'
    | 'salon'
    | 'iglesia'
    | 'casa'
    | 'casaEspejo'
    | 'barriada'
    | 'navidad'
    | 'pescadores'
    | 'practica'
    | 'propio';

/** Casa del creador en el mapa (landmark `casa_creador` o `casa_creador_espejo`). */
export interface CreatorHouseProp extends HouseProp {
    model?: string;
}

interface Room {
    name: string;
    width: number;
    depth: number;
    zoom: number;
    /** Lo que bloquea el paso. */
    solids: readonly RoomSolid[];
    /** Suelos elevados a los que se sube andando: no son obstáculos. */
    platforms?: readonly Platform[];
    /** Sala hecha de un GLB entero de assets/models/ (CLA-CASA2), en vez de piezas de interiores.glb. */
    model?: string;
    start?: Vec2;
    exit?: { mesh: Vec2; pos: Vec2 };
    /** Rejilla más fina que la del mundo, para puertas de 0,70 m. */
    cellSize?: number;
    navRadius?: number;
    /** CLA-BARR1: esquina de la zona en el mundo, lejos del mapa; la rejilla va ahí. */
    origin?: Vec2;
    outdoor?: boolean;
    /** CDX-PN1-03: dónde va el origen del GLB de `model` en la sala (por defecto, la esquina 0, 0). */
    modelAt?: Vec2;
    /** CDX-PN1-03: mesas de oficio: el nodo del GLB que se pulsa, dónde se planta el jugador y qué oficio abre. */
    stations?: readonly { node: string; pos: Vec2; profession: string }[];
}

/** Lo que el editor necesita de la sala en la que se está (EDITOR-INT-01). */
export interface InteriorContext {
    name: string;
    width: number;
    depth: number;
    solids: readonly RoomSolid[];
    edit: InteriorEdit;
    /** Por dónde se pisaría con esos cambios. */
    grid(edit: InteriorEdit): NavGrid;
    /** Solo lo que se ve. */
    show(edit: InteriorEdit): void;
    /** Lo que se ve y por dónde se anda, desde ya. */
    apply(edit: InteriorEdit): void;
}

/** ED-MAPAS: la sala de un mapa propio; se rehace cada vez que se entra. */
function ownRoom(def: OwnMapDef | null): Room {
    const o = OWN_MAP_ORIGIN;
    if (!def)
        return { name: 'Mapa propio', width: 30, depth: 30, zoom: 16, solids: [], origin: { ...o }, outdoor: true };
    return {
        name: def.nombre,
        width: def.ancho,
        depth: def.fondo,
        zoom: 16,
        solids: ownMapSolids(def).map((s) => ({ x: s.x, z: s.y, w: s.w, d: s.d, ...(s.round ? { round: true } : {}) })),
        start: { x: o.x + def.inicio.x, y: o.y + def.inicio.y },
        origin: { ...o },
        outdoor: true,
    };
}

function casaRoom(espejo: boolean): Room {
    const { width, depth } = casaRoomSize();
    return {
        name: 'Casa del creador',
        width,
        depth,
        zoom: 11,
        solids: casaRoomSolids(espejo).map((o) => ({ x: o.x, z: o.y, w: o.w, d: o.d })),
        model: espejo ? 'casa_creador_espejo_interior' : 'casa_creador_interior',
        start: casaRoomStart(espejo),
        exit: casaRoomExit(espejo),
        cellSize: CASA_CELL,
        navRadius: CASA_NAV_RADIUS,
    };
}

export const ROOMS: Record<RoomId, Room> = {
    hogar: {
        name: 'Casa del pueblo',
        width: 14,
        depth: 12,
        zoom: 10,
        solids: [
            { x: 2.2, z: 9.6, w: 2.6, d: 3 },
            { x: 11.5, z: 10.8, w: 3.4, d: 0.9 },
            { x: 7, z: 6.6, w: 2.4, d: 1.4 },
        ],
    },
    taller: {
        name: 'Taller del pueblo',
        width: 14,
        depth: 12,
        zoom: 10,
        solids: [
            { x: 7, z: 10.9, w: 7, d: 1.1 },
            { x: 2, z: 10, w: 2.4, d: 2.4 },
            { x: 11.8, z: 5.5, w: 2.4, d: 3.4 },
            { x: 4.5, z: 5.8, w: 1.2, d: 1.2 },
        ],
    },
    salon: {
        name: 'Gran salón del castillo',
        width: CASTILLO.ancho,
        depth: CASTILLO.fondo,
        zoom: 16,
        // INTERIORES-01: el salón con su cocina, su cuartel, su biblioteca y la sala del consejo.
        model: 'castillo_interior',
        cellSize: CASTILLO_CELL,
        navRadius: CASTILLO_NAV_RADIUS,
        solids: CASTILLO.solids,
        platforms: CASTILLO.platforms,
    },
    iglesia: {
        name: 'Iglesia de Villa Raspadura',
        width: IGLESIA.ancho,
        depth: IGLESIA.fondo,
        zoom: 13,
        model: 'iglesia_interior',
        solids: IGLESIA.solids,
        platforms: IGLESIA.platforms,
    },
    casa: casaRoom(false),
    casaEspejo: casaRoom(true),
    // CLA-BARR1: la barriada de Praderas del Norte (src/world/barriada.ts), a la que se llega por su
    // Piedra Pintada. La salida es la piedra de la plaza.
    barriada: {
        name: 'Praderas del Norte',
        width: BARRIADA.ancho,
        depth: BARRIADA.fondo,
        zoom: 16,
        solids: barriadaSolids().map((o) => ({ x: o.x, z: o.y, w: o.w, d: o.d })),
        start: barriadaInicio(),
        exit: { mesh: barriadaPiedra(), pos: { x: barriadaPiedra().x, y: barriadaPiedra().y - 2.6 } },
        origin: { ...BARRIADA.origen },
        outdoor: true,
    },
    // NAV-03: el mapa de Navidad (src/world/navidad.ts), al que se llega por la Piedra Pintada `navidad` de
    // Villa Raspadura. La salida es la piedra del paseo.
    navidad: {
        name: NAVIDAD.nombre,
        width: NAVIDAD.ancho,
        depth: NAVIDAD.fondo,
        zoom: 16,
        solids: navidadSolids().map((o) => ({ x: o.x, z: o.y, w: o.w, d: o.d })),
        start: navidadInicio(),
        exit: { mesh: navidadPiedra(), pos: { x: navidadPiedra().x, y: navidadPiedra().y - 2.6 } },
        origin: { ...NAVIDAD.origen },
        outdoor: true,
    },
    propio: ownRoom(null),
    // CDX-PN1-03: taller de pescadores de Iguanera (work/codex-cdxpn1-03/). El GLB va centrado: su
    // (x, z) de glTF queda en la sala en (x + 3.4, 2.75 − z). Las mesas y el sitio de cada una salen de
    // sus nodos (`mesa_*_modelo` y los vacíos `mesa_*`); la salida, del vacío `salida`.
    pescadores: {
        name: 'Taller de pescadores',
        width: 6.8,
        depth: 5.5,
        zoom: 9,
        model: 'taller_pescadores_iguanera_interior',
        modelAt: { x: 3.4, y: 2.75 },
        solids: [
            { x: 1.16, z: 4.31, w: 1.44, d: 0.86 },
            { x: 5.14, z: 4.73, w: 2.0, d: 1.04 },
            { x: 5.9, z: 2.23, w: 0.78, d: 1.82 },
        ],
        start: { x: 3.4, y: 1.5 },
        exit: { mesh: { x: 3.4, y: 0.32 }, pos: { x: 3.4, y: 1.3 } },
        stations: [
            { node: 'mesa_clasificacion_modelo', pos: { x: 1.65, y: 3.54 }, profession: 'fisher' },
            { node: 'mesa_preparacion_modelo', pos: { x: 5.14, y: 3.85 }, profession: 'fisher' },
            { node: 'mesa_redes_modelo', pos: { x: 5.16, y: 2.23 }, profession: 'fisher' },
        ],
    },
    // SACO-01: templo de práctica (src/world/practica.ts), al que lleva Chelo desde Villa Raspadura.
    practica: {
        name: 'Patio de los Sacos',
        width: PRACTICA.ancho,
        depth: PRACTICA.fondo,
        zoom: 16,
        model: 'templo_practica_interior',
        solids: practicaSolids(),
        start: { ...PRACTICA.inicio },
        exit: { mesh: { x: PRACTICA.ancho / 2, y: 0.2 }, pos: { x: PRACTICA.ancho / 2, y: 1.5 } },
    },
};

type Target =
    | { action: 'enter'; pos: Vec2; door: HouseDoor; room: RoomId }
    | { action: 'leave'; pos: Vec2 }
    | { action: 'station'; pos: Vec2; profession: string };

/** Color (y textura de assets/textures/) de cada material de los interiores. */
const MATERIALS: Record<
    string,
    {
        rgb: [number, number, number];
        texture?: string;
        crisp?: boolean;
        /** Luz propia: brasas y vidrieras. */
        glow?: [number, number, number];
    }
> = {
    boards: { rgb: [0.52, 0.36, 0.22], texture: 'tablas' },
    plaster: { rgb: [0.82, 0.75, 0.63], texture: 'yeso' },
    wood: { rgb: [0.42, 0.26, 0.14], texture: 'madera' },
    stone: { rgb: [0.62, 0.6, 0.56], texture: 'muro' },
    flagstone: { rgb: [0.5, 0.47, 0.44], texture: 'baldosa' },
    cloth: { rgb: [0.46, 0.17, 0.14] },
    blanket: { rgb: [0.2, 0.34, 0.4] },
    sheet: { rgb: [0.78, 0.71, 0.6] },
    clay: { rgb: [0.62, 0.34, 0.2] },
    iron: { rgb: [0.24, 0.25, 0.27] },
    gilt: { rgb: [0.78, 0.6, 0.22] },
    lamp: { rgb: [1, 0.82, 0.5] },
    rugHome: { rgb: [1, 1, 1], texture: 'patron_zigzag_tierra', crisp: true },
    rugWorkshop: { rgb: [1, 1, 1], texture: 'patron_escalones_tierra', crisp: true },
    carpet: { rgb: [1, 1, 1], texture: 'patron_rombos_dorado', crisp: true },
    hallBand: { rgb: [1, 1, 1], texture: 'patron_anidados_dorado', crisp: true },
    hallBanner: { rgb: [1, 1, 1], texture: 'patron_estrella_dorado', crisp: true },
    // INTERIORES-01: iglesia y castillo.
    lime: { rgb: [0.93, 0.89, 0.8], texture: 'yeso' },
    tile: { rgb: [0.72, 0.5, 0.38], texture: 'baldosa' },
    trim: { rgb: [0.74, 0.7, 0.62], texture: 'muro' },
    darkwood: { rgb: [0.27, 0.16, 0.09], texture: 'madera' },
    leaf: { rgb: [0.24, 0.42, 0.17] },
    flowerRed: { rgb: [0.78, 0.17, 0.2] },
    flowerYellow: { rgb: [0.93, 0.69, 0.17] },
    wine: { rgb: [0.44, 0.09, 0.14] },
    niche: { rgb: [0.12, 0.24, 0.33] },
    glassGreenCloth: { rgb: [0.17, 0.36, 0.27] },
    water: { rgb: [0.2, 0.45, 0.55] },
    steel: { rgb: [0.62, 0.65, 0.68] },
    leather: { rgb: [0.42, 0.24, 0.13] },
    burlap: { rgb: [0.66, 0.53, 0.34] },
    rope: { rgb: [0.62, 0.49, 0.3] },
    ember: { rgb: [0.9, 0.35, 0.1], glow: [0.95, 0.32, 0.06] },
    glassRed: { rgb: [0.75, 0.13, 0.14], glow: [0.55, 0.07, 0.08] },
    glassAmber: { rgb: [0.95, 0.65, 0.2], glow: [0.75, 0.45, 0.1] },
    glassBlue: { rgb: [0.15, 0.36, 0.72], glow: [0.08, 0.24, 0.55] },
    glassGreen: { rgb: [0.16, 0.55, 0.3], glow: [0.07, 0.38, 0.18] },
};

/** Piezas de `interiores.glb` de cada sala, con su material. */
const ROOM_PIECES: Record<RoomId, ReadonlyArray<readonly [string, string]>> = {
    hogar: [
        ['casa_suelo', 'boards'],
        ['casa_paredes', 'plaster'],
        ['casa_vigas', 'wood'],
        ['casa_ventanas', 'lamp'],
        ['hogar_madera', 'wood'],
        ['hogar_barro', 'clay'],
        ['hogar_alfombra', 'rugHome'],
        ['hogar_cenefa', 'rugHome'],
        ['hogar_manta', 'blanket'],
        ['hogar_almohada', 'sheet'],
        ['hogar_lampara', 'lamp'],
    ],
    taller: [
        ['casa_suelo', 'boards'],
        ['casa_paredes', 'plaster'],
        ['casa_vigas', 'wood'],
        ['casa_ventanas', 'lamp'],
        ['taller_alfombra', 'rugWorkshop'],
        ['taller_madera', 'wood'],
        ['taller_hierro', 'iron'],
        ['taller_toneles', 'wood'],
        ['taller_fragua', 'stone'],
        ['taller_brasas', 'lamp'],
    ],
    salon: [],
    iglesia: [],
    casa: [],
    casaEspejo: [],
    barriada: [],
    navidad: [],
    propio: [],
    pescadores: [],
    practica: [],
};

export class HouseScene {
    readonly exterior: TransformNode;
    private readonly rooms = new Map<RoomId, TransformNode>();
    /** EDITOR-INT-01: los muebles de las salas que el editor puede cambiar. */
    private readonly pieces = new Map<RoomId, RoomPieces>();
    private room: RoomId | null = null;
    private pending: Target | null = null;
    private outside: Vec2 | null = null;
    private outdoorZoom = 0;
    private readonly targets = new Map<Mesh, Target>();
    private readonly materials = new Map<string, StandardMaterial>();
    /** CLA-BARR1: se construye la primera vez que se entra (cientos de casas y calles). */
    private barriada: BarriadaView | null = null;
    /** NAV-03: se construye la primera vez que se entra. */
    private navidad: NavidadView | null = null;
    /** ED-MAPAS: el mapa propio en el que está el jugador. */
    private propio: { def: OwnMapDef; view: OwnMapView } | null = null;
    private residents: Residents | null = null;
    /** Zona grande de la isla en la que está el jugador (null: el pueblo). */
    private zonaIsla: string | null = null;
    /** Boca de una mazmorra del mapa de Navidad → el personaje que la guarda. */
    private readonly mouths = new Map<TransformNode, string>();
    /** Mapa de Navidad en espera mientras se está en una de sus mazmorras. */
    private waiting: { world: World; residents: Residents | null; outside: Vec2; since: number } | null = null;

    constructor(
        private readonly host: HouseHost,
        houses: readonly HouseProp[],
        castles: readonly HouseProp[] = [],
        creatorHouses: readonly CreatorHouseProp[] = [],
        fisherHouses: readonly HouseProp[] = [],
        churches: readonly HouseProp[] = [],
    ) {
        const scene = host.view.scene;
        this.exterior = new TransformNode('house-exterior', scene);
        const wood = this.material('wood');
        const door = (name: string, d: HouseDoor, w: number, h: number, room: RoomId): void => {
            const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: 0.14 }, scene);
            m.position.set(d.door.x, host.view.groundExact.sample(d.door.x, d.door.y) + h / 2, d.door.y);
            m.rotation.y = (d.rotDeg * Math.PI) / 180;
            m.parent = this.exterior;
            m.material = wood;
            // En las casas se ve la puerta del modelo, con su contorno; aquí solo se recibe el clic.
            if (['house-door', 'creator-house-door', 'fisher-house-door', 'church-door'].includes(name))
                m.visibility = 0;
            else goldOutline(m);
            this.targets.set(m, { action: 'enter', pos: d.outside, door: d, room });
        };
        // Las casas se turnan entre los dos tipos de habitación.
        houses.forEach((p, i) => door('house-door', houseDoor(p), 1.2, 2.1, i % 2 === 0 ? 'hogar' : 'taller'));
        for (const p of castles) door('castle-gate', castleGate(p), 4.4, 4.6, 'salon');
        for (const p of creatorHouses) this.creatorDoor(door, p);
        // CDX-PN1-03: la puerta del taller de pescadores tiene el paso de 1,35 m del modelo.
        for (const p of fisherHouses) door('fisher-house-door', houseDoor(p), 1.35, 2.2, 'pescadores');
        for (const p of churches) door('church-door', churchDoor(p), 2.4, 3, 'iglesia');
        for (const id of Object.keys(ROOMS) as RoomId[]) this.buildRoom(id);
        this.door = door;
    }

    /** Neblina que rodea cada sala cerrada. */
    private readonly fogs = new Map<RoomId, DungeonFog>();
    private readonly door?: (name: string, d: HouseDoor, w: number, h: number, room: RoomId) => void;

    /** CLA-CASA2: la puerta de reja (hueco P1 de la planta) lleva a la sala de la casa del creador. */
    private creatorDoor(
        door: (name: string, d: HouseDoor, w: number, h: number, room: RoomId) => void,
        p: CreatorHouseProp,
    ): void {
        const c = casaCreadorDoor({ model: p.model, x: p.x, y: p.y, rotDeg: p.rotDeg });
        door(
            'creator-house-door',
            { door: c.door, outside: c.outside, rotDeg: c.rotDeg },
            1.0,
            2.2,
            c.espejo ? 'casaEspejo' : 'casa',
        );
    }

    /** Modo edición: las puertas siguen a casas y castillos movidos o nuevos. */
    setHouses(
        houses: readonly HouseProp[],
        castles: readonly HouseProp[],
        creatorHouses: readonly CreatorHouseProp[] = [],
        fisherHouses: readonly HouseProp[] = [],
        churches: readonly HouseProp[] = [],
    ): void {
        if (!this.door) return;
        for (const mesh of [...this.targets.keys()]) {
            if (mesh.parent === this.exterior) mesh.dispose();
            this.targets.delete(mesh);
        }
        houses.forEach((p, i) => this.door!('house-door', houseDoor(p), 1.2, 2.1, i % 2 === 0 ? 'hogar' : 'taller'));
        for (const p of castles) this.door!('castle-gate', castleGate(p), 4.4, 4.6, 'salon');
        for (const p of creatorHouses) this.creatorDoor(this.door, p);
        for (const p of fisherHouses) this.door!('fisher-house-door', houseDoor(p), 1.35, 2.2, 'pescadores');
        for (const p of churches) this.door!('church-door', churchDoor(p), 2.4, 3, 'iglesia');
    }

    get inside(): boolean {
        return this.room !== null;
    }

    /** CLA-BARR1: true si el jugador está dentro de la barriada de Praderas del Norte. */
    get inBarriada(): boolean {
        return this.room === 'barriada';
    }

    /** NAV-03: true si el jugador está en el mapa de Navidad. */
    get inNavidad(): boolean {
        return this.room === 'navidad';
    }

    /** ED-MAPAS: el mapa propio en el que está el jugador, o null. */
    get ownMap(): { def: OwnMapDef; view: OwnMapView } | null {
        return this.room === 'propio' ? this.propio : null;
    }

    /** EDITOR-INT-01: la sala en la que se está, si el editor la puede cambiar. */
    get editable(): InteriorContext | null {
        const sala = this.room;
        if (!sala || !esSalaEditable(sala)) return null;
        const room = ROOMS[sala];
        const cellSize = room.cellSize ?? this.host.data.zone.cellSize;
        const navRadius = room.navRadius ?? this.host.data.zone.navRadius;
        const grid = (edit: InteriorEdit): NavGrid =>
            buildZoneGrid(
                {
                    width: room.width,
                    depth: room.depth,
                    cellSize,
                    navRadius,
                    obstacles: obstaculosDe(room.solids, edit),
                    navPaint: edit.navPaint,
                },
                [],
            );
        return {
            name: room.name,
            width: room.width,
            depth: room.depth,
            solids: room.solids,
            edit: interiorEdit(sala) ?? sinCambios(sala, cellSize),
            grid,
            show: (edit) => this.pieces.get(sala)?.aplicar(edit),
            apply: (edit) => {
                setInteriorEdit(edit);
                this.pieces.get(sala)?.aplicar(edit);
                this.host.world().grid.copyFrom(grid(edit));
            },
        };
    }

    /** JL-254: ID de la sala actual (para guardar/cargar). */
    get currentRoom(): RoomId | null {
        return this.room;
    }

    /** Nombre del mapa en el que se está; el de la zona va en `place`. */
    get mapName(): string | null {
        return this.room && ROOMS[this.room].name;
    }

    get place(): { name: string; levelMin: number; levelMax: number } | null {
        if (this.inNavidad) {
            const at = this.host.world().player.pos;
            const zona = navidadSitio(at.x, at.y);
            if (!zona) return { name: ROOMS.navidad.name, ...navidadNiveles() };
            return { name: zona.nombre, levelMin: zona.levelMin, levelMax: zona.levelMax };
        }
        return this.room ? { name: ROOMS[this.room].name, levelMin: 1, levelMax: 1 } : null;
    }

    /** Dónde vuelve a aparecer al salir o al cargar la partida guardada dentro. */
    get returnPoint(): Vec2 | null {
        return this.outside;
    }

    /** Pruebas (modo edición): posiciones de las puertas en el mundo. */
    get doorPositions(): Vec2[] {
        return [...this.targets.values()].filter((t) => t.action === 'enter').map((t) => ({ x: t.pos.x, y: t.pos.y }));
    }

    /** MAPA-RUTA-01: olvida la puerta o el mueble al que se iba (otra orden de andar). */
    cancelOrder(): void {
        this.pending = null;
    }

    /** Boca de una mazmorra de la isla: solo de cerca, porque el clic atraviesa lo que hay delante. */
    private clickMouth(x: number, y: number): boolean {
        if (!this.inNavidad) return false;
        const p = this.host.world().player.pos;
        for (const [root, npc] of this.mouths) {
            const at = root.getAbsolutePosition();
            if (Math.hypot(at.x - p.x, at.z - p.y) > MOUTH_CLICK) continue;
            if (!pickEntrance(this.host.view.scene, root, x, y)) continue;
            this.host.world().commandTalk(npc);
            return true;
        }
        return false;
    }

    click(x: number, y: number): boolean {
        this.pending = null;
        if (this.host.world().character.spectral.active) return false;
        const hit = this.host.view.scene.pick(x, y, (mesh) => this.targets.has(mesh as Mesh) && mesh.isEnabled());
        const target = hit?.pickedMesh ? this.targets.get(hit.pickedMesh as Mesh) : undefined;
        if (!target) return this.clickMouth(x, y);
        this.pending = target;
        this.host.world().commandMove(target.pos);
        return true;
    }

    update(): void {
        // CLA-BARR2: dentro de la barriada se encienden sus farolas, no las del mapa.
        const atmosphere = this.host.view.atmosphere;
        const inBarriada = this.room === 'barriada' && this.barriada !== null;
        const inNavidad = this.room === 'navidad' && this.navidad !== null;
        atmosphere.zoneLamps = inBarriada
            ? this.barriada!.lamps
            : inNavidad
              ? this.navidad!.lamps
              : (this.ownMap?.view.lamps ?? null);
        if (inBarriada) this.barriada!.update(1 / 60, atmosphere.state.lampsOn);
        if (inNavidad) this.navidad!.update(1 / 60, atmosphere.state.lampsOn);
        const player = this.host.world().player.pos;
        this.ownMap?.view.update(1 / 60, atmosphere.state.lampsOn, player.x, player.y);
        if (this.room) this.residents?.update(1 / 60);
        if (this.room) this.fogs.get(this.room)?.update(1 / 60);
        if (this.inNavidad) this.zonaNavidad();
        const target = this.pending;
        if (!target) return;
        const w = this.host.world();
        if (!w.player.alive || w.character.spectral.active) {
            this.pending = null;
            return;
        }
        if (Math.hypot(w.player.pos.x - target.pos.x, w.player.pos.y - target.pos.y) > REACH) {
            if (w.player.path.length === 0) this.pending = null;
            return;
        }
        this.pending = null;
        w.player.path = [];
        if (target.action === 'enter') this.enter(target.door, target.room);
        else if (target.action === 'station') this.host.onStation?.(target.profession);
        else this.leave();
    }

    enter(door: HouseDoor, id: RoomId = 'hogar'): boolean {
        const previous = this.host.world();
        if (this.room || previous.character.spectral.active || !previous.player.alive) return false;
        const room = ROOMS[id];
        const d = this.host.data;
        if (id === 'barriada') this.buildBarriada();
        if (id === 'navidad') this.buildNavidad();
        const ox = room.origin?.x ?? 0;
        const oy = room.origin?.y ?? 0;
        const data: GameData = {
            ...d,
            zone: {
                ...d.zone,
                shared: room.origin ? this.originGrid(room, d.zone.cellSize) : undefined,
                originX: ox,
                originY: oy,
                width: room.width,
                depth: room.depth,
                ...(room.cellSize ? { cellSize: room.cellSize } : {}),
                ...(room.navRadius ? { navRadius: room.navRadius } : {}),
                playerStart: room.start ? { ...room.start } : { x: room.width / 2, y: 2.4 },
                navPaint: interiorEdit(id)?.navPaint,
                obstacles: obstaculosDe(room.solids, interiorEdit(id)),
            },
        };
        const w = this.makeWorld(data, true);
        this.outside = door.outside;
        this.outdoorZoom = this.host.view.rig.zoom;
        this.room = id;
        this.rooms.get(id)!.setEnabled(true);
        this.host.switchInside(true, room.outdoor);
        this.setRelief(room.platforms);
        // INTERIORES-01: los vecinos que viven en esta sala.
        for (const n of Object.values(w.content.npcs))
            if (n.interior?.room === id) w.placeInteriorNpc(n.id, n.merchantId, n.interior);
        this.host.install(w);
        this.host.view.rig.jumpTo(room.zoom);
        return true;
    }

    /** CLA-BARR1: viaje de la Piedra Pintada de Praderas del Norte; al salir se vuelve a `back`. */
    enterBarriada(back: Vec2): boolean {
        return this.enter({ door: back, outside: { ...back }, rotDeg: 0 }, 'barriada');
    }

    /** NAV-03: viaje de la Piedra Pintada `navidad`; al salir se vuelve a `back`. */
    enterNavidad(back: Vec2): boolean {
        if (!this.enter({ door: back, outside: { ...back }, rotDeg: 0 }, 'navidad')) return false;
        this.waiting = null;
        this.populate(navidadCriaturas());
        const w = this.host.world();
        for (const n of Object.values(w.content.npcs))
            if (n.navidad) w.placeInteriorNpc(n.id, n.merchantId, n.position);
        this.announceNavidad(w);
        return true;
    }

    /** El mismo aviso que las zonas de fuera, también al volver de una de sus mazmorras. */
    private announceNavidad(w: World): void {
        const zona = navidadSitio(w.player.pos.x, w.player.pos.y);
        this.zonaIsla = zona?.id ?? null;
        const { levelMin, levelMax } = zona ?? navidadNiveles();
        const name = zona?.nombre ?? ROOMS.navidad.name;
        w.character.emit({ type: 'zoneEnter', zoneId: 'navidad', name, levelMin, levelMax, safe: false });
    }

    /** Al pisar una de las cuatro zonas grandes, su nombre y sus niveles, como en las zonas de fuera. */
    private zonaNavidad(): void {
        const w = this.host.world();
        const zona = navidadSitio(w.player.pos.x, w.player.pos.y)?.id ?? null;
        if (zona !== this.zonaIsla) this.announceNavidad(w);
    }

    /** Se entra en una mazmorra de Navidad: la isla queda en espera, tal como está. */
    suspendNavidad(): void {
        if (this.room !== 'navidad') return;
        this.pending = null;
        this.waiting = {
            world: this.host.world(),
            residents: this.residents,
            outside: this.outside!,
            since: performance.now(),
        };
        this.rooms.get('navidad')!.setEnabled(false);
        this.room = null;
        this.residents = null;
        this.host.view.atmosphere.zoneLamps = null;
    }

    /**
     * Sale de una mazmorra de Navidad a la isla, con el jugador en `at`. Si no hay isla en espera (partida
     * cargada dentro de la mazmorra) se entra de nuevo, y su Piedra devolverá a `back`.
     */
    resumeNavidad(at: Vec2, back: Vec2): boolean {
        if (this.room) return false;
        const kept = this.waiting;
        if (!kept) {
            if (!this.enterNavidad(back)) return false;
            this.host.world().placePlayer(at);
            return true;
        }
        const w = kept.world;
        this.waiting = null;
        w.reopen();
        w.elapseAway((performance.now() - kept.since) / 1000);
        w.placePlayer(at);
        this.outside = kept.outside;
        this.residents = kept.residents;
        this.room = 'navidad';
        this.rooms.get('navidad')!.setEnabled(true);
        this.host.switchInside(true, true);
        this.host.install(w);
        this.host.view.rig.jumpTo(ROOMS.navidad.zoom);
        this.announceNavidad(w);
        return true;
    }

    /** SACO-01: lleva al templo de práctica, con un saco puesto; al salir se vuelve a `back`. */
    enterPractice(back: Vec2): boolean {
        if (!this.enter({ door: back, outside: { ...back }, rotDeg: 0 }, 'practica')) return false;
        const w = this.host.world();
        for (const n of Object.values(w.content.npcs)) if (n.practice) w.placeInteriorNpc(n.id, null, PRACTICA.maestra);
        this.setBags(1);
        return true;
    }

    /** SACO-01: cambia los sacos del patio por `count`, del nivel del jugador. */
    setBags(count: number): void {
        if (this.room !== 'practica') return;
        const w = this.host.world();
        for (const e of w.enemies.list.filter((x) => x.def.training)) w.removeEnemy(e.id);
        for (const at of bagSpots(count)) w.spawnEnemy(BAG_ARCHETYPE, at, w.character.level);
    }

    /** ENSAYO-01: en vez de sacos, `count` monstruos de ese tipo y nivel. */
    stageFoes(archetype: string, level: number, count: number): void {
        if (this.room !== 'practica') return;
        this.setBags(0);
        for (const at of bagSpots(count)) this.host.world().spawnEnemy(archetype, at, level);
    }

    get inPractice(): boolean {
        return this.room === 'practica';
    }

    /**
     * Rejilla de una sala lejos del origen (la de `fromObstacles` empieza en 0, 0): densa, con el borde
     * cerrado. Las casas se estampan con la holgura de la zona al montar el mundo (`buildZoneGrid`).
     */
    private originGrid(room: Room, cellSize: number): { grid: NavGrid; isActive: () => boolean } {
        const cell = room.cellSize ?? cellSize;
        const ox = room.origin!.x;
        const oy = room.origin!.y;
        const grid = new NavGrid(room.width, room.depth, cell, ox, oy);
        const W = room.width;
        const D = room.depth;
        for (const o of [
            { x: ox + W / 2, y: oy + 0.5, w: W, d: 1 },
            { x: ox + W / 2, y: oy + D - 0.5, w: W, d: 1 },
            { x: ox + 0.5, y: oy + D / 2, w: 1, d: D },
            { x: ox + W - 0.5, y: oy + D / 2, w: 1, d: D },
        ])
            grid.stamp(o, 0);
        return { grid, isActive: () => true };
    }

    private buildBarriada(): void {
        if (this.barriada) return;
        const view = this.host.view;
        this.barriada = new BarriadaView(view.scene, view.atmosphere.shadows);
        const root = this.rooms.get('barriada')!;
        this.barriada.root.parent = root;
        this.barriada.setVisible(true);
        this.targets.set(this.barriada.stone, { action: 'leave', pos: { ...ROOMS.barriada.exit!.pos } });
        goldOutline(this.barriada.stone);
    }

    // ---- ED-MAPAS: mapas propios ------------------------------------------------

    /** Viaja a un mapa hecho en el editor; al salir se vuelve a `back`. */
    enterOwnMap(def: OwnMapDef, back: Vec2): boolean {
        ROOMS.propio = ownRoom(def);
        if (!this.enter({ door: back, outside: { ...back }, rotDeg: 0 }, 'propio')) return false;
        const view = this.host.view;
        this.dropOwnMap();
        const v = new OwnMapView(view.scene, view.atmosphere, def, this.host.grassWind?.() ?? 1);
        v.root.parent = this.rooms.get('propio')!;
        const at = ROOMS.propio.start!;
        const stone = { x: OWN_MAP_ORIGIN.x + def.piedra.x, y: OWN_MAP_ORIGIN.y + def.piedra.y };
        const d = Math.hypot(at.x - stone.x, at.y - stone.y) || 1;
        this.targets.set(v.stone, {
            action: 'leave',
            pos: { x: stone.x + ((at.x - stone.x) / d) * 1.6, y: stone.y + ((at.y - stone.y) / d) * 1.6 },
        });
        this.propio = { def, view: v };
        this.settleOwnMap(def);
        return true;
    }

    /** Pone las criaturas y los personajes de `def` en la sala; quita antes los que hubiera. */
    settleOwnMap(def: OwnMapDef): void {
        const w = this.host.world();
        for (const e of [...w.enemies.list]) w.removeEnemy(e.id);
        w.npcs.length = 0;
        const o = OWN_MAP_ORIGIN;
        this.populate(
            def.criaturas.map((c) => ({ archetype: c.tipo, at: { x: o.x + c.x, y: o.y + c.y }, level: c.nivel })),
        );
        for (const n of def.personajes) {
            const npc = w.content.npcs[n.npc];
            if (npc) w.placeInteriorNpc(n.npc, npc.merchantId ?? null, { x: o.x + n.x, y: o.y + n.y });
        }
    }

    private dropOwnMap(): void {
        if (!this.propio) return;
        this.targets.delete(this.propio.view.stone);
        this.propio.view.dispose();
        this.propio = null;
    }

    /** Criaturas fijas de la sala en la que se acaba de entrar. */
    private populate(list: readonly Resident[]): void {
        const w = this.host.world();
        const known = list.filter((r) => w.content.enemies[r.archetype]);
        this.residents = new Residents(known, {
            spawn: (a, at, level) => w.spawnEnemy(a, at, level).id,
            alive: (id) => {
                const e = w.enemies.get(id);
                return e !== undefined && e.state !== 'dead';
            },
            playerDistance: (at) => Math.hypot(at.x - w.player.pos.x, at.y - w.player.pos.y),
        });
    }

    private buildNavidad(): void {
        if (this.navidad) return;
        const view = this.host.view;
        this.navidad = new NavidadView(view.scene, view.atmosphere.shadows);
        this.navidad.root.parent = this.rooms.get('navidad')!;
        this.navidad.setVisible(true);
        this.targets.set(this.navidad.stone, { action: 'leave', pos: { ...ROOMS.navidad.exit!.pos } });
        goldOutline(this.navidad.stone);
        for (const [root, id] of this.navidad.mouths) {
            const npc = this.host.mouthNpc?.(id);
            if (npc) this.mouths.set(root, npc);
        }
    }

    leave(): void {
        if (!this.room) return;
        const d = this.host.data;
        const w =
            this.host.resumeOutdoor?.({ ...this.outside! }) ??
            this.makeWorld({ ...d, zone: { ...d.zone, playerStart: { ...this.outside! } } }, false);
        this.reset();
        this.host.install(w);
    }

    /** Nueva partida, carga o poción de recuerdo: restaura las vistas sin construir otro mundo. */
    reset(): void {
        this.pending = null;
        this.waiting = null;
        if (!this.room) return;
        this.rooms.get(this.room)!.setEnabled(false);
        this.room = null;
        this.residents = null;
        this.dropOwnMap();
        this.setRelief(undefined);
        this.host.switchInside(false);
        this.host.view.rig.jumpTo(this.outdoorZoom);
    }

    private setRelief(platforms: readonly Platform[] | undefined): void {
        const ground = this.host.ground;
        if (ground) ground.relief = platforms ? (x, z) => surfaceHeight(platforms, x, z) : null;
    }

    private makeWorld(data: GameData, interior: boolean): World {
        const previous = this.host.world();
        const ch = previous.character;
        const health = ch.health;
        const resource = ch.resource;
        const w = new World(data, {
            seed: this.host.nextSeed?.() ?? data.loadTest.seed,
            encounter: false,
            interior,
            zones: !interior,
            character: ch,
            timeOfDay: previous.timeOfDay,
        });
        ch.health = Math.min(health, ch.maxHealth);
        ch.resource = Math.min(resource, ch.maxResource);
        return w;
    }

    /** Las piezas de la sala y su salida dorada. */
    private buildRoom(id: RoomId): void {
        const scene = this.host.view.scene;
        const root = new TransformNode(`house-room-${id}`, scene);
        this.rooms.set(id, root);
        for (const [piece, material] of ROOM_PIECES[id]) {
            const m = staticMesh(scene, piece, `house-${id}-${piece}`);
            m.parent = root;
            m.material = this.material(material);
            m.isPickable = false;
        }
        const room = ROOMS[id];
        if (room.model) this.loadRoomModel(root, room, id);
        const W = room.width;
        // La barriada y el mapa de Navidad salen por su piedra (buildBarriada, buildNavidad).
        if (room.outdoor) {
            root.setEnabled(false);
            return;
        }
        const exit = staticMesh(scene, 'salida', 'house-exit');
        exit.position.set(room.exit?.mesh.x ?? W / 2, 0, room.exit?.mesh.y ?? 0.2);
        exit.parent = root;
        exit.material = this.material('wood');
        exit.isPickable = true;
        goldOutline(exit);
        const leave: Target = { action: 'leave', pos: room.exit ? { ...room.exit.pos } : { x: W / 2, y: 1.6 } };
        this.targets.set(exit, leave);
        // La hoja se ve de canto: una caja invisible más gruesa recibe también el clic en el marco y el umbral.
        const catcher = MeshBuilder.CreateBox('house-exit-area', { width: 3, height: 2.8, depth: 1.1 }, scene);
        catcher.position.set(exit.position.x, 1.4, exit.position.z);
        catcher.parent = root;
        catcher.isVisible = false;
        this.targets.set(catcher, leave);
        const fog = new DungeonFog(scene, roomFogFloor(W, room.depth), ROOM_FOG_Y, ROOM_FOG_TINT);
        fog.mesh.parent = root;
        this.fogs.set(id, fog);
        root.setEnabled(false);
    }

    /**
     * El GLB va en coordenadas de la sala: Blender (X, Y) → (x, z) con el giro de 180° (el cargador de
     * glTF deja la X y la Y de Blender en −x y −z). Los muros que tapen al personaje se recortan.
     */
    private loadRoomModel(root: TransformNode, room: Room, id: RoomId): void {
        const scene = this.host.view.scene;
        const model = room.model!;
        const turn = new TransformNode(`${root.name}-model`, scene);
        turn.parent = root;
        turn.rotation.y = Math.PI;
        if (room.modelAt) turn.position.set(room.modelAt.x, 0, room.modelAt.y);
        void modelFile(scene, model)
            .then((c) => {
                const entries = c.instantiateModelsToScene((n) => `${root.name}-${n}`, false, {
                    doNotInstantiate: true,
                });
                for (const node of entries.rootNodes) node.parent = turn;
                // INTERIORES-01: las piezas llamadas `<qué>@<material>` toman aquí su material; cada
                // sala lleva copia propia, porque el recorte de muros se engancha al material.
                const own = new Map<string, StandardMaterial>();
                for (const node of entries.rootNodes)
                    for (const m of node.getChildMeshes(false)) {
                        const name = /@([A-Za-z]+)/.exec(m.name)?.[1];
                        if (!name || !MATERIALS[name]) continue;
                        if (!own.has(name)) own.set(name, this.material(name).clone(`${root.name}-${name}`));
                        m.material = own.get(name)!;
                    }
                const mats = new Set<NonNullable<Mesh['material']>>();
                for (const node of entries.rootNodes)
                    for (const m of node.getChildMeshes(false)) {
                        m.isPickable = false;
                        if (m.material) mats.add(m.material);
                    }
                for (const m of mats) new OcclusionPlugin(m);
                if (esSalaEditable(id)) {
                    const pieces = new RoomPieces(
                        root,
                        entries.rootNodes.flatMap((n) => n.getChildMeshes(false)),
                        room.solids,
                    );
                    this.pieces.set(id, pieces);
                    pieces.aplicar(interiorEdit(id));
                }
                // CDX-PN1-03: las mesas de oficio se pulsan, con su contorno dorado.
                for (const st of room.stations ?? []) {
                    const node = entries.rootNodes
                        .flatMap((n) => [n, ...n.getDescendants(false)])
                        .find((n) => n.name === `${root.name}-${st.node}`);
                    const meshes = node
                        ? [...(node instanceof AbstractMesh ? [node] : []), ...node.getChildMeshes(false)]
                        : [];
                    if (meshes.length === 0) console.warn(`[casa] ${model}: falta la mesa ${st.node}`);
                    for (const m of meshes) {
                        m.isPickable = true;
                        goldOutline(m);
                        this.targets.set(m as Mesh, {
                            action: 'station',
                            pos: { ...st.pos },
                            profession: st.profession,
                        });
                    }
                }
            })
            .catch((e: unknown) => console.warn(`[casa] no se pudo cargar ${model}`, e));
    }

    private material(name: string): StandardMaterial {
        let m = this.materials.get(name);
        if (!m) {
            const def = MATERIALS[name]!;
            m = solidMaterial(this.host.view.scene, `house-${name}`, def.rgb);
            if (def.texture) m.diffuseTexture = staticTexture(this.host.view.scene, def.texture, def.crisp);
            if (name === 'lamp') m.emissiveColor.set(1, 0.72, 0.35);
            if (def.glow) m.emissiveColor.set(...def.glow);
            this.materials.set(name, m);
        }
        return m;
    }
}
