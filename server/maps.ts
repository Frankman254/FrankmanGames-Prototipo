// Copias del mapa (creador, 2026-12-24: «en caso de haber mucha gente se generen instancias de los
// mapas»). Cada copia es un `World` compartido entero, con sus monstruos y sus peleas. El
// directorio decide a cuál va cada quien: con su grupo si cabe, si no a la copia más llena que
// siga cómoda, y si no hay ninguna abre otra. PROPUESTA: cifras en `data/servidor.json`.
import { loadGameData, type GameData } from '../src/data';
import { loadWorldData } from '../src/data/worldData';
import stonesJson from '../data/stones.json';
import type { Character } from '../src/rpg/character';
import type { Vec2 } from '../src/core/vec2';
import { World } from '../src/sim/world';
import { buildOverworld, withOverworldZone, type Overworld } from '../src/world/overworld';
import { prepareStoneArrival, type StoneDef } from '../src/world/stones';
import type { ServerConfig } from './config';
import type { PageStore } from './pages';

/** Un sitio donde se puede jugar: los datos y, si es el mundo abierto, su terreno. */
export interface Land {
    data: GameData;
    ow: Overworld | null;
}

/** El mundo abierto real; las copias comparten las páginas ya calculadas. */
export function openWorldLand(pages: PageStore): Land {
    const ow = buildOverworld(loadWorldData(), pages.generate);
    pages.feed(ow.stream);
    return { data: withOverworldZone(loadGameData(), ow), ow };
}

/** La arena plana de pruebas: sin terreno que cargar. */
export function arenaLand(data: GameData = loadGameData()): Land {
    return { data, ow: null };
}

/** Pasos entre dos revisiones de qué páginas hacen falta. */
const PAGE_EVERY = 15;

export class MapCopy {
    readonly world!: World;
    /** Segundos sin nadie dentro. */
    emptyFor = 0;

    constructor(
        readonly id: number,
        private readonly land: Land,
        config: ServerConfig,
        seed: number,
    ) {
        const { data, ow } = land;
        // Antes de crear el mundo: él ya cuenta las páginas cargadas, y avisarle otra vez las doblaría.
        ow?.stream.listen({
            name: 'monstruos',
            ready: (p) => this.world?.population?.pageReady(p.x0, p.z0, p.size),
            released: (p) => this.world?.population?.pageReleased(p.x0, p.z0, p.size),
        });
        this.world = new World(data, {
            seed,
            zones: ow !== null,
            // Con zonas, los monstruos salen de `zones.json`; la arena empieza vacía.
            encounter: ow !== null,
            timeOfDay: data.lighting.startTime,
            shared: {
                maxPlayers: config.map.maxPlayers,
                fights: config.fights.mode,
                shareRadius: config.fights.shareRadius,
                leaveRadius: config.fights.leaveRadius,
            },
        });
    }

    get players(): number {
        return this.world.participantIds().length;
    }

    /** Llegada junto a la Piedra más cercana a `from`, o donde empieza un personaje nuevo. */
    arrival(from: Vec2 | null): Vec2 {
        const stones = stonesJson.stones as StoneDef[];
        const ow = this.land.ow;
        if (!ow) return this.world.data.zone.playerStart;
        const far = (s: StoneDef): number => Math.hypot(s.x - from!.x, s.y - from!.y);
        const stone = from
            ? stones.reduce((a, b) => (far(b) < far(a) ? b : a))
            : (stones.find((s) => s.id === stonesJson.start) ?? stones[0]!);
        const at = prepareStoneArrival(stone, stone, {
            ensure: (x0, y0, x1, y1) => ow.stream.ensure(x0, y0, x1, y1),
            nearestWalkable: (p, ring) => ow.grid.nearestWalkable(p, ring),
            center: (cell) => ow.grid.center(cell),
        });
        return at?.arrival ?? this.world.data.zone.playerStart;
    }

    join(ch: Character, party: string | null): number | null {
        const id = this.world.joinPlayer(ch, this.arrival(null), party);
        if (id !== null) this.emptyFor = 0;
        return id;
    }

    step(dt: number): void {
        if (this.players === 0) this.emptyFor += dt;
        else this.emptyFor = 0;
        if (this.land.ow && this.world.tickCount % PAGE_EVERY === 0)
            this.land.ow.stream.updateAll(
                this.world.participantIds().map((id) => {
                    const p = this.world.participant(id)!.player.pos;
                    return { x: p.x, z: p.y };
                }),
            );
        this.world.tick(dt);
    }
}

export class MapDirectory {
    readonly copies: MapCopy[] = [];
    private nextId = 1;

    constructor(
        private readonly config: ServerConfig,
        private readonly makeLand: () => Land,
        private readonly seed: number,
    ) {
        this.open();
    }

    private open(): MapCopy {
        const id = this.nextId++;
        const copy = new MapCopy(id, this.makeLand(), this.config, this.seed + id * 7919);
        this.copies.push(copy);
        return copy;
    }

    /** Copia para alguien que entra; null si no cabe en ninguna. `beside`: donde ya está su grupo. */
    place(beside: MapCopy | null): MapCopy | null {
        const { comfortPlayers, maxPlayers, maxCopies } = this.config.map;
        if (beside && beside.players < maxPlayers) return beside;
        const fullest = (limit: number): MapCopy | null =>
            this.copies
                .filter((c) => c.players < limit)
                .reduce<MapCopy | null>((a, b) => (a && a.players >= b.players ? a : b), null);
        const comfy = fullest(comfortPlayers);
        if (comfy) return comfy;
        if (this.copies.length < maxCopies) return this.open();
        return fullest(maxPlayers);
    }

    step(dt: number): void {
        for (const c of this.copies) c.step(dt);
        for (let i = this.copies.length - 1; i > 0; i--)
            if (this.copies[i]!.emptyFor >= this.config.map.emptySeconds) this.copies.splice(i, 1);
    }
}
