// Guardado en 12 ranuras y opciones, sobre `localStorage` (o cualquier objeto
// con la misma forma, para los tests). Nada sale del equipo.
import { LOADING_MOTIONS, savedLoadingStyle, type LoadingMotion, type LoadingStyle } from '../loadingScreenLogic';
import { CAMERA_MODES, LEGACY_CAMERA_MODE_MAP, type CameraMode } from '../../camera/types';
import { DEV_INFO_MODES, type DevInfoMode } from '../perfOverlay';
import { LANGUAGES, type Language } from '../../i18n';
import {
    PLACE_SCENES,
    CHARACTER_SEXES,
    PRIMARY_STATS,
    type CharacterSex,
    type LegacySaveDataV1,
    type LegacySaveDataV2,
    type ProgressionGains,
    type SaveData,
    type SavePlace,
} from '../../rpg/contracts';
import { CAST_MODES, type CastMode } from '../../sim/castModes';
import { LOCK_MODES, type LockMode } from '../../sim/lock';
import { DAY_LENGTH_DEFAULT_MINUTES, normalizeDayLengthMinutes } from '../../world/dayNight';
import { isSavedHouseRoom } from '../../world/placement';

/** Lo mínimo de `Storage` que se usa. */
export interface KeyValueStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

/** Ranuras de guardado (las 3 de antes son las 3 primeras: mismas claves). */
export const SLOT_COUNT = 12;
/** Largo máximo del nombre de una ranura. */
export const LABEL_MAX = 40;
const SAVE_PREFIX = 'frankmangames.save.';
export const V1_BACKUP_PREFIX = 'frankmangames.backup.v1.';
export const V2_BACKUP_PREFIX = 'frankmangames.backup.v2.';
export const SLOT_BACKUP_PREFIX = 'frankmangames.backup.slot.';
const OPTIONS_KEY = 'frankmangames.options';
/** Piedras Pintadas guardadas aparte por personaje (antes de que el guardado llevara el lugar). */
const STONES_PREFIX = 'frankmangames.piedras.';

export interface SlotSummary {
    slot: number;
    /** Nombre de la ranura: el que puso el jugador o, si no, el del personaje. */
    label: string;
    name: string;
    classId: string;
    level: number;
    savedAt: string;
    /** Sitio: zona o piso de la mazmorra (null si el guardado no lo sabe). */
    place: string | null;
    /** Mundo abierto o mazmorra. */
    scene: SavePlace['scene'];
    /** Segundos jugados (0 si no consta). */
    playSeconds: number;
}

export type SaveReadResult =
    | { kind: 'empty' }
    | { kind: 'invalid' }
    | { kind: 'loaded'; data: SaveData }
    | { kind: 'migrated'; data: SaveData; sourceVersion: 1 | 2 };

export interface SaveReadNotice {
    template: string;
    vars: Readonly<Record<string, string | number>>;
    tone: 'info' | 'warn';
}

export function saveReadNotice(result: SaveReadResult, slot: number): SaveReadNotice {
    const vars = { slot: slot + 1 };
    if (result.kind === 'empty') return { template: 'La ranura {slot} está vacía.', vars, tone: 'warn' };
    if (result.kind === 'invalid')
        return {
            template:
                'No se puede leer el guardado de la ranura {slot}. Puede estar dañado o usar una versión no compatible.',
            vars,
            tone: 'warn',
        };
    if (result.kind === 'migrated')
        return {
            template: 'Guardado antiguo (versión {version}) actualizado y cargado en la ranura {slot}.',
            vars: { ...vars, version: result.sourceVersion },
            tone: 'info',
        };
    return { template: 'Cargada la ranura {slot}.', vars, tone: 'info' };
}

/** Comprobación de forma: protege de guardados rotos o de otra versión. */
export function isSaveData(x: unknown): x is SaveData {
    if (!x || typeof x !== 'object') return false;
    const s = x as Record<string, unknown>;
    return (
        s['version'] === 3 &&
        typeof s['name'] === 'string' &&
        typeof s['classId'] === 'string' &&
        typeof s['level'] === 'number' &&
        typeof s['xp'] === 'number' &&
        typeof s['gold'] === 'number' &&
        Array.isArray(s['inventory']) &&
        typeof s['equipment'] === 'object' &&
        s['equipment'] !== null &&
        Array.isArray(s['known']) &&
        Array.isArray(s['hotbar'])
    );
}

const legacyShapeOk = (s: Record<string, unknown>): boolean =>
    typeof s['name'] === 'string' &&
    typeof s['classId'] === 'string' &&
    typeof s['level'] === 'number' &&
    typeof s['xp'] === 'number' &&
    typeof s['gold'] === 'number' &&
    Array.isArray(s['inventory']) &&
    !!s['equipment'] &&
    typeof s['equipment'] === 'object' &&
    Array.isArray(s['known']) &&
    Array.isArray(s['hotbar']);

function isLegacySaveDataV1(x: unknown): x is LegacySaveDataV1 {
    if (!x || typeof x !== 'object') return false;
    const s = x as Record<string, unknown>;
    return s['version'] === 1 && legacyShapeOk(s);
}

