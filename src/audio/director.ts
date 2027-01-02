// AudioDirector: traduce sucesos y estado del juego a sonido. Se monta con una
// línea en main.ts (`mountAudio`) y no cambia ninguna vista: lee los sucesos
// envolviendo `view.handleEvents`, el estado del mundo en cada fotograma, los
// sucesos de la sesión (oro en la tienda) y los eventos de sonido que declara la
// interfaz (`onUiSound`: clics y paneles, traducidos en la capa que posee el DOM).
import type { ArenaView } from '../render/arenaView';
import { elementOf } from '../render/fx/spellFx';
import type { Element as GameElement, SessionEvent } from '../rpg/contracts';
import type { GameEvent } from '../sim/events';
import type { World } from '../sim/world';
import { Rng } from '../core/rng';
import { parseBoats } from '../world/boats';
import stonesJson from '../../data/stones.json';
import type { Overworld } from '../world/overworld';
import {
    combatStarted,
    cuesForEvent,
    cuesForSession,
    spatialize,
    weaponKindOf,
    type Cue,
    type CueContext,
    type LootInfo,
} from './cues';
import { loadAudioData, type AudioData } from './data';
import { AudioEngine } from './engine';
import { loadFootsteps, loadSamples } from './samples';
import { footstepSurface, pickVariant, stepAllowed, type Surface, type SurfaceProbe } from './surface';
import { AmbienceBedPlayer, AmbiencePlayer, MusicPlayer } from './players';
import { ambienceLayers, approachLayers, pondDistance, type AmbienceLayers } from './ambienceBeds';
import { ambienceMix, moodTargets } from './score';
import { StingerPlayer, dangerCrossed } from './stingers';
import { ContextMusicPlayer, heardContext, isOpenWorldContext, musicContext, type MusicContext } from './contextMusic';
import { REPLACED, VoicePlayer, enemyBank, voiceFor } from './voices';
import type { UiSoundEvent } from '../ui/menus/uiSound';
import type { MenuScreen } from '../ui/menus';
import { soundLevels, type SoundChannel } from '../ui/menus/saveStore';

interface SessionLike {
    on(listener: (e: SessionEvent) => void): () => void;
}

interface MenusLike {
    readonly options: VolumeOptions;
    readonly screen?: MenuScreen;
    onOptions(fn: (o: VolumeOptions) => void): void;
    onUiSound(fn: (e: UiSoundEvent) => void): () => void;
}

/** Volúmenes de las opciones (0–1). */
export interface VolumeOptions {
    volume: number;
    musicVolume: number;
    sfxVolume: number;
    ambienceVolume: number;
    uiVolume: number;
    /** CRIT-SON-01: timbre del crítico propio (sufijo de `crit_ring_*`; «clasico» es `crit_ring`). */
    critSound?: string;
    /** AJUSTES-01: canales callados con su botón. */
    muted?: readonly SoundChannel[];
}

export interface AudioMount {
    world: () => World;
    view: ArenaView;
    overworld: Overworld;
    menus: MenusLike | null;
    session: () => SessionLike | null;
    /** Sitio actual para la música local de pruebas (ver `localMusic.ts`; sólo en desarrollo): piso de la mazmorra o null, y zona. */
    place?: () => {
        floor: number | null;
        /** En un interior (casa, castillo, banco), la zona de su puerta. */
        zone: string | null;
        /** La zona es un pueblo; si falta, se mira la zona del mundo. */
        safe?: boolean;
        guardian?: boolean;
        dungeon?: string | null;
    };
}

const ENGAGED = new Set(['pursue', 'telegraph', 'attack', 'recover']);
/** Estados en que un enemigo ya te vio (para el aviso «te vieron»). */
const ALERTED = new Set(['acquire', ...ENGAGED]);

/** La música local sólo sustituye la música del mundo abierto (región o pelea en el camino), nunca portada, pueblo ni cripta. */
export function localMusicOverrides(context: MusicContext | null, active: boolean): boolean {
    return isOpenWorldContext(context) && active;
}

