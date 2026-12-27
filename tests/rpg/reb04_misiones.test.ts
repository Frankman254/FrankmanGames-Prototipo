// REB-04: misiones de la rebanada 1–10. Objetivos nuevos (leave, route), misiones por clase,
// cada cadena jugada con la sesión y el reparto de XP. Los textos y cifras son PROPUESTA.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { RpgContent } from '../../src/rpg/content';
import type { QuestDef } from '../../src/rpg/contracts';
import { xpToNext } from '../../src/rpg/progression';
import { createObjective, QuestLog } from '../../src/rpg/quests';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { ZoneMap } from '../../src/sim/zones';
import { overworld } from '../fixtures/overworld';
import questsJson from '../../data/rpg/quests.json';
import stonesJson from '../../data/stones.json';

const data = loadGameData();
const rpg: RpgContent = data.rpg;
const CLASSES = ['ember_vanguard', 'storm_weaver', 'mangrove_hunter'] as const;
const MAIN = ['a1_despertar', 'a1_piedra', 'a1_cruce', 'a1_duendes', 'a1_estacas'];
const CLASS_QUEST: Record<string, string> = {
    ember_vanguard: 'c_brasa_ceniza',
    storm_weaver: 'c_hilo_suelto',
    mangrove_hunter: 'c_plumas_arena',
};
const SIDE_NEW = ['s_igu_anguila', 's_ped_chisme', 's_ped_escondite', 's_sab_luces'];

/** XP total para llegar del nivel 1 al 10. */
const XP_TO_10 = Array.from({ length: 9 }, (_, i) => xpToNext(rpg.progression, i + 1)).reduce((a, b) => a + b, 0);

function session(classId: string): { s: GameSession; h: Character; log: QuestLog } {
    const rng = new Rng(4);
    const h = Character.create(rpg, classId, 'Prueba', rng);
    const s = new GameSession(rpg, h, rng);
    return { s, h, log: s.questLog };
}

/** Cumple los objetivos en orden con las señales que mandarían el mundo y la sesión. */
function complete(log: QuestLog, h: Character, q: QuestDef): void {
    for (const o of q.objectives) {
        switch (o.type) {
            case 'kill':
                for (let i = 0; i < o.count; i++) log.signal({ type: 'kill', archetype: o.archetypes[0]! });
                break;
            case 'reach':
                log.signal({ type: 'position', x: o.x, y: o.y });
                break;
            case 'route':
                for (const p of o.points) log.signal({ type: 'position', x: p.x, y: p.y });
                break;
            case 'leave':
                if (h.inventory.count(o.itemId) < o.count) h.give(o.itemId, o.count);
                log.signal({ type: 'position', x: o.x, y: o.y });
                break;
            case 'fish':
                for (let i = 0; i < o.count; i++) {
                    const itemId = o.itemIds[0] ?? 'fish_silver_perch';
                    h.give(itemId, 1);
                    log.signal({ type: 'fish', itemId });
                }
                break;
            case 'collect': {
                const have = h.inventory.count(o.itemId);
                if (have < o.count) h.give(o.itemId, o.count - have);
                h.emit({ type: 'changed' });
                break;
            }
            case 'talk':
                log.signal({ type: 'talk', npcId: o.npcId });
                break;
        }
    }
}

/**
 * Acepta, juega y entrega. Si el nivel no llega, cuenta la XP que faltaría cazando por el camino
 * (los monstruos de las zonas) y la suma, para medir el ritmo.
 */
function play(log: QuestLog, h: Character, id: string, hunted: { xp: number }): void {
    const q = rpg.quests[id]!;
    while (h.level < q.minLevel) {
        const need = h.xpToNext - h.xp;
        hunted.xp += need;
        h.gainXp(need);
    }
    expect(log.state(id), id).toBe('available');
    expect(log.accept(id).ok, id).toBe(true);
    complete(log, h, q);
    expect(log.state(id), `${id}: ${JSON.stringify(log.view(id)!.objectives)}`).toBe('ready');
    expect(log.turnIn(id, q.turnIn).ok, id).toBe(true);
    expect(log.state(id)).toBe('completed');
}

