// Piezas terminadas para contextos (creador, 2026-11-19: «según sea la zona: un
// pueblo, pelea en un pueblo, la mazmorra y pelea de jefe en mazmorra»). Cada una
// suena en bucle: portada, pueblo (zonas `safe`), pelea en pueblo, cripta y
// guardián. Desde 2026-11-22 las regiones del mundo abierto también tienen pieza propia
// (REGION_TRACK) y una de pelea en el camino; la partitura generativa queda de respaldo.
// Los tres OGG de `assets/dev_dungeon/` son de otro juego (PROCEDENCIA.md: no
// aptos para publicación). Su rotación solo existe con `npm run dev` y solo si se
// pide (`devDungeon`), y se piden por una ruta de texto que Vite no procesa, así
// que nunca entran en `dist/` (lo vigila `scripts/checkPublishable.mjs`).
import type { MenuScreen } from '../ui/menus';
import type { AudioEngine } from './engine';

/** Piezas propias del mundo abierto (creador, 2026-11-22): work/claude-aud-regiones/regiones.py. */
export type RegionTrack =
    | 'los_santos'
    | 'herrera'
    | 'iguanera'
    | 'tierras_altas'
    | 'chame'
    | 'darien'
    | 'islas'
    | 'ancon';
/** Canción propia de cada pueblo (creador, 2026-11-23): work/claude-aud-regiones/pueblos.py. */
export type TownTrack = 'chitri' | 'iguanera_muelle' | 'pedasol' | 'punta_venada' | 'cambutal' | 'fonda_sabanas';
export type MusicContext =
    | 'title'
    | 'town'
    | `town:${TownTrack}`
    | 'town_fight'
    | 'crypt'
    | 'guardian'
    | 'field_fight'
    | `region:${RegionTrack}`;
type TrackId = MusicContext | 'dungeon1' | 'dungeon2' | 'dungeon3';

/** Zona no segura → pieza de su región. Las zonas que no estén aquí siguen con la partitura generativa. */
export const REGION_TRACK: Readonly<Record<string, RegionTrack>> = {
    azuero: 'los_santos',
    canajagua: 'los_santos',
    sabanas: 'los_santos',
    cane_pese: 'herrera',
    parrita: 'herrera',
    ocua: 'herrera',
    macanas: 'herrera',
    sarigua: 'herrera',
    iguanera: 'iguanera',
    // REB-14: el faro de Iguanera es una subzona de menos densidad; suena como el resto de la isla.
    iguanera_faro: 'iguanera',
    baru: 'tierras_altas',
    boquete: 'tierras_altas',
    cerro_punta: 'tierras_altas',
    fortuna: 'tierras_altas',
    chame: 'chame',
    darien: 'darien',
    bocas: 'islas',
    perlas: 'islas',
    ancon: 'ancon',
};

/** Pueblo (zona `safe`) → su canción. Villa Raspadura y los pueblos sin canción propia suenan «Fiesta en el atrio». */
export const TOWN_TRACK: Readonly<Record<string, TownTrack>> = {
    chitri: 'chitri',
    iguanera_muelle: 'iguanera_muelle',
    pedasol: 'pedasol',
    punta_venada: 'punta_venada',
    cambutal: 'cambutal',
    fonda_sabanas: 'fonda_sabanas',
};

/** Contextos del mundo abierto: la música local que el jugador asigne a la zona puede taparlos. */
export function isOpenWorldContext(context: MusicContext | null): boolean {
    return context === null || context === 'field_fight' || context.startsWith('region:');
}

// Experimento de desarrollo: rutas del servidor de Vite, sin `new URL(...)` para
// que el build no copie los archivos, y tras `import.meta.env.DEV` para que el
// texto tampoco quede en el JS publicado.
const DEV_DUNGEON_URL: Partial<Record<TrackId, string>> = import.meta.env.DEV
    ? {
          dungeon1: '/assets/dev_dungeon/dungeon1.ogg',
          dungeon2: '/assets/dev_dungeon/dungeon2.ogg',
          dungeon3: '/assets/dev_dungeon/dungeon3.ogg',
      }
    : {};