export class AudioDirector {
    readonly data: AudioData = loadAudioData();
    engine: AudioEngine | null = null;
    music: MusicPlayer | null = null;
    ambience: AmbiencePlayer | null = null;
    /** AUD-COCUYERA: lechos grabados por sitio. */
    ambienceBeds: AmbienceBedPlayer | null = null;
    /** Capas de ambiente fundidas que sonaron en el último cuadro (para QA). */
    ambienceLayers: AmbienceLayers | null = null;
    contextMusic: ContextMusicPlayer | null = null;
    private lastPlaceMusic: MusicContext | null = null;
    stingers: StingerPlayer | null = null;
    /** AUD-VOZ-01: voces del héroe y de los enemigos. */
    voices: VoicePlayer | null = null;
    private voicesAt = -Infinity;
    private healthFrac = 1;
    private vol: VolumeOptions = { volume: 1, musicVolume: 1, sfxVolume: 1, ambienceVolume: 1, uiVolume: 1 };
    private footsteps = 0;
    private lootCache = new Map<number, LootInfo>();
    private sessionRef: SessionLike | null = null;
    private unsubscribe: (() => void) | null = null;
    private shopOpen = false;
    private threatHold = 0;
    /** Enemigos cerca que te habían visto en el fotograma anterior, y cuándo sonó el último «te vieron». */
    private alertedBefore = 0;
    private lastAlert = -Infinity;
    private last = performance.now();
    // HZ-06: throttle para curas suaves — no más de una vez cada 1.5 s.
    private lastHealSoft = 0;
    private audioUnavailable = false;
    /** Tomas WAV decodificadas por id de sonido (vacío hasta que terminan de cargar). */
    private samples = new Map<string, AudioBuffer[]>();
    private readonly takeRng = new Rng(20270101);
    /** Última toma que sonó de cada id: la siguiente es otra. */
    readonly lastTake = new Map<string, number>();
    /** Variaciones de los pasos por superficie (vacío hasta que cargan: suena la receta). */
    private steps = new Map<string, AudioBuffer[]>();
    private readonly stepRng = new Rng(20261203);
    private readonly lastStepVariant = new Map<string, number>();
    private stepProbe: SurfaceProbe | null = null;
    /** Último paso (depuración y QA): superficie y variación. */
    lastFootstep: { surface: Surface; variant: number } | null = null;
    private lastStepAt = -Infinity;
    /** Sonidos disparados por id (depuración y medición). */
    readonly played = new Map<string, number>();
    /** Ids ya avisados como inexistentes (para no repetir el warning). */
    private warnedMissing = new Set<string>();
    /** Canciones locales de prueba del mundo abierto (sólo `npm run dev`; null si no hay). */
    localMusic: {
        readonly active: boolean;
        updatePlace(floor: number | null, zone: string | null): void;
        update(keys: readonly string[]): void;
    } | null = null;

    constructor(private readonly m: AudioMount) {
        if (m.menus) this.vol = { ...soundLevels(m.menus.options), critSound: m.menus.options.critSound };
        m.menus?.onOptions((o) => {
            const newCrit = o.critSound !== this.vol.critSound;
            this.vol = {
                ...soundLevels(o),
                critSound: o.critSound,
            };
            this.applyVolumes();
            // Al elegirlo se oye: así se comparan sin salir a pelear.
            if (newCrit) this.play({ sound: 'crit_ring' }, this.m.world());
        });
        // Sucesos: se leen al pasar por la vista, sin cambiarla.
        const view = m.view;
        const orig = view.handleEvents.bind(view);
        view.handleEvents = (world: World, events: readonly GameEvent[]): void => {
            orig(world, events);
            this.onEvents(world, events);
        };
        view.scene.onBeforeRenderObservable.add(() => this.frame());
        // La interfaz declara sus sonidos (clics y paneles); el audio se suscribe y no espía el DOM.
        m.menus?.onUiSound((e) => {
            if (e.type === 'click') this.play({ sound: 'ui_click' }, this.m.world());
            else {
                if (e.shop) this.shopOpen = e.open;
                this.play({ sound: e.open ? 'ui_open' : 'ui_close' }, this.m.world());
            }
        });
        const unlock = (): void => {
            this.start();
            window.removeEventListener('pointerdown', unlock, true);
            window.removeEventListener('keydown', unlock, true);
        };
        window.addEventListener('pointerdown', unlock, true);
        window.addEventListener('keydown', unlock, true);
    }

