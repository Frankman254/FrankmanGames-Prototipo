// REB-05 · Medidor de la rebanada 1–10. Solo mide: no cambia cifras ni datos.
//
// Un personaje NUEVO de una clase (la misma `RpgSessionFactory.newGame` del menú de inicio)
// empieza en la Piedra de Iguanera, en el mundo abierto real (`buildOverworld` + páginas que
// se cargan al andar, población por zonas), y avanza solo con lo que tiene un jugador:
// - las órdenes del ratón (`World.command*`) y el diálogo de la sesión;
// - el bot de combate de la batería fiel (`scripts/balance/bot.ts`), con la habilidad «medio»;
// - las reglas de `scripts/balance/gear.ts` para gastar puntos, ponerse lo que mejora y
//   reponer pociones al hablar con un mercader;
// - la lancha cuando su misión está hecha, la Piedra tocada como punto de regreso y, al
//   caer, la vuelta a esa Piedra como en `main.ts` (`respawn`).
// Sigue la cadena principal `a1_*` y las secundarias de los PNJ de la rebanada. Lo que no se
// puede hacer con esas órdenes se apunta como «paso manual» y se salta, sin trucos.
//
// Determinista: la semilla fija el mundo, la sesión y el bot; el reloj es el simulado.
import stonesJson from '../../data/stones.json';
import { loadGameData, type GameData } from '../../src/data';
import { loadWorldData } from '../../src/data/worldData';
import type { ContentDb, QuestDef, QuestObjectiveDef } from '../../src/rpg/contracts';
import { isFish } from '../../src/rpg/fishCatalog';
import { xpToNext } from '../../src/rpg/progression';
import { GameSession, RpgSessionFactory } from '../../src/rpg/session';
import { capKillXp, type XpCapRule } from '../../src/rpg/xpCap';
import { COMEJENAL_MAYOR_LAIR } from '../../src/sim/bossPhases';
import type { Enemy } from '../../src/sim/enemies';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import {
    boatFare,
    boatOpen,
    boatReturn,
    canBoard,
    parseBoats,
    parseBoatState,
    type BoatDef,
} from '../../src/world/boats';
import { buildOverworld, withOverworldZone, type Overworld } from '../../src/world/overworld';
import { generatePage } from '../../src/world/pages';
import { parseStones, prepareStoneArrival, StoneBook, type StoneDef } from '../../src/world/stones';
import { PlayerBot } from '../balance/bot';
import { equipUpgrades, learnScrolls, restockPotions, spendPoints, summonPet } from '../balance/gear';
import { SKILLS } from '../balance/scenarios';

export const DT = 1 / 60;
/** Cada cuánto decide el medidor qué hacer fuera del combate (s). El bot de combate decide a su ritmo. */
const PLAN_EVERY = 0.25;
/** Segundos sin avanzar un objetivo antes de darlo por atascado. */
const STUCK_SECONDS = 360;
/** Segundos que dura como mucho un paseo en busca de monstruos. */
const PASEO_SECONDS = 60;
/** Distancia a la que un enemigo despierto cuenta como «me está peleando». */
const ENGAGE_RADIUS = 22;
/** Radio en el que busca monstruos para subir de nivel. */
const GRIND_RADIUS = 45;
/** Cuánto se aleja del Comejenal mientras caza allí, acabadas las principales (m). */
const CAZA_RADIUS = 90;
/** Pociones que repone al pasar por un mercader. */
const KEEP_POTIONS = 4;
const POTION = 'minor_health_potion';

export type XpSource = 'monstruos' | 'misiones' | 'otros';

export interface MedidorOpts {
    classId: string;
    seed: number;
    /** Tope de tiempo simulado (s): el medidor termina siempre. */
    capSeconds: number;
    /** Nivel que cierra la medición. */
    targetLevel?: number;
    /** Habilidad del bot (probabilidad de esquivar). */
    dodge?: number;
    /** REB-18: al llegar al nivel objetivo, pelea contra el Comejenal mayor. */
    jefe?: boolean;
    /** XP-TOPE: límite a la XP de cada muerte, para comparar alternativas (el juego no lo usa). */
    xpTope?: XpCapRule;
}

/** XP-TOPE: cuánto dio cada muerte, como parte del nivel del personaje en ese momento. */
export interface ResultadoMuertes {
    /** Muertes que dieron XP. */
    n: number;
    /** Muertes que la regla recortó y XP que quitó en total. */
    recortadas: number;
    xpQuitada: number;
    /** La mayor parte de un nivel ganada en una muerte, antes y después de la regla. */
    maxParteCruda: number;
    maxParte: number;
    /** De qué monstruo, a qué nivel y con qué nivel del personaje. */
    maxDe: { id: string; nivel: number; nivelJugador: number } | null;
}

/** REB-18: el combate contra el Comejenal mayor al terminar la subida. */
export interface ResultadoJefe {
    ganado: boolean;
    intentos: number;
    /** Segundos de combate del intento ganado (o del último). */
    segundos: number;
    /** Fase más avanzada que alcanzó el jefe (0 = «tres bocas»). */
    faseMax: number;
    /** Vida mínima del personaje en el intento ganado, en fracción. */
    vidaMin: number;
    muertes: number;
    pociones: number;
    /** Nivel del jefe y del personaje. */
    nivelJefe: number;
    nivel: number;
    /** Ataques avisados del jefe que empezó, por nombre. */
    avisos: Record<string, number>;
    /** Daño que recibió el personaje en el último intento, por ataque del jefe o por arquetipo. */
    danoRecibido: Record<string, number>;
    /** Daño que le hizo al jefe en el último intento. */
    danoAlJefe: number;
    /** Segundo del último intento en que entró en cada fase (índice = fase). */
    fasesEn: number[];
    /** Segundos del último intento con el jefe inmune (nido cerrado por sus guardianes). */
    segundosInmune: number;
    /** Lo que no salió (no llegó al claro, se acabó el tiempo). */
    nota: string | null;
}

