import { describe, expect, it } from 'vitest';
import {
    decodeClient,
    decodeServer,
    encodeClient,
    encodeServer,
    HAPPEN,
    PROTOCOL_VERSION,
    quantizeFacing,
    quantizeHealth,
    quantizePos,
    type ClientMsg,
    type ServerMsg,
} from '../../server/protocol';

describe('protocolo binario', () => {
    it('ida y vuelta de cada mensaje del cliente', () => {
        const list: ClientMsg[] = [
            { type: 'hello', version: PROTOCOL_VERSION, name: 'Ñandú', classId: 'ember_vanguard', party: '' },
            { type: 'move', seq: 7, x: -12.5, y: 40.25 },
            { type: 'attack', seq: 8, targetId: 1_000_012 },
            { type: 'cast', seq: 9, spellId: 'x_y', targetId: null, x: 1, y: 2 },
            { type: 'cast', seq: 10, spellId: 'x_y', targetId: 44, x: 1, y: 2 },
            { type: 'party', seq: 11, party: 'los míos' },
        ];
        for (const m of list) expect(decodeClient(encodeClient(m))).toEqual(m);
        expect(encodeClient(list[1]!).length).toBe(13);
    });

    it('ida y vuelta de cada mensaje del servidor; 14 bytes por entidad', () => {
        const snap: ServerMsg = {
            type: 'snapshot',
            tick: 1234,
            ackSeq: 9,
            entities: [
                { id: 1_000_000, kind: 1, x: -358_400, y: 256_000, facing: 64, flags: 3, health: 255 },
                { id: 5, kind: 2, x: 0, y: -1, facing: 255, flags: 1, health: 1 },
            ],
            removed: [42],
        };
        expect(encodeServer(snap).length).toBe(13 + 2 * 14 + 4);
        const list: ServerMsg[] = [
            snap,
            { type: 'welcome', version: 2, entityId: 3, tickHz: 60, snapshotHz: 20, mapId: 2 },
            { type: 'reject', seq: 4, reason: 1 },
            { type: 'refuse', reason: 2 },
            { type: 'about', list: [{ id: 1, kind: 1, level: 12, model: 'storm_weaver', name: 'Ana' }] },
            { type: 'self', health: 1, maxHealth: 2, resource: 3, maxResource: 4, level: 5, xp: 6, gold: 7 },
            { type: 'happen', list: [{ what: HAPPEN.damage, a: 1, b: 2, amount: 30, ability: 'golpe' }] },
        ];
        for (const m of list) expect(decodeServer(encodeServer(m))).toEqual(m);
    });

    it('un mensaje mucho más largo que el búfer inicial llega entero', () => {
        const list = Array.from({ length: 300 }, (_, i) => ({ id: i, kind: 1, level: i, model: 'm'.repeat(i % 60), name: 'ñ' }));
        expect(decodeServer(encodeServer({ type: 'about', list }))).toEqual({ type: 'about', list });
        const entities = Array.from({ length: 300 }, (_, i) => ({ id: i, kind: 2, x: -i - 1, y: i * 9, facing: 1, flags: 1, health: 9 }));
        const snap: ServerMsg = { type: 'snapshot', tick: 1, ackSeq: 1, entities, removed: [1, 2, 3] };
        expect(decodeServer(encodeServer(snap))).toEqual(snap);
    });

    it('rechaza sin lanzar lo vacío, cortado, con sobra, desconocido o no finito', () => {
        const move = encodeClient({ type: 'move', seq: 1, x: 1, y: 1 });
        const hello = encodeClient({ type: 'hello', version: 2, name: 'Ana', classId: 'c', party: '' });
        for (let n = 0; n < move.length; n++) expect(decodeClient(move.slice(0, n))).toBeNull();
        for (let n = 0; n < hello.length; n++) expect(decodeClient(hello.slice(0, n))).toBeNull();
        expect(decodeClient(new Uint8Array([...move, 0]))).toBeNull();
        expect(decodeClient(new Uint8Array([0x7f]))).toBeNull();
        expect(decodeClient(encodeClient({ type: 'move', seq: 1, x: Number.NaN, y: 1 }))).toBeNull();
        // Un texto que dice ser más largo de lo permitido.
        expect(decodeClient(new Uint8Array([0x01, 2, 0, 255, ...new Array(255).fill(65), 0, 0]))).toBeNull();
    });

    it('un nombre demasiado largo se corta sin partir una letra', () => {
        const m = decodeClient(encodeClient({ type: 'hello', version: 2, name: 'ñ'.repeat(40), classId: 'c', party: '' }));
        expect(m?.type === 'hello' && m.name).toBe('ñ'.repeat(16));
    });

    it('cuantiza rumbo, posición y vida', () => {
        expect(quantizeFacing(0)).toBe(0);
        expect(quantizeFacing(Math.PI)).toBe(128);
        expect(quantizeFacing(-Math.PI / 2)).toBe(192);
        expect(quantizePos(-3584)).toBe(-358_400);
        expect(quantizeHealth(0.01, 5000)).toBe(1);
        expect(quantizeHealth(0, 5000)).toBe(0);
        expect(quantizeHealth(9000, 5000)).toBe(255);
    });
});
