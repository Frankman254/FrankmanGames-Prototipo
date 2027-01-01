// MAPA-SITIOS-01: sitios del mundo (`data/sites.json`). La guardia de cada cofre sale al acercarse
// alguien, vuelve un rato después de caer y se retira si nadie anda cerca; el cofre es de cada
// personaje (`SiteLog`). Puro: sin DOM ni render; habla con `World` por `SiteHost`.
import { dist, distSq, type Vec2 } from '../core/vec2';
import type { Rng } from '../core/rng';
import type { SiteChestDef, SiteDef, SitesDef } from '../data/sitesSchema';
import type { Character } from '../rpg/character';
import type { RpgContent } from '../rpg/content';
import { rollLoot } from '../rpg/progression';
import type { GameEvent } from './events';
import type { Player } from './world';

export interface SiteHost {
    readonly player: Player;
    readonly character: Character;
    readonly content: RpgContent;
    readonly rng: Rng;
    /** Hora de reloj en ms. */
    now(): number;
    /** ¿Está cargada esa parte del mapa? */
    active(p: Vec2): boolean;
    /** Sitio pisable más cercano, o null. */
    settle(p: Vec2): Vec2 | null;
    /** Crea un guardia de esa zona y devuelve su id. */
    spawn(archetype: string, at: Vec2, zone: string): number;
    alive(id: number): boolean;
    engaged(id: number): boolean;
    wake(id: number): void;
    despawn(id: number): void;
    walkTo(target: Vec2): void;
    pushEvent(e: GameEvent): void;
    dropLoot(at: Vec2, itemId: string | null, quantity: number): void;
    stopOther(): void;
}

interface Camp {
    chest: SiteChestDef;
    zone: string;
    /** Guardias vivos. */
    guards: number[];
    out: boolean;
    /** Segundos que faltan para que vuelvan; 0 = pueden salir. */
    respawn: number;
}

/** Lo que se ve de un cofre: el rótulo, el halo y si está abierto. */
export interface SiteChestView {
    id: string;
    name: string;
    x: number;
    y: number;
    rotDeg: number;
    secret: boolean;
    /** Guardias que faltan por caer. */
    guards: number;
    /** 0 = lleno; Infinity = no se vuelve a llenar. */
    waitMs: number;
    clue: string | null;
}

/** Cada cuánto se mira quién está cerca, en segundos. */
const LOOK_SECONDS = 0.5;

export class WorldSites {
    private readonly camps: Camp[] = [];
    private readonly chests = new Map<string, SiteChestDef>();
    private target: string | null = null;
    private look = 0;

    constructor(
        readonly def: SitesDef,
        private readonly host: SiteHost,
    ) {
        for (const s of def.sites)
            for (const c of s.chests) {
                this.chests.set(c.id, c);
                if (c.guards.length)
                    this.camps.push({ chest: c, zone: c.zone ?? s.zone, guards: [], out: false, respawn: 0 });
            }
    }

    views(): SiteChestView[] {
        const log = this.host.character.sites;
        const now = this.host.now();
        return [...this.chests.values()].map((c) => ({
            id: c.id,
            name: c.name,
            x: c.x,
            y: c.y,
            rotDeg: c.rotDeg,
            secret: c.secret,
            guards: this.guardsLeft(c.id),
            waitMs: log.waitMs(c, this.def.rules.refillMinutes, now),
            clue: log.opened.has(c.id) ? (c.clue ?? null) : null,
        }));
    }

    /** Guardias que faltan. Si la guardia aún no ha salido, los que saldrían. */
    guardsLeft(chestId: string): number {
        const camp = this.camps.find((k) => k.chest.id === chestId);
        if (!camp) return 0;
        if (camp.out) return camp.guards.length;
        return camp.respawn > 0 ? 0 : camp.chest.guards.length;
    }

    /** Ids de los guardias vivos de un cofre. */
    guardsOf(chestId: string): readonly number[] {
        return this.camps.find((k) => k.chest.id === chestId)?.guards ?? [];
    }

    /** Clic en un cofre: ir hasta él y abrirlo. false si ahora no se puede dar la orden. */
    command(chestId: string): boolean {
        const h = this.host;
        const c = this.chests.get(chestId);
        if (!c || !h.player.alive || h.character.spectral.active || h.player.flight) return false;
        h.stopOther();
        h.player.attackTarget = null;
        h.player.pickupTarget = null;
        h.player.casting = null;
        this.target = chestId;
        if (dist(h.player.pos, c) > this.def.rules.openRange) h.walkTo(c);
        return true;
    }

    stop(): void {
        this.target = null;
    }

