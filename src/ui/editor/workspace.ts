// La interfaz del editor: barra de arriba, piezas a la izquierda, propiedades y lista a la derecha, y una
// línea abajo que dice qué hace cada tecla en este momento. Sólo dibuja `WorkspaceState` y avisa por
// `WorkspaceActions`; la lógica está en index.ts.
import './workspace.css';
import type { Field } from '../../editor/doc';
import type { SceneKind } from '../../editor/sceneDoc';
import { h } from './dom';
import { edIcon, type EditorIcon } from './editorIcons';
import { guideBody } from './guide';

const SCENE_ICON: Record<SceneKind, EditorIcon> = { mundo: 'tree', mazmorra: 'door', propio: 'map', interior: 'house' };
const SCENE_NAME: Record<SceneKind, string> = {
    mundo: 'Mundo',
    mazmorra: 'Mazmorra',
    propio: 'Mapa propio',
    interior: 'Interior',
};

export type WorkspaceTool = 'select' | 'move' | 'rotate' | 'scale' | 'add' | 'paint';

export interface Card {
    id: string;
    name: string;
    icon: EditorIcon;
    sub?: string;
    /** Pieza del catálogo de la que se dibuja la miniatura. */
    thumb?: string;
}

export interface WorkspaceState {
    scene: { kind: SceneKind; label: string };
    tool: WorkspaceTool;
    selected: { key: string; label: string; icon: EditorIcon; note?: string } | null;
    fields: Field[];
    can: { remove: boolean; duplicate: boolean; rotate: boolean; scale: boolean };
    objects: Array<{ key: string; label: string; icon: EditorIcon; hidden?: boolean }>;
    objectsTotal: number;
    objectSearch: string;
    layers: Array<{ id: string; label: string; on: boolean }>;
    showGrid: boolean;
    daylight: boolean;
    snap: boolean;
    categories: Array<{ id: string; label: string; icon: EditorIcon }>;
    category: string;
    cards: Card[];
    cardSearch: string;
    picked: string | null;
    brush: { mode: string; radius: number; modes: Array<{ id: string; label: string; color: string }> };
    zones: { index: number; list: Array<{ index: number; name: string }> } | null;
    map: { nombre: string; abierto: boolean; size: string; warnings: string[] } | null;
    undoLabel: string | null;
    redoLabel: string | null;
    dirty: number;
    status: string;
    hint: string;
    playing: boolean;
    canPlay: boolean;
}

export interface WorkspaceActions {
    close(): void;
    tool(t: WorkspaceTool): void;
    layer(id: string, on: boolean): void;
    grid(on: boolean): void;
    daylight(on: boolean): void;
    snap(on: boolean): void;
    field(name: string, value: number): void;
    remove(): void;
    duplicate(): void;
    focus(): void;
    toggleHidden(key: string): void;
    selectFromList(key: string): void;
    objectSearch(q: string): void;
    category(id: string): void;
    cardSearch(q: string): void;
    pick(id: string): void;
    brushMode(id: string): void;
    brushRadius(r: number): void;
    zone(index: number): void;
    mapName(n: string): void;
    mapOpen(on: boolean): void;
    undo(): void;
    redo(): void;
    save(): void;
    exportJson(): void;
    play(): void;
    stop(): void;
    maps(): void;
    /** Miniatura de una pieza, si ya está hecha. */
    thumb(id: string): string | null;
}

export interface MapChoice {
    id: string;
    label: string;
    sub: string;
    current: boolean;
}

const TOOLS: Array<[WorkspaceTool, string, string]> = [
    ['select', 'Elegir', 'Q'],
    ['move', 'Mover', 'G'],
    ['rotate', 'Girar', 'R'],
    ['scale', 'Tamaño', 'S'],
    ['paint', 'Pincel', 'B'],
];

export class EditorWorkspace {
    readonly el: HTMLElement;
    readonly viewport: HTMLElement;
    private readonly bar: HTMLElement;
    private readonly assets: HTMLElement;
    private readonly inspector: HTMLElement;
    private readonly hierarchy: HTMLElement;
    private readonly footer: HTMLElement;
    private readonly hud: HTMLElement;
    private readonly toast: HTMLElement;
    private toastTimer = 0;
    private keys = new Map<HTMLElement, string>();
    private modal: { el: HTMLElement; cancel?: () => void } | null = null;

