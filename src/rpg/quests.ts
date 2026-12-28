// Misiones y diálogos (Slice 06). Como el resto de `src/rpg/`: la *definición*
// sale de `data/rpg/quests.json` y `npcs.json`, y aquí vive la *instancia*
// (progreso de cada misión, conversación abierta).
//
// - Cada tipo de objetivo es una subclase de `QuestObjective` registrada en
//   `OBJECTIVE_TYPES`; un tipo nuevo no toca el diario ni la interfaz.
// - El diario (`QuestLog`) recibe señales del mundo (enemigo abatido, captura,
//   PNJ con el que se habla, posición) y avisa con `SessionEvent`.
// - La conversación (`Conversation`) recorre el árbol de `npcs.json` y añade
//   sola las opciones de las misiones que el PNJ da o recibe, y «Comerciar».
// Nada de DOM ni de render.
import type { Character } from './character';
import { fail, OK } from './character';
import type { RpgContent } from './content';
import { linearPhases, walkQuest, type QuestPhaseDef, type QuestWalk } from './questGraph';
import type {
    CommandResult,
    DialogueAction,
    DialogueCondition,
    DialogueOptionKind,
    DialogueView,
    ItemInstance,
    NpcDef,
    NpcMarker,
    NpcMarkerState,
    PracticeOrder,
    QuestDef,
    QuestObjectiveDef,
    QuestSaveData,
    QuestState,
    QuestView,
    StoryGateView,
} from './contracts';

/** Principal = cadena de un acto («Acto I · …»). */
export function isMainQuest(d: Pick<QuestDef, 'chain'>): boolean {
    return d.chain?.startsWith('Acto') ?? false;
}

// ─── Objetivos ──────────────────────────────────────────────────────────────

/** Lo que el mundo y la sesión cuentan al diario. */
export type QuestSignal =
    | { type: 'kill'; archetype: string }
    | { type: 'fish'; itemId: string | null }
    | { type: 'talk'; npcId: string }
    | { type: 'position'; x: number; y: number; night?: boolean }
    /** PN1-26: se entró en el piso `floor` (0-indexado) de una mazmorra; `last` = es su fondo. */
    | { type: 'dungeon'; dungeonId: string; floor: number; last: boolean };

export abstract class QuestObjective<D extends QuestObjectiveDef = QuestObjectiveDef> {
    constructor(readonly def: D) {}

    get text(): string {
        return this.def.text;
    }

    abstract get required(): number;

    /**
     * Cuánto avanza con esta señal (0 = no le afecta). El diario sólo pregunta a
     * los objetivos abiertos: los de antes ya están cumplidos (PN1-04).
     */
    progressFrom(_s: QuestSignal, _c?: Character): number {
        return 0;
    }

    /** Progreso actual. Por defecto el guardado; los de recoger miran la mochila. */
    current(stored: number, _c: Character): number {
        return Math.min(stored, this.required);
    }

    /** Se cuenta en la mochila (no se guarda y puede retroceder). */
    get live(): boolean {
        return false;
    }
}

type Def<T extends QuestObjectiveDef['type']> = Extract<QuestObjectiveDef, { type: T }>;

export class KillObjective extends QuestObjective<Def<'kill'>> {
    get required(): number {
        return this.def.count;
    }
    override progressFrom(s: QuestSignal): number {
        return s.type === 'kill' && this.def.archetypes.includes(s.archetype) ? 1 : 0;
    }
}

export class CollectObjective extends QuestObjective<Def<'collect'>> {
    get required(): number {
        return this.def.count;
    }
    override current(_stored: number, c: Character): number {
        return Math.min(c.inventory.count(this.def.itemId), this.def.count);
    }
    override get live(): boolean {
        return true;
    }
}

export class FishObjective extends QuestObjective<Def<'fish'>> {
    get required(): number {
        return this.def.count;
    }
    override progressFrom(s: QuestSignal): number {
        if (s.type !== 'fish' || s.itemId === null) return 0;
        return this.def.itemIds.length === 0 || this.def.itemIds.includes(s.itemId) ? 1 : 0;
    }
}

/**
 * Hablar con un PNJ. Como cualquier objetivo, cuenta sólo cuando lo de antes está
 * hecho ("ve y cuéntaselo"). Con `itemId`, además hay que llevarlo encima.
 */
export class TalkObjective extends QuestObjective<Def<'talk'>> {
    get required(): number {
        return 1;
    }
    override progressFrom(s: QuestSignal, c?: Character): number {
        if (s.type !== 'talk' || s.npcId !== this.def.npcId) return 0;
        const item = this.def.itemId;
        return item === undefined || (c !== undefined && c.inventory.count(item) > 0) ? 1 : 0;
    }
}

