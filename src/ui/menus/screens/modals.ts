// Ventanas modales: pausa, opciones, ranuras de guardado y confirmación.
import { SOUND_CREDITS } from '../../../audio/credits';
import { CAMERA_MODES, type CameraMode } from '../../../camera/types';
import { DEV_INFO_MODES, type DevInfoMode } from '../../perfOverlay';
import { LANGUAGE_NAMES, LANGUAGES, tr, trf } from '../../../i18n';
import { button, h } from '../dom';
import { systemIcon, type SystemIconId } from '../systemIcons';
import { presetDescription, presetName, presetRole } from '../presetText';
import { devSpellAccessOptions } from './devSpellAccessOptions';
import { devVisualOptions } from './devVisualOptions';
import { DEV_KIT_KEY } from '../../../rpg/devMount';
import { ACTION_GROUPS, type Action, type KeyMap, type Keybindings } from '../keybindings';
import {
    ANTIALIAS_MODES,
    DEV_PROGRESSION_PROFILES,
    ENEMY_BAR_MODES,
    FONTS,
    FPS_CAPS,
    GRAPHICS_KEYS,
    GRAPHICS_PRESET_IDS,
    OPTION_LIMITS,
    SHADOW_LEVELS,
    SLOT_COUNT,
    LABEL_MAX,
    CRIT_SOUNDS,
    type SoundChannel,
    LOADING_MOTIONS,
    LOADING_STYLES,
    MENU_STYLES,
    THEMES,
    applyGraphicsPreset,
    graphicsPresetOf,
    WINDOW_SIZES,
    saveReadNotice,
    type WindowSizeId,
    type AntialiasMode,
    type EnemyBarMode,
    type FontId,
    type GameOptions,
    type GraphicsPresetId,
    type ShadowLevel,
    type SlotSummary,
    type ThemeId,
} from '../saveStore';
import { CAST_MODE_NAMES, CAST_MODES, type CastMode } from '../../../sim/castModes';
import { LOCK_MODES, type LockMode } from '../../../sim/lock';
import { DAY_LENGTH_MINUTES } from '../../../world/dayNight';

export function modal(
    title: string,
    cls: string,
    onClose: (() => void) | undefined,
    ...children: (HTMLElement | null)[]
): HTMLElement {
    const head = h('header.panel-head', null, h('h2', { text: title }));
    if (onClose) {
        const close = h('button.panel-close', { type: 'button', title: 'Cerrar', text: '×' });
        close.addEventListener('click', onClose);
        head.appendChild(close);
    }
    const box = h(`div.panel.modal.${cls}` as 'div', null, head, h('div.panel-body', null, ...children));
    const back = h('div.modal-backdrop', null, box);
    back.addEventListener('pointerdown', (e) => e.stopPropagation());
    return back;
}

export interface PauseActions {
    resume(): void;
    save(): void;
    load(): void;
    options(): void;
    quitToTitle(): void;
    /** Sólo desarrollo: abrir «Partidas de prueba». */
    presets?: () => void;
    /** ENSAYO-01: elegir una pelea para probarla. */
    rehearse?: () => void;
}

export function pauseModal(a: PauseActions, info: string): HTMLElement {
    const action = (label: string, icon: SystemIconId, fn: () => void): HTMLButtonElement => {
        const el = button(label, fn, 'system-menu-action');
        el.replaceChildren(h('span', { html: systemIcon(icon) }), h('span', { text: label }));
        return el;
    };
    // El juego no se detiene con el menú abierto (creador, 2026-11-08): no es un juego pausable.
    return modal(
        'Menú',
        'pause-modal',
        a.resume,
        h('div.modal-info', { text: info }),
        h(
            'nav.modal-menu',
            null,
            action('Guardar partida', 'save_game', a.save),
            action('Cargar partida', 'load_game', a.load),
            action('Opciones', 'options', a.options),
            a.rehearse ? action('Ensayar una pelea', 'test_game', a.rehearse) : null,
            a.presets ? action('Partidas de prueba', 'test_game', a.presets) : null,
            action('Salir al título', 'quit_to_title', a.quitToTitle),
        ),
    );
}

export interface OptionsActions {
    back(): void;
    keybinds(): void;
    resetWindows(): void;
    /** Entrar en el modo «Editar interfaz» (mover los elementos del HUD). */
    editHud(): void;
    /** Cierra las opciones y mide qué frena el juego en este equipo. */
    measurePc(): void;
    /** Tecla actual de una acción, para recordarla junto a su opción. */
    keyLabel(a: Action): string;
    /** Muestra ajustes que sólo consumen las partidas de prueba. */
    development?: boolean;
}

export const DEV_INFO_NAMES: Record<DevInfoMode, string> = {
    simple: 'Resumen (FPS y tiempos)',
    full: 'Completa (carga, funciones activas y errores)',
    off: 'Oculta',
};

export const CAMERA_MODE_NAMES: Record<CameraMode, string> = {
    manual: tr('Manual (solo el jugador mueve la cámara)'),
    semiAuto: tr('Semiautomático (gira solo al caminar)'),
    auto: tr('Automático (elige distancia y giro)'),
    combat: tr('Encuadre de combate (encuadra a los enemigos)'),
    zone: 'Estática por casilla del mapa',
};