const TRACK_URL: Partial<Record<TrackId, string>> = {
    // No incrustar estos archivos largos en el JS: Vite los copia con hash y Electron
    // los carga como los GLB. Los efectos cortos sí siguen inline (vite.config).
    // Las canciones de orquesta van en Ogg/Opus (work/claude-aud-juego-musica/exportar.py).
    // Creador (2026-12-13, AUD-PUL-01): «usa la A», portada «Saloma y mejorana» en vez de tierra_del_istmo.ogg.
    title: new URL('../../assets/audio/music/titulo/portada_saloma_y_mejorana.ogg?no-inline', import.meta.url).href,
    town: new URL('../../assets/audio/music/pueblo/fiesta_en_el_atrio.ogg?no-inline', import.meta.url).href,
    'town:chitri': new URL('../../assets/audio/music/pueblo/chitri.ogg?no-inline', import.meta.url).href,
    'town:iguanera_muelle': new URL('../../assets/audio/music/pueblo/iguanera_muelle.ogg?no-inline', import.meta.url)
        .href,
    'town:pedasol': new URL('../../assets/audio/music/pueblo/pedasol.ogg?no-inline', import.meta.url).href,
    'town:punta_venada': new URL('../../assets/audio/music/pueblo/punta_venada.ogg?no-inline', import.meta.url).href,
    'town:cambutal': new URL('../../assets/audio/music/pueblo/cambutal.ogg?no-inline', import.meta.url).href,
    'town:fonda_sabanas': new URL('../../assets/audio/music/pueblo/fonda_sabanas.ogg?no-inline', import.meta.url)
        .href,
    town_fight: new URL('../../assets/audio/music/pueblo_pelea/choque_en_la_plaza.ogg?no-inline', import.meta.url)
        .href,
    crypt: new URL('../../assets/audio/music/cripta/mazmorra_hondo.ogg?no-inline', import.meta.url).href,
    guardian: new URL('../../assets/audio/music/guardian/musica1_propia.ogg?no-inline', import.meta.url).href,
    field_fight: new URL('../../assets/audio/music/region/campo_pelea.ogg?no-inline', import.meta.url).href,
    'region:los_santos': new URL('../../assets/audio/music/region/los_santos.ogg?no-inline', import.meta.url).href,
    'region:herrera': new URL('../../assets/audio/music/region/herrera.ogg?no-inline', import.meta.url).href,
    'region:iguanera': new URL('../../assets/audio/music/region/iguanera.ogg?no-inline', import.meta.url).href,
    'region:tierras_altas': new URL('../../assets/audio/music/region/tierras_altas.ogg?no-inline', import.meta.url)
        .href,
    'region:chame': new URL('../../assets/audio/music/region/chame.ogg?no-inline', import.meta.url).href,
    'region:darien': new URL('../../assets/audio/music/region/darien.ogg?no-inline', import.meta.url).href,
    'region:islas': new URL('../../assets/audio/music/region/islas.ogg?no-inline', import.meta.url).href,
    'region:ancon': new URL('../../assets/audio/music/region/ancon.ogg?no-inline', import.meta.url).href,
    ...DEV_DUNGEON_URL,
};

const DUNGEON_TRACKS = ['dungeon1', 'dungeon2', 'dungeon3'] as const;

/** Bolsa aleatoria: cada pista sale una vez por ciclo y no se repite en el borde. */
export class DungeonPlaylist {
    private bag: TrackId[] = [];
    private previous: TrackId | null = null;

    constructor(private readonly random: () => number = Math.random) {}

    reset(): void {
        this.bag = [];
        this.previous = null;
    }

    next(): TrackId {
        if (this.bag.length === 0) {
            this.bag = [...DUNGEON_TRACKS];
            for (let i = this.bag.length - 1; i > 0; i--) {
                const j = Math.min(i, Math.floor(this.random() * (i + 1)));
                [this.bag[i], this.bag[j]] = [this.bag[j]!, this.bag[i]!];
            }
            if (this.previous !== null && this.bag[0] === this.previous)
                [this.bag[0], this.bag[1]] = [this.bag[1]!, this.bag[0]!];
        }
        const track = this.bag.shift()!;
        this.previous = track;
        return track;
    }
}

/** Duración del fundido cruzado entre contextos musicales (segundos). */
const CROSSFADE_DURATION = 2.0;
/** Constante de tiempo exponencial para setTargetAtTime (segundos). 5 constantes ≈ CROSSFADE_DURATION para llegar al 99 %. */
const CROSSFADE_TC = CROSSFADE_DURATION / 5;
/** Nivel de la música de fondo mientras suena un aviso (victoria, derrota, peligro). */
export const DUCK_LEVEL = 0.25;

/**
 * Contexto empaquetado; null conserva el perfil generativo regional.
 * `town`: la zona actual es segura (pueblo). `guardian`: el piso tiene guardián. `fighting`: hay enemigos en combate
 * cerca o acaban de estarlo (la misma tensión que usa la partitura generativa).
 */
export function musicContext(
    screen: MenuScreen,
    floor: number | null,
    guardian: boolean,
    town = false,
    fighting = false,
    zone: string | null = null,
): MusicContext | null {
    if (screen !== 'game') return 'title';
    // Creador (2026-11-19): la mazmorra suena a caverna y misterio. En un piso con guardián la
    // canción de jefe entra solo cuando hay pelea; el resto del piso sigue con la de la cripta.
    if (floor !== null) return guardian && fighting ? 'guardian' : 'crypt';
    if (town) {
        if (fighting) return 'town_fight';
        // Creador (2026-11-23): una canción distinta para cada pueblo.
        const own = zone ? TOWN_TRACK[zone] : undefined;
        return own ? `town:${own}` : 'town';
    }
    // Creador (2026-11-22): cada región con su música propia, y pelea en el camino fuera de los pueblos.
    const region = zone ? REGION_TRACK[zone] : undefined;
    if (region) return fighting ? 'field_fight' : `region:${region}`;
    return null;
}

