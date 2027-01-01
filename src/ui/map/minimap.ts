// Minimapa del HUD: arrastrable por su cabecera (WindowLayout) y
// redimensionable con libertad (borde izquierdo, borde de abajo o la esquina,
// con cualquier proporción). Al cambiar el tamaño se ve más o menos terreno a
// la misma escala: la imagen se recorta, nunca se estira. Norte fijo o girando con la cámara, zoom con
// la rueda o los botones, brújula con los puntos cardinales y flecha hacia el
// objetivo de la misión seguida. La imagen base se genera una vez; encima se
// pintan los marcadores unas 30 veces por segundo, solo si algo cambió (PERF-01).
import { language, tr } from '../../i18n';
import type { KeyValueStore } from '../menus/saveStore';
import { interiorPixels, type InteriorColors, type InteriorGrid } from './interiorMap';
import { h, setHidden, setTranslatedAttribute } from '../menus/dom';
import {
    FogLayer,
    drawBackdrop,
    drawMapVectors,
    drawLabel,
    drawMarker,
    drawQuestMark,
    BASE_FEATHER_METERS,
    imageCanvas,
    drawQuestArea,
    drawRoute,
    type MarkerKind,
} from './mapDraw';
import { apartMap, inApart, type ApartMap } from './apartMaps';
import { MapCard, type CardTip } from './mapCard';
import { thinPoints } from './mapSpread';
import { iconScale, type MapThing, type ThingSpot } from './mapThings';
import { reliefNeedsUpdate, reliefTile, type ReliefTile } from './minimapRelief';
import { RedrawGate, pushFrame, pushMinimapItems } from './minimapRedraw';
import {
    INTERIOR_MINIMAP_SCALE,
    clampMinimapSize,
    clampToBox,
    minimapPixelsPerMeter,
    minimapPointToWorld,
    playerArrowAngle,
    projectToMinimap,
    resizeMinimap,
    zoomMinimap,
    type MinimapSize,
} from './mapLogic';
import {
    drawCompass,
    drawFrame,
    drawScaleBar,
    drawVignette,
    drawViewCone,
    type MinimapDecorColors,
} from './minimapDecor';
import type { MapFrame, MapState, MapWorld } from './mapState';

const PREFS_KEY = 'frankmangames.minimap';

interface MinimapPrefs {
    rotate: boolean;
    zoom: number;
}

/** Suelo y pared de los interiores (F26). */
const INSIDE_COLORS: InteriorColors = { floor: [150, 128, 92], wall: [62, 50, 38] };

/** MAPA-02: tamaño base de los iconos en píxeles CSS (antes 6,5: se veían pequeñitos). */
const ICON = 8.5;
/** Cuánto alrededor del icono cuenta como «encima» (veces su tamaño). */
const REACH = 1.5;

/** Color de la escalera de bajada, el mismo que en el mapa del piso. */
const DOWN_STAIRS_COLOR = '#e8a84c';

export class Minimap {
    private insideCanvas: HTMLCanvasElement | null = null;
    private insideKey = '';
    readonly el: HTMLElement;
    private readonly canvas: HTMLCanvasElement;
    /** MAPA-02: todo lo pintado en el último dibujo, para la tarjeta al pasar el ratón. */
    private spots: ThingSpot[] = [];
    private readonly card: MapCard;
    /** Tarjeta flotante de la interfaz (la pone el montaje). */
    tip: CardTip | null = null;
    private readonly title: HTMLElement;
    private readonly northBtn: HTMLButtonElement;
    /** JL-103: etiqueta del modo de cámara junto al minimapa. */
    private readonly cameraModeLabel: HTMLElement;
    private base: HTMLCanvasElement | null = null;
    /** UI-PUL-04: relieve sombreado alrededor del jugador (se rehace al alejarse). */
    private relief: { tile: ReliefTile; canvas: HTMLCanvasElement; world: MapWorld } | null = null;
    private readonly fogLayer: FogLayer;
    private prefs: MinimapPrefs;
    private size: MinimapSize;
    private timer = 0;
    /** PERF-01: no se repinta si nada de lo que se pinta cambió. */
    private readonly gate = new RedrawGate();
    /**
     * PERF-01: ancho del lienzo en pantalla, medido solo cuando su caja cambia (el
     * `ResizeObserver` avisa también si cambian la escala de la interfaz o la densidad
     * de píxeles). Medirlo en cada dibujo obligaba a recalcular el diseño de la página.
     */
    private shownWidth: number | null = null;
    private readonly sizeWatch: ResizeObserver | null;
    /** Al soltar un asa tras cambiar el tamaño (para guardarlo en el perfil). */
    onResize: ((size: MinimapSize) => void) | null = null;
    /** MAPA-RUTA-01: clic en el lienzo: botón del ratón y punto del mundo que hay debajo. */
    onWalk: ((button: number, at: { x: number; y: number }) => void) | null = null;