/** v2: mismo formato que el actual; sólo cambió la regla de coste de características. */
function isLegacySaveDataV2(x: unknown): x is LegacySaveDataV2 {
    if (!x || typeof x !== 'object') return false;
    const s = x as Record<string, unknown>;
    return s['version'] === 2 && legacyShapeOk(s);
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

/** Campo opcional: descartar corrupción sin invalidar el resto de la partida. */
function normalizeSpectral(raw: unknown): SaveData['spectral'] {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const o = raw as Record<string, unknown>;
    const active = o['active'],
        deaths = o['deaths'];
    if (typeof active !== 'boolean' || typeof deaths !== 'number' || !Number.isSafeInteger(deaths) || deaths < 0)
        return undefined;
    return { active, deaths };
}

/** UI-PUL-03: nombre de ranura con el que `src/dev/presets.ts` marca las partidas de prueba. */
export const TEST_SAVE_PREFIX = 'Prueba · ';

/** UI-PUL-03: ¿es una partida de prueba? (no guarda la disposición de ventanas). */
export function isTestSave(d: { label?: string } | null | undefined): boolean {
    return typeof d?.label === 'string' && d.label.startsWith(TEST_SAVE_PREFIX);
}

/** Recorta y limpia el nombre de una ranura (vacío = sin nombre propio). */
export function cleanLabel(raw: unknown): string | undefined {
    if (typeof raw !== 'string') return undefined;
    const t = raw
        .replace(/[\u0000-\u001f]/g, ' ')
        .trim()
        .slice(0, LABEL_MAX);
    return t === '' ? undefined : t;
}

/**
 * Lugar guardado con forma válida, o null. No sabe qué pisos o piedras existen:
 * eso se decide al cargar (`src/world/placement.ts`).
 */
export function normalizePlace(raw: unknown): SavePlace | null {
    if (!raw || typeof raw !== 'object') return null;
    const o = raw as Record<string, unknown>;
    const scene = PLACE_SCENES.includes(o['scene'] as SavePlace['scene']) ? (o['scene'] as SavePlace['scene']) : null;
    if (!scene) return null;
    const hasPos = finite(o['x']) && finite(o['y']);
    const floor = scene === 'dungeon' && finite(o['floor']) ? Math.floor(o['floor']) : null;
    const place: SavePlace = {
        scene,
        dungeon: scene === 'dungeon' ? (strOrNull(o['dungeon']) ?? 'crypt') : null,
        floor: scene === 'dungeon' ? (floor ?? 0) : null,
        x: hasPos ? (o['x'] as number) : null,
        y: hasPos ? (o['y'] as number) : null,
        stone: strOrNull(o['stone']),
        timeOfDay: finite(o['timeOfDay']) ? o['timeOfDay'] - Math.floor(o['timeOfDay']) : null,
    };
    if (Array.isArray(o['knownStones']))
        place.knownStones = [...new Set(o['knownStones'].filter((k): k is string => typeof k === 'string'))];
    if (finite(o['playSeconds']) && o['playSeconds'] > 0) place.playSeconds = o['playSeconds'];
    const name = strOrNull(o['name']);
    if (name) place.name = name.slice(0, 80);
    if (scene === 'overworld') {
        if (o['barriada'] === true) place.barriada = true;
        if (o['navidad'] === true) place.navidad = true;
        if (typeof o['mapa'] === 'string' && /^[a-z0-9-]{1,40}$/.test(o['mapa'])) place.mapa = o['mapa'];
        if (isSavedHouseRoom(o['houseRoom'])) place.houseRoom = o['houseRoom'];
    }
    return place;
}

/** Alias de IDs obsoletos: un guardado viejo puede contener ids que ya no existen en data/. */
const LEGACY_ID_ALIAS: Record<string, string> = {
    // DATA-01: 'tri_tambor_azuerо' terminaba en 'о' cirílica (U+043E) en vez de 'o' latina.
    'tri_tambor_azuer\u043e': 'tri_tambor_azuerо',
    'tri_tambor_azuer\u043e_head': 'tri_tambor_azuerо_head',
    'tri_tambor_azuer\u043e_chest': 'tri_tambor_azuerо_chest',
    'tri_tambor_azuer\u043e_hands': 'tri_tambor_azuerо_hands',
    'tri_tambor_azuer\u043e_feet': 'tri_tambor_azuerо_feet',
    'tri_tambor_azuer\u043e_back': 'tri_tambor_azuerо_back',
};

/** Resuelve un id obsoleto a su equivalente actual. */
function migrateItemId(id: string): string {
    return LEGACY_ID_ALIAS[id] ?? id;
}

/**
 * Lleva un guardado de cualquier versión anterior a la forma actual:
 * - sin `place` (antes de `guardado-presets`): en su Piedra Pintada de
 *   reaparición, leída de lo que se guardaba aparte por personaje;
 * - `place` o `label` rotos se descartan sin perder la partida.
 * Devuelve null si no es un guardado.
 */
export function migrateSave(raw: unknown, legacy?: KeyValueStore): SaveData | null {
    if (!isSaveData(raw) && !isLegacySaveDataV1(raw) && !isLegacySaveDataV2(raw)) return null;
    const sourceVersion = raw.version;
    const allocated = { ...(raw.allocated ?? {}) };
    const historicSpent = PRIMARY_STATS.reduce((sum, stat) => {
        const value = allocated[stat];
        return sum + (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);
    }, 0);
    const stored =
        typeof raw.unspentStatPoints === 'number' && Number.isFinite(raw.unspentStatPoints)
            ? Math.max(0, Math.floor(raw.unspentStatPoints))
            : 0;
    const out: SaveData =
        sourceVersion === 1
            ? {
                  ...raw,
                  version: 3,
                  allocated: {},
                  unspentStatPoints: stored + historicSpent,
                  migration: {
                      sourceVersion: 1,
                      policy: 'refund-historic-capital',
                      migratedAt: new Date().toISOString(),
                      historicAllocated: allocated,
                      warnings:
                          historicSpent > 0
                              ? [
                                    'Las características se reiniciaron y su capital histórico quedó libre para repartir con los nuevos costes.',
                                ]
                              : [],
                  },
              }
            : sourceVersion === 2
              ? // V3: cambió la REGLA DE COSTE (Vitalidad fija 1, Espíritu fijo 2, demás por
                // tramos sobre unidades), no las unidades. Se conservan tal cual; el coste
                // futuro y el reembolso del reset siguen la regla nueva sobre lo guardado.
                // El reembolso es determinista: capital de la regla nueva sobre las unidades.
                {
                    ...raw,
                    version: 3,
                    migration: {
                        sourceVersion: 2,
                        policy: 'keep-units-new-cost-rule',
                        migratedAt: new Date().toISOString(),
                        historicAllocated: allocated,
                        warnings:
                            historicSpent > 0
                                ? [
                                      'La regla de coste de características cambió (Vitalidad 1, Espíritu 2, demás por tramos); se conservan tus unidades y el reinicio devuelve el capital según la regla nueva.',
                                  ]
                                : [],
                    },
                }
              : { ...raw };
    const spectral = normalizeSpectral(raw.spectral);
    if (spectral) out.spectral = spectral;
    else delete out.spectral;
    const migrateItem = (item: unknown): unknown => {
        if (!item || typeof item !== 'object') return item;
        const it = item as { id?: string; rolled?: { stat: string; op: string; value: number }[]; setId?: string };
        if (typeof it.id === 'string') it.id = migrateItemId(it.id);
        if (typeof it.setId === 'string') it.setId = migrateItemId(it.setId);
        if (Array.isArray(it.rolled)) {
            it.rolled = it.rolled.map((m) => {
                if (!m || typeof m !== 'object') return m;
                let stat = m.stat;
                if (stat === 'damage.physical') stat = 'damage.earth';
                else if (stat === 'resist.physical') stat = 'resist.earth';
                else if (stat === 'damage.storm') stat = 'damage.lightning';
                else if (stat === 'resist.storm') stat = 'resist.lightning';
                return { ...m, stat };
            });
        }
        return it;
    };
    if (Array.isArray(out.inventory)) out.inventory = out.inventory.map(migrateItem) as typeof out.inventory;
    if (out.equipment && typeof out.equipment === 'object') {
        for (const [k, v] of Object.entries(out.equipment)) {
            (out.equipment as Record<string, unknown>)[k] = migrateItem(v);
        }
    }
    if (Array.isArray(out.bank)) out.bank = out.bank.map(migrateItem) as typeof out.bank;
    const label = cleanLabel(raw.label);
    if (label) out.label = label;
    else delete out.label;
    const place = normalizePlace(raw.place);
    if (place) {
        out.place = place;
        return out;
    }
    // Guardado antiguo: la piedra (y las conocidas) que hubiera para ese personaje.
    const stones = readLegacyStones(legacy, raw.name);
    out.place = {
        scene: 'overworld',
        dungeon: null,
        floor: null,
        x: null,
        y: null,
        stone: strOrNull(stones?.respawn),
        timeOfDay: null,
    };
    if (Array.isArray(stones?.known))
        out.place.knownStones = stones.known.filter((k): k is string => typeof k === 'string');
    return out;
}

function readLegacyStones(
    store: KeyValueStore | undefined,
    name: string,
): { known?: unknown; respawn?: unknown } | null {
    try {
        const v: unknown = JSON.parse(store?.getItem(STONES_PREFIX + name) ?? 'null');
        return v && typeof v === 'object' ? (v as { known?: unknown; respawn?: unknown }) : null;
    } catch {
        return null;
    }
}

export class SaveStore {
    private readonly pendingMigrationNotices = new Map<number, 1 | 2>();

    constructor(private readonly store: KeyValueStore) {}

    private key(slot: number): string {
        if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) throw new Error(`Ranura no válida: ${slot}`);
        return SAVE_PREFIX + slot;
    }

    /** Lee y clasifica la ranura; los datos antiguos se migran y respaldan antes de devolverlos. */
    readResult(slot: number): SaveReadResult {
        const key = this.key(slot);
        try {
            const raw = this.store.getItem(key);
            if (raw === null) {
                this.pendingMigrationNotices.delete(slot);
                return { kind: 'empty' };
            }
            const parsed: unknown = JSON.parse(raw);
            const migrated = migrateSave(parsed, this.store);
            if (!migrated) {
                this.pendingMigrationNotices.delete(slot);
                return { kind: 'invalid' };
            }
            const sourceVersion = isLegacySaveDataV1(parsed) ? 1 : isLegacySaveDataV2(parsed) ? 2 : null;
            if (sourceVersion !== null) {
                // Respaldo de la versión antigua antes de reescribir: el contrato de
                // guardado promete no destruir partidas al migrar.
                const backupKey = (sourceVersion === 1 ? V1_BACKUP_PREFIX : V2_BACKUP_PREFIX) + slot;
                if (this.store.getItem(backupKey) === null) this.store.setItem(backupKey, raw);
                try {
                    this.store.setItem(this.key(slot), JSON.stringify(migrated));
                    const check: unknown = JSON.parse(this.store.getItem(this.key(slot)) ?? 'null');
                    if (!isSaveData(check)) throw new Error('el guardado migrado no valida');
                } catch (error) {
                    this.store.setItem(this.key(slot), raw);
                    throw error;
                }
                this.pendingMigrationNotices.set(slot, sourceVersion);
                return { kind: 'migrated', data: migrated, sourceVersion };
            }
            const pendingVersion = this.pendingMigrationNotices.get(slot);
            if (pendingVersion !== undefined && migrated.migration?.sourceVersion === pendingVersion)
                return { kind: 'migrated', data: migrated, sourceVersion: pendingVersion };
            this.pendingMigrationNotices.delete(slot);
            return { kind: 'loaded', data: migrated };
        } catch {
            this.pendingMigrationNotices.delete(slot);
            return { kind: 'invalid' };
        }
    }

    acknowledgeMigration(slot: number): void {
        this.pendingMigrationNotices.delete(slot);
    }

    /** El guardado de la ranura ya migrado a la forma actual, o null. */
    read(slot: number): SaveData | null {
        const result = this.readResult(slot);
        return result.kind === 'loaded' || result.kind === 'migrated' ? result.data : null;
    }

    write(slot: number, data: SaveData): void {
        this.store.setItem(this.key(slot), JSON.stringify(data));
        this.pendingMigrationNotices.delete(slot);
    }

    /**
     * Guarda en la ranura, pero primero copia el guardado anterior como respaldo
     * (una sola copia por ranura, se sobrescribe).
     * Si la ranura está vacía, solo escribe sin respaldo.
     */
    backupAndWrite(slot: number, data: SaveData): void {
        const existing = this.store.getItem(this.key(slot));
        if (existing != null) {
            this.store.setItem(SLOT_BACKUP_PREFIX + slot, existing);
        }
        this.write(slot, data);
    }

    /** Lee el respaldo de una ranura, si existe. */
    readBackup(slot: number): SaveData | null {
        const raw = this.store.getItem(SLOT_BACKUP_PREFIX + slot);
        if (!raw) return null;
        try {
            const parsed: unknown = JSON.parse(raw);
            return migrateSave(parsed, this.store);
        } catch {
            return null;
        }
    }

    remove(slot: number): void {
        this.store.removeItem(this.key(slot));
        this.pendingMigrationNotices.delete(slot);
    }

    /** Cambia el nombre de la ranura (vacío = vuelve al del personaje). false si está vacía. */
    rename(slot: number, label: string): boolean {
        const d = this.read(slot);
        if (!d) return false;
        const clean = cleanLabel(label);
        const next: SaveData = { ...d };
        if (clean) next.label = clean;
        else delete next.label;
        this.write(slot, next);
        return true;
    }

    /** Una entrada por ranura; null si está vacía o ilegible. */
    list(): (SlotSummary | null)[] {
        return Array.from({ length: SLOT_COUNT }, (_, slot) => {
            const d = this.read(slot);
            return d ? summarize(slot, d) : null;
        });
    }

    unreadableSlots(): number[] {
        return Array.from({ length: SLOT_COUNT }, (_, slot) => slot).filter(
            (slot) => this.readResult(slot).kind === 'invalid',
        );
    }

    /** La ranura guardada más reciente (para «Continuar»). */
    latest(): number | null {
        let best: SlotSummary | null = null;
        for (const s of this.list()) if (s && (!best || s.savedAt > best.savedAt)) best = s;
        return best?.slot ?? null;
    }

    firstEmpty(): number | null {
        const i = this.list().findIndex((s) => s === null);
        return i < 0 ? null : i;
    }
}