export class ReachObjective extends QuestObjective<Def<'reach'>> {
    get required(): number {
        return 1;
    }
    override progressFrom(s: QuestSignal): number {
        if (s.type !== 'position') return 0;
        if (this.def.night && !s.night) return 0;
        const dx = s.x - this.def.x;
        const dy = s.y - this.def.y;
        return dx * dx + dy * dy <= this.def.radius * this.def.radius ? 1 : 0;
    }
}

const within = (s: { x: number; y: number }, p: { x: number; y: number }, r: number): boolean =>
    (s.x - p.x) ** 2 + (s.y - p.y) ** 2 <= r * r;

/**
 * REB-04 · Dejar algo a cambio: cuenta al llegar al sitio con lo que se deja en
 * la mochila. El diario lo quita de la mochila en ese momento.
 */
export class LeaveObjective extends QuestObjective<Def<'leave'>> {
    get required(): number {
        return 1;
    }
    override progressFrom(s: QuestSignal, c?: Character): number {
        if (s.type !== 'position' || !c) return 0;
        if (c.inventory.count(this.def.itemId) < this.def.count) return 0;
        return within(s, this.def, this.def.radius) ? 1 : 0;
    }
}

/** REB-04 · Seguir un rastro: los puntos se cuentan en orden; saltarse uno no vale. */
export class RouteObjective extends QuestObjective<Def<'route'>> {
    get required(): number {
        return this.def.points.length;
    }
    /** Se llama con el progreso guardado: avanza sólo si está en el siguiente punto. */
    stepFrom(s: QuestSignal, done: number): number {
        if (s.type !== 'position') return 0;
        const next = this.def.points[done];
        return next && within(s, next, this.def.radius) ? 1 : 0;
    }
}

/** PN1-26 · Llegar a un piso de una mazmorra o, sin `floor`, a su fondo. */
export class DungeonObjective extends QuestObjective<Def<'dungeon'>> {
    get required(): number {
        return 1;
    }
    override progressFrom(s: QuestSignal): number {
        if (s.type !== 'dungeon' || s.dungeonId !== this.def.dungeon) return 0;
        return (this.def.floor === undefined ? s.last : s.floor >= this.def.floor) ? 1 : 0;
    }
}

/** Registro: un tipo de objetivo nuevo = una subclase más y su entrada aquí. */
const OBJECTIVE_TYPES: { [K in QuestObjectiveDef['type']]: (d: Def<K>) => QuestObjective } = {
    kill: (d) => new KillObjective(d),
    collect: (d) => new CollectObjective(d),
    fish: (d) => new FishObjective(d),
    talk: (d) => new TalkObjective(d),
    reach: (d) => new ReachObjective(d),
    leave: (d) => new LeaveObjective(d),
    route: (d) => new RouteObjective(d),
    dungeon: (d) => new DungeonObjective(d),
};

export function createObjective(def: QuestObjectiveDef): QuestObjective {
    return (OBJECTIVE_TYPES[def.type] as (d: QuestObjectiveDef) => QuestObjective)(def);
}

// ─── Diario ─────────────────────────────────────────────────────────────────

/** Lo que el diario pide al mundo cuando hay uno (opcional). */
export interface QuestHooks {
    /** Pone `count` enemigos de ese arquetipo alrededor de un punto (objetivos de matar con `spawn`). */
    spawn?(archetype: string, count: number, at: { x: number; y: number }, radius: number, levelMax?: number): void;
    /** Deja en el suelo lo que no cupo en la mochila. */
    drop?(inst: ItemInstance): void;
}

class ActiveQuest {
    readonly objectives: QuestObjective[];
    readonly progress: number[];
    /** Último progreso avisado de cada objetivo (para avisar sólo de cambios). */
    readonly seen: number[];
    /** Objetivos de matar cuyos enemigos ya se pidieron al mundo (no se guarda). */
    readonly spawned: boolean[];
    /** PN1-12: qué objetos de misión (`def.grants`) ya se dieron (se guarda). */
    readonly granted: boolean[];
    wasReady = false;

    /** PN1-08: fases de la misión (sin `phases` en los datos, una por objetivo, en orden). */
    readonly phases: QuestPhaseDef[];

    constructor(
        readonly def: QuestDef,
        progress: number[] = [],
        /** Condiciones de las salidas de fase (las mismas que las de los diálogos). */
        private readonly holds: (list: readonly DialogueCondition[]) => boolean = () => true,
    ) {
        this.objectives = def.objectives.map(createObjective);
        this.phases = def.phases ?? linearPhases(this.objectives.length);
        this.progress = this.objectives.map((o, i) =>
            o.live ? 0 : Math.max(0, Math.min(o.required, Math.floor(progress[i] ?? 0))),
        );
        this.seen = this.progress.slice();
        this.spawned = this.objectives.map(() => false);
        this.granted = (def.grants ?? []).map(() => false);
    }

    /** PN1-12: ¿toca ya dar el objeto `g`? Al aceptar, o cuando se cumple su objetivo. */
    grantDue(g: number, c: Character): boolean {
        const after = this.def.grants![g]!.after;
        return after === undefined || this.current(after, c) >= this.objectives[after]!.required;
    }

