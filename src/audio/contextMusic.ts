// Piezas terminadas para contextos (creador, 2026-11-19: «según sea la zona: un
// pueblo, pelea en un pueblo, la mazmorra y pelea de jefe en mazmorra»). Cada una
// suena en bucle: portada, pueblo (zonas `safe`), pelea en pueblo, cripta y
// guardián. Desde 2026-11-22 las regiones del mundo abierto también tienen pieza propia
// (REGION_TRACK) y una de pelea en el camino. La partitura generativa ya no suena (ver heardContext).
// Mazmorra (creador, 2026-12-13, AUD-PUL-01): «cada que entramos a algun piso se elije al
// azar la cancion», entre seis piezas propias («Las seis»). Los tres OGG de estudio de
// `assets/dev_dungeon/` (otro juego, no publicables) ya no los pide ningún código; siguen
// vigilados por `scripts/checkPublishable.mjs`.
import type { MenuScreen } from '../ui/menus';
import type { AudioEngine } from './engine';

/** Piezas propias del mundo abierto (creador, 2026-11-22): work/claude-aud-regiones/regiones.py. */
export type RegionTrack =
    'los_santos' | 'herrera' | 'iguanera' | 'tierras_altas' | 'chame' | 'darien' | 'islas' | 'ancon';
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
    | 'navidad'
    | 'navidad_fight'
    | `region:${RegionTrack}`;
/** Canciones propias de la mazmorra: misterio, desesperanza y combate, normal y rápida (work/claude-audpul01/mazmorra_v1/). */
export const DUNGEON_TRACKS = [
    'raices_de_la_cripta',
    'raices_de_la_cripta_rapida',
    'donde_no_llega_la_luz',
    'donde_no_llega_la_luz_rapida',
    'oro_de_los_hondos',
    'oro_de_los_hondos_rapida',
] as const;
export type DungeonTrack = (typeof DUNGEON_TRACKS)[number];
/** Cerro Ancón tiene dos canciones (creador, 2026-12-28: «Ponlas» a las dos); al llegar se sortea una. */
export const ANCON_TRACKS = ['region:ancon', 'region:ancon_danza'] as const;
/** La isla de Navidad tiene dos canciones para pasear (creador, 2026-12-29: «Turnarla en la isla»); al llegar se sortea una. */
export const NAVIDAD_TRACKS = ['navidad', 'navidad:paseo'] as const;
/** La portada tiene dos canciones (creador, 2026-12-28: «Me gustan» las dos); cada vez que se abre se sortea una. */
export const TITLE_TRACKS = ['title', 'title:tambores'] as const;
type TrackId =
    | MusicContext
    | `mazmorra:${DungeonTrack}`
    | (typeof ANCON_TRACKS)[number]
    | (typeof NAVIDAD_TRACKS)[number]
    | (typeof TITLE_TRACKS)[number];
/** Sitios con más de una canción. */
const PLACE_TRACKS: Partial<Record<MusicContext, readonly [TrackId, TrackId]>> = {
    'region:ancon': ANCON_TRACKS,
    navidad: NAVIDAD_TRACKS,
};