describe('REB-04: objetivos nuevos', () => {
    it('leave cuenta al llegar con lo pedido y lo gasta; sin ello no cuenta', () => {
        const { h, log } = session('ember_vanguard');
        const id = 'a1_duendes';
        const leave = rpg.quests[id]!.objectives[1]!;
        if (leave.type !== 'leave') throw new Error('el segundo objetivo de a1_duendes es leave');
        const obj = createObjective(leave);
        expect(obj.required).toBe(1);
        // Se fuerza el estado para probar el objetivo solo.
        for (const r of ['a1_despertar', 'a1_piedra', 'q_igu_ronda', 'q_igu_satos', 'q_igu_duendes', 'q_igu_pesca', 'q_igu_marcas', 'a1_cruce'])
            log.restore({ ...log.toSave(), completed: [...log.toSave().completed, r] });
        while (h.level < 5) h.gainXp(h.xpToNext - h.xp);
        expect(log.accept(id).ok).toBe(true);
        for (let i = 0; i < 4; i++) log.signal({ type: 'kill', archetype: 'duende_tirapiedras' });
        while (h.inventory.count('minor_health_potion') > 0) {
            const it = h.inventory.slots.find((x) => x?.itemId === 'minor_health_potion')!;
            h.inventory.remove(it.uid, it.quantity);
        }
        log.signal({ type: 'position', x: leave.x, y: leave.y });
        expect(log.view(id)!.objectives[1]!.current).toBe(0);
        h.give('minor_health_potion', 3);
        log.signal({ type: 'position', x: leave.x + 20, y: leave.y });
        expect(log.view(id)!.objectives[1]!.current).toBe(0);
        log.signal({ type: 'position', x: leave.x, y: leave.y });
        expect(log.view(id)!.objectives[1]!.current).toBe(1);
        expect(h.inventory.count('minor_health_potion')).toBe(1);
        // Ya hecho: volver a pasar no gasta más.
        log.signal({ type: 'position', x: leave.x, y: leave.y });
        expect(h.inventory.count('minor_health_potion')).toBe(1);
    });

    it('route solo avanza en orden: saltarse un punto no cuenta', () => {
        const { h, log } = session('storm_weaver');
        const id = 'c_hilo_suelto';
        const route = rpg.quests[id]!.objectives[0]!;
        if (route.type !== 'route') throw new Error('el primer objetivo de c_hilo_suelto es route');
        log.restore({ ...log.toSave(), completed: ['a1_despertar'] });
        while (h.level < 5) h.gainXp(h.xpToNext - h.xp);
        expect(log.accept(id).ok).toBe(true);
        const [a, b, c] = route.points;
        log.signal({ type: 'position', x: b!.x, y: b!.y });
        log.signal({ type: 'position', x: c!.x, y: c!.y });
        expect(log.view(id)!.objectives[0]!.current).toBe(0);
        log.signal({ type: 'position', x: a!.x, y: a!.y });
        log.signal({ type: 'position', x: a!.x, y: a!.y });
        expect(log.view(id)!.objectives[0]!.current).toBe(1);
        log.signal({ type: 'position', x: c!.x, y: c!.y });
        expect(log.view(id)!.objectives[0]!.current).toBe(1);
        log.signal({ type: 'position', x: b!.x, y: b!.y });
        log.signal({ type: 'position', x: c!.x, y: c!.y });
        expect(log.view(id)!.objectives[0]!.done).toBe(true);
        // Guardar y cargar conserva el paso.
        const again = session('storm_weaver');
        again.log.restore(JSON.parse(JSON.stringify(log.toSave())));
        expect(again.log.view(id)!.objectives[0]!.current).toBe(3);
    });

    it('las misiones de clase solo las acepta su clase; las demás las ven bloqueadas', () => {
        for (const cls of CLASSES) {
            const { h, log } = session(cls);
            log.restore({ ...log.toSave(), completed: ['a1_despertar'] });
            while (h.level < 5) h.gainXp(h.xpToNext - h.xp);
            for (const [owner, qid] of Object.entries(CLASS_QUEST)) {
                if (owner === cls) expect(log.state(qid), `${cls} ${qid}`).toBe('available');
                else {
                    expect(log.state(qid), `${cls} ${qid}`).toBe('locked');
                    expect(log.accept(qid)).toEqual({ ok: false, reason: 'No es un encargo para tu clase' });
                }
            }
        }
    });

    it('el despertar de Don Eligio cambia con la clase y vuelve al saludo normal al terminar', () => {
        const node: Record<string, string> = {
            ember_vanguard: 'humeando',
            storm_weaver: 'hilos de luz',
            mangrove_hunter: 'raíz de mangle',
        };
        for (const cls of CLASSES) {
            const { s, log } = session(cls);
            expect(s.talk('warden_igu')!.text, cls).toContain(node[cls]);
            s.endDialogue();
            log.restore({ ...log.toSave(), completed: ['a1_despertar'] });
            expect(s.talk('warden_igu')!.text).toContain('Bienvenido a Iguanera');
            s.endDialogue();
        }
    });
});