    constructor(
        private readonly state: MapState,
        private readonly store: KeyValueStore,
        onOpenMap: () => void,
        mapKey: string,
    ) {
        const d = state.def.minimap;
        this.size = { w: d.size, h: d.size };
        this.prefs = this.loadPrefs();
        this.fogLayer = new FogLayer(state.def.colors.fog);
        this.title = h('span.mm-title');
        this.northBtn = h('button.mm-btn', { type: 'button' });
        this.northBtn.addEventListener('click', () => {
            this.prefs.rotate = !this.prefs.rotate;
            this.savePrefs();
            this.syncButtons();
        });
        const zoomBtn = (text: string, k: number, tip: string): HTMLButtonElement => {
            const b = h('button.mm-btn', { type: 'button', text, title: tip });
            b.addEventListener('click', () => this.zoomBy(k));
            return b;
        };
        const mapBtn = h('button.mm-btn', { type: 'button', text: '▦', title: `Mapa (${mapKey})` });
        mapBtn.addEventListener('click', onOpenMap);
        const head = h(
            'div.mm-head',
            null,
            this.title,
            h(
                'span.mm-tools',
                null,
                this.northBtn,
                zoomBtn('−', 1 / 1.25, 'Alejar'),
                zoomBtn('+', 1.25, 'Acercar'),
                mapBtn,
            ),
        );
        this.canvas = h('canvas.mm-canvas');
        this.canvas.addEventListener(
            'wheel',
            (e) => {
                e.preventDefault();
                this.zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15);
            },
            { passive: false },
        );
        // MAPA-02: sobre cualquier icono, su tarjeta (nombre, para qué sirve, a qué distancia).
        this.card = new MapCard(
            this.canvas,
            () => this.tip,
            () => this.refreshCard(),
        );
        this.card.unitWidth = () => this.canvas.width;
        // MAPA-RUTA-01: pulsar el mapa manda caminar hasta ahí (el grande, en ▦ y en su tecla).
        this.canvas.addEventListener('pointerdown', (e) => {
            const at = this.worldAt(e.clientX, e.clientY);
            if (at) this.onWalk?.(e.button, at);
        });
        const grips = [
            h('div.mm-resize.mm-resize-w', { title: 'Cambiar el ancho' }),
            h('div.mm-resize.mm-resize-h', { title: 'Cambiar el alto' }),
            h('div.mm-resize.mm-resize-wh', { title: 'Cambiar el tamaño' }),
        ];
        this.el = h('div.minimap.hud-bar-zone', { 'data-hud-label': 'Minimapa' }, head, this.canvas, ...grips);
        this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.el.addEventListener('contextmenu', (e) => e.preventDefault());
        // JL-103: etiqueta del modo de cámara, oculta por defecto.
        this.cameraModeLabel = h('div.mm-camera-mode');
        this.cameraModeLabel.hidden = true;
        this.el.appendChild(this.cameraModeLabel);
        this.dragHandle = head;
        this.bindResize(grips[0]!, { w: true, h: false });
        this.bindResize(grips[1]!, { w: false, h: true });
        this.bindResize(grips[2]!, { w: true, h: true });
        this.sizeWatch =
            typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => (this.shownWidth = null));
        this.sizeWatch?.observe(this.canvas, { box: 'device-pixel-content-box' });
        this.syncButtons();
        this.setSize(this.size);
    }

    private refreshCard(): void {
        const f = this.state.frame;
        if (!f) return;
        const w = this.state.world;
        this.card.refresh(this.spots, {
            player: f.player,
            coords: f.inside ? undefined : w?.coords,
            hint: this.onWalk ? 'Clic: caminar hasta aquí' : undefined,
        });
    }

    /** Apunta algo pintado para que el ratón lo encuentre. */
    private spot(q: { x: number; y: number }, size: number, thing: MapThing): void {
        this.spots.push({ x: q.x, y: q.y, r: size * REACH, thing });
    }

    /** Hay que repintar en el próximo `update`, cambie o no el fotograma. */
    private redrawSoon(): void {
        this.timer = 0;
        this.gate.invalidate();
    }

    /** Ancho del lienzo en pantalla (píxeles CSS de la ventana, con la escala de la interfaz). */
    private measureShown(): number {
        if (this.shownWidth !== null) return this.shownWidth;
        const width = this.canvas.getBoundingClientRect().width;
        // Sin `ResizeObserver` no hay quien avise: se mide cada vez, como antes.
        if (this.sizeWatch) this.shownWidth = width;
        return width;
    }

    /** Punto del mundo bajo el cursor, o null si lo que se ve no es un mapa. */
    private worldAt(clientX: number, clientY: number): { x: number; y: number } | null {
        const f = this.state.frame;
        if (!f || !this.state.world) return null;
        if (f.inside && !f.interiorGrid && !apartMap(f.inside)) return null;
        return minimapPointToWorld(
            { x: clientX, y: clientY },
            this.canvas.getBoundingClientRect(),
            {
                center: f.player,
                yawRad: this.prefs.rotate ? f.cameraYaw : 0,
                zoom: this.prefs.zoom,
                cssWidth: this.size.w,
                interior: !!f.inside && !!f.interiorGrid,
            },
            this.state.def.minimap,
        );
    }

    /** Todo lo que influye en el dibujo; si no cambia, el lienzo ya muestra lo mismo. */
    private readonly drawInputs = (out: unknown[]): void => {
        const st = this.state;
        const decor = this.decorColors();
        out.push(
            this.measureShown(),
            window.devicePixelRatio || 1,
            this.size.w,
            this.size.h,
            this.prefs.rotate,
            this.prefs.zoom,
            st.version,
            st.world,
            st.fog,
            st.flags,
            language(),
            decor.band,
            decor.gold,
        );
        pushMinimapItems(out, st.flags?.list);
        pushFrame(out, st.frame);
    };

    /** Cabecera por la que se arrastra (la registra el montaje en WindowLayout). */
    readonly dragHandle: HTMLElement;

    /** JL-103: actualizar la etiqueta del modo de cámara. */
    setCameraModeLabel(label: string | null, visible: boolean): void {
        if (visible && label) {
            setHidden(this.cameraModeLabel, false);
            this.cameraModeLabel.textContent = label;
        } else {
            setHidden(this.cameraModeLabel, true);
        }
    }

    private loadPrefs(): MinimapPrefs {
        const d = this.state.def.minimap;
        try {
            const raw = JSON.parse(this.store.getItem(PREFS_KEY) ?? 'null') as Partial<MinimapPrefs> | null;
            const zoom =
                typeof raw?.zoom === 'number' && Number.isFinite(raw.zoom)
                    ? Math.min(d.zoomMax, Math.max(d.zoomMin, raw.zoom))
                    : 1;
            return { rotate: raw?.rotate === true, zoom };
        } catch {
            return { rotate: false, zoom: 1 };
        }
    }

    private savePrefs(): void {
        try {
            this.store.setItem(PREFS_KEY, JSON.stringify(this.prefs));
        } catch {
            /* sin almacenamiento */
        }
    }

    private syncButtons(): void {
        this.northBtn.textContent = this.prefs.rotate ? '⟳' : 'N';
        setTranslatedAttribute(
            this.northBtn,
            'title',
            this.prefs.rotate
                ? 'Gira con la cámara (clic: norte fijo)'
                : 'Norte fijo arriba (clic: girar con la cámara)',
        );
        this.redrawSoon();
    }

    zoomBy(k: number): void {
        const d = this.state.def.minimap;
        this.prefs.zoom = zoomMinimap(this.prefs.zoom, k, d.zoomMin, d.zoomMax);
        this.savePrefs();
        this.redrawSoon();
    }

    get currentSize(): MinimapSize {
        return { ...this.size };
    }

    /** Ancho y alto en píxeles CSS (null = el cuadrado de los datos). */
    setSize(size: MinimapSize | null): void {
        const d = this.state.def.minimap;
        this.size = clampMinimapSize(size ?? { w: d.size, h: d.size }, d);
        this.el.style.setProperty('--mm-w', `${this.size.w}px`);
        this.el.style.setProperty('--mm-h', `${this.size.h}px`);
        this.shownWidth = null;
        this.redrawSoon();
    }

    /**
     * Asa de tamaño (abajo a la derecha, como en todas las ventanas): `edges` dice qué lados mueve.
     * Hacia la derecha crece el ancho y hacia abajo el alto; la esquina de arriba a la izquierda
     * se queda quieta y el minimapa no sale de la pantalla.
     */
    private bindResize(grip: HTMLElement, edges: { w: boolean; h: boolean }): void {
        grip.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            grip.setPointerCapture(e.pointerId);
            const r = this.el.getBoundingClientRect();
            const scale = this.el.offsetWidth > 0 ? r.width / this.el.offsetWidth : 1;
            const start = { ...this.size };
            const sx = e.clientX;
            const sy = e.clientY;
            const leftEdge = r.left;
            // Anclado a la derecha por la hoja de estilos: se fija donde está para crecer hacia la derecha.
            if (!this.el.classList.contains('win-placed')) {
                const parent = (this.el.offsetParent as HTMLElement | null)?.getBoundingClientRect() ?? {
                    left: 0,
                    top: 0,
                };
                this.el.style.setProperty('left', `${(r.left - parent.left) / scale}px`, 'important');
                this.el.style.setProperty('top', `${(r.top - parent.top) / scale}px`, 'important');
                this.el.style.setProperty('right', 'auto', 'important');
                this.el.classList.add('win-placed');
            }
            this.el.classList.add('mm-resizing');
            const move = (ev: PointerEvent): void => {
                // Sin salirse de la pantalla por la derecha ni por abajo.
                const maxDx = window.innerWidth - 4 - r.right;
                const maxDy = window.innerHeight - 4 - r.bottom;
                this.setSize(
                    resizeMinimap(
                        start,
                        Math.min(ev.clientX - sx, maxDx),
                        Math.min(ev.clientY - sy, maxDy),
                        scale,
                        edges,
                        this.state.def.minimap,
                    ),
                );
                // Se corrige con lo medido: el zoom de la interfaz no descoloca el borde izquierdo.
                const left = parseFloat(this.el.style.left) || 0;
                const now = this.el.getBoundingClientRect();
                this.el.style.setProperty('left', `${left + (leftEdge - now.left) / scale}px`, 'important');
                this.draw();
            };
            const up = (ev: PointerEvent): void => {
                grip.releasePointerCapture(ev.pointerId);
                grip.removeEventListener('pointermove', move);
                grip.removeEventListener('pointerup', up);
                grip.removeEventListener('pointercancel', up);
                this.el.classList.remove('mm-resizing');
                this.onResize?.(this.currentSize);
            };
            grip.addEventListener('pointermove', move);
            grip.addEventListener('pointerup', up);
            grip.addEventListener('pointercancel', up);
        });
    }

    /** Cada fotograma (se mira a unos 30 Hz y se dibuja solo si algo cambió). */
    update(dt: number): void {
        this.timer -= dt;
        if (this.timer > 0 || this.el.hidden) return;
        this.timer = 1 / 30;
        if (!this.gate.changed(this.drawInputs)) return;
        this.draw();
        this.refreshCard();
    }

    /** JL-217: minimapa de la barriada Praderas del Norte (calles y casas). */
    /** UI-PUL-04: sombreado del relieve, en píxeles de la imagen base (fila 0 = norte). */
    private drawRelief(ctx: CanvasRenderingContext2D, w: MapWorld, p: { x: number; y: number }, ppm: number): void {
        if (!w.height) return;
        if (!this.relief || this.relief.world !== w || reliefNeedsUpdate(this.relief.tile, p.x, p.y)) {
            const tile = reliefTile(w.height, p.x, p.y, RELIEF_CELLS, RELIEF_CELL);
            const canvas = this.relief?.canvas ?? document.createElement('canvas');
            canvas.width = tile.cells;
            canvas.height = tile.cells;
            const img = new ImageData(tile.cells, tile.cells);
            img.data.set(tile.rgba);
            canvas.getContext('2d')?.putImageData(img, 0, 0);
            this.relief = { tile, canvas, world: w };
        }
        const t = this.relief.tile;
        const side = t.cells * t.cell;
        ctx.drawImage(this.relief.canvas, t.x0 * ppm, (w.depth - t.z0 - side) * ppm, side * ppm, side * ppm);
    }

    private drawApart(
        ctx: CanvasRenderingContext2D,
        f: MapFrame,
        px: number,
        py: number,
        scale: number,
        apart: ApartMap,
    ): void {
        const yaw = this.prefs.rotate ? f.cameraYaw : 0;
        // Escala más pequeña para la barriada (zona grande).
        const k = minimapPixelsPerMeter(this.state.def.minimap, this.prefs.zoom, scale);
        apart.draw(ctx, px, py, f.player, k, yaw);
        // Marcadores encima: jugador, enemigos, PNJ, botín.
        const C = this.state.def.colors;
        const s = ICON * scale * iconScale(this.prefs.zoom);
        const P = (p: { x: number; y: number }): { x: number; y: number } =>
            projectToMinimap(p, f.player, yaw, k, px, py);
        const inBox = (q: { x: number; y: number }): boolean =>
            q.x >= -8 && q.y >= -8 && q.x <= px + 8 && q.y <= py + 8;
        drawRoute(ctx, f.player, f.route, P, scale);
        for (const l of f.loot) {
            const q = P(l);
            if (!inBox(q)) continue;
            drawMarker(ctx, 'loot', q.x, q.y, s * 0.8, C.loot);
            this.spot(q, s * 0.8, { ...l, kind: 'loot' });
        }
        this.drawEnemies(ctx, f, P, inBox, s);
        const at = apart.stone();
        const piedra = P(at);
        if (inBox(piedra)) {
            drawMarker(ctx, 'stone', piedra.x, piedra.y, s, C.stone);
            this.spot(piedra, s, { ...at, kind: 'stone', known: true });
        }
        for (const b of f.landmarks) {
            const q = P(b);
            if (!inApart(apart, b) || !inBox(q)) continue;
            drawMarker(ctx, b.kind as MarkerKind, q.x, q.y, s * 1.1, C.stone);
            this.spot(q, s * 1.1, b);
        }
        this.drawNpcs(ctx, f, P, inBox, s);
        // La misión seguida, si su sitio está en este mapa.
        if (f.quest && inApart(apart, f.quest)) {
            const c = clampToBox(P(f.quest), px, 22 * scale, py);
            if (!c.outside) drawMarker(ctx, 'quest', c.x, c.y, s * 1.1, C.quest);
            else drawEdgeArrow(ctx, c, C.quest, scale);
            this.spot(c, s * 1.1, { x: f.quest.x, y: f.quest.y, kind: 'quest', name: f.quest.label });
        }
        drawMarker(ctx, 'player', px / 2, py / 2, s * 1.2, C.player, playerArrowAngle(f, yaw));
    }

    /** Enemigos: los que se pisarían van en una sola huella con su número; la ficha sigue siendo de cada uno. */
    private drawEnemies(
        ctx: CanvasRenderingContext2D,
        f: MapFrame,
        P: (p: { x: number; y: number }) => { x: number; y: number },
        inBox: (q: { x: number; y: number }) => boolean,
        s: number,
    ): void {
        const comunes: { x: number; y: number; color: string }[] = [];
        const jefes: { x: number; y: number; color: string }[] = [];
        for (const e of f.enemies) {
            const q = P(e);
            if (!inBox(q)) continue;
            this.spot(q, s * 0.8, { ...e, kind: e.boss ? 'boss' : 'enemy' });
            (e.boss ? jefes : comunes).push({ ...q, color: e.color });
        }
        const r = s * 0.72;
        for (const { at, count } of thinPoints(comunes, r * 1.9)) {
            drawMarker(ctx, 'enemy', at.x, at.y, r, at.color);
            if (count > 1) drawLabel(ctx, String(count), at.x + r * 0.9, at.y + r * 0.8, r * 1.25, '#fff');
        }
        for (const q of jefes) drawMarker(ctx, 'boss', q.x, q.y, s * 1.1, q.color);
    }

    /** Personajes y mercaderes, con el signo de su misión. */
    private drawNpcs(
        ctx: CanvasRenderingContext2D,
        f: MapFrame,
        P: (p: { x: number; y: number }) => { x: number; y: number },
        visible: (q: { x: number; y: number }, n: { x: number; y: number }) => boolean,
        s: number,
    ): void {
        const C = this.state.def.colors;
        for (const n of f.npcs) {
            const q = P(n);
            if (!visible(q, n)) continue;
            const kind = n.merchant ? 'merchant' : 'npc';
            drawMarker(ctx, kind, q.x, q.y, s * 0.8, n.merchant ? C.merchant : C.npc);
            if (n.marker) drawQuestMark(ctx, n.marker, q.x, q.y, s * 0.8);
            this.spot(q, s * 0.8, { ...n, kind });
        }
    }

    /** F26: lo descubierto del interior, con el jugador en el centro y lo que haya cerca. */
    private drawInside(
        ctx: CanvasRenderingContext2D,
        f: MapFrame,
        g: InteriorGrid,
        px: number,
        py: number,
        scale: number,
    ): void {
        const st = this.state;
        const fog = st.interiors.fogFor(f.inside!, g);
        const key = `${f.inside}|${st.version}`;
        if (this.insideKey !== key) {
            this.insideKey = key;
            const c = (this.insideCanvas ??= document.createElement('canvas'));
            c.width = g.cols;
            c.height = g.rows;
            const img = new ImageData(interiorPixels(g, fog, INSIDE_COLORS), g.cols, g.rows);
            c.getContext('2d')!.putImageData(img, 0, 0);
        }
        const yaw = this.prefs.rotate ? f.cameraYaw : 0;
        const k = minimapPixelsPerMeter(st.def.minimap, this.prefs.zoom, scale) * INTERIOR_MINIMAP_SCALE;
        ctx.save();
        ctx.translate(px / 2, py / 2);
        ctx.rotate(-yaw);
        ctx.scale(k, -k);
        ctx.translate(-f.player.x, -f.player.y);
        ctx.imageSmoothingEnabled = false;
        // La fila 0 de la imagen es la de menor y: con la escala invertida queda abajo.
        ctx.drawImage(this.insideCanvas!, g.originX, g.originY, g.cols * g.cellSize, g.rows * g.cellSize);
        ctx.restore();
        const C = st.def.colors;
        const s = ICON * 0.9 * scale * iconScale(this.prefs.zoom);
        const P = (p: { x: number; y: number }): { x: number; y: number } =>
            projectToMinimap(p, f.player, yaw, k, px, py);
        const seen = (p: { x: number; y: number }): boolean => fog.isRevealed(p.x - g.originX, p.y - g.originY);
        drawRoute(ctx, f.player, f.route, P, scale);
        const place = (kind: MarkerKind, color: string, size: number, t: MapThing): void => {
            if (!seen(t)) return;
            const q = P(t);
            drawMarker(ctx, kind, q.x, q.y, size, color);
            this.spot(q, size, t);
        };
        for (const l of f.loot) place('loot', C.loot, s * 0.8, { ...l, kind: 'loot' });
        // MAPA-02: cofres, subida e hilo ya descubiertos, además de la bajada.
        for (const d of f.dungeonFeatures ?? []) {
            if (d.kind !== 'down') place(d.kind === 'chest' && d.opened ? 'chestOpened' : d.kind, C.loot, s, d);
        }
        for (const e of f.enemies) {
            const kind = e.boss ? 'boss' : 'enemy';
            place(kind, e.color, s * (e.boss ? 1.1 : 0.72), { ...e, kind });
        }
        this.drawNpcs(ctx, f, P, (_q, n) => seen(n), s);
        // Creador (2026-11-25): la escalera de bajada se marca solo tras descubrirla; si queda
        // fuera del minimapa, una flecha en el borde apunta hacia ella.
        const down = f.dungeonFeatures?.find((d) => d.kind === 'down');
        if (down && seen(down)) {
            const b = clampToBox(P(down), px, 12 * scale, py);
            if (!b.outside) drawMarker(ctx, 'down', b.x, b.y, s * 1.2, DOWN_STAIRS_COLOR);
            else drawEdgeArrow(ctx, b, DOWN_STAIRS_COLOR, scale);
            this.spot(b, s * 1.2, down);
        }
        drawMarker(ctx, 'player', px / 2, py / 2, s * 1.2, C.player, playerArrowAngle(f, yaw));
    }

    /** Colores del tema para el marco (el borde del minimapa ya lleva el del tema, resuelto). */
    private decorColors(): MinimapDecorColors {
        const cs = getComputedStyle(this.el);
        return { band: cs.borderTopColor || '#b02a1c', gold: cs.getPropertyValue('--gold').trim() || '#f5b83d' };
    }

    private draw(): void {
        const st = this.state;
        const f = st.frame;
        const w = st.world;
        const def = st.def;
        const C = def.colors;
        const dpr = window.devicePixelRatio || 1;
        // El lienzo sigue el tamaño real en pantalla (escala de la interfaz incluida).
        const shownWidth = this.measureShown();
        const uiScale = shownWidth > 0 ? shownWidth / this.size.w : 1;
        const px = Math.max(1, Math.round(this.size.w * uiScale * dpr));
        const py = Math.max(1, Math.round(this.size.h * uiScale * dpr));
        if (this.canvas.width !== px || this.canvas.height !== py) {
            this.canvas.width = px;
            this.canvas.height = py;
        }
        const ctx = this.canvas.getContext('2d')!;
        this.spots = [];
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = C.fog;
        ctx.fillRect(0, 0, px, py);
        if (!f || !w) return;
        if (f.inside) {
            this.title.textContent = tr(f.inside);
            if (!f.interiorGrid) {
                // JL-217: la barriada es "inside" pero sin interiorGrid (grid muy grande).
                // Dibuja el minimapa de calles y casas.
                const apart = apartMap(f.inside);
                if (apart) {
                    this.drawApart(ctx, f, px, py, uiScale * dpr, apart);
                    return;
                }
                drawLabel(ctx, 'Sin mapa aquí dentro', px / 2, py / 2, 13 * dpr, '#b4a382');
                return;
            }
            this.drawInside(ctx, f, f.interiorGrid, px, py, uiScale * dpr);
            return;
        }
        const [cx, cy] = w.coords(f.player.x, f.player.y);
        this.title.textContent = `[${cx}, ${cy}]`;
        const yaw = this.prefs.rotate ? f.cameraYaw : 0;
        const ppm = def.pixelsPerMeter;
        // Píxeles del lienzo por metro del mundo: no cambian con el tamaño del minimapa.
        const k = minimapPixelsPerMeter(def.minimap, this.prefs.zoom, uiScale * dpr);
        this.base ??= imageCanvas(w.image(), w.backdrop ? BASE_FEATHER_METERS * ppm : 0);
        ctx.save();
        ctx.translate(px / 2, py / 2);
        ctx.rotate(-yaw);
        ctx.scale(k / ppm, k / ppm);
        ctx.translate(-f.player.x * ppm, -(w.depth - f.player.y) * ppm);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        if (w.backdrop) drawBackdrop(ctx, w.backdrop(), ppm, w.depth, true);
        ctx.drawImage(this.base, 0, 0);
        this.drawRelief(ctx, w, f.player, ppm);
        if (w.vectors) drawMapVectors(ctx, w.vectors(), C, ppm, w.depth);
        if (st.fog) {
            this.fogLayer.update(st.fog, st.version);
            this.fogLayer.draw(ctx, st.fog, ppm, w.depth);
        }
        ctx.restore();

        const P = (p: { x: number; y: number }): { x: number; y: number } =>
            projectToMinimap(p, f.player, yaw, k, px, py);
        // P11: viñeta y cono de visión (debajo de los marcadores).
        drawVignette(ctx, px, py);
        drawViewCone(ctx, px, py, this.prefs.rotate ? 0 : f.cameraYaw, 5 * dpr);
        drawRoute(ctx, f.player, f.route, P, dpr);
        const inBox = (q: { x: number; y: number }): boolean =>
            q.x >= -8 && q.y >= -8 && q.x <= px + 8 && q.y <= py + 8;
        const s = ICON * uiScale * dpr * iconScale(this.prefs.zoom);
        const seen = (p: { x: number; y: number }): boolean => !st.fog || st.fog.sees(p.x, p.y);
        for (const z of f.stones) {
            const q = P(z);
            if (!inBox(q) || !(z.known || seen(z))) continue;
            drawMarker(ctx, z.known ? 'stone' : 'stoneUnknown', q.x, q.y, s, z.known ? C.stone : C.stoneUnknown);
            this.spot(q, s, { ...z, kind: 'stone' });
        }
        for (const l of f.loot) {
            const q = P(l);
            if (!inBox(q)) continue;
            drawMarker(ctx, 'loot', q.x, q.y, s * 0.8, C.loot);
            this.spot(q, s * 0.8, { ...l, kind: 'loot' });
        }
        // F09: edificios y puntos de interés del mundo (debajo de las personas).
        for (const lm of f.landmarks) {
            const q = P(lm);
            if (!inBox(q) || !(lm.known || seen(lm))) continue;
            drawMarker(ctx, lm.kind as MarkerKind, q.x, q.y, s * 1.1, C.stone);
            this.spot(q, s * 1.1, lm);
        }
        this.drawEnemies(ctx, f, P, inBox, s);
        this.drawNpcs(ctx, f, P, (q, n) => inBox(q) && seen(n), s);
        for (const fl of st.flags?.list ?? []) {
            const q = P(fl);
            if (!inBox(q)) continue;
            drawMarker(ctx, 'flag', q.x, q.y, s, C.flag);
            this.spot(q, s, { x: fl.x, y: fl.y, name: fl.name, kind: 'flag' });
        }
        // Jugador: en el centro; la flecha mira hacia donde mira el personaje (MAPA-01).
        drawMarker(ctx, 'player', px / 2, py / 2, s * 1.2, C.player, playerArrowAngle(f, yaw));

        // P11: escala, marco del tema y brújula en insignias, en la dirección de cada punto cardinal.
        const decor = this.decorColors();
        drawScaleBar(ctx, px, py, dpr, k);
        drawFrame(ctx, px, py, dpr, decor);
        const far = 1e5;
        const cards: [string, number, number][] = [
            ['N', 0, far],
            ['E', far, 0],
            ['S', 0, -far],
            [language() === 'en' ? 'W' : 'O', -far, 0],
        ];
        drawCompass(
            ctx,
            px,
            py,
            dpr,
            cards.map(([letter, dx, dy]) => [letter, P({ x: f.player.x + dx, y: f.player.y + dy })] as const),
            decor,
        );
        // Misión seguida: su zona (cacería o sitio) y una estrella si cabe; si no, flecha en el borde.
        if (f.quest?.radius) {
            const c = P(f.quest);
            drawQuestArea(ctx, c.x, c.y, f.quest.radius * k, C.quest, dpr);
        }
        if (f.quest) {
            const b = clampToBox(P(f.quest), px, 22 * dpr, py);
            if (!b.outside) drawMarker(ctx, 'quest', b.x, b.y, s * 1.1, C.quest);
            else drawEdgeArrow(ctx, b, C.quest, dpr);
            this.spot(b, s * 1.1, { x: f.quest.x, y: f.quest.y, kind: 'quest', name: f.quest.label });
        }
    }
}

/** UI-PUL-04: recorte de relieve de 384 m alrededor del jugador. */
const RELIEF_CELLS = 192;
const RELIEF_CELL = 2;

/** Flecha en el borde del minimapa que apunta a algo que queda fuera. */
function drawEdgeArrow(
    ctx: CanvasRenderingContext2D,
    b: { x: number; y: number; angle: number },
    color: string,
    dpr: number,
): void {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.beginPath();
    ctx.moveTo(9 * dpr, 0);
    ctx.lineTo(-6 * dpr, -7 * dpr);
    ctx.lineTo(-2 * dpr, 0);
    ctx.lineTo(-6 * dpr, 7 * dpr);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(0,0,0,.9)';
    ctx.lineWidth = 1.5 * dpr;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}