/** JL-103: nombres cortos para la etiqueta del minimapa (traducidos con tr()). */
export const CAMERA_MODE_SHORT: Record<CameraMode, string> = {
    manual: 'Cámara: Manual',
    semiAuto: 'Cámara: Semiauto',
    auto: 'Cámara: Auto',
    combat: 'Cámara: Combate',
    zone: 'Cámara: Estática',
};

export const THEME_NAMES: Record<ThemeId, string> = {
    pergamino: 'Mola',
    fuego: 'Fuego',
    oro: 'Oro',
    atardecer: 'Atardecer',
    agua: 'Agua',
    viento: 'Viento',
    tierra: 'Tierra',
    naturaleza: 'Naturaleza',
    claro: 'Claro',
    contraste: 'Alto contraste',
};
const FONT_NAMES: Record<FontId, string> = {
    clasica: 'Predeterminada',
    libro: 'Libro',
    moderna: 'Moderna (sin serifa)',
    legible: 'Muy legible',
    futurista: 'Futurista',
    retro: 'Retro (de terminal)',
};
const PRESET_NAMES: Record<GraphicsPresetId | 'personalizado', string> = {
    bajo: 'Bajo',
    medio: 'Medio',
    alto: 'Alto',
    ultra: tr('Ultra'),
    personalizado: 'Personalizado',
};
const SHADOW_NAMES: Record<ShadowLevel, string> = { no: 'Sin sombras', bajas: 'Bajas', altas: 'Altas' };
const AA_NAMES: Record<AntialiasMode, string> = {
    no: 'Sin suavizado',
    fxaa: 'FXAA (rápido)',
    msaa: 'MSAA (al reiniciar)',
};
const BAR_NAMES: Record<EnemyBarMode, string> = {
    siempre: 'Siempre',
    heridos: 'Sólo los heridos',
    objetivo: 'Sólo el objetivo',
    nunca: 'Nunca',
};

const _CAST_MODE_HINTS: Record<CastMode, string> = {
    pressClick: tr('Pulsa la tecla para apuntar, luego pulsa de nuevo o haz clic para lanzar. Esc o clic derecho cancelan.'),
    indicator: tr('Mantén la tecla pulsada para ver el área de efecto, suéltala para lanzar. Esc o clic derecho cancelan.'),
    press: tr('Pulsa la tecla y el hechizo sale al instante hacia donde apunta el cursor. Sin vista previa.'),
};

const LOCK_MODE_NAMES: Record<LockMode, string> = {
    free: 'Libre (con un pequeño placaje)',
    body: 'Bloqueo de cuerpo',
};

const WINDOW_SIZE_NAMES: Record<WindowSizeId, string> = {
    '1280x720': '1280 × 720 (720p)',
    '1920x1080': '1920 × 1080 (1080p)',
    '2560x1440': '2560 × 1440 (1440p)',
    '3440x1440': '3440 × 1440 (ultrapanorámica)',
    '3840x2160': '3840 × 2160 (4K)',
};

const CRIT_SOUND_NAMES: Record<(typeof CRIT_SOUNDS)[number], string> = {
    campanas: 'Trininín de campanillas',
    voz: 'Trininín cantado',
    marimba: 'Trininín de marimba',
    acordeon: 'Trininín de acordeón',
    cascabel: 'Cascabeles de diablico',
    tambor: 'Golpe de tambor',
    vidrio: 'Espejo que estalla',
    machete: 'Machetazo',
    trueno: 'Trueno seco',
    monedas: 'Lluvia de monedas',
    clasico: 'Campanada (el de antes)',
};

/** Claves de opciones que son una lista cerrada de valores. */
type PickKey =
    | 'devInfo'
    | 'devProgressionProfile'
    | 'dayLengthMinutes'
    | 'windowSize'
    | 'language'
    | 'theme'
    | 'menuStyle'
    | 'loadingStyle'
    | 'loadingMotion'
    | 'critSound'
    | 'font'
    | 'fpsCap'
    | 'shadows'
    | 'antialias'
    | 'visualStyle'
    | 'enemyBars'
    | 'castMode'
    | 'lockMode'
    | 'cameraMode';

/**
 * Opciones en pestañas: juego, gráficos, sonido, controles, interfaz y desarrollo. Cada cambio se
 * aplica y se guarda al momento.
 */