/** Resumen de un guardado para la lista de ranuras. */
export function summarize(slot: number, d: SaveData): SlotSummary {
    const p = d.place;
    return {
        slot,
        label: d.label ?? d.name,
        name: d.name,
        classId: d.classId,
        level: d.level,
        savedAt: d.savedAt,
        place: p?.name ?? null,
        scene: p?.scene ?? 'overworld',
        playSeconds: p?.playSeconds ?? 0,
    };
}

// ─── Opciones ──────────────────────────────────────────────────────────────

/** Temas de la interfaz (colores en `src/ui/styles/themes.css`): neutro, los cinco elementales, claro y alto contraste. */
export const THEMES = [
    'pergamino',
    'fuego',
    'oro',
    'atardecer',
    'agua',
    'viento',
    'tierra',
    'naturaleza',
    'claro',
    'contraste',
] as const;
export type ThemeId = (typeof THEMES)[number];
/** Temas que ya no existen → su sucesor (guardados de versiones anteriores). */
const OLD_THEMES: Record<string, ThemeId> = { noche: 'agua', bosque: 'naturaleza' };
/** Juegos de letra del sistema (sin descargas). */
export const FONTS = ['clasica', 'libro', 'moderna', 'legible', 'futurista', 'retro'] as const;
export type FontId = (typeof FONTS)[number];
/** Límite de fotogramas por segundo; 0 = sin límite. */
export const FPS_CAPS = [0, 30, 60, 120] as const;
/** Calidad de las sombras del sol: sin sombras, mapa pequeño sin filtrar o mapa completo filtrado. */
export const SHADOW_LEVELS = ['no', 'bajas', 'altas'] as const;
export type ShadowLevel = (typeof SHADOW_LEVELS)[number];
/** Suavizado de bordes: FXAA se cambia al momento; MSAA es del contexto WebGL y se aplica al reiniciar. */
export const ANTIALIAS_MODES = ['no', 'fxaa', 'msaa'] as const;
export type AntialiasMode = (typeof ANTIALIAS_MODES)[number];
/** Cuándo se ve la barra de vida sobre un enemigo. */
export const ENEMY_BAR_MODES = ['siempre', 'heridos', 'objetivo', 'nunca'] as const;
export type EnemyBarMode = (typeof ENEMY_BAR_MODES)[number];

