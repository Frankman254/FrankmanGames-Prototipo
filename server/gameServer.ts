// Servidor autoritativo local (PROPUESTA; creador, 2026-12-24: «servidor local con varios jugadores
// en el mismo mundo»). El cliente solo pide; aquí se comprueba, se simula con el mismo `World` del
// juego y se manda a cada uno lo que tiene cerca. No hay cuentas ni guardado: al salir, el
// personaje se pierde.
import { Character } from '../src/rpg/character';
import { Pet } from '../src/rpg/pets';
import type { GameEvent } from '../src/sim/events';
import { Rng } from '../src/core/rng';
import { distSq, type Vec2 } from '../src/core/vec2';
import type { ServerConfig } from './config';
import { MapDirectory, type Land, type MapCopy } from './maps';
import {
    decodeClient,
    encodeServer,
    FLAG,
    HAPPEN,
    KIND,
    PROTOCOL_VERSION,
    quantizeFacing,
    quantizeHealth,
    quantizePos,
    REFUSE,
    REJECT,
    type ClientMsg,
    type EntityAbout,
    type EntityState,
    type Happening,
    type SelfState,
    type ServerMsg,
} from './protocol';
import type { Connection } from './transport';

interface Client {
    id: number;
    name: string;
    party: string | null;
    conn: Connection;
    map: MapCopy;
    character: Character;
    ackSeq: number;
    tokens: number;
    /** Lo último que se le envió de cada entidad visible. */
    known: Map<number, EntityState>;
    self: SelfState | null;
    /** Sucesos por enviar en la próxima instantánea. */
    news: Happening[];
    rejected: number;
    badInRow: number;
    /** Segundos para volver; null si está vivo. */
    respawnIn: number | null;
}

interface Seen {
    pos: Vec2;
    state: EntityState;
    about: () => EntityAbout;
    /** Solo este jugador lo ve (su botín). */
    only?: number;
}

const same = (a: EntityState, b: EntityState): boolean =>
    a.x === b.x && a.y === b.y && a.facing === b.facing && a.flags === b.flags && a.health === b.health;

export class GameServer {
    readonly maps: MapDirectory;
    private readonly clients = new Set<Client>();
    private readonly rng: Rng;
    private ticks = 0;

    constructor(
        readonly config: ServerConfig,
        makeLand: () => Land,
        seed = 1,
    ) {
        this.rng = new Rng(seed);
        this.maps = new MapDirectory(config, makeLand, seed);
    }

    get clientCount(): number {
        return this.clients.size;
    }

    /** Acepta una conexión: espera el saludo y mete a su personaje en una copia del mapa. */
    accept(conn: Connection): void {
        let c: Client | null = null;
        conn.onMessage((bytes) => {
            const msg = decodeClient(bytes);
            if (!c) {
                if (!msg || msg.type !== 'hello') return conn.close();
                const r = this.enter(conn, msg);
                if (typeof r !== 'number') return void (c = r);
                this.send(conn, { type: 'refuse', reason: r });
                return conn.close();
            }
            if (!this.clients.has(c)) return;
            if (msg && msg.type !== 'hello') {
                c.badInRow = 0;
                return this.order(c, msg);
            }
            c.rejected++;
            if (++c.badInRow >= this.config.limits.badMessages) conn.close();
        });
        conn.onClose(() => {
            if (!c || !this.clients.delete(c)) return;
            c.map.world.leavePlayer(c.id);
        });
    }

    private send(conn: Connection, m: ServerMsg): void {
        conn.send(encodeServer(m));
    }

