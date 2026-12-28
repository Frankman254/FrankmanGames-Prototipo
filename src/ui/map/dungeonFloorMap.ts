// Mapa del piso de la mazmorra (DUN-06): se abre con tecla M dentro de la cripta.
// Muestra la rejilla del piso con niebla de guerra, el jugador, los enemigos,
// las escaleras de subida y bajada, el hilo de retorno y los cofres (abiertos/cerrados).
// Reutiliza la lógica de interiorPixels y FogOfWar del sistema de interiores.
import { tr } from '../../i18n';
import { button, h } from '../menus/dom';
import { Panel } from '../menus/panel';
import type { UiContext } from '../menus/context';
import type { KeyValueStore } from '../menus/saveStore';
import { interiorPixels, type InteriorColors } from './interiorMap';
import { drawLabel, drawMarker } from './mapDraw';
import { playerArrowAngle } from './mapLogic';
import { fitZoom, floorView, MAX_FLOOR_ZOOM } from './floorView';
import type { MapState } from './mapState';
import { MapCard } from './mapCard';
import type { ThingSpot } from './mapThings';
import { zoomButtons } from './zoomButtons';

/** Colores del mapa del piso. */
const DUNGEON_COLORS: InteriorColors = { floor: [120, 110, 90], wall: [50, 42, 32] };

/** Colores de los marcadores del piso. */
const MARKER_COLORS = {
    down: '#e8a84c',
    up: '#6cb4ee',
    return: '#a8e84c',
    chest: '#f5d060',
    chestOpened: '#8a8a6a',
};

const FEATURE_SYMBOL = { down: '↓', up: '↑', return: '↩' } as const;

export class DungeonFloorMap extends Panel {
    private readonly canvas: HTMLCanvasElement;
    private readonly infoEl: HTMLElement;
    private baseCanvas: HTMLCanvasElement | null = null;
    private baseKey = '';
    private timer = 0;
    private readonly card: MapCard;
    private dmZoom = 1;
    /** Al abrir (y con «Centrar en mí») se acerca hasta lo que se haya descubierto. */
    private fitPending = true;
    private dmPanX = 0;
    private dmPanY = 0;

    constructor(
        ctx: UiContext,
        private readonly state: MapState,
        private readonly store: KeyValueStore,
        onClose: () => void,
    ) {
        super(ctx, 'Mapa del piso', 'panel-dungeonmap', onClose);
        this.canvas = h('canvas.dm-canvas');
        this.infoEl = h('div.dm-info');
        const side = h(
            'div.dm-side',
            null,
            h('h4', { text: 'Leyenda' }),
            h('div.dm-legend', null,
                this.legendItem(FEATURE_SYMBOL.down, 'Escalera de bajada', MARKER_COLORS.down),
                this.legendItem(FEATURE_SYMBOL.up, 'Escalera de subida', MARKER_COLORS.up),
                this.legendItem(FEATURE_SYMBOL.return, 'Hilo de retorno', MARKER_COLORS.return),
                this.legendItem('◆', 'Cofre cerrado', MARKER_COLORS.chest),
                this.legendItem('◆', 'Cofre abierto', MARKER_COLORS.chestOpened),
            ),
            this.infoEl,
            h('p.hint', { text: 'Rueda: zoom · arrastrar: mover' }),
            button('Centrar en mí', () => this.center(), 'small'),
        );
        this.body.appendChild(
            h('div.dm-wrap', null, h('div.dm-view', null, this.canvas, zoomButtons((k) => this.zoomBy(k), () => this.center())), side),
        );
        this.card = new MapCard(this.canvas, () => ctx.tooltip);
        this.bindCanvas();
    }

    private legendItem(symbol: string, label: string, color: string): HTMLElement {
        const icon = h('span.dm-legend-icon', { text: symbol });
        icon.style.color = color;
        return h('div.dm-legend-item', null, icon, h('span', { text: label }));
    }

    override open(): void {
        super.open();
        this.ctx.windows.center(this.el);
        this.center();
        this.timer = 0;
    }

    private center(): void {
        this.dmPanX = 0;
        this.dmPanY = 0;
        this.fitPending = true;
        this.timer = 0;
    }

    private zoomBy(k: number): void {
        this.dmZoom = Math.min(MAX_FLOOR_ZOOM, Math.max(0.3, this.dmZoom * k));
        this.timer = 0;
    }

    private size(): { w: number; h: number; dpr: number } {
        const r = this.canvas.getBoundingClientRect();
        const scale = this.canvas.offsetWidth > 0 ? r.width / this.canvas.offsetWidth : 1;
        return { w: this.canvas.offsetWidth, h: this.canvas.offsetHeight, dpr: (window.devicePixelRatio || 1) * scale };
    }

