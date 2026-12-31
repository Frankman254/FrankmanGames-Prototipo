// Lleva los retos del combate en curso (`src/rpg/challenges.ts`): los sortea al empezar, escucha los
// sucesos del mundo y, al ganar, dice cuánto botín y experiencia de más tocan. Sin DOM ni Babylon.
import type { Rng } from '../core/rng';
import {
    ChallengeRun,
    challengeBonus,
    pickChallenges,
    type ChallengeId,
    type ChallengeResult,
    type ChallengeView,
} from '../rpg/challenges';
import type { ItemInstance } from '../rpg/contracts';
import type { EnemyActor } from '../rpg/enemy';
import { BOSS_SEALS } from './bossSeal';
import type { Enemy, EnemySystem } from './enemies';
import type { GameEvent } from './events';

export interface ChallengeHost {
    readonly enemies: EnemySystem;
    playerId(): number;
    playerMaxHealth(): number;
    /** Hechizos aprendidos que puede lanzar a su nivel. */
    usableSpells(): number;
    /** Otra tirada de la tabla de botín de un enemigo, ya convertida en objetos. */
    rollAgain(a: EnemyActor, rng: Rng): ItemInstance[];
}

export interface ChallengeReward {
    results: ChallengeResult[];
    /** Parte de la XP del combate que se suma. */
    xp: number;
    items: ItemInstance[];
}

/** ¿Pelea ahora? Sus esbirros no: caen con él y no dan nada. */
const fighting = (e: Enemy): boolean =>
    e.state !== 'idle' && e.state !== 'dead' && !e.returning && e.summonerId === null && !e.def.training;

export class ChallengeKeeper {
    private run: ChallengeRun | null = null;
    private last: ChallengeId[] = [];
    private fallen: EnemyActor[] = [];

    constructor(
        private readonly host: ChallengeHost,
        /** Dado propio: los retos no cambian los golpes ni el botín de siempre. */
        private readonly rng: Rng,
    ) {}

    note(ev: GameEvent): void {
        const run = this.run;
        if (!run) return;
        const me = this.host.playerId();
        if (ev.type === 'damage' && ev.targetId === me) {
            const amount = ev.effectiveAmount ?? ev.amount;
            run.hurt(amount / Math.max(1, this.host.playerMaxHealth()), /^enemy:.*:\d+$/.test(ev.ability ?? ''));
        } else if (ev.type === 'enemyDeath' && run.engaged.has(ev.enemyId)) run.kill();
        else if (ev.type === 'cast' && ev.ability !== 'basic' && (ev.actor ?? me) === me) run.cast(ev.ability);
    }

    usedItem(): void {
        this.run?.item();
    }

    /** Un enemigo que da recompensa acaba de caer. */
    killed(a: EnemyActor): void {
        this.fallen.push(a);
    }

    tick(dt: number, active: boolean): void {
        if (!active) return;
        const foes = this.host.enemies.list.filter(fighting);
        if (!this.run) {
            const boss = foes.some((e) => e.guardian || BOSS_SEALS.has(e.def.id));
            const ids = pickChallenges(this.rng, foes.length, boss, this.host.usableSpells(), this.last);
            if (ids.length === 0) return;
            this.last = ids;
            this.run = new ChallengeRun(ids, boss);
        }
        this.run.tick(
            dt,
            foes.map((e) => e.id),
        );
    }

    /** El combate acabó (`wiped` = el jugador cayó). */
    finish(wiped: boolean): ChallengeReward {
        const run = this.run;
        const fallen = this.fallen;
        this.reset();
        if (!run) return { results: [], xp: 0, items: [] };
        const standing = [...run.engaged].some((id) => {
            const e = this.host.enemies.get(id);
            return e !== undefined && e.state !== 'dead';
        });
        const results = run.finish(!wiped && !standing);
        const bonus = challengeBonus(results);
        const items: ItemInstance[] = [];
        if (bonus.loot > 0)
            for (const a of fallen) {
                const sure = Math.floor(bonus.loot);
                const times = sure + (this.rng.chance(bonus.loot - sure) ? 1 : 0);
                for (let k = 0; k < times; k++) items.push(...this.host.rollAgain(a, this.rng));
            }
        return { results, xp: bonus.xp, items };
    }

    reset(): void {
        this.run = null;
        this.fallen = [];
    }

    views(): ChallengeView[] {
        return this.run?.views() ?? [];
    }
}