    tick(dt: number): void {
        for (const k of this.camps) this.tickCamp(k, dt);
        this.look -= dt;
        if (this.look <= 0) {
            this.look = LOOK_SECONDS;
            this.discover();
        }
        this.tickTarget();
    }

    /** El mundo siguió sin el jugador (`World.elapseAway`): sólo corren los relojes. */
    elapse(dt: number): void {
        for (const k of this.camps) k.respawn = Math.max(0, k.respawn - dt);
    }

    private tickCamp(k: Camp, dt: number): void {
        const h = this.host;
        const r = this.def.rules;
        const d2 = distSq(h.player.pos, k.chest);
        if (!k.out) {
            if (k.respawn > 0) {
                if (d2 > r.calmRadius ** 2) k.respawn = Math.max(0, k.respawn - dt);
                return;
            }
            if (d2 > r.wakeRadius ** 2 || !h.active(k.chest)) return;
            const n = k.chest.guards.length;
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2;
                const at = h.settle({
                    x: k.chest.x + Math.cos(a) * r.guardRadius,
                    y: k.chest.y + Math.sin(a) * r.guardRadius,
                });
                if (at) k.guards.push(h.spawn(k.chest.guards[i]!, at, k.zone));
            }
            k.out = k.guards.length > 0;
            return;
        }
        k.guards = k.guards.filter((id) => h.alive(id));
        if (k.guards.length === 0) {
            k.out = false;
            k.respawn = r.respawnSeconds;
            h.pushEvent({ type: 'siteCleared', chestId: k.chest.id });
            if (h.character.sites.waitMs(k.chest, r.refillMinutes, h.now()) === 0)
                h.character.emit({ type: 'message', text: `${k.chest.name}: ya se puede abrir` });
            return;
        }
        // Se descargó esa parte del mapa: se van aunque estuvieran peleando (allí ya no se mueven).
        if (!h.active(k.chest)) {
            for (const id of k.guards) h.despawn(id);
            k.guards = [];
            k.out = false;
            return;
        }
        // Se cuidan entre ellos: con uno peleando, pelean todos.
        if (k.guards.some((id) => h.engaged(id))) for (const id of k.guards) h.wake(id);
    }

    private discover(): void {
        const h = this.host;
        for (const s of this.def.sites) {
            if (h.character.sites.seen.has(s.id) || distSq(h.player.pos, s) > s.radius ** 2) continue;
            h.character.sites.seen.add(s.id);
            h.character.emit({ type: 'message', text: `Descubres: ${s.name}` });
            h.pushEvent({ type: 'siteFound', siteId: s.id });
        }
    }

    private tickTarget(): void {
        const h = this.host;
        const c = this.target === null ? undefined : this.chests.get(this.target);
        if (!c) return;
        const p = h.player;
        if (!p.alive || p.attackTarget !== null || p.casting) {
            this.target = null;
            return;
        }
        if (dist(p.pos, c) > this.def.rules.openRange) {
            if (p.path.length === 0) this.target = null;
            return;
        }
        this.target = null;
        p.path = [];
        p.moveTarget = null;
        this.open(c);
    }

    private open(c: SiteChestDef): void {
        const h = this.host;
        const say = (text: string): void => h.character.emit({ type: 'message', text });
        const wait = h.character.sites.waitMs(c, this.def.rules.refillMinutes, h.now());
        if (wait > 0) {
            say(
                wait === Infinity
                    ? `${c.name}: ya está vacío`
                    : `${c.name}: se llena en ${Math.ceil(wait / 60_000)} min`,
            );
            return;
        }
        const camp = this.camps.find((k) => k.chest.id === c.id);
        if (camp && this.guardsLeft(c.id) > 0) {
            for (const id of camp.guards) h.wake(id);
            say(`${c.name}: primero derrota a su guardia`);
            return;
        }
        const base = h.content.lootTables[c.table];
        if (!base) return;
        h.character.sites.opened.set(c.id, h.now());
        const table = { ...base, rolls: c.rolls, chance: 1, gold: { ...base.gold, chance: 1 } };
        const drop = rollLoot(h.rng, h.content, table, h.character.stats.get('discovery'));
        if (drop.gold > 0) h.dropLoot(c, null, Math.round(drop.gold * c.goldFactor));
        for (const it of drop.items) h.dropLoot(c, it.itemId, it.quantity);
        h.pushEvent({ type: 'siteChest', chestId: c.id });
        if (c.text) say(c.text);
        if (c.clue) say(c.clue);
    }
}

/** El sitio de un cofre. */
export function siteOfChest(def: SitesDef, chestId: string): SiteDef | null {
    return def.sites.find((s) => s.chests.some((c) => c.id === chestId)) ?? null;
}
