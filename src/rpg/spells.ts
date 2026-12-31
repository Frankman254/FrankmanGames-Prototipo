// Libro de hechizos (conocidos con rango + barra) y hechizos «compilados»: la
// definición con el rango aplicado y sus efectos ya instanciados.
// Cualquier clase puede equipar cualquier hechizo que conozca si tiene el nivel
// que pide (`unlockLevel`, PROPUESTA).
import type { AreaDef, ContentDb, SpellDef } from './contracts';
import type { RpgContent } from './content';
import { BonusVsStatusEffect, createEffect, TrapEffect, ZoneEffect, type Effect } from './effects';

export type LearnResult = { kind: 'learned' } | { kind: 'rankUp'; rank: number } | { kind: 'maxed' };

/** Nivel requerido para poner un hechizo en la barra (y, en su clase, para aprenderlo solo). */
export function requiredLevel(def: SpellDef): number {
    return def.unlockLevel ?? 1;
}

/**
 * Filas de la barra que se ven en una partida nueva (`loadVisibleRows` de
 * `src/ui/menus/hud.ts`). REB-10: el kit de inicio no puede caer en una fila oculta.
 */
export const HOTBAR_ROWS_AT_START = 2;

/** Orden en que se llena la barra: alterna filas visibles (Q, A, W, S…). Con 3 filas alterna las tres. */
export function hotbarFillOrder(size: number, visibleRows = HOTBAR_ROWS_AT_START, row = 10): number[] {
    const out: number[] = [];
    const rows = Math.min(visibleRows, Math.ceil(size / row));
    // Interleaved: posición 0 de cada fila, luego 1 de cada fila, etc.
    for (let col = 0; col < row && out.length < size; col++) {
        for (let r = 0; r < rows; r++) {
            const idx = r * row + col;
            if (idx < size) out.push(idx);
        }
    }
    // Si quedan huecos sin cubrir, añádelos al final.
    for (let i = out.length; i < size; i++) {
        out.push(i);
    }
    return out;
}

export class Spellbook {
    readonly known = new Map<string, number>();
    readonly hotbar: (string | null)[];
    /**
     * Nivel del portador. Un hechizo conocido con requisito mayor se queda en el
     * libro (se puede aprender antes con un pergamino) pero no entra en la barra.
     */
    level = 1;

    constructor(
        private readonly content: ContentDb,
        hotbarSize: number,
    ) {
        this.hotbar = new Array<string | null>(hotbarSize).fill(null);
    }

    rank(spellId: string): number {
        return this.known.get(spellId) ?? 0;
    }

    /** null si se puede equipar ya; si no, el motivo para el jugador. */
    equipBlock(spellId: string): string | null {
        const def = this.content.spells[spellId];
        if (!def) return 'Hechizo desconocido';
        if (!this.known.has(spellId)) return 'Hechizo no aprendido';
        const need = requiredLevel(def);
        return this.level < need ? `Requiere nivel ${need}` : null;
    }

    private firstFreeSlot(): number {
        return hotbarFillOrder(this.hotbar.length).find((i) => this.hotbar[i] === null) ?? -1;
    }

    /** Pone en huecos libres los hechizos conocidos que acaban de cumplir el nivel. */
    slotNewlyUsable(level: number): void {
        for (const id of this.known.keys()) {
            const def = this.content.spells[id];
            if (!def || requiredLevel(def) !== level || this.hotbar.includes(id)) continue;
            const free = this.firstFreeSlot();
            if (free < 0) return;
            this.hotbar[free] = id;
        }
    }

    /** Pone en huecos libres todo lo aprendido y usable que falta en la barra, por nivel de desbloqueo. */
    fillMissing(): { placed: number; left: number } {
        const missing = [...this.known.keys()]
            .filter((id) => !this.hotbar.includes(id) && this.equipBlock(id) === null)
            .sort((a, b) => requiredLevel(this.content.spells[a]!) - requiredLevel(this.content.spells[b]!));
        let placed = 0;
        for (const id of missing) {
            const free = this.firstFreeSlot();
            if (free < 0) break;
            this.hotbar[free] = id;
            placed++;
        }
        return { placed, left: missing.length - placed };
    }

    /** Aprende (rango 1, y a la barra si hay hueco y el nivel lo permite) o sube un rango. */
    learn(spellId: string): LearnResult {
        const def = this.content.spells[spellId];
        if (!def) throw new Error(`hechizo desconocido: ${spellId}`);
        const r = this.rank(spellId);
        if (r >= def.maxRank) return { kind: 'maxed' };
        if (r > 0) {
            this.known.set(spellId, r + 1);
            return { kind: 'rankUp', rank: r + 1 };
        }
        this.known.set(spellId, 1);
        const free = this.firstFreeSlot();
        if (free >= 0 && !this.hotbar.includes(spellId) && this.level >= requiredLevel(def))
            this.hotbar[free] = spellId;
        return { kind: 'learned' };
    }

