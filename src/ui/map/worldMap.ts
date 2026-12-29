// Mapa grande (tecla M): ventana arrastrable con zoom (rueda) y desplazamiento
// (arrastrar). Lo no explorado queda bajo la niebla. Clic en un sitio libre
// pone una bandera propia (se nombra y se borra en el lateral); clic derecho
// sobre una bandera la quita. Capas que se encienden y apagan, y coordenadas
// bajo el cursor.
import { NAVIDAD } from '../../world/navidad';
import { tr } from '../../i18n';
import type { UiContext } from '../menus/context';
import { button, clear, h, toggleChoice } from '../menus/dom';
import { Panel } from '../menus/panel';
import type { KeyValueStore } from '../menus/saveStore';
import {
    FogLayer,
    MARKER_HALF,
    drawBackdrop,
    drawMapVectors,
    drawLabel,
    drawMarker,
    drawQuestArea,
    drawQuestMark,
    BASE_FEATHER_METERS,
    imageCanvas,
    labelsFullyInsideViewport,
    layoutLabels,
    measureLabel,
} from './mapDraw';
import {
    FLAG_NAME_MAX,
    clampView,
    frameMapView,
    panView,
    playerArrowAngle,
    viewToWorld,
    worldMapClickPosition,
    worldToView,
    zoomAt,
    type MapView,
    type Vec,
} from './mapLogic';
import type { MapState, MapWorld, MapZone } from './mapState';
import {
    NO_ZOOM,
    clampAtlasZoom,
    drawPanama,
    fitAtlas,
    regionAtView,
    regionInfo,
    zoomAtlas,
    zoomedFit,
    type AtlasZoom,
} from './panamaMap';
import { apartMap, inApart, type ApartMap } from './apartMaps';
import { MapCard } from './mapCard';
import type { MapThing } from './mapThings';
import type { TipLine } from '../menus/format';
import { zoomButtons } from './zoomButtons';
import type { AtlasRegion } from '../../world/atlas';
import { drawFrame, drawScaleBar, drawVignette, type MinimapDecorColors } from './minimapDecor';
import { reliefTile, type ReliefTile } from './minimapRelief';
import { easeOffsets, spreadOptionsFor, spreadTargets, type SpreadPoint } from './mapSpread';
import { zoneShapeAt, type ZoneShape } from './zoneShapes';

/** PN1-16: un icono del mapa grande, en píxeles del lienzo, con lo que hace falta para pintarlo. */
interface MapIcon extends SpreadPoint {
    paint: (x: number, y: number) => void;
    /** MAPA-02: lo que cuenta su tarjeta. */
    thing: MapThing;
    /** Nombre que se enseña cuando el montón se abre. */
    name?: string;
    nameColor?: string;
}

/** PN1-16 y MAPA-02: iconos del mapa grande (6 px, luego 12; el creador los sigue viendo pequeños). */
export const WORLD_MAP_ICON = 15;
/** MAPA-02: tras este rato con el ratón quieto en el terreno sale la tarjeta de la zona. */
const ZONE_CARD_MS = 350;
/** PN1-16: celdas por lado del recorte de relieve del mapa grande. */
const RELIEF_SIDE = 220;

/** Trazados de los contornos de zona, en metros del mundo (se hacen una vez). */
const zonePaths = new WeakMap<ZoneShape, Path2D>();
function zonePath(z: ZoneShape): Path2D {
    let p = zonePaths.get(z);
    if (!p) {
        p = new Path2D();
        for (const l of z.lines) {
            p.moveTo(l[0]!, l[1]!);
            for (let i = 2; i < l.length; i += 2) p.lineTo(l[i]!, l[i + 1]!);
        }
        zonePaths.set(z, p);
    }
    return p;
}

export const MAP_LAYERS = [
    { id: 'zones', label: 'Zonas y niveles' },
    { id: 'npcs', label: 'Personajes' },
    { id: 'merchants', label: 'Mercaderes' },
    { id: 'stones', label: 'Piedras de viaje' },
    { id: 'landmarks', label: 'Edificios y puntos de interés' },
    { id: 'quests', label: 'Misiones' },
    { id: 'flags', label: 'Banderas' },
] as const;
export type MapLayerId = (typeof MAP_LAYERS)[number]['id'];

const LAYERS_KEY = 'frankmangames.mapLayers';

export class WorldMap extends Panel {
    private readonly canvas: HTMLCanvasElement;
    private readonly cursorEl: HTMLElement;
    private readonly exploredEl: HTMLElement;
    private readonly flagList: HTMLElement;
    private readonly side: HTMLElement;
    private base: HTMLCanvasElement | null = null;
    private readonly fogLayer: FogLayer;
    private view: MapView | null = null;
    private layers: Record<MapLayerId, boolean>;
    private selected: string | null = null;
    private timer = 0;
    private flagsVersion = -1;
    private hover: Vec | null = null;
    /** Mapa de la zona o Panamá entera. */
    private panama = false;
    private hoverRegion: AtlasRegion | null = null;
    private atlasZoom: AtlasZoom = NO_ZOOM;
    private readonly card: MapCard;
    private readonly regionEl: HTMLElement;
    private readonly localBox: HTMLElement;
    private readonly localTab: HTMLButtonElement;
    private readonly panamaTab: HTMLButtonElement;
    /** PN1-16: ratón sobre el lienzo (px CSS) y desplazamientos animados de los iconos. */
    private hoverPx: Vec | null = null;
    private offsets = new Map<string, Vec>();
    private spreading = false;
    private sinceDraw = 0;
    /** PN1-16: sombreado del relieve de lo que se ve (como el del minimapa). */
    private relief: { tile: ReliefTile; canvas: HTMLCanvasElement } | null = null;