    constructor(
        parent: HTMLElement,
        private readonly act: WorkspaceActions,
    ) {
        this.bar = h('header', { class: 'ed-toolbar' });
        this.assets = h('aside', { class: 'ed-assets' });
        this.inspector = h('section', { class: 'ed-inspector' });
        this.hierarchy = h('section', { class: 'ed-hierarchy' });
        this.hud = h('div', { class: 'ed-hud', hidden: true });
        this.toast = h('div', { class: 'ed-toast', hidden: true });
        this.viewport = h('div', { class: 'ed-viewport', 'data-role': 'viewport' }, this.hud, this.toast);
        this.footer = h('footer', { class: 'ed-footer' });
        this.el = h(
            'div',
            { class: 'ed-workspace', hidden: true },
            this.bar,
            h(
                'div',
                { class: 'ed-main' },
                this.assets,
                this.viewport,
                h('aside', { class: 'ed-side' }, this.inspector, this.hierarchy),
            ),
            this.footer,
        );
        parent.append(this.el);
    }

    setVisible(on: boolean): void {
        this.el.hidden = !on;
        if (!on) this.closeDialog();
    }

    /** Línea grande sobre el mapa mientras se mueve, gira o escala con el teclado. */
    setHud(text: string | null): void {
        this.hud.hidden = text === null;
        if (text !== null) this.hud.textContent = text;
    }

    /** Llegó una miniatura: se cambia sólo su dibujo, para no quitarle la tarjeta a quien la está pulsando. */
    setThumb(id: string, url: string): void {
        for (const c of this.assets.querySelectorAll<HTMLElement>('[data-thumb]'))
            if (c.dataset['thumb'] === id)
                c.firstElementChild?.replaceWith(h('img', { src: url, alt: '', draggable: 'false' }));
    }

    /** Miniaturas que faltan en las tarjetas que se ven ahora. */
    visibleThumbs(): string[] {
        const box = this.assets.querySelector('.ed-cards')?.getBoundingClientRect();
        if (!box) return [];
        return [...this.assets.querySelectorAll<HTMLElement>('[data-thumb]')]
            .filter((c) => {
                const r = c.getBoundingClientRect();
                return r.bottom > box.top - 60 && r.top < box.bottom + 200 && c.firstElementChild?.tagName !== 'IMG';
            })
            .map((c) => c.dataset['thumb']!);
    }

    notify(text: string, kind: 'info' | 'warn' = 'info'): void {
        this.toast.textContent = text;
        this.toast.className = `ed-toast ${kind}`;
        this.toast.hidden = false;
        window.clearTimeout(this.toastTimer);
        this.toastTimer = window.setTimeout(() => (this.toast.hidden = true), kind === 'warn' ? 6000 : 3200);
    }

    // ---- Dibujo ---------------------------------------------------------------

    render(s: WorkspaceState): void {
        this.part(
            this.bar,
            [
                s.scene,
                s.tool,
                s.snap,
                s.showGrid,
                s.daylight,
                s.layers,
                s.undoLabel,
                s.redoLabel,
                s.dirty,
                s.playing,
                s.canPlay,
            ],
            () => this.drawBar(s),
        );
        this.el.classList.toggle('playing', s.playing);
        this.part(
            this.assets,
            [s.scene.kind, s.categories, s.category, s.cards, s.picked, s.tool === 'paint', s.brush, s.zones],
            () => this.drawAssets(s),
        );
        this.part(this.inspector, [s.selected, s.fields.map((f) => f.name), s.can, s.map], () => this.drawInspector(s));
        for (const f of s.fields) {
            const input = this.inspector.querySelector<HTMLInputElement>(`input[data-field="${f.name}"]`);
            if (input && document.activeElement !== input) input.value = String(Math.round(f.value * 100) / 100);
        }
        this.part(this.hierarchy, [s.objects, s.objectsTotal, s.selected?.key], () => this.drawList(s));
        this.part(this.footer, [s.status, s.hint, s.dirty], () => this.drawFooter(s));
    }