/** Zona no segura → pieza de su región. */
export const REGION_TRACK: Readonly<Record<string, RegionTrack>> = {
    azuero: 'los_santos',
    canajagua: 'los_santos',
    sabanas: 'los_santos',
    // Franjas de Los Santos: suenan como la región que las rodea.
    pedasol_loma: 'los_santos',
    sabanas_cocuyera: 'los_santos',
    sabanas_comejenal: 'los_santos',
    sabanas_gallotes: 'los_santos',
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

/** Pueblo (zona `safe`) → su canción. Villa Raspadura y los pueblos sin canción propia suenan «Domingo en Villa Raspadura». */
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

const TRACK_URL: Partial<Record<TrackId, string>> = {
    // No incrustar estos archivos largos en el JS: Vite los copia con hash y Electron
    // los carga como los GLB. Los efectos cortos sí siguen inline (vite.config).
    // Las canciones de orquesta van en Ogg/Opus (work/claude-aud-juego-musica/exportar.py).
    // Creador (2026-12-28): «El Istmo despierta» y «Tambores del recuerdo» en vez de «Saloma y mejorana».
    title: new URL('../../assets/audio/music/titulo/portada_istmo_despierta.ogg?no-inline', import.meta.url).href,
    'title:tambores': new URL(
        '../../assets/audio/music/titulo/portada_tambores_del_recuerdo.ogg?no-inline',
        import.meta.url,
    ).href,
    town: new URL('../../assets/audio/music/pueblo/fiesta_en_el_atrio.ogg?no-inline', import.meta.url).href,
    'town:chitri': new URL('../../assets/audio/music/pueblo/chitri.ogg?no-inline', import.meta.url).href,
    'town:iguanera_muelle': new URL('../../assets/audio/music/pueblo/iguanera_muelle.ogg?no-inline', import.meta.url)
        .href,
    'town:pedasol': new URL('../../assets/audio/music/pueblo/pedasol.ogg?no-inline', import.meta.url).href,
    'town:punta_venada': new URL('../../assets/audio/music/pueblo/punta_venada.ogg?no-inline', import.meta.url).href,
    'town:cambutal': new URL('../../assets/audio/music/pueblo/cambutal.ogg?no-inline', import.meta.url).href,
    'town:fonda_sabanas': new URL('../../assets/audio/music/pueblo/fonda_sabanas.ogg?no-inline', import.meta.url).href,
    town_fight: new URL('../../assets/audio/music/pueblo_pelea/choque_en_la_plaza.ogg?no-inline', import.meta.url).href,
    'mazmorra:raices_de_la_cripta': new URL(
        '../../assets/audio/music/cripta/raices_de_la_cripta.ogg?no-inline',
        import.meta.url,
    ).href,
    'mazmorra:raices_de_la_cripta_rapida': new URL(
        '../../assets/audio/music/cripta/raices_de_la_cripta_rapida.ogg?no-inline',
        import.meta.url,
    ).href,
    'mazmorra:donde_no_llega_la_luz': new URL(
        '../../assets/audio/music/cripta/donde_no_llega_la_luz.ogg?no-inline',
        import.meta.url,
    ).href,
    'mazmorra:donde_no_llega_la_luz_rapida': new URL(
        '../../assets/audio/music/cripta/donde_no_llega_la_luz_rapida.ogg?no-inline',
        import.meta.url,
    ).href,
    'mazmorra:oro_de_los_hondos': new URL(
        '../../assets/audio/music/cripta/oro_de_los_hondos.ogg?no-inline',
        import.meta.url,
    ).href,
    'mazmorra:oro_de_los_hondos_rapida': new URL(
        '../../assets/audio/music/cripta/oro_de_los_hondos_rapida.ogg?no-inline',
        import.meta.url,
    ).href,
    guardian: new URL('../../assets/audio/music/guardian/musica1_propia.ogg?no-inline', import.meta.url).href,
    // PROPUESTA (2026-12-24): «Nochebuena en el portal», mapa de Navidad.
    navidad: new URL('../../assets/audio/music/navidad/nochebuena_en_el_portal.ogg?no-inline', import.meta.url).href,
    // La otra canción de la isla, sin nombre todavía.
    'navidad:paseo': new URL('../../assets/audio/music/navidad/paseo_navidad.ogg?no-inline', import.meta.url).href,
    // Creador (2026-12-29): la canción navideña nueva suena «en las peleas» de la isla. Nombre provisional.
    navidad_fight: new URL('../../assets/audio/music/navidad/pelea_navidad.ogg?no-inline', import.meta.url).href,
    field_fight: new URL('../../assets/audio/music/region/campo_pelea.ogg?no-inline', import.meta.url).href,
    'region:los_santos': new URL('../../assets/audio/music/region/los_santos.ogg?no-inline', import.meta.url).href,
    'region:herrera': new URL('../../assets/audio/music/region/herrera.ogg?no-inline', import.meta.url).href,
    'region:iguanera': new URL('../../assets/audio/music/region/iguanera.ogg?no-inline', import.meta.url).href,
    'region:tierras_altas': new URL('../../assets/audio/music/region/tierras_altas.ogg?no-inline', import.meta.url)
        .href,
    'region:chame': new URL('../../assets/audio/music/region/chame.ogg?no-inline', import.meta.url).href,
    'region:darien': new URL('../../assets/audio/music/region/darien.ogg?no-inline', import.meta.url).href,
    'region:islas': new URL('../../assets/audio/music/region/islas.ogg?no-inline', import.meta.url).href,
    // «Niebla en el cerro» y «La Tulivieja baila» (work/claude-aud-estudio/completas.py).
    'region:ancon': new URL('../../assets/audio/music/region/ancon.ogg?no-inline', import.meta.url).href,
    'region:ancon_danza': new URL('../../assets/audio/music/region/ancon_danza.ogg?no-inline', import.meta.url).href,
};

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
            this.bag = DUNGEON_TRACKS.map((name) => `mazmorra:${name}` as const);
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
/** Si se vuelve a una canción antes de este tiempo (s), sigue donde iba: una pelea no la rebobina. */
export const RESUME_SECONDS = 120;
/** Las que siempre empiezan por su entrada. */
const FROM_START: ReadonlySet<string> = new Set(['title', 'guardian', 'town_fight', 'field_fight', 'navidad_fight']);
/** Pistas decodificadas que se guardan a la vez: dos minutos en estéreo ocupan unos 46 MB. */
export const MAX_BUFFERS = 4;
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
    // El mapa de Navidad es un sitio aparte (scenes/houseScene.ts), no una zona del mundo.
    if (zone === 'navidad') return fighting ? 'navidad_fight' : 'navidad';
    // Creador (2026-11-22): cada región con su música propia, y pelea en el camino fuera de los pueblos.
    const region = zone ? REGION_TRACK[zone] : undefined;
    if (region) return fighting ? 'field_fight' : `region:${region}`;
    return null;
}