    constructor(
        ctx: UiContext,
        private readonly state: MapState,
        private readonly store: KeyValueStore,
        onClose: () => void,
    ) {
        super(ctx, 'Mapa', 'panel-worldmap', onClose);
        // PN1-16: a pantalla completa; no es una ventana que se arrastre ni se recoloque.
        ctx.windows.detach(this.el);
        // Ni por la cabecera (el asa sigue enganchada) ni con Alt (PN1-28): `win-fixed` lo deja quieto.
        this.el.classList.add('win-fixed');
        this.el.addEventListener(
            'pointerdown',
            (e) => {
                const t = e.target as HTMLElement;
                if (t.closest('.panel-head') && !t.closest('button')) e.stopPropagation();
            },
            true,
        );
        this.fogLayer = new FogLayer(state.def.colors.fog);
        this.layers = this.loadLayers();
        this.canvas = h('canvas.wm-canvas');
        this.cursorEl = h('div.wm-cursor', { text: ' ' });
        this.exploredEl = h('div.wm-explored');
        this.flagList = h('div.wm-flags');
        const layerBox = h('div.wm-layers');
        for (const l of MAP_LAYERS) {
            const choice = toggleChoice(
                l.label,
                this.layers[l.id],
                (checked) => {
                    this.layers[l.id] = checked;
                    this.saveLayers();
                    this.timer = 0;
                },
                'wm-layer',
            );
            layerBox.appendChild(choice.el);
        }
        this.localTab = button('Zona', () => this.setPanama(false), 'small wm-tab on');
        this.panamaTab = button('Panamá', () => this.setPanama(true), 'small wm-tab');
        this.regionEl = h('div.wm-region');
        this.regionEl.style.display = 'none';
        this.localBox = h(
            'div.wm-local',
            null,
            h('h4', { text: 'Capas' }),
            layerBox,
            h('h4', { text: 'Banderas' }),
            this.flagList,
            h('p.hint', { text: 'Clic: poner bandera · clic derecho: quitarla · arrastrar: mover · rueda: zoom' }),
            button('Centrar en mí', () => this.center(), 'small'),
        );
        this.side = h(
            'div.wm-side',
            null,
            h('div.wm-tabs', null, this.localTab, this.panamaTab),
            this.cursorEl,
            this.exploredEl,
            this.regionEl,
            this.localBox,
        );
        this.body.appendChild(h('div.wm-wrap', null, h('div.wm-view', null, this.canvas, zoomButtons((k) => this.zoomBy(k), () => this.recenter())), this.side));
        this.bindCanvas();
        this.card = new MapCard(
            this.canvas,
            () => ctx.tooltip,
            () => (this.timer = 0),
        );
    }

    /** Mapa propio del sitio donde se está (barriada, isla de Navidad), si lo tiene. */
    private apart(): ApartMap | null {
        return apartMap(this.state.frame?.inside);
    }

    /** Acerca o aleja con los botones (desde el centro) o la rueda (desde el ratón). */
    private zoomBy(factor: number, at?: Vec): void {
        const { w, h: hh } = this.size();
        const p = at ?? { x: w / 2, y: hh / 2 };
        const b = this.state.def.bigMap;
        if (this.panama) this.atlasZoom = zoomAtlas(this.atlasZoom, p, factor, w, hh);
        else if (this.view) this.view = zoomAt(this.view, p, factor, w, hh, b.zoomMin, b.zoomMax);
        this.timer = 0;
    }

    private recenter(): void {
        if (this.panama) this.atlasZoom = NO_ZOOM;
        else this.center();
        this.timer = 0;
    }

    private setPanama(on: boolean): void {
        this.panama = on;
        this.hoverRegion = null;
        this.localTab.classList.toggle('on', !on);
        this.panamaTab.classList.toggle('on', on);
        this.localBox.style.display = on ? 'none' : '';
        this.cursorEl.style.display = on ? 'none' : '';
        this.regionEl.style.display = on ? '' : 'none';
        this.regionEl.textContent = regionInfo(null, false);
        this.timer = 0;
    }

    private loadLayers(): Record<MapLayerId, boolean> {
        const out = Object.fromEntries(MAP_LAYERS.map((l) => [l.id, true])) as Record<MapLayerId, boolean>;
        try {
            const raw = JSON.parse(this.store.getItem(LAYERS_KEY) ?? 'null') as Record<string, unknown> | null;
            for (const l of MAP_LAYERS) if (typeof raw?.[l.id] === 'boolean') out[l.id] = raw[l.id] as boolean;
        } catch {
            /* por defecto, todas */
        }
        return out;
    }