    /** Lo que marca el objetivo por sí solo, sin mirar el orden. */
    private raw(i: number, c: Character): number {
        return this.objectives[i]!.current(this.progress[i]!, c);
    }

    /** PN1-08: el camino por las fases con lo que ya está cumplido. */
    walk(c: Character): QuestWalk {
        return walkQuest(
            this.phases,
            this.objectives.length,
            (i) => this.raw(i, c) >= this.objectives[i]!.required,
            this.holds,
        );
    }

    /**
     * PN1-04 (creador, 2026-12-15): los objetivos van en orden. Uno está abierto
     * cuando su fase es la que toca (o ya lo cumpliste en el camino); hasta entonces no
     * cuenta nada (caso de la anguila: «enséñasela a Nena» no vale antes de pescarla).
     */
    open(i: number, c: Character): boolean {
        return this.walk(c).open[i] === true;
    }

    current(i: number, c: Character): number {
        return this.open(i, c) ? this.raw(i, c) : this.objectives[i]!.live ? 0 : this.progress[i]!;
    }

    done(i: number, c: Character): boolean {
        return this.open(i, c) && this.raw(i, c) >= this.objectives[i]!.required;
    }

    /** MIS-RESPUESTAS-01: lo que contesta un PNJ al que te mandaron a preguntar, ya cumplido el encargo. */
    replyOf(npcId: string, c: Character): string | null {
        const i = this.objectives.findIndex(
            ({ def: o }, k) => o.type === 'talk' && o.npcId === npcId && o.reply !== undefined && this.done(k, c),
        );
        const o = this.objectives[i]?.def;
        return o?.type === 'talk' ? (o.reply ?? null) : null;
    }

    /** Objetivos de la fase en curso que faltan (vacío = lista para entregar). */
    pending(c: Character): number[] {
        const p = this.walk(c).current;
        return p ? p.objectives.filter((i) => this.raw(i, c) < this.objectives[i]!.required) : [];
    }

    /** El primer objetivo abierto que falta (null = todos cumplidos). */
    step(c: Character): number | null {
        return this.pending(c)[0] ?? null;
    }

    ready(c: Character): boolean {
        return this.walk(c).current === null;
    }
}

export class QuestLog {
    private readonly active = new Map<string, ActiveQuest>();
    private readonly completed = new Set<string>();
    private trackedId: string | null = null;
    private refreshing = false;
    /** RUMBO-01: banderas de historia (se guardan con las misiones). */
    private readonly flags = new Set<string>();

    constructor(
        private readonly content: RpgContent,
        private readonly character: Character,
        public hooks: QuestHooks = {},
    ) {}

    private def(id: string): QuestDef | null {
        return this.content.quests[id] ?? null;
    }

    state(questId: string): QuestState {
        if (this.completed.has(questId)) return 'completed';
        const a = this.active.get(questId);
        if (a) return a.ready(this.character) ? 'ready' : 'active';
        const d = this.def(questId);
        if (!d) return 'locked';
        if (d.classes.length > 0 && !d.classes.includes(this.character.classDef.id)) return 'locked';
        if (this.character.level < d.minLevel) return 'locked';
        return d.requires.every((r) => this.completed.has(r)) ? 'available' : 'locked';
    }

    accept(questId: string): CommandResult {
        const d = this.def(questId);
        if (!d) return fail('Misión desconocida');
        const st = this.state(questId);
        if (st === 'active' || st === 'ready') return fail('Ya la tienes');
        if (st === 'completed') return fail('Ya la completaste');
        if (st === 'locked') {
            if (d.classes.length > 0 && !d.classes.includes(this.character.classDef.id))
                return fail('No es un encargo para tu clase');
            return fail(this.character.level < d.minLevel ? `Necesitas nivel ${d.minLevel}` : 'Todavía no');
        }
        const a = new ActiveQuest(d, [], (list) => this.holdsAll(list));
        this.active.set(questId, a);
        this.trackedId ??= questId;
        this.character.emit({ type: 'questAccepted', questId });
        // Lo que ya llevas en la mochila cuenta desde el principio; los enemigos del
        // primer objetivo abierto se piden aquí (refresh → spawnFor).
        this.refresh();
        this.character.emit({ type: 'changed' });
        return OK;
    }

    abandon(questId: string): CommandResult {
        if (!this.active.delete(questId)) return fail('No tienes esa misión');
        if (this.trackedId === questId) this.trackedId = this.firstActive();
        this.character.emit({ type: 'questAbandoned', questId });
        this.character.emit({ type: 'changed' });
        return OK;
    }