    private enter(conn: Connection, m: Extract<ClientMsg, { type: 'hello' }>): Client | number {
        if (m.version !== PROTOCOL_VERSION) return REFUSE.version;
        const content = this.maps.copies[0]!.world.content;
        const name = m.name.trim();
        if (!name || !Object.hasOwn(content.classes, m.classId)) return REFUSE.invalid;
        const party = m.party.trim() || null;
        const mates = party ? [...this.clients].filter((x) => x.party === party) : [];
        if (mates.length >= this.config.party.max) return REFUSE.full;
        const map = this.maps.place(mates[0]?.map ?? null);
        if (!map) return REFUSE.full;
        const character = Character.create(content, m.classId, name, this.rng);
        // Sin pantalla de mochila todavía: entra con lo de su clase puesto (PROPUESTA).
        for (const inst of [...character.inventory.slots])
            if (inst && content.items[inst.itemId]?.slot) character.equip(inst.uid);
        character.restore();
        const id = map.join(character, party);
        if (id === null) return REFUSE.full;
        const c: Client = {
            id,
            name,
            party,
            conn,
            map,
            character,
            ackSeq: 0,
            tokens: this.config.limits.burst,
            known: new Map(),
            self: null,
            news: [],
            rejected: 0,
            badInRow: 0,
            respawnIn: null,
        };
        this.clients.add(c);
        const { tickHz, snapshotHz } = this.config;
        this.send(conn, { type: 'welcome', version: PROTOCOL_VERSION, entityId: id, tickHz, snapshotHz, mapId: map.id });
        return c;
    }

    // ─── Órdenes ───────────────────────────────────────────────────────────────

    private order(c: Client, m: Exclude<ClientMsg, { type: 'hello' }>): void {
        const reason = this.apply(c, m);
        if (reason === null) return;
        c.rejected++;
        this.send(c.conn, { type: 'reject', seq: m.seq, reason });
    }

    /** Aplica la orden o dice por qué no. El cliente no decide nada: ni daño, ni posición, ni premio. */
    private apply(c: Client, m: Exclude<ClientMsg, { type: 'hello' }>): number | null {
        if (m.seq <= c.ackSeq) return REJECT.invalid;
        if (c.tokens < 1) return REJECT.rate;
        c.tokens -= 1;
        const w = c.map.world;
        const p = w.participant(c.id)!.player;
        if (m.type === 'party') {
            const party = m.party.trim() || null;
            if (party) {
                const mates = [...this.clients].filter((x) => x !== c && x.party === party);
                if (mates.length >= this.config.party.max) return REJECT.blocked;
            }
            c.ackSeq = m.seq;
            c.party = party;
            w.setParty(c.id, party);
            return null;
        }
        if (!p.alive) return REJECT.blocked;
        if (m.type === 'attack') {
            // Solo se ataca lo que se ve, y no lo que es de la pelea de otros.
            if (c.known.get(m.targetId)?.kind !== KIND.enemy) return REJECT.invalid;
            if (!w.sharedPlay!.fights.allowed(c.id, m.targetId)) return REJECT.blocked;
            c.ackSeq = m.seq;
            w.as(c.id, () => w.commandAttack(m.targetId));
            return null;
        }
        const at = { x: m.x, y: m.y };
        if (distSq(at, p.pos) > this.config.limits.moveMeters ** 2) return REJECT.invalid;
        if (m.type === 'cast') {
            if (c.character.spellbook.rank(m.spellId) <= 0) return REJECT.invalid;
            if (m.targetId !== null && !c.known.has(m.targetId)) return REJECT.invalid;
            c.ackSeq = m.seq;
            const block = w.as(c.id, () => w.commandCast(m.spellId, { point: at, targetId: m.targetId }));
            return block === null || (block as string) === 'queued' ? null : REJECT.blocked;
        }
        const z = w.data.zone;
        const ox = z.originX ?? 0;
        const oy = z.originY ?? 0;
        if (at.x < ox || at.y < oy || at.x > ox + z.width || at.y > oy + z.depth) return REJECT.invalid;
        c.ackSeq = m.seq;
        w.as(c.id, () => {
            p.attackTarget = null;
            w.commandMove(at);
        });
        return null;
    }

    // ─── Paso ──────────────────────────────────────────────────────────────────