    private saveLayers(): void {
        try {
            this.store.setItem(LAYERS_KEY, JSON.stringify(this.layers));
        } catch {
            /* sin almacenamiento */
        }
    }

    override open(): void {
        super.open();
        // PN1-16: ocupa toda la pantalla (hoja de estilos); se borra lo que una versión
        // anterior dejara colocado a mano.
        for (const prop of ['left', 'top', 'right', 'bottom', 'transform', 'translate', 'position', 'margin'])
            this.el.style.removeProperty(prop);
        this.el.classList.remove('win-placed');
        this.offsets.clear();
        // Cada apertura empieza en el jugador. El desplazamiento manual sigue vivo
        // mientras el mapa permanece abierto, pero no deja una vista perdida para
        // la siguiente consulta.
        this.center();
        this.timer = 0;
    }

    /** Centra la vista en el jugador (o en el mundo). */
    center(): void {
        const w = this.state.world;
        const f = this.state.frame;
        if (!w) return;
        const p = f?.player;
        this.view = frameMapView(
            w.width,
            w.depth,
            p ? { x: p.x, y: p.y } : null,
            this.view?.zoom ?? this.state.def.bigMap.zoom,
        );
        this.timer = 0;
    }

    private size(): { w: number; h: number; dpr: number } {
        const r = this.canvas.getBoundingClientRect();
        // Tamaño CSS interno del lienzo (sin la escala de la interfaz).
        const scale = this.canvas.offsetWidth > 0 ? r.width / this.canvas.offsetWidth : 1;
        return { w: this.canvas.offsetWidth, h: this.canvas.offsetHeight, dpr: (window.devicePixelRatio || 1) * scale };
    }

    /** Punto del lienzo (en píxeles CSS internos) bajo el evento. */
    private local(e: { clientX: number; clientY: number }): Vec {
        const r = this.canvas.getBoundingClientRect();
        const scale = this.canvas.offsetWidth > 0 ? r.width / this.canvas.offsetWidth : 1;
        return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
    }