    /** Entregar: consume lo que se entrega, da las recompensas y abre la siguiente de la cadena. */
    turnIn(questId: string, npcId?: string): CommandResult {
        const a = this.active.get(questId);
        if (!a) return fail('No tienes esa misión');
        const d = a.def;
        if (npcId !== undefined && npcId !== d.turnIn) return fail('No es a quien hay que entregarla');
        const c = this.character;
        if (!a.ready(c)) return fail('Aún no has terminado');
        // Primero se cierra la misión, para que los avisos de la mochila no la vean.
        this.active.delete(questId);
        this.completed.add(questId);
        if (this.trackedId === questId) this.trackedId = this.firstActive();
        a.objectives.forEach((o) => {
            if (o.def.type === 'collect' && o.def.consume) this.removeItems(o.def.itemId, o.def.count, questId);
        });
        // PN1-12: los objetos de misión se entregan con ella; los de recuerdo se quedan.
        d.grants?.forEach((g, i) => {
            if (a.granted[i] && !g.keep) this.removeItems(g.itemId, g.quantity, questId);
        });
        // PN1-10: «Misión cumplida» antes que lo que da, para que el chat se lea en orden.
        c.emit({ type: 'questCompleted', questId });
        const r = d.rewards;
        if (r.gold > 0) c.addGold(r.gold);
        for (const it of r.items) {
            const inst = c.items.create(it.itemId, it.quantity);
            const left = c.pickUp(inst, true);
            if (left > 0) this.hooks.drop?.(inst);
        }
        if (r.learnSpell) c.learnSpell(r.learnSpell);
        // La XP al final: un nivel nuevo puede desbloquear la siguiente misión.
        if (r.xp > 0) c.gainXp(r.xp);
        c.emit({ type: 'changed' });
        return OK;
    }

    /** Señal del mundo: avanza los objetivos a los que afecta. */
    signal(s: QuestSignal): void {
        const c = this.character;
        let any = false;
        for (const a of this.active.values()) {
            a.objectives.forEach((o, i) => {
                if (o.live || a.progress[i]! >= o.required) return;
                // PN1-04: sólo avanza el objetivo abierto; lo de después espera.
                if (!a.open(i, c)) return;
                const add = o instanceof RouteObjective ? o.stepFrom(s, a.progress[i]!) : o.progressFrom(s, c);
                if (add > 0) {
                    a.progress[i] = Math.min(o.required, a.progress[i]! + add);
                    // Lo que se deja a cambio se queda en el sitio.
                    if (o.def.type === 'leave') this.removeItems(o.def.itemId, o.def.count, a.def.id);
                    any = true;
                }
            });
        }
        if (any) this.refresh();
    }

    /** Revisa el progreso (también el de la mochila) y avisa de lo que cambió. */
    refresh(): void {
        if (this.refreshing) return;
        this.refreshing = true;
        try {
            const c = this.character;
            for (const a of [...this.active.values()]) {
                a.objectives.forEach((o, i) => {
                    const cur = a.current(i, c);
                    if (cur === a.seen[i]) return;
                    a.seen[i] = cur;
                    c.emit({
                        type: 'questProgress',
                        questId: a.def.id,
                        objective: i,
                        text: o.text,
                        current: cur,
                        required: o.required,
                    });
                });
                this.grantFor(a);
                const ready = a.ready(c);
                if (ready && !a.wasReady) c.emit({ type: 'questReady', questId: a.def.id });
                a.wasReady = ready;
                // Un objetivo de matar que se acaba de abrir pide sus enemigos.
                this.spawnFor(a);
            }
        } finally {
            this.refreshing = false;
        }
    }

    /**
     * PN1-05 (creador, 2026-12-15). Signo sobre un PNJ, de más a menos importante:
     * - `ready` («?» encendido): cumpliste lo que tocaba y debes hablarle, para entregar
     *   o porque el objetivo abierto es hablar con él («saluda a Nena»).
     * - `available` («!»): tiene una misión para ti.
     * - `active` («?» apagado): una misión tuya acabará con él, pero aún falta algo.
     */
    markerState(npcId: string): NpcMarkerState | null {
        const c = this.character;
        let marker: NpcMarkerState | null = null;
        for (const d of Object.values(this.content.quests)) {
            const a = this.active.get(d.id);
            if (a) {
                if (a.ready(c)) {
                    if (d.turnIn === npcId) return 'ready';
                    continue;
                }
                let talks = false;
                for (const i of a.pending(c)) {
                    const o = a.objectives[i]!.def;
                    if (o.type !== 'talk' || o.npcId !== npcId) continue;
                    if (o.itemId === undefined || c.inventory.count(o.itemId) > 0) return 'ready';
                    talks = true;
                }
                if (talks || d.turnIn === npcId) marker ??= 'active';
                continue;
            }
            if (d.giver === npcId && this.state(d.id) === 'available') marker = 'available';
        }
        return marker;
    }

