// SRV-01 (creador, 2026-12-24): quién ayudó a matar a cada enemigo y cuánto le toca.
// Regla del creador (`docs/diseno/00_DECISIONES.md`): en grupo de jugadores, el total repartido
// nunca supera la XP del monstruo. El peso de cada aporte es el de `data/rpg/spoils.json`.
import { shares, type Contribution, type SpoilsRules } from '../rpg/spoils';

/** Aportes de cada participante contra cada enemigo vivo. */
export class ContributionLedger {
    private readonly byEnemy = new Map<number, Map<number, Contribution>>();

    private entry(enemyId: number, playerId: number): Contribution {
        let m = this.byEnemy.get(enemyId);
        if (!m) this.byEnemy.set(enemyId, (m = new Map()));
        let c = m.get(playerId);
        if (!c) m.set(playerId, (c = { damage: 0, healing: 0, time: 0 }));
        return c;
    }

    damage(enemyId: number, playerId: number, amount: number): void {
        if (amount > 0) this.entry(enemyId, playerId).damage += amount;
    }

    /** Curar a quien pelea cuenta contra todos los enemigos que ese aliado tiene encima. */
    healing(playerId: number, healedId: number, amount: number): void {
        if (amount <= 0) return;
        for (const [enemyId, m] of this.byEnemy) if (m.has(healedId)) this.entry(enemyId, playerId).healing += amount;
    }

    /** Aportes contra un enemigo; se olvidan al pedirlos (murió). */
    take(enemyId: number): Map<number, Contribution> {
        const m = this.byEnemy.get(enemyId) ?? new Map<number, Contribution>();
        this.byEnemy.delete(enemyId);
        return m;
    }

    forgetEnemy(enemyId: number): void {
        this.byEnemy.delete(enemyId);
    }

    forgetPlayer(playerId: number): void {
        for (const m of this.byEnemy.values()) m.delete(playerId);
    }
}

/** Fracción de XP de cada uno: su parte, con el mínimo de las reglas, sin que la suma pase de 1. */
export function xpFractions(
    parts: ReadonlyMap<number, Contribution>,
    rules: Pick<SpoilsRules, 'weights' | 'minXpShare'>,
): { share: Map<number, number>; xp: Map<number, number> } {
    const raw = shares(new Map([...parts].map(([id, c]) => [String(id), c])), rules.weights);
    const share = new Map([...raw].map(([id, s]) => [Number(id), s]));
    const xp = new Map([...share].map(([id, s]) => [id, s > 0 ? Math.max(rules.minXpShare, s) : 0]));
    let total = 0;
    for (const v of xp.values()) total += v;
    if (total > 1) for (const [id, v] of xp) xp.set(id, v / total);
    return { share, xp };
}

/** Redondea la XP hacia abajo y reparte lo que sobra sin pasar de `pool`. */
export function splitXp(pool: number, fractions: ReadonlyMap<number, number>): Map<number, number> {
    const rows = [...fractions].map(([id, f]) => ({ id, xp: Math.floor(pool * f), rest: (pool * f) % 1 }));
    let sum = 0;
    for (const f of fractions.values()) sum += f;
    let left = Math.floor(pool * sum + 1e-9) - rows.reduce((n, r) => n + r.xp, 0);
    for (const r of [...rows].sort((a, b) => b.rest - a.rest || a.id - b.id)) {
        if (left <= 0) break;
        r.xp++;
        left--;
    }
    return new Map(rows.map((r) => [r.id, r.xp]));
}
