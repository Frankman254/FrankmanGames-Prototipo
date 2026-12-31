// Retos de combate (creador, 2026-12-31): al empezar un combate de verdad sale uno, y ganarlo jugando
// bien multiplica la experiencia y el botín de ese combate. Lógica pura: el mundo cuenta lo que pasa.
// Datos en `data/rpg/challenges.json`.
import raw from '../../data/rpg/challenges.json';
import type { Rng } from '../core/rng';

export type ChallengeId = 'piel_entera' | 'pies_ligeros' | 'de_un_tiron' | 'en_cadena' | 'repertorio' | 'a_palo_seco';

export interface ChallengeDef {
    nombre: string;
    /** `{n}` = lo que hay que cumplir en este combate. */
    texto: string;
    umbral: number;
    /** El mismo límite contra un jefe; sin él, el reto no sale con jefe. */
    jefeUmbral?: number;
    /** `de_un_tiron`: segundos de más por cada enemigo. */
    porEnemigo?: number;
    /** Enemigos que hacen falta para que salga. */
    minimo?: number;
    xp: number;
    botin: number;
}

export interface ChallengeRules {
    enemigosMinimos: number;
    retosNormales: number;
    retosJefe: number;
    retos: Record<ChallengeId, ChallengeDef>;
}

export const CHALLENGES = raw as unknown as ChallengeRules;
const IDS = Object.keys(CHALLENGES.retos) as ChallengeId[];

/** Lo que enseñan el combate y la ventana de botín. */
export interface ChallengeView {
    id: string;
    name: string;
    text: string;
    n: number;
    /** Lo que se lleva hecho, si el reto cuenta algo. */
    now: number | null;
    broken: boolean;
    xp: number;
    loot: number;
}

export interface ChallengeResult {
    name: string;
    won: boolean;
    xp: number;
    loot: number;
}

/** Los retos de un combate, desde que salen hasta que acaba. */
export class ChallengeRun {
    private readonly foes = new Set<number>();
    private kills = 0;
    private sinceKill = 0;
    private worstGap = 0;
    private seconds = 0;
    private lost = 0;
    private warnedHits = 0;
    private usedItem = false;
    private readonly spells = new Set<string>();

    constructor(
        readonly ids: readonly ChallengeId[],
        private readonly boss: boolean,
        private readonly rules: ChallengeRules = CHALLENGES,
    ) {}

    /** Enemigos que pelean ahora: los que se suman cuentan para el tiempo y para ganar. */
    tick(dt: number, foes: readonly number[]): void {
        for (const id of foes) this.foes.add(id);
        this.seconds += foes.length > 0 ? dt : 0;
        if (this.kills > 0 && foes.length > 0) {
            this.sinceKill += dt;
            this.worstGap = Math.max(this.worstGap, this.sinceKill);
        }
    }

    kill(): void {
        this.kills++;
        this.sinceKill = 0;
    }

    /** Vida perdida, como parte de la máxima. `warned` = venía de un ataque avisado. */
    hurt(fraction: number, warned: boolean): void {
        this.lost += Math.max(0, fraction);
        if (warned) this.warnedHits++;
    }

    cast(spell: string): void {
        this.spells.add(spell);
    }

    item(): void {
        this.usedItem = true;
    }

    limit(id: ChallengeId): number {
        const def = this.rules.retos[id];
        const base = this.boss ? (def.jefeUmbral ?? def.umbral) : def.umbral;
        return base + (def.porEnemigo ?? 0) * this.foes.size;
    }

    /** ¿Ya no se puede cumplir? */
    private broken(id: ChallengeId): boolean {
        const n = this.limit(id);
        switch (id) {
            case 'piel_entera':
                return this.lost * 100 >= n;
            case 'pies_ligeros':
                return this.warnedHits > n;
            case 'de_un_tiron':
                return this.seconds > n;
            case 'en_cadena':
                return this.worstGap > n;
            case 'a_palo_seco':
                return this.usedItem;
            case 'repertorio':
                return false;
        }
    }

    private now(id: ChallengeId): number | null {
        switch (id) {
            case 'piel_entera':
                return Math.round(this.lost * 100);
            case 'pies_ligeros':
                return this.warnedHits;
            case 'de_un_tiron':
                return Math.floor(this.seconds);
            case 'en_cadena':
                return this.kills > 0 ? Math.floor(this.sinceKill) : 0;
            case 'repertorio':
                return this.spells.size;
            case 'a_palo_seco':
                return null;
        }
    }

    views(): ChallengeView[] {
        return this.ids.map((id) => {
            const def = this.rules.retos[id];
            return {
                id,
                name: def.nombre,
                text: def.texto,
                n: this.limit(id),
                now: this.now(id),
                broken: this.broken(id),
                xp: def.xp,
                loot: def.botin,
            };
        });
    }

    /** Al acabar: sin tumbarlos a todos no hay premio (si uno se escapa o te vas, se pierde). */
    finish(allDown: boolean): ChallengeResult[] {
        return this.ids.map((id) => {
            const def = this.rules.retos[id];
            const done = id !== 'repertorio' || this.spells.size >= this.limit(id);
            return { name: def.nombre, won: allDown && done && !this.broken(id), xp: def.xp, loot: def.botin };
        });
    }

    /** Ids de todos los que entraron en el combate. */
    get engaged(): ReadonlySet<number> {
        return this.foes;
    }
}

/**
 * Sortea los retos de un combate. `spells` = hechizos que puede usar ahora: «Repertorio» solo sale con
 * uno de sobra. `last` = los del combate anterior, que no se repiten si hay otros.
 */
export function pickChallenges(
    rng: Rng,
    foes: number,
    boss: boolean,
    spells: number,
    last: readonly ChallengeId[] = [],
    rules: ChallengeRules = CHALLENGES,
): ChallengeId[] {
    if (!boss && foes < rules.enemigosMinimos) return [];
    const fits = IDS.filter((id) => {
        const def = rules.retos[id];
        if (boss && def.jefeUmbral === undefined) return false;
        if (!boss && foes < (def.minimo ?? 0)) return false;
        return id !== 'repertorio' || spells > (boss ? def.jefeUmbral! : def.umbral);
    });
    const fresh = fits.filter((id) => !last.includes(id));
    const want = boss ? rules.retosJefe : rules.retosNormales;
    const pool = fresh.length >= want ? fresh : fits;
    const out: ChallengeId[] = [];
    while (out.length < want && pool.length > 0) out.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]!);
    return out;
}

/** Lo que suman los cumplidos. */
export function challengeBonus(results: readonly ChallengeResult[]): { xp: number; loot: number } {
    return results.reduce((t, r) => (r.won ? { xp: t.xp + r.xp, loot: t.loot + r.loot } : t), { xp: 0, loot: 0 });
}