    /**
     * PN1-09: lo que dice un PNJ de una misión en curso. Quien la dio repite el encargo
     * (`progressText`); quien la recibe, si es otro, su propia línea (`waitText`). Al
     * cumplirla, quien la recibe dice `readyText`. null = no tiene nada que decir de ella.
     */
    lineFor(questId: string, npcId: string): string | null {
        const d = this.def(questId);
        if (!d) return null;
        const st = this.state(questId);
        if (st === 'ready') return d.turnIn === npcId ? (d.readyText ?? null) : null;
        if (st !== 'active') return null;
        const asked = this.active.get(questId)?.replyOf(npcId, this.character);
        if (asked) return asked;
        if (d.giver === npcId) return d.progressText;
        return d.turnIn === npcId ? (d.waitText ?? null) : null;
    }

    /**
     * PN1-09: el saludo de un PNJ según tus misiones. Primero lo que ya puedes entregarle,
     * luego lo que aún falta; dentro de cada grupo, la misión seguida va antes. Las demás
     * misiones del PNJ siguen en las opciones, cada una con su texto (no chocan).
     */
    greetingFor(npcId: string): { questId: string; text: string } | null {
        const ids = [...this.active.keys()];
        if (this.trackedId !== null && ids.includes(this.trackedId))
            ids.sort((a, b) => Number(b === this.trackedId) - Number(a === this.trackedId));
        for (const want of ['ready', 'active'] as const)
            for (const id of ids) {
                if (this.state(id) !== want) continue;
                const text = this.lineFor(id, npcId);
                if (text !== null) return { questId: id, text };
            }
        return null;
    }

    /** «!» o «?» encendido (el mapa todavía no pinta el «?» apagado). */
    markerFor(npcId: string): NpcMarker | null {
        const m = this.markerState(npcId);
        return m === 'active' ? null : m;
    }

    get tracked(): string | null {
        return this.trackedId;
    }

    track(questId: string | null): CommandResult {
        if (questId !== null && !this.active.has(questId)) return fail('Sólo se siguen misiones en curso');
        this.trackedId = questId;
        this.character.emit({ type: 'changed' });
        return OK;
    }

    view(questId: string): QuestView | null {
        const d = this.def(questId);
        if (!d) return null;
        const c = this.character;
        const a = this.active.get(questId);
        const st = this.state(questId);
        const list = a?.objectives ?? d.objectives.map(createObjective);
        // PN1-08: el camino tomado, la fase en curso y lo que sigue sin ramas; sin las ramas no elegidas.
        const visible = a
            ? a.walk(c).visible
            : walkQuest(d.phases ?? linearPhases(list.length), list.length, () => st === 'completed').visible;
        const objectives = list
            .map((o, i) => {
                const current = a ? a.current(i, c) : st === 'completed' ? o.required : 0;
                return { text: o.text, current, required: o.required, done: current >= o.required };
            })
            .filter((_, i) => visible[i]);
        const npc = (id: string): { id: string; name: string } => ({ id, name: this.content.npcs[id]?.name ?? id });
        return {
            id: d.id,
            name: d.name,
            summary: d.summary,
            chain: d.chain,
            state: st,
            giver: npc(d.giver),
            turnIn: npc(d.turnIn),
            objectives,
            rewards: d.rewards,
            tracked: this.trackedId === questId,
        };
    }

    /**
     * PRIN-NIVEL: la siguiente principal que ya tiene sus requisitos y solo espera nivel, y hasta
     * `max` secundarias que puedes hacer ya (disponibles o en curso), por cercanía a su PNJ.
     */
    storyGate(max = 3): StoryGateView | null {
        const c = this.character;
        const gate = Object.values(this.content.quests).find(
            (d) =>
                isMainQuest(d) &&
                !this.completed.has(d.id) &&
                !this.active.has(d.id) &&
                (d.classes.length === 0 || d.classes.includes(c.classDef.id)) &&
                d.requires.every((r) => this.completed.has(r)) &&
                c.level < d.minLevel,
        );
        if (!gate) return null;
        const npc = (id: string): { id: string; name: string } => ({ id, name: this.content.npcs[id]?.name ?? id });
        const at = this.content.npcs[gate.giver]?.position;
        const far = (id: string): number => {
            const p = this.content.npcs[id]?.position;
            return at && p ? Math.hypot(p.x - at.x, p.y - at.y) : Infinity;
        };
        const side = Object.values(this.content.quests)
            .filter((d) => !isMainQuest(d))
            .map((d) => ({ d, state: this.state(d.id) }))
            .filter(({ state }) => state === 'available' || state === 'active' || state === 'ready')
            .sort((a, b) => far(a.d.giver) - far(b.d.giver))
            .slice(0, max)
            .map(({ d, state }) => ({ id: d.id, name: d.name, state, giver: npc(d.giver) }));
        return {
            questId: gate.id,
            name: gate.name,
            chain: gate.chain,
            minLevel: gate.minLevel,
            level: c.level,
            giver: npc(gate.giver),
            side,
        };
    }

