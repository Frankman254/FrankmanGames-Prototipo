// Protocolo binario propio del servidor local (PROPUESTA). Little-endian; el primer byte es el
// tipo: cliente → servidor por debajo de 0x80, servidor → cliente desde 0x80. Las posiciones
// viajan en centímetros con signo (3 bytes: el mapa entero cabe y la parcela tiene coordenadas
// negativas a un lado), el rumbo en 256 pasos y la vida como fracción de 0 a 255.
import { Reader, Writer } from './wire';

export const PROTOCOL_VERSION = 2;

export const MSG = {
    hello: 0x01,
    move: 0x02,
    attack: 0x03,
    cast: 0x04,
    party: 0x05,
    welcome: 0x81,
    snapshot: 0x82,
    reject: 0x83,
    about: 0x84,
    self: 0x85,
    happen: 0x86,
    refuse: 0x87,
} as const;

export const KIND = { avatar: 1, enemy: 2, pet: 3, loot: 4, missile: 5 } as const;

/** Motivos por los que se rechaza una orden. */
export const REJECT = { rate: 1, invalid: 2, blocked: 3 } as const;

/** Motivos por los que no se entra. */
export const REFUSE = { version: 1, full: 2, invalid: 3 } as const;

/** Bits de `EntityState.flags`. */
export const FLAG = { alive: 1, moving: 2, casting: 4, telegraph: 8, fighting: 16 } as const;

const NAME_BYTES = 32;
const ID_BYTES = 64;
/** «Sin objetivo»: los ids del mundo empiezan en 1. */
const NONE = 0;

export type ClientMsg =
    | { type: 'hello'; version: number; name: string; classId: string; party: string }
    /** `seq`: número de orden del cliente; el servidor devuelve la última aplicada en `ackSeq`. */
    | { type: 'move'; seq: number; x: number; y: number }
    | { type: 'attack'; seq: number; targetId: number }
    | { type: 'cast'; seq: number; spellId: string; targetId: number | null; x: number; y: number }
    | { type: 'party'; seq: number; party: string };

/** Lo que cambia de una entidad a cada momento. */
export interface EntityState {
    id: number;
    kind: number;
    /** Centímetros. */
    x: number;
    y: number;
    /** 0–255 = 0–2π. */
    facing: number;
    flags: number;
    /** 0–255 = vacía–llena. */
    health: number;
}

/** Lo que se dice una sola vez de una entidad al verla: qué es y cómo se llama. */
export interface EntityAbout {
    id: number;
    kind: number;
    level: number;
    /** Clase, arquetipo, mascota u objeto. */
    model: string;
    /** Nombre del jugador; vacío en lo demás. */
    name: string;
}

export interface SelfState {
    health: number;
    maxHealth: number;
    resource: number;
    maxResource: number;
    level: number;
    xp: number;
    gold: number;
}

/** Sucesos que ve el cliente. `a` es quien lo hace y `b` a quien le pasa (0 = nadie). */
export const HAPPEN = {
    damage: 1,
    crit: 2,
    heal: 3,
    death: 4,
    cast: 5,
    xp: 6,
    levelUp: 7,
    loot: 8,
    revive: 9,
} as const;

export interface Happening {
    what: number;
    a: number;
    b: number;
    amount: number;
    /** Hechizo del que viene, o vacío. */
    ability: string;
}

export type ServerMsg =
    | { type: 'welcome'; version: number; entityId: number; tickHz: number; snapshotHz: number; mapId: number }
    | {
          type: 'snapshot';
          tick: number;
          /** Última orden del cliente ya aplicada (para la reconciliación). */
          ackSeq: number;
          /** Entidades nuevas o cambiadas desde la última instantánea a este cliente. */
          entities: EntityState[];
          /** Entidades que salieron del área de interés o desaparecieron. */
          removed: number[];
      }
    | { type: 'reject'; seq: number; reason: number }
    | { type: 'about'; list: EntityAbout[] }
    | ({ type: 'self' } & SelfState)
    | { type: 'happen'; list: Happening[] }
    | { type: 'refuse'; reason: number };

export function quantizePos(m: number): number {
    return Math.max(-0x800000, Math.min(0x7fffff, Math.round(m * 100)));
}

export function quantizeFacing(rad: number): number {
    const turns = rad / (2 * Math.PI);
    return Math.round((turns - Math.floor(turns)) * 256) & 0xff;
}

/** Vida como 0–255; un vivo nunca viaja como 0. */
export function quantizeHealth(health: number, max: number): number {
    if (health <= 0 || max <= 0) return 0;
    return Math.max(1, Math.min(255, Math.round((health / max) * 255)));
}

export function encodeClient(m: ClientMsg): Uint8Array {
    const w = new Writer().u8(MSG[m.type]);
    if (m.type === 'hello')
        return w.u16(m.version).str(m.name, NAME_BYTES).str(m.classId, ID_BYTES).str(m.party, NAME_BYTES).done();
    w.u32(m.seq);
    if (m.type === 'move') w.f32(m.x).f32(m.y);
    else if (m.type === 'attack') w.u32(m.targetId);
    else if (m.type === 'party') w.str(m.party, NAME_BYTES);
    else w.str(m.spellId, ID_BYTES).u32(m.targetId ?? NONE).f32(m.x).f32(m.y);
    return w.done();
}

