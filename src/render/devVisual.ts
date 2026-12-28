// Ajustes visuales de prueba (Opciones › Desarrollo): imagen de la escena (LUZ-01), modo de
// iluminación y luz del personaje (LUZ-02, LUZ-03) y letra de los números de daño (UI-05). Son de la máquina, no de la partida: se guardan
// en localStorage aparte de las opciones y avisan a quien escuche al cambiar.
// Las cifras por defecto son PROPUESTA de arte; se afinan jugando.

import { ENEMY_STYLES } from '../data/enemyStyles';
import { AIM_SKIN_DEFAULT, AIM_SKINS, type AimSkinId } from './fx/aimSkins';
export { AIM_SKINS, type AimSkinId } from './fx/aimSkins';
import { LIGHT_MODES, type LightMode } from './lightModes';

/** Curva de tono: ACES (filmica, colores vivos), Khronos neutra, o ninguna (como antes). */
export const TONEMAPS = ['aces', 'neutra', 'ninguna'] as const;
export type Tonemap = (typeof TONEMAPS)[number];
export const GRADE_STYLES = ['intenso', 'limpio'] as const;
export type GradeStyle = (typeof GRADE_STYLES)[number];

/** Letras de los números de daño: primero las del juego (`fx/gameFonts.ts`), luego las del sistema. */
export const DAMAGE_FONTS = {
    lilita: { name: 'Lilita · gordita y alegre', css: '"FG Lilita", Impact, sans-serif', weight: 'normal' },
    titan: { name: 'Titan · redonda', css: '"FG Titan", Impact, sans-serif', weight: 'normal' },
    changa: { name: 'Changa · compacta', css: '"FG Changa", Impact, sans-serif', weight: 'normal' },
    philosopher: { name: 'Philosopher · fina y elegante', css: '"FG Philosopher", Georgia, serif', weight: 'normal' },
    bangers: { name: 'Bangers · cómic', css: '"FG Bangers", Impact, sans-serif', weight: 'normal' },
    sistema: { name: 'Sistema', css: 'system-ui, sans-serif', weight: 'bold' },
    impacto: { name: 'Impacto', css: 'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif', weight: 'normal' },
    negrita: { name: 'Negra ancha', css: '"Arial Black", "Helvetica Neue", Arial, sans-serif', weight: '900' },
    libro: { name: 'Libro', css: 'Georgia, Cambria, "Times New Roman", serif', weight: 'bold' },
    redonda: { name: 'Redonda', css: '"Trebuchet MS", "Gill Sans", "Segoe UI", sans-serif', weight: 'bold' },
    tecnica: {
        name: 'Técnica',
        css: 'Bahnschrift, "DIN Alternate", "Eurostile", "Segoe UI", sans-serif',
        weight: 'bold',
    },
    maquina: { name: 'Máquina', css: '"Courier New", Courier, monospace', weight: 'bold' },
    tebeo: { name: 'Tebeo', css: '"Comic Sans MS", "Chalkboard SE", "Comic Neue", cursive', weight: 'bold' },
} as const;
export type DamageFont = keyof typeof DAMAGE_FONTS;

/** Acabado del número (`fx/damageLook.ts`). */
export const DAMAGE_STYLES = [
    'limpio',
    'resplandor',
    'relieve',
    'bloque',
    'plano',
    // DANO-02: con volumen (`fx/damage3d.ts`).
    'macizo',
    'oro',
    'gema',
    'caramelo',
    'escalones',
    'tallado',
    'neon',
] as const;
export type DamageStyle = (typeof DAMAGE_STYLES)[number];

/** Cómo sale el número: en arco hacia un lado, recto hacia arriba o casi quieto. */
export const DAMAGE_MOTIONS = ['salta', 'sube', 'quieto'] as const;
export type DamageMotion = (typeof DAMAGE_MOTIONS)[number];