interface Playing {
    id: MusicContext;
    track: TrackId;
    source: AudioBufferSourceNode;
    gain: GainNode;
}

export class ContextMusicPlayer {
    private readonly buffers = new Map<TrackId, Promise<AudioBuffer | null>>();
    private readonly dungeon: DungeonPlaylist;
    private current: Playing | null = null;
    private wanted: MusicContext | null = null;
    private overridden = false;
    private duckUntil = 0;

    /** `devDungeon`: rotación de los OGG de estudio en vez de la cripta propia (solo en `npm run dev`, apagada por defecto). */
    constructor(
        private readonly engine: AudioEngine,
        private readonly fetchFn: typeof fetch = fetch.bind(globalThis),
        random: () => number = Math.random,
        private readonly devDungeon: boolean = false,
    ) {
        this.dungeon = new DungeonPlaylist(random);
    }

    /** Contexto cuyo WAV ya está decodificado y en reproducción (para QA). */
    get active(): MusicContext | null {
        return this.current?.id ?? null;
    }

    /** Pista concreta que suena (para comprobar la rotación en desarrollo/QA). */
    get activeTrack(): TrackId | null {
        return this.current?.track ?? null;
    }

    /** Baja la música de fondo durante `seconds` para dejar oír un aviso. */
    duck(seconds: number): void {
        const ctx = this.engine.ctx;
        this.duckUntil = Math.max(this.duckUntil, ctx.currentTime + seconds);
        const level = this.current && !this.overridden ? 0 : 1;
        this.engine.musicIn.gain.setTargetAtTime(level * DUCK_LEVEL, ctx.currentTime, 0.05);
        this.current?.gain.gain.setTargetAtTime(this.overridden ? 0 : DUCK_LEVEL, ctx.currentTime, 0.05);
    }

    /** Cambia de contexto con fundido; `overridden` deja el bus a la música local. */
    update(id: MusicContext | null, overridden: boolean): void {
        this.overridden = overridden;
        if (id !== this.wanted) {
            this.wanted = id;
            if (id === 'crypt') this.dungeon.reset();
            void this.switchTo(id);
        }
        const packaged = this.current?.id === id && !overridden;
        const now = this.engine.ctx.currentTime;
        const ducked = now < this.duckUntil;
        const full = ducked ? DUCK_LEVEL : 1;
        const tc = ducked ? 0.05 : CROSSFADE_TC;
        this.engine.musicIn.gain.setTargetAtTime(packaged || overridden ? 0 : full, now, tc);
        this.current?.gain.gain.setTargetAtTime(packaged ? full : 0, now, tc);
    }

    private buffer(track: TrackId): Promise<AudioBuffer | null> {
        let pending = this.buffers.get(track);
        if (!pending) {
            const url = TRACK_URL[track];
            pending = (url ? this.fetchFn(url) : Promise.reject(new Error('pista solo de desarrollo')))
                .then((response) =>
                    response.ok ? response.arrayBuffer() : Promise.reject(new Error(`HTTP ${response.status}`)),
                )
                .then((bytes) => this.engine.ctx.decodeAudioData(bytes))
                .catch((error: unknown) => {
                    console.warn(`[música] no se pudo cargar ${track}`, error);
                    return null;
                });
            this.buffers.set(track, pending);
        }
        return pending;
    }

    private async switchTo(id: MusicContext | null): Promise<void> {
        const rotating = id === 'crypt' && this.devDungeon;
        const track = rotating ? this.dungeon.next() : id;
        const buffer = track ? await this.buffer(track) : null;
        if (this.wanted !== id) return;
        const ctx = this.engine.ctx;
        const now = ctx.currentTime;
        const old = this.current;
        if (old) {
            // Fundido de salida: la pista anterior baja a 0 en CROSSFADE_DURATION.
            old.gain.gain.setTargetAtTime(0, now, CROSSFADE_TC);
            old.source.stop(now + CROSSFADE_DURATION);
            this.current = null;
        }
        if (!buffer || !id || !track) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = !rotating;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(this.engine.buses.music);
        source.start();
        this.current = { id, track, source, gain };
        if (rotating)
            source.onended = () => {
                if (this.wanted !== 'crypt' || this.current?.source !== source) return;
                this.current = null;
                void this.switchTo('crypt');
            };
        // Aplica enseguida el estado actual sin esperar al próximo fotograma.
        const audible = !this.overridden;
        this.engine.musicIn.gain.setTargetAtTime(audible || this.overridden ? 0 : 1, now, CROSSFADE_TC);
        gain.gain.setTargetAtTime(audible ? 1 : 0, now, CROSSFADE_TC);
    }
}