/** Devuelve null si el mensaje está mal formado (el servidor no se fía del cliente). */
export function decodeClient(b: Uint8Array): ClientMsg | null {
    const r = new Reader(b);
    const m = readClient(r);
    return m && r.clean ? m : null;
}

function readClient(r: Reader): ClientMsg | null {
    switch (r.u8()) {
        case MSG.hello:
            return {
                type: 'hello',
                version: r.u16(),
                name: r.str(NAME_BYTES),
                classId: r.str(ID_BYTES),
                party: r.str(NAME_BYTES),
            };
        case MSG.move:
            return { type: 'move', seq: r.u32(), x: r.f32(), y: r.f32() };
        case MSG.attack:
            return { type: 'attack', seq: r.u32(), targetId: r.u32() };
        case MSG.cast:
            return {
                type: 'cast',
                seq: r.u32(),
                spellId: r.str(ID_BYTES),
                targetId: r.u32() || null,
                x: r.f32(),
                y: r.f32(),
            };
        case MSG.party:
            return { type: 'party', seq: r.u32(), party: r.str(NAME_BYTES) };
        default:
            return null;
    }
}

export function encodeServer(m: ServerMsg): Uint8Array {
    const w = new Writer().u8(MSG[m.type]);
    switch (m.type) {
        case 'welcome':
            w.u16(m.version).u32(m.entityId).u8(m.tickHz).u8(m.snapshotHz).u16(m.mapId);
            break;
        case 'reject':
            w.u32(m.seq).u8(m.reason);
            break;
        case 'refuse':
            w.u8(m.reason);
            break;
        case 'self':
            w.u32(m.health).u32(m.maxHealth).u32(m.resource).u32(m.maxResource).u16(m.level).u32(m.xp).u32(m.gold);
            break;
        case 'about':
            w.u16(m.list.length);
            for (const e of m.list) w.u32(e.id).u8(e.kind).u16(e.level).str(e.model, ID_BYTES).str(e.name, NAME_BYTES);
            break;
        case 'happen':
            w.u16(m.list.length);
            for (const h of m.list) w.u8(h.what).u32(h.a).u32(h.b).u32(h.amount).str(h.ability, ID_BYTES);
            break;
        case 'snapshot':
            w.u32(m.tick).u32(m.ackSeq).u16(m.entities.length);
            for (const e of m.entities) w.u32(e.id).u8(e.kind).i24(e.x).i24(e.y).u8(e.facing).u8(e.flags).u8(e.health);
            w.u16(m.removed.length);
            for (const id of m.removed) w.u32(id);
    }
    return w.done();
}

const times = <T>(n: number, read: () => T): T[] => Array.from({ length: n }, read);

export function decodeServer(b: Uint8Array): ServerMsg {
    const r = new Reader(b);
    const m = readServer(r);
    if (!m || !r.clean) throw new Error(`Mensaje de servidor mal formado: ${b[0]}`);
    return m;
}

function readServer(r: Reader): ServerMsg | null {
    switch (r.u8()) {
        case MSG.welcome:
            return {
                type: 'welcome',
                version: r.u16(),
                entityId: r.u32(),
                tickHz: r.u8(),
                snapshotHz: r.u8(),
                mapId: r.u16(),
            };
        case MSG.reject:
            return { type: 'reject', seq: r.u32(), reason: r.u8() };
        case MSG.refuse:
            return { type: 'refuse', reason: r.u8() };
        case MSG.self:
            return {
                type: 'self',
                health: r.u32(),
                maxHealth: r.u32(),
                resource: r.u32(),
                maxResource: r.u32(),
                level: r.u16(),
                xp: r.u32(),
                gold: r.u32(),
            };
        case MSG.about:
            return {
                type: 'about',
                list: times(r.u16(), () => ({
                    id: r.u32(),
                    kind: r.u8(),
                    level: r.u16(),
                    model: r.str(ID_BYTES),
                    name: r.str(NAME_BYTES),
                })),
            };
        case MSG.happen:
            return {
                type: 'happen',
                list: times(r.u16(), () => ({
                    what: r.u8(),
                    a: r.u32(),
                    b: r.u32(),
                    amount: r.u32(),
                    ability: r.str(ID_BYTES),
                })),
            };
        case MSG.snapshot:
            return {
                type: 'snapshot',
                tick: r.u32(),
                ackSeq: r.u32(),
                entities: times(r.u16(), () => ({
                    id: r.u32(),
                    kind: r.u8(),
                    x: r.i24(),
                    y: r.i24(),
                    facing: r.u8(),
                    flags: r.u8(),
                    health: r.u8(),
                })),
                removed: times(r.u16(), () => r.u32()),
            };
        default:
            return null;
    }
}

/**
 * Bytes que añade el marco WebSocket (RFC 6455) a un mensaje binario de
 * `len` bytes. Los mensajes del cliente van enmascarados (+4).
 */
export function wsFrameOverhead(len: number, fromClient: boolean): number {
    const header = len < 126 ? 2 : len < 65536 ? 4 : 10;
    return header + (fromClient ? 4 : 0);
}