export function optionsModal(o: GameOptions, onChange: (o: GameOptions) => void, a: OptionsActions): HTMLElement {
    let cur = { ...o };
    const L = OPTION_LIMITS;
    type RangeKey = keyof typeof OPTION_LIMITS;
    type BoolKey = { [K in keyof GameOptions]: GameOptions[K] extends boolean ? K : never }[keyof GameOptions];
    const pct = (v: number): string => `${Math.round(v * 100)} %`;
    const dec = (v: number): string => `${v.toFixed(2).replace(/0$/, '').replace('.', ',')}×`;
    /** Vuelve a leer `cur` en cada control (tras elegir un preajuste). */
    const refreshers: (() => void)[] = [];
    const graphics = new Set<keyof GameOptions>(GRAPHICS_KEYS);
    let presetSel: HTMLSelectElement | null = null;
    const emit = (key: keyof GameOptions): void => {
        if (graphics.has(key) && presetSel) presetSel.value = graphicsPresetOf(cur);
        onChange({ ...cur });
    };

    const range = (label: string, key: RangeKey, fmt: (v: number) => string): HTMLElement => {
        const out = h('output', { text: fmt(cur[key]) });
        const inp = h('input', {
            type: 'range',
            min: L[key].min,
            max: L[key].max,
            step: L[key].step,
            value: cur[key],
            'data-opt': key,
        });
        inp.addEventListener('input', () => {
            cur[key] = Number(inp.value);
            out.textContent = fmt(cur[key]);
            emit(key);
        });
        refreshers.push(() => {
            inp.value = String(cur[key]);
            out.textContent = fmt(cur[key]);
        });
        return h('label.opt-row', null, h('span', { text: label }), inp, out);
    };
    /** AJUSTES-01: volumen con botón de silencio; callado guarda su nivel, y mover la barra lo devuelve. */
    const volume = (label: string, key: SoundChannel): HTMLElement => {
        const row = range(label, key, pct);
        row.classList.add('sound');
        const btn = h('button.opt-mute', { type: 'button', 'data-opt': `mute.${key}` });
        const sync = (): void => {
            const off = cur.muted.includes(key);
            btn.innerHTML = systemIcon(off ? 'sound_off' : 'sound_on');
            btn.setAttribute('aria-pressed', String(off));
            const name = `${tr(off ? 'Activar' : 'Silenciar')}: ${tr(label)}`;
            btn.setAttribute('aria-label', name);
            btn.title = name;
            row.classList.toggle('muted', off);
            row.querySelector('output')!.textContent = off ? tr('Mudo') : pct(cur[key]);
        };
        const mute = (off: boolean): void => {
            if (cur.muted.includes(key) === off) return;
            cur.muted = off ? [...cur.muted, key] : cur.muted.filter((k) => k !== key);
            emit('muted');
        };
        btn.addEventListener('click', (e) => {
            // Está dentro de la etiqueta: sin esto el clic también enfoca la barra.
            e.preventDefault();
            mute(!cur.muted.includes(key));
            sync();
        });
        row.querySelector('input')!.addEventListener('input', () => {
            mute(false);
            sync();
        });
        refreshers.push(sync);
        row.prepend(btn);
        sync();
        return row;
    };
    const check = (label: string, key: BoolKey, action?: Action): HTMLElement => {
        const inp = h('input', { type: 'checkbox', 'data-opt': key });
        inp.checked = cur[key];
        inp.addEventListener('change', () => {
            cur[key] = inp.checked;
            emit(key);
        });
        refreshers.push(() => (inp.checked = cur[key]));
        const k = action ? a.keyLabel(action) : '';
        return h('label.opt-row.check', null, h('span', null, label, k ? h('kbd', { text: k }) : null), inp);
    };
    const options = <T extends string | number>(
        sel: HTMLSelectElement,
        list: readonly T[],
        name: (v: T) => string,
        value: T,
    ): void => {
        for (const v of list) {
            const op = h('option', { value: String(v), text: name(v) });
            if (value === v) op.selected = true;
            sel.appendChild(op);
        }
    };
    const select = <T extends string | number>(
        label: string,
        key: PickKey,
        list: readonly T[],
        name: (v: T) => string,
    ): HTMLElement => {
        const sel = h('select', { 'data-opt': key });
        options(sel, list, name, cur[key] as T);
        sel.addEventListener('change', () => {
            const v = list.find((x) => String(x) === sel.value);
            if (v === undefined) return;
            (cur as Record<string, unknown>)[key] = v;
            emit(key);
        });
        refreshers.push(() => (sel.value = String(cur[key])));
        return h('label.opt-row.pick', null, h('span', { text: label }), sel);
    };
    /** Calidad gráfica: elegir un preajuste fija todas las opciones gráficas. */
    const preset = (): HTMLElement => {
        const sel = h('select', { 'data-opt': 'graphicsPreset' });
        presetSel = sel;
        options(sel, [...GRAPHICS_PRESET_IDS, 'personalizado' as const], (v) => PRESET_NAMES[v], graphicsPresetOf(cur));
        sel.addEventListener('change', () => {
            const id = GRAPHICS_PRESET_IDS.find((x) => x === sel.value);
            if (!id) {
                sel.value = graphicsPresetOf(cur);
                return;
            }
            cur = applyGraphicsPreset(cur, id);
            for (const r of refreshers) r();
            onChange({ ...cur });
        });
        return h('label.opt-row.pick', null, h('span', { text: 'Calidad gráfica' }), sel);
    };

    // AJUSTES-01 (creador, 2026-12-28): de lo que más se toca a lo que menos. Pantalla vive con los gráficos
    // y la cámara con los controles; lo de probar va todo en Desarrollo.
    const tabs: [string, HTMLElement[]][] = [
        [
            'Juego',
            [
                h('h4', { text: 'Combate' }),
                select('Lanzar hechizos', 'castMode', CAST_MODES, (v) => CAST_MODE_NAMES[v]),
                h('p.hint', {
                    text: tr('Pulsar dos veces: apunta, luego confirma. Mantener y soltar: ves el área y sueltas. Pulsar una vez: sale al instante. Los hechizos sobre ti salen al momento en cualquier modo. Clic derecho en un hueco de la barra para elegir el modo de ese hechizo.'),
                }),
                select('Placaje (experimental)', 'lockMode', LOCK_MODES, (v) => LOCK_MODE_NAMES[v]),
                h('p.hint', {
                    text: 'Libre: atraviesas a la gente y alejarte de un enemigo pegado te frena un instante. Bloqueo de cuerpo: nadie atraviesa a nadie y zafarte de un enemigo pegado te frena más rato.',
                }),
                check('Alcance del hechizo al apuntarlo o cargarlo', 'showSpellRange'),
                check('Mostrar la trayectoria del personaje', 'showPath', 'togglePath'),
                check('Mostrar la cuadrícula de movimiento', 'showGrid', 'toggleGrid'),
                h('h4', { text: 'Enemigos' }),
                select('Barras de vida', 'enemyBars', ENEMY_BAR_MODES, (v) => BAR_NAMES[v]),
                check('Nombre y nivel', 'enemyLabels'),
                check('Números de daño flotantes', 'damageNumbers'),
                check(tr('Pausa de impacto y sacudida de cámara'), 'hitPause'),
                check(tr('Hada guía (luz y objetivo fijado)'), 'guideFairy'),
                h('h4', { text: 'Comercio' }),
                check('Confirmar antes de vender objetos raros o mejores', 'confirmRareSell'),
            ],
        ],
        [
            'Gráficos',
            [
                preset(),
                h('h4', { text: 'Pantalla' }),
                check('Pantalla completa', 'fullscreen', 'fullscreen'),
                select('Tamaño de ventana', 'windowSize', WINDOW_SIZES, (v) => WINDOW_SIZE_NAMES[v]),
                select('Límite de FPS', 'fpsCap', FPS_CAPS, (v) => (v === 0 ? 'Sin límite' : `${v} FPS`)),
                h(
                    'div.opt-row.check',
                    null,
                    h('span', { text: 'Qué frena el juego en este equipo (45 s)' }),
                    button('Medir', a.measurePc, 'small'),
                ),
                h('h4', { text: 'Detalle' }),
                select('Sombras', 'shadows', SHADOW_LEVELS, (v) => SHADOW_NAMES[v]),
                range('Hierba y vegetación', 'vegetationDensity', pct),
                range('Distancia de visión', 'viewDistance', (v) => `${v} m`),
                range('Partículas', 'particles', (v) => (v === 0 ? 'No' : pct(v))),
                h('h4', { text: 'Imagen' }),
                select('Estilo visual', 'visualStyle', ['pintura', 'natural'] as const, (v) =>
                    v === 'pintura' ? 'Pintura' : 'Natural',
                ),
                range('Resolución interna', 'renderScale', pct),
                select('Suavizado de bordes', 'antialias', ANTIALIAS_MODES, (v) => AA_NAMES[v]),
                check('Recortar lo que tapa al personaje', 'occlusionCut'),
                h('p.hint', {
                    text: 'Todo se aplica al momento salvo MSAA, que pide volver a abrir el juego. Con menos resolución interna el juego va más ligero y la interfaz sigue nítida.',
                }),
            ],
        ],
        [
            'Sonido',
            [
                volume('General', 'volume'),
                volume('Música', 'musicVolume'),
                volume('Efectos', 'sfxVolume'),
                volume('Ambiente', 'ambienceVolume'),
                volume('Interfaz', 'uiVolume'),
                h('p.hint', { text: 'El altavoz calla el canal con un clic y guarda su nivel.' }),
                h('h4', { text: 'Golpe crítico' }),
                select('Sonido del crítico', 'critSound', CRIT_SOUNDS, (v) => CRIT_SOUND_NAMES[v]),
                h('h4', { text: 'Créditos de sonido' }),
                ...SOUND_CREDITS.map((text) => h('p.hint', { text })),
            ],
        ],
        [
            'Controles',
            [
                h(
                    'div.opt-row.check',
                    null,
                    h('span', { text: 'Atajos de teclado' }),
                    button('Configurar…', a.keybinds),
                ),
                h('p.hint', { text: 'Hechizos en QWERTYUIOP y ASDFGHJKLÑ; todo se puede cambiar.' }),
                h('h4', { text: 'Cámara' }),
                range('Sensibilidad', 'cameraSensitivity', (v) => `${v.toFixed(1).replace('.', ',')}×`),
                range('Giro con teclas', 'cameraKeySpeed', (v) => `${v}°/s`),
                select('Modo', 'cameraMode', CAMERA_MODES, (v) => CAMERA_MODE_NAMES[v]),
                range('Suavidad', 'cameraSmoothing', (v) => `${Math.round(v * 100)} %`),
                check('Invertir eje horizontal', 'invertCameraX'),
                check('Invertir eje vertical', 'invertCameraY'),
                check('Mostrar modo de cámara en el minimapa', 'showCameraModeLabel'),
                h('p.hint', {
                    text: `Girar: ${a.keyLabel('cameraDrag')} y arrastrar, rueda pulsada, mantener ${a.keyLabel('cameraOrbit')} y mover el cursor, o ${a.keyLabel('cameraLeft')} / ${a.keyLabel('cameraRight')}. Zoom: rueda o pellizco.`,
                }),
            ],
        ],
        [
            'Interfaz',
            [
                select('Idioma', 'language', LANGUAGES, (v) => LANGUAGE_NAMES[v]),
                h('p.hint', {
                    text: 'El idioma cambia al momento, también dentro de la partida.',
                }),
                select('Tema', 'theme', THEMES, (v) => THEME_NAMES[v]),
                select('Diseño de los menús', 'menuStyle', MENU_STYLES, (v) =>
                    ({ clasico: 'Clásico', tallado: 'Madera tallada', limpio: 'Líneas limpias' })[v],
                ),
                select('Diseño de la pantalla de carga', 'loadingStyle', LOADING_STYLES, (v) =>
                    ({
                        variada: 'Variada (cada vez una)',
                        bitacora: 'Bitácora',
                        horizonte: 'Horizonte',
                        umbral: 'Umbral',
                        piedra: 'Piedra Pintada',
                        carta: 'Carta de los Dos Mares',
                        faro: 'Faro de Iguanera',
                        clasico: 'Clásico',
                        postal: 'Postal',
                        panoramico: 'Panorámico',
                    })[v],
                ),
                select('Dibujo en marcha de la carga', 'loadingMotion', LOADING_MOTIONS, (v) =>
                    ({ propia: 'El de cada diseño', aguja: 'Aguja', marea: 'Marea', pulso: 'Cristal' })[v],
                ),
                select('Letra', 'font', FONTS, (v) => FONT_NAMES[v]),
                h('h4', { text: 'Tamaño' }),
                check('Tamaño automático (según la pantalla)', 'uiScaleAuto'),
                range('Tamaño de la interfaz (manual)', 'uiScale', pct),
                range('Iconos de la barra de hechizos', 'hotbarIconScale', dec),
                range('Casillas de la mochila', 'bagIconScale', dec),
                range('Letra del registro de combate', 'combatLogSize', (v) => `${v} px`),
                h('h4', { text: 'Ventanas' }),
                range('Opacidad de las ventanas', 'windowOpacity', pct),
                check('Animaciones de la interfaz', 'uiAnimations'),
                range('Retardo de los tooltips', 'tooltipDelay', (v) => `${v} ms`),
                check('Bloquear la posición de las ventanas', 'lockWindows'),
                h(
                    'div.opt-row.check',
                    null,
                    h('span', { text: 'Las ventanas se arrastran por su título' }),
                    button('Restablecer posiciones', a.resetWindows, 'small'),
                ),
                h(
                    'div.opt-row.check',
                    null,
                    h(
                        'span',
                        null,
                        'Mover los elementos del HUD y guardar perfiles',
                        h('kbd', { text: a.keyLabel('editHud') }),
                    ),
                    button('Editar interfaz', a.editHud, 'small'),
                ),
            ],
        ],
    ];
    if (a.development)
        tabs.push([
            tr('Desarrollo'),
            [
                ...devVisualOptions(),
                h('h4', { text: 'Medidor' }),
                select('Información de desarrollo', 'devInfo', DEV_INFO_MODES, (v) => DEV_INFO_NAMES[v]),
                ...devSpellAccessOptions(),
                h('h4', { text: 'Reloj del mundo' }),
                select('Duración del día', 'dayLengthMinutes', DAY_LENGTH_MINUTES, (v) => `${v} min`),
                h('p.hint', {
                    text: 'Por defecto, 20 min (antes 5). Se aplica en el momento y la hora del día no salta: la fracción de día se conserva. Una partida nueva empieza por la mañana.',
                }),
                h('h4', { text: 'Progresión de partidas de prueba' }),
                select(
                    'Perfil',
                    'devProgressionProfile',
                    DEV_PROGRESSION_PROFILES,
                    (v) =>
                        ({
                            productivo: tr('Productivo · 10 / 20 / 30'),
                            'anterior-5-5-5': tr('Anterior · 5 / 5 / 5'),
                            'historico-5-20-30': tr('Histórico · 5 / 20 / 30'),
                            personalizado: 'Personalizado',
                        })[v],
                ),
                range('Capital por nivel', 'devStatPointsPerLevel', (v) => String(v)),
                range('Vida por nivel', 'devHealthPerLevel', (v) => String(v)),
                range('Briznas por nivel', 'devBriznasPerLevel', (v) => String(v)),
                h('p.hint', {
                    text: 'Sólo se aplica al crear una partida desde «Partidas de prueba». Cada partida conserva su propia configuración; producción no cambia.',
                }),
                ...devKitOption(),
            ],
        ]);

    const nav = h('nav.opt-tabs');
    const pages = h('div.opt-pages');
    const search = h('input.opt-search', { type: 'search', placeholder: 'Buscar…' });
    // Con texto se ven todas las páginas, sólo con lo que coincide.
    const applySearch = (): void => {
        const q = search.value.trim().toLowerCase();
        pages.classList.toggle('searching', q !== '');
        Array.from(pages.children).forEach((p, i) => {
            const page = p as HTMLElement;
            for (const c of page.querySelectorAll<HTMLElement>('.opt-card')) {
                let any = false;
                for (const row of c.querySelectorAll<HTMLElement>('.opt-row, .hint')) {
                    row.hidden = q !== '' && !(row.textContent ?? '').toLowerCase().includes(q);
                    any ||= !row.hidden;
                }
                c.hidden = !any;
            }
            page.hidden = q === '' ? i !== lastTab : !page.querySelector('.opt-card:not([hidden])');
        });
        pages.scrollTop = 0;
    };
    search.addEventListener('input', applySearch);
    tabs.forEach(([name, rows], i) => {
        // Cada encabezado abre un bloque; lo que va antes va en uno sin título.
        const page = h('section.opt-page', null, h('h3.opt-page-title', { text: name }));
        let card: HTMLElement | null = null;
        for (const row of rows) {
            if (row.tagName === 'H4' || !card) {
                card = h('div.opt-card', null, row.tagName === 'H4' ? row : null);
                page.appendChild(card);
                if (row.tagName === 'H4') continue;
            }
            card.appendChild(row);
        }
        if (page.querySelectorAll('.opt-card').length > LONG_PAGE) sectionIndex(page);
        page.hidden = i !== lastTab;
        const tab = h(`button.opt-tab${i === lastTab ? '.on' : ''}` as 'button', { type: 'button', text: name });
        tab.addEventListener('click', (e) => {
            e.stopPropagation();
            lastTab = i;
            for (const p of pages.children) (p as HTMLElement).hidden = p !== page;
            for (const t of nav.children) t.classList.toggle('on', t === tab);
            if (search.value) {
                search.value = '';
                applySearch();
            }
            pages.scrollTop = 0;
        });
        nav.appendChild(tab);
        pages.appendChild(page);
    });

    return modal(
        'Opciones',
        'options-modal',
        a.back,
        h('div.opt-layout', null, h('div.opt-side', null, search, nav), pages),
        h(
            'div.opt-foot',
            null,
            h('p.hint', { text: 'Las opciones se guardan en este equipo.' }),
            button('Volver', a.back, 'primary'),
        ),
    );
}