/**
 * Lo que suena cuando el sitio no tiene canción (mar abierto, el primer instante de un mundo): la última
 * región o pueblo. Creador (2027-01-02): la partitura generativa vieja ya no debe oírse en el juego.
 */
export function heardContext(context: MusicContext | null, last: MusicContext | null): MusicContext {
    if (context) return context;
    return last && (last === 'town' || last.startsWith('town:') || last.startsWith('region:'))
        ? last
        : 'region:los_santos';
}

interface Playing {
    id: MusicContext;
    track: TrackId;
    source: AudioBufferSourceNode;
    gain: GainNode;
    /** Reloj del contexto en el que la canción habría empezado desde cero. */
    zero: number;
}

export class ContextMusicPlayer {
    private readonly buffers = new Map<TrackId, Promise<AudioBuffer | null>>();
    private readonly dungeon: DungeonPlaylist;
    private current: Playing | null = null;
    private wanted: MusicContext | null = null;
    private overridden = false;
    private duckUntil = 0;
    /** Piso cuya canción se sorteó (`undefined` fuera de la mazmorra) y la canción que le tocó. */
    private cryptFloor: number | null | undefined = undefined;
    private cryptTrack: TrackId | null = null;
    /** Canción que le tocó a cada sitio de `PLACE_TRACKS` y cuándo se estuvo allí por última vez. */
    private readonly placeTrack = new Map<MusicContext, { track: TrackId; at: number }>();
    /** Canción sorteada para la portada. */
    private titleTrack: TrackId = 'title';
    private switchSeq = 0;
    /** Hay una pista pedida que aún se descarga o decodifica. */
    private loading = false;
    /** Dónde se quedó cada canción y cuándo se dejó. */
    private readonly left = new Map<TrackId, { offset: number; at: number }>();

    constructor(
        private readonly engine: AudioEngine,
        private readonly fetchFn: typeof fetch = fetch.bind(globalThis),
        private readonly random: () => number = Math.random,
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
        const level = (this.current || this.loading) && !this.overridden ? 0 : 1;
        this.engine.musicIn.gain.setTargetAtTime(level * DUCK_LEVEL, ctx.currentTime, 0.05);
        this.current?.gain.gain.setTargetAtTime(this.overridden ? 0 : DUCK_LEVEL, ctx.currentTime, 0.05);
    }