    /** Rehace una parte sólo si cambió lo suyo, sin perder el foco ni el desplazamiento. */
    private part(el: HTMLElement, deps: unknown, draw: () => HTMLElement[]): void {
        const key = JSON.stringify(deps);
        if (this.keys.get(el) === key) return;
        this.keys.set(el, key);
        const focus = el.contains(document.activeElement) ? (document.activeElement as HTMLInputElement) : null;
        const id = focus?.dataset['keep'];
        const caret = id ? focus!.selectionStart : null;
        const scroll = [...el.querySelectorAll('[data-scroll]')].map((e) => e.scrollTop);
        el.replaceChildren(...draw());
        el.querySelectorAll('[data-scroll]').forEach((e, i) => (e.scrollTop = scroll[i] ?? 0));
        if (id) {
            const again = el.querySelector<HTMLInputElement>(`[data-keep="${id}"]`);
            again?.focus();
            if (caret !== null) again?.setSelectionRange(caret, caret);
        }
    }

    private button(
        icon: EditorIcon,
        title: string,
        run: () => void,
        o: { label?: string; on?: boolean; off?: boolean; role?: string; cls?: string; tool?: string } = {},
    ): HTMLElement {
        return h(
            'button',
            {
                type: 'button',
                class: `ed-btn${o.on ? ' on' : ''}${o.cls ? ` ${o.cls}` : ''}`,
                title,
                'aria-pressed': o.on === undefined ? undefined : String(o.on),
                disabled: o.off,
                'data-role': o.role,
                'data-tool': o.tool,
                on: {
                    click: (e) => {
                        // Que la barra espaciadora o Intro no vuelvan a pulsarlo mientras se edita.
                        (e.currentTarget as HTMLElement).blur();
                        run();
                    },
                },
            },
            h('i', { html: edIcon(icon) }),
            o.label ? h('span', {}, o.label) : null,
        );
    }

    private drawBar(s: WorkspaceState): HTMLElement[] {
        const a = this.act;
        const sceneIcon: EditorIcon = SCENE_ICON[s.scene.kind];
        if (s.playing)
            return [
                h('strong', { class: 'ed-scene-name' }, `Probando ${s.scene.label}`),
                h('span', { class: 'ed-gap' }),
                this.button('stop', 'Volver al editor (Esc)', a.stop, {
                    label: 'Volver al editor',
                    role: 'stop-btn',
                    cls: 'main',
                }),
            ];
        return [
            h(
                'button',
                {
                    type: 'button',
                    class: 'ed-scene',
                    title: 'Cambiar de mapa o crear uno nuevo',
                    'data-role': 'maps',
                    on: { click: () => a.maps() },
                },
                h('i', { html: edIcon(sceneIcon, 20) }),
                h('span', {}, h('small', {}, SCENE_NAME[s.scene.kind]), s.scene.label),
                h('b', {}, '▾'),
            ),
            h(
                'div',
                { class: 'ed-group', role: 'toolbar', 'aria-label': 'Herramientas' },
                TOOLS.map(([t, label, k]) =>
                    this.button(t, `${label} (${k})`, () => a.tool(t), { label, on: s.tool === t, tool: t }),
                ),
            ),
            h(
                'div',
                { class: 'ed-group' },
                this.button('undo', s.undoLabel ? `Deshacer: ${s.undoLabel} (Ctrl+Z)` : 'Nada que deshacer', a.undo, {
                    off: !s.undoLabel,
                    role: 'undo',
                }),
                this.button('redo', s.redoLabel ? `Rehacer: ${s.redoLabel} (Ctrl+Y)` : 'Nada que rehacer', a.redo, {
                    off: !s.redoLabel,
                    role: 'redo',
                }),
            ),
            h(
                'div',
                { class: 'ed-group' },
                this.button('snap', 'Saltos exactos: medio metro y 15 grados', () => a.snap(!s.snap), {
                    on: s.snap,
                    role: 'snap',
                }),
                this.button('sun', 'Trabajar con luz de día', () => a.daylight(!s.daylight), {
                    on: s.daylight,
                    role: 'daylight',
                }),
                this.button('grid', 'Ver por dónde se puede caminar', () => a.grid(!s.showGrid), {
                    on: s.showGrid,
                    role: 'grid',
                }),
                h(
                    'details',
                    { class: 'ed-drop' },
                    h(
                        'summary',
                        { class: 'ed-btn', title: 'Qué se ve y se puede elegir' },
                        h('i', { html: edIcon('layers') }),
                    ),
                    h(
                        'div',
                        {},
                        s.layers.map((l) =>
                            h(
                                'label',
                                { 'data-cat': l.id },
                                h('input', {
                                    type: 'checkbox',
                                    checked: l.on,
                                    on: { change: (e) => a.layer(l.id, (e.target as HTMLInputElement).checked) },
                                }),
                                l.label,
                            ),
                        ),
                    ),
                ),
            ),
            h('span', { class: 'ed-gap' }),
            s.canPlay
                ? this.button('play', 'Jugar este mapa con tu personaje (P)', a.play, {
                      label: 'Probar',
                      role: 'play-btn',
                  })
                : null,
            this.button('save', 'Guardar los cambios (Ctrl+S)', a.save, {
                label: s.dirty ? `Guardar (${s.dirty})` : 'Guardado',
                off: !s.dirty,
                role: 'save',
                cls: s.dirty ? 'main' : '',
            }),
            this.button('exportar', 'Descargar los archivos cambiados', a.exportJson, {
                off: !s.dirty,
                role: 'export',
            }),
            this.button('help', 'Guía de uso (F1)', () => this.showGuide(), { role: 'help' }),
            this.button('close', 'Salir del editor', a.close, { role: 'close' }),
        ].filter((e): e is HTMLElement => e !== null);
    }