    private bindCanvas(): void {
        const c = this.canvas;
        c.addEventListener(
            'wheel',
            (e) => {
                e.preventDefault();
                this.zoomBy(e.deltaY < 0 ? 1.3 : 1 / 1.3, this.local(e));
            },
            { passive: false },
        );
        c.addEventListener('pointermove', (e) => {
            if (!this.view) return;
            const { w, h: hh } = this.size();
            const atlas = this.state.world?.atlas;
            if (this.panama && atlas) {
                this.hoverRegion = regionAtView(atlas, zoomedFit(fitAtlas(atlas, w, hh), this.atlasZoom), this.local(e));
                this.regionEl.textContent = regionInfo(
                    this.hoverRegion,
                    !!this.hoverRegion && this.state.regions.has(this.hoverRegion.id),
                );
                this.timer = 0;
                return;
            }
            this.hover = viewToWorld(this.view, this.local(e), w, hh);
            this.hoverPx = this.local(e);
            this.timer = 0;
            this.updateCursor();
        });
        c.addEventListener('pointerleave', () => {
            this.hover = null;
            this.hoverPx = null;
            this.timer = 0;
            this.hoverRegion = null;
            this.updateCursor();
        });
        c.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            if (this.panama) return;
            const f = this.flagAt(this.local(e));
            if (f) this.removeFlag(f);
        });
        c.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || !this.view) return;
            e.preventDefault();
            c.setPointerCapture(e.pointerId);
            const start = this.local(e);
            let last = start;
            let moved = false;
            const move = (ev: PointerEvent): void => {
                const p = this.local(ev);
                if (!moved && Math.hypot(p.x - start.x, p.y - start.y) < 4) return;
                moved = true;
                const v = this.view!;
                if (this.panama) {
                    const z = this.atlasZoom;
                    const { w, h: hh } = this.size();
                    this.atlasZoom = clampAtlasZoom({ k: z.k, x: z.x + p.x - last.x, y: z.y + p.y - last.y }, w, hh);
                } else if (this.apart()) {
                    // JL-218: en un mapa aparte, el arrastre es libre (sin límite del mundo).
                    this.view = { ...v, cx: v.cx - (p.x - last.x) / v.zoom, cy: v.cy + (p.y - last.y) / v.zoom };
                } else {
                    const w = this.state.world!;
                    this.view = w.backdrop
                        ? { ...v, cx: v.cx - (p.x - last.x) / v.zoom, cy: v.cy + (p.y - last.y) / v.zoom }
                        : panView(v, { x: p.x - last.x, y: p.y - last.y }, w.width, w.depth);
                }
                last = p;
                this.timer = 0;
            };
            const up = (ev: PointerEvent): void => {
                c.releasePointerCapture(ev.pointerId);
                c.removeEventListener('pointermove', move);
                c.removeEventListener('pointerup', up);
                c.removeEventListener('pointercancel', up);
                if (!moved && !this.panama && ev.type === 'pointerup') this.clickAt(start);
            };
            c.addEventListener('pointermove', move);
            c.addEventListener('pointerup', up);
            c.addEventListener('pointercancel', up);
        });
    }

    private flagAt(p: Vec): string | null {
        const flags = this.state.flags;
        if (!flags || !this.view) return null;
        const { w, h: hh } = this.size();
        return flags.near(viewToWorld(this.view, p, w, hh), 10 / this.view.zoom)?.id ?? null;
    }

    /** Clic sin arrastrar: elegir la bandera de debajo o poner una nueva. */
    private clickAt(p: Vec): void {
        const flags = this.state.flags;
        const world = this.state.world;
        // Las banderas son del mundo: en un mapa aparte no se ponen.
        if (!flags || !world || !this.view || this.apart()) return;
        const hit = this.flagAt(p);
        if (hit) {
            this.selected = hit;
            this.renderFlags(true);
            return;
        }
        const { w, h: hh } = this.size();
        const at = worldMapClickPosition(this.view, p, w, hh, world.width, world.depth);
        if (!at) return;
        const f = flags.add(at.x, at.y);
        if (!f) {
            this.ctx.toast(`Como mucho ${this.state.def.maxFlags} banderas`, 'warn');
            return;
        }
        this.selected = f.id;
        this.state.saveFlags();
        this.renderFlags(true);
    }

    private removeFlag(id: string): void {
        if (this.state.flags?.remove(id)) {
            if (this.selected === id) this.selected = null;
            this.state.saveFlags();
            this.renderFlags();
        }
    }

    /** Zona dibujada en ese punto del mundo. */
    private zoneAt(p: Vec): MapZone | null {
        const w = this.state.world;
        if (!w) return null;
        const shapes = w.zoneShapes?.();
        if (shapes) {
            const drawn = zoneShapeAt(shapes, p.x, p.y);
            return w.zones.find((z) => z.id === drawn?.id) ?? null;
        }
        const inArea = (a: MapZone['areas'][number]): boolean =>
            a.type === 'circle'
                ? (p.x - a.x) ** 2 + (p.y - a.y) ** 2 <= a.radius ** 2
                : p.x >= a.x0 && p.x <= a.x1 && p.y >= a.y0 && p.y <= a.y1;
        return w.zones.find((z) => z.areas.some(inArea)) ?? null;
    }

    /** MAPA-02: tarjeta del terreno sin iconos: la zona, su franja y las coordenadas. */
    private groundCard(): TipLine[] | null {
        const w = this.state.world;
        const p = this.hover;
        if (!w || !p || this.apart() || this.card.stillFor < ZONE_CARD_MS) return null;
        if (p.x < 0 || p.y < 0 || p.x > w.width || p.y > w.depth) return null;
        const at = `[${w.coords(p.x, p.y).join(', ')}]`;
        if (this.state.fog && !this.state.fog.isRevealed(p.x, p.y))
            return [
                { kind: 'title', text: tr('Sin explorar'), rarity: 'common' },
                { kind: 'sub', text: at },
            ];
        const z = this.zoneAt(p);
        if (!z) return null;
        return [
            { kind: 'title', text: tr(z.name), rarity: 'common' },
            { kind: 'sub', text: tr(z.band) },
            ...(z.safe ? [{ kind: 'text' as const, text: tr('Zona segura: aquí no atacan los monstruos.') }] : []),
            { kind: 'sub', text: at },
        ];
    }

    private updateCursor(): void {
        const w = this.state.world;
        if (
            !w ||
            !this.hover ||
            this.apart() ||
            this.hover.x < 0 ||
            this.hover.y < 0 ||
            this.hover.x > w.width ||
            this.hover.y > w.depth
        ) {
            this.cursorEl.textContent = ' ';
            return;
        }
        const [x, y] = w.coords(this.hover.x, this.hover.y);
        const known = !this.state.fog || this.state.fog.isRevealed(this.hover.x, this.hover.y);
        const zone = known ? this.zoneAt(this.hover) : null;
        this.cursorEl.textContent = `[${x}, ${y}]${zone ? ` · ${zone.name}` : known ? '' : tr(' · sin explorar')}`;
    }

    /** Lista lateral de banderas; la elegida se puede renombrar y borrar. */
    private renderFlags(focus = false): void {
        const flags = this.state.flags;
        this.flagsVersion = this.state.version;
        clear(this.flagList);
        if (!flags || flags.list.length === 0) {
            this.flagList.appendChild(h('p.hint', { text: 'Sin banderas.' }));
            return;
        }
        for (const f of flags.list) {
            const row = h(`div.wm-flag${f.id === this.selected ? '.on' : ''}` as 'div');
            if (f.id === this.selected) {
                const inp = h('input.wm-flag-name', { type: 'text', value: f.name, maxlength: FLAG_NAME_MAX });
                inp.addEventListener('change', () => {
                    flags.rename(f.id, inp.value);
                    this.state.saveFlags();
                });
                inp.addEventListener('keydown', (e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') inp.blur();
                });
                row.append(inp);
                if (focus) setTimeout(() => inp.select(), 0);
            } else {
                const name = h('button.wm-flag-pick', { type: 'button', text: f.name });
                name.addEventListener('click', () => {
                    this.selected = f.id;
                    if (this.view) this.view = { ...this.view, cx: f.x, cy: f.y };
                    this.renderFlags();
                });
                row.append(name);
            }
            const del = h('button.wm-flag-del', { type: 'button', text: '×', title: 'Quitar bandera' });
            del.addEventListener('click', () => this.removeFlag(f.id));
            row.append(del);
            this.flagList.appendChild(row);
        }
    }

    render(): void {
        this.renderFlags();
        this.timer = 0;
    }

    /** Cada fotograma con el mapa abierto (se dibuja a unos 20 Hz). */
    update(dt: number): void {
        if (!this.isOpen) return;
        if (this.flagsVersion !== this.state.version && !this.flagList.contains(document.activeElement))
            this.renderFlags();
        this.timer -= dt;
        this.sinceDraw += dt;
        // PN1-16: mientras los iconos se abren o vuelven, cada fotograma (animación suave).
        if (this.timer > 0 && !this.spreading) return;
        this.timer = 1 / 20;
        this.draw(Math.min(0.1, this.sinceDraw));
        this.sinceDraw = 0;
    }

    /** Colores del tema para el marco (como el minimapa). */
    private decorColors(): MinimapDecorColors {
        const cs = getComputedStyle(this.el);
        return { band: cs.borderTopColor || '#b02a1c', gold: cs.getPropertyValue('--gold').trim() || '#f5b83d' };
    }

    /**
     * PN1-16: sombreado del relieve de lo que se ve, en píxeles de la imagen base. Se rehace al
     * alejarse la vista o cambiar mucho el acercamiento (`RELIEF_SIDE` celdas por lado).
     */
    private drawRelief(ctx: CanvasRenderingContext2D, v: MapView, cw: number, ch: number, ppm: number): void {
        const w = this.state.world!;
        const sample = w.relief ?? w.height;
        if (!sample) return;
        const span = (Math.max(cw, ch) / v.zoom) * 1.6;
        const cell = Math.max(0.5, span / RELIEF_SIDE);
        const t0 = this.relief?.tile;
        const stale =
            !t0 ||
            t0.cell > cell * 1.6 ||
            t0.cell < cell / 1.6 ||
            Math.abs(v.cx - (t0.x0 + (t0.cells * t0.cell) / 2)) > (t0.cells * t0.cell) / 5 ||
            Math.abs(v.cy - (t0.z0 + (t0.cells * t0.cell) / 2)) > (t0.cells * t0.cell) / 5;
        if (stale) {
            // Con celdas grandes la pendiente se suaviza: se refuerza para que se siga leyendo.
            const tile = reliefTile(sample, v.cx, v.cy, RELIEF_SIDE, cell, undefined, Math.min(2.5, Math.max(1, cell / 3)));
            const canvas = this.relief?.canvas ?? document.createElement('canvas');
            canvas.width = tile.cells;
            canvas.height = tile.cells;
            const img = new ImageData(tile.cells, tile.cells);
            img.data.set(tile.rgba);
            canvas.getContext('2d')?.putImageData(img, 0, 0);
            this.relief = { tile, canvas };
        }
        const t = this.relief!.tile;
        const side = t.cells * t.cell;
        ctx.drawImage(this.relief!.canvas, t.x0 * ppm, (w.depth - t.z0 - side) * ppm, side * ppm, side * ppm);
    }

    /** Suelo, costa, relieve, edificios y niebla del mundo exterior. */
    private drawGround(ctx: CanvasRenderingContext2D, w: MapWorld, v: MapView, cw: number, ch: number): void {
        const st = this.state;
        const C = st.def.colors;
        const ppm = st.def.pixelsPerMeter;
        this.base ??= imageCanvas(w.image(), w.backdrop ? BASE_FEATHER_METERS * ppm : 0);
        ctx.save();
        ctx.translate(cw / 2 - v.cx * v.zoom, ch / 2 - (w.depth - v.cy) * v.zoom);
        ctx.scale(v.zoom / ppm, v.zoom / ppm);
        // MAPA-01: la imagen base solo lleva suelo y relieve (se suaviza); lo nítido va en vectores.
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // PN1-16: costa con espuma y senderos con borde, como el minimapa.
        if (w.backdrop) drawBackdrop(ctx, w.backdrop(), ppm, w.depth, true);
        ctx.drawImage(this.base, 0, 0);
        this.drawRelief(ctx, v, cw, ch, ppm);
        if (w.vectors) drawMapVectors(ctx, w.vectors(), C, ppm, w.depth);
        if (st.fog) {
            this.fogLayer.update(st.fog, st.version);
            this.fogLayer.draw(ctx, st.fog, ppm, w.depth);
        }
        ctx.restore();
        this.exploredEl.textContent = st.fog ? tr(`Explorado: ${Math.round(st.fog.explored * 100)} %`) : '';
    }

    private draw(dt = 1 / 20): void {
        const st = this.state;
        const w = st.world;
        const f = st.frame;
        if (!w) return;
        this.view ??= { cx: w.width / 2, cy: w.depth / 2, zoom: st.def.bigMap.zoom };
        if (!w.backdrop && !this.apart()) this.view = clampView(this.view, w.width, w.depth);
        const v = this.view;
        const { w: cw, h: ch, dpr } = this.size();
        if (cw <= 0 || ch <= 0) return;
        const pw = Math.round(cw * dpr);
        const ph = Math.round(ch * dpr);
        if (this.canvas.width !== pw || this.canvas.height !== ph) {
            this.canvas.width = pw;
            this.canvas.height = ph;
        }
        const ctx = this.canvas.getContext('2d')!;
        const C = st.def.colors;

        if (this.panama && w.atlas) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            drawPanama(
                ctx,
                {
                    atlas: w.atlas,
                    discovered: st.regions,
                    hover: this.hoverRegion,
                    player: f && !f.inside ? f.player : null,
                    enIsla: f?.inside === NAVIDAD.nombre,
                    yaw: f ? playerArrowAngle(f, 0) : 0,
                    sea: C.water,
                    playerColor: C.player,
                    zoom: this.atlasZoom,
                },
                cw,
                ch,
            );
            this.exploredEl.textContent = tr(
                `Regiones: ${w.atlas.regions.filter((r) => st.regions.has(r.id)).length} / ${w.atlas.regions.filter((r) => r.kind !== 'pais').length}`,
            );
            const r = this.hoverRegion;
            this.card.refresh([], { player: { x: 0, y: 0 } }, () => {
                if (!r) return null;
                const [name, ...rest] = regionInfo(r, st.regions.has(r.id)).split('\n');
                return [
                    { kind: 'title', text: name ?? '', rarity: 'common' },
                    ...rest.map((text) => ({ kind: 'sub' as const, text })),
                ];
            });
            return;
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = C.fog;
        ctx.fillRect(0, 0, pw, ph);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const apart = this.apart();
        if (apart) {
            // JL-218 y NAV-VIDA-01: un mapa aparte lleva su propio dibujo, con el mismo zoom y arrastre.
            apart.draw(ctx, cw, ch, { x: v.cx, y: v.cy }, v.zoom, 0);
            this.exploredEl.textContent = tr(f?.inside ?? '');
        } else this.drawGround(ctx, w, v, cw, ch);

        const P = (p: Vec): Vec => worldToView(v, p, cw, ch);
        const seen = (p: Vec): boolean => !!apart || !st.fog || st.fog.sees(p.x, p.y);
        const here = (p: Vec): boolean => (apart ? inApart(apart, p) : !f?.inside);
        const s = WORLD_MAP_ICON;
        const icons: MapIcon[] = [];

        // Recopilar todas las etiquetas antes de dibujar para evitar solapamientos.
        interface PendingLabel {
            x: number;
            y: number;
            w: number;
            h: number;
            text: string;
            px: number;
            color: string;
            align: CanvasTextAlign;
            /** Nombre de un icono: va pegado a él o no va. */
            near?: boolean;
            /** Los pueblos llevan el nombre encima. */
            up?: boolean;
            /** Quién elige sitio antes: 0 zonas, 1 misión y banderas, 2 lugares, 3 piedras, 4 personajes. */
            rank: number;
            /** Segundo renglón (la franja de niveles de una zona): se mueve con el nombre. */
            sub?: { text: string; color: string };
        }
        const labels: PendingLabel[] = [];
        const addLabel = (
            text: string,
            x: number,
            y: number,
            px: number,
            color: string,
            align: CanvasTextAlign = 'center',
            rank = 1,
        ) => {
            const lw = measureLabel(ctx, text, px);
            labels.push({ x, y, w: lw, h: px + 2, text, px, color, align, rank, near: rank > 1 });
        };

        // Zonas: contorno y nombre con su franja (se ven aunque no estén exploradas: es geografía conocida).
        // PN1-16: el contorno sigue la costa y el relieve (`zoneShapes`), no círculos.
        if (this.layers.zones && !apart) {
            const shapes = w.zoneShapes?.();
            for (const z of w.zones) {
                const shape = shapes?.shapes.find((q) => q.id === z.id);
                if (shapes && (!shape || !shape.cells)) continue;
                ctx.save();
                const line = z.safe ? 'rgba(143,212,126,.9)' : 'rgba(240,207,138,.8)';
                let c: Vec;
                if (shape) {
                    ctx.translate(cw / 2 - v.cx * v.zoom, ch / 2 + v.cy * v.zoom);
                    ctx.scale(v.zoom, -v.zoom);
                    const path = zonePath(shape);
                    const px = 1 / v.zoom;
                    ctx.fillStyle = z.safe ? 'rgba(143,212,126,.08)' : 'rgba(240,207,138,.05)';
                    ctx.fill(path, 'evenodd');
                    ctx.lineJoin = 'round';
                    ctx.strokeStyle = 'rgba(20,14,6,.55)';
                    ctx.lineWidth = 3.5 * px;
                    ctx.stroke(path);
                    ctx.strokeStyle = line;
                    ctx.setLineDash([7 * px, 4 * px]);
                    ctx.lineWidth = 1.6 * px;
                    ctx.stroke(path);
                    c = P(shape.label!);
                } else {
                    ctx.strokeStyle = line;
                    ctx.setLineDash([6, 4]);
                    ctx.lineWidth = 1.5;
                    let lx = 0;
                    let ly = 0;
                    for (const a of z.areas) {
                        ctx.beginPath();
                        if (a.type === 'circle') {
                            const q = P(a);
                            ctx.arc(q.x, q.y, a.radius * v.zoom, 0, Math.PI * 2);
                            lx += a.x;
                            ly += a.y;
                        } else {
                            const p0 = P({ x: a.x0, y: a.y1 });
                            ctx.rect(p0.x, p0.y, (a.x1 - a.x0) * v.zoom, (a.y1 - a.y0) * v.zoom);
                            lx += (a.x0 + a.x1) / 2;
                            ly += (a.y0 + a.y1) / 2;
                        }
                        ctx.stroke();
                    }
                    c = P({ x: lx / Math.max(1, z.areas.length), y: ly / Math.max(1, z.areas.length) });
                }
                ctx.restore();
                const band = tr(z.band);
                labels.push({
                    ...c,
                    w: Math.max(measureLabel(ctx, z.name, 14), measureLabel(ctx, band, 12)),
                    h: 32,
                    text: z.name,
                    px: 14,
                    color: '#f0cf8a',
                    align: 'center',
                    rank: 0,
                    up: z.safe,
                    sub: { text: band, color: z.safe ? '#8fd47e' : '#ecdfc3' },
                });
            }
        }
        if (f && (!f.inside || apart)) {
            if (this.layers.stones) {
                const stones = apart ? [{ ...apart.stone(), id: 'aparte', name: '', known: true }] : f.stones;
                for (const z of stones) {
                    if (!z.known && !seen(z)) continue;
                    const q = P(z);
                    icons.push({
                        id: `stone:${z.id}`,
                        ...q,
                        paint: (x, y) => drawMarker(ctx, z.known ? 'stone' : 'stoneUnknown', x, y, s, z.known ? C.stone : C.stoneUnknown),
                        name: z.name,
                        nameColor: '#d8c8ff',
                        thing: { ...z, kind: 'stone' },
                    });
                    if (v.zoom >= 2.5 && z.name) addLabel(z.name, q.x, q.y + s * MARKER_HALF + 8, 12, '#d8c8ff', 'center', 3);
                }
            }
            for (const n of f.npcs) {
                if (!seen(n) || !here(n)) continue;
                if (n.merchant ? !this.layers.merchants : !this.layers.npcs) continue;
                const q = P(n);
                const mark = this.layers.quests ? n.marker : null;
                icons.push({
                    id: `npc:${n.id}`,
                    ...q,
                    paint: (x, y) => {
                        drawMarker(ctx, n.merchant ? 'merchant' : 'npc', x, y, s * 0.85, n.merchant ? C.merchant : C.npc);
                        // PN1-16: «!», «?» y «?» apagado, el mismo estado que sobre las cabezas (PN1-05).
                        if (mark) drawQuestMark(ctx, mark, x, y, s * 0.85);
                    },
                    name: n.name,
                    nameColor: '#ecdfc3',
                    thing: { ...n, kind: n.merchant ? 'merchant' : 'npc' },
                });
                if (v.zoom >= 4) addLabel(n.name, q.x, q.y + s * 0.85 * MARKER_HALF + 8, 12, '#ecdfc3', 'center', 4);
            }
            if (this.layers.quests && f.quest && here(f.quest)) {
                const q = P(f.quest);
                if (f.quest.radius) drawQuestArea(ctx, q.x, q.y, f.quest.radius * v.zoom, C.quest);
                icons.push({
                    id: 'quest',
                    ...q,
                    paint: (x, y) => drawMarker(ctx, 'quest', x, y, s * 1.2, C.quest),
                    name: f.quest.label,
                    nameColor: C.quest,
                    thing: { x: f.quest.x, y: f.quest.y, kind: 'quest', name: f.quest.label },
                });
                addLabel(f.quest.label, q.x, q.y - s * 1.2 * MARKER_HALF - 8, 12, C.quest);
            }
            // F09: edificios y puntos de interés del mundo.
            if (this.layers.landmarks) {
                for (const lm of f.landmarks) {
                    if (!here(lm) || !(lm.known || seen(lm))) continue;
                    const q = P(lm);
                    icons.push({
                        id: `lm:${lm.kind}:${Math.round(lm.x)}:${Math.round(lm.y)}`,
                        ...q,
                        paint: (x, y) =>
                            drawMarker(ctx, lm.kind as import('./mapDraw').MarkerKind, x, y, s * 1.1, C.stone),
                        thing: lm,
                        ...(lm.name ? { name: tr(lm.name), nameColor: '#d8c8ff' } : {}),
                    });
                    if (v.zoom >= 3 && lm.name) addLabel(tr(lm.name), q.x, q.y + s * 1.1 * MARKER_HALF + 8, 12, '#d8c8ff', 'center', 2);
                }
            }
        }
        if (this.layers.flags && !apart) {
            for (const fl of st.flags?.list ?? []) {
                const q = P(fl);
                icons.push({
                    id: `flag:${fl.id}`,
                    ...q,
                    paint: (x, y) => drawMarker(ctx, 'flag', x, y, s * (fl.id === this.selected ? 1.3 : 1), C.flag),
                    name: fl.name,
                    nameColor: '#ffd2cc',
                    thing: { x: fl.x, y: fl.y, kind: 'flag', name: fl.name },
                });
                addLabel(fl.name, q.x + 10, q.y - 12, 12, '#ffd2cc', 'left');
            }
        }

        // PN1-16: los iconos en el mismo sitio o muy cerca se abren en corro bajo el ratón y vuelven al quitarlo.
        const eased = easeOffsets(this.offsets, spreadTargets(icons, this.hoverPx, spreadOptionsFor(s)), dt);
        this.offsets = eased.offsets;
        this.spreading = eased.moving;
        const open = icons.filter((ic) => {
            const o = this.offsets.get(ic.id)!;
            return Math.abs(o.x) + Math.abs(o.y) > 0.5;
        });
        const openIds = new Set(open.map((ic) => ic.id));
        // Etiquetas: con un montón abierto, las suyas mandan y las de sus iconos en reposo se callan.
        const shownLabels = open.length ? labels.filter((lb) => !open.some((ic) => Math.hypot(lb.x - ic.x, lb.y - ic.y) < 24)) : labels;

        // Los iconos debajo de los nombres: un vecino no tapa el nombre de la cripta (MAPA-NIEBLA-01).
        for (const ic of icons) if (!openIds.has(ic.id)) ic.paint(ic.x, ic.y);

        // Evitar solapamientos y dibujar todas las etiquetas.
        // UI-PUL-04: en orden de prioridad y sin pisarse; la que no cabe no se dibuja.
        // REVISION-07: tampoco tapan los iconos que están en reposo.
        shownLabels.sort((a, b) => a.rank - b.rank || Number(b.up ?? false) - Number(a.up ?? false));
        const inPlace = icons.filter((ic) => !openIds.has(ic.id)).map((ic) => ({ x: ic.x, y: ic.y, half: s * 1.2 }));
        const laid = layoutLabels(labelsFullyInsideViewport(shownLabels, cw, ch), 2, 4, inPlace);
        for (const lb of labelsFullyInsideViewport(laid, cw, ch)) {
            drawLabel(ctx, lb.text, lb.x, lb.sub ? lb.y - 8 : lb.y, lb.px, lb.color, lb.align);
            if (lb.sub) drawLabel(ctx, lb.sub.text, lb.x, lb.y + 9, 12, lb.sub.color, lb.align);
        }

        if (open.length) {
            // Hilo fino desde el sitio real hasta el icono abierto, y su nombre al lado.
            ctx.save();
            ctx.strokeStyle = 'rgba(255,240,200,.55)';
            ctx.lineWidth = 1;
            for (const ic of open) {
                const o = this.offsets.get(ic.id)!;
                ctx.beginPath();
                ctx.moveTo(ic.x, ic.y);
                ctx.lineTo(ic.x + o.x, ic.y + o.y);
                ctx.stroke();
            }
            ctx.fillStyle = 'rgba(255,240,200,.9)';
            ctx.beginPath();
            ctx.arc(open[0]!.x, open[0]!.y, 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            for (const ic of open) {
                const o = this.offsets.get(ic.id)!;
                ic.paint(ic.x + o.x, ic.y + o.y);
                if (ic.name && !this.spreading) drawLabel(ctx, ic.name, ic.x + o.x, ic.y + o.y + s * 1.1 * MARKER_HALF + 8, 12, ic.nameColor ?? '#ecdfc3');
            }
        }

        if (f && (!f.inside || apart)) {
            const q = P(f.player);
            drawMarker(ctx, 'player', q.x, q.y, s * 1.2, C.player, playerArrowAngle(f, 0));
        }

        // MAPA-02: la tarjeta de lo que hay bajo el ratón, donde el icono se ve (también abierto en corro).
        const spots = icons.map((ic) => {
            const o = this.offsets.get(ic.id) ?? { x: 0, y: 0 };
            return { x: ic.x + o.x, y: ic.y + o.y, r: s * 1.5, thing: ic.thing };
        });
        this.card.refresh(
            spots,
            (x, y) => ({
                player: f?.player ?? { x, y },
                coords: apart ? undefined : w.coords,
                zone: apart ? null : this.zoneAt({ x, y }),
            }),
            // Con un corro abierto, el ratón está escogiendo un icono: el terreno se calla.
            () => (open.length ? null : this.groundCard()),
        );

        // PN1-16: viñeta, escala y marco del tema, como el minimapa (en píxeles del lienzo).
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        drawVignette(ctx, pw, ph);
        drawScaleBar(ctx, pw, ph, dpr, v.zoom * dpr);
        drawFrame(ctx, pw, ph, dpr, this.decorColors());
    }
}