    private local(e: { clientX: number; clientY: number }): { x: number; y: number } {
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
                this.zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2);
            },
            { passive: false },
        );
        c.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            c.setPointerCapture(e.pointerId);
            const start = this.local(e);
            const startPanX = this.dmPanX;
            const startPanY = this.dmPanY;
            const move = (ev: PointerEvent) => {
                const p = this.local(ev);
                this.dmPanX = startPanX + (p.x - start.x);
                this.dmPanY = startPanY + (p.y - start.y);
                this.timer = 0;
            };
            const up = (ev: PointerEvent) => {
                c.releasePointerCapture(ev.pointerId);
                c.removeEventListener('pointermove', move);
                c.removeEventListener('pointerup', up);
                c.removeEventListener('pointercancel', up);
            };
            c.addEventListener('pointermove', move);
            c.addEventListener('pointerup', up);
            c.addEventListener('pointercancel', up);
        });
    }

    render(): void {
        this.timer = 0;
    }

    update(dt: number): void {
        if (!this.isOpen) return;
        this.timer -= dt;
        if (this.timer > 0) return;
        this.timer = 1 / 20;
        this.draw();
    }

    private draw(): void {
        const f = this.state.frame;
        if (!f || !f.inside || !f.interiorGrid) return;
        const g = f.interiorGrid;
        const C = this.state.def.colors;

        const { w: cw, h: ch, dpr } = this.size();
        if (cw <= 0 || ch <= 0) return;
        const pw = Math.round(cw * dpr);
        const ph = Math.round(ch * dpr);
        if (this.canvas.width !== pw || this.canvas.height !== ph) {
            this.canvas.width = pw;
            this.canvas.height = ph;
        }
        const ctx = this.canvas.getContext('2d')!;
        // Todo se dibuja en píxeles de la interfaz: los mismos en los que se arrastra.
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = C.fog;
        ctx.fillRect(0, 0, cw, ch);

        // Niebla de guerra del interior.
        const fog = this.state.interiors.fogFor(f.inside, g);
        const key = `${f.inside}|${g.cols}x${g.rows}|${this.state.version}`;
        if (this.baseKey !== key) {
            this.baseKey = key;
            const c = (this.baseCanvas ??= document.createElement('canvas'));
            c.width = g.cols;
            c.height = g.rows;
            const img = new ImageData(interiorPixels(g, fog, DUNGEON_COLORS), g.cols, g.rows);
            c.getContext('2d')!.putImageData(img, 0, 0);
        }

        if (this.fitPending) {
            this.fitPending = false;
            this.dmZoom = fitZoom(g, (c, r) => fog.isCellRevealed(c, r), f.player, { w: cw, h: ch });
        }
        const view = floorView(g, f.player, { w: cw, h: ch }, this.dmZoom, { x: this.dmPanX, y: this.dmPanY });
        const toScreen = view.toScreen;
        // La fila 0 de la imagen es la de menor y, que en pantalla va abajo.
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        const corner = toScreen({ x: g.originX, y: g.originY });
        ctx.translate(corner.x, corner.y);
        ctx.scale(view.pixelsPerMeter, -view.pixelsPerMeter);
        ctx.drawImage(this.baseCanvas!, 0, 0, g.cols * g.cellSize, g.rows * g.cellSize);
        ctx.restore();

        // Marcadores: solo lo que cae en suelo ya descubierto, como en el minimapa.
        const s = 9;
        const spots: ThingSpot[] = [];
        const seen = (p: { x: number; y: number }): boolean => fog.isRevealed(p.x - g.originX, p.y - g.originY);

        // Enemigos.
        for (const e of f.enemies) {
            if (!seen(e)) continue;
            const q = toScreen(e);
            if (q.x > -20 && q.x < cw + 20 && q.y > -20 && q.y < ch + 20) {
                drawMarker(ctx, 'enemy', q.x, q.y, s * 0.8, e.color);
                spots.push({ x: q.x, y: q.y, r: s, thing: { ...e, kind: 'enemy' } });
            }
        }

        // Botín.
        for (const l of f.loot) {
            if (!seen(l)) continue;
            const q = toScreen(l);
            if (q.x > -20 && q.x < cw + 20 && q.y > -20 && q.y < ch + 20) {
                drawMarker(ctx, 'loot', q.x, q.y, s * 0.7, C.loot);
                spots.push({ x: q.x, y: q.y, r: s, thing: { ...l, kind: 'loot' } });
            }
        }

        // Puntos de interés del dungeon.
        const features = f.dungeonFeatures ?? [];
        for (const feat of features) {
            // Creador (2026-11-25): escaleras y cofres se ven solo tras descubrir su sitio.
            if (!seen(feat)) continue;
            const q = toScreen(feat);
            if (q.x < -30 || q.x > cw + 30 || q.y < -30 || q.y > ch + 30) continue;
            // Los mismos símbolos de la leyenda: con letreros se pisaban unos a otros.
            const at = { x: q.x, y: q.y };
            spots.push({ ...at, r: s * 1.4, thing: feat });
            if (feat.kind === 'chest')
                drawMarker(ctx, 'loot', at.x, at.y, s, feat.opened ? MARKER_COLORS.chestOpened : MARKER_COLORS.chest);
            else {
                const kind = feat.kind as keyof typeof FEATURE_SYMBOL;
                if (kind in FEATURE_SYMBOL) drawLabel(ctx, FEATURE_SYMBOL[kind], at.x, at.y, 26, MARKER_COLORS[kind]);
            }
        }

        // El jugador va en su sitio del mapa: al arrastrar se mueve con él.
        const me = toScreen(f.player);
        drawMarker(ctx, 'player', me.x, me.y, s * 1.2, C.player, playerArrowAngle(f, 0));

        this.card.refresh(spots, { player: f.player });

        // Info del piso.
        const floorNum = f.dungeonFloor != null ? f.dungeonFloor + 1 : '?';
        this.infoEl.textContent = /piso/i.test(f.inside) ? f.inside : `${f.inside} · ${tr(`Piso ${floorNum}`)}`;
        if (this.state.interiors) {
            const fogPct = Math.round(fog.explored * 100);
            this.infoEl.textContent += ` · ${tr(`Explorado: ${fogPct} %`)}`;
        }
    }
}