    private search(value: string, placeholder: string, keep: string, run: (q: string) => void): HTMLElement {
        return h(
            'label',
            { class: 'ed-search' },
            h('i', { html: edIcon('search', 16) }),
            h('input', {
                type: 'text',
                value,
                placeholder,
                spellcheck: 'false',
                'data-keep': keep,
                on: { input: (e) => run((e.target as HTMLInputElement).value) },
            }),
        );
    }

    private drawAssets(s: WorkspaceState): HTMLElement[] {
        const a = this.act;
        if (s.tool === 'paint')
            return [
                h('h2', {}, s.scene.kind === 'propio' ? 'Pintar el suelo' : 'Por dónde se camina'),
                h(
                    'div',
                    { class: 'ed-brush' },
                    s.brush.modes.map((m) =>
                        h(
                            'button',
                            {
                                type: 'button',
                                class: `ed-swatch${m.id === s.brush.mode ? ' on' : ''}`,
                                'data-brush': m.id,
                                on: { click: () => a.brushMode(m.id) },
                            },
                            h('i', { style: `background:${m.color}` }),
                            m.label,
                        ),
                    ),
                ),
                h(
                    'label',
                    { class: 'ed-range' },
                    h('span', {}, `Tamaño del pincel: ${s.brush.radius} m`),
                    h('input', {
                        type: 'range',
                        min: 0.5,
                        max: 12,
                        step: 0.5,
                        value: s.brush.radius,
                        'data-keep': 'radius',
                        on: { change: (e) => a.brushRadius(Number((e.target as HTMLInputElement).value)) },
                    }),
                ),
                h('p', { class: 'ed-note' }, 'Mantén el clic y arrastra. La rueda con Mayús cambia el tamaño.'),
            ];
        if (s.scene.kind === 'interior')
            return [
                h('h2', {}, 'Muebles de la sala'),
                h(
                    'p',
                    { class: 'ed-note' },
                    'Elige un mueble o una columna para moverlo, girarlo, cambiar su tamaño, duplicarlo o quitarlo. Con el pincel marcas por dónde se camina.',
                ),
            ];
        return [
            h('h2', {}, 'Piezas'),
            this.search(s.cardSearch, 'Buscar pieza…', 'cards', a.cardSearch),
            h(
                'div',
                { class: 'ed-assets-body' },
                h(
                    'nav',
                    { class: 'ed-cats', 'data-scroll': true },
                    s.categories.map((c) =>
                        h(
                            'button',
                            {
                                type: 'button',
                                class: c.id === s.category ? 'on' : '',
                                title: c.label,
                                'data-cat': c.id,
                                on: { click: () => a.category(c.id) },
                            },
                            h('i', { html: edIcon(c.icon, 22) }),
                            h('span', {}, c.label),
                        ),
                    ),
                ),
                h(
                    'div',
                    { class: 'ed-cards', 'data-scroll': true, 'data-role': 'assets-grid' },
                    s.cards.length === 0 ? h('p', { class: 'ed-note' }, 'No hay piezas con ese nombre.') : null,
                    s.cards.map((c) => {
                        const img = c.thumb ? this.act.thumb(c.thumb) : null;
                        return h(
                            'button',
                            {
                                type: 'button',
                                class: `ed-asset-card${s.picked === c.id ? ' on' : ''}`,
                                title: c.sub ? `${c.name} · ${c.sub}` : c.name,
                                'data-asset': c.id,
                                'data-thumb': c.thumb,
                                on: { click: () => a.pick(c.id) },
                            },
                            img
                                ? h('img', { src: img, alt: '', draggable: 'false' })
                                : h('i', { html: edIcon(c.icon, 34) }),
                            h('span', {}, c.name),
                            c.sub ? h('small', {}, c.sub) : null,
                        );
                    }),
                ),
            ),
            ...(s.zones
                ? [
                      h(
                          'label',
                          { class: 'ed-row' },
                          h('span', {}, 'Las áreas y personajes nuevos van en'),
                          h(
                              'select',
                              { on: { change: (e) => a.zone(Number((e.target as HTMLSelectElement).value)) } },
                              s.zones.list.map((z) =>
                                  h('option', { value: z.index, selected: z.index === s.zones!.index }, z.name),
                              ),
                          ),
                      ),
                  ]
                : []),
        ];
    }