    step(): void {
        const dt = 1 / this.config.tickHz;
        const { ordersPerSecond, burst } = this.config.limits;
        for (const c of this.clients) {
            c.tokens = Math.min(burst, c.tokens + ordersPerSecond * dt);
            if (c.respawnIn !== null && (c.respawnIn -= dt) <= 0) {
                const w = c.map.world;
                w.revivePlayer(c.id, c.map.arrival(w.participant(c.id)!.player.pos));
                c.respawnIn = null;
                this.tell(c.map, { what: HAPPEN.revive, a: c.id, b: c.id, amount: 0, ability: '' }, false);
            }
        }
        this.maps.step(dt);
        for (const map of this.maps.copies)
            for (const e of map.world.drainEvents()) this.onEvent(map, e);
        if (++this.ticks % (this.config.tickHz / this.config.snapshotHz) === 0) this.broadcast();
    }

    /** Traduce un suceso del mundo a lo que ve la gente. Lo que no está aquí no sale del servidor. */
    private onEvent(map: MapCopy, e: GameEvent): void {
        const actor = e.actor ?? 0;
        const say = (what: number, a: number, b: number, amount = 0, ability = '', onlyOwner = false): void =>
            this.tell(map, { what, a, b, amount: Math.max(0, Math.round(amount)), ability }, onlyOwner);
        switch (e.type) {
            case 'damage':
                return say(e.crit ? HAPPEN.crit : HAPPEN.damage, e.sourceId, e.targetId, e.amount, e.ability ?? '');
            case 'heal':
                if (e.source !== 'regen') say(HAPPEN.heal, actor, e.targetId, e.amount, e.source);
                return;
            case 'enemyDeath':
                return say(HAPPEN.death, actor, e.enemyId);
            case 'playerDeath': {
                for (const c of this.clients)
                    if (c.map === map && c.id === actor) c.respawnIn = this.config.respawnSeconds;
                return say(HAPPEN.death, 0, actor);
            }
            case 'cast':
                return say(HAPPEN.cast, actor, e.targetId ?? 0, 0, e.ability);
            case 'xp':
                return say(HAPPEN.xp, actor, actor, e.amount, '', true);
            case 'levelUp':
                return say(HAPPEN.levelUp, actor, actor, e.level);
            case 'lootPickup':
                return say(HAPPEN.loot, actor, actor, 0, '', true);
        }
    }

    private tell(map: MapCopy, h: Happening, onlyOwner: boolean): void {
        for (const c of this.clients) {
            if (c.map !== map) continue;
            if (onlyOwner ? c.id === h.a : c.id === h.a || c.id === h.b || c.known.has(h.a) || c.known.has(h.b))
                c.news.push(h);
        }
    }

    // ─── Instantáneas ──────────────────────────────────────────────────────────

