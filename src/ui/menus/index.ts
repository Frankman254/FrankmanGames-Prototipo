// Punto de montaje de toda la interfaz de menús (DOM/CSS sobre el lienzo).
// `main.ts` sólo llama a `mountMenus(factory)`: cambiar la `FakeSession` por la
// sesión real es cambiar la fábrica que se pasa, nada más.
import { PC_PROBE_EVENT } from '../../dev/pcProbeReport';
import { resizeWatch } from '../resizeWatch';
import { defaultAppearance, type Appearance } from '../../rpg/appearance';
import type { MakeoverPart } from '../../rpg/makeover';
import { makeoverModal } from './screens/makeover';
import { notice } from '../devConsole';
import zonesJson from '../../../data/zones.json';
import type { ChatCategory, ChatPart } from '../chatLog';
import { systemIcon, type SystemIconId } from './systemIcons';
import type { CharacterSex } from '../../rpg/contracts';
import '../styles/menus.css';
import '../styles/themes.css';
import '../styles/options.css';
import '../styles/map.css';
import '../styles/ventanas.css';
import '../styles/personaje.css';
import '../styles/decor.css';
import '../styles/acabados.css';
import '../styles/creacion.css';
import '../styles/menuLayouts.css';
import '../styles/systemIcons.css';
import '../styles/frontScreens.css';
import '../styles/vitales.css';
import '../styles/rotulos.css';
import '../styles/chat.css';
import keybindingsJson from '../../../data/ui/keybindings.json';
import { HudLayout } from '../map/hudLayout';
import { HudProfileBook, autoUiScale, uiViewportBounds } from '../map/hudProfiles';
import { MAP_DEF } from '../map/mapData';
import { MapState, type MapFrame, type MapWorld } from '../map/mapState';
import { Minimap } from '../map/minimap';
import { WorldMap } from '../map/worldMap';
import { DungeonFloorMap } from '../map/dungeonFloorMap';
import { CRYPT_WARDEN_NPC } from '../../world/dungeon';
import {
    RARITIES,
    type GameSessionApi,
    type GameSessionFactory,
    type SaveData,
    type SessionEvent,
} from '../../rpg/contracts';
import { CharacterPanel } from './character';
import { ConfirmGate } from './confirmGate';
import { DialogueWindow } from './dialogue';
import type { Preview3d, ToastTone, UiContext } from './context';
import { button, clear, h, retranslate } from './dom';
import { DragController } from './drag';
import { applyDrop, resolveDrop, type DragSource, type DropTarget } from './dragModel';
import { pulseText } from './format';
import { accessState } from '../spellAccess';
import { installSpellAccess } from './spellAccessInput';
import { GameHud } from './hud';
import { RARITY_COLOR } from './icons';
import { InventoryPanel } from './inventory';
import { BankPanel } from './bankPanel';
import { JournalPanel } from './journal';
import { CompendiumPanel } from './compendium';
import { ProfessionsPanel, type ProfessionsPanelData } from './professions';
import { ChatBox } from './chat';
import { coins, levelBand, setLanguage, tr, trf } from '../../i18n';
import chatJson from '../../../data/ui/chat.json';
import { sessionChatLines } from '../sessionChat';
import { parseChatDef } from '../chatLog';
import type { Compendium } from '../../rpg/compendium';
import {
    KeyMap,
    UI_ACTIONS,
    applyOverrides,
    diffBindings,
    hotbarIndex,
    itemBarIndex,
    parseKeybindings,
    setKeyboardLayout,
    type Action,
} from './keybindings';
import { modalPolicy, type ModalMode } from './modalPolicy';
import type { Panel } from './panel';
import { QuestTracker } from './questTracker';
import { StoryScenePanel } from './storyScene';
import { EquipHintCard } from './equipHintCard';
import { SpellHintCard } from './spellHintCard';
import {
    SLOT_COUNT,
    SaveStore,
    devProgressionGains,
    isTestSave,
    loadOptions,
    saveReadNotice,
    saveOptions,
    MemoryStore,
    type GameOptions,
    type KeyValueStore,
    type WindowSizeId,
} from './saveStore';
import { creationScreen, type CreationPick } from './screens/creation';
import {
    CAMERA_MODE_SHORT,
    confirmModal,
    keybindsModal,
    modal,
    optionsModal,
    pauseModal,
    presetsModal,
    slotsModal,
    type PresetEntry,
} from './screens/modals';
import { titleScreen } from './screens/title';
import { setReservedCorner, UI_LAYER_Z, WindowLayout } from './windows';
import { CastBar, type CastView } from './castBar';
import { foeTip } from './figuresTip';
import type { FoeCard } from '../../sim/figures';
import { BossBar, FightGoals, CombatBar, WorldInfo, type BossView, type Combatant, type WorldInfoView } from './worldHud';
import type { ChallengeView } from '../../rpg/challenges';
import { ShopPanel } from './shop';
import { SpoilsPanel } from './spoils';
import { SpellbookPanel } from './spellbook';
import { Tooltip } from './tooltip';
import { onUiSound as subscribeUiSound, type UiSoundEvent } from './uiSound';
import { FAIRY } from '../../render/fairyData';
import { FAIRY_DEFAULT_COLOR } from '../../render/fairyLook';
import type { AttemptView } from '../../rpg/bossAttempts';
import { strokeNews } from './strokes';
import { rehearsalBar, rehearsalDefeat, rehearsalModal, type RehearsalSource } from './screens/rehearsal';
import type { Rehearsal } from '../../world/rehearsal';
import { attemptBlock, BANNER_PRIORITY, bannerDuration, BannerQueue, deathContextText, inCombatFrom } from './banners';
import { bannerAccent, bannerFrame, placeKind, type BannerKind } from './bannerFrame';
import { devVisual, isRelief, onDevVisual } from '../../render/devVisual';
import { applyUiTexture } from './uiTexture';

export type { Action } from './keybindings';
export type { GameOptions } from './saveStore';
export type { MapFrame, MapWorld } from '../map/mapState';

/** Rareza en palabras, para la confirmación de venta. */
const RARITY_NAME: Record<(typeof RARITIES)[number], string> = {
    common: 'común',
    uncommon: 'poco común',
    rare: 'raro',
    epic: 'épico',
    legendary: 'legendario',
};

export interface MenusOptions {
    /** Datos del compendio; sin ellos, no hay ventana. */
    compendium?: Compendium;
    /** Datos de oficios; sin ellos, no hay ventana. */
    professions?: ProfessionsPanelData;
    /** Contenedor; por defecto `#menus` o uno nuevo en `body`. */
    root?: HTMLElement;
    /** Almacén de guardados y opciones; por defecto `localStorage`. */
    storage?: KeyValueStore;
    /** Semilla de las partidas nuevas/cargadas. */
    seed?: () => number;
    /** Cerrar la aplicación (Electron: `window.close()`). */
    quit?: () => void;
    /** Sólo desarrollo (o con la marca): «Partidas de prueba» en el título y la pausa. */
    devPresets?: DevPresets;
    /** MUE-02: entra en la cripta en el piso indicado (0-indexado). null = piso 1. */
    enterDungeon?: (floor: number | null, dungeon?: string) => void;
    /** ENSAYO-01: peleas que se pueden ensayar. */
    rehearsal?: RehearsalSource;
    /** CIFRAS-01: cifras de un enemigo del mundo, para su ficha. */
    foeCard?: (id: number) => FoeCard | null;
    /** MUE-02: piso de la cripta donde murió, pendiente de retomar (y lo consume). null = ninguno. */
    takeCryptFloor?: () => number | null;
    /** UI-06: vista 3D del personaje en la mochila. */
    preview3d?: Preview3d;
    /** Vista 3D de la creación de personaje con la clase, el sexo y el aspecto elegidos. */
    creationPreview?: (pick: () => CreationPick) => Preview3d;
    /** JL-42: vista 3D de las criaturas en el Compendio. */
    compendiumPreview3d?: import('./compendiumPreview').CreaturePreview3d;
    /** SAV-02: configuración del guardado (intervalo de autoguardado y copia de seguridad). */
    saveConfig?: { autosaveSeconds: number; backup: boolean };
}

/** Partidas de prueba para el menú (las hace `src/dev/presets.ts`). */
export interface DevPresets {
    groups: { name: string; entries: PresetEntry[] }[];
    /** El guardado de la partida de prueba, o null si ya no se puede hacer. */
    build(id: string, progression: NonNullable<SaveData['progressionGains']>): SaveData | null;
}