describe('REB-04: cadenas jugadas con la sesión', () => {
    for (const cls of CLASSES) {
        it(`${cls}: del nivel 1 al 10 con la principal, la de clase y las secundarias`, () => {
            const { h, log } = session(cls);
            const hunted = { xp: 0 };
            const order = [
                'a1_despertar',
                'q_igu_ronda',
                'q_igu_satos',
                'q_igu_duendes',
                'q_igu_pesca',
                'q_igu_marcas',
                'a1_piedra',
                's_igu_anguila',
                'a1_cruce',
                's_ped_chisme',
                CLASS_QUEST[cls]!,
                'a1_duendes',
                's_ped_escondite',
                's_sab_luces',
                'a1_estacas',
            ];
            for (const id of order) play(log, h, id, hunted);
            // La lancha ya no espera a q_igu_marcas sino al pasaje pagado (a1_cruce).
            for (const id of MAIN) expect(log.state(id)).toBe('completed');
            while (h.level < 10) {
                const need = h.xpToNext - h.xp;
                hunted.xp += need;
                h.gainXp(need);
            }
            // Ritmo (PROPUESTA): las misiones dan cerca de dos tercios; la caza, el resto.
            expect(hunted.xp / XP_TO_10).toBeGreaterThan(0.25);
            expect(hunted.xp / XP_TO_10).toBeLessThan(0.45);
        });
    }

    it('la lancha a Pedasol pide el pasaje de Nena', () => {
        const stones = stonesJson as unknown as { boats: { id: string; requires?: string }[] };
        expect(stones.boats.find((b) => b.id === 'iguanera_pedasol')!.requires).toBe('a1_cruce');
    });
});

describe('REB-04: reparto de XP y datos', () => {
    const xpOf = (ids: string[]): number => ids.reduce((a, id) => a + rpg.quests[id]!.rewards.xp, 0);
    const side = Object.values(rpg.quests)
        .filter((q) => !q.id.startsWith('a1_') && !q.id.startsWith('c_') && q.zone !== 'navidad')
        .map((q) => q.id);
    // Navidad (creador, 2026-12-26) es una isla opcional: se cuenta aparte, con su propio tope antes del 10.
    const navidad = Object.values(rpg.quests)
        .filter((q) => q.zone === 'navidad' && q.minLevel < 10)
        .map((q) => q.id);

    it('la principal da cerca del 40 % de la XP hasta el 10 y las secundarias cerca del 20 %', () => {
        expect(XP_TO_10).toBe(25715);
        expect(xpOf(MAIN) / XP_TO_10).toBeGreaterThan(0.35);
        expect(xpOf(MAIN) / XP_TO_10).toBeLessThan(0.45);
        expect(xpOf(side) / XP_TO_10).toBeGreaterThan(0.15);
        expect(xpOf(side) / XP_TO_10).toBeLessThan(0.25);
        expect(navidad).toHaveLength(3);
        expect(xpOf(navidad) / XP_TO_10).toBeLessThan(0.05);
        // Las tres de clase valen lo mismo: ninguna clase sube más rápido.
        expect(new Set(Object.values(CLASS_QUEST).map((id) => rpg.quests[id]!.rewards.xp)).size).toBe(1);
    });

    it('hay secundarias nuevas en las tres zonas, independientes de la principal salvo el acceso', () => {
        for (const id of SIDE_NEW) expect(rpg.quests[id], id).toBeDefined();
        const givers = SIDE_NEW.map((id) => rpg.quests[id]!.giver);
        expect(givers.some((g) => g.endsWith('_igu'))).toBe(true);
        expect(givers.some((g) => g.endsWith('_ped'))).toBe(true);
        expect(givers.some((g) => g.endsWith('_sab'))).toBe(true);
        // Ninguna principal depende de una secundaria nueva.
        for (const id of MAIN) for (const r of rpg.quests[id]!.requires) expect(SIDE_NEW).not.toContain(r);
    });

    it('cada principal dice quién le debe qué a quién y todo lo nuevo está marcado como PROPUESTA', () => {
        const raw = (questsJson as unknown as { quests: Record<string, { _cuenta?: string; _estado?: string }> })
            .quests;
        for (const id of MAIN) expect(raw[id]!._cuenta, id).toBeTruthy();
        for (const id of [...MAIN, ...Object.values(CLASS_QUEST), ...SIDE_NEW])
            expect(raw[id]!._estado, id).toMatch(/^PROPUESTA/);
    });

    it('cada misión caza en su zona: la isla en Iguanera, el claro de Pedasol y las Sabanas', () => {
        // Cubre lo que tests/zones.test.ts dejó de mirar al acotarse a «Encargos del pueblo» (REB-04):
        // entre los dos, todo objetivo kill con spawn tiene su zona comprobada.
        const zones = new ZoneMap(data.zones);
        const isla = (q: QuestDef): boolean => q.giver.endsWith('_igu') || q.turnIn.endsWith('_igu');
        const tierraFirme = (q: QuestDef): boolean =>
            [q.giver, q.turnIn].some((n) => n.endsWith('_ped') || n.endsWith('_sab'));
        for (const q of Object.values(rpg.quests)) {
            for (const o of q.objectives) {
                if (o.type !== 'kill' || !o.spawn) continue;
                const zone = zones.zoneAt(o.spawn)?.id;
                if (q.chain === 'Encargos del pueblo') continue; // tests/zones.test.ts
                // REB-14 (creador, 2026-12-05): el faro es la subzona iguanera_faro, misma isla y franja con menos densidad.
                if (isla(q)) expect(['iguanera', 'iguanera_faro'], q.id).toContain(zone);
                else if (q.id === 'a1_duendes' || q.id === 's_ped_escondite')
                    expect(zone, q.id).toBe('pedasol_loma');
                else if (q.id === 's_sab_luces') expect(zone, q.id).toBe('sabanas_comejenal');
                // PN1-26: la cadena de la Cocuyera caza en su propia zona.
                else if (q.zone === 'sabanas_cocuyera') expect(zone, q.id).toBe('sabanas_cocuyera');
                else if (tierraFirme(q)) expect(zone, q.id).toBe('sabanas');
                else throw new Error(`${q.id}: monstruos de misión sin zona comprobada`);
            }
        }
        // La cadena de Iguanera de antes sigue en la isla.
        expect(Object.values(rpg.quests).filter((q) => q.id.startsWith('q_igu_')).every(isla)).toBe(true);
    });

    it('los puntos de las misiones y los PNJ nuevos caen en suelo transitable y los monstruos fuera de zona segura', () => {
        const ow = overworld();
        const zones = new ZoneMap(data.zones);
        const ids = [...MAIN, ...Object.values(CLASS_QUEST), ...SIDE_NEW];
        const points: [string, { x: number; y: number }][] = [];
        for (const id of ids) {
            for (const o of rpg.quests[id]!.objectives) {
                if (o.type === 'reach' || o.type === 'leave') points.push([id, o]);
                if (o.type === 'route') for (const p of o.points) points.push([id, p]);
                if (o.type === 'kill' && o.spawn) {
                    points.push([id, o.spawn]);
                    const z = zones.zoneAt(o.spawn);
                    expect(z && !z.safe, `${id}: monstruos en ${o.spawn.x},${o.spawn.y}`).toBe(true);
                }
            }
        }
        for (const n of ['tienda_ped', 'pesca_ped', 'fonda_sab', 'topo_sab']) points.push([n, rpg.npcs[n]!.position]);
        for (const [id, p] of points) {
            ow.stream.ensure(p.x - 3, p.y - 3, p.x + 3, p.y + 3);
            expect(ow.grid.walkable(p), `${id}: ${p.x},${p.y}`).toBe(true);
        }
    });
});