    /** Todo lo que se puede ver en una copia, ya cuantizado. */
    private visible(map: MapCopy): Seen[] {
        const w = map.world;
        const fights = w.sharedPlay!.fights;
        const out: Seen[] = [];
        const add = (
            kind: number,
            id: number,
            pos: Vec2,
            facing: number,
            flags: number,
            health: number,
            about: () => Omit<EntityAbout, 'id' | 'kind'>,
            only?: number,
        ): void => {
            const state = { id, kind, x: quantizePos(pos.x), y: quantizePos(pos.y), facing: quantizeFacing(facing), flags, health };
            out.push({ pos, state, about: () => ({ id, kind, ...about() }), ...(only === undefined ? {} : { only }) });
        };
        for (const id of w.participantIds()) {
            const { player: p, character: ch } = w.participant(id)!;
            add(
                KIND.avatar,
                id,
                p.pos,
                p.facing,
                (p.alive ? FLAG.alive : 0) |
                    (p.path.length > 0 ? FLAG.moving : 0) |
                    (p.casting ? FLAG.casting : 0) |
                    (fights.fightOfPlayer(id) ? FLAG.fighting : 0),
                quantizeHealth(ch.health, ch.maxHealth),
                () => ({ level: ch.level, model: ch.classDef.id, name: ch.name }),
            );
        }
        for (const e of w.enemies.list) {
            if (e.state === 'dead' || e.hidden) continue;
            add(
                KIND.enemy,
                e.id,
                e.pos,
                e.facing,
                FLAG.alive |
                    (e.path.length > 0 ? FLAG.moving : 0) |
                    (e.telegraph ? FLAG.telegraph : 0) |
                    (fights.fightOfEnemy(e.id) ? FLAG.fighting : 0),
                quantizeHealth(e.health, w.enemyActor(e).maxHealth),
                () => ({ level: e.level ?? 1, model: e.def.id, name: '' }),
            );
        }
        for (const pet of w.pets as readonly Pet[])
            add(KIND.pet, pet.id, pet.pos, pet.facing, FLAG.alive, quantizeHealth(pet.health, pet.maxHealth), () => ({
                level: pet.level,
                model: pet.def.id,
                name: '',
            }));
        for (const l of w.loot)
            add(KIND.loot, l.id, l.pos, 0, 0, 0, () => ({ level: 0, model: l.item?.itemId ?? 'gold', name: '' }), l.ownerId);
        for (const m of w.missiles) add(KIND.missile, m.id, m.pos, 0, FLAG.moving, 0, () => ({ level: 0, model: '', name: '' }));
        return out;
    }

    /** Instantánea por cliente: solo lo nuevo o cambiado dentro de su área de interés. */
    private broadcast(): void {
        const r2 = this.config.interestRadius ** 2;
        for (const map of this.maps.copies) {
            const here = [...this.clients].filter((c) => c.map === map);
            if (here.length === 0) continue;
            const all = this.visible(map);
            for (const c of here) {
                const me = map.world.participant(c.id)!.player.pos;
                const entities: EntityState[] = [];
                const fresh: EntityAbout[] = [];
                const seen = new Set<number>();
                for (const v of all) {
                    const { state } = v;
                    if (v.only !== undefined && v.only !== c.id) continue;
                    if (state.id !== c.id && distSq(v.pos, me) > r2) continue;
                    seen.add(state.id);
                    const prev = c.known.get(state.id);
                    if (prev && same(prev, state)) continue;
                    if (!prev) fresh.push(v.about());
                    entities.push(state);
                    c.known.set(state.id, state);
                }
                const removed = [...c.known.keys()].filter((id) => !seen.has(id));
                for (const id of removed) c.known.delete(id);
                if (fresh.length > 0) this.send(c.conn, { type: 'about', list: fresh });
                // El transporte es fiable y ordenado: el delta contra lo último enviado basta.
                this.send(c.conn, { type: 'snapshot', tick: map.world.tickCount, ackSeq: c.ackSeq, entities, removed });
                if (c.news.length > 0) this.send(c.conn, { type: 'happen', list: c.news.splice(0) });
                this.sendSelf(c);
            }
        }
    }

    private sendSelf(c: Client): void {
        const ch = c.character;
        const s: SelfState = {
            health: Math.ceil(ch.health),
            maxHealth: Math.round(ch.maxHealth),
            resource: Math.floor(ch.resource),
            maxResource: Math.round(ch.maxResource),
            level: ch.level,
            xp: Math.floor(ch.xp),
            gold: Math.floor(ch.gold),
        };
        if (c.self && (Object.keys(s) as (keyof SelfState)[]).every((k) => c.self![k] === s[k])) return;
        c.self = s;
        this.send(c.conn, { type: 'self', ...s });
    }

    // ─── Para pruebas y medidas ────────────────────────────────────────────────

    /** Copia y personaje de un cliente por su nombre. */
    find(name: string): { id: number; map: MapCopy; character: Character; rejected: number } | null {
        for (const c of this.clients)
            if (c.name === name) return { id: c.id, map: c.map, character: c.character, rejected: c.rejected };
        return null;
    }
}