    /**
     * Pone un hechizo conocido en un hueco (null = vaciar). Si ya estaba en otro
     * hueco, intercambia los dos.
     */
    assign(index: number, spellId: string | null): string | null {
        if (index < 0 || index >= this.hotbar.length) return 'Hueco fuera de la barra';
        if (spellId !== null) {
            const err = this.equipBlock(spellId);
            if (err) return err;
        }
        const prev = this.hotbar[index] ?? null;
        if (spellId !== null) {
            const at = this.hotbar.indexOf(spellId);
            if (at >= 0 && at !== index) this.hotbar[at] = prev;
        }
        this.hotbar[index] = spellId;
        return null;
    }

    view(): { known: { spellId: string; rank: number }[]; hotbar: (string | null)[] } {
        return { known: [...this.known].map(([spellId, rank]) => ({ spellId, rank })), hotbar: [...this.hotbar] };
    }
}

/** Hechizo listo para lanzar con su rango. */
export interface CompiledSpell {
    id: string;
    name: string;
    /** null = ataque básico del arma. */
    def: SpellDef | null;
    rank: number;
    cost: number;
    cooldown: number;
    globalCooldown: number;
    castTime: number;
    range: number;
    area: AreaDef;
    projectileSpeed: number | null;
    critChance: number;
    critBonus: number;
    /** Multiplicador de los números de los efectos por el rango. */
    power: number;
    effects: Effect[];
}

/** Escala las dimensiones de un área por un multiplicador de rango. */
export function scaleAreaDef(a: AreaDef, scale: number): AreaDef {
    if (scale <= 1) return a;
    switch (a.type) {
        case 'circle':
            return { ...a, radius: a.radius * scale };
        case 'cross':
            return { ...a, arm: a.arm * scale };
        case 'cone':
            return { ...a, length: a.length * scale };
        case 'line':
            return { ...a, length: a.length * scale };
        case 'square':
            return { ...a, size: a.size * scale };
        case 'star':
            return { ...a, arm: a.arm * scale };
        default:
            return a;
    }
}

/** Cuánto encarece los hechizos el nivel: a más reserva, más cuesta lanzar (creador, 2026-12-24). */
export function levelCostFactor(content: Pick<ContentDb, 'progression'>, level: number): number {
    return 1 + (content.progression.spellCostPerLevel ?? 0) * Math.max(0, level - 1);
}

/** Lo que cuesta lanzar el hechizo con ese rango y ese nivel: lo mismo en el juego, la ficha y la barra. */
export function spellCost(
    content: Pick<ContentDb, 'progression'>,
    def: Pick<SpellDef, 'resourceCost' | 'perRank'>,
    rank: number,
    level: number,
): number {
    const dearer = 1 + (def.perRank.costPercent * Math.max(0, rank - 1)) / 100;
    if (def.resourceCost <= 0) return 0;
    const scale = content.progression.spellCostScale ?? 1;
    return Math.max(1, Math.round(def.resourceCost * scale * dearer * levelCostFactor(content, level)));
}

/** Enfriamiento propio con ese rango: cada rango lo acorta (creador, 2026-12-29). */
export function spellCooldown(def: Pick<SpellDef, 'cooldown' | 'perRank'>, rank: number): number {
    const less = ((def.perRank.cooldownPercent ?? 0) * Math.max(0, rank - 1)) / 100;
    return Math.round(def.cooldown * Math.max(0, 1 - less) * 100) / 100;
}

/** Por rango sobre 1: +effectPercent % de efecto, +costPercent % de coste y −cooldownPercent % de espera. */
export function compileSpell(content: RpgContent, def: SpellDef, rank: number, level = 1): CompiledSpell {
    const extra = Math.max(0, rank - 1);
    const areaScale = def.perRank.areaPercent ? 1 + (def.perRank.areaPercent * extra) / 100 : 1;
    return {
        id: def.id,
        name: def.name,
        def,
        rank,
        cost: spellCost(content, def, rank, level),
        cooldown: spellCooldown(def, rank),
        globalCooldown: def.globalCooldown,
        castTime: def.castTime,
        range: def.range,
        area: areaScale > 1 ? scaleAreaDef(def.area, areaScale) : def.area,
        projectileSpeed: def.projectileSpeed,
        critChance: def.critChance,
        critBonus: def.critBonus,
        power: 1 + (def.perRank.effectPercent * extra) / 100,
        effects: withSpellElement(
            def,
            def.effects.map((e) => atRank(createEffect(e, content), rank)),
        ),
    };
}

/** Dice a un efecto (y a los que lleva dentro una zona o una trampa) con qué rango se lanza. */
function atRank(e: Effect, rank: number): Effect {
    e.rank = rank;
    if (e instanceof ZoneEffect || e instanceof TrapEffect) for (const c of e.children) atRank(c, rank);
    return e;
}

/** El daño extra contra un estado sale del mismo elemento que el daño del hechizo (si no lo fija el dato). */
function withSpellElement(def: SpellDef, effects: Effect[]): Effect[] {
    const dmg = def.effects.find((e) => e.type === 'damage');
    for (const e of effects)
        if (e instanceof BonusVsStatusEffect && !e.element && dmg?.type === 'damage') e.element = dmg.element;
    return effects;
}