describe('REB-16: las principales cazan las familias nuevas', () => {
    const killOf = (id: string) => rpg.quests[id]!.objectives.find((o) => o.type === 'kill')!;

    it('«Despertar» pide tijeretas, «Piedras de día» duendes y «Medidas ajenas» gallotes; los de la misión salen de su familia', () => {
        const want: Record<string, string> = { a1_despertar: 'gallotes', a1_duendes: 'duendes', a1_estacas: 'gallotes' };
        for (const [id, family] of Object.entries(want)) {
            const o = killOf(id);
            if (o.type !== 'kill') throw new Error(id);
            for (const a of o.archetypes) {
                expect(data.enemies.archetypes[a], `${id}: arquetipo ${a}`).toBeDefined();
                expect(rpg.enemies[a]?.family, `${id}: ${a}`).toBe(family);
            }
        }
    });

    it('un sato ya no cuenta para «Piedras de día»; un duende sí', () => {
        const rng = new Rng(16);
        const h = Character.create(rpg, 'storm_weaver', 'Prueba', rng);
        while (h.level < 5) h.gainXp(h.xpToNext - h.xp);
        const log = new QuestLog(rpg, h);
        log.restore({ active: [], completed: ['a1_despertar', 'a1_piedra', 'a1_cruce'], tracked: null });
        expect(log.accept('a1_duendes').ok).toBe(true);
        for (const a of ['melee', 'ranged', 'goblin_veteran']) log.signal({ type: 'kill', archetype: a });
        expect(log.toSave().active[0]!.progress[0]).toBe(0);
        log.signal({ type: 'kill', archetype: 'duende_ladron' });
        expect(log.toSave().active[0]!.progress[0]).toBe(1);
    });

    it('«La piedra que suena» sigue con satos: no hay cangrejo de nivel 1–3 (el único, chame_crab, es de nivel 15)', () => {
        const o = killOf('a1_piedra');
        if (o.type !== 'kill') throw new Error('a1_piedra');
        expect(o.archetypes).toEqual(['melee', 'alpha_wolf']);
        const crabs = Object.values(rpg.enemies).filter((e) => /crab/.test(e.id) && e.level <= 3);
        expect(crabs).toEqual([]);
    });
});
