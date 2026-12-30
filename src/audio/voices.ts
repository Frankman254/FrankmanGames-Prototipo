// Voces de esfuerzo y daño (AUD-VOZ-01, creador 2026-12-29/30): el héroe y los enemigos suenan al pegar, al recibir
// daño y al caer. `voiceFor` es la parte pura (qué gesto de quién); `VoicePlayer` carga los bancos cuando hacen falta,
// reparte las variaciones y evita que se amontonen. Un personaje sin banco sigue con su receta de sfx.json.
import vocesJson from '../../data/audio/voces.json';
import { Rng } from '../core/rng';
import { Reader } from '../data/validate';
import { CHARACTER_SEXES, type CharacterSex } from '../rpg/contracts';
import type { GameEvent } from '../sim/events';
import type { SoundDef } from './data';
import type { AudioEngine, PlayOptions } from './engine';
import { pickVariant } from './surface';

export type Gesture = 'golpe' | 'fuerte' | 'hechizo' | 'ataca' | 'dano' | 'cae';

export interface VoicesDef {
    heroes: Record<string, Record<CharacterSex, string>>;
    gain: { hero: number; enemy: number };
    vary: SoundDef['vary'];
    basicChance: number;
    cooldown: { attack: number; hurt: number };
    gap: number;
    loadRange: number;
    maxBanks: number;
}

export function parseVoices(raw: unknown): VoicesDef {
    const r = new Reader('audio/voces.json');
    const o = r.obj(raw);
    const nums = <K extends string>(key: string, keys: readonly K[], max: number): Record<K, number> => {
        const c = r.child(key);
        const v = c.obj(o[key]);
        return Object.fromEntries(keys.map((k) => [k, c.num(v, k, { min: 0, max })])) as Record<K, number>;
    };
    const heroes: VoicesDef['heroes'] = {};
    const hr = r.child('heroes');
    for (const [cls, v] of Object.entries(hr.obj(o['heroes']))) {
        const c = hr.child(cls);
        const h = c.obj(v);
        heroes[cls] = Object.fromEntries(CHARACTER_SEXES.map((s) => [s, c.str(h, s)])) as Record<CharacterSex, string>;
    }
    return {
        heroes,
        gain: nums('gain', ['hero', 'enemy'], 2),
        vary: nums('vary', ['pitch', 'gain'], 1),
        basicChance: r.num(o, 'basicChance', { min: 0, max: 1 }),
        cooldown: nums('cooldown', ['attack', 'hurt'], 10),
        gap: r.num(o, 'gap', { min: 0, max: 2 }),
        loadRange: r.num(o, 'loadRange', { min: 1, max: 200 }),
        maxBanks: r.num(o, 'maxBanks', { int: true, min: 1, max: 200 }),
    };
}

export const loadVoicesDef = (): VoicesDef => parseVoices(vocesJson);

const FILES = import.meta.glob('../../assets/audio/voces/**/*.ogg', {
    eager: true,
    query: '?url&no-inline',
    import: 'default',
}) as Record<string, string>;

/** Banco (`heroes/<id>`, `enemigos/<id>_<0|1>`) → gesto → URLs de sus variaciones. */
export type VoiceBanks = ReadonlyMap<string, ReadonlyMap<Gesture, readonly string[]>>;

export function voiceBanks(files: Record<string, string> = FILES): VoiceBanks {
    const out = new Map<string, Map<Gesture, string[]>>();
    for (const path of Object.keys(files).sort()) {
        const m = /voces\/((?:heroes|enemigos)\/\w+)\/([a-z]+)_\d+\.ogg$/.exec(path);
        if (!m) continue;
        const bank = out.get(m[1]!) ?? new Map<Gesture, string[]>();
        out.set(m[1]!, bank);
        const g = m[2] as Gesture;
        bank.set(g, [...(bank.get(g) ?? []), files[path]!]);
    }
    return out;
}

/** Banco de un enemigo: cada individuo se queda siempre con la misma de las voces de su especie. */
export function enemyBank(banks: VoiceBanks, archetype: string, id: number): string | null {
    const own = [0, 1].map((n) => `enemigos/${archetype}_${n}`).filter((b) => banks.has(b));
    return own.length > 0 ? own[Math.abs(id) % own.length]! : null;
}

/** Quién hace qué gesto en un suceso. `who` null = el héroe. */
export interface VoiceCue {
    who: number | null;
    gesture: Gesture;
}

/** Los daños periódicos (veneno, zonas) y los de la mascota no llevan voz. */
export function voiceFor(e: GameEvent, playerId: number): VoiceCue | null {
    switch (e.type) {
        case 'cast':
            return { who: null, gesture: e.ability === 'basic' ? 'golpe' : 'hechizo' };
        case 'telegraph':
            return { who: e.enemyId, gesture: 'ataca' };
        case 'damage': {
            if (e.ability !== null && /^(status|pet):/.test(e.ability)) return null;
            if ((e.effectiveAmount ?? e.amount) <= 0) return null;
            return { who: e.toPlayer || e.targetId === playerId ? null : e.targetId, gesture: 'dano' };
        }
        case 'enemyDeath':
            return { who: e.enemyId, gesture: 'cae' };
        case 'playerDeath':
            return { who: null, gesture: 'cae' };
        default:
            return null;
    }
}