/** Dibujo del aviso de crítico sobre quien golpea (`fx/critArt.ts`). */
export const CRIT_MARKS = [
    'filo',
    'sol',
    'sello',
    'letrero',
    'clasico',
    // DANO-02: con volumen (`fx/critArt3d.ts`).
    'estrella',
    'rayo',
    'garra',
    'diablico',
    'cartel',
    'ninguno',
] as const;
export type CritMarkStyle = (typeof CRIT_MARKS)[number];

/** Cómo entra el aviso de crítico (`critPose` en `fx/critArt.ts`); «sello» es el de siempre. */
/** HZ-ENE-01: quién decide el dibujo de los hechizos enemigos; `actual` es el de antes. */
export const ENEMY_SPELL_LOOKS = ['criatura', ...ENEMY_STYLES, 'actual'] as const;
export type EnemySpellLook = (typeof ENEMY_SPELL_LOOKS)[number];
export const CRIT_MOTIONS = ['sello', 'moneda', 'resorte', 'zarpazo', 'latido', 'temblor'] as const;
export type CritMotion = (typeof CRIT_MOTIONS)[number];

/**
 * MARCOS-02 (creador, 2026-12-27: «más diseños que se vean de mejor calidad, dejando los actuales»): marcos
 * con relieve, pintados por `scripts/art/render_marcos.py`. Valen para la interfaz y para los avisos.
 */
export const RELIEF_FRAMES = [
    'filigrana',
    'huaca',
    'caoba',
    'forja',
    'nacar',
    'nimbo',
    'barro',
    'coral',
    'orquidea',
    'espejos',
] as const;
export type ReliefFrame = (typeof RELIEF_FRAMES)[number];
export const isRelief = (id: string): id is ReliefFrame => (RELIEF_FRAMES as readonly string[]).includes(id);

/**
 * MARCOS-01 (creador, 2026-12-27): un mismo estilo para ventanas, HUD, chat y minimapa
 * (`ui/styles/decor.css`).
 */
export const UI_FRAMES = [...RELIEF_FRAMES, 'oro', 'nubes', 'mola', 'pollera', 'tembleque', 'sobria', 'lisa'] as const;
export type UiFrame = (typeof UI_FRAMES)[number];

/** Marco de los avisos grandes (`ui/styles/rotulos.css`); `interfaz` = el que va con `uiFrame`. */
export const BANNER_FRAMES = [
    'interfaz',
    ...RELIEF_FRAMES,
    'placa',
    'nubes',
    'cinta',
    'mola',
    'tembleque',
    'lineas',
] as const;
export type BannerFrameId = (typeof BANNER_FRAMES)[number];

const FRAME_OF_UI: Record<Exclude<UiFrame, ReliefFrame>, Exclude<BannerFrameId, 'interfaz'>> = {
    oro: 'placa',
    nubes: 'nubes',
    mola: 'mola',
    pollera: 'cinta',
    tembleque: 'tembleque',
    sobria: 'lineas',
    lisa: 'lineas',
};

/** Marco que llevan de verdad los avisos con estos ajustes. */
export const bannerFrameOf = (v: Pick<DevVisual, 'uiFrame' | 'bannerFrame'>): Exclude<BannerFrameId, 'interfaz'> =>
    v.bannerFrame !== 'interfaz' ? v.bannerFrame : isRelief(v.uiFrame) ? v.uiFrame : FRAME_OF_UI[v.uiFrame];

/**
 * VENTANAS-01 (creador, 2026-12-28: «para las zonas donde hay color sólido podemos poner unas texturas
 * activables desde desarrollo pero manteniendo el color del tema»): dibujos en blanco y negro con
 * transparencia (`assets/art/texturas-ui/`, de `scripts/art/render_texturas_ui.py`) sobre el color del tema.
 */
