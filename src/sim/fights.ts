// SRV-02 (creador, 2026-12-24): peleas separadas dentro de un mismo mapa compartido.
// Al golpear a un enemigo libre (o cuando él te ataca) nace una pelea: desde ahí solo sus
// participantes pueden dañarlo y él solo los daña a ellos. El grupo del atacante puede entrar.
// Solo lleva las cuentas de quién pelea con quién; no mueve ni golpea a nadie.
// Las cifras y el modo por defecto son PROPUESTA (`data/servidor.json`).

/** `bubble`: cada pelea es de quien la empieza y su grupo. `open`: cualquiera puede entrar. */
export type FightMode = 'bubble' | 'open';

export interface Fight {
    readonly id: number;
    /** Ids de los participantes (cuerpos del bando del jugador). */
    readonly members: Set<number>;
    /** Ids de los enemigos que son de esta pelea. */
    readonly enemies: Set<number>;
}

export interface FightHost {
    /** Grupo de un participante, o null si va solo. */
    partyOf(playerId: number): string | null;
    /** Los demás del grupo de aparición de un enemigo: entran juntos en la pelea. */
    packOf(enemyId: number): readonly number[];
    /** ¿Sigue ese enemigo vivo y peleando (no en reposo ni volviendo a casa)? */
    fighting(enemyId: number): boolean;
    /** ¿Está el participante en el mundo y a distancia de pelea de alguno de esos enemigos? */
    near(playerId: number, enemies: ReadonlySet<number>): boolean;
}

export class FightBook {
    readonly fights = new Map<number, Fight>();
    private readonly byEnemy = new Map<number, Fight>();
    private readonly byPlayer = new Map<number, Fight>();
    private nextId = 1;

    constructor(
        readonly mode: FightMode,
        private readonly host: FightHost,
    ) {}

    fightOfEnemy(id: number): Fight | undefined {
        return this.byEnemy.get(id);
    }

    fightOfPlayer(id: number): Fight | undefined {
        return this.byPlayer.get(id);
    }

    /** ¿Pueden dañarse estos dos? Un enemigo libre siempre; uno con pelea, solo los suyos y su grupo. */
    allowed(playerId: number, enemyId: number): boolean {
        if (this.mode === 'open') return true;
        const f = this.byEnemy.get(enemyId);
        if (!f || f.members.has(playerId)) return true;
        const party = this.host.partyOf(playerId);
        if (party === null) return false;
        for (const m of f.members) if (this.host.partyOf(m) === party) return true;
        return false;
    }

    /** ¿Puede este enemigo fijarse en ese participante o darle? El grupo no recibe hasta que entra. */
    canHurt(enemyId: number, playerId: number): boolean {
        if (this.mode === 'open') return true;
        const f = this.byEnemy.get(enemyId);
        return !f || f.members.has(playerId);
    }

    /** Un golpe entre los dos: crea la pelea o mete en ella a quien falte. Falso si no le toca. */
    touch(playerId: number, enemyId: number): boolean {
        if (!this.allowed(playerId, enemyId)) return false;
        const theirs = this.byEnemy.get(enemyId);
        const mine = this.byPlayer.get(playerId);
        if (theirs && theirs === mine) return true;
        let f: Fight;
        if (theirs && mine) f = this.merge(theirs, mine);
        else f = theirs ?? mine ?? this.open();
        this.addPlayer(f, playerId);
        this.addEnemy(f, enemyId);
        if (!theirs)
            for (const id of this.host.packOf(enemyId)) if (!this.byEnemy.has(id)) this.addEnemy(f, id);
        return true;
    }

    /** Una invocación pelea donde pelea quien la llamó. */
    follow(minionId: number, summonerId: number): void {
        const f = this.byEnemy.get(summonerId);
        if (f && !this.byEnemy.has(minionId)) this.addEnemy(f, minionId);
    }

    /** El participante sale del mundo. */
    drop(playerId: number): void {
        const f = this.byPlayer.get(playerId);
        if (!f) return;
        this.byPlayer.delete(playerId);
        f.members.delete(playerId);
        if (f.members.size === 0) this.close(f);
    }

    /** Saca a los enemigos que ya no pelean y a quien se alejó; cierra las peleas vacías. */
    tick(): void {
        for (const f of [...this.fights.values()]) {
            // La manada entra entera, así que un quieto cuenta mientras alguno de la pelea siga activo.
            const active = [...f.enemies].some((id) => this.host.fighting(id));
            if (!active) {
                this.close(f);
                continue;
            }
            for (const p of [...f.members]) if (!this.host.near(p, f.enemies)) this.drop(p);
        }
    }

    /** Un enemigo murió o desapareció. */
    removeEnemy(id: number): void {
        const f = this.byEnemy.get(id);
        if (!f) return;
        this.byEnemy.delete(id);
        f.enemies.delete(id);
        if (f.enemies.size === 0) this.close(f);
    }

    private open(): Fight {
        const f: Fight = { id: this.nextId++, members: new Set(), enemies: new Set() };
        this.fights.set(f.id, f);
        return f;
    }

    private addPlayer(f: Fight, id: number): void {
        f.members.add(id);
        this.byPlayer.set(id, f);
    }

    private addEnemy(f: Fight, id: number): void {
        f.enemies.add(id);
        this.byEnemy.set(id, f);
    }

    /** Dos peleas del mismo grupo que se tocan se vuelven una (queda la más antigua). */
    private merge(a: Fight, b: Fight): Fight {
        const [keep, gone] = a.id < b.id ? [a, b] : [b, a];
        for (const p of gone.members) this.addPlayer(keep, p);
        for (const e of gone.enemies) this.addEnemy(keep, e);
        this.fights.delete(gone.id);
        return keep;
    }

    private close(f: Fight): void {
        for (const p of f.members) this.byPlayer.delete(p);
        for (const e of f.enemies) this.byEnemy.delete(e);
        this.fights.delete(f.id);
    }
}