    /**
     * Cambia de contexto con fundido; `overridden` deja el bus a la música local. En la mazmorra, cada piso
     * nuevo sortea su canción; la pelea del guardián no la cambia: al acabar vuelve la misma del piso.
     */
    update(id: MusicContext | null, overridden: boolean, floor: number | null = null): void {
        this.overridden = overridden;
        if (id !== 'crypt' && id !== 'guardian') this.cryptFloor = undefined;
        let newSong = false;
        if (id === 'crypt' && (this.cryptTrack === null || floor !== this.cryptFloor)) {
            this.cryptFloor = floor;
            this.cryptTrack = this.dungeon.next();
            newSong = this.wanted === 'crypt';
        }
        // La pelea de la isla solo suena en la isla: por larga que sea, cuenta como seguir allí.
        const place = id === 'navidad_fight' ? 'navidad' : id;
        const tracks = place ? PLACE_TRACKS[place] : undefined;
        if (place && tracks) {
            const at = this.engine.ctx.currentTime;
            const last = this.placeTrack.get(place);
            // Una pelea o una salida corta no cambian la canción: sigue donde iba.
            const draw = !last || (this.wanted !== id && at - last.at >= RESUME_SECONDS);
            this.placeTrack.set(place, { track: draw ? tracks[this.random() < 0.5 ? 0 : 1] : last.track, at });
        }
        if (id === 'title' && this.wanted !== id) this.titleTrack = TITLE_TRACKS[this.random() < 0.5 ? 0 : 1];
        if (id !== this.wanted || newSong) {
            this.wanted = id;
            void this.switchTo(id);
        }
        // Mientras carga la siguiente sigue la que sonaba: ni silencio ni un asomo de la partitura generativa.
        const packaged = (this.loading || this.current?.id === id) && !overridden;
        const now = this.engine.ctx.currentTime;
        const ducked = now < this.duckUntil;
        const full = ducked ? DUCK_LEVEL : 1;
        const tc = ducked ? 0.05 : CROSSFADE_TC;
        this.engine.musicIn.gain.setTargetAtTime(packaged || overridden ? 0 : full, now, tc);
        this.current?.gain.gain.setTargetAtTime(packaged ? full : 0, now, tc);
    }

    private buffer(track: TrackId): Promise<AudioBuffer | null> {
        let pending = this.buffers.get(track);
        // Al reinsertar, el orden del mapa es el de uso: la primera es la más antigua.
        if (pending) {
            this.buffers.delete(track);
            this.buffers.set(track, pending);
        } else {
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
            for (const old of this.buffers.keys()) {
                if (this.buffers.size <= MAX_BUFFERS) break;
                if (old !== track && old !== this.current?.track) this.buffers.delete(old);
            }
        }
        return pending;
    }

    private async switchTo(id: MusicContext | null): Promise<void> {
        const seq = ++this.switchSeq;
        const track =
            id === 'crypt'
                ? this.cryptTrack
                : id === 'title'
                  ? this.titleTrack
                  : ((id && this.placeTrack.get(id)?.track) ?? id);
        this.loading = track !== null;
        const buffer = track ? await this.buffer(track) : null;
        if (this.wanted !== id || seq !== this.switchSeq) return;
        this.loading = false;
        const ctx = this.engine.ctx;
        const now = ctx.currentTime;
        const old = this.current;
        if (old) {
            // Fundido de salida: la pista anterior baja a 0 en CROSSFADE_DURATION.
            old.gain.gain.setTargetAtTime(0, now, CROSSFADE_TC);
            old.source.stop(now + CROSSFADE_DURATION);
            const total = old.source.buffer?.duration ?? 0;
            if (total > 0) this.left.set(old.track, { offset: (now - old.zero) % total, at: now });
            this.current = null;
        }
        if (!buffer || !id || !track) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(this.engine.buses.music);
        const pause = this.left.get(track);
        const offset = pause && !FROM_START.has(id) && now - pause.at < RESUME_SECONDS ? pause.offset : 0;
        source.start(now, offset);
        this.current = { id, track, source, gain, zero: now - offset };
        // Aplica enseguida el estado actual sin esperar al próximo fotograma.
        const audible = !this.overridden;
        this.engine.musicIn.gain.setTargetAtTime(audible || this.overridden ? 0 : 1, now, CROSSFADE_TC);
        gain.gain.setTargetAtTime(audible ? 1 : 0, now, CROSSFADE_TC);
    }
}