export interface Atasco {
    t: number;
    nivel: number;
    zona: string | null;
    x: number;
    y: number;
    que: string;
}

export interface ResultadoClase {
    classId: string;
    seed: number;
    capSeconds: number;
    /** Segundos simulados al terminar (≤ capSeconds). */
    seconds: number;
    nivelFinal: number;
    llego: boolean;
    /** Segundo simulado en que alcanzó cada nivel (el 1 es 0). */
    tiempoNivel: Record<number, number>;
    muertes: { t: number; nivel: number; zona: string | null; x: number; y: number }[];
    xp: Record<XpSource, number>;
    /** XP de misiones, por misión. */
    xpMision: Record<string, number>;
    /** XP de oficio ganada (no suma al personaje). */
    xpOficios: number;
    misiones: { id: string; t: number; nivel: number }[];
    zonas: { id: string; primeraVez: number; segundos: number }[];
    atascos: Atasco[];
    pasosManuales: string[];
    monstruosMuertos: number;
    /** Niveles de los monstruos vistos a menos de 30 m, por zona (para ver el escalonado). */
    nivelesVistos: Record<string, { min: number; max: number; n: number }>;
    capturas: number;
    lanchas: { t: number; id: string }[];
    /** Monedas gastadas en pasajes de lancha. */
    pasajes: number;
    pociones: number;
    jefe?: ResultadoJefe;
    muertesXp: ResultadoMuertes;
}

/** REB-18: dónde y cómo se le espera (su guarida de data/bosses.json, aunque esté apagada). */
export const JEFE = {
    id: COMEJENAL_MAYOR_LAIR.archetype,
    zona: COMEJENAL_MAYOR_LAIR.zona,
    x: COMEJENAL_MAYOR_LAIR.x,
    y: COMEJENAL_MAYOR_LAIR.y,
    nivel: COMEJENAL_MAYOR_LAIR.nivel,
    intentos: 3,
    segundosIntento: 300,
    segundosLlegar: 900,
} as const;

// ─── Mundo ──────────────────────────────────────────────────────────────────

interface Mundo {
    data: GameData;
    ow: Overworld;
}

