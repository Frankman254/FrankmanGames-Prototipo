// MAPA-SITIOS-01: sitios del mundo (`data/sites.json`). Aquí sólo se valida y se tipa.
import { Reader } from './validate';

export interface SiteRules {
    /** A esta distancia de un jugador sale la guardia. */
    wakeRadius: number;
    /** Con todos los jugadores más lejos que esto corre el reloj de la guardia. */
    calmRadius: number;
    respawnSeconds: number;
    /** Minutos de reloj real hasta que el cofre con guardia se llena otra vez para el mismo personaje. */
    refillMinutes: number;
    openRange: number;
    guardRadius: number;
}

export interface SiteChestDef {
    id: string;
    name: string;
    /** Zona donde está, si no es la del sitio (un escondido puede caer en la vecina). */
    zone?: string;
    x: number;
    y: number;
    rotDeg: number;
    /** Tabla de `data/rpg/loot.json`. */
    table: string;
    rolls: number;
    goldFactor: number;
    /** Arquetipos que lo cuidan; el primero es el capitán. Vacío = sin guardia. */
    guards: string[];
    /** Se abre una sola vez por personaje y no sale en el mapa. */
    secret: boolean;
    /** Pista del cofre escondido. */
    clue?: string;
    /** Lo que se lee al abrirlo. */
    text?: string;
}

export interface SiteDef {
    id: string;
    zone: string;
    name: string;
    x: number;
    y: number;
    /** A esta distancia se descubre. */
    radius: number;
    chests: SiteChestDef[];
}

export interface SitesDef {
    rules: SiteRules;
    sites: SiteDef[];
}

export function parseSites(
    raw: unknown,
    known?: { archetypes: readonly string[]; tables: readonly string[]; zones: readonly string[] },
): SitesDef {
    const r = new Reader('sites.json');
    const o = r.obj(raw);
    const rc = r.child('rules');
    const ro = rc.obj(o['rules']);
    const rules: SiteRules = {
        wakeRadius: rc.num(ro, 'wakeRadius', { min: 1 }),
        calmRadius: rc.num(ro, 'calmRadius', { min: 1 }),
        respawnSeconds: rc.num(ro, 'respawnSeconds', { min: 1 }),
        refillMinutes: rc.num(ro, 'refillMinutes', { min: 0 }),
        openRange: rc.num(ro, 'openRange', { min: 0.5 }),
        guardRadius: rc.num(ro, 'guardRadius', { min: 0.5 }),
    };
    const ids = new Set<string>();
    const unique = (c: Reader, id: string): string => {
        if (ids.has(id)) c.fail('id', `id repetido: ${id}`);
        ids.add(id);
        return id;
    };
    const sites = r.arr(o, 'sites').map((v, i): SiteDef => {
        const c = r.child(`sites[${i}]`);
        const s = c.obj(v);
        return {
            id: unique(c, c.str(s, 'id')),
            zone: c.str(s, 'zone', known?.zones),
            name: c.str(s, 'name'),
            x: c.num(s, 'x'),
            y: c.num(s, 'y'),
            radius: c.num(s, 'radius', { min: 1 }),
            chests: c.arr(s, 'chests').map((cv, k): SiteChestDef => {
                const q = c.child(`chests[${k}]`);
                const h = q.obj(cv);
                const guards =
                    h['guards'] === undefined
                        ? []
                        : q.arr(h, 'guards').map((g) => {
                              if (typeof g !== 'string' || (known && !known.archetypes.includes(g)))
                                  return q.fail('guards', `no existe el enemigo ${String(g)}`);
                              return g;
                          });
                return {
                    id: unique(q, q.str(h, 'id')),
                    name: q.str(h, 'name'),
                    ...(h['zone'] === undefined ? {} : { zone: q.str(h, 'zone', known?.zones) }),
                    x: q.num(h, 'x'),
                    y: q.num(h, 'y'),
                    rotDeg: q.num(h, 'rotDeg', { def: 0 }),
                    table: q.str(h, 'table', known?.tables),
                    rolls: q.num(h, 'rolls', { int: true, min: 1, max: 10 }),
                    goldFactor: q.num(h, 'goldFactor', { min: 0, max: 10 }),
                    guards,
                    secret: h['secret'] === true,
                    ...(h['clue'] === undefined ? {} : { clue: q.str(h, 'clue') }),
                    ...(h['text'] === undefined ? {} : { text: q.str(h, 'text') }),
                };
            }),
        };
    });
    return { rules, sites };
}