/**
 * Opciones del jugador. Consenso de las dos referencias: de FATE (config.dat)
 * pantalla completa, FPS visibles, volúmenes y detalle de sombras y
 * partículas; de DOFUS 3 temas de interfaz, escala de la interfaz, bloquear
 * las ventanas, cuadrícula, calidad gráfica por niveles y qué se muestra sobre
 * los enemigos. Lo demás es propio (ver docs/propuestas/OPCIONES_E_INTERFAZ.md).
 */
/** Tamaños de ventana de escritorio (área de dibujo, en píxeles). */
export const WINDOW_SIZES = ['1280x720', '1920x1080', '2560x1440', '3440x1440', '3840x2160'] as const;
export type WindowSizeId = (typeof WINDOW_SIZES)[number];

export const DEV_PROGRESSION_PROFILES = ['productivo', 'anterior-5-5-5', 'historico-5-20-30', 'personalizado'] as const;
export type DevProgressionProfile = (typeof DEV_PROGRESSION_PROFILES)[number];

export const MENU_STYLES = ['clasico', 'tallado', 'limpio'] as const;
/** AJUSTES-01: canales de sonido que se callan con un clic sin perder su nivel. */
export const SOUND_CHANNELS = ['volume', 'musicVolume', 'sfxVolume', 'ambienceVolume', 'uiVolume'] as const;
export type SoundChannel = (typeof SOUND_CHANNELS)[number];
export type SoundLevels = Pick<GameOptions, SoundChannel>;
/** Nivel que suena de verdad en cada canal: los callados van a 0. */
export const soundLevels = (o: Pick<GameOptions, SoundChannel> & { muted?: readonly SoundChannel[] }): SoundLevels =>
    Object.fromEntries(SOUND_CHANNELS.map((c) => [c, o.muted?.includes(c) ? 0 : o[c]])) as SoundLevels;