    /** General sobre el master; cada bus con su propio control. */
    private applyVolumes(): void {
        const e = this.engine;
        if (!e) return;
        e.setVolume(this.vol.volume);
        e.setBusVolume('music', this.vol.musicVolume);
        e.setBusVolume('sfx', this.vol.sfxVolume);
        e.setBusVolume('ambience', this.vol.ambienceVolume);
        e.setBusVolume('ui', this.vol.uiVolume);
    }

    /** Crea el contexto de audio (tras un gesto del usuario) o lo reanuda. */
    start(): void {
        if (this.audioUnavailable) return;
        if (this.engine) {
            this.resume(this.engine.ctx as AudioContext);
            return;
        }
        const Ctx =
            window.AudioContext ??
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) {
            this.audioUnavailable = true;
            return;
        }
        let ctx: AudioContext | null = null;
        try {
            ctx = new Ctx({ latencyHint: 'interactive' });
            this.engine = new AudioEngine(ctx, this.data.mix, 1);
            this.applyVolumes();
            this.music = new MusicPlayer(this.engine, this.data.music);
            this.ambience = new AmbiencePlayer(this.engine, this.data.ambience);
            this.ambienceBeds = new AmbienceBedPlayer(this.engine, this.data.ambience);
            this.contextMusic = new ContextMusicPlayer(this.engine);
            const music = this.contextMusic;
            this.stingers = new StingerPlayer(this.engine, (seconds) => music.duck(seconds));
            this.stingers.preload();
            this.voices = new VoicePlayer(this.engine);
            // Mientras se decodifican (o si fallan) suenan las recetas sintetizadas.
            void loadSamples(ctx, this.data.sfx).then((m) => {
                if (!this.audioUnavailable) this.samples = m;
            });
            void loadFootsteps(ctx, this.data.sfx).then((m) => {
                if (!this.audioUnavailable) this.steps = m;
            });
            // Música local de pruebas: el módulo sólo existe en desarrollo (el build lo descarta entero).
            if (import.meta.env.DEV) {
                const engine = this.engine;
                void import('./localMusic').then(async ({ LocalMusicPlayer }) => {
                    if (this.audioUnavailable) return;
                    const p = new LocalMusicPlayer(engine);
                    await p.load();
                    if (!this.audioUnavailable) this.localMusic = p;
                });
            }
            this.resume(ctx);
        } catch (error) {
            this.disableAudio(ctx, error);
        }
    }

    private resume(ctx: AudioContext): void {
        try {
            void ctx.resume().catch((error: unknown) => this.disableAudio(ctx, error));
        } catch (error) {
            this.disableAudio(ctx, error);
        }
    }

    private disableAudio(ctx: AudioContext | null, error: unknown): void {
        if (this.audioUnavailable) return;
        this.audioUnavailable = true;
        this.engine = null;
        this.music = null;
        this.ambience = null;
        this.ambienceBeds = null;
        this.contextMusic = null;
        this.stingers = null;
        this.voices = null;
        this.localMusic = null;
        this.samples.clear();
        this.steps.clear();
        try {
            if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
        } catch {
            // El cierre también puede fallar cuando el dispositivo de audio no existe.
        }
        console.warn('[audio] dispositivo no disponible; el juego continuará sin sonido', error);
    }

    private cueContext(world: World): CueContext {
        return {
            playerId: world.player.id,
            positionOf: (id) => {
                const p = world.player;
                const pos =
                    id === p.id ? p.pos : (world.enemies.get(id)?.pos ?? world.pets.find((x) => x.id === id)?.pos);
                return pos ? { x: pos.x, z: pos.y } : null;
            },
            elementOf: (tag) => elementOf(world, tag) as GameElement,
            weaponKind: () => {
                const w = world.character.weapon();
                return weaponKindOf(w?.id ?? null, w?.weapon?.range ?? null, this.data.sfx.weaponKinds);
            },
            lootInfo: (id) => {
                const l = world.lootView().find((x) => x.id === id);
                return l
                    ? { x: l.x, z: l.y, rarity: l.rarity, gold: l.gold, item: l.item !== null }
                    : (this.lootCache.get(id) ?? null);
            },
            bobber: () => {
                const b = world.fishing?.bobber;
                return b ? { x: b.x, z: b.y } : null;
            },
            isSpell: (id) => {
                const en = world.enemies.get(id);
                return !!en?.current && en.def.spells.includes(en.current);
            },
        };
    }

    onEvents(world: World, events: readonly GameEvent[]): void {
        if (!this.engine || events.length === 0) return;
        const ctx = this.cueContext(world);
        // Quien cae en este mismo cuadro no se queja además del último golpe.
        const falling = new Set(events.flatMap((e) => (e.type === 'enemyDeath' ? [e.enemyId] : [])));
        const heroFalls = events.some((e) => e.type === 'playerDeath');
        for (const e of events) {
            const voiced = this.voice(e, world, ctx, falling, heroFalls);
            for (const c of cuesForEvent(e, ctx)) if (!voiced || !REPLACED.has(c.sound)) this.play(c, world);
            // Avisos musicales: derrota al morir; victoria al vencer a un guardián o limpiar el lugar.
            if (e.type === 'playerDeath') this.stingers?.play('defeat');
            else if (e.type === 'outcome' && e.outcome === 'victory') this.stingers?.play('victory');
            else if (e.type === 'enemyDeath' && world.enemies.get(e.enemyId)?.guardian) this.stingers?.play('victory');
        }
    }

    /** Voz del suceso. Devuelve true si ese personaje tiene voz lista (aunque esta vez calle): entonces sobra la receta. */
    private voice(
        e: GameEvent,
        world: World,
        ctx: CueContext,
        falling: ReadonlySet<number>,
        heroFalls: boolean,
    ): boolean {
        const v = this.voices;
        const cue = v && voiceFor(e, ctx.playerId);
        if (!v || !cue) return false;
        const bank = this.voiceBank(world, cue.who);
        if (!bank || !v.ready(bank)) return false;
        if (cue.gesture === 'dano' && (cue.who === null ? heroFalls : falling.has(cue.who))) return true;
        const at = cue.who === null ? null : ctx.positionOf(cue.who);
        const p = world.player.pos;
        const yawDeg = this.m.view.rig.viewYawDeg;
        v.play(bank, cue, at ? spatialize({ x: p.x, z: p.y, yawDeg }, at.x, at.z, this.data.mix.spatial) : {});
        return true;
    }

    private voiceBank(world: World, who: number | null): string | null {
        if (!this.voices) return null;
        if (who === null) return this.voices.heroBank(world.character.classDef.id, world.character.sex);
        const en = world.enemies.get(who);
        return en ? enemyBank(this.voices.banks, en.def.id, en.id) : null;
    }

    private onSession(e: SessionEvent): void {
        if (e.type === 'openMerchant') this.shopOpen = true;
        for (const c of cuesForSession(e, this.shopOpen)) this.play(c, this.m.world());
    }

    /** Reproduce un sonido con paneo y atenuación respecto al jugador. */
    /** Un sonido suelto desde fuera de la simulación (lancha, Piedra Pintada). */
    cue(sound: string): void {
        this.play({ sound }, this.m.world());
    }

    play(cue: Cue, world: World): void {
        const e = this.engine;
        const crit = this.vol.critSound ?? 'campanas';
        const c = cue.sound === 'crit_ring' && crit !== 'clasico' ? { ...cue, sound: `crit_ring_${crit}` } : cue;
        // HZ-06: throttle de 1.5 s para curas suaves repetitivas.
        if (c.sound === 'heal_soft') {
            const now = performance.now() / 1000;
            if (now - this.lastHealSoft < 1.5) return;
            this.lastHealSoft = now;
        }
        const def = this.data.sfx.sounds[c.sound];
        if (!def && !this.warnedMissing.has(c.sound)) {
            this.warnedMissing.add(c.sound);
            console.warn(`[audio] sonido inexistente: "${c.sound}" (no hay receta en sfx.json)`);
        }
        if (!e || !def) return;
        let pan = 0;
        let gain = c.gain ?? 1;
        if (c.x !== undefined && c.z !== undefined) {
            const p = world.player.pos;
            const s = spatialize(
                { x: p.x, z: p.y, yawDeg: this.m.view.rig.viewYawDeg },
                c.x,
                c.z,
                this.data.mix.spatial,
            );
            pan = s.pan;
            gain *= Math.max(s.gain, c.minGain ?? 0);
        }
        const opts = { pan, gain, pitch: c.pitch ?? 1, delay: c.delay ?? 0 };
        const takes = this.samples.get(c.sound);
        const take = takes ? pickVariant(this.takeRng, takes.length, this.lastTake.get(c.sound) ?? -1) : 0;
        const ok = takes
            ? e.playBuffer(
                  takes[take]!,
                  def.vary,
                  { ...opts, gain: gain * (this.data.sfx.samples[c.sound]?.gain ?? 1) },
                  def.bus,
              )
            : e.play(def, opts);
        if (ok) {
            this.played.set(c.sound, (this.played.get(c.sound) ?? 0) + 1);
            if (takes) this.lastTake.set(c.sound, take);
        }
    }

    /** Un paso: superficie bajo el jugador y una variación distinta de la anterior. */
    private footstep(world: World): void {
        const e = this.engine;
        if (!e) return;
        const ow = this.m.overworld;
        this.stepProbe ??= {
            interior: false,
            paths: ow.def.paths,
            ponds: ow.def.ponds,
            docks: parseBoats(stonesJson),
            seaLevel: ow.atlas.seaLevel,
            height: (x, z) => ow.heights.sample(x, z),
        };
        this.stepProbe.interior = world.interior;
        const p = world.player.pos;
        const surface = footstepSurface(this.stepProbe, p.x, p.y);
        const id = `footstep_${surface}`;
        const bufs = this.steps.get(surface);
        const def = this.data.sfx.sounds[id];
        if (!bufs || !def) {
            this.lastFootstep = { surface, variant: -1 };
            this.play({ sound: id }, world);
            return;
        }
        const variant = pickVariant(this.stepRng, bufs.length, this.lastStepVariant.get(surface) ?? -1);
        this.lastStepVariant.set(surface, variant);
        this.lastFootstep = { surface, variant };
        const gain = this.data.sfx.footsteps[surface]?.gain ?? 1;
        if (e.playBuffer(bufs[variant]!, def.vary, { gain }, def.bus))
            this.played.set(id, (this.played.get(id) ?? 0) + 1);
    }

    private frame(): void {
        const now = performance.now();
        const dt = Math.min(0.25, (now - this.last) / 1000);
        this.last = now;
        const world = this.m.world();

        // La sesión cambia al empezar o cargar partida: volver a suscribirse.
        const s = this.m.session();
        if (s !== this.sessionRef) {
            this.unsubscribe?.();
            this.sessionRef = s;
            this.unsubscribe = s ? s.on((e) => this.onSession(e)) : null;
        }

        // Botín conocido (para saber qué era cuando se recoge y ya no está).
        this.lootCache = new Map(
            world
                .lootView()
                .map((l) => [l.id, { x: l.x, z: l.y, rarity: l.rarity, gold: l.gold, item: l.item !== null }]),
        );

        // Pasos del jugador: los eventos `footstep` de su animación, con el sonido de lo que pisa.
        const steps = this.m.view.player.footsteps;
        if (this.engine && steps > this.footsteps && world.player.alive && stepAllowed(now / 1000, this.lastStepAt)) {
            this.lastStepAt = now / 1000;
            this.footstep(world);
        }
        this.footsteps = steps;
        if (!this.engine) return;

        // Música: tensión si hay enemigos en combate cerca (se mantiene unos segundos), calma al pescar.
        const p = world.player.pos;
        const md = this.data.music;
        let engaged = 0;
        let alerted = 0;
        let nearest: { x: number; y: number } | null = null;
        let nearestD = Infinity;
        // Las voces de los de cerca se piden dos veces por segundo: no hace falta en cada cuadro.
        const voices = now - this.voicesAt > 500 ? this.voices : null;
        if (voices) {
            this.voicesAt = now;
            voices.want(this.voiceBank(world, null));
        }
        for (const e of world.enemies.list) {
            const d = Math.hypot(e.pos.x - p.x, e.pos.y - p.y);
            if (voices && d < voices.def.loadRange) voices.want(enemyBank(voices.banks, e.def.id, e.id));
            if (d > md.threatRange || !ALERTED.has(e.state)) continue;
            alerted++;
            if (ENGAGED.has(e.state)) engaged++;
            if (d < nearestD) [nearest, nearestD] = [e.pos, d];
        }
        // «Te vieron»: un enemigo cercano entra en alerta estando fuera de combate.
        const nowS = now / 1000;
        if (nearest && combatStarted(this.alertedBefore, alerted, this.threatHold, nowS, this.lastAlert)) {
            this.lastAlert = nowS;
            this.play({ sound: 'alerted', x: nearest.x, z: nearest.y, minGain: 0.6 }, world);
        }
        this.alertedBefore = alerted;
        this.threatHold = engaged > 0 ? md.threatHoldSeconds : Math.max(0, this.threatHold - dt);
        const threat = engaged > 0 ? Math.min(1, engaged / 2) : this.threatHold > 0 ? 0.6 : 0;
        const health = world.player.maxHealth > 0 ? world.player.health / world.player.maxHealth : 1;
        if (dangerCrossed(this.healthFrac, health, threat > 0, world.player.alive)) this.stingers?.play('danger');
        this.healthFrac = health;
        const sunY = this.m.view.atmosphere.state.toSun[1];
        const here: ReturnType<NonNullable<AudioMount['place']>> = this.m.place?.() ?? {
            floor: null,
            zone: world.currentZone?.id ?? null,
        };
        // AUD-COCUYERA: las charcas del terreno (`ponds`) suenan como los estanques, solo fuera.
        const outside = here.floor === null && !world.interior;
        const water = Math.min(
            this.waterDistance(world),
            outside ? pondDistance(this.data.ambience, world.player.pos) : Infinity,
        );
        const mix = ambienceMix(this.data.ambience, sunY, water);
        const place = {
            // El mapa de Navidad cuenta como interior, pero trae su propio lecho.
            zone: outside ? (world.currentZone?.id ?? null) : here.zone === 'navidad' ? 'navidad' : null,
            dungeon: here.floor === null ? null : (here.dungeon ?? null),
        };
        const target = ambienceLayers(this.data.ambience, place, mix.day);
        const layers = this.ambienceLayers
            ? approachLayers(this.ambienceLayers, target, dt, this.data.ambience.fadeSeconds)
            : target;
        this.ambienceLayers = layers;
        this.music?.setZone(world.interior ? null : (world.currentZone?.id ?? null));
        this.music?.update(moodTargets(threat, world.fishing !== null), 1 - mix.day, dt);
        const screen = this.m.menus?.screen ?? 'game';
        const town = here.floor === null && (here.safe ?? world.currentZone?.safe ?? false);
        const zone = here.floor === null ? here.zone : null;
        const context: MusicContext | null = musicContext(
            screen,
            here.floor,
            here.guardian ?? false,
            town,
            threat > 0,
            zone,
        );
        if (this.localMusic) {
            // Portada, pueblos, cripta y guardián tienen piezas empaquetadas propias. Una vieja
            // asignación local `dungeon` no debe tapar la música de cripta ni dejarla
            // mudas; la música local queda para las zonas del mundo abierto.
            if (screen === 'game' && isOpenWorldContext(context)) this.localMusic.updatePlace(null, here.zone);
            else this.localMusic.update(['__contexto_empaquetado__']);
        }
        // Una pelea no se recuerda: fuera de toda zona vuelve la canción del último sitio.
        const heard = heardContext(context, this.lastPlaceMusic);
        if (!heard.endsWith('_fight')) this.lastPlaceMusic = heard;
        this.contextMusic?.update(heard, localMusicOverrides(context, this.localMusic?.active ?? false), here.floor);
        this.ambience?.update(
            {
                ...mix,
                birds: mix.birds * layers.outdoor,
                crickets: mix.crickets * layers.outdoor,
                wind: mix.wind * layers.outdoor,
                water: mix.water * layers.water,
            },
            dt,
        );
        this.ambienceBeds?.update(layers.beds);
    }

    /** Distancia a la orilla del estanque más cercano. */
    private waterDistance(world: World): number {
        let best = Infinity;
        const p = world.player.pos;
        for (const s of Object.values(world.fishingSpots))
            best = Math.min(best, Math.hypot(p.x - s.x, p.y - s.y) - s.radius);
        return best;
    }
}

/** Monta el audio del juego. Una línea en main.ts. */
export function mountAudio(m: AudioMount): AudioDirector {
    const d = new AudioDirector(m);
    // Acceso de depuración desde la consola (sólo en desarrollo).
    if (import.meta.env.DEV) Object.assign(window, { __audio: d });
    return d;
}
