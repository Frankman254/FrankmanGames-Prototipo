// Cliente simulado: no sabe nada del `World`, solo lo que le llega por la red. Pasea y pelea con
// lo que ve, como haría un jugador con el juego conectado.
import type { RpgContent } from '../src/rpg/content';
import { Rng } from '../src/core/rng';
import {
    decodeServer,
    encodeClient,
    FLAG,
    HAPPEN,
    KIND,
    PROTOCOL_VERSION,
    type ClientMsg,
    type EntityAbout,
    type EntityState,
    type SelfState,
} from './protocol';
import type { Connection } from './transport';

export interface BotOptions {
    name: string;
    classId: string;
    party?: string;
    seed: number;
    /** Hechizos que lanza cuando pelea. */
    spells?: readonly string[];
    /** Segundos entre decisiones. */
    thinkEvery?: number;
    /** Si es falso, solo pasea. */
    fights?: boolean;
}

export class Bot {
    entityId: number | null = null;
    mapId: number | null = null;
    /** Motivo por el que no lo dejaron entrar. */
    refused: number | null = null;
    readonly entities = new Map<number, EntityState>();
    readonly about = new Map<number, EntityAbout>();
    self: SelfState | null = null;
    snapshots = 0;
    rejects = 0;
    lastTick = 0;
    readonly count = { hits: 0, hurt: 0, kills: 0, deaths: 0, xp: 0, loot: 0 };
    private readonly rng: Rng;
    private seq = 0;
    private wait = 0;
    /** Enemigos que son de la pelea de otros: no insiste un rato. */
    private readonly avoid = new Map<number, number>();
    private clock = 0;
    private lastTarget = 0;
    private heading = 0;
    private from = { x: 0, y: 0 };

    constructor(
        readonly conn: Connection,
        readonly opts: BotOptions,
    ) {
        this.rng = new Rng(opts.seed);
        conn.onMessage((b) => this.receive(b));
        conn.send(
            encodeClient({
                type: 'hello',
                version: PROTOCOL_VERSION,
                name: opts.name,
                classId: opts.classId,
                party: opts.party ?? '',
            }),
        );
    }

    /** Hechizos con los que empieza una clase. */
    static kit(content: RpgContent, classId: string): readonly string[] {
        return content.classes[classId]!.startingSpells;
    }

    private receive(b: Uint8Array): void {
        const m = decodeServer(b);
        switch (m.type) {
            case 'welcome':
                this.entityId = m.entityId;
                this.mapId = m.mapId;
                return;
            case 'refuse':
                this.refused = m.reason;
                return;
            case 'reject':
                this.rejects++;
                if (this.lastTarget) this.avoid.set(this.lastTarget, this.clock + 5);
                return;
            case 'about':
                for (const e of m.list) this.about.set(e.id, e);
                return;
            case 'self':
                this.self = m;
                return;
            case 'snapshot':
                this.snapshots++;
                this.lastTick = m.tick;
                for (const e of m.entities) this.entities.set(e.id, e);
                for (const id of m.removed) {
                    this.entities.delete(id);
                    this.about.delete(id);
                }
                return;
            case 'happen':
                for (const h of m.list) {
                    const mine = h.a === this.entityId;
                    if (h.what === HAPPEN.damage || h.what === HAPPEN.crit) {
                        if (mine) this.count.hits++;
                        if (h.b === this.entityId) this.count.hurt++;
                    } else if (h.what === HAPPEN.death) {
                        if (h.b === this.entityId) this.count.deaths++;
                        else this.count.kills++;
                    } else if (h.what === HAPPEN.xp && mine) this.count.xp += h.amount;
                    else if (h.what === HAPPEN.loot && mine) this.count.loot++;
                }
        }
    }

    /** Posición propia (m), o null antes de la primera instantánea. */
    get position(): { x: number; y: number } | null {
        const e = this.entityId === null ? undefined : this.entities.get(this.entityId);
        return e ? { x: e.x / 100, y: e.y / 100 } : null;
    }

    /** Avanza su reloj; cada tanto da una orden. */
    update(dt: number): void {
        this.clock += dt;
        this.wait -= dt;
        const me = this.position;
        if (!me || this.wait > 0) return;
        this.wait = (this.opts.thinkEvery ?? 0.4) * this.rng.range(0.8, 1.2);
        if (!(this.entities.get(this.entityId!)!.flags & FLAG.alive)) return;
        const foe = this.opts.fights === false ? null : this.nearestFoe(me);
        this.lastTarget = foe?.id ?? 0;
        if (!foe) return this.wander(me);
        const at = { x: foe.x / 100, y: foe.y / 100 };
        const spells = this.opts.spells ?? [];
        if (spells.length > 0 && Math.hypot(at.x - me.x, at.y - me.y) < 12 && this.rng.chance(0.5))
            this.send({ type: 'cast', seq: ++this.seq, spellId: spells[this.rng.int(0, spells.length - 1)]!, targetId: foe.id, ...at });
        else this.send({ type: 'attack', seq: ++this.seq, targetId: foe.id });
    }

    private nearestFoe(me: { x: number; y: number }): EntityState | null {
        let best: EntityState | null = null;
        let bd = Infinity;
        for (const e of this.entities.values()) {
            if (e.kind !== KIND.enemy || (this.avoid.get(e.id) ?? 0) > this.clock) continue;
            const d = Math.hypot(e.x / 100 - me.x, e.y / 100 - me.y);
            if (d < bd) {
                bd = d;
                best = e;
            }
        }
        return best;
    }

    private wander(me: { x: number; y: number }): void {
        // Sigue más o menos el mismo rumbo, y lo cambia si no avanza (agua, un muro).
        if (Math.hypot(me.x - this.from.x, me.y - this.from.y) < 3) this.heading = this.rng.range(0, Math.PI * 2);
        this.from = me;
        const a = this.heading + this.rng.range(-0.4, 0.4);
        const r = this.rng.range(15, 40);
        this.send({ type: 'move', seq: ++this.seq, x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r });
        this.wait += 2;
    }

    send(m: ClientMsg): void {
        this.conn.send(encodeClient(m));
    }
}
