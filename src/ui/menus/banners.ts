// UI-16 / ARQ-05: cola de banners y texto de contexto de la pantalla de muerte,
// sin DOM. `menus/index.ts` pinta; esto decide qué se ve, cuándo y cuánto dura.
import { tr, trf } from '../../i18n';
import { attemptPhrase, shareLeft, type AttemptView } from '../../rpg/bossAttempts';
import { h } from './dom';

/** Un banner de mayor prioridad interrumpe al de menor; uno igual o menor espera en cola. */
export const BANNER_PRIORITY = {
    levelUp: 100,
    guardianDefeated: 90,
    rankUpBatch: 80,
    rankUp: 70,
    zoneEnter: 60,
    pulseLow: 50,
    questCompleted: 40,
} as const;

export const BANNER_DURATION = 3200;
/** Durante el combate el banner es más corto para no tapar la pelea. */
export const BANNER_DURATION_COMBAT = 1800;

/** Hay combate si algún enemigo te tiene en el punto de mira (lo que pinta la barra de combate). */
export function inCombatFrom(combatants: readonly unknown[]): boolean {
    return combatants.length > 0;
}

export function bannerDuration(inCombat: boolean): number {
    return inCombat ? BANNER_DURATION_COMBAT : BANNER_DURATION;
}

/**
 * Cola de banners. `show` pinta la entrada y dice si hay combate (para la duración);
 * `hide` la quita. Usa `setTimeout`, así que las pruebas usan temporizadores falsos.
 */
export class BannerQueue<T extends { priority: number }> {
    private readonly queue: T[] = [];
    private timer: ReturnType<typeof setTimeout> | null = null;
    private current: T | null = null;

    constructor(
        private readonly show: (entry: T) => { inCombat: boolean },
        private readonly hide: () => void,
    ) {}

    /** Entrada visible ahora, o `null`. */
    get visible(): T | null {
        return this.current;
    }

    /** Entradas en espera, en orden. */
    get pending(): readonly T[] {
        return this.queue;
    }

    push(entry: T): void {
        if (this.current && entry.priority <= this.current.priority) {
            this.queue.push(entry);
            return;
        }
        this.clearTimer();
        this.queue.length = 0; // interrumpir vacía la cola
        this.render(entry);
    }

    private render(entry: T): void {
        const { inCombat } = this.show(entry);
        this.current = entry;
        this.clearTimer();
        this.timer = setTimeout(() => {
            this.timer = null;
            this.current = null;
            this.hide();
            const next = this.queue.shift();
            if (next) this.render(next);
        }, bannerDuration(inCombat));
    }

    private clearTimer(): void {
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }
}

/** «Te faltó esto»: el jefe, la vida que le quedaba y la marca del mejor intento anterior. */
export function attemptBlock(a: AttemptView): HTMLElement {
    const now = shareLeft(a);
    const best = a.best && { ...a.best, share: shareLeft(a.best) };
    return h(
        'div.death-attempt',
        null,
        h('b', { text: tr(a.name) }),
        h(
            'div.da-bar',
            null,
            h('div.da-fill', { style: `width:${100 * now}%` }),
            best ? h('div.da-best', { style: `left:${100 * best.share}%` }) : null,
        ),
        h('p.da-left', { text: trf(attemptPhrase(a), { n: a.left, max: a.max }) }),
        best
            ? h('p.da-note', {
                  text:
                      now < best.share
                          ? trf('Es tu mejor intento. Antes lo dejaste en {n} de {max}', { n: best.left, max: best.max })
                          : trf('Tu mejor intento: lo dejaste en {n} de {max}', { n: best.left, max: best.max }),
              })
            : null,
    );
}

/** Contexto de la pantalla de muerte: « — zona, piso N, nivel N» (el nivel, el del personaje). */
export function deathContextText(
    ctx: { zone?: string; floor?: number; level?: number } | undefined,
    playerLevel: number | undefined,
): string {
    const lines: string[] = [];
    if (ctx?.zone) lines.push(tr(ctx.zone));
    if (ctx?.floor !== undefined) lines.push(trf('piso {floor}', { floor: ctx.floor + 1 }));
    if (ctx?.level !== undefined && playerLevel !== undefined) lines.push(trf('nivel {level}', { level: playerLevel }));
    return lines.length ? ` — ${lines.join(', ')}` : '';
}