    private drawInspector(s: WorkspaceState): HTMLElement[] {
        const a = this.act;
        const out: HTMLElement[] = [];
        if (s.selected) {
            out.push(
                h(
                    'h2',
                    { class: 'ed-sel' },
                    h('i', { html: edIcon(s.selected.icon, 22) }),
                    h('span', {}, s.selected.label),
                ),
                h(
                    'div',
                    { class: 'ed-fields' },
                    s.fields.map((f) =>
                        h(
                            'label',
                            {},
                            h('span', {}, f.label),
                            h('input', {
                                type: 'number',
                                step: f.step,
                                value: Math.round(f.value * 100) / 100,
                                'data-field': f.name,
                                on: {
                                    change: (e) => {
                                        const el = e.target as HTMLInputElement;
                                        if (el.value !== '') a.field(f.name, Number(el.value));
                                    },
                                },
                            }),
                        ),
                    ),
                ),
                h(
                    'div',
                    { class: 'ed-group' },
                    this.button('focus', 'Llevar la cámara a la pieza (F)', a.focus, { role: 'focus' }),
                    this.button('duplicate', 'Duplicar y mover la copia (Mayús+D)', a.duplicate, {
                        label: 'Duplicar',
                        off: !s.can.duplicate,
                        role: 'duplicate',
                    }),
                    this.button('trash', 'Borrar (Supr)', a.remove, {
                        label: 'Borrar',
                        off: !s.can.remove,
                        role: 'remove',
                        cls: 'bad',
                    }),
                ),
            );
            if (s.selected.note) out.push(h('p', { class: 'ed-note' }, s.selected.note));
            return out;
        }
        if (s.map) {
            const m = s.map;
            out.push(
                h('h2', { class: 'ed-sel' }, h('i', { html: edIcon('map', 22) }), h('span', {}, 'Este mapa')),
                h(
                    'label',
                    { class: 'ed-row' },
                    h('span', {}, 'Nombre'),
                    h('input', {
                        type: 'text',
                        value: m.nombre,
                        maxlength: 40,
                        'data-role': 'map-name',
                        on: { change: (e) => a.mapName((e.target as HTMLInputElement).value) },
                    }),
                ),
                h('p', { class: 'ed-note' }, m.size),
                h(
                    'label',
                    { class: 'ed-check' },
                    h('input', {
                        type: 'checkbox',
                        checked: m.abierto,
                        'data-role': 'map-open',
                        on: { change: (e) => a.mapOpen((e.target as HTMLInputElement).checked) },
                    }),
                    h(
                        'span',
                        {},
                        'Abierto a los jugadores',
                        h('small', {}, 'Sale en la Piedra Pintada de Villa Raspadura'),
                    ),
                ),
                ...m.warnings.map((w) => h('p', { class: 'ed-warn' }, h('i', { html: edIcon('warn', 16) }), w)),
            );
            return out;
        }
        return [
            h('h2', { class: 'ed-sel' }, h('i', { html: edIcon('select', 22) }), h('span', {}, 'Nada elegido')),
            h(
                'p',
                { class: 'ed-note' },
                'Haz clic en una pieza del mapa para verla aquí, o escoge una a la izquierda para ponerla.',
            ),
        ];
    }