export interface MenusController {
    /** Teclas que `main.ts` se queda (vuelo): si devuelve true, la tecla no dispara ninguna acción. */
    keyFilter: ((code: string) => boolean) | null;
    /** Sesión en curso (null en el título o la creación). */
    readonly session: GameSessionApi | null;
    /** Pantalla completa actual; el audio usa título/creación como contexto de portada. */
    readonly screen: MenuScreen;
    /** Compatibilidad: true si la simulación o el puntero del mundo están bloqueados. */
    readonly blocksGame: boolean;
    /** El reloj fijo y los sistemas de sesión deben detenerse. */
    readonly simulationPaused: boolean;
    /** Una pantalla o modal captura las teclas de juego. */
    readonly keyboardCaptured: boolean;
    /** Una pantalla o modal impide órdenes de puntero al mundo. */
    readonly pointerCaptured: boolean;
    readonly options: GameOptions;
    readonly keys: KeyMap;
    /** JL-149: acceso de QA al HudLayout para cerrar edición y resetear posiciones. */
    readonly hudLayout: HudLayout;
    /** ENSAYO-01: abre la ventana para elegir la pelea que se ensaya. */
    openRehearsal(): void;
    /** Llamar una vez por fotograma con el tiempo real transcurrido. */
    frame(dt: number): void;
    /** Guarda el estado actual al completar un cambio de escena o lugar. */
    flushAutosave(): void;
    /** Acciones que la interfaz no resuelve (evasión, depuración, prueba de carga…) y las de la barra. */
    onAction(fn: (a: Action) => void): void;
    onOptions(fn: (o: GameOptions) => void): void;
    /** Sonidos que declara la interfaz (clics y paneles); el audio se suscribe aquí. */
    onUiSound(fn: (e: UiSoundEvent) => void): () => void;
    /** Al empezar o cargar una partida (para enlazar la sesión con el mundo). */
    onSession(fn: (s: GameSessionApi) => void): void;
    /** Mercader con la tienda abierta (Slice 05), o null. */
    readonly merchantOpen: string | null;
    /** Cierra la tienda (p. ej. al alejarse del mercader). */
    closeMerchant(): void;
    /** Banco abierto por una interacción validada por la sesión. */
    showBank(): void;
    closeBank(): void;
    /** Ejecuta la acción asignada a un código que no es de teclado (clic de rueda). */
    pressBinding(code: string): void;
    /** Abre la ventana de oficios por uno concreto (al llegar a un taller). */
    showProfessions(professionId: string): void;
    /** Coloca la burbuja de chat sobre la cabeza del personaje (coordenadas de pantalla). */
    anchorChatBubble(x: number, y: number): void;
    /** PNJ con la conversación abierta (Slice 06), o null. */
    readonly dialogueOpen: string | null;
    /** Cierra la conversación (p. ej. al alejarse del PNJ). */
    closeDialogue(): void;
    /** Aviso breve en pantalla. */
    toast(text: string, tone?: ToastTone): void;
    /** U01: línea del mundo (combate, zonas…) al chat, en trozos de color. */
    chatFeed(channel: ChatCategory, parts: ChatPart[]): void;
    /** F27-INT: el jugador envió un emote; el render debe reproducir el clip. */
    onEmote(fn: (emoteId: string) => void): void;
    /** MAPA-RUTA-01: clic en el minimapa: botón del ratón y punto del mundo que hay debajo. */
    onMinimapWalk(fn: (button: number, at: { x: number; y: number }) => void): void;
    /** Cada fotograma: mapa y zona de arriba, y enemigos con agro para la barra de combate. */
    setWorld(info: WorldInfoView, combatants: readonly Combatant[], boss?: BossView | null, goals?: readonly ChallengeView[]): void;
    /** CIFRAS-01: enemigo del mundo bajo el puntero (null = ninguno): enseña su ficha junto a él. */
    hoverFoe(id: number | null, at: HTMLElement, x: number, y: number): void;
    /** Cada fotograma: el hechizo que está preparando el jugador, o null. */
    setCast(c: CastView | null): void;
    /** Pantalla de muerte con un botón para reaparecer. */
    showDeath(
        where: string,
        onRespawn: () => void,
        energy?: { lost: number; value: number; max: number; exhausted: boolean },
        context?: { zone?: string; floor?: number; level?: number },
        /** Jefe ante el que se cayó: cuánto le quedaba. */
        attempt?: AttemptView | null,
    ): void;
    /** Lista de Piedras Pintadas conocidas para viajar. */
    pickStone(
        list: readonly { id: string; name: string; current: boolean; home?: boolean }[],
        onPick: (id: string) => void,
        saveHome?: { name: string; done: boolean; onSave: () => void } | null,
        devAll?: boolean,
    ): void;
    /** Una vez al arrancar: el mundo para el minimapa y el mapa grande. */
    setMapWorld(w: MapWorld): void;
    /** Cada fotograma con partida: jugador, marcadores y objetivo de la misión. */
    setMap(f: MapFrame): void;
}

export type MenuScreen = 'title' | 'creation' | 'game';

const KEYS_STORE = 'frankmangames.keybindings';

/** Valor por defecto cuando `data/save.json` no se ha cargado (tests sin datos). */
const AUTOSAVE_DEFAULT_SECONDS = 5;

