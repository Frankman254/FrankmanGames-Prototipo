// Cifras del servidor local (`data/servidor.json`, PROPUESTA).
import raw from '../data/servidor.json';
import type { FightMode } from '../src/sim/fights';

export interface ServerConfig {
    tickHz: number;
    snapshotHz: number;
    interestRadius: number;
    map: { comfortPlayers: number; maxPlayers: number; maxCopies: number; emptySeconds: number };
    fights: { mode: FightMode; shareRadius: number; leaveRadius: number };
    party: { max: number };
    respawnSeconds: number;
    limits: { ordersPerSecond: number; burst: number; moveMeters: number; badMessages: number };
}

export function loadServerConfig(): ServerConfig {
    const c = raw as unknown as ServerConfig;
    if (c.fights.mode !== 'bubble' && c.fights.mode !== 'open') throw new Error('servidor.json: fights.mode inválido');
    if (!(c.map.comfortPlayers >= 1 && c.map.maxPlayers >= c.map.comfortPlayers))
        throw new Error('servidor.json: hace falta 1 <= comfortPlayers <= maxPlayers');
    if (c.tickHz % c.snapshotHz !== 0) throw new Error('servidor.json: snapshotHz tiene que dividir a tickHz');
    return structuredClone(c);
}