export const CRIT_SOUNDS = [
    'campanas',
    'voz',
    'marimba',
    'acordeon',
    'cascabel',
    'tambor',
    'vidrio',
    'machete',
    'trueno',
    'monedas',
    'clasico',
] as const;
export { LOADING_MOTIONS, LOADING_STYLES } from '../loadingScreenLogic';

export interface GameOptions {
    /** Idioma de la interfaz. */
    language: Language;
    // Cámara
    /** Multiplicador del giro de cámara (ratón y teclas). */
    cameraSensitivity: number;
    invertCameraX: boolean;
    invertCameraY: boolean;
    /** Grados por segundo al girar con las teclas de cámara. */
    cameraKeySpeed: number;
    /** Seguir, autoenfoque, inteligente o estática por casilla. */
    cameraMode: CameraMode;
    /** Suavidad del movimiento (0 = casi instantánea, 1 = muy suave). */
    cameraSmoothing: number;
    /** JL-103: mostrar el nombre del modo de cámara junto al minimapa. */
    showCameraModeLabel: boolean;
    // Pantalla
    fullscreen: boolean;
    windowSize: WindowSizeId;
    /** U11: información de desarrollo: resumen, completa u oculta. */
    devInfo: DevInfoMode;
    fpsCap: number;
    // Gráficos
    shadows: ShadowLevel;
    /** Fracción de la hierba y las flores que se dibuja (0–1). */
    vegetationDensity: number;
    /** Distancia de visión en metros (plano lejano de la cámara; la niebla la acompaña). */
    viewDistance: number;
    /** Multiplicador de las partículas de los efectos (0 = ninguna). */
    particles: number;
    /** Resolución interna respecto a la de la pantalla (0,5 = la mitad de píxeles por lado). */
    renderScale: number;
    antialias: AntialiasMode;
    /** Tratamiento de la imagen del mundo; la interfaz conserva sus colores. */
    visualStyle: 'pintura' | 'natural';
    /** Recortar árboles y casas que tapan al personaje. */
    occlusionCut: boolean;
    // Interfaz
    theme: ThemeId;
    menuStyle: (typeof MENU_STYLES)[number];
    loadingStyle: LoadingStyle;
    /** Dibujo en marcha de las cargas Bitácora, Horizonte y Umbral. */
    loadingMotion: LoadingMotion;
    font: FontId;
    /** Escala de toda la interfaz (paneles, HUD y ventanas). */
    uiScale: number;
    /** Escala calculada del tamaño real de la pantalla (si no, la de `uiScale`). */
    uiScaleAuto: boolean;
    /** Tamaño de los iconos de la barra de hechizos (sobre la escala general). */
    hotbarIconScale: number;
    /** Tamaño de las casillas de la mochila (sobre la escala general). */
    bagIconScale: number;
    /** Opacidad del fondo de las ventanas (1 = opaco). */
    windowOpacity: number;
    /** Transiciones y animaciones de la interfaz. */
    uiAnimations: boolean;
    /** Tamaño de letra del registro de combate, en píxeles. */
    combatLogSize: number;
    /** Retardo antes de mostrar un tooltip, en milisegundos. */
    tooltipDelay: number;
    /** Ventanas fijas: no se pueden arrastrar. */
    lockWindows: boolean;
    // Juego
    enemyBars: EnemyBarMode;
    /** Números de daño y curación flotantes. */
    damageNumbers: boolean;
    /** Cartel con nombre y nivel sobre los enemigos. */
    enemyLabels: boolean;
    /** HADA-01: hada guía junto al personaje (luz y objetivo fijado). */
    guideFairy: boolean;
    /** Pedir confirmación antes de vender un objeto raro o mejor. */
    confirmRareSell: boolean;
    /** Anillo del alcance del hechizo mientras se carga o se apunta. */
    showSpellRange: boolean;
    /** Combate v2: cómo se lanzan los hechizos (ver `src/sim/castModes.ts`). */
    castMode: CastMode;
    /** Combate táctico: modo experimental de placaje y bloqueo (ver `src/sim/lock.ts`). */
    lockMode: LockMode;
    /** Sólo herramientas de desarrollo: crecimiento al construir una partida QA nueva. */
    devProgressionProfile: DevProgressionProfile;
    devStatPointsPerLevel: number;
    devHealthPerLevel: number;
    devBriznasPerLevel: number;
    /** Sólo desarrollo: sexo con el que se montan las partidas de prueba (el creador prefiere ver la versión mujer). */
    devPresetSex: CharacterSex;
    /** Duración de un día completo (día/noche) en minutos; se elige en Opciones › Desarrollo (DEV-02). */
    dayLengthMinutes: number;
    /** HZ-04b: reacciones elementales activadas (apagado por defecto). */
    devReactions: boolean;
    /** JUG-03: pausa de impacto y sacudida de cámara al golpear/recibir daño. */
    hitPause: boolean;
    // Ayudas de juego
    /** Línea del camino que va a seguir el personaje. */
    showPath: boolean;
    /** Cuadrícula de la malla de navegación (celdas libres y bloqueadas). */
    showGrid: boolean;
    // Sonido (0..1)
    volume: number;
    musicVolume: number;
    sfxVolume: number;
    /** CRIT-SON-01: cómo suena el crítico propio. */
    critSound: (typeof CRIT_SOUNDS)[number];
    ambienceVolume: number;
    uiVolume: number;
    /** Canales callados con su botón (guardan su nivel). */
    muted: readonly SoundChannel[];
}