export function mountMenus(factory: GameSessionFactory, opts: MenusOptions = {}): MenusController {
    const root = opts.root ?? document.getElementById('menus') ?? document.body.appendChild(h('div', { id: 'menus' }));
    root.classList.add('menus-root');
    document.body.classList.add('menus-on');
    const storage = opts.storage ?? safeLocalStorage();
    const saves = new SaveStore(storage);
    const autosaveSeconds = opts.saveConfig?.autosaveSeconds ?? AUTOSAVE_DEFAULT_SECONDS;
    const saveBackup = opts.saveConfig?.backup ?? false;
    let options = loadOptions(storage);
    const windows = new WindowLayout(storage);
    // Minimapa, mapa grande (niebla y banderas por personaje) y perfiles del HUD.
    const mapState = new MapState(MAP_DEF, storage);
    let lastDt = 1 / 60;
    // Atajos de datos + los que cambió el jugador (guardados en este equipo).
    const defaultKeys = parseKeybindings(keybindingsJson);
    let savedKeys: unknown = null;
    try {
        savedKeys = JSON.parse(storage.getItem(KEYS_STORE) ?? 'null');
    } catch {
        savedKeys = null;
    }
    const keys = new KeyMap(applyOverrides(defaultKeys, savedKeys));
    const hooks: { keyFilter: ((code: string) => boolean) | null } = { keyFilter: null };
    // Nombres de las teclas según la distribución real (Ñ en español, ; en inglés…).
    const kb = (navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> } })
        .keyboard;
    void kb
        ?.getLayoutMap?.()
        .then((m) => {
            setKeyboardLayout(m);
            rebuildHud();
        })
        .catch((e: unknown) => { console.warn('[menus] no se pudo leer el layout del teclado', e); });
    const seed = opts.seed ?? (() => (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0);

    const actionFns: ((a: Action) => void)[] = [];
    const optionFns: ((o: GameOptions) => void)[] = [];
    const sessionFns: ((s: GameSessionApi) => void)[] = [];

    let session: GameSessionApi | null = null;
    let unsubscribe: (() => void) | null = null;
    let currentSlot: number | null = null;
    /** Autoguardado (creador, 2026-11-07): segundos de juego desde el último guardado en la ranura en curso. */
    let sinceAutosave = 0;
    let screen: MenuScreen = 'title';
    const modals: Array<{
        el: HTMLElement;
        mode: ModalMode;
        dismissible: boolean;
        returnFocus: HTMLElement | null;
        /** Suelta lo que la ventana tenga abierto (la vista 3D de las pócimas). */
        onClose?: () => void;
    }> = [];

    // Capas: pantallas completas < HUD y paneles < modales < toasts < tooltip/fantasma.
    const screenLayer = h('div.layer.layer-screen');
    const gameLayer = h('div.layer.layer-game');
    const modalLayer = h('div.layer.layer-modal');
    const toastLayer = h('div.layer.layer-toast');
    const hudEditLayer = h('div.layer.layer-hudedit');
    screenLayer.style.zIndex = String(UI_LAYER_Z.screen);
    gameLayer.style.zIndex = String(UI_LAYER_Z.game);
    hudEditLayer.style.zIndex = String(UI_LAYER_Z.hudEdit);
    modalLayer.style.zIndex = String(UI_LAYER_Z.modal);
    toastLayer.style.zIndex = String(UI_LAYER_Z.toast);
    const banner = h('div.levelup-banner');
    toastLayer.appendChild(banner);
    root.append(screenLayer, gameLayer, hudEditLayer, modalLayer, toastLayer);

    const tooltip = new Tooltip(root);
    // Antes de `applyLook`, que le avisa del bloqueo de ventanas. Sólo usa avisos y confirmaciones.
    const hudLayout = new HudLayout(
        { toast: (t, tone) => toast(t, tone), confirm: (c) => ctx.confirm(c) },
        windows,
        new HudProfileBook(storage),
    );

    // U03: menú fijo arriba a la derecha (no se mueve) con lo imprescindible del sistema.
    // UI-PUL-01 (creador, 2026-12-07): «un menu de pocos iconos desplegable a mas iconos. unos 3
    // maximo»: Opciones y Menú a la vista, y «Más» despliega el resto con su nombre. Los iconos
    // son glifos de sistema que toman el color del tema.
    const sysLabels = new Map<HTMLElement, string>();
    const sysButton = (icon: SystemIconId, label: string, fn: () => void): HTMLButtonElement => {
        const b = h('button.sys-btn', { type: 'button', title: label, 'aria-label': label, 'aria-expanded': 'false' });
        b.innerHTML = systemIcon(icon);
        sysLabels.set(b, label);
        b.addEventListener('click', (e) => {
            e.stopPropagation();
            closeSysMore();
            fn();
        });
        return b;
    };
    const sysItem = (icon: SystemIconId, label: string, fn: () => void): HTMLButtonElement => {
        const b = h('button.sys-item', { type: 'button', role: 'menuitem', title: label });
        const text = h('span.sys-item-label', { text: label });
        b.innerHTML = systemIcon(icon);
        b.appendChild(text);
        sysLabels.set(text, label);
        b.addEventListener('click', (e) => {
            e.stopPropagation();
            closeSysMore();
            fn();
        });
        return b;
    };
    const sysMoreList = h(
        'div.sys-more',
        { role: 'menu', hidden: true },
        sysItem('save_game', 'Guardar partida', () => openSlots('save')),
        sysItem('edit_hud', 'Editar interfaz', () => hudLayout.toggle()),
        sysItem('quit_to_title', 'Salir al título', () =>
            ctx.confirm({
                title: 'Salir al título',
                text: 'La partida se guardará automáticamente antes de salir.',
                yes: 'Salir',
                onYes: quitToTitle,
            }),
        ),
    );
    const sysMoreBtn = h('button.sys-btn.sys-more-btn', {
        type: 'button',
        title: 'Más',
        'aria-label': 'Más',
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
    });
    sysMoreBtn.innerHTML = systemIcon('more_menu');
    sysLabels.set(sysMoreBtn, 'Más');
    function closeSysMore(): void {
        sysMoreList.hidden = true;
        sysMoreBtn.setAttribute('aria-expanded', 'false');
        sysMoreBtn.classList.remove('on');
    }
    sysMoreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = sysMoreList.hidden;
        sysMoreList.hidden = !open;
        sysMoreBtn.setAttribute('aria-expanded', String(open));
        sysMoreBtn.classList.toggle('on', open);
    });
    document.addEventListener('pointerdown', (e) => {
        if (!sysMenu.contains(e.target as Node)) closeSysMore();
    });
    document.addEventListener(
        'keydown',
        (e) => {
            if (e.key === 'Escape' && !sysMoreList.hidden) {
                e.stopPropagation();
                closeSysMore();
            }
        },
        true,
    );
    const sysMenu = h(
        'nav.sys-menu',
        { 'aria-label': 'Menú del sistema' },
        h(
            'div.sys-row',
            null,
            sysButton('options', 'Opciones', () => openOptions()),
            sysButton('pause', 'Menú', () => openPause()),
            sysMoreBtn,
        ),
        sysMoreList,
    );
    const systemOptions = sysMenu.querySelector('[data-system-icon="options"]')!.parentElement!;
    const systemPause = sysMenu.querySelector('[data-system-icon="pause"]')!.parentElement!;
    // Ninguna ventana se coloca debajo de la fila de botones (el desplegable sí va por encima de todo).
    const reserveSysMenu = (): void => {
        const r = sysMenu.querySelector('.sys-row')?.getBoundingClientRect();
        if (r && r.width > 0) setReservedCorner({ w: window.innerWidth - r.left + 4, h: r.bottom + 4 });
    };
    resizeWatch(reserveSysMenu).observe(sysMenu);
    window.addEventListener('resize', reserveSysMenu);
    function refreshSysMenuLabels(): void {
        sysMenu.setAttribute('aria-label', tr('Menú del sistema'));
        for (const [el, label] of sysLabels) {
            if (el instanceof HTMLButtonElement) {
                el.setAttribute('aria-label', tr(label));
                el.title = tr(label);
            } else el.textContent = tr(label);
        }
    }
    sysMenu.addEventListener('pointerdown', (e) => e.stopPropagation());
    gameLayer.appendChild(sysMenu);
    hudEditLayer.appendChild(hudLayout.toolbar);
    setLanguage(options.language);
    document.documentElement.lang = options.language;
    refreshSysMenuLabels();
    let appliedWindowSize: WindowSizeId | null = null;
    applyLook(options);
    // Con el tamaño automático, la escala sigue a la ventana.
    window.addEventListener('resize', () => {
        if (options.uiScaleAuto) applyLook(options);
    });
    const drag = new DragController(root, tooltip, (src, dst) => handleDrop(src, dst));

    const ctx: UiContext = {
        root,
        session: () => {
            if (!session) throw new Error('Sin partida');
            return session;
        },
        tooltip,
        drag,
        keys,
        foeTip: (id) => {
            const card = id === undefined ? null : (opts.foeCard?.(id) ?? null);
            return card && session ? foeTip(card, session.content) : null;
        },
        windows,
        toast,
        merchant: () => shop?.merchantId ?? null,
        sell: (uid) => sellFlow(uid),
        trade: new ConfirmGate(),
        enterDungeon: (floor, dungeon) => opts.enterDungeon?.(floor, dungeon),
        fairyLook: {
            // Por personaje (creador, 2026-12-10): se guarda en la partida, no en las opciones.
            get: () => {
                const look = session?.fairyLook?.() ?? null;
                return {
                    skin: look?.skin ?? FAIRY.skins[0]?.id ?? 'cocuyo',
                    color: look?.color ?? FAIRY_DEFAULT_COLOR,
                    enabled: options.guideFairy,
                    unlocked: session?.fairyUnlocked?.() ?? true,
                };
            },
            set: (p) => {
                if (!session?.setFairyLook) return;
                const cur = ctx.fairyLook!.get();
                session.setFairyLook({ skin: p.skin ?? cur.skin, color: p.color ?? cur.color });
            },
        },
        ...(opts.preview3d ? { preview3d: opts.preview3d } : {}),
        confirm: ({ title, text, yes, input, skip, onYes }) => {
            const m = confirmModal(
                title,
                text,
                yes,
                input,
                (n, skipped) => {
                    popModal();
                    onYes(n, skipped);
                },
                popModal,
                skip ? 'No volver a preguntar en esta sesión' : undefined,
            );
            pushModal(m);
        },
    };

    let hud: GameHud | null = null;
    let inventory: InventoryPanel | null = null;
    let tradeInventory: InventoryPanel | null = null;
    let bank: BankPanel | null = null;
    let character: CharacterPanel | null = null;
    let spellbook: SpellbookPanel | null = null;
    let shop: ShopPanel | null = null;
    let journal: JournalPanel | null = null;
    let compendium: CompendiumPanel | null = null;
    let professions: ProfessionsPanel | null = null;
    let chat: ChatBox | null = null;
    const chatDef = parseChatDef(chatJson);
    let emoteHandler: ((emoteId: string) => void) | null = null;
    let minimapWalk: ((button: number, at: { x: number; y: number }) => void) | null = null;
    let dialogue: DialogueWindow | null = null;
    let tracker: QuestTracker | null = null;
    let storyScene: StoryScenePanel | null = null;
    let equipHintCard: EquipHintCard | null = null;
    let spellHintCard: SpellHintCard | null = null;
    let worldInfo: WorldInfo | null = null;
    let combatBar: CombatBar | null = null;
    let bossBar: BossBar | null = null;
    let goalsBar: FightGoals | null = null;
    let castBar: CastBar | null = null;
    let spoils: SpoilsPanel | null = null;
    let wasSpectral = false;
    let minimap: Minimap | null = null;
    let worldMap: WorldMap | null = null;
    let dungeonMap: DungeonFloorMap | null = null;
    let trackerShown = false;
    const panels = (): Panel[] =>
        (
            [
                inventory,
                tradeInventory,
                bank,
                character,
                spellbook,
                shop,
                journal,
                compendium,
                professions,
                worldMap,
                dungeonMap,
            ] as (Panel | null)[]
        ).filter((p): p is Panel => p !== null);

    /** Vender a la tienda abierta: pide cantidad si es una pila. */
    function sellFlow(uid: string): void {
        const s = session;
        const merchantId = shop?.merchantId;
        if (!s || !merchantId || !s.sell) return;
        const it = s.inventory().slots.find((x) => x?.uid === uid);
        const def = it ? s.content.items[it.itemId] : undefined;
        if (!it || !def) return;
        const sellAll = (n: number): void => {
            report(s.sell!(merchantId, uid, n));
            for (const p of panels()) p.invalidate();
        };
        const stack = it.quantity > 1;
        const unit = Math.floor(s.sellValue(uid) / it.quantity);
        const p = ctx.trade.prompt({
            kind: 'sell',
            stack,
            rarity: def.rarity,
            confirmRareSell: options.confirmRareSell,
        });
        if (p.mode === 'direct') return sellAll(it.quantity);
        const rare =
            RARITIES.indexOf(def.rarity) >= RARITIES.indexOf('rare') ? ` Es un objeto ${RARITY_NAME[def.rarity]}.` : '';
        ctx.confirm({
            title: `Vender ${def.name}`,
            text: stack
                ? `${coins(unit)} cada uno.${rare} ¿Cuántos?`
                : `¿Venderlo por ${coins(s.sellValue(uid))}?${rare}`,
            yes: 'Vender',
            input: p.mode === 'quantity' ? { min: 1, max: it.quantity, value: it.quantity } : undefined,
            skip: p.skippable,
            onYes: (n, skip) => {
                if (skip) ctx.trade.skip('sell');
                sellAll(n);
            },
        });
    }

    // ─── Toasts y banner ──────────────────────────────────────────────────────

    function toast(text: string, tone: ToastTone = 'info', color?: string): void {
        notice(`aviso (${tone}): ${text}`, tone === 'warn' ? 'warn' : 'aviso');
        const t = h(`div.toast.${tone}` as 'div', { text });
        if (color) t.style.color = color;
        toastLayer.appendChild(t);
        const all = toastLayer.querySelectorAll('.toast');
        if (all.length > 6) all[0]!.remove();
        setTimeout(() => t.classList.add('out'), 2600);
        setTimeout(() => t.remove(), 3200);
    }

    /** Zona muy por encima de tu nivel: la pantalla late en rojo y sale un aviso que se desvanece. */
    function dangerFlash(zone: string, diff: number): void {
        const el = h(
            'div.danger-flash',
            null,
            bannerFrame('peligro', 'Zona de alto riesgo', `${zone} · ${diff} niveles por encima del tuyo`),
        );
        toastLayer.appendChild(el);
        setTimeout(() => el.remove(), 4200);
    }

    /** Lo pone `setWorld` cada fotograma. */
    let inCombat = false;

    // UI-16: cola de banners para evitar solapamiento (lógica en banners.ts).
    type BannerEntry = { kind: BannerKind; text: string; sub: string; zoneId?: string; priority: number };
    const banners = new BannerQueue<BannerEntry>(
        (entry) => {
            clear(banner);
            banner.append(bannerFrame(entry.kind, entry.text, entry.sub, bannerAccent(entry.kind, entry.zoneId)));
            banner.style.setProperty('--rot-time', `${bannerDuration(inCombat)}ms`);
            // UI-16: durante combate, banner más discreto (MAPA-RUTA-03: según el mundo, no una clase de CSS).
            banner.classList.toggle('combat', inCombat);
            banner.classList.remove('on');
            void banner.offsetWidth;
            banner.classList.add('on');
            return { inCombat };
        },
        () => {
            banner.classList.remove('on', 'combat');
            clear(banner);
        },
    );

    function showBanner(kind: BannerKind, text: string, sub: string, priority: number, zoneId?: string): void {
        banners.push({ kind, text, sub, zoneId, priority });
    }

    // ─── Modales ──────────────────────────────────────────────────────────────

    function syncSystemModal(top: HTMLElement | undefined): void {
        systemOptions.setAttribute('aria-expanded', String(!!top?.querySelector('.options-modal')));
        systemPause.setAttribute('aria-expanded', String(!!top?.querySelector('.pause-modal')));
    }

    const hudPanelIcons = new MutationObserver(syncHudPanelIcons);

    function syncHudPanelIcons(): void {
        hud?.setMenuExpanded('inventory', !!(inventory?.isOpen || tradeInventory?.isOpen));
        hud?.setMenuExpanded('character', !!character?.isOpen);
        hud?.setMenuExpanded('spellbook', !!spellbook?.isOpen);
        hud?.setMenuExpanded('journal', !!journal?.isOpen);
        hud?.setMenuExpanded('map', !!(worldMap?.isOpen || dungeonMap?.isOpen));
        hud?.setMenuExpanded('compendium', !!compendium?.isOpen);
        hud?.setMenuExpanded('professions', !!professions?.isOpen);
    }

    function pushModal(el: HTMLElement, mode: ModalMode = 'blocking', dismissible = true): void {
        const active = document.activeElement;
        const returnFocus = active instanceof HTMLElement && active !== document.body ? active : null;
        for (const m of modals) m.el.hidden = true;
        modals.push({ el, mode, dismissible, returnFocus });
        el.classList.toggle('world-overlay', mode === 'overlay');
        modalLayer.appendChild(el);
        syncSystemModal(el);
        // Las ventanas modales también se arrastran por la cabecera.
        const box = el.querySelector<HTMLElement>('.panel.modal');
        const head = box?.querySelector<HTMLElement>('.panel-head');
        if (box && head) {
            const key = [...box.classList].find((c) => c.endsWith('-modal')) ?? 'modal';
            windows.attach(box, head, key);
            windows.restore(box);
        }
        tooltip.hide();
        const focusTarget = el.querySelector<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        focusTarget?.focus();
    }

    /** MUE-02: ofrecer retomar el piso donde murió o empezar desde el 1. */
    function showFloorChoice(floor: number): void {
        const floorLabel = floor + 1;
        pushModal(
            modal(
                'Entrar en la cripta',
                'dungeon-floor-choice',
                popModal,
                h('p', { text: `Moriste en el piso ${floorLabel}. ¿Qué quieres hacer?` }),
                h(
                    'div.modal-menu',
                    null,
                    button(`Retomar piso ${floorLabel}`, () => {
                        popModal();
                        ctx.enterDungeon(floor);
                    }),
                    button('Empezar en el piso 1', () => {
                        popModal();
                        ctx.enterDungeon(null);
                    }),
                ),
            ),
            'overlay',
        );
    }

    /** Pócimas de cambio: nombre, colores o cuerpo. */
    function openMakeover(uid: string, part: MakeoverPart): void {
        if (!session?.applyMakeover) return;
        const s = session;
        const p = s.player();
        const save = s.save();
        const sex = save.sex ?? 'masculino';
        const m = makeoverModal({
            part,
            name: p.name,
            classId: save.classId,
            sex,
            look: save.appearance ?? defaultAppearance(save.classId, sex),
            ...(opts.creationPreview ? { preview: opts.creationPreview } : {}),
            apply: (change) => {
                const r = s.applyMakeover!(uid, change);
                if (r.ok) toast(part === 'name' ? trf('Ahora te llamas {name}', { name: s.player().name }) : 'Aspecto cambiado', 'info');
                return r;
            },
            close: popModal,
        });
        pushModal(m.el, 'blocking');
        modals[modals.length - 1]!.onClose = m.dispose;
    }

    function popModal(): void {
        const closed = modals.pop();
        closed?.onClose?.();
        const gone = closed?.el;
        const box = gone?.querySelector<HTMLElement>('.panel.modal');
        if (box) windows.detach(box);
        gone?.remove();
        const top = modals[modals.length - 1]?.el;
        if (top) top.hidden = false;
        syncSystemModal(top);
        tooltip.hide();
        const restoreFocus = closed?.returnFocus;
        if (restoreFocus?.isConnected && !restoreFocus.closest('[hidden]')) restoreFocus.focus();
        else if (top) {
            top.querySelector<HTMLElement>(
                'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            )?.focus();
        }
    }

    function closeModals(): void {
        while (modals.length) popModal();
    }

    // ─── Pantallas ────────────────────────────────────────────────────────────

    const maybeContent = factory.content;
    if (!maybeContent)
        throw new Error('mountMenus: la fábrica debe exponer `content` (lista de clases para la creación)');
    const content = maybeContent;
    const className = (id: string): string => content.classes[id]?.name ?? id;

    /** Lo que hay que soltar al salir de la pantalla actual (la vista 3D de la creación). */
    let screenCleanup: (() => void)[] = [];
    let rosterSlot: number | null = null;
    function showScreen(s: MenuScreen): void {
        screen = s;
        for (const fn of screenCleanup.splice(0)) fn();
        clear(screenLayer);
        gameLayer.hidden = s !== 'game';
        document.body.classList.toggle('in-game', s === 'game');
        if (s === 'title') {
            const slots = saves.list();
            const latest = saves.latest();
            const hasUnreadable = saves.unreadableSlots().length > 0;
            screenLayer.appendChild(
                titleScreen(latest !== null ? slots[latest]! : null, className, {
                    newGame: () => showScreen('creation'),
                    continueLatest: () => {
                        const l = saves.latest();
                        if (l !== null) loadSlot(l);
                    },
                    load: () => openSlots('load'),
                    options: openOptions,
                    quit: () => (opts.quit ?? (() => window.close()))(),
                    ...(opts.devPresets ? { presets: openPresets } : {}),
                }, hasUnreadable, {
                    slots: slots.filter((slot): slot is NonNullable<typeof slot> => slot !== null),
                    selectSlot: rosterSlot,
                    pick: slot => {
                        const save = saves.read(slot);
                        if (!save) return null;
                        const sex = save.sex ?? 'masculino';
                        return { classId: save.classId, sex, appearance: save.appearance ?? defaultAppearance(save.classId, sex) };
                    },
                    remove: slot => {
                        const entry = slots[slot];
                        if (!entry) return;
                        ctx.confirm({
                            title: 'Eliminar personaje',
                            text: trf('Vas a eliminar a {name}, {className} de nivel {level}, con todo lo que tiene. No se puede deshacer.', {
                                name: entry.name, className: tr(className(entry.classId)), level: entry.level,
                            }),
                            yes: 'Eliminar',
                            onYes: () => {
                                saves.remove(slot);
                                if (slot === currentSlot) currentSlot = null;
                                if (slot === rosterSlot) rosterSlot = null;
                                toast(trf('{name} eliminado', { name: entry.name }), 'info');
                                showScreen('title');
                            },
                        });
                    },
                    play: slot => { rosterSlot = slot; loadSlot(slot); },
                    ...(opts.creationPreview ? { preview: opts.creationPreview } : {}),
                    onCleanup: fn => screenCleanup.push(fn),
                }),
            );
        } else if (s === 'creation') {
            screenLayer.appendChild(
                creationScreen(content, tooltip, startNew, () => showScreen('title'), {
                    ...(opts.creationPreview ? { preview: opts.creationPreview } : {}),
                    onCleanup: (fn) => screenCleanup.push(fn),
                }),
            );
        }
    }

    function startNew(classId: string, name: string, sex: CharacterSex = 'masculino', appearance?: Appearance): void {
        // Una ranura ilegible no se puede considerar vacía: podría contener una partida recuperable.
        const invalid = new Set(saves.unreadableSlots());
        const slot = saves.list().findIndex((entry, index) => entry === null && !invalid.has(index));
        if (slot < 0) {
            toast(trf('Las {count} ranuras están ocupadas: libera una desde Cargar partida.', { count: SLOT_COUNT }), 'warn');
            return;
        }
        const newSession = factory.newGame(classId, name, seed(), sex, appearance);
        try {
            saves.write(slot, newSession.save());
        } catch {
            toast('No se pudo guardar el personaje.', 'warn');
            return;
        }
        rosterSlot = slot;
        toast(`Partida nueva en la ranura ${slot + 1}`, 'info');
        showScreen('title');
    }

    function loadSlot(slot: number): void {
        flushAutosave();
        dropRehearsal();
        const result = saves.readResult(slot);
        const readNotice = saveReadNotice(result, slot);
        const notice = trf(readNotice.template, readNotice.vars);
        if (result.kind === 'empty' || result.kind === 'invalid') {
            toast(notice, 'warn');
            return;
        }
        closeModals();
        setSession(factory.load(result.data, seed()), isTestSave(result.data));
        currentSlot = slot;
        rosterSlot = slot;
        if (result.kind === 'migrated') saves.acknowledgeMigration(slot);
        toast(notice, readNotice.tone);
    }

    function saveTo(slot: number, quiet = false): void {
        if (!session) return;
        // Lo que pasa en un ensayo no se escribe nunca: la partida de verdad es la de antes de entrar.
        if (rehearsing) {
            if (!quiet) toast('En un ensayo no se guarda. Sal primero.', 'warn');
            return;
        }
        sinceAutosave = 0;
        // Volver a guardar en la misma ranura conserva el nombre que le puso el jugador.
        const label = slot === currentSlot ? saves.read(slot)?.label : undefined;
        const { label: _drop, ...data } = session.save();
        const finalData = label ? { ...data, label } : data;
        if (saveBackup) {
            saves.backupAndWrite(slot, finalData);
        } else {
            saves.write(slot, finalData);
        }
        currentSlot = slot;
        if (!quiet) toast(`Guardado en la ranura ${slot + 1}`, 'info');
    }

    /** Un único punto de salida para proteger la partida ante cierres, recargas y HMR. */
    function flushAutosave(): void {
        if (session && screen === 'game' && currentSlot !== null) saveTo(currentSlot, true);
    }

    // ─── ENSAYO-01 ────────────────────────────────────────────────────────────

    /** El ensayo en curso y la partida que espera fuera, tal como estaba al entrar. */
    let rehearsing: { current: Rehearsal; save: SaveData; slot: number | null; test: boolean } | null = null;
    let testSession = false;

    function startRehearsal(r: Rehearsal): void {
        if (!session || !opts.rehearsal) return;
        if (!rehearsing) {
            flushAutosave();
            rehearsing = { current: r, save: session.save(), slot: currentSlot, test: testSession };
        }
        rehearsing.current = r;
        currentSlot = null;
        closeModals();
        opts.rehearsal.stage(r);
        // Siempre desde la partida de antes: repetir no arrastra pociones gastadas ni Pulso perdido.
        setSession(factory.load(structuredClone(rehearsing.save), seed()), rehearsing.test);
        gameLayer.appendChild(rehearsalBar(r, rehearsalActions));
    }

    function endRehearsal(): void {
        const was = rehearsing;
        if (!was) return;
        dropRehearsal();
        closeModals();
        setSession(factory.load(was.save, seed()), was.test);
        currentSlot = was.slot;
    }

    /** Olvida el ensayo sin volver a la partida: se carga otra o se sale al título. */
    function dropRehearsal(): void {
        rehearsing = null;
        opts.rehearsal?.stage(null);
    }

    const rehearsalActions = {
        again: (): void => {
            if (rehearsing) startRehearsal(rehearsing.current);
        },
        other: (): void => openRehearsal(),
        leave: endRehearsal,
    };

    function openRehearsal(): void {
        const src = opts.rehearsal;
        const p = session?.player();
        if (!src || !p) return;
        if (!rehearsing && p.spectral?.active) {
            toast('Como espectro no puedes ensayar: busca antes a un Alzador.', 'warn');
            return;
        }
        pushModal(rehearsalModal(src, p.level, { start: startRehearsal, back: popModal }), 'overlay');
    }

    /** `test`: partida de prueba (UI-PUL-03): disposición por defecto para esta pantalla y sin guardarla. */
    function setSession(s: GameSessionApi, test = false): void {
        testSession = test;
        hudPanelIcons.disconnect();
        for (const panel of panels()) panel.close();
        windows.useScratch(test);
        hudLayout.profiles.useScratch(test);
        unsubscribe?.();
        session = s;
        wasSpectral = s.player().spectral?.active === true;
        unsubscribe = s.on(onSessionEvent);
        ctx.trade = new ConfirmGate();
        clear(gameLayer);
        gameLayer.appendChild(sysMenu);
        hud = new GameHud(ctx, (a) => handleAction(a));
        hud.markAccessRow(accessState.activeRow());
        inventory = new InventoryPanel(
            ctx,
            () => togglePanel('inventory', false),
            false,
            () => togglePanel('character'),
        );
        tradeInventory = new InventoryPanel(ctx, () => tradeInventory?.close(), true);
        bank = new BankPanel(ctx, () => bank?.close());
        character = new CharacterPanel(ctx, () => togglePanel('character', false));
        spellbook = new SpellbookPanel(ctx, () => togglePanel('spellbook', false));
        shop = new ShopPanel(ctx, () => {
            shop?.close();
            tradeInventory?.close();
            inventory?.invalidate();
        });
        journal = new JournalPanel(ctx, () => togglePanel('journal', false));
        compendium = opts.compendium
            ? new CompendiumPanel(
                  ctx,
                  () => togglePanel('compendium', false),
                  opts.compendium,
                  opts.compendiumPreview3d,
              )
            : null;
        professions = opts.professions
            ? new ProfessionsPanel(ctx, () => togglePanel('professions', false), opts.professions)
            : null;
        dialogue = new DialogueWindow(ctx);
        tracker = new QuestTracker(ctx, () => togglePanel('journal', true));
        equipHintCard = new EquipHintCard(ctx, () => togglePanel('inventory', true));
        spellHintCard = new SpellHintCard(ctx);
        storyScene = new StoryScenePanel(ctx);
        worldInfo = new WorldInfo();
        combatBar = new CombatBar(ctx);
        bossBar = new BossBar(ctx);
        goalsBar = new FightGoals();
        castBar = new CastBar();
        spoils = new SpoilsPanel(ctx);
        const bar = combatBar;
        bar.ctxRestore = () => hudLayout.refresh('combat-bar');
        minimap = new Minimap(mapState, storage, () => togglePanel('map', true), keys.label('map'));
        minimap.tip = tooltip;
        minimap.onWalk = (button, at) => minimapWalk?.(button, at);
        worldMap = new WorldMap(ctx, mapState, storage, () => togglePanel('map', false));
        dungeonMap = new DungeonFloorMap(ctx, mapState, storage, () => dungeonMap?.close());
        trackerShown = false;
        chat = new ChatBox(chatDef, () => session?.player().name ?? '', gameLayer, emoteHandler ?? undefined);
        gameLayer.append(
            chat.el,
            hud.el,
            worldInfo.el,
            bossBar.el,
            castBar.el,
            combatBar.el,
            goalsBar.el,
            tracker.el,
            equipHintCard.el,
            spellHintCard.el,
            storyScene.el,
            minimap.el,
            character.el,
            spellbook.el,
            journal.el,
            ...(compendium ? [compendium.el] : []),
            ...(professions ? [professions.el] : []),
            shop.el,
            inventory.el,
            tradeInventory.el,
            bank.el,
            worldMap.el,
            // El mapa del piso de la cripta (tecla M) se creaba pero no entraba en la pantalla.
            dungeonMap.el,
            dialogue.el,
            spoils.el,
        );
        for (const panel of [inventory, tradeInventory, character, spellbook, journal, worldMap, dungeonMap, compendium, professions]) {
            if (panel) hudPanelIcons.observe(panel.el, { attributes: true, attributeFilter: ['hidden'] });
        }
        syncHudPanelIcons();
        mapState.setCharacter(s.player().name);
        showScreen('game');
        attachHud();
        if (s.spoils?.()) spoils.show();
        for (const fn of sessionFns) fn(s);
    }

    function quitToTitle(): void {
        hudPanelIcons.disconnect();
        flushAutosave();
        dropRehearsal();
        for (const panel of panels()) panel.close();
        closeModals();
        unsubscribe?.();
        unsubscribe = null;
        session = null;
        hud = inventory = character = spellbook = shop = journal = compendium = professions = chat = null;
        tradeInventory = null;
        bank = null;
        dialogue = null;
        tracker = null;
        storyScene?.dispose();
        storyScene = null;
        equipHintCard = null;
        spellHintCard = null;
        worldInfo = null;
        combatBar = null;
        bossBar = null;
        goalsBar = null;
        castBar = null;
        spoils = null;
        hudLayout.setEditing(false);
        mapState.flush();
        minimap = null;
        worldMap = null;
        dungeonMap = null;
        clear(gameLayer);
        showScreen('title');
    }

    function onSessionEvent(e: SessionEvent): void {
        for (const p of panels()) p.invalidate();
        const s = session!;
        // Inventario, equipo, banco, características, misiones, hechizos y demás
        // cambios persistentes emiten `changed`: se escriben en la ranura al instante.
        if (e.type === 'changed') flushAutosave();
        switch (e.type) {
            case 'levelUp':
                showBanner(
                    'nivel',
                    trf('¡Nivel {level}!', { level: e.level }),
                    trf('+{pts} puntos · +{hp} vida · +{briznas} Briznas ({key})', {
                        pts: s.content.progression.statPointsPerLevel,
                        hp: s.content.progression.healthPerLevel,
                        briznas: s.content.progression.inventoryWeightPerLevel,
                        key: keys.label('character'),
                    }),
                    BANNER_PRIORITY.levelUp, // UI-16: prioridad más alta
                );
                if (currentSlot !== null) {
                    saveTo(currentSlot, true);
                }
                break;
            case 'loot': {
                const def = s.content.items[e.itemId];
                toast(
                    `+ ${def?.name ?? e.itemId}${e.quantity > 1 ? ` ×${e.quantity}` : ''}`,
                    'loot',
                    def ? RARITY_COLOR[def.rarity] : undefined,
                );
                break;
            }
            case 'gold':
                toast(`+ ${coins(e.amount)}`, 'gold');
                break;
            case 'learned':
                toast(`Hechizo aprendido: ${s.content.spells[e.spellId]?.name ?? e.spellId}`, 'level');
                break;
            case 'rankUp': {
                // Un solo hechizo sube de rango (p. ej. al leer un pergamino).
                const spell = s.content.spells[e.spellId];
                const name = spell?.name ?? e.spellId;
                showBanner('rango', name, `sube a rango ${e.rank}`, BANNER_PRIORITY.rankUp);
                toast(`${name} sube a rango ${e.rank}`, 'level');
                break;
            }
            case 'rankUpBatch': {
                // Varios hechizos suben de rango al mismo tiempo (al subir de nivel).
                // Un solo aviso agrupado arriba, máximo 4 líneas y «+N más».
                const maxShow = 4;
                const lines = e.items.slice(0, maxShow).map((item) => {
                    const name = s.content.spells[item.spellId]?.name ?? item.spellId;
                    return `${name} → rango ${item.rank}`;
                });
                if (e.items.length > maxShow) lines.push(`+${e.items.length - maxShow} más`);
                showBanner('rango', 'Rangos actualizados', lines.join(' · '), BANNER_PRIORITY.rankUpBatch);
                // En el chat, un mensaje por hechizo.
                for (const item of e.items) {
                    const name = s.content.spells[item.spellId]?.name ?? item.spellId;
                    toast(`${name} sube a rango ${item.rank}`, 'level');
                }
                break;
            }
            case 'message':
                toast(e.text, 'info');
                chat?.system(e.text);
                break;
            case 'guardianDefeated': {
                // DUN-07: aviso de piso superado.
                const floorNum = e.floor + 1;
                showBanner('hazana', `¡Piso ${floorNum} superado!`, 'Guardián derrotado · cofre de recompensa', BANNER_PRIORITY.guardianDefeated);
                chat?.system(`¡Piso ${floorNum} superado!`);
                break;
            }
            case 'strokes': {
                // En un ensayo no se gana ni se pierde nada: ni se anuncia.
                if (rehearsing) break;
                const text = strokeNews(e, s.strokes?.().next ?? 0);
                toast(text, e.why === 'lost' || e.why === 'low' ? 'warn' : 'level');
                chat?.system(text);
                break;
            }
            case 'pulseLow': {
                // MUE-01: aviso de Pulso bajo en el banner y en el chat.
                showBanner('peligro', tr('⚠ Pulso bajo').replace('⚠ ', ''), tr('Si vuelves a caer, te convertirás en fantasma'), BANNER_PRIORITY.pulseLow);
                chat?.system(tr('Si vuelves a caer, te convertirás en fantasma'));
                break;
            }
            case 'dungeonFloorChoice':
                showFloorChoice(e.floor);
                break;
            case 'openMakeover':
                openMakeover(e.uid, e.part);
                break;
            case 'openMerchant':
                // La tienda ocupa la columna izquierda; la mochila se abre al lado para vender.
                dialogue?.close();
                character?.close();
                spellbook?.close();
                journal?.close();
                bank?.close();
                inventory?.close();
                shop?.openFor(e.merchantId);
                tradeInventory?.open();
                break;
            case 'talkNpc': {
                // MUE-02: si murió dentro de la cripta, Berto ofrece antes retomar ese piso.
                if (e.npcId === CRYPT_WARDEN_NPC) {
                    const floor = opts.takeCryptFloor?.() ?? null;
                    if (floor !== null && floor > 0) {
                        showFloorChoice(floor);
                        break;
                    }
                }
                const v = s.talk?.(e.npcId) ?? null;
                if (v) dialogue?.open(v);
                break;
            }
            case 'enterDungeon': {
                dialogue?.close();
                ctx.enterDungeon(e.floor, e.dungeon);
                break;
            }
            case 'zoneEnter': {
                // "Pradera de los lobos · niv. 5–12"; si la franja queda muy por encima, también un aviso.
                showBanner(
                    placeKind(e),
                    e.name,
                    e.safe ? 'zona segura' : levelBand(e.levelMin, e.levelMax),
                    BANNER_PRIORITY.zoneEnter,
                    e.zoneId,
                );
                if (!e.safe && e.levelMin >= s.player().level + zonesJson.dangerLevelGap)
                    dangerFlash(e.name, e.levelMin - s.player().level);
                break;
            }
            case 'questAccepted':
                toast(`Nueva misión: ${s.content.quests?.[e.questId]?.name ?? e.questId}`, 'quest');
                break;
            case 'questProgress':
                toast(
                    e.required > 1
                        ? `${e.text}: ${e.current}/${e.required}`
                        : `${e.text}${e.current >= e.required ? ' ✓' : ''}`,
                    'quest',
                );
                break;
            case 'questReady': {
                const q = s.content.quests?.[e.questId];
                const to = q ? s.content.npcs?.[q.turnIn]?.name : undefined;
                toast(`«${q?.name ?? e.questId}» lista${to ? `: vuelve con ${to}` : ''}`, 'level');
                break;
            }
            case 'questCompleted':
                showBanner('mision', 'Misión cumplida', s.content.quests?.[e.questId]?.name ?? e.questId, BANNER_PRIORITY.questCompleted);
                break;
            case 'questAbandoned':
                toast(`Misión abandonada: ${s.content.quests?.[e.questId]?.name ?? e.questId}`, 'warn');
                break;
            case 'spoils':
                spoils?.show();
                break;
            default:
                break;
        }
        // PN1-10: el chat como registro de misiones, objetos, monedas y hechizos.
        for (const line of sessionChatLines(e, s.content)) chat?.feed(line.category, line.parts);
        if (e.type === 'changed') dialogue?.refresh();
    }

    // ─── Ventanas ─────────────────────────────────────────────────────────────

    function openPause(): void {
        const p = session?.player();
        const info = p
            ? `${p.name} · ${className(p.classId)} · nivel ${p.level}${currentSlot !== null ? ` · ranura ${currentSlot + 1}` : ''}`
            : '';
        pushModal(
            pauseModal(
                {
                    resume: popModal,
                    save: () => openSlots('save'),
                    load: () => openSlots('load'),
                    options: openOptions,
                    ...(opts.rehearsal ? { rehearse: openRehearsal } : {}),
                    ...(opts.devPresets ? { presets: openPresets } : {}),
                    quitToTitle: () =>
                        ctx.confirm({
                            title: 'Salir al título',
                            text: 'La partida se guardará automáticamente antes de salir.',
                            yes: 'Salir',
                            onYes: quitToTitle,
                        }),
                },
                info,
            ),
            'overlay',
        );
    }

    /** Lo que se ve ahora se vuelve a pintar; las ventanas de la partida, al cargarla. */
    function languageChanged(): void {
        document.documentElement.lang = options.language;
        // F07: lo ya construido (paneles, títulos, avisos) cambia de idioma en su sitio.
        retranslate(document.body);
        refreshSysMenuLabels();
        if (screen === 'title') showScreen('title');
        if (screen === 'game') {
            rebuildHud();
            dialogue?.refresh();
        }
        if (modals[modals.length - 1]?.el.querySelector('[data-opt="language"]')) {
            popModal();
            openOptions();
        }
    }

    function openOptions(): void {
        pushModal(
            optionsModal(options, setOptions, {
                back: popModal,
                keybinds: () =>
                    pushModal(
                        keybindsModal(
                            keys,
                            defaultKeys,
                            () => {
                                storage.setItem(KEYS_STORE, JSON.stringify(diffBindings(defaultKeys, keys.bindings)));
                                rebuildHud();
                            },
                            popModal,
                        ),
                        'overlay',
                    ),
                resetWindows: () => {
                    ctx.confirm({
                        title: trf('Restablecer posiciones'),
                        text: trf(
                            '¿Volver a colocar todos los elementos del HUD en su posición por defecto para esta pantalla? Se perderá la disposición actual.',
                        ),
                        yes: trf('Restablecer'),
                        onYes: () => {
                            windows.reset();
                            hudLayout.profiles.resetActive();
                            hudLayout.apply();
                            toast(trf('Ventanas en su sitio de siempre'));
                        },
                    });
                },
                keyLabel: (a) => keys.label(a),
                measurePc: () => {
                    if (screen !== 'game') {
                        toast('Se mide durante la partida', 'warn');
                        return;
                    }
                    closeModals();
                    window.dispatchEvent(new Event(PC_PROBE_EVENT));
                },
                editHud: () => {
                    if (screen !== 'game') {
                        toast('El HUD se edita durante la partida', 'warn');
                        return;
                    }
                    closeModals();
                    hudLayout.setEditing(true);
                },
                development: Boolean(opts.devPresets),
            }),
            'overlay',
        );
    }

    /** Cambia las opciones: se guardan, se aplican a la interfaz y se avisan a `main.ts` y al audio. */
    function setOptions(o: GameOptions): void {
        options = o;
        saveOptions(storage, o);
        applyLook(o);
        for (const fn of optionFns) fn(o);
        if (setLanguage(o.language)) languageChanged();
    }

    // MARCOS-01: el estilo de los marcos se cambia en Opciones › Desarrollo y se ve al momento.
    function applyFrame(): void {
        const v = devVisual();
        const { uiFrame } = v;
        document.documentElement.dataset['decor'] = uiFrame;
        document.documentElement.classList.toggle('relieve', isRelief(uiFrame));
        applyUiTexture(v);
    }
    onDevVisual(applyFrame);

    /** Tema, letra, escalas, opacidad, animaciones, tooltips, ventanas bloqueadas y pantalla completa. */
    function applyLook(o: GameOptions): void {
        const html = document.documentElement;
        const uiScale = uiScaleOf(o);
        const bounds = uiViewportBounds(window.innerWidth, window.innerHeight, uiScale);
        html.dataset['theme'] = o.theme;
        html.dataset['menuStyle'] = o.menuStyle;
        html.dataset['loadingStyle'] = o.loadingStyle;
        html.dataset['loadingMotion'] = o.loadingMotion;
        applyFrame();
        html.dataset['font'] = o.font;
        html.style.setProperty('--ui-scale', String(uiScale));
        // Los overlays ocupan el viewport sin escalar; sus contenidos sí escalan,
        // pero nunca pueden medir más que el área visible equivalente.
        html.style.setProperty('--ui-max-width', `${bounds.width}px`);
        html.style.setProperty('--ui-max-height', `${bounds.height}px`);
        html.style.setProperty('--hotbar-icon-scale', String(o.hotbarIconScale));
        html.style.setProperty('--bag-icon-scale', String(o.bagIconScale));
        html.style.setProperty('--window-opacity', String(o.windowOpacity));
        html.style.setProperty('--combat-log-size', `${o.combatLogSize}px`);
        html.classList.toggle('no-ui-anim', !o.uiAnimations);
        tooltip.delay = o.tooltipDelay;
        windows.locked = o.lockWindows;
        hudLayout.lockChanged(o.lockWindows);
        windows.refresh();
        document.body.classList.toggle('windows-locked', o.lockWindows);
        applyFullscreen(o.fullscreen);
        applyWindowSize(o.windowSize);
    }

    /** Tamaño de la ventana de escritorio; en el navegador no hay puente y no hace nada. */
    function applyWindowSize(id: WindowSizeId): void {
        if (id === appliedWindowSize) return;
        appliedWindowSize = id;
        const [w, h] = id.split('x').map(Number) as [number, number];
        (
            window as unknown as { frankmanDesktop?: { setWindowSize(w: number, h: number): void } }
        ).frankmanDesktop?.setWindowSize(w, h);
    }

    /** Escala en uso: la automática sale del tamaño real de la pantalla. */
    function uiScaleOf(o: GameOptions): number {
        return o.uiScaleAuto
            ? autoUiScale(window.innerWidth, window.innerHeight, window.devicePixelRatio, mapState.def.autoScale)
            : o.uiScale;
    }

    /** Los elementos del HUD que se mueven en «Editar interfaz», en su sitio del perfil activo. */
    function attachHud(): void {
        const bar = hud?.el.querySelector<HTMLElement>('.hud-actionbar');
        if (bar) hudLayout.attach(bar, 'hud-bar');
        if (hud) hudLayout.bindBar(hud.el);
        if (worldInfo) hudLayout.attach(worldInfo.el, 'world-info');
        if (combatBar) {
            hudLayout.attach(combatBar.el, 'combat-bar');
            hudLayout.attachHandle(combatBar.el, combatBar.grip);
        }
        if (tracker) hudLayout.attach(tracker.el, 'quest-tracker');
        if (chat) hudLayout.attach(chat.el, 'chat');
        attachPet();
        if (minimap) {
            hudLayout.attach(minimap.el, 'minimap');
            // El minimapa también se arrastra por su cabecera fuera del modo edición.
            hudLayout.attachHandle(minimap.el, minimap.dragHandle);
            hudLayout.setMinimap(minimap);
        }
        // El registro de combate es del HUD de `main.ts` (#hud), fuera de los menús, y
        // reescribe su texto: se mueve una envoltura que lo contiene.
        const log = document.querySelector<HTMLElement>('#hud .hud-log');
        if (log) {
            let wrap = log.parentElement;
            if (!wrap?.classList.contains('hud-log-wrap')) {
                wrap = h('div.hud-log-wrap');
                log.replaceWith(wrap);
                wrap.appendChild(log);
            }
            hudLayout.attach(wrap, 'combat-log');
        }
    }

    /**
     * PN1-15 (creador, 2026-12-15): la ventanita de la mascota no se podía mover. Nace dentro de la
     * franja de encima de la barra, que encoge al sacarla de su sitio y la arrastraba consigo: se
     * pasa a la capa del HUD, como las secciones sueltas de la barra, y se coloca por su ancla.
     */
    function attachPet(): void {
        const pet = hud?.el.querySelector<HTMLElement>('.hud-pet');
        if (!hud || !pet) return;
        if (pet.parentElement !== hud.el) hud.el.appendChild(pet);
        hudLayout.attach(pet, 'hud-pet');
    }

    function applyFullscreen(on: boolean): void {
        const isOn = Boolean(document.fullscreenElement);
        if (on && !isOn) {
            void document.documentElement.requestFullscreen?.().catch((e: unknown) => {
                console.warn('[menus] requestFullscreen falló', e);
                // Fallback: fullscreen nativo de Electron si el DOM no puede.
                const desktop = (window as unknown as { frankmanDesktop?: { setFullScreen(on: boolean): void } })
                    .frankmanDesktop;
                desktop?.setFullScreen(true);
            });
        } else if (!on && isOn) {
            void document.exitFullscreen?.().catch((e: unknown) => { console.warn('[menus] exitFullscreen falló', e); });
        }
    }

    /** Rehace el HUD (etiquetas de teclas) y repinta los paneles. */
    function rebuildHud(): void {
        if (!hud || !session) return;
        const old = hud.el;
        hud = new GameHud(ctx, (a) => handleAction(a));
        hud.markAccessRow(accessState.activeRow());
        old.replaceWith(hud.el);
        syncHudPanelIcons();
        syncSystemModal(modals.at(-1)?.el);
        const bar = hud.el.querySelector<HTMLElement>('.hud-actionbar');
        if (bar) hudLayout.attach(bar, 'hud-bar');
        hudLayout.bindBar(hud.el);
        // PN1-15: la mascota vive dentro del HUD rehecho; sin esto perdía su sitio y su asa.
        attachPet();
        for (const p of panels()) p.invalidate();
    }

    function openSlots(mode: 'save' | 'load'): void {
        const rebuild = (): void => {
            popModal();
            openSlots(mode);
        };
        const slots = saves.list();
        const unreadableSlots = mode === 'load' ? saves.unreadableSlots() : [];
        pushModal(
            slotsModal(mode, slots, currentSlot, className, {
                pick: (slot) => {
                    if (mode === 'load') {
                        const go = (): void => loadSlot(slot);
                        if (session)
                            ctx.confirm({
                                title: 'Cargar partida',
                                text: 'La partida actual se guardará automáticamente antes de cargar otra.',
                                yes: 'Cargar',
                                onYes: go,
                            });
                        else go();
                        return;
                    }
                    const occupied = saves.read(slot) !== null;
                    const go = (): void => {
                        saveTo(slot);
                        rebuild();
                    };
                    if (occupied && slot !== currentSlot)
                        ctx.confirm({
                            title: 'Sobrescribir',
                            text: `La ranura ${slot + 1} ya tiene una partida. ¿Sobrescribirla?`,
                            yes: 'Sobrescribir',
                            onYes: go,
                        });
                    else go();
                },
                remove: (slot) =>
                    ctx.confirm({
                        title: 'Borrar guardado',
                        text: `¿Borrar la ranura ${slot + 1}? No se puede deshacer.`,
                        yes: 'Borrar',
                        onYes: () => {
                            saves.remove(slot);
                            if (slot === currentSlot) currentSlot = null;
                            rebuild();
                            if (!session) showScreen('title');
                        },
                    }),
                rename: (slot, label) => {
                    saves.rename(slot, label);
                    rebuild();
                    if (!session) showScreen('title');
                },
                back: popModal,
            }, unreadableSlots),
        );
    }

    /** Partidas de prueba: un clic carga (no ocupa ranura hasta que se guarde a mano). */
    function openPresets(): void {
        const dev = opts.devPresets;
        if (!dev) return;
        pushModal(
            presetsModal(dev.groups, className, {
                sex: options.devPresetSex,
                setSex: (sex) => setOptions({ ...options, devPresetSex: sex }),
                pick: (id) => {
                    const go = (): void => {
                        flushAutosave();
                        const p = content.progression;
                        const data = dev.build(
                            id,
                            devProgressionGains(options, {
                                statPointsPerLevel: p.statPointsPerLevel,
                                healthPerLevel: p.healthPerLevel,
                                inventoryWeightPerLevel: p.inventoryWeightPerLevel,
                            }),
                        );
                        if (!data) {
                            toast('Esa partida de prueba no se puede montar con el contenido actual', 'warn');
                            return;
                        }
                        data.sex = options.devPresetSex;
                        closeModals();
                        dropRehearsal();
                        setSession(factory.load(data, seed()), true);
                        currentSlot = saves.firstEmpty();
                        if (currentSlot !== null) {
                            saveTo(currentSlot, true);
                            // UI-PUL-03: la ranura conserva «Prueba · …» para reconocerla al cargarla y al limpiar.
                            if (data.label) saves.rename(currentSlot, data.label);
                        }
                        toast(
                            currentSlot !== null
                                ? `${data.label ?? data.name}: autoguardada en la ranura ${currentSlot + 1}`
                                : `${data.label ?? data.name}: las ${SLOT_COUNT} ranuras están ocupadas`,
                            currentSlot !== null ? 'info' : 'warn',
                        );
                    };
                    if (session)
                        ctx.confirm({
                            title: 'Partida de prueba',
                            text: 'La partida actual se guardará automáticamente antes de cargar la prueba.',
                            yes: 'Cargar',
                            onYes: go,
                        });
                    else go();
                },
                back: popModal,
            }),
        );
    }

    function togglePanel(
        which: 'inventory' | 'character' | 'spellbook' | 'journal' | 'compendium' | 'professions' | 'map',
        force?: boolean,
    ): void {
        const activeInventory = shop?.isOpen ? tradeInventory : inventory;
        const p = { inventory: activeInventory, character, spellbook, journal, compendium, professions, map: worldMap }[
            which
        ];
        if (!p) return;
        const open = force ?? !p.isOpen;
        if (open) {
            // Cualquier ventana se abre con las demás abiertas, también con el banco o una tienda (F04).
            // Solo la mochila tiene dos formas: la de la tienda (vender) y la normal.
            if (which === 'inventory') {
                if (shop?.isOpen) inventory?.close();
                else tradeInventory?.close();
            }
            p.open();
        } else p.close();
    }

    // ─── Arrastrar y soltar ───────────────────────────────────────────────────

    function handleDrop(src: DragSource, dst: DropTarget): void {
        if (!session) return;
        const s = session;
        const cmd = resolveDrop(src, dst, (uid) => {
            const it = [...s.inventory().slots, ...Object.values(s.equipment())].find((x) => x?.uid === uid);
            return it ? (s.content.items[it.itemId] ?? null) : null;
        });
        if (cmd.op === 'sell') {
            sellFlow(cmd.uid);
            return;
        }
        if (cmd.op === 'drop') {
            const it = s.inventory().slots.find((x) => x?.uid === cmd.uid);
            const def = it ? s.content.items[it.itemId] : undefined;
            if (!it || !def) return;
            ctx.confirm({
                title: 'Tirar objeto',
                text: `¿Tirar ${def.name}${it.quantity > 1 ? ` (tienes ${it.quantity})` : ''}? Se pierde.`,
                yes: 'Tirar',
                input: it.quantity > 1 ? { min: 1, max: it.quantity, value: it.quantity } : undefined,
                onYes: (n) => report(s.dropItem(it.uid, n)),
            });
            return;
        }
        const done = applyDrop(s, cmd);
        report(done);
        if (done.ok && cmd.op === 'pinLoadout' && cmd.index !== null) hud?.openItemBar();
        for (const p of panels()) p.invalidate();
    }

    function report(r: { ok: boolean; reason?: string }): void {
        if (!r.ok && r.reason) toast(r.reason, 'warn');
    }

    // ─── Teclado ──────────────────────────────────────────────────────────────

    function handleAction(a: Action, code?: string): void {
        // Pantalla completa, trayectoria y cuadrícula valen en cualquier pantalla.
        if (a === 'fullscreen') return setOptions({ ...options, fullscreen: !options.fullscreen });
        if (a === 'togglePath' || a === 'toggleGrid') {
            const key = a === 'togglePath' ? 'showPath' : 'showGrid';
            setOptions({ ...options, [key]: !options[key] });
            toast(`${a === 'togglePath' ? 'Trayectoria' : 'Cuadrícula'}: ${options[key] ? 'visible' : 'oculta'}`);
            return;
        }
        if (modals.length) {
            // Esc cierra el diálogo de delante; la tecla del menú también cierra el menú si es lo de delante.
            const top = modals[modals.length - 1]!;
            if ((a === 'closeWindow' || (a === 'pause' && top.el.classList.contains('pause-modal'))) && top.dismissible)
                popModal();
            return;
        }
        if (screen === 'creation') {
            if (a === 'pause' || a === 'closeWindow') showScreen('title');
            return;
        }
        if (screen !== 'game' || !session) return;
        if (a === 'editHud') return hudLayout.toggle();
        if (a === 'closeWindow' && hudLayout.editing) return hudLayout.setEditing(false);
        // DUN-06: dentro de la cripta, la tecla M abre el mapa del piso.
        if (a === 'map') {
            if (mapState.frame?.inside && mapState.frame?.dungeonFeatures) {
                if (dungeonMap?.isOpen) dungeonMap.close();
                else dungeonMap?.open();
                return;
            }
            return togglePanel('map');
        }
        // U06: Esc cierra solo la ventana de delante (la conversación primero); U05: el menú va aparte.
        if (a === 'closeWindow') {
            if (dialogue?.npcId) return dialogue.close();
            const open = panels().filter((p) => p.isOpen);
            const front = open.sort(
                (x, y) => (Number(getComputedStyle(y.el).zIndex) || 0) - (Number(getComputedStyle(x.el).zIndex) || 0),
            )[0];
            front?.close();
            return;
        }
        if (a === 'pause') return openPause();
        if (
            a === 'inventory' ||
            a === 'character' ||
            a === 'spellbook' ||
            a === 'journal' ||
            a === 'compendium' ||
            a === 'professions'
        )
            return togglePanel(a);
        if (a === 'chat') return chat?.focus();
        const hot = hotbarIndex(a);
        // Con una conversación abierta, 1–6 y las teclas numéricas eligen opción en vez de lanzar/usar.
        if (hot !== null && dialogue?.npcId) return dialogue.choose(hot);
        // HZ-UX-01: en páginas o capa, Q…P van a la fila activa.
        if (hot !== null) hud?.cast(code ? accessState.press(hot, code) : hot);
        const item = itemBarIndex(a);
        if (item !== null && dialogue?.npcId) return dialogue.choose(item);
        if (item !== null) hud?.useItemSlot(item);
        if (a === 'potionHealth') hud?.quickUse('health');
        if (a === 'potionResource') hud?.quickUse('resource');
        if (!UI_ACTIONS.has(a)) for (const fn of actionFns) fn(a);
    }

    window.addEventListener('pagehide', flushAutosave);
    window.addEventListener('beforeunload', flushAutosave);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushAutosave();
    });
    // Vite puede sustituir el módulo sin disparar pagehide durante el desarrollo.
    import.meta.hot?.dispose(flushAutosave);

    window.addEventListener('keydown', (e) => {
        const t = e.target as HTMLElement | null;
        if (e.code === 'Tab' && (screen !== 'game' || !(t instanceof HTMLCanvasElement))) return;
        if (t instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
        if (
            t &&
            (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') &&
            (t as HTMLInputElement).type !== 'range' &&
            (t as HTMLInputElement).type !== 'checkbox'
        )
            return;
        // Vuelo: WASD, Espacio y los hechizos los toma `main.ts` (no lanzan nada).
        if (hooks.keyFilter?.(e.code)) {
            e.preventDefault();
            return;
        }
        // BAR-02: con la tecla de filas mantenida, Z…- lanzan la fila 5 y los números 1–5 cambian de conjunto.
        const five = screen === 'game' ? accessState.thirdRowSlot(e.code) : null;
        const kit = screen === 'game' && accessState.rowsHeld ? /^Digit([1-5])$/.exec(e.code) : null;
        if (kit && session?.useLoadout && !dialogue?.npcId) {
            e.preventDefault();
            if (e.repeat || modalPolicy(screen, modals.map((m) => m.mode)).keyboardCaptured) return;
            const r = session.useLoadout(Number(kit[1]) - 1);
            if (!r.ok) toast(r.reason, 'warn');
            return;
        }
        const a = five !== null ? (`hotbar${five + 1}` as Action) : keys.action(e.code);
        if (!a) return;
        e.preventDefault();
        if (e.repeat) return;
        handleAction(a, e.code);
    });
    installSpellAccess({
        playing: () => screen === 'game' && session !== null && !modalPolicy(screen, modals.map((m) => m.mode)).keyboardCaptured,
        hotbar: () => session?.spellbook().hotbar ?? [],
        hasKey: (i) => keys.label(`hotbar${i + 1}` as Action) !== '',
        icon: (i) => hud?.slotIcon(i) ?? '',
        name: (i) => {
            const id = session?.spellbook().hotbar[i];
            return (id && session?.content.spells[id]?.name) || '';
        },
        cast: (i) => hud?.cast(i),
        markRow: (r) => hud?.markAccessRow(r),
    });

    // Salir de pantalla completa con Esc (o desde el sistema) actualiza la opción.
    document.addEventListener('fullscreenchange', () => {
        const on = Boolean(document.fullscreenElement);
        if (on !== options.fullscreen) setOptions({ ...options, fullscreen: on });
    });
    // En pantalla completa DOM, Esc no debe salir: el juego lo usa para abrir/cerrar el menú.
    window.addEventListener(
        'keydown',
        (e) => {
            if (e.code === 'Escape' && document.fullscreenElement) {
                e.preventDefault();
            }
        },
        true,
    );
    // Sin un gesto del jugador no se puede entrar en pantalla completa al arrancar:
    // se reintenta con el primer clic o tecla.
    const retryFullscreen = (): void => {
        window.removeEventListener('pointerdown', retryFullscreen, true);
        window.removeEventListener('keydown', retryFullscreen, true);
        applyFullscreen(options.fullscreen);
    };
    window.addEventListener('pointerdown', retryFullscreen, true);
    window.addEventListener('keydown', retryFullscreen, true);

    showScreen('title');

    return {
        get keyFilter() {
            return hooks.keyFilter;
        },
        set keyFilter(fn) {
            hooks.keyFilter = fn;
        },
        get session() {
            return session;
        },
        get screen() {
            return screen;
        },
        get blocksGame() {
            const p = modalPolicy(
                screen,
                modals.map((m) => m.mode),
            );
            return p.simulationPaused || p.pointerCaptured;
        },
        get simulationPaused() {
            return modalPolicy(
                screen,
                modals.map((m) => m.mode),
            ).simulationPaused;
        },
        get keyboardCaptured() {
            return modalPolicy(
                screen,
                modals.map((m) => m.mode),
            ).keyboardCaptured;
        },
        get pointerCaptured() {
            return modalPolicy(
                screen,
                modals.map((m) => m.mode),
            ).pointerCaptured;
        },
        get options() {
            return options;
        },
        keys,
        /** JL-149: acceso de QA al HudLayout para cerrar edición y resetear posiciones. */
        get hudLayout() {
            return hudLayout;
        },
        flushAutosave,
        openRehearsal,
        frame(dt: number) {
            if (!session || screen !== 'game') return;
            sinceAutosave += dt;
            if (sinceAutosave >= autosaveSeconds) {
                sinceAutosave = 0;
                if (currentSlot !== null) {
                    saveTo(currentSlot, true);
                }
            }
            chat?.frame(dt);
            const spectral = session.player().spectral?.active === true;
            if (wasSpectral && !spectral && session.spoils?.()) spoils?.show();
            wasSpectral = spectral;
            const paused = modalPolicy(
                screen,
                modals.map((m) => m.mode),
            ).simulationPaused;
            if (!paused) (session as Partial<{ tick(dt: number): void }>).tick?.(dt);
            hud?.update(dt);
            spoils?.update(dt, !paused);
            lastDt = dt;
            minimap?.update(dt);
            worldMap?.update(dt);
            dungeonMap?.update(dt);
            if (tracker) {
                tracker.update();
                // Al aparecer, a su sitio del perfil.
                if (!tracker.el.hidden && !trackerShown) hudLayout.refresh('quest-tracker');
                trackerShown = !tracker.el.hidden;
                // La mochila ocupa la columna derecha: el seguimiento se aparta.
                tracker.el.classList.toggle(
                    'behind',
                    (inventory?.isOpen ?? false) || (tradeInventory?.isOpen ?? false),
                );
            }
            const mapOpen = (): boolean => (worldMap?.isOpen ?? false) || (dungeonMap?.isOpen ?? false);
            // RUMBO-01: naufragio al empezar y marca de la orilla.
            storyScene?.update();
            if (equipHintCard && inventory) {
                // EQUIPO-AVISO: tarjeta y pieza que brilla en la mochila.
                equipHintCard.update(inventory.isOpen);
                // Con un diálogo, una escena o el mapa grande abiertos, la tarjeta se aparta: no los tapa.
                // En combate también: ahí abajo se dibujan las zonas de los hechizos.
                equipHintCard.el.classList.toggle(
                    'behind',
                    inCombat || mapOpen() || (dialogue !== null && !dialogue.el.hidden) || (storyScene?.isOpen ?? false),
                );
                const uid = equipHintCard.uid;
                for (const el of inventory.el.querySelectorAll<HTMLElement>('.equip-hint-target'))
                    if (el.dataset['uid'] !== uid) el.classList.remove('equip-hint-target');
                if (uid && inventory.isOpen)
                    inventory.el.querySelector<HTMLElement>(`.cell[data-uid="${CSS.escape(uid)}"]`)?.classList.add('equip-hint-target');
            }
            if (spellHintCard) {
                // HECHIZO-AVISO: primer hechizo de la barra; se aparta como la de equipo.
                spellHintCard.update();
                spellHintCard.el.classList.toggle(
                    'behind',
                    mapOpen() ||
                        (dialogue !== null && !dialogue.el.hidden) ||
                        (storyScene?.isOpen ?? false) ||
                        (inventory?.isOpen ?? false),
                );
            }
            for (const p of panels()) p.flush();
            spoils?.flush();
        },
        onAction: (fn) => void actionFns.push(fn),
        onOptions: (fn) => {
            optionFns.push(fn);
            fn(options);
        },
        onUiSound: (fn) => subscribeUiSound(fn),
        onSession: (fn) => void sessionFns.push(fn),
        get merchantOpen() {
            return shop?.merchantId ?? null;
        },
        toast: (text, tone) => toast(text, tone),
        chatFeed: (channel, parts) => chat?.feed(channel, parts),
        onMinimapWalk: (fn) => {
            minimapWalk = fn;
        },
        onEmote: (fn) => {
            // F27-INT: guardar el callback para pasarlo al crear/recrear ChatBox.
            emoteHandler = fn;
        },
        hoverFoe(id, at, x, y) {
            tooltip.hover(at, id === null ? null : () => ctx.foeTip?.(id) ?? null, id, x, y);
        },
        setWorld(info, list, boss, goals) {
            worldInfo?.update(info);
            combatBar?.update(list.filter((c) => !c.boss));
            inCombat = inCombatFrom(list);
            bossBar?.update(boss ?? null);
            goalsBar?.update(goals ?? []);
        },
        setCast(c) {
            castBar?.update(c);
        },
        setMapWorld(w) {
            mapState.setWorld(w);
        },
        setMap(f) {
            mapState.update(f, lastDt);
            // JL-103: actualizar la etiqueta del modo de cámara en el minimapa.
            const label =
                options.showCameraModeLabel && f.cameraMode
                    ? (CAMERA_MODE_SHORT[f.cameraMode as keyof typeof CAMERA_MODE_SHORT] ?? null)
                    : null;
            minimap?.setCameraModeLabel(label, options.showCameraModeLabel);
        },
        showDeath(where, onRespawn, energy, ctx, attempt) {
            closeModals();
            if (rehearsing) {
                pushModal(rehearsalDefeat(attempt ? attemptBlock(attempt) : null, rehearsalActions), 'blocking', false);
                return;
            }
            const pulse = session?.player().energy;
            const spectral = session?.player().spectral?.active === true;
            const playerLevel = session?.player().level;
            // UI-16: contexto adicional en la pantalla de muerte.
            const contextText = deathContextText(ctx, playerLevel);
            const deathTitle = (spectral ? tr('Has muerto') : tr('Has caído')) + contextText;
            const deathMessage = spectral
                ? tr(
                      'Tu Pulso llegó a 0. Continuarás como fantasma junto a tu Piedra Pintada. Hasta llegar a un Alzador no puedes combatir, hablar con nadie ni usar casi nada.',
                  )
                : tr('Vuelves a la última Piedra Pintada que tocaste. Si tu Pulso llega a 0, morirás definitivamente.');
            pushModal(
                modal(
                    deathTitle,
                    'death-modal',
                    undefined,
                    attempt ? attemptBlock(attempt) : null,
                    h('p.death-text', {
                        text: deathMessage,
                    }),
                    energy
                        ? h(
                              'div.energy-death',
                              null,
                              h('b', { text: pulseText(pulse?.name ?? 'Energía', energy.value, energy.max) }),
                              h('p', {
                                  text: trf('Esta caída te costó {lost} puntos de Pulso.', {
                                      lost: Math.round(energy.lost),
                                  }),
                              }),
                          )
                        : null,
                    h(
                        'div.row-end',
                        null,
                        button(
                            spectral ? tr('Continuar como espectro') : trf('Reaparecer en {where}', { where: tr(where) }),
                            () => {
                                popModal();
                                onRespawn();
                            },
                            'primary',
                        ),
                    ),
                ),
                'blocking',
                false,
            );
        },
        pickStone(list, onPick, saveHome, devAll) {
            const label = (z: (typeof list)[number]): string =>
                `${z.name}${z.current ? ' (aquí)' : ''}${z.home ? ' · regreso' : ''}`;
            const rows = list.map((z) =>
                button(
                    label(z),
                    () => {
                        popModal();
                        onPick(z.id);
                    },
                    z.current ? 'small' : 'small primary',
                ),
            );
            for (const [i, z] of list.entries()) if (z.current) rows[i]!.disabled = true;
            const top: HTMLElement[] = [
                h('p.hint', {
                    text: devAll
                        ? 'Desarrollo: se muestran todas las Piedras Pintadas, también las no tocadas.'
                        : '¡Sube, sube, que hay puesto! Viaja a una Piedra Pintada que ya hayas tocado.',
                }),
            ];
            if (saveHome) {
                const save = button(
                    saveHome.done
                        ? `«${saveHome.name}» ya es tu punto de regreso`
                        : `Guardar «${saveHome.name}» como punto de regreso`,
                    () => {
                        saveHome.onSave();
                        save.disabled = true;
                        save.textContent = tr(`«${saveHome.name}» ya es tu punto de regreso`);
                    },
                    'small',
                );
                save.disabled = saveHome.done;
                top.push(save);
            }
            pushModal(
                modal(
                    'Piedra Pintada',
                    'stone-modal',
                    popModal,
                    ...top,
                    h('nav.modal-menu', null, ...rows),
                    h('div.row-end', null, button('Cerrar', popModal)),
                ),
            );
        },
        closeMerchant() {
            if (shop?.isOpen) {
                shop.close();
                tradeInventory?.close();
                inventory?.invalidate();
            }
        },
        showBank() {
            if (!session || !bank) return;
            // El banco lleva su propia mochila; las demás ventanas pueden seguir abiertas (F04).
            shop?.close();
            tradeInventory?.close();
            dialogue?.close();
            bank.open();
        },
        pressBinding(code) {
            const a = keys.action(code);
            if (a) handleAction(a);
        },
        closeBank() {
            // main.ts lo pide en cada fotograma fuera del banco: sin esta guarda sonaba ui_close sin parar.
            if (bank?.isOpen) bank.close();
        },
        anchorChatBubble(x, y) {
            chat?.anchorBubble(x, y);
        },
        showProfessions(professionId) {
            compendium?.close();
            journal?.close();
            professions?.show(professionId);
        },
        get dialogueOpen() {
            return dialogue?.npcId ?? null;
        },
        closeDialogue() {
            dialogue?.close();
        },
    };
}

function safeLocalStorage(): KeyValueStore {
    try {
        const ls = window.localStorage;
        const k = '__fmg_probe';
        ls.setItem(k, '1');
        ls.removeItem(k);
        return ls;
    } catch {
        return new MemoryStore();
    }
}