    /** Diario: en curso y por entregar primero (en orden de aceptación), luego completadas. */
    views(): QuestView[] {
        const ids = [...this.active.keys(), ...[...this.completed].filter((id) => !this.active.has(id))];
        return ids.map((id) => this.view(id)).filter((v): v is QuestView => v !== null);
    }

    /** Misiones que este PNJ da (disponibles), recibe (por entregar) o de las que sabe (en curso). */
    questsFor(npcId: string): { questId: string; state: QuestState; role: 'giver' | 'turnIn' }[] {
        const out: { questId: string; state: QuestState; role: 'giver' | 'turnIn' }[] = [];
        for (const d of Object.values(this.content.quests)) {
            const st = this.state(d.id);
            if (d.turnIn === npcId && (st === 'ready' || st === 'active'))
                out.push({ questId: d.id, state: st, role: 'turnIn' });
            else if (d.giver === npcId && (st === 'available' || st === 'active' || st === 'ready'))
                out.push({ questId: d.id, state: st, role: 'giver' });
        }
        return out;
    }

    /** Vuelve a poner los enemigos que faltan (al enlazar un mundo nuevo o cargar). */
    respawnTargets(): void {
        for (const a of this.active.values()) {
            a.spawned.fill(false);
            this.spawnFor(a);
        }
    }

    toSave(): QuestSaveData {
        return {
            active: [...this.active.values()].map((a) => ({
                questId: a.def.id,
                progress: a.progress.slice(),
                ...(a.def.grants ? { granted: a.granted.slice() } : {}),
            })),
            completed: [...this.completed],
            tracked: this.trackedId,
            ...(this.flags.size > 0 ? { flags: [...this.flags] } : {}),
        };
    }

    /** Carga un guardado (los de antes del Slice 06 no traen `quests`). Ignora misiones que ya no existen. */
    restore(data: QuestSaveData | undefined): void {
        this.active.clear();
        this.completed.clear();
        this.trackedId = null;
        this.flags.clear();
        if (!data) return;
        for (const f of data.flags ?? []) if (typeof f === 'string') this.flags.add(f);
        for (const id of data.completed ?? []) if (this.def(id)) this.completed.add(id);
        for (const q of data.active ?? []) {
            const d = this.def(q.questId);
            if (!d || this.completed.has(d.id)) continue;
            const a = new ActiveQuest(d, Array.isArray(q.progress) ? q.progress : [], (list) => this.holdsAll(list));
            a.objectives.forEach((_, i) => (a.seen[i] = a.current(i, this.character)));
            // PN1-12: un guardado sin `granted` da por dados los que ya tocaban (no se duplican).
            a.granted.forEach((_, i) => {
                a.granted[i] = Array.isArray(q.granted) ? q.granted[i] === true : a.grantDue(i, this.character);
            });
            a.wasReady = a.ready(this.character);
            this.active.set(d.id, a);
        }
        this.trackedId = data.tracked !== null && this.active.has(data.tracked) ? data.tracked : this.firstActive();
    }

    /** Avisa del motivo si una orden falló. Devuelve si salió bien. */
    report(r: CommandResult): boolean {
        if (!r.ok) this.character.emit({ type: 'message', text: r.reason });
        return r.ok;
    }

    /** ¿Se cumple una condición de diálogo? */
    holds(k: DialogueCondition): boolean {
        switch (k.type) {
            case 'quest':
                return k.states.includes(this.state(k.questId));
            case 'level':
                return this.character.level >= k.min && this.character.level <= k.max;
            case 'hasItem':
                return this.character.inventory.count(k.itemId) >= k.quantity;
            case 'class':
                return k.classes.includes(this.character.classDef.id);
            case 'not':
                return !this.holds(k.condition);
            case 'flag':
                return this.flags.has(k.flag);
        }
    }

    /** RUMBO-01: ¿está puesta esta bandera de historia? */
    hasFlag(flag: string): boolean {
        return this.flags.has(flag);
    }

    /** RUMBO-01: pone una bandera de historia (no se quitan). */
    setFlag(flag: string): void {
        this.flags.add(flag);
    }

    holdsAll(list: readonly DialogueCondition[]): boolean {
        return list.every((k) => this.holds(k));
    }

    private firstActive(): string | null {
        return this.active.keys().next().value ?? null;
    }