export const UI_TEXTURES = [
    'ninguna',
    'lino',
    'petate',
    'mola',
    'caoba',
    'cuero',
    'barro',
    'martillo',
    'encaje',
    'marmol',
    'papel',
    'olas',
    'hojas',
] as const;
export type UiTexture = (typeof UI_TEXTURES)[number];
/** Textura de la cabecera: la de la ventana, ninguna u otra. */
export const UI_HEAD_TEXTURES = ['igual', ...UI_TEXTURES] as const;
export type UiHeadTexture = (typeof UI_HEAD_TEXTURES)[number];
/** Acabado de botones y casillas (`ui/styles/acabados.css`); `mola` es el de siempre. */
export const UI_FINISHES = ['mola', 'labrado', 'vidrio', 'piedra'] as const;
export type UiFinish = (typeof UI_FINISHES)[number];

export interface DevVisual {
    /** Estilo de los marcos de toda la interfaz. */
    uiFrame: UiFrame;
    /** Marco de los avisos grandes. */
    bannerFrame: BannerFrameId;
    /** Textura sobre el color de las ventanas, y la de su cabecera. */
    uiTexture: UiTexture;
    uiHeadTexture: UiHeadTexture;
    /** Cuánto se nota (1 = como está dibujada). */
    uiTextureForce: number;
    /** También en barra, chat, misiones y minimapa. */
    uiTextureHud: boolean;
    uiFinish: UiFinish;
    tonemap: Tonemap;
    /** Con el estilo pintura: `intenso` revela dos veces (material y pase, el de siempre); `limpio`, una (REVELADO-01). */
    gradeStyle: GradeStyle;
    /** Exposición antes de la curva (1 = sin cambio). */
    exposure: number;
    contrast: number;
    /** Saturación extra de las curvas de color (0 = ninguna, 100 = máxima). */
    vibrance: number;
    /** Oscurecido de las esquinas (0–1). */
    vignette: number;
    /** Resplandor de lo muy brillante (pase extra: cuesta GPU). */
    bloom: boolean;
    damageFont: DamageFont;
    damageStyle: DamageStyle;
    damageMotion: DamageMotion;
    /** Multiplican lo de `data/fx.json` (1 = lo propuesto). */
    damageSize: number;
    damageTime: number;
    damageOutline: number;
    /** Volumen del número: cuánto fondo tiene y hacia dónde cae (grados; 90 = hacia abajo). */
    damageDepth: number;
    damageDepthAngle: number;
    /** Grados: inclinado en pantalla, girado hacia un lado (en fuga) y letra tumbada. */
    damageTilt: number;
    damageTurn: number;
    damageLean: number;
    /** El número se inclina hacia el lado por el que salta, en vez de siempre igual. */
    damageSway: boolean;
    critNumber: number;
    critMark: CritMarkStyle;
    critMotion: CritMotion;
    /** Chispas que saltan del aviso al caer. */
    critSparks: boolean;
    critMarkSize: number;
    critMarkTime: number;
    critWaves: boolean;
    /** Modo de iluminación (LUZ-02): ambiente, rebote y sombras encima de la luz de la hora. */
    lightMode: LightMode;
    /** Luz propia del personaje (LUZ-03). */
    heroLight: boolean;
    /** HADA-01: luz que sale del hada guía (creador, 2026-12-09: elegir fuente de luz para probar). */
    fairyLight: boolean;
    /** HADA-01: luz sobre los enemigos más cercanos (prueba de iluminación). */
    enemyLight: boolean;
    /** Dibujo de los hechizos enemigos: el de cada criatura, un estilo para todas o el de antes. */
    enemySpells: EnemySpellLook;
    /** Skin del indicador de apuntado (OMP-POL-12): marcador, trayectoria y aro de aterrizaje. */
    aimSkin: AimSkinId;
}