    private drawList(s: WorkspaceState): HTMLElement[] {
        const a = this.act;
        return [
            h(
                'h2',
                {},
                'En el mapa',
                h(
                    'small',
                    {},
                    s.objects.length < s.objectsTotal
                        ? `${s.objects.length} de ${s.objectsTotal}`
                        : String(s.objectsTotal),
                ),
            ),
            h(
                'div',
                { class: 'ed-hierarchy-search' },
                this.search(s.objectSearch, 'Buscar en el mapa…', 'objects', a.objectSearch),
            ),
            h(
                'div',
                { class: 'ed-tree', 'data-scroll': true },
                s.objects.map((o) =>
                    h(
                        'div',
                        {
                            class: `ed-tree-item${o.key === s.selected?.key ? ' on' : ''}${o.hidden ? ' off' : ''}`,
                            'data-key': o.key,
                        },
                        h(
                            'button',
                            { type: 'button', on: { click: () => a.selectFromList(o.key) } },
                            h('i', { html: edIcon(o.icon, 16) }),
                            h('span', {}, o.label),
                        ),
                        o.hidden === undefined
                            ? null
                            : h('button', {
                                  type: 'button',
                                  class: 'ed-eye',
                                  title: o.hidden ? 'Mostrar' : 'Ocultar',
                                  html: edIcon(o.hidden ? 'eyeOff' : 'eye', 16),
                                  on: { click: () => a.toggleHidden(o.key) },
                              }),
                    ),
                ),
            ),
        ];
    }

    private drawFooter(s: WorkspaceState): HTMLElement[] {
        // «G mover · R girar»: lo que va antes del primer espacio es la tecla.
        return [
            h('span', { class: `ed-status${s.dirty ? ' dirty' : ''}`, 'data-role': 'status' }, s.status),
            h(
                'span',
                { class: 'ed-hints' },
                s.hint.split(' · ').map((part) => {
                    const cut = part.indexOf(' ');
                    return h('span', {}, h('kbd', {}, part.slice(0, cut)), part.slice(cut));
                }),
            ),
        ];
    }

    // ---- Ventanas ---------------------------------------------------------------

    get dialogOpen(): boolean {
        return this.modal !== null;
    }

    closeDialog(): void {
        const m = this.modal;
        this.modal = null;
        m?.el.remove();
        m?.cancel?.();
    }

    private dialog(
        title: string,
        body: HTMLElement,
        buttons: HTMLElement[],
        o: { wide?: boolean; cancel?: () => void } = {},
    ): void {
        this.closeDialog();
        const el = h(
            'div',
            { class: 'ed-veil', on: { pointerdown: (e) => e.target === e.currentTarget && this.closeDialog() } },
            h(
                'div',
                { class: `ed-dialog${o.wide ? ' wide' : ''}`, role: 'dialog', 'aria-label': title },
                h(
                    'header',
                    {},
                    h('h2', {}, title),
                    this.button('close', 'Cerrar (Esc)', () => this.closeDialog(), { role: 'dialog-close' }),
                ),
                body,
                buttons.length > 0 ? h('footer', {}, buttons) : null,
            ),
        );
        this.modal = { el, cancel: o.cancel };
        this.el.append(el);
        el.querySelector<HTMLElement>('input, [data-first]')?.focus();
    }