    /** PN1-04: pide los enemigos de los objetivos de matar abiertos, una vez por mundo. */
    private spawnFor(a: ActiveQuest): void {
        const spawn = this.hooks.spawn;
        if (!spawn) return;
        a.objectives.forEach((o, i) => {
            if (o.def.type !== 'kill' || !o.def.spawn || a.spawned[i]) return;
            if (!a.open(i, this.character)) return;
            const missing = o.required - a.progress[i]!;
            if (missing <= 0) return;
            a.spawned[i] = true;
            const { x, y, radius, levelMax, groups } = o.def.spawn;
            // REB-14 (creador, 2026-12-06: «Ambas cosas»): con tope de misión, tampoco pasan del nivel del jugador.
            const cap = levelMax === undefined ? undefined : Math.min(levelMax, this.character.level);
            const archetype = o.def.archetypes[0]!;
            const put = (n: number, at: { x: number; y: number }, r: number): void => {
                if (n <= 0) return;
                if (cap === undefined) spawn(archetype, n, at, r);
                else spawn(archetype, n, at, r, cap);
            };
            if (!groups) put(missing, { x, y }, radius);
            // DUENDES-01: repartidos por igual entre los grupos (6 en dos grupos → 3 y 3).
            else
                groups.forEach((g, gi) =>
                    put(Math.floor((missing * (gi + 1)) / groups.length) - Math.floor((missing * gi) / groups.length), g, g.radius),
                );
        });
    }

    /** PN1-12: da los objetos de misión que ya tocan (lo que no cabe cae al suelo). */
    private grantFor(a: ActiveQuest): void {
        const c = this.character;
        a.def.grants?.forEach((g, i) => {
            if (a.granted[i] || !a.grantDue(i, c)) return;
            a.granted[i] = true;
            const inst = c.items.create(g.itemId, g.quantity);
            const left = c.pickUp(inst, true);
            if (left > 0) this.hooks.drop?.(inst);
        });
    }

    /** Quita `count` unidades de un objeto, de las pilas que haga falta, y avisa (PN1-10). */
    private removeItems(itemId: string, count: number, questId: string): void {
        const inv = this.character.inventory;
        let left = count;
        for (const s of [...inv.slots]) {
            if (left <= 0) break;
            if (!s || s.itemId !== itemId) continue;
            const q = Math.min(left, s.quantity);
            inv.remove(s.uid, q);
            left -= q;
        }
        if (left < count) this.character.emit({ type: 'questItemsTaken', questId, itemId, quantity: count - left });
        this.character.checkPetCharm();
    }
}

// ─── Conversación ───────────────────────────────────────────────────────────

interface LiveOption {
    text: string;
    kind: DialogueOptionKind;
    /** Hace lo suyo y devuelve el nodo siguiente (null = cerrar). */
    run(): string | null;
}

/** Resultado de elegir una opción. */
export interface DialogueStep {
    view: DialogueView | null;
    /** La opción pedía abrir la tienda del mercader. */
    openShop: boolean;
    /** Clip extra que la opción pidió reproducir en el modelo del PNJ (o null). */
    clip: string | null;
    /** DUN-03: la opción pedía entrar en la cripta en un piso concreto (0-indexado). null = piso 1. */
    enterDungeon: number | null | undefined;
    /** PN1-26: id de la mazmorra de esa entrada; undefined = la Cripta. */
    enterDungeonId?: string;
    /** CLA-CRIPTA2: la opción pedía salir de la cripta. */
    leaveDungeon: boolean;
    /** PN1-06: la opción pedía subir a la lancha. */
    boardBoat?: boolean;
    /** SACO-01: orden al templo de práctica. */
    practice?: PracticeOrder;
}

const OFFER = '@offer:';
const PROGRESS = '@progress:';
const DONE = '@done:';

/**
 * Una conversación con un PNJ. Los nodos que empiezan por `@` son los que
 * genera el sistema de misiones (ofrecer, en curso, entregada).
 */
export class Conversation {
    readonly entry: string;
    private node: string;
    private shop = false;
    /** Clip que pidió la última opción elegida (se entrega en DialogueStep). */
    private clip: string | null = null;
    /** DUN-03: piso de cripta que pidió la última opción (se entrega en DialogueStep). */
    private enterDungeon: number | null | undefined = undefined;
    private enterDungeonId: string | undefined = undefined;
    private leave = false;
    private board = false;
    private practice: PracticeOrder | undefined = undefined;

    constructor(
        private readonly content: RpgContent,
        readonly npc: NpcDef,
        private readonly log: QuestLog,
    ) {
        const d = npc.dialogue;
        this.entry = (d.entry.find((e) => log.holdsAll(e.conditions)) ?? d.entry[0]!).node;
        this.node = this.entry;
    }

    get nodeId(): string {
        return this.node;
    }

    view(): DialogueView {
        const n = this.npc;
        const opts = this.options();
        let text: string;
        let questId: string | null = null;
        const greeting = this.node === this.entry ? this.log.greetingFor(n.id) : null;
        if (this.node.startsWith('@')) {
            questId = this.node.slice(this.node.indexOf(':') + 1);
            const q = this.content.quests[questId]!;
            text = this.node.startsWith(OFFER)
                ? q.offerText
                : this.node.startsWith(PROGRESS)
                  ? (this.log.lineFor(questId, n.id) ?? q.progressText)
                  : q.completeText;
        } else if (greeting) {
            // PN1-09: al llegar, el PNJ habla de lo que toca; sus opciones de siempre siguen ahí.
            questId = greeting.questId;
            text = greeting.text;
        } else text = n.dialogue.nodes[this.node]!.text;
        return {
            npcId: n.id,
            name: n.name,
            title: n.title,
            text,
            quest: questId ? this.log.view(questId) : null,
            options: opts.map((o, index) => ({ index, text: o.text, kind: o.kind })),
        };
    }