export const DEV_VISUAL_DEFAULTS: DevVisual = {
    uiFrame: 'huaca',
    bannerFrame: 'interfaz',
    uiTexture: 'lino',
    uiHeadTexture: 'mola',
    uiTextureForce: 1,
    uiTextureHud: true,
    uiFinish: 'mola',
    tonemap: 'aces',
    gradeStyle: 'intenso',
    exposure: 1.3,
    contrast: 1.18,
    vibrance: 20,
    vignette: 0.35,
    bloom: false,
    damageFont: 'lilita',
    damageStyle: 'limpio',
    damageMotion: 'salta',
    damageSize: 1,
    damageTime: 1,
    damageOutline: 1,
    damageDepth: 1,
    damageDepthAngle: 45,
    damageTilt: 0,
    damageTurn: 0,
    damageLean: 0,
    damageSway: false,
    critNumber: 1,
    critMark: 'filo',
    critMotion: 'sello',
    critSparks: true,
    critMarkSize: 1,
    critMarkTime: 1,
    critWaves: true,
    lightMode: 'vivo',
    heroLight: true,
    fairyLight: true,
    enemyLight: false,
    enemySpells: 'criatura',
    aimSkin: AIM_SKIN_DEFAULT,
};

/** Límites de los deslizadores (también acotan lo que se lee del almacenamiento). */
export const DEV_VISUAL_LIMITS = {
    uiTextureForce: { min: 0.2, max: 2, step: 0.1 },
    exposure: { min: 0.6, max: 2, step: 0.05 },
    contrast: { min: 0.8, max: 1.6, step: 0.02 },
    vibrance: { min: 0, max: 80, step: 2 },
    vignette: { min: 0, max: 1, step: 0.05 },
    damageSize: { min: 0.6, max: 2, step: 0.05 },
    damageTime: { min: 0.6, max: 2.5, step: 0.1 },
    damageOutline: { min: 0, max: 2, step: 0.1 },
    damageDepth: { min: 0, max: 2, step: 0.1 },
    damageDepthAngle: { min: 0, max: 360, step: 15 },
    damageTilt: { min: -30, max: 30, step: 1 },
    damageTurn: { min: -40, max: 40, step: 2 },
    damageLean: { min: -25, max: 25, step: 1 },
    critNumber: { min: 0.7, max: 2, step: 0.05 },
    critMarkSize: { min: 0.5, max: 2, step: 0.05 },
    critMarkTime: { min: 0.6, max: 2.5, step: 0.1 },
} as const;

const KEY = 'fg.devVisual';

function storage(): Storage | null {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
        return null;
    }
}