    showGuide(): void {
        this.dialog('Guía del editor', guideBody(), [], { wide: true });
    }

    /** Pregunta con dos o tres salidas; cerrarla es «cancelar» (null). */
    ask(
        title: string,
        text: string,
        options: Array<{ id: string; label: string; main?: boolean }>,
    ): Promise<string | null> {
        return new Promise((resolve) => {
            const done = (v: string | null): void => {
                if (this.modal) this.modal.cancel = undefined;
                this.closeDialog();
                resolve(v);
            };
            this.dialog(
                title,
                h('p', {}, text),
                options.map((x) =>
                    h(
                        'button',
                        {
                            type: 'button',
                            class: `ed-btn${x.main ? ' main' : ''}`,
                            'data-answer': x.id,
                            'data-first': x.main,
                            on: { click: () => done(x.id) },
                        },
                        x.label,
                    ),
                ),
                { cancel: () => resolve(null) },
            );
        });
    }

    showMaps(
        list: MapChoice[],
        bases: Array<{ id: string; label: string; color: string }>,
        open: (id: string) => void,
        create: (nombre: string, ancho: number, fondo: number, base: string) => void,
    ): void {
        let base = bases[0]!.id;
        const name = h('input', {
            type: 'text',
            maxlength: 40,
            placeholder: 'Playa del Cangrejo',
            'data-role': 'new-map-name',
        });
        const size = h(
            'select',
            { 'data-role': 'new-map-size' },
            [
                ['40', 'Pequeño · 40 × 40 m, una plaza'],
                ['80', 'Mediano · 80 × 80 m, un caserío'],
                ['120', 'Grande · 120 × 120 m, un pueblo con sus afueras'],
                ['200', 'Enorme · 200 × 200 m'],
            ].map(([v, t]) => h('option', { value: v, selected: v === '80' }, t)),
        );
        const swatches = h(
            'div',
            { class: 'ed-brush' },
            bases.map((b) =>
                h(
                    'button',
                    {
                        type: 'button',
                        class: `ed-swatch${b.id === base ? ' on' : ''}`,
                        'data-base': b.id,
                        on: {
                            click: (e) => {
                                base = b.id;
                                swatches.querySelectorAll('.on').forEach((x) => x.classList.remove('on'));
                                (e.currentTarget as HTMLElement).classList.add('on');
                            },
                        },
                    },
                    h('i', { style: `background:${b.color}` }),
                    b.label,
                ),
            ),
        );
        const go = (): void => {
            const n = Number(size.value);
            this.closeDialog();
            create(name.value, n, n, base);
        };
        name.addEventListener('keydown', (e) => e.key === 'Enter' && go());
        this.dialog(
            'Mapas',
            h(
                'div',
                { class: 'ed-maps' },
                h(
                    'section',
                    {},
                    h('h3', {}, 'Abrir'),
                    list.map((m) =>
                        h(
                            'button',
                            {
                                type: 'button',
                                class: `ed-map${m.current ? ' on' : ''}`,
                                'data-map': m.id,
                                on: {
                                    click: () => {
                                        this.closeDialog();
                                        if (!m.current) open(m.id);
                                    },
                                },
                            },
                            h('i', { html: edIcon(m.id === '' ? 'tree' : 'map', 22) }),
                            h('span', {}, m.label, h('small', {}, m.current ? `${m.sub} · abierto ahora` : m.sub)),
                        ),
                    ),
                ),
                h(
                    'section',
                    { class: 'ed-new-map' },
                    h('h3', {}, 'Mapa nuevo'),
                    h('label', { class: 'ed-row' }, h('span', {}, 'Nombre'), name),
                    h('label', { class: 'ed-row' }, h('span', {}, 'Tamaño'), size),
                    h('span', { class: 'ed-row-title' }, 'Suelo'),
                    swatches,
                    this.button('add', 'Crear el mapa y abrirlo', go, {
                        label: 'Crear mapa',
                        cls: 'main',
                        role: 'create-map',
                    }),
                ),
            ),
            [],
            { wide: true },
        );
    }
}