    choose(index: number): DialogueStep {
        const o = this.options()[index];
        if (!o) return { view: this.view(), openShop: false, clip: null, enterDungeon: undefined, leaveDungeon: false };
        this.shop = false;
        this.clip = null;
        this.enterDungeon = undefined;
        this.enterDungeonId = undefined;
        this.leave = false;
        this.board = false;
        this.practice = undefined;
        const next = o.run();
        const openShop = this.shop;
        const clip = this.clip;
        const enterDungeon = this.enterDungeon;
        const leaveDungeon = this.leave;
        const id = {
            ...(this.enterDungeonId === undefined ? {} : { enterDungeonId: this.enterDungeonId }),
            ...(this.board ? { boardBoat: true } : {}),
            ...(this.practice === undefined ? {} : { practice: this.practice }),
        };
        if (next === null) return { view: null, openShop, clip, enterDungeon, ...id, leaveDungeon };
        this.node = next;
        return { view: this.view(), openShop, clip, enterDungeon, ...id, leaveDungeon };
    }

    private options(): LiveOption[] {
        const out: LiveOption[] = [];
        const log = this.log;
        const node = this.node;
        const back: LiveOption = { text: 'Volver', kind: 'talk', run: () => this.entry };
        if (node.startsWith(OFFER)) {
            const id = node.slice(OFFER.length);
            if (log.state(id) === 'available')
                out.push({
                    text: 'Acepto',
                    kind: 'accept',
                    run: () => (log.report(log.accept(id)) ? this.entry : node),
                });
            out.push({ ...back, text: 'Ahora no' });
            return out;
        }
        if (node.startsWith(PROGRESS) || node.startsWith(DONE)) {
            out.push(back);
            out.push(this.bye());
            return out;
        }
        const def = this.npc.dialogue.nodes[node]!;
        for (const op of def.options) {
            if (!log.holdsAll(op.conditions)) continue;
            out.push({ text: op.text, kind: kindOf(op.actions), run: () => this.runActions(op.actions, op.next) });
        }
        if (node === this.entry) {
            const greeted = log.greetingFor(this.npc.id)?.questId ?? null;
            for (const q of log.questsFor(this.npc.id)) {
                const d = this.content.quests[q.questId]!;
                if (q.state === 'ready' && q.role === 'turnIn') {
                    // La primera: con cinco opciones a la vista, detrás de la charla podía quedar escondida.
                    out.unshift({
                        text: `Entregar: ${d.name}`,
                        kind: 'turnIn',
                        run: () => (log.report(log.turnIn(d.id, this.npc.id)) ? DONE + d.id : node),
                    });
                } else if (q.state === 'available') {
                    out.push({ text: d.name, kind: 'offer', run: () => OFFER + d.id });
                } else if (d.id !== greeted && log.lineFor(d.id, this.npc.id) !== null) {
                    // PN1-09: sólo si este PNJ tiene algo propio que decir de ella, y no lo dijo ya al saludar.
                    out.push({ text: `Sobre «${d.name}»…`, kind: 'progress', run: () => PROGRESS + d.id });
                }
            }
            if (this.npc.merchantId !== null)
                out.push({ text: 'Comerciar', kind: 'shop', run: () => this.runActions([{ type: 'openShop' }], null) });
        }
        out.push(this.bye());
        return out;
    }

    private bye(): LiveOption {
        return { text: 'Adiós', kind: 'bye', run: () => null };
    }

    private runActions(actions: readonly DialogueAction[], next: string | null): string | null {
        for (const a of actions) {
            if (a.type === 'acceptQuest' && !this.log.report(this.log.accept(a.questId))) return this.node;
            if (a.type === 'completeQuest' && !this.log.report(this.log.turnIn(a.questId, this.npc.id)))
                return this.node;
            if (a.type === 'openShop') this.shop = true;
            if (a.type === 'playClip') this.clip = a.clip;
            if (a.type === 'enterDungeon') {
                this.enterDungeon = a.floor;
                this.enterDungeonId = a.dungeon;
            }
            if (a.type === 'leaveDungeon') this.leave = true;
            if (a.type === 'boardBoat') this.board = true;
            if (a.type === 'practice') this.practice = a.order;
            if (a.type === 'setFlag') this.log.setFlag(a.flag);
        }
        return next;
    }
}

function kindOf(actions: readonly DialogueAction[]): DialogueOptionKind {
    if (actions.some((a) => a.type === 'openShop')) return 'shop';
    if (actions.some((a) => a.type === 'completeQuest')) return 'turnIn';
    if (actions.some((a) => a.type === 'acceptQuest')) return 'accept';
    return 'talk';
}