/** Lo que fija un preajuste de calidad gráfica. */
export type GraphicsSettings = Pick<
    GameOptions,
    | 'shadows'
    | 'vegetationDensity'
    | 'viewDistance'
    | 'particles'
    | 'renderScale'
    | 'antialias'
    | 'occlusionCut'
    | 'visualStyle'
>;
export const GRAPHICS_KEYS = [
    'shadows',
    'vegetationDensity',
    'viewDistance',
    'particles',
    'renderScale',
    'antialias',
    'occlusionCut',
    'visualStyle',
] as const satisfies readonly (keyof GraphicsSettings)[];
/** Preajustes Bajo / Medio / Alto / Ultra (PROPUESTA; «Alto» es lo que se veía antes de existir el menú). */
export const GRAPHICS_PRESETS = {
    bajo: {
        shadows: 'no',
        vegetationDensity: 0.35,
        viewDistance: 120,
        particles: 0.5,
        renderScale: 0.7,
        antialias: 'no',
        occlusionCut: true,
        visualStyle: 'pintura',
    },
    medio: {
        shadows: 'bajas',
        vegetationDensity: 0.65,
        viewDistance: 160,
        particles: 0.75,
        renderScale: 1,
        antialias: 'fxaa',
        occlusionCut: true,
        visualStyle: 'pintura',
    },
    alto: {
        shadows: 'altas',
        vegetationDensity: 1,
        viewDistance: 200,
        particles: 1,
        renderScale: 1,
        antialias: 'msaa',
        occlusionCut: true,
        visualStyle: 'pintura',
    },
    ultra: {
        shadows: 'altas',
        vegetationDensity: 1,
        viewDistance: 280,
        particles: 1.5,
        renderScale: 1,
        antialias: 'msaa',
        occlusionCut: true,
        visualStyle: 'pintura',
    },
} as const satisfies Record<string, GraphicsSettings>;
export type GraphicsPresetId = keyof typeof GRAPHICS_PRESETS;
export const GRAPHICS_PRESET_IDS = Object.keys(GRAPHICS_PRESETS) as GraphicsPresetId[];

/** El preajuste que coincide con las opciones gráficas actuales, o «personalizado». */
export function graphicsPresetOf(o: GraphicsSettings): GraphicsPresetId | 'personalizado' {
    return (
        GRAPHICS_PRESET_IDS.find((id) => GRAPHICS_KEYS.every((k) => GRAPHICS_PRESETS[id][k] === o[k])) ??
        'personalizado'
    );
}

/** Copia de `o` con los valores gráficos del preajuste. */
export function applyGraphicsPreset(o: GameOptions, id: GraphicsPresetId): GameOptions {
    return { ...o, ...GRAPHICS_PRESETS[id] };
}