/** Con más bloques que estos, la página lleva índice y se ve un bloque cada vez. */
const LONG_PAGE = 6;
/** Bloque que se vio la última vez, por página. */
const lastSection = new Map<string, number>();

/** Índice de una página larga: un botón por bloque. Con el buscador en uso se ven todos. */
function sectionIndex(page: HTMLElement): void {
    const name = page.querySelector('.opt-page-title')?.textContent ?? '';
    const cards = [...page.querySelectorAll<HTMLElement>(':scope > .opt-card')];
    const bar = h('div.opt-index');
    const show = (at: number): void => {
        lastSection.set(name, at);
        cards.forEach((c, i) => c.classList.toggle('folded', i !== at));
        [...bar.children].forEach((b, i) => b.classList.toggle('on', i === at));
        if (page.parentElement) page.parentElement.scrollTop = 0;
    };
    cards.forEach((c, i) => {
        const b = h('button.btn.chip', { type: 'button', text: c.querySelector('h4')?.textContent ?? name });
        b.addEventListener('click', (e) => {
            e.stopPropagation();
            show(i);
        });
        bar.appendChild(b);
    });
    page.querySelector('.opt-page-title')!.after(bar);
    show(Math.min(lastSection.get(name) ?? 0, cards.length - 1));
}

/** Pestaña que se vio la última vez (dentro de la sesión). */
let lastTab = 0;