export function normalizeDevVisual(raw: unknown): DevVisual {
    const o = { ...(raw && typeof raw === 'object' ? raw : {}) } as Record<string, unknown>;
    // Lo guardado antes de los números nuevos traía escrita la propuesta vieja aunque nadie la eligiera.
    if (!('damageMotion' in o) && o.damageFont === 'impacto' && o.damageStyle === 'bloque') {
        delete o.damageFont;
        delete o.damageStyle;
    }
    const d = DEV_VISUAL_DEFAULTS;
    const num = (k: keyof typeof DEV_VISUAL_LIMITS): number => {
        const v = o[k];
        const L = DEV_VISUAL_LIMITS[k];
        return typeof v === 'number' && Number.isFinite(v) ? Math.min(L.max, Math.max(L.min, v)) : d[k];
    };
    const pick = <T extends string>(k: string, list: readonly T[], def: T): T =>
        list.includes(o[k] as T) ? (o[k] as T) : def;
    return {
        uiFrame: pick('uiFrame', UI_FRAMES, d.uiFrame),
        bannerFrame: pick('bannerFrame', BANNER_FRAMES, d.bannerFrame),
        uiTexture: pick('uiTexture', UI_TEXTURES, d.uiTexture),
        uiHeadTexture: pick('uiHeadTexture', UI_HEAD_TEXTURES, d.uiHeadTexture),
        uiTextureForce: num('uiTextureForce'),
        uiTextureHud: typeof o.uiTextureHud === 'boolean' ? o.uiTextureHud : d.uiTextureHud,
        uiFinish: pick('uiFinish', UI_FINISHES, d.uiFinish),
        tonemap: pick('tonemap', TONEMAPS, d.tonemap),
        gradeStyle: pick('gradeStyle', GRADE_STYLES, d.gradeStyle),
        exposure: num('exposure'),
        contrast: num('contrast'),
        vibrance: num('vibrance'),
        vignette: num('vignette'),
        bloom: typeof o.bloom === 'boolean' ? o.bloom : d.bloom,
        damageFont: pick('damageFont', Object.keys(DAMAGE_FONTS) as DamageFont[], d.damageFont),
        damageStyle: pick('damageStyle', DAMAGE_STYLES, d.damageStyle),
        damageMotion: pick('damageMotion', DAMAGE_MOTIONS, d.damageMotion),
        damageSize: num('damageSize'),
        damageTime: num('damageTime'),
        damageOutline: num('damageOutline'),
        damageDepth: num('damageDepth'),
        damageDepthAngle: num('damageDepthAngle'),
        damageTilt: num('damageTilt'),
        damageTurn: num('damageTurn'),
        damageLean: num('damageLean'),
        damageSway: typeof o.damageSway === 'boolean' ? o.damageSway : d.damageSway,
        critNumber: num('critNumber'),
        critMark: pick('critMark', CRIT_MARKS, d.critMark),
        critMotion: pick('critMotion', CRIT_MOTIONS, d.critMotion),
        critSparks: typeof o.critSparks === 'boolean' ? o.critSparks : d.critSparks,
        critMarkSize: num('critMarkSize'),
        critMarkTime: num('critMarkTime'),
        critWaves: typeof o.critWaves === 'boolean' ? o.critWaves : d.critWaves,
        lightMode: pick('lightMode', LIGHT_MODES, d.lightMode),
        heroLight: typeof o.heroLight === 'boolean' ? o.heroLight : d.heroLight,
        fairyLight: typeof o.fairyLight === 'boolean' ? o.fairyLight : d.fairyLight,
        enemyLight: typeof o.enemyLight === 'boolean' ? o.enemyLight : d.enemyLight,
        enemySpells: pick('enemySpells', ENEMY_SPELL_LOOKS, d.enemySpells),
        aimSkin: pick('aimSkin', AIM_SKINS.map((s) => s.id) as AimSkinId[], d.aimSkin),
    };
}

/** Letra, acabado, contorno, volumen y giro elegidos para los números. */
export const damagePaint = (
    v: DevVisual,
): {
    style: DamageStyle;
    family: { css: string; weight: string };
    outline: number;
    depth: number;
    depthAngle: number;
    turn: number;
    lean: number;
} => ({
    style: v.damageStyle,
    family: DAMAGE_FONTS[v.damageFont],
    outline: v.damageOutline,
    depth: v.damageDepth,
    depthAngle: v.damageDepthAngle,
    turn: v.damageTurn,
    lean: v.damageLean,
});

/** Inclinación en pantalla (radianes, positiva = sube hacia la derecha) de un número que sale hacia `side`. */
export const damageTiltOf = (v: DevVisual, side: number): number =>
    ((v.damageSway && side < 0 ? -v.damageTilt : v.damageTilt) * Math.PI) / 180;

let current: DevVisual | null = null;
const listeners = new Set<(v: DevVisual) => void>();

export function devVisual(): DevVisual {
    if (!current) {
        let raw: unknown = null;
        try {
            raw = JSON.parse(storage()?.getItem(KEY) ?? 'null');
        } catch {
            raw = null;
        }
        current = normalizeDevVisual(raw);
    }
    return current;
}

export function setDevVisual(patch: Partial<DevVisual>): DevVisual {
    current = normalizeDevVisual({ ...devVisual(), ...patch });
    try {
        storage()?.setItem(KEY, JSON.stringify(current));
    } catch {
        /* sin almacenamiento: vale para esta sesión */
    }
    for (const fn of listeners) fn(current);
    return current;
}

/** Escucha los cambios; devuelve la baja. */
export function onDevVisual(fn: (v: DevVisual) => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
}