export const DEFAULT_OPTIONS: GameOptions = {
    cameraSensitivity: 1,
    invertCameraX: false,
    invertCameraY: false,
    cameraKeySpeed: 120,
    cameraMode: 'manual',
    cameraSmoothing: 0.5,
    showCameraModeLabel: false,
    fullscreen: false,
    windowSize: '1920x1080',
    // UI-PUL-04 (creador, 2026-12-07): el contador de FPS solo con la opción de desarrollo.
    devInfo: 'off',
    fpsCap: 0,
    ...GRAPHICS_PRESETS.alto,
    theme: 'pergamino',
    menuStyle: 'clasico',
    loadingStyle: 'variada',
    loadingMotion: 'propia',
    font: 'clasica',
    language: 'es',
    uiScale: 1,
    uiScaleAuto: true,
    hotbarIconScale: 1,
    bagIconScale: 1,
    windowOpacity: 1,
    uiAnimations: true,
    combatLogSize: 12,
    tooltipDelay: 0,
    lockWindows: false,
    enemyBars: 'heridos',
    damageNumbers: true,
    enemyLabels: true,
    guideFairy: true,
    confirmRareSell: true,
    showSpellRange: true,
    castMode: 'pressClick',
    lockMode: 'free',
    dayLengthMinutes: DAY_LENGTH_DEFAULT_MINUTES,
    devReactions: false,
    hitPause: true,
    devProgressionProfile: 'productivo',
    devStatPointsPerLevel: 10,
    devHealthPerLevel: 20,
    devBriznasPerLevel: 30,
    devPresetSex: 'femenino',
    showPath: true,
    showGrid: false,
    volume: 0.8,
    musicVolume: 0.8,
    sfxVolume: 1,
    critSound: 'campanas',
    ambienceVolume: 0.7,
    uiVolume: 0.6,
    muted: [],
};
export const OPTION_LIMITS = {
    cameraSensitivity: { min: 0.2, max: 3, step: 0.1 },
    cameraKeySpeed: { min: 30, max: 360, step: 10 },
    cameraSmoothing: { min: 0, max: 1, step: 0.05 },
    vegetationDensity: { min: 0, max: 1, step: 0.05 },
    viewDistance: { min: 100, max: 300, step: 20 },
    particles: { min: 0, max: 1.5, step: 0.05 },
    renderScale: { min: 0.5, max: 1, step: 0.05 },
    uiScale: { min: 0.75, max: 2, step: 0.05 },
    hotbarIconScale: { min: 0.8, max: 1.6, step: 0.05 },
    bagIconScale: { min: 0.8, max: 1.6, step: 0.05 },
    windowOpacity: { min: 0.5, max: 1, step: 0.05 },
    combatLogSize: { min: 10, max: 20, step: 1 },
    tooltipDelay: { min: 0, max: 1000, step: 50 },
    devStatPointsPerLevel: { min: 0, max: 20, step: 1 },
    devHealthPerLevel: { min: 0, max: 100, step: 1 },
    devBriznasPerLevel: { min: 0, max: 1000, step: 1 },
    volume: { min: 0, max: 1, step: 0.05 },
    musicVolume: { min: 0, max: 1, step: 0.05 },
    sfxVolume: { min: 0, max: 1, step: 0.05 },
    ambienceVolume: { min: 0, max: 1, step: 0.05 },
    uiVolume: { min: 0, max: 1, step: 0.05 },
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Mezcla lo guardado con los valores por defecto y recorta a los límites. */
export function normalizeOptions(raw: unknown): GameOptions {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof GameOptions, unknown>>;
    const D = DEFAULT_OPTIONS;
    const L = OPTION_LIMITS;
    const num = (k: keyof typeof OPTION_LIMITS): number => {
        const v = o[k];
        return clamp(typeof v === 'number' && Number.isFinite(v) ? v : D[k], L[k].min, L[k].max);
    };
    const bool = (k: keyof GameOptions): boolean => {
        const v = o[k];
        return typeof v === 'boolean' ? v : (D[k] as boolean);
    };
    const pick = <T extends string | number>(k: keyof GameOptions, list: readonly T[], v: unknown = o[k]): T =>
        list.includes(v as T) ? (v as T) : (D[k] as T);
    const theme = typeof o.theme === 'string' ? (OLD_THEMES[o.theme] ?? o.theme) : o.theme;
    return {
        cameraSensitivity: num('cameraSensitivity'),
        invertCameraX: bool('invertCameraX'),
        invertCameraY: bool('invertCameraY'),
        cameraKeySpeed: num('cameraKeySpeed'),
        cameraMode: pick(
            'cameraMode',
            CAMERA_MODES,
            LEGACY_CAMERA_MODE_MAP[o['cameraMode'] as string] ?? o['cameraMode'],
        ),
        cameraSmoothing: num('cameraSmoothing'),
        showCameraModeLabel: bool('showCameraModeLabel'),
        fullscreen: bool('fullscreen'),
        windowSize: pick('windowSize', WINDOW_SIZES),
        devInfo: pick(
            'devInfo',
            DEV_INFO_MODES,
            o.devInfo ?? ((o as Record<string, unknown>).showFps === false ? 'off' : undefined),
        ),
        fpsCap: pick('fpsCap', FPS_CAPS),
        shadows: pick('shadows', SHADOW_LEVELS),
        vegetationDensity: num('vegetationDensity'),
        viewDistance: num('viewDistance'),
        particles: num('particles'),
        renderScale: num('renderScale'),
        antialias: pick('antialias', ANTIALIAS_MODES),
        visualStyle: pick('visualStyle', ['pintura', 'natural'] as const),
        occlusionCut: bool('occlusionCut'),
        theme: pick('theme', THEMES, theme),
        menuStyle: pick('menuStyle', MENU_STYLES),
        loadingStyle: savedLoadingStyle(o),
        loadingMotion: pick('loadingMotion', LOADING_MOTIONS),
        font: pick('font', FONTS),
        language: pick('language', LANGUAGES),
        uiScale: num('uiScale'),
        uiScaleAuto: bool('uiScaleAuto'),
        hotbarIconScale: num('hotbarIconScale'),
        bagIconScale: num('bagIconScale'),
        windowOpacity: num('windowOpacity'),
        uiAnimations: bool('uiAnimations'),
        combatLogSize: num('combatLogSize'),
        tooltipDelay: num('tooltipDelay'),
        lockWindows: bool('lockWindows'),
        enemyBars: pick('enemyBars', ENEMY_BAR_MODES),
        damageNumbers: bool('damageNumbers'),
        enemyLabels: bool('enemyLabels'),
        guideFairy: bool('guideFairy'),
        confirmRareSell: bool('confirmRareSell'),
        showSpellRange: bool('showSpellRange'),
        castMode: pick('castMode', CAST_MODES),
        lockMode: pick('lockMode', LOCK_MODES),
        dayLengthMinutes: normalizeDayLengthMinutes(o.dayLengthMinutes),
        devReactions: bool('devReactions'),
        hitPause: bool('hitPause'),
        devProgressionProfile: pick('devProgressionProfile', DEV_PROGRESSION_PROFILES),
        devStatPointsPerLevel: num('devStatPointsPerLevel'),
        devHealthPerLevel: num('devHealthPerLevel'),
        devBriznasPerLevel: num('devBriznasPerLevel'),
        devPresetSex: pick('devPresetSex', CHARACTER_SEXES),
        showPath: bool('showPath'),
        showGrid: bool('showGrid'),
        volume: num('volume'),
        musicVolume: num('musicVolume'),
        sfxVolume: num('sfxVolume'),
        critSound: pick('critSound', CRIT_SOUNDS),
        ambienceVolume: num('ambienceVolume'),
        uiVolume: num('uiVolume'),
        muted: SOUND_CHANNELS.filter((c) => Array.isArray(o.muted) && (o.muted as unknown[]).includes(c)),
    };
}

/** Resuelve la opción QA sin tocar la configuración productiva compartida. */
export function devProgressionGains(o: GameOptions, product: ProgressionGains): ProgressionGains {
    switch (o.devProgressionProfile) {
        case 'productivo':
            return { ...product };
        case 'anterior-5-5-5':
            return { statPointsPerLevel: 5, healthPerLevel: 5, inventoryWeightPerLevel: 5 };
        case 'historico-5-20-30':
            return { statPointsPerLevel: 5, healthPerLevel: 20, inventoryWeightPerLevel: 30 };
        case 'personalizado':
            return {
                statPointsPerLevel: o.devStatPointsPerLevel,
                healthPerLevel: o.devHealthPerLevel,
                inventoryWeightPerLevel: o.devBriznasPerLevel,
            };
    }
}

/**
 * Revisión de las opciones guardadas. Antes se guardaba `castMode` aunque nadie
 * lo hubiera elegido, así que «con indicador» sin esta marca es el viejo valor
 * por defecto y pasa una sola vez al nuevo. Elegirlo otra vez ya se respeta.
 */
const OPTIONS_REV = 3;

/**
 * Revisión 3 (UI-PUL-04): la información de desarrollo venía encendida («Resumen») por defecto y se
 * guardaba así aunque nadie la eligiera; sin la marca 3, «Resumen» es aquel valor por defecto y pasa
 * una sola vez a «Oculta». «Completa» sí era una elección y se respeta.
 */
export function loadOptions(store: KeyValueStore): GameOptions {
    try {
        const raw = JSON.parse(store.getItem(OPTIONS_KEY) ?? 'null') as Record<string, unknown> | null;
        if (!raw) return normalizeOptions(raw);
        const rev = typeof raw['optionsRev'] === 'number' ? raw['optionsRev'] : 0;
        const fix: Record<string, unknown> = {};
        if (rev < 2 && raw['castMode'] === 'indicator') fix['castMode'] = DEFAULT_OPTIONS.castMode;
        if (rev < 3 && raw['devInfo'] !== 'full' && raw['devInfo'] !== 'off') fix['devInfo'] = 'off';
        return normalizeOptions({ ...raw, ...fix });
    } catch {
        return { ...DEFAULT_OPTIONS };
    }
}

export function saveOptions(store: KeyValueStore, o: GameOptions): void {
    store.setItem(OPTIONS_KEY, JSON.stringify({ ...normalizeOptions(o), optionsRev: OPTIONS_REV }));
}

/** Almacén en memoria (tests, o si `localStorage` no está disponible). */
export class MemoryStore implements KeyValueStore {
    private readonly m = new Map<string, string>();
    getItem(k: string): string | null {
        return this.m.get(k) ?? null;
    }
    setItem(k: string, v: string): void {
        this.m.set(k, v);
    }
    removeItem(k: string): void {
        this.m.delete(k);
    }
}