/** «1 h 05 min» / «12 min» a partir de segundos jugados. */
export function playTimeText(seconds: number): string {
    const m = Math.floor(seconds / 60);
    if (m < 1) return seconds > 0 ? '< 1 min' : '';
    const hh = Math.floor(m / 60);
    return hh > 0 ? `${hh} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}

export function slotsModal(
    mode: 'save' | 'load',
    slots: (SlotSummary | null)[],
    current: number | null,
    className: (id: string) => string,
    a: {
        pick(slot: number): void;
        remove(slot: number): void;
        rename(slot: number, label: string): void;
        back(): void;
    },
    unreadableSlots: readonly number[] = [],
): HTMLElement {
    // Lista con desplazamiento: 12 ranuras no caben a la vez en pantallas pequeñas.
    const list = h('div.slot-list.slot-list-scroll');
    for (let i = 0; i < SLOT_COUNT; i++) {
        const s = slots[i] ?? null;
        const unreadable = !s && unreadableSlots.includes(i);
        const unreadableNotice = unreadable ? saveReadNotice({ kind: 'invalid' }, i) : null;
        const when = s ? new Date(s.savedAt) : null;
        const nameEl = h('div.slot-name', { text: s ? s.label : unreadable ? tr('Guardado ilegible') : 'Ranura vacía' });
        // Línea 1: personaje; línea 2: sitio, fecha y tiempo jugado.
        const who = s
            ? `${s.label !== s.name ? `${s.name} · ` : ''}${className(s.classId)} · nivel ${s.level}${i === current ? ' · partida actual' : ''}`
            : unreadableNotice
              ? trf(unreadableNotice.template, unreadableNotice.vars)
              : '—';
        const where = s
            ? [
                  s.place ? `${s.scene === 'dungeon' ? '⛫ ' : ''}${s.place}` : null,
                  when && !isNaN(when.getTime())
                      ? when.toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })
                      : '—',
                  playTimeText(s.playSeconds) || null,
              ]
                  .filter((x): x is string => !!x)
                  .join(' · ')
            : null;
        const info = h(
            'div.slot-info',
            null,
            nameEl,
            h('div.slot-meta', { text: who }),
            where ? h('div.slot-meta', { text: where }) : null,
        );
        const row = h(
            `div.slot-row${s ? '' : '.empty'}${i === current ? '.current' : ''}` as 'div',
            null,
            h('div.slot-num', { text: String(i + 1) }),
            info,
        );
        const pick = button(mode === 'save' ? 'Guardar aquí' : 'Cargar', () => a.pick(i), 'small');
        if (mode === 'load' && !s) pick.disabled = true;
        row.appendChild(pick);
        if (s) {
            // Renombrar en el sitio: Intro guarda, Esc cancela, salir del campo guarda.
            const ren = button(
                'Renombrar',
                () => {
                    const input = h('input.slot-rename', {
                        type: 'text',
                        maxlength: LABEL_MAX,
                        value: s.label,
                    }) as HTMLInputElement;
                    let done = false;
                    const commit = (save: boolean): void => {
                        if (done) return;
                        done = true;
                        if (save && input.value.trim() !== s.label) a.rename(i, input.value);
                        else input.replaceWith(nameEl);
                    };
                    input.addEventListener('keydown', (e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') commit(true);
                        if (e.key === 'Escape') commit(false);
                    });
                    input.addEventListener('blur', () => commit(true));
                    nameEl.replaceWith(input);
                    input.focus();
                    input.select();
                },
                'small',
            );
            row.append(
                ren,
                button('Borrar', () => a.remove(i), 'small danger'),
            );
        }
        list.appendChild(row);
    }
    return modal(
        mode === 'save' ? 'Guardar partida' : 'Cargar partida',
        'slots-modal',
        a.back,
        list,
        h('div.row-end', null, button('Volver', a.back)),
    );
}

/** Una partida de prueba en la lista del título. */
export interface PresetEntry {
    id: string;
    name: string;
    description: string;
    group: string;
    role: string;
    classId: string;
    level: number;
    place: string;
}

/** Filtra una entrada de partida de prueba por texto (busca en nombre, clase, lugar y descripción). */
export function presetMatches(p: PresetEntry, text: string, className: (id: string) => string): boolean {
    if (text.length === 0) return true;
    const q = text.toLowerCase();
    return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.place.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.classId.toLowerCase().includes(q) ||
        className(p.classId).toLowerCase().includes(q) ||
        String(p.level).includes(q) ||
        p.id.toLowerCase().includes(q)
    );
}

/** «Partidas de prueba» (sólo desarrollo): agrupadas por franja, con buscador y filtros, un clic carga. */
export function presetsModal(
    groups: { name: string; entries: PresetEntry[] }[],
    className: (id: string) => string,
    a: {
        pick(id: string): void;
        back(): void;
        sex: 'masculino' | 'femenino';
        setSex(sex: 'masculino' | 'femenino'): void;
    },
): HTMLElement {
    // Recopilar todas las clases únicas para los filtros.
    const allEntries: PresetEntry[] = [];
    for (const g of groups) allEntries.push(...g.entries);
    const classIds = [...new Set(allEntries.map((p) => p.classId))].sort();

    // Estado del filtro.
    let filterText = '';
    let filterClass: string | null = null;

    const list = h('div.slot-list.slot-list-scroll');

    // Sexo del personaje para todas las partidas de prueba (se recuerda en las opciones).
    const sexBtns = (['femenino', 'masculino'] as const).map((sex) =>
        button(
            sex === 'femenino' ? 'Mujer' : 'Hombre',
            () => {
                a.setSex(sex);
                for (const [i, b] of sexBtns.entries())
                    b.classList.toggle('primary', i === (sex === 'femenino' ? 0 : 1));
            },
            `small${a.sex === sex ? ' primary' : ''}`,
        ),
    );

    // Buscador de texto.
    const searchInput = h('input.preset-search', {
        type: 'text',
        placeholder: tr('Buscar por nombre, clase, lugar…'),
    }) as HTMLInputElement;

    // Filtros por clase.
    const classFilterContainer = h('div.preset-class-filters');
    const classFilterBtns: HTMLButtonElement[] = [];
    // Botón "Todas".
    const allBtn = button('Todas', () => {
        filterClass = null;
        for (const [i, b] of classFilterBtns.entries()) {
            b.classList.toggle('primary', i === 0);
        }
        renderList();
    }, 'small primary');
    classFilterBtns.push(allBtn as unknown as HTMLButtonElement);
    classFilterContainer.appendChild(allBtn);
    for (const cid of classIds) {
        const btn = button(className(cid), () => {
            filterClass = cid;
            for (const [i, b] of classFilterBtns.entries()) {
                b.classList.toggle('primary', i !== 0 && b === btn);
            }
            renderList();
        }, 'small');
        classFilterBtns.push(btn);
        classFilterContainer.appendChild(btn);
    }

    // Renderizado de la lista filtrada.
    function renderList(): void {
        list.replaceChildren();
        for (const g of groups) {
            const filtered = g.entries.filter((p) => {
                if (filterClass && p.classId !== filterClass) return false;
                if (!presetMatches(p, filterText, className)) return false;
                return true;
            });
            if (filtered.length === 0) continue;
            list.appendChild(h('div.preset-group', { text: g.name }));
            for (const p of filtered) {
                const row = h(
                    'div.slot-row.preset-row',
                    null,
                    h('div.slot-num', { text: String(p.level) }),
                    h(
                        'div.slot-info',
                        null,
                        h('div.slot-name', { text: `${presetName(p.name)} · ${presetRole(p.role)}` }),
                        h('div.slot-meta', { text: `${className(p.classId)} · nivel ${p.level} · ${p.place}` }),
                        h('div.slot-meta.preset-desc', { text: presetDescription(p.description) }),
                    ),
                    button('Jugar', () => a.pick(p.id), 'small primary'),
                );
                list.appendChild(row);
            }
        }
    }

    // Eventos del buscador.
    searchInput.addEventListener('input', () => {
        filterText = searchInput.value.trim();
        renderList();
    });

    // Renderizado inicial.
    renderList();

    return modal(
        'Partidas de prueba',
        'slots-modal.presets-modal',
        a.back,
        h('p.hint', {
            text: 'Personajes ya preparados para probar el juego. Cada uno se guarda en una ranura libre y se elimina como los demás.',
        }),
        h('div.row-end.preset-sex', null, h('span', { text: 'Personaje:' }), ...sexBtns),
        searchInput,
        classFilterContainer,
        list,
        h('div.row-end', null, button('Volver', a.back)),
    );
}

export function confirmModal(
    title: string,
    text: string,
    yes: string,
    input: { min: number; max: number; value: number } | undefined,
    onYes: (n: number, skip: boolean) => void,
    onNo: () => void,
    /** Texto de la casilla «no volver a preguntar» (sin ella, no se enseña). */
    skipLabel?: string,
): HTMLElement {
    const num = input
        ? h('input.qty-input', { type: 'number', min: input.min, max: input.max, value: input.value })
        : null;
    const skip = skipLabel ? (h('input', { type: 'checkbox' }) as HTMLInputElement) : null;
    const ok = button(
        yes,
        () => {
            const n = num
                ? Math.max(input!.min, Math.min(input!.max, Math.floor(Number(num.value) || input!.value)))
                : 1;
            onYes(n, skip?.checked ?? false);
        },
        'primary danger',
    );
    return modal(
        title,
        'confirm-modal',
        onNo,
        h('p', { text }),
        num ? h('label.opt-row', null, h('span', { text: 'Cantidad' }), num) : null,
        skip ? h('label.confirm-skip', null, skip, h('span', { text: skipLabel! })) : null,
        h('div.row-end', null, button('Cancelar', onNo), ok),
    );
}

/**
 * Atajos de teclado: cada acción con su tecla; clic en la tecla → «Pulsa una
 * tecla» y la siguiente pulsación la asigna (si ya era de otra acción, se
 * intercambian). Esc cancela la captura. `onChange` se llama tras cada cambio.
 */
export function keybindsModal(
    keys: KeyMap,
    defaults: Keybindings,
    onChange: () => void,
    onBack: () => void,
): HTMLElement {
    const list = h('div.keybind-list');
    let capturing: { action: Action; btn: HTMLButtonElement } | null = null;

    const render = (): void => {
        list.replaceChildren();
        for (const g of ACTION_GROUPS) {
            list.appendChild(h('h4', { text: g.title }));
            const grid = h('div.keybind-grid');
            for (const { action, label } of g.actions) {
                const btn = h('button.btn.small.keybind-key', {
                    type: 'button',
                    text: keys.label(action) || '—',
                }) as HTMLButtonElement;
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (capturing) capturing.btn.textContent = keys.label(capturing.action) || '—';
                    capturing = { action, btn };
                    btn.textContent = tr('Pulsa una tecla…');
                    btn.classList.add('capturing');
                });
                grid.appendChild(h('div.keybind-row', null, h('span', { text: label }), btn));
            }
            list.appendChild(grid);
        }
    };

    // Captura antes que el resto de la interfaz (fase de captura), para que la
    // tecla no dispare su acción mientras se asigna.
    const onKey = (e: KeyboardEvent): void => {
        if (!capturing) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.code !== 'Escape') {
            keys.rebind(capturing.action, e.code);
            onChange();
        }
        capturing = null;
        render();
    };
    window.addEventListener('keydown', onKey, true);
    // El clic de rueda también se puede asignar.
    const onMouse = (e: PointerEvent): void => {
        if (!capturing) return;
        const forPrimaryPointer = capturing.action === 'moveClick' || capturing.action === 'cameraDrag';
        // Movimiento y arrastre de cámara se intercambian entre izquierdo/derecho; las demás admiten la rueda.
        const code = forPrimaryPointer
            ? e.button === 0
                ? 'MouseLeft'
                : e.button === 2
                  ? 'MouseRight'
                  : null
            : e.button === 1
              ? 'MouseMiddle'
              : null;
        if (!code) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        keys.rebind(capturing.action, code);
        onChange();
        capturing = null;
        render();
    };
    window.addEventListener('pointerdown', onMouse, true);
    const back = (): void => {
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('pointerdown', onMouse, true);
        onBack();
    };

    render();
    return modal(
        'Atajos de teclado',
        'keybinds-modal',
        back,
        h('p.hint', {
            text: 'Haz clic en una tecla y pulsa la nueva. Si ya la usaba otra acción, se intercambian. Esc cancela.',
        }),
        list,
        h(
            'div.row-end',
            null,
            button('Restaurar predeterminados', () => {
                keys.reset(defaults);
                onChange();
                render();
            }),
            button('Volver', back, 'primary'),
        ),
    );
}

/**
 * PN1-01 (creador, 2026-12-15): la partida nueva no trae nada de desarrollo. Esta casilla pide a
 * mano la montura y el catálogo de pruebas; se dan al empezar o cargar la próxima partida.
 */
function devKitOption(): HTMLElement[] {
    const read = (): boolean => {
        try {
            return localStorage.getItem(DEV_KIT_KEY) === '1';
        } catch {
            return false;
        }
    };
    const box = h('input', { type: 'checkbox', 'data-opt': 'dev.kit' }) as HTMLInputElement;
    box.checked = read();
    box.addEventListener('change', () => {
        try {
            localStorage.setItem(DEV_KIT_KEY, box.checked ? '1' : '0');
        } catch {
            box.checked = read();
        }
    });
    return [
        h('h4', { text: 'Objetos de prueba' }),
        h('label.opt-row', null, h('span', { text: 'Montura y catálogo de pruebas' }), box),
        h('p.hint', {
            text: 'Apagado por defecto: una partida nueva empieza sin nada de desarrollo. Encendido, se dan al empezar o cargar una partida.',
        }),
    ];
}