/** Recetas a las que la voz sustituye cuando está lista. */
export const REPLACED: ReadonlySet<string> = new Set(['hurt', 'enemy_death', 'player_death']);

/** Segundos que un banco recién pedido no se puede soltar. */
const KEEP_SECONDS = 5;

type Bank = Map<Gesture, AudioBuffer[]>;

export class VoicePlayer {
    private readonly loaded = new Map<string, Bank>();
    private readonly loading = new Set<string>();
    private readonly wantedAt = new Map<string, number>();
    private readonly failed = new Set<string>();
    private readonly lastAt = new Map<string, number>();
    private readonly lastVariant = new Map<string, number>();
    private lastEnemy = -Infinity;
    private readonly rng = new Rng(20261230);
    /** Voces sonadas por `banco:gesto` (QA). */
    readonly played = new Map<string, number>();

    constructor(
        private readonly e: AudioEngine,
        readonly def: VoicesDef = loadVoicesDef(),
        readonly banks: VoiceBanks = voiceBanks(),
        private readonly fetchFn: typeof fetch = fetch.bind(globalThis),
    ) {}

    heroBank(classId: string, sex: CharacterSex): string | null {
        const id = this.def.heroes[classId]?.[sex];
        return id && this.banks.has(`heroes/${id}`) ? `heroes/${id}` : null;
    }

    ready(bank: string | null): boolean {
        return bank !== null && this.loaded.has(bank);
    }

    /** Pide un banco (o lo marca como recién usado); los de enemigo menos usados se sueltan. */
    want(bank: string | null): void {
        if (bank) this.wantedAt.set(bank, this.e.ctx.currentTime);
        if (!bank || this.loading.has(bank) || this.failed.has(bank)) return;
        const have = this.loaded.get(bank);
        if (have) {
            this.loaded.delete(bank);
            this.loaded.set(bank, have);
            return;
        }
        this.loading.add(bank);
        void this.load(bank);
    }

    private async load(bank: string): Promise<void> {
        const out: Bank = new Map();
        try {
            await Promise.all(
                [...this.banks.get(bank)!].map(async ([g, urls]) => {
                    const bufs = await Promise.all(
                        urls.map(async (u) => {
                            const r = await this.fetchFn(u);
                            if (!r.ok) throw new Error(`HTTP ${r.status}`);
                            return this.e.ctx.decodeAudioData(await r.arrayBuffer());
                        }),
                    );
                    out.set(g, bufs);
                }),
            );
            // Un hechizo reparte su voz con los golpes fuertes: más variedad por lanzamiento.
            const strong = out.get('fuerte');
            if (strong) out.set('hechizo', [...(out.get('hechizo') ?? []), ...strong]);
            this.loaded.set(bank, out);
            this.trim();
        } catch (error) {
            this.failed.add(bank);
            console.warn(`[voces] no se pudo cargar ${bank}`, error);
        } finally {
            this.loading.delete(bank);
        }
    }

    /** Suelta los bancos de enemigo que sobran, pero nunca los pedidos hace un momento (si no, se recargarían sin parar). */
    private trim(): void {
        const enemies = [...this.loaded.keys()].filter((b) => b.startsWith('enemigos/'));
        const old = this.e.ctx.currentTime - KEEP_SECONDS;
        for (const b of enemies.slice(0, Math.max(0, enemies.length - this.def.maxBanks)))
            if ((this.wantedAt.get(b) ?? -Infinity) < old) this.loaded.delete(b);
    }

    /** Suena un gesto. `who` distingue a los individuos para la espera entre voces. */
    play(bank: string, cue: VoiceCue, opts: PlayOptions = {}): boolean {
        const bufs = this.loaded.get(bank)?.get(cue.gesture);
        if (!bufs?.length) return false;
        const now = this.e.ctx.currentTime;
        const hero = cue.who === null;
        const g = cue.gesture;
        if (g === 'golpe' && this.rng.next() >= this.def.basicChance) return false;
        if (!hero && now - this.lastEnemy < this.def.gap) return false;
        const wait = g === 'cae' || g === 'hechizo' ? 0 : this.def.cooldown[g === 'dano' ? 'hurt' : 'attack'];
        const key = `${cue.who ?? 'yo'}:${g}`;
        if (g !== 'golpe' && now - (this.lastAt.get(key) ?? -Infinity) < wait) return false;
        const vk = `${bank}:${g}`;
        const i = pickVariant(this.rng, bufs.length, this.lastVariant.get(vk) ?? -1);
        const gain = (opts.gain ?? 1) * this.def.gain[hero ? 'hero' : 'enemy'];
        if (!this.e.playBuffer(bufs[i]!, this.def.vary, { ...opts, gain })) return false;
        this.lastVariant.set(vk, i);
        if (!hero) this.lastEnemy = now;
        if (g === 'cae' && !hero) for (const x of ['ataca', 'dano']) this.lastAt.delete(`${cue.who}:${x}`);
        else this.lastAt.set(key, now);
        this.played.set(vk, (this.played.get(vk) ?? 0) + 1);
        return true;
    }
}