/** El mundo abierto del juego, sin la fachada del banco ni nada de desarrollo. */
export function crearMundo(): Mundo {
    const ow = buildOverworld(loadWorldData());
    return { ow, data: withOverworldZone(loadGameData(), ow) };
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

/** ¿Es una zona de la isla de Iguanera (la isla, su muelle, su faro…)? A las demás se va en lancha. */
export function esZonaIsla(zoneId: string | null | undefined): boolean {
    return zoneId === 'iguanera' || (zoneId?.startsWith('iguanera_') ?? false);
}

/** Nivel de Pescador que pide un objetivo: el del pez más fácil de los que valen (1 si vale cualquiera). */
export function nivelPesca(content: Pick<ContentDb, 'items'>, o: QuestObjectiveDef): number {
    const ids = o.type === 'fish' ? (o.itemIds ?? []) : o.type === 'collect' ? [o.itemId] : [];
    const peces = ids.filter((id) => isFish(content, id));
    if (peces.length === 0 || peces.length < ids.length) return 1;
    return Math.min(...peces.map((id) => content.items[id]!.level));
}

/** Total de XP acumulada desde el nivel 1 (para repartirla por fuente). */
function xpTotal(data: GameData, level: number, xp: number): number {
    let n = xp;
    for (let l = 1; l < level; l++) n += xpToNext(data.rpg.progression, l);
    return n;
}

// ─── Medición de una clase ─────────────────────────────────────────────────

export function medirClase(opts: MedidorOpts, mundo: Mundo = crearMundo()): ResultadoClase {
    const { data, ow } = mundo;
    const target = opts.targetLevel ?? 10;
    const stonesDef = parseStones(stonesJson);
    const stones = new StoneBook(stonesDef);
    const boats = parseBoats(stonesJson);
    let lancha = parseBoatState(null, boats);
    const factory = new RpgSessionFactory(data.rpg);
    const s: GameSession = factory.newGame(opts.classId, 'Medidor', opts.seed);
    const ch = s.character;
    const rng = new Rng(opts.seed * 7919 + 17);

    const res: ResultadoClase = {
        classId: opts.classId,
        seed: opts.seed,
        capSeconds: opts.capSeconds,
        seconds: 0,
        nivelFinal: 1,
        llego: false,
        tiempoNivel: { 1: 0 },
        muertes: [],
        xp: { monstruos: 0, misiones: 0, otros: 0 },
        xpMision: {},
        xpOficios: 0,
        misiones: [],
        zonas: [],
        atascos: [],
        pasosManuales: [],
        monstruosMuertos: 0,
        nivelesVistos: {},
        capturas: 0,
        lanchas: [],
        pasajes: 0,
        pociones: 0,
        muertesXp: { n: 0, recortadas: 0, xpQuitada: 0, maxParteCruda: 0, maxParte: 0, maxDe: null },
    };

    // Reparto de la XP: el personaje la recibe por `gainXp`; el medidor sabe qué estaba haciendo.
    let fuente: XpSource = 'otros';
    let misionEnCurso: string | null = null;
    const gainXp = ch.gainXp.bind(ch);
    // El mundo marca `rewarded` justo antes de dar la XP: la muerte nueva es la última marcada sin ver.
    const vistosXp = new Set<number>();
    const muerteActual = (): Enemy | null => {
        let hit: Enemy | null = null;
        for (const e of w.enemies.list) {
            const a = w.enemyActors.get(e.id);
            if (e.state !== 'dead' || !a?.rewarded) {
                vistosXp.delete(e.id);
                continue;
            }
            if (!vistosXp.has(e.id)) {
                vistosXp.add(e.id);
                if (e.summonerId === null) hit = e;
            }
        }
        return hit;
    };
    ch.gainXp = (amount: number): void => {
        if (fuente === 'monstruos' && amount > 0) {
            const e = muerteActual();
            const need = xpToNext(data.rpg.progression, ch.level);
            const raw = amount;
            if (e && opts.xpTope) amount = capKillXp(data.rpg.progression, opts.xpTope, raw, ch.level, e.level);
            const m = res.muertesXp;
            m.n++;
            if (amount < raw) {
                m.recortadas++;
                m.xpQuitada += raw - amount;
            }
            if (need > 0 && raw / need > m.maxParteCruda) {
                m.maxParteCruda = raw / need;
                m.maxDe = e ? { id: e.def.id, nivel: e.level, nivelJugador: ch.level } : null;
            }
            if (need > 0) m.maxParte = Math.max(m.maxParte, amount / need);
        }
        const before = xpTotal(data, ch.level, ch.xp);
        gainXp(amount);
        const got = xpTotal(data, ch.level, ch.xp) - before;
        res.xp[fuente] += got;
        if (fuente === 'misiones' && misionEnCurso)
            res.xpMision[misionEnCurso] = (res.xpMision[misionEnCurso] ?? 0) + got;
    };

    // Páginas del mundo: en el juego las genera otro hilo; aquí, en el acto y en el mismo orden.
    let w!: World;
    ow.stream.setSource({ request: (px, pz) => ow.stream.deliver(generatePage(ow.stream.ctx, px, pz), 0) });
    ow.stream.listen({
        name: 'medidor',
        ready: (p) => w?.population?.pageReady(p.x0, p.z0, p.size),
        released: (p) => w?.population?.pageReleased(p.x0, p.z0, p.size),
    });
    const nav = {
        ensure: (x0: number, y0: number, x1: number, y1: number) => ow.stream.ensure(x0, y0, x1, y1),
        nearestWalkable: (p: { x: number; y: number }, maxRing?: number) => ow.grid.nearestWalkable(p, maxRing),
        center: (cell: number) => ow.grid.center(cell),
    };
    const stonePos = new Map<string, { x: number; y: number }>();
    const stoneAt = (z: StoneDef): { x: number; y: number } => {
        let p = stonePos.get(z.id);
        if (!p) {
            const prepared = prepareStoneArrival(z, { x: z.x, y: z.y }, nav);
            stonePos.set(z.id, (p = prepared ? prepared.stone : { x: z.x, y: z.y }));
        }
        return p;
    };
    const arriveAt = (z: StoneDef): { x: number; y: number } =>
        prepareStoneArrival(z, stoneAt(z), nav)?.arrival ?? { x: z.x, y: z.y };

    let runIndex = 0;
    let timeOfDay = data.lighting.startTime;
    /** Tiempo simulado acumulado entre mundos (cada caída crea uno nuevo, como en el juego). */
    let clock = 0;
    let bot!: PlayerBot;
    const sessionEvents: { type: string; npcId?: string }[] = [];
    s.on((e) => {
        if (e.type === 'talkNpc') sessionEvents.push({ type: e.type, npcId: e.npcId });
        if (e.type === 'enemyKilled') res.monstruosMuertos++;
    });
    // La XP de oficio va aparte: no sube al personaje.
    const profGain = ch.professions.gain.bind(ch.professions);
    ch.professions.gain = (id: string, xp: number): number => {
        res.xpOficios += Math.max(0, xp);
        return profGain(id, xp);
    };

    const nuevoMundo = (start: { x: number; y: number }): void => {
        s.attach(null);
        w?.dispose();
        const d = { ...data, zone: { ...data.zone, playerStart: { ...start } } };
        w = new World(d, { seed: opts.seed * 1000 + runIndex++, zones: true, timeOfDay, character: ch });
        w.approachToCast = true;
        s.attach(w);
        // Las páginas que ya estaban cargadas también se pueblan en el mundo nuevo.
        for (const p of ow.stream.activePages) w.population?.pageReady(p.x0, p.z0, p.size);
        ow.stream.update(w.player.pos.x, w.player.pos.y);
        atracar();
        bot = new PlayerBot(w, s, { dodge: opts.dodge ?? SKILLS.medio, seed: opts.seed * 31 + runIndex });
    };
    const teleport = (p: { x: number; y: number }): void => {
        ow.stream.ensure(p.x - 4, p.y - 4, p.x + 4, p.y + 4);
        w.player.pos = { ...p };
        w.player.prevPos = { ...p };
        w.player.path = [];
        ow.stream.update(p.x, p.y);
    };

    nuevoMundo(arriveAt(stones.respawn));
    spendPoints(s);
    equipUpgrades(s);
    summonPet(s);

    // ─── Qué misiones juega ────────────────────────────────────────────────
    const quests = data.rpg.quests;
    const principales = Object.values(quests)
        .filter((q) => q.id.startsWith('a1_'))
        .map((q) => q.id);
    const pnjRebanada = new Set<string>();
    for (const id of principales) {
        pnjRebanada.add(quests[id]!.giver);
        if (quests[id]!.turnIn) pnjRebanada.add(quests[id]!.turnIn!);
    }
    for (const id of Object.keys(data.rpg.npcs)) if (/_(igu|ped|sab)$/.test(id)) pnjRebanada.add(id);
    const secundarias = Object.values(quests)
        .filter((q) => !q.id.startsWith('a1_') && pnjRebanada.has(q.giver))
        .map((q) => q.id);
    const jugables = [...principales, ...secundarias];
    const descartadas = new Set<string>();

    const npcPos = (id: string): { x: number; y: number } | null => {
        const n = w.npcs.find((x) => x.npcId === id);
        return n ? n.pos : null;
    };
    const isla = (p: { x: number; y: number }): boolean => esZonaIsla(w.zoneMap.zoneAt(p)?.id);

    const manual = (texto: string): void => {
        if (!res.pasosManuales.includes(texto)) res.pasosManuales.push(texto);
    };
    const atasco = (que: string): void => {
        res.atascos.push({
            t: Math.round(clock),
            nivel: ch.level,
            zona: w.zoneMap.zoneAt(w.player.pos)?.id ?? null,
            x: Math.round(w.player.pos.x),
            y: Math.round(w.player.pos.y),
            que,
        });
    };

    // ─── Andar ─────────────────────────────────────────────────────────────
    let moveGoal: { x: number; y: number } | null = null;
    let lastMoveCmd = -Infinity;
    let lastProgressPos = { x: 0, y: 0 };
    let lastProgressAt = 0;
    let rodeo = 0;
    /** Lo más cerca que ha estado del destino, y desde cuándo no mejora. */
    let mejorDist = Infinity;
    let mejorDesde = 0;
    let desvio = 0;
    let desvios = 0;
    /** Camina hacia `p`, cruzando en lancha si hace falta. Devuelve true al llegar (a `radius`). */
    const goTo = (p: { x: number; y: number }, radius = 1.5): boolean => {
        const me = w.player.pos;
        if (dist(me, p) <= radius) {
            moveGoal = null;
            return true;
        }
        if (isla(me) !== isla(p)) {
            const boat = boats.find((b) => isla(b) === isla(me));
            if (boat) return tomarLancha(boat) && false;
        }
        if (moveGoal === null || dist(moveGoal, p) > 0.5) {
            moveGoal = { ...p };
            lastMoveCmd = -Infinity;
            lastProgressPos = { ...me };
            lastProgressAt = clock;
            rodeo = 0;
            mejorDist = Infinity;
            desvios = 0;
        }
        if (dist(me, lastProgressPos) > 2) {
            lastProgressPos = { ...me };
            lastProgressAt = clock;
        }
        if (dist(me, p) < mejorDist - 2) {
            mejorDist = dist(me, p);
            mejorDesde = clock;
            desvios = 0;
        }
        if (w.player.path.length === 0 || clock - lastMoveCmd > 4) {
            // Sin ruta entera (página aún sin cargar o tramo largo): un tramo de 30 m hacia allí.
            let dest = p;
            const d = dist(me, p);
            if (d > 30 || clock - lastProgressAt > 6) {
                const a =
                    Math.atan2(p.y - me.y, p.x - me.x) +
                    (clock - lastProgressAt > 6 ? (rodeo++ % 2 ? 1 : -1) * 0.9 : 0);
                // Se mueve pero no se acerca (va y viene en un recodo): un rumbo al azar, mantenido tres tramos.
                const perdido = clock - mejorDesde > 20;
                if (perdido && desvios++ % 3 === 0) desvio = rng.range(-2, 2);
                const b = perdido ? Math.atan2(p.y - me.y, p.x - me.x) + desvio : a;
                const step = Math.min(d, 30);
                dest = { x: me.x + Math.cos(b) * step, y: me.y + Math.sin(b) * step };
            }
            w.commandMove(dest);
            lastMoveCmd = clock;
        }
        return false;
    };
    /** Nena cruza con la lancha: está en el muelle donde atraca. */
    function atracar(): void {
        const man = boats.find((b) => b.id === lancha.dock)?.boatman;
        if (!man) return;
        w.npcAt.set(man.npc, { x: man.x, y: man.y });
        const n = w.npcs.find((x) => x.npcId === man.npc);
        if (n) n.pos = { x: man.x, y: man.y };
    }
    const tomarLancha = (b: BoatDef): boolean => {
        if (!canBoard(b, w.player.pos)) {
            goToPlain(b);
            return false;
        }
        const ok = boatOpen(b, (id) => s.questLog.state(id) === 'completed', stones.progress.known, stonesDef.start);
        if (!ok) return false;
        // El pasaje, como en `startBoatRide` (main.ts): el primer cruce no se cobra.
        const fare = boatFare(b, lancha);
        if (ch.gold < fare) {
            // Sin monedas no hay viaje: a ganarlas cerca del muelle.
            subirNivel(w.player.pos);
            return false;
        }
        ch.gold -= fare;
        res.pasajes += fare;
        teleport(b.to);
        lancha = { dock: boatReturn(boats, b)?.id ?? lancha.dock, trips: lancha.trips + 1 };
        atracar();
        res.lanchas.push({ t: Math.round(clock), id: b.id });
        moveGoal = null;
        return true;
    };
    const goToPlain = (p: { x: number; y: number }): void => {
        if (w.player.path.length === 0 || clock - lastMoveCmd > 4) {
            w.commandMove(p);
            lastMoveCmd = clock;
        }
    };

    // ─── Hablar ────────────────────────────────────────────────────────────
    let talkingTo: string | null = null;
    let talkCmdAt = -Infinity;
    /** Va a hablar con un PNJ y, al llegar, entrega lo listo y acepta `aceptar` si se lo ofrece. */
    const hablar = (npcId: string, aceptar: string | null): void => {
        const at = npcPos(npcId);
        if (!at) {
            manual(`PNJ ${npcId} no está en el mundo`);
            return;
        }
        if (isla(w.player.pos) !== isla(at) || dist(w.player.pos, at) > 25) {
            goTo(at, 2);
            return;
        }
        if (talkingTo !== npcId || clock - talkCmdAt > 5) {
            w.commandTalk(npcId);
            talkingTo = npcId;
            talkCmdAt = clock;
        }
        const ev = sessionEvents.findIndex((e) => e.type === 'talkNpc' && e.npcId === npcId);
        if (ev < 0) return;
        sessionEvents.length = 0;
        talkingTo = null;
        dialogo(npcId, aceptar);
    };
    const dialogo = (npcId: string, aceptar: string | null): void => {
        fuente = 'misiones';
        let view = s.talk(npcId);
        for (let guard = 0; view && guard < 12; guard++) {
            const turn = view.options.find((o) => o.kind === 'turnIn');
            if (turn) {
                const q = jugables.find((id) => turn.text.includes(quests[id]!.name)) ?? null;
                const before = new Set(Object.keys(quests).filter((id) => s.questLog.state(id) === 'completed'));
                misionEnCurso = q;
                view = s.chooseDialogue(turn.index);
                for (const id of Object.keys(quests))
                    if (!before.has(id) && s.questLog.state(id) === 'completed')
                        res.misiones.push({ id, t: Math.round(clock), nivel: ch.level });
                misionEnCurso = null;
                continue;
            }
            const want = aceptar ? quests[aceptar]!.name : null;
            const offer = want ? view.options.find((o) => o.kind === 'offer' && o.text === want) : undefined;
            if (offer) {
                view = s.chooseDialogue(offer.index);
                const ok = view?.options.find((o) => o.kind === 'accept');
                if (ok) view = s.chooseDialogue(ok.index);
                aceptar = null;
                continue;
            }
            break;
        }
        s.endDialogue();
        fuente = 'otros';
        const merchant = w.npcs.find((n) => n.npcId === npcId)?.merchantId;
        if (merchant) restockPotions(s, merchant, POTION, KEEP_POTIONS);
    };

    // ─── Pescar ────────────────────────────────────────────────────────────
    let fishWait = 0;
    const pescar = (): void => {
        const spots = Object.values(w.fishingSpots);
        if (spots.length === 0 || !w.shoals) {
            manual('no hay sitio de pesca');
            return;
        }
        const me = w.player.pos;
        // La poza de la misma orilla (isla o tierra firme), la más cercana.
        const mine = spots.filter((p) => isla(p) === isla(me));
        const spot = (mine.length > 0 ? mine : spots).reduce((a, b) => (dist(me, a) <= dist(me, b) ? a : b));
        const f = w.fishing;
        if (f?.state === 'bite') {
            w.commandFish(null);
            res.capturas++;
            return;
        }
        if (f) return;
        if (dist(me, spot) > spot.radius + 8) {
            goTo(spot, spot.radius + 4);
            return;
        }
        const shoal = w.shoals.nearest(spot.id, me);
        if (!shoal) {
            fishWait += PLAN_EVERY;
            return;
        }
        w.commandFish({ x: shoal.x, y: shoal.y });
    };

    // ─── Pelear ────────────────────────────────────────────────────────────
    const vivo = (e: Enemy): boolean => e.state !== 'dead';
    const enganchado = (): Enemy | null => {
        let best: Enemy | null = null;
        for (const e of w.enemies.list) {
            if (!vivo(e) || e.state === 'idle' || e.returning) continue;
            const d = dist(e.pos, w.player.pos);
            if (d <= ENGAGE_RADIUS && (!best || d < dist(best.pos, w.player.pos))) best = e;
        }
        return best;
    };
    const atacar = (e: Enemy): void => {
        bot.target = e.id;
        bot.think();
    };
    /** El monstruo dormido más cercano que valga la pena (nivel ≤ el suyo + 1), o null. */
    const presa = (filtro?: (e: Enemy) => boolean, radio = GRIND_RADIUS): Enemy | null => {
        let best: Enemy | null = null;
        let bd = radio;
        for (const e of w.enemies.list) {
            if (!vivo(e) || e.returning) continue;
            if (filtro ? !filtro(e) : e.level > ch.level + 1) continue;
            if (isla(e.pos) !== isla(w.player.pos)) continue;
            const d = dist(e.pos, w.player.pos);
            if (d < bd) {
                bd = d;
                best = e;
            }
        }
        return best;
    };
    let paseo: { x: number; y: number } | null = null;
    let paseoDesde = 0;
    /** Sube de nivel cerca: el monstruo más cercano o, si no hay, un paseo por la zona. */
    const subirNivel = (centro: { x: number; y: number }): void => {
        const e = presa();
        if (e) {
            paseo = null;
            atacar(e);
            return;
        }
        // Un paseo que no llega (punto sin camino) se cambia por otro.
        if (!paseo || goTo(paseo, 3) || clock - paseoDesde > PASEO_SECONDS) {
            paseoDesde = clock;
            const a = rng.range(0, Math.PI * 2);
            const r = rng.range(10, 40);
            const c = ow.grid.nearestWalkable({ x: centro.x + Math.cos(a) * r, y: centro.y + Math.sin(a) * r }, 8);
            paseo = c >= 0 ? ow.grid.center(c) : { ...centro };
        }
    };

    // ─── Plan ──────────────────────────────────────────────────────────────
    const avance = new Map<string, { firma: string; desde: number }>();
    const firma = (id: string): string => {
        const v = s.questLog.view(id);
        if (!v) return s.questLog.state(id);
        // Si el pez pide más nivel de Pescador, subir el oficio también es avanzar.
        const o = pendiente(quests[id]!)?.o;
        const job = ch.professions.view().find((p) => p.id === 'fisher');
        const oficio = o && job && job.level < nivelPesca(data.rpg, o) ? `;pescador ${job.level}/${job.xp}` : '';
        return s.questLog.state(id) + ':' + v.objectives.map((x) => x.current).join(',') + oficio;
    };
    /** El objetivo `i` de una misión activa; null si ya está. */
    const pendiente = (q: QuestDef): { o: QuestObjectiveDef; i: number; current: number } | null => {
        const v = s.questLog.view(q.id);
        if (!v) return null;
        for (let i = 0; i < q.objectives.length; i++) {
            const cur = v.objectives[i]!.current;
            if (cur < v.objectives[i]!.required) return { o: q.objectives[i]!, i, current: cur };
        }
        return null;
    };
    const fishable = (itemId: string): boolean => itemId.startsWith('fish_');

    /** Trabaja un objetivo. Devuelve false si no sabe hacerlo (paso manual). */
    const trabajar = (q: QuestDef, o: QuestObjectiveDef, current: number): boolean => {
        switch (o.type) {
            case 'reach':
                goTo(o, Math.max(0.5, o.radius - 0.8));
                return true;
            case 'route': {
                const p = o.points[current] ?? o.points[o.points.length - 1]!;
                goTo(p, Math.max(0.5, o.radius - 0.8));
                return true;
            }
            case 'leave':
                if (ch.inventory.count(o.itemId) < o.count) {
                    // Sin lo que hay que dejar: a comprarlo al mercader más cercano que lo tenga.
                    const shop = w.npcs.find(
                        (n) => n.merchantId && s.merchant(n.merchantId)?.stock.some((x) => x.item.itemId === o.itemId),
                    );
                    if (!shop) return false;
                    hablar(shop.npcId, null);
                    return true;
                }
                goTo(o, Math.max(0.5, o.radius - 0.8));
                return true;
            case 'talk':
                hablar(o.npcId, null);
                return true;
            case 'fish':
                pescar();
                return true;
            case 'collect':
                if (!fishable(o.itemId)) return false;
                pescar();
                return true;
            case 'kill': {
                const want = (e: Enemy): boolean => o.archetypes.includes(e.def.id);
                const e = presa(want, 70);
                if (e) {
                    atacar(e);
                    return true;
                }
                if (o.spawn && dist(w.player.pos, o.spawn) > 6) {
                    goTo(o.spawn, 4);
                    return true;
                }
                subirNivel(o.spawn ?? w.player.pos);
                return true;
            }
        }
        return false;
    };

    const plan = (): void => {
        const disponible = (id: string): boolean =>
            !descartadas.has(id) && s.questLog.state(id) === 'available' && (quests[id]!.minLevel ?? 1) <= ch.level;
        // 1. Lo que está listo para entregar.
        const lista = jugables.find((id) => !descartadas.has(id) && s.questLog.state(id) === 'ready');
        // 2. Lo activo, la principal primero.
        const activa = jugables.find((id) => !descartadas.has(id) && s.questLog.state(id) === 'active');
        // 3. Lo que se puede aceptar, la principal primero.
        const nueva = jugables.find(disponible);
        const id = lista ?? activa ?? nueva ?? null;
        if (id === null) {
            // Nada que hacer con misiones: subir de nivel donde está la siguiente principal.
            const sig = principales.find((x) => s.questLog.state(x) !== 'completed' && !descartadas.has(x));
            const giver = sig ? npcPos(quests[sig]!.giver) : null;
            if (giver && isla(giver) !== isla(w.player.pos)) {
                goTo(giver, 3);
                return;
            }
            // Sin principales pendientes caza en la zona de nivel 10 de la rebanada: si paseara desde
            // donde esté, acabaría fuera (Parrita, Azuero…) y el tramo final no mediría la rebanada.
            if (!sig && dist(w.player.pos, JEFE) > CAZA_RADIUS) {
                paseo = null;
                goTo(JEFE, 3);
                return;
            }
            subirNivel(sig ? w.player.pos : JEFE);
            return;
        }
        const q = quests[id]!;
        const f = firma(id);
        const prev = avance.get(id);
        if (!prev || prev.firma !== f) avance.set(id, { firma: f, desde: clock });
        else if (clock - prev.desde > STUCK_SECONDS) {
            const p = pendiente(q);
            atasco(`${id}: ${p ? `${p.o.type} «${'text' in p.o ? p.o.text : ''}»` : s.questLog.state(id)}`);
            descartadas.add(id);
            return;
        }
        if (id === lista) {
            hablar(q.turnIn ?? q.giver, null);
            return;
        }
        if (id === nueva) {
            hablar(q.giver, id);
            return;
        }
        const p = pendiente(q);
        if (!p) {
            hablar(q.turnIn ?? q.giver, null);
            return;
        }
        if (!trabajar(q, p.o, p.current)) {
            manual(`${id}: ${p.o.type} «${'text' in p.o ? p.o.text : ''}»`);
            descartadas.add(id);
        }
    };

    // ─── Bucle ─────────────────────────────────────────────────────────────
    const zonas = new Map<string, { primeraVez: number; segundos: number }>();
    const vistos = new Set<string>();
    let nextPlan = 0;
    let lastLevel = ch.level;
    let lastSpectralCheck = 0;
    const potionsAtStart = (): number => bot.counters.potions;
    let potionsBase = 0;
    /** Sucesos del último paso (el combate del jefe los cuenta). */
    let sucesos: ReturnType<World['drainEvents']> = [];
    /** Un paso de simulación: mundo, sesión, páginas, piedras, zonas, niveles y equipo. */
    const paso = (): void => {
        fuente = 'monstruos';
        w.tick(DT);
        fuente = 'otros';
        s.tick(DT);
        sucesos = w.drainEvents();
        clock += DT;
        // Páginas que entran y salen al andar (como `arenaView` cada cuadro), cada medio segundo.
        if (Math.floor(clock * 2) !== Math.floor((clock - DT) * 2)) {
            ow.stream.update(w.player.pos.x, w.player.pos.y);
            const fresh = w.player.alive && !ch.spectral.active ? stones.touch(w.player.pos, stoneAt) : null;
            // El jugador la abre y la guarda como punto de regreso (el aviso del juego se lo pide).
            if (fresh) stones.progress.respawn = fresh.id;
            const z = w.zoneMap.zoneAt(w.player.pos)?.id ?? '(sin zona)';
            const zs = zonas.get(z) ?? { primeraVez: Math.round(clock), segundos: 0 };
            zs.segundos += 0.5;
            zonas.set(z, zs);
            for (const e of w.enemies.list) {
                if (!vivo(e) || e.zoneId === null || dist(e.pos, w.player.pos) > 30) continue;
                const key = `${runIndex}:${e.id}`;
                if (vistos.has(key)) continue;
                vistos.add(key);
                const v = res.nivelesVistos[e.zoneId] ?? { min: e.level, max: e.level, n: 0 };
                v.min = Math.min(v.min, e.level);
                v.max = Math.max(v.max, e.level);
                v.n++;
                res.nivelesVistos[e.zoneId] = v;
            }
        }
        if (ch.level !== lastLevel) {
            for (let l = lastLevel + 1; l <= ch.level; l++) res.tiempoNivel[l] = Math.round(clock);
            lastLevel = ch.level;
            spendPoints(s);
        }
        if (Math.floor(clock / 5) !== Math.floor((clock - DT) / 5) && !ch.spectral.active) {
            equipUpgrades(s);
            learnScrolls(s);
            summonPet(s);
        }
    };
    while (clock < opts.capSeconds && ch.level < target) {
        // Caída: como `respawn()` del juego, en la Piedra de regreso y con un mundo nuevo.
        if (!w.player.alive || w.outcome === 'defeat') {
            res.muertes.push({
                t: Math.round(clock),
                nivel: ch.level,
                zona: w.zoneMap.zoneAt(w.player.pos)?.id ?? null,
                x: Math.round(w.player.pos.x),
                y: Math.round(w.player.pos.y),
            });
            res.pociones += bot.counters.potions - potionsBase;
            s.onDeath();
            ch.restore();
            timeOfDay = w.timeOfDay;
            nuevoMundo(arriveAt(stones.respawn));
            potionsBase = potionsAtStart();
            moveGoal = null;
            paseo = null;
            talkingTo = null;
        }
        const engaged = ch.spectral.active ? null : enganchado();
        if (engaged) {
            atacar(engaged);
        } else if (clock >= nextPlan) {
            nextPlan = clock + PLAN_EVERY;
            if (ch.spectral.active) {
                // Sin Pulso: a pie hasta el Alzador más cercano (el mundo lo devuelve a la vida al llegar).
                const altars = data.rpg.spectral.resurrectors;
                const alt = altars.reduce((a, b) => (dist(w.player.pos, a) <= dist(w.player.pos, b) ? a : b));
                goTo(alt, 1);
                if (clock - lastSpectralCheck > 600) {
                    lastSpectralCheck = clock;
                    atasco('forma espectral: camino al Alzador');
                }
            } else if (w.loot.length > 0 && w.player.pickupTarget === null) {
                const l = w.loot.reduce((a, b) => (dist(w.player.pos, a.pos) <= dist(w.player.pos, b.pos) ? a : b));
                if (dist(w.player.pos, l.pos) < 15) w.commandPickup(l.id);
                else plan();
            } else if (w.player.pickupTarget === null) plan();
        }
        paso();
    }
    res.pociones += bot.counters.potions - potionsBase;
    res.seconds = Math.round(clock);
    res.nivelFinal = ch.level;
    res.llego = ch.level >= target;
    res.zonas = [...zonas.entries()]
        .map(([id, z]) => ({ id, primeraVez: z.primeraVez, segundos: Math.round(z.segundos) }))
        .sort((a, b) => a.primeraVez - b.primeraVez);
    if (!res.llego) {
        const sig = principales.find((x) => s.questLog.state(x) !== 'completed');
        atasco(
            `tope de ${opts.capSeconds} s en nivel ${ch.level}${sig ? `; principal pendiente: ${sig} (${s.questLog.state(sig)})` : ''}`,
        );
    }
    if (opts.jefe && res.llego) res.jefe = pelearJefe();
    s.attach(null);
    w.dispose();
    return res;

    // ─── REB-18: el Comejenal mayor ────────────────────────────────────────
    function pelearJefe(): ResultadoJefe {
        const r: ResultadoJefe = {
            ganado: false,
            intentos: 0,
            segundos: 0,
            faseMax: 0,
            vidaMin: 1,
            muertes: 0,
            pociones: 0,
            nivelJefe: JEFE.nivel,
            nivel: ch.level,
            avisos: {},
            danoRecibido: {},
            danoAlJefe: 0,
            fasesEn: [0],
            segundosInmune: 0,
            nota: null,
        };
        const claro = { x: JEFE.x, y: JEFE.y };
        const caer = (): void => {
            r.muertes++;
            r.pociones += bot.counters.potions - potionsBase;
            s.onDeath();
            ch.restore();
            timeOfDay = w.timeOfDay;
            nuevoMundo(arriveAt(stones.respawn));
            potionsBase = potionsAtStart();
            moveGoal = null;
            paseo = null;
            talkingTo = null;
        };
        while (r.intentos < JEFE.intentos && !r.ganado) {
            // Llegar al claro como un jugador: andando (y en lancha si hace falta).
            const salida = clock;
            while (dist(w.player.pos, claro) > 14 && clock - salida < JEFE.segundosLlegar) {
                if (!w.player.alive || w.outcome === 'defeat') caer();
                const e = ch.spectral.active ? null : enganchado();
                if (e) atacar(e);
                else if (clock >= nextPlan) {
                    nextPlan = clock + PLAN_EVERY;
                    if (ch.spectral.active) {
                        const altars = data.rpg.spectral.resurrectors;
                        goTo(
                            altars.reduce((a, b) => (dist(w.player.pos, a) <= dist(w.player.pos, b) ? a : b)),
                            1,
                        );
                    } else goTo(claro, 12);
                }
                paso();
            }
            if (dist(w.player.pos, claro) > 14) {
                r.nota = `no llega al claro del Comejenal en ${JEFE.segundosLlegar} s`;
                break;
            }
            r.intentos++;
            ow.stream.ensure(claro.x - 8, claro.y - 8, claro.x + 8, claro.y + 8);
            const cell = ow.grid.nearestWalkable(claro, 8);
            const sitio = cell >= 0 ? ow.grid.center(cell) : claro;
            const jefe = w.spawnEnemy(JEFE.id, sitio, JEFE.nivel, JEFE.zona);
            const inicio = clock;
            let vidaMin = 1;
            let antes = jefe.state;
            potionsBase = potionsAtStart();
            r.danoRecibido = {};
            r.danoAlJefe = 0;
            r.fasesEn = [0];
            r.segundosInmune = 0;
            while (clock - inicio < JEFE.segundosIntento) {
                if (!w.player.alive || w.outcome === 'defeat') break;
                if (jefe.state === 'dead' || !w.enemies.get(jefe.id)) {
                    r.ganado = true;
                    break;
                }
                // Al jefe: al caer él caen sus invocados (REB-02b); los rasos se reponen cada 5 s.
                // Con el nido cerrado (inmune) se remata al guardián con menos vida: así lo juega una persona.
                const actor = w.enemyActors.get(jefe.id);
                const inmune = actor !== undefined && w.isImmune(actor);
                let blanco: Enemy = jefe;
                if (inmune) {
                    r.segundosInmune += DT;
                    let mejor: Enemy | null = null;
                    for (const g of w.bossGuards(jefe.id)) {
                        const m = w.enemies.get(g);
                        if (m && (!mejor || m.health < mejor.health)) mejor = m;
                    }
                    if (mejor) blanco = mejor;
                }
                atacar(blanco);
                paso();
                const fase = jefe.bossPhaseIndex ?? 0;
                while (r.fasesEn.length <= fase) r.fasesEn.push(Math.round(clock - inicio));
                for (const ev of sucesos) {
                    if (ev.type !== 'damage') continue;
                    const n = ev.effectiveAmount ?? ev.amount;
                    if (ev.targetId === jefe.id) r.danoAlJefe += n;
                    else if (ev.toPlayer) {
                        const src = w.enemies.get(ev.sourceId);
                        // La etiqueta del golpe es `enemy:<arquetipo>:<hueco>` (`enemyTag` de world.ts).
                        const hueco = /^enemy:[^:]+:(\d+)$/.exec(ev.ability ?? '');
                        const golpe = hueco ? jefe.def.spells[Number(hueco[1])]?.name : null;
                        const k = ev.sourceId === jefe.id ? `jefe: ${golpe ?? 'básico'}` : (src?.def.id ?? 'otro');
                        r.danoRecibido[k] = (r.danoRecibido[k] ?? 0) + n;
                    }
                }
                vidaMin = Math.min(vidaMin, ch.health / ch.maxHealth);
                r.faseMax = Math.max(r.faseMax, jefe.bossPhaseIndex ?? 0);
                if (jefe.state === 'telegraph' && antes !== 'telegraph')
                    r.avisos[jefe.current.name] = (r.avisos[jefe.current.name] ?? 0) + 1;
                antes = jefe.state;
            }
            r.segundos = Math.round(clock - inicio);
            r.segundosInmune = Math.round(r.segundosInmune);
            r.vidaMin = Math.round(vidaMin * 100) / 100;
            if (r.ganado) {
                r.pociones += bot.counters.potions - potionsBase;
                break;
            }
            if (!w.player.alive || w.outcome === 'defeat') caer();
            else {
                r.nota = `intento ${r.intentos}: ${JEFE.segundosIntento} s sin acabar con él`;
                r.pociones += bot.counters.potions - potionsBase;
                // El jefe se queda; el siguiente intento empieza con uno nuevo.
                w.enemies.remove(jefe.id);
            }
        }
        return r;
    }
}

export function clasesJugables(data: GameData = loadGameData()): string[] {
    return Object.keys(data.rpg.classes);
}
