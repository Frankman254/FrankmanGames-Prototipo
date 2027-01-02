// Editor de mapas (F12): crear mapas desde cero, y retocar el mundo exterior y las plantas de mazmorra.
// Con él abierto se pausa la simulación, la cámara es libre y el ratón y el teclado son suyos: escucha en
// fase de captura, así que el juego no recibe nada. Qué se edita lo decide dónde está el jugador:
// `SceneDoc` iguala los tres casos y aquí nadie pregunta cuál es, salvo para poner, probar y guardar.
import { resizeWatch } from '../resizeWatch';
import { Matrix, Vector3 } from '@babylonjs/core';
import './editor.css';
import terrainTxt from '../../../data/terrain.json?raw';
import vegetationTxt from '../../../data/vegetation.json?raw';
import npcsTxt from '../../../data/rpg/npcs.json?raw';
import merchantsTxt from '../../../data/rpg/merchants.json?raw';
import zonesTxt from '../../../data/zones.json?raw';
import fishingTxt from '../../../data/rpg/fishing.json?raw';
import navpaintTxt from '../../../data/navpaint.json?raw';
import stonesTxt from '../../../data/stones.json?raw';
import professionsTxt from '../../../data/rpg/professions.json?raw';
import deathTxt from '../../../data/death.json?raw';
import questsTxt from '../../../data/rpg/quests.json?raw';
import type { GameData } from '../../data';
import { dungeonFloorPath, type DungeonFloorMapDef, type ManualObjectKind } from '../../data/dungeonFloorMap';
import { parseNavPaint, parseTerrain, parseVegetation } from '../../data/worldSchema';
import { parseZones } from '../../data/zonesSchema';
import {
    EditorDoc,
    EDITOR_FILES,
    type EditorObject,
    type FileId,
    type ScatterFn,
    type ScatterItem,
} from '../../editor/doc';
import { DungeonEditorDoc } from '../../editor/dungeonDoc';
import { InteriorDoc } from '../../editor/interiorDoc';
import type { InteriorContext } from '../../scenes/houseScene';
import { EDITOR_SAVE_HEADER, EDITOR_SAVE_ROUTE } from '../../editor/files';
import { ModalTransform, type ModalKind } from '../../editor/modalTransform';
import { OwnMapDoc } from '../../editor/ownMapDoc';
import { PlayModeController } from '../../editor/playMode';
import { abilities, dungeonScene, step, worldScene, type SceneDoc } from '../../editor/sceneDoc';
import type { ArenaView } from '../../render/arenaView';
import { modelFileNames } from '../../render/modelFiles';
import type { OwnMapView } from '../../render/ownMapView';
import { buildZoneGrid, NavGrid, type RectObstacle } from '../../sim/navGrid';
import type { DungeonFloor } from '../../world/dungeon';
import type { Overworld } from '../../world/overworld';
import { OWN_MAP_ORIGIN, ownMapId, ownMapSolids, ownMapWarnings, type OwnMapDef, type Suelo } from '../../world/ownMap';
import { ownMaps, setOwnMap } from '../../world/ownMaps';
import { scatterVegetation } from '../../world/scatter';
import { dungeonShelf, filterCards, GROUNDS, ownShelf, PASSES, pieceIcon, worldShelf, type Shelf } from './cards';
import { kindIcon, type EditorIcon } from './editorIcons';
import { EditorView, FreeCamera, LAYERS } from './editorView';
import { TransformGizmo } from './gizmo';
import { Thumbs } from './thumbs';
import { EditorWorkspace, type WorkspaceTool } from './workspace';

const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

export interface EditorHost {
    view: ArenaView;
    overworld: Overworld;
    data: GameData;
    /** Teclas de la acción `editor` (data/ui/keybindings.json; el jugador puede cambiarlas). */
    keys(): readonly string[];
    /**
     * Modo edición: tras escribir los JSON en disco, `main.ts` los aplica en
     * caliente (mundo, simulación y vistas) sin recargar la página. `before` es
     * el texto que había antes de guardar; devuelve el resumen para el panel
     * (puede tardar: va bajo una pantalla de carga).
     */
    apply?(
        files: readonly FileId[],
        before: Partial<Record<FileId, string>>,
        after: Partial<Record<FileId, string>>,
    ): string | Promise<string>;
    /** Si hay un piso activo, el editor cambia por completo a este ámbito. */
    dungeon?(): {
        dungeonId: string;
        title: string;
        floor: DungeonFloor;
        grid: NavGrid;
        apply(map: DungeonFloorMapDef): void;
    } | null;
    /** Dentro del castillo o de la iglesia, el editor cambia sus muebles y su paso (EDITOR-INT-01). */
    interior?(): InteriorContext | null;
    /** Aquí no se puede editar (ya avisa al jugador). */
    closed?(): boolean;
    /** Nombres del juego para la lista y las tarjetas. */
    names?: { enemy(id: string): string; npc(id: string): string; level(enemy: string): number };
    /** Mapas propios: el que se pisa ahora, entrar en uno, recolocar a sus habitantes y salir. */
    ownMaps?: {
        current(): { def: OwnMapDef; view: OwnMapView } | null;
        open(def: OwnMapDef): boolean;
        settle(def: OwnMapDef): void;
        leave(): void;
    };
}

export interface EditorHandle {
    /** Activo: `main.ts` pausa la simulación. */
    readonly active: boolean;
    /** Abrir y cerrar por código (QA Electron; F12 sigue siendo la vía del jugador). */
    setActive(on: boolean): void;
    /** Texto del documento del archivo tal como iría a disco (QA: aplica sin pasar por Vite). */
    serialize(f: FileId): string;
    /** Texto aplicado la última vez (`before` de la diferencia; undefined si nunca se aplicó). */
    applied(f: FileId): string | undefined;
    /** QA: ámbito y catálogo exactos que ve el editor en este momento. */
    scope(): string;
    objects(): Array<{ key: string; kind: string; label: string }>;
    selected(): { key: string; x: number; y: number; rotDeg: number; scale?: number } | null;
    gizmoPosition(): { x: number; y: number; z: number } | null;
    gizmoAxisPoint(): { x: number; y: number; z: number } | null;
    gizmoHandlePoint(): { x: number; y: number; z: number } | null;
    gizmoHovered(): boolean;
}

const STORE_KEY = 'fmg-editor-2';
const NEARBY = 200;

interface Stored {
    active: boolean;
    cam: { focus: { x: number; y: number }; yawDeg: number; pitchDeg: number; distance: number };
    layers: string[];
    showGrid: boolean;
    snap: boolean;
}

function readStore(): Stored | null {
    try {
        const s = sessionStorage.getItem(STORE_KEY);
        return s ? (JSON.parse(s) as Stored) : null;
    } catch {
        return null;
    }
}

/** Una pieza en movimiento: con G, R o S, arrastrándola, o recién sacada de una tarjeta. */
interface Operation {
    modal: ModalTransform;
    key: string;
    /** Medidas al empezar, para que la escala no acumule redondeos. */
    sizes: Array<{ name: string; value: number }>;
    /** Se suelta al levantar el botón del ratón. */
    drag: boolean;
    /** Tarjeta de la que sale: al confirmar se pone otra igual. */
    card: string | null;
}

function download(name: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Escribe en `data/`; sólo existe con el servidor de desarrollo. */
async function writeFiles(files: Record<string, string>): Promise<void> {
    const res = await fetch(EDITOR_SAVE_ROUTE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [EDITOR_SAVE_HEADER]: '1' },
        body: JSON.stringify({ files }),
    });
    const body = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok || !body.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
}

export function mountEditor(host: EditorHost): EditorHandle {
    const { view, overworld, data } = host;
    const scene = view.scene;
    const canvas = view.engine.getRenderingCanvas()!;
    const zone = data.zone;
    const cols = Math.ceil(zone.width / zone.cellSize);
    const rows = Math.ceil(zone.depth / zone.cellSize);
    const blocking = new Set(
        Object.entries(overworld.vegetation.kinds)
            .filter(([, k]) => k.blockRadius > 0)
            .map(([id]) => id),
    );
    /** Sólo el mundo exterior tiene relieve; los mapas propios y las mazmorras son llanos. */
    const heights = {
        sample: (x: number, z: number): number =>
            host.ownMaps?.current() || host.dungeon?.() || host.interior?.() ? 0 : view.heights.sample(x, z),
    };
    let workspace: EditorWorkspace | null = null;
    const say = (text: string): void => workspace?.notify(text);
    const warn = (text: string): void => workspace?.notify(text, 'warn');

    let lastGood: ReturnType<ScatterFn> = { items: [], obstacles: [] };
    const scatterFn: ScatterFn = (veg, terrain) => {
        try {
            const s = scatterVegetation(parseVegetation(veg), parseTerrain(terrain), overworld.heights, blocking);
            const items: ScatterItem[] = [];
            for (const [kind, list] of s.byKind) {
                for (const i of list)
                    items.push({
                        kind,
                        x: i.x,
                        y: i.z,
                        scale: i.scale,
                        rotDeg: (i.rotY * 180) / Math.PI,
                        ...(i.placement !== undefined ? { placement: i.placement } : {}),
                    });
            }
            lastGood = { items, obstacles: s.obstacles };
        } catch (e) {
            warn(`Datos inválidos: ${(e as Error).message}`);
        }
        return lastGood;
    };
    const originals: Record<FileId, string> = {
        terrain: terrainTxt,
        vegetation: vegetationTxt,
        npcs: npcsTxt,
        merchants: merchantsTxt,
        zones: zonesTxt,
        fishing: fishingTxt,
        navpaint: navpaintTxt,
        stones: stonesTxt,
        professions: professionsTxt,
        death: deathTxt,
    };
    const doc = new EditorDoc(originals, scatterFn, { cols, rows, cellSize: zone.cellSize }, modelFileNames(), {
        quests: JSON.parse(questsTxt) as unknown,
    });
    // La imagen aplicada arranca en lo que hay en disco: el primer diff sale fino.
    Object.assign(doc.applied, originals);
    const edView = new EditorView(scene, heights);
    const cam = new FreeCamera();

    const labels = document.createElement('div');
    labels.className = 'ed-labels';
    document.body.append(labels);

    // ---- Qué se edita --------------------------------------------------------------

    const world = worldScene(doc);
    const drafts = new Map<string, OwnMapDoc>();
    let dungeonDoc: DungeonEditorDoc | null = null;
    let dungeonDocScene: SceneDoc | null = null;
    const ownDoc = (): OwnMapDoc | null => {
        const live = host.ownMaps?.current();
        if (!live) return null;
        let d = drafts.get(live.def.id);
        if (!d) drafts.set(live.def.id, (d = new OwnMapDoc(structuredClone(live.def), host.names)));
        return d;
    };
    const activeDungeonDoc = (): DungeonEditorDoc | null => {
        const ctx = host.dungeon?.() ?? null;
        if (!ctx) return (dungeonDoc = null);
        if (dungeonDoc?.scopeId !== `${ctx.dungeonId}:${ctx.floor.index + 1}`) {
            dungeonDoc = new DungeonEditorDoc(ctx.floor);
            dungeonDocScene = dungeonScene(dungeonDoc);
        }
        return dungeonDoc;
    };
    const rooms = new Map<string, InteriorDoc>();
    const roomDoc = (): InteriorDoc | null => {
        const r = host.interior?.();
        if (!r) return null;
        let d = rooms.get(r.edit.sala);
        if (!d) rooms.set(r.edit.sala, (d = new InteriorDoc(r, r.edit)));
        return d;
    };
    const current = (): SceneDoc => ownDoc() ?? roomDoc() ?? (activeDungeonDoc() ? dungeonDocScene! : world);
    const scopeId = (): string => {
        const own = ownDoc();
        if (own) return `mapa:${own.map.id}`;
        return roomDoc()?.file ?? activeDungeonDoc()?.scopeId ?? 'overworld';
    };
    const sceneLabel = (): string => {
        const d = host.dungeon?.();
        return ownDoc()?.map.nombre ?? host.interior?.()?.name ?? d?.title ?? 'Mundo exterior';
    };

    // ---- Estado --------------------------------------------------------------------

    let active = false;
    let playing = false;
    let saving = false;
    let tool: WorkspaceTool = 'select';
    let selectedKey: string | null = null;
    let op: Operation | null = null;
    /** Tarjeta elegida: la pieza aparece en cuanto el ratón entra en el mapa. */
    let card: string | null = null;
    /** Giro y tamaño con los que sale la siguiente copia. */
    let nextRot = 0;
    let nextScale = 1;
    let zoneIndex = 0;
    let brushRadius = 1.5;
    const brushMode = { propio: 'tierra', otro: 'block' };
    let snapOn = false;
    /** Se trabaja con luz de mediodía, sea la hora que sea en el juego. */
    let daylight = true;
    const NOON = 0.5;
    let objectSearch = '';
    let cardSearch = '';
    let category = '';
    let camScope = '';
    const stored = readStore();
    if (stored) {
        Object.assign(cam, stored.cam);
        edView.layers.clear();
        for (const l of stored.layers) edView.layers.add(l);
        edView.showGrid = stored.showGrid;
        snapOn = stored.snap;
    }
    const persist = (): void => {
        try {
            const s: Stored = {
                active,
                cam: { focus: { ...cam.focus }, yawDeg: cam.yawDeg, pitchDeg: cam.pitchDeg, distance: cam.distance },
                layers: [...edView.layers],
                showGrid: edView.showGrid,
                snap: snapOn,
            };
            sessionStorage.setItem(STORE_KEY, JSON.stringify(s));
        } catch {
            // Sin almacenamiento de sesión: al recargar el editor empieza cerrado.
        }
    };

    const selected = (): EditorObject | null => (selectedKey ? current().find(selectedKey) : null);
    const isTransform = (t: WorkspaceTool): t is ModalKind => t === 'move' || t === 'rotate' || t === 'scale';
    function select(key: string | null): void {
        selectedKey = key;
        const o = selected();
        edView.select(o);
        if (o && isTransform(tool) && !op) gizmo.attach(o);
        else gizmo.detach();
        refresh();
    }

    // ---- Mover, girar, escalar y poner -----------------------------------------------

    const gizmo = new TransformGizmo(scene, (x, z) => heights.sample(x, z), {
        onMove: (key, x, y) => select(step(current(), 'Mover', () => current().moveTo(key, x, y))),
        onRotate: (key, steps) => {
            const sd = current();
            const o = sd.find(key);
            if (o) select(step(sd, 'Girar', () => sd.setRot(key, o.rotDeg + steps * sd.rotStep(key))));
        },
        onScale: (key, factor) => select(step(current(), 'Cambiar tamaño', () => current().scale(key, factor))),
        onSelect: (key) => select(key),
    });
    gizmo.setEnabled(false);

    let mouse = { x: 0, y: 0 };
    let mouseInside = false;
    const ground = (): { x: number; y: number } | null => view.pickGround(mouse.x, mouse.y);

    /** Punto del mundo en píxeles del lienzo. */
    function project(x: number, y: number, z: number): { x: number; y: number; z: number } {
        const e = view.engine;
        const w = e.getRenderWidth();
        const hgt = e.getRenderHeight();
        const p = Vector3.Project(
            new Vector3(x, y, z),
            Matrix.IdentityReadOnly,
            scene.getTransformMatrix(),
            view.rig.camera.viewport.toGlobal(w, hgt),
        );
        return { x: (p.x * canvas.clientWidth) / w, y: (p.y * canvas.clientHeight) / hgt, z: p.z };
    }

    function begin(kind: ModalKind, o: EditorObject, opts: { drag?: boolean; card?: string } = {}): void {
        const sd = current();
        const can = abilities(sd, o.key);
        if ((kind === 'rotate' && !can.rotate) || (kind === 'scale' && !can.scale)) {
            warn(kind === 'rotate' ? 'Esto no se puede girar' : 'Esto no cambia de tamaño');
            return;
        }
        if (!opts.card) sd.begin(`${{ move: 'Mover', rotate: 'Girar', scale: 'Cambiar tamaño de' }[kind]} ${o.label}`);
        const at = ground();
        const turn = sd.rotStep(o.key);
        op = {
            key: o.key,
            drag: opts.drag ?? false,
            card: opts.card ?? null,
            sizes: sd.fields(o.key).filter((f) => ['scale', 'w', 'd', 'radius'].includes(f.name)),
            modal: new ModalTransform({
                kind,
                origin: { x: o.x, y: o.y },
                rotDeg: o.rotDeg,
                pivot: project(o.x, heights.sample(o.x, o.y), o.y),
                mouse,
                ground: at,
                ...(turn >= 90 ? { rotStep: turn } : {}),
            }),
        };
        edView.setHover(null);
        select(o.key);
    }

    function applyOp(): void {
        if (!op) return;
        const sd = current();
        const r = op.modal.result();
        if (op.modal.kind === 'move') op.key = sd.moveTo(op.key, r.x, r.y);
        else if (op.modal.kind === 'rotate') op.key = sd.setRot(op.key, r.rotDeg);
        else for (const f of op.sizes) op.key = sd.setField(op.key, f.name, Math.round(f.value * r.factor * 100) / 100);
        selectedKey = op.key;
        edView.select(selected());
    }

    /** Termina la operación: la deja así o vuelve atrás. */
    function endOp(keep: boolean): void {
        if (!op) return;
        const { card: from, key } = op;
        const sd = current();
        op = null;
        workspace!.setHud(null);
        const changed = sd.commit();
        if (!keep && changed) sd.undo();
        if (from && keep) {
            const o = sd.find(key);
            nextRot = o?.rotDeg ?? 0;
            nextScale = sd.fields(key).find((f) => f.name === 'scale')?.value ?? 1;
        }
        if (!keep) card = null;
        select(from ? null : sd.find(key) ? key : null);
        if (from && keep) carry();
    }

    /** Saca de la tarjeta una pieza nueva, pegada al ratón. */
    function carry(): void {
        const at = mouseInside ? ground() : null;
        if (!card || op || !at) return;
        const sd = current();
        const own = ownDoc();
        sd.begin(`Poner ${cardName(card)}`);
        let key: string | null;
        if (own) {
            const [t, id] = [card.slice(0, card.indexOf(':')), card.slice(card.indexOf(':') + 1)];
            const nivel = t === 'criatura' ? host.names?.level(id) : undefined;
            key = own.add(card, at.x, at.y, { rot: nextRot, escala: nextScale, nivel });
        } else if (dungeonDoc) key = dungeonDoc.addObject(card as ManualObjectKind, at.x, at.y);
        else {
            key = doc.add(card, at.x, at.y, zoneIndex);
            if (key && nextRot) key = doc.setField(key, 'rotDeg', nextRot);
        }
        const o = key ? sd.find(key) : null;
        if (!o) {
            sd.commit();
            warn('Aquí no se puede poner');
            card = null;
            return;
        }
        begin('move', o, { card });
    }

    function pick(id: string): void {
        const same = card === id;
        if (op) endOp(false);
        nextRot = 0;
        nextScale = 1;
        card = same ? null : id;
        if (card) setTool('select', true);
        select(null);
    }

    function setTool(t: WorkspaceTool, keepCard = false): void {
        if (op) endOp(false);
        if (!keepCard) card = null;
        const o = selected();
        if (o && (t === 'rotate' || t === 'scale') && !abilities(current(), o.key)[t]) {
            warn(t === 'rotate' ? 'Esto no se puede girar' : 'Esto no cambia de tamaño');
            t = 'select';
        }
        tool = t;
        edView.brush(null, 0);
        gizmo.setEnabled(isTransform(t));
        if (isTransform(t)) gizmo.setMode(t);
        select(t === 'paint' ? null : selectedKey);
    }

    function remove(): void {
        if (op) endOp(true);
        const o = selected();
        if (!o) return;
        const sd = current();
        if (!sd.canRemove(o.key)) return warn('Esto no se puede borrar desde el editor');
        step(sd, `Borrar ${o.label}`, () => sd.remove(o.key));
        select(null);
    }

    function duplicate(): void {
        if (op) endOp(true);
        const o = selected();
        if (!o) return;
        const sd = current();
        const copy = step(sd, `Duplicar ${o.label}`, () => sd.duplicate(o.key));
        const made = copy ? sd.find(copy) : null;
        if (!made) return warn('Esto no se puede duplicar');
        begin('move', made);
    }

    function focusSelected(): void {
        const o = selected();
        if (!o) return;
        const s = o.shape;
        cam.focus = { x: o.x, y: o.y };
        const size = s.type === 'circle' || s.type === 'cyl' ? s.r * 2 : Math.max(s.w, s.d);
        cam.distance = Math.min(220, Math.max(10, size * 2.2));
    }

    function history(run: 'undo' | 'redo'): void {
        if (op) return endOp(false);
        const label = current()[run]();
        say(label ? `${run === 'undo' ? 'Deshecho' : 'Rehecho'}: ${label}` : 'No hay nada más');
        select(selected() ? selectedKey : null);
    }

    // ---- Interfaz --------------------------------------------------------------------

    const byName = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name, 'es');
    let shelfCache: { kind: string; shelf: Shelf } | null = null;
    function shelf(): Shelf {
        const kind = current().kind;
        if (shelfCache?.kind !== kind) {
            const enemies = Object.keys(data.enemies.archetypes)
                .map((id) => ({ id, name: host.names?.enemy(id) ?? id, level: host.names?.level(id) ?? 1 }))
                .sort((a, b) => a.level - b.level || byName(a, b));
            const npcs = Object.keys((JSON.parse(npcsTxt) as { npcs: object }).npcs)
                .map((id) => ({ id, name: host.names?.npc(id) ?? id }))
                .sort(byName);
            shelfCache = {
                kind,
                shelf:
                    kind === 'propio'
                        ? ownShelf(enemies, npcs)
                        : kind === 'mazmorra'
                          ? dungeonShelf()
                          : kind === 'interior'
                            ? { categories: [], cards: [] }
                            : worldShelf(doc),
            };
            category = shelfCache.shelf.categories[0]?.id ?? '';
        }
        return shelfCache.shelf;
    }
    const cardName = (id: string): string => shelf().cards.find((c) => c.id === id)?.name ?? id;

    const thumbs = new Thumbs((id, url) => workspace?.setThumb(id, url));

    const ui = new EditorWorkspace(document.body, {
        close: () => void setActive(false),
        tool: (t) => setTool(t),
        layer: (id, on) => {
            if (on) edView.layers.add(id);
            else edView.layers.delete(id);
            sync(true);
            refresh();
        },
        grid: (on) => {
            edView.showGrid = on;
            refresh();
        },
        daylight: (on) => {
            daylight = on;
            refresh();
        },
        snap: (on) => {
            snapOn = on;
            refresh();
        },
        field: (name, value) => {
            const key = selectedKey;
            if (key) select(step(current(), 'Cambiar medida', () => current().setField(key, name, value)));
        },
        remove,
        duplicate,
        focus: focusSelected,
        toggleHidden: (key) => {
            const d = activeDungeonDoc();
            if (d) step(dungeonDocScene!, 'Ocultar o mostrar', () => d.toggleVisibility(key));
            select(selected() ? selectedKey : null);
        },
        selectFromList: (key) => {
            if (op) endOp(false);
            select(key);
            focusSelected();
        },
        objectSearch: (q) => {
            objectSearch = q;
            refresh();
        },
        category: (id) => {
            category = id;
            cardSearch = '';
            refresh();
        },
        cardSearch: (q) => {
            cardSearch = q;
            refresh();
        },
        pick,
        brushMode: (m) => {
            brushMode[current().kind === 'propio' ? 'propio' : 'otro'] = m;
            refresh();
        },
        brushRadius: (r) => {
            brushRadius = r;
            refresh();
        },
        zone: (i) => {
            zoneIndex = i;
            refresh();
        },
        mapName: (n) => {
            const own = ownDoc();
            if (own && n.trim()) step(own, 'Cambiar el nombre', () => own.rename(n.trim()));
            refresh();
        },
        mapOpen: (on) => {
            const own = ownDoc();
            if (own) step(own, on ? 'Abrir a los jugadores' : 'Cerrar a los jugadores', () => own.setOpen(on));
            refresh();
        },
        undo: () => history('undo'),
        redo: () => history('redo'),
        save: () => void save(),
        exportJson,
        play: enterPlay,
        stop: stopPlay,
        maps: showMaps,
        thumb: (id) => thumbs.get(id),
    });
    workspace = ui;
    const viewport = ui.viewport;

    /** Lista de la derecha: lo más cercano a la cámara o, si se busca, todo lo que coincida. */
    let list: { key: string; total: number; items: EditorObject[] } = { key: '', total: 0, items: [] };
    function listed(): typeof list {
        const sd = current();
        const q = objectSearch.trim().toLowerCase();
        const near = sd.kind === 'mundo' ? `${Math.round(cam.focus.x / 6)},${Math.round(cam.focus.y / 6)}` : '';
        const key = [scopeId(), sd.version, q, near, selectedKey, [...edView.layers]].join('|');
        if (key !== list.key && !op) {
            const all = sd.objects().filter((o) => edView.layers.has(o.category));
            const hits = q ? all.filter((o) => `${o.key} ${o.label} ${o.kind}`.toLowerCase().includes(q)) : all;
            const d = (o: EditorObject): number => Math.hypot(o.x - cam.focus.x, o.y - cam.focus.y);
            const items = near && !q ? [...hits].sort((a, b) => d(a) - d(b)).slice(0, NEARBY) : hits.slice(0, NEARBY);
            const sel = selected();
            if (sel && !items.some((o) => o.key === sel.key)) items.unshift(sel);
            list = { key, total: hits.length, items };
        }
        return list;
    }

    function hint(): string {
        if (op?.card) return 'Clic poner · R girar 15° · Ctrl saltos exactos · Esc soltar';
        if (op?.modal.kind === 'move')
            return 'X/Z un solo eje · 0–9 metros · Mayús fino · Ctrl saltos exactos · Clic dejar · Esc cancelar';
        if (op)
            return `0–9 ${op.modal.kind === 'rotate' ? 'grados' : 'veces'} · Mayús fino · Ctrl saltos exactos · Clic dejar · Esc cancelar`;
        if (card) return 'Clic poner en el mapa · Esc soltar';
        if (tool === 'paint') return 'Clic pintar · Mayús+Rueda tamaño · Q terminar';
        if (selectedKey)
            return 'G mover · R girar · S tamaño · Mayús+D duplicar · Supr borrar · F enfocar · Esc soltar';
        return 'Clic elegir · Clic derecho girar la vista · Rueda acercar · WASD pasear · B pincel · P probar · F1 guía';
    }

    const iconFor = (o: EditorObject): EditorIcon => {
        const piece = o.key.startsWith('pieza:') && ownDoc()?.map.piezas[Number(o.key.slice(6))];
        return piece ? pieceIcon(piece.pieza) : kindIcon(o.kind, o.category);
    };

    function refresh(): void {
        if (!active && !playing) return;
        const sd = current();
        const own = ownDoc();
        const o = selected();
        const can = o ? abilities(sd, o.key) : { rotate: false, scale: false };
        const s = shelf();
        const l = listed();
        const dirty = sd.dirty();
        ui.render({
            scene: { kind: sd.kind, label: sceneLabel() },
            tool,
            selected: o && {
                key: o.key,
                label: o.label,
                icon: iconFor(o),
                note: can.rotate && sd.rotStep(o.key) >= 90 ? 'Esta pieza gira de 90 en 90 grados.' : undefined,
            },
            fields: o ? sd.fields(o.key) : [],
            can: {
                ...can,
                remove: !!o && sd.canRemove(o.key),
                duplicate:
                    !!o &&
                    (sd.kind === 'mundo'
                        ? /^(prop|placement|scatter|pond):/.test(o.key)
                        : sd.kind === 'mazmorra'
                          ? ['barrel', 'jar', 'chest', 'door'].includes(o.kind)
                          : sd.canRemove(o.key)),
            },
            objects: l.items.map((x) => ({
                key: x.key,
                label: x.label,
                icon: iconFor(x),
                hidden: sd.kind === 'mazmorra' ? false : undefined,
            })),
            objectsTotal: l.total,
            objectSearch,
            layers: LAYERS.filter((x) => (own ? ['props', 'npcs', 'start', 'stones'].includes(x.id) : true)).map(
                (x) => ({
                    ...x,
                    on: edView.layers.has(x.id),
                }),
            ),
            showGrid: edView.showGrid,
            snap: snapOn,
            daylight,
            categories: s.categories,
            category: cardSearch ? '' : category,
            cards: filterCards(s, category, cardSearch),
            cardSearch,
            picked: card,
            brush: own
                ? { mode: brushMode.propio, radius: brushRadius, modes: GROUNDS }
                : { mode: brushMode.otro, radius: brushRadius, modes: PASSES },
            zones: sd.kind === 'mundo' && category === 'zonas' ? { index: zoneIndex, list: doc.zoneList() } : null,
            map: own && {
                nombre: own.map.nombre,
                abierto: own.map.abierto,
                size: `${own.map.ancho} × ${own.map.fondo} m · ${count(own.map.piezas.length, 'pieza')} · ${count(own.map.criaturas.length, 'criatura')}`,
                warnings: ownMapWarnings(own.map),
            },
            undoLabel: sd.undoLabel(),
            redoLabel: sd.redoLabel(),
            dirty: dirty.length,
            status: saving ? 'Guardando…' : dirty.length ? 'Sin guardar' : 'Todo guardado',
            hint: hint(),
            playing,
            canPlay: true,
        });
        ui.setHud(op ? op.modal.hud() : null);
    }

    // ---- Mapas -----------------------------------------------------------------------

    function showMaps(): void {
        if (op) endOp(false);
        const api = host.ownMaps;
        if (!api) return warn('Los mapas propios no están disponibles en esta partida');
        if (host.dungeon?.()) return warn('Sal primero de la mazmorra para cambiar de mapa');
        const here = ownDoc()?.map.id ?? '';
        const all = new Map(ownMaps().map((m) => [m.id, m]));
        for (const [id, d] of drafts) all.set(id, d.map);
        ui.showMaps(
            [
                { id: '', label: 'Mundo exterior', sub: 'El mapa grande del juego', current: here === '' },
                ...[...all.values()].map((m) => ({
                    id: m.id,
                    label: m.nombre,
                    sub: `${m.ancho} × ${m.fondo} m · ${drafts.get(m.id)?.dirty().length ? 'sin guardar' : m.abierto ? 'abierto a los jugadores' : 'en obras'}`,
                    current: m.id === here,
                })),
            ],
            GROUNDS,
            (id) => {
                if (id === '') api.leave();
                else openMap(drafts.get(id)?.map ?? all.get(id)!);
                enterScope();
            },
            (nombre, ancho, fondo, base) => {
                const name = nombre.trim() || 'Mapa nuevo';
                const id = ownMapId(name, all.keys());
                const d = OwnMapDoc.create(id, name, ancho, fondo, base as Suelo, host.names);
                drafts.set(id, d);
                if (openMap(d.map)) say(`«${name}» listo: elige una pieza a la izquierda o pinta el suelo con B`);
                enterScope();
            },
        );
    }
    function openMap(def: OwnMapDef): boolean {
        const ok = host.ownMaps!.open(def);
        if (!ok) warn('Ahora no se puede entrar en ese mapa');
        return ok;
    }

    /** Fotogramas que la cámara sigue pegada al jugador. */
    let toPlayer = 0;
    /** Se acaba de abrir el editor o de cambiar de mapa. */
    function enterScope(): void {
        card = null;
        selectedKey = null;
        shelfCache = null;
        objectSearch = cardSearch = '';
        const own = ownDoc();
        const inside = host.interior?.();
        if (camScope !== scopeId() && (camScope !== '' || !stored || own || inside)) {
            if (own) cam.focus = { x: OWN_MAP_ORIGIN.x + own.map.ancho / 2, y: OWN_MAP_ORIGIN.y + own.map.fondo / 2 };
            // Al salir de un mapa propio el modelo del jugador tarda un par de fotogramas en estar en su sitio.
            else toPlayer = 4;
            cam.yawDeg = own ? 0 : view.rig.yawDeg;
            cam.pitchDeg = 50;
            cam.distance = own ? Math.min(60, own.map.fondo * 0.8) : 30;
        }
        camScope = scopeId();
        edView.setShown(own || inside ? null : current().objects());
        ownSynced = { version: -1, grass: -1, folk: own ? folkOf(own.map) : '' };
        sync(true);
        setTool('select');
    }

    // ---- Lo dibujado sigue al documento -------------------------------------------------

    const folkOf = (m: OwnMapDef): string => JSON.stringify([m.criaturas, m.personajes]);
    let ownSynced = { version: -1, grass: -1, folk: '' };
    let roomSynced = -1;
    function sync(force = false): void {
        const sd = current();
        const own = ownDoc();
        const live = host.ownMaps?.current();
        if (own && live) {
            if (ownSynced.version !== own.version) {
                ownSynced.version = own.version;
                live.def = own.map;
                live.view.sync(own.map);
            }
            // El pasto y los habitantes, al soltar: rehacerlos en cada movimiento daría tirones.
            if (!op && !painting && ownSynced.grass !== own.version) {
                ownSynced.grass = own.version;
                live.view.syncGrass();
                const folk = folkOf(own.map);
                if (folk !== ownSynced.folk) {
                    ownSynced.folk = folk;
                    host.ownMaps!.settle(own.map);
                }
            }
        }
        const room = host.interior?.();
        if (room && (force || roomSynced !== sd.version)) {
            roomSynced = sd.version;
            room.show(roomDoc()!.edit);
        }
        edView.update(() => sd.objects(), sd.version, cam.focus, force);
    }

    let liveGrid: NavGrid | null = null;
    let gridKey = '';
    let gridAt = 0;
    /** Por dónde se podría caminar tal como está ahora (se rehace como mucho 10 veces por segundo). */
    function walkGrid(): NavGrid | null {
        const own = ownDoc();
        if (!edView.showGrid && (own || tool !== 'paint')) return null;
        const d = host.dungeon?.();
        const dd = activeDungeonDoc();
        if (d && dd) return dd.previewGrid(d.grid);
        const key = `${scopeId()}|${current().version}`;
        const now = performance.now();
        if (key === gridKey || (liveGrid && now - gridAt < 100)) return liveGrid;
        gridKey = key;
        gridAt = now;
        if (own) {
            const { ancho, fondo } = own.map;
            liveGrid = new NavGrid(ancho, fondo, 0.5, OWN_MAP_ORIGIN.x, OWN_MAP_ORIGIN.y);
            for (const s of ownMapSolids(own.map)) liveGrid.stamp(s, zone.navRadius);
            return liveGrid;
        }
        const room = host.interior?.();
        if (room) return (liveGrid = room.grid(roomDoc()!.edit));
        let navPaint: ReturnType<typeof parseNavPaint> | undefined;
        try {
            navPaint = parseNavPaint(doc.copyOf('navpaint'));
        } catch {
            navPaint = undefined;
        }
        liveGrid = buildZoneGrid(
            {
                width: zone.width,
                depth: zone.depth,
                cellSize: zone.cellSize,
                navRadius: zone.navRadius,
                obstacles: doc.obstacles() as RectObstacle[],
                navPaint,
            },
            doc.water(),
        );
        return liveGrid;
    }

    // ---- Probar -----------------------------------------------------------------------

    const playMode = new PlayModeController({
        onToggleSimulation: (paused) => showPlaying(!paused),
        onApply: () => {
            const dd = activeDungeonDoc();
            const d = host.dungeon?.();
            if (dd && d) {
                d.apply(dd.data);
                d.floor.map = JSON.parse(dd.serialize()) as DungeonFloorMapDef;
                return;
            }
            const dirty = doc.dirtyFiles();
            if (!host.apply || dirty.length === 0) return;
            const texts: Partial<Record<FileId, string>> = {};
            for (const f of dirty) texts[f] = doc.serialize(f);
            // Se ve en el mundo sin escribir en disco.
            Promise.resolve(host.apply(dirty, { ...doc.applied }, texts))
                .then(() => {
                    Object.assign(doc.applied, texts);
                    doc.markSaved(texts);
                })
                .catch(() => warn('No se pudieron aplicar los cambios al mundo'));
        },
        onStateChange: () => refresh(),
    });

    function showPlaying(on: boolean): void {
        playing = on;
        active = !on;
        document.body.classList.toggle('editor-on', !on);
        labels.style.display = on ? 'none' : '';
        edView.setEnabled(!on);
        gizmo.setEnabled(false);
        gizmo.detach();
        held.clear();
        if (on) restoreCanvas();
        else moveCanvas();
        refresh();
    }

    function enterPlay(): void {
        if (!active) return;
        if (op) endOp(false);
        card = null;
        const own = ownDoc();
        if (own) {
            if (openMap(own.map)) showPlaying(true);
            return;
        }
        const room = host.interior?.();
        if (room) {
            room.apply(roomDoc()!.edit);
            return showPlaying(true);
        }
        playMode.setDocuments(activeDungeonDoc(), doc);
        if (!playMode.enterPlayMode()) warn('Ahora no se puede probar');
    }

    function stopPlay(): void {
        if (!playing) return;
        const own = camScope.startsWith('mapa:') ? drafts.get(camScope.slice(5)) : null;
        if (own) {
            // Pudo salir por la Piedra, morir o matar criaturas: el mapa vuelve a como está en el editor.
            openMap(own.map);
            showPlaying(false);
        } else if (camScope.startsWith('data/interiores/')) {
            showPlaying(false);
        } else {
            playMode.setDocuments(activeDungeonDoc(), doc);
            if (!playMode.stopPlayMode()) return warn('Ahora no se puede volver');
        }
        enterScope();
    }

    // ---- Guardar ------------------------------------------------------------------------

    /** Comprueba con los parsers del juego que lo que se va a escribir se puede leer. */
    function validate(): string | null {
        try {
            const terrain = parseTerrain(doc.copyOf('terrain'));
            parseVegetation(doc.copyOf('vegetation'));
            parseNavPaint(doc.copyOf('navpaint'));
            parseZones(doc.copyOf('zones'), data.enemies.archetypes);
            const spots = Object.values(
                (doc.copyOf('fishing') as { spots?: Record<string, { x: number; y: number; radius: number }> }).spots ??
                    {},
            );
            for (const s of spots) {
                if (!terrain.ponds.some((p) => p.x === s.x && p.y === s.y && p.radius === s.radius))
                    return 'Un sitio de pesca ya no coincide con ningún estanque';
            }
            return null;
        } catch (e) {
            return (e as Error).message;
        }
    }

    async function save(): Promise<void> {
        if (saving) return;
        if (op) endOp(true);
        const sd = current();
        if (sd.dirty().length === 0) return say('No hay cambios que guardar');
        if (!import.meta.env.DEV) return warn('Guardar sólo funciona en modo desarrollo: usa «Descargar»');
        saving = true;
        refresh();
        try {
            const own = ownDoc();
            const d = host.dungeon?.();
            const dd = activeDungeonDoc();
            const room = host.interior?.();
            if (own) {
                await writeFiles({ [own.file]: own.serialize() });
                own.markSaved();
                setOwnMap(structuredClone(own.map));
                say(`«${own.map.nombre}» guardado`);
            } else if (room) {
                const r = roomDoc()!;
                await writeFiles({ [r.file]: r.serialize() });
                r.markSaved();
                room.apply(r.edit);
                say(`«${room.name}» guardado`);
            } else if (d && dd) {
                const text = dd.serialize();
                await writeFiles({ [dungeonFloorPath(d.dungeonId, d.floor.index)]: text });
                d.apply(dd.data);
                d.floor.map = JSON.parse(text) as DungeonFloorMapDef;
                dungeonDoc = null;
                edView.setShown(current().objects());
                say(`Piso ${d.floor.index + 1} guardado`);
            } else await saveWorld();
        } catch (e) {
            warn(`No se guardó: ${(e as Error).message}`);
        } finally {
            saving = false;
            select(selected() ? selectedKey : null);
        }
    }

    async function saveWorld(): Promise<void> {
        const err = validate();
        if (err) throw new Error(err);
        const files: Record<string, string> = {};
        const texts: Partial<Record<FileId, string>> = {};
        const dirty = doc.dirtyFiles();
        for (const f of dirty) files[EDITOR_FILES[f]] = texts[f] = doc.serialize(f);
        await writeFiles(files);
        try {
            await host.apply?.(dirty, { ...doc.applied }, { ...texts });
        } catch (e) {
            throw new Error(
                `está en disco, pero el mundo no lo enseña hasta reabrir el juego (${(e as Error).message})`,
            );
        }
        Object.assign(doc.applied, texts);
        doc.markSaved(texts);
        edView.setShown(doc.objects());
        sync(true);
        say('Mundo guardado');
    }

    function exportJson(): void {
        const own = ownDoc();
        const dd = activeDungeonDoc();
        const r = roomDoc();
        if (own) download(`${own.map.id}.json`, own.serialize());
        else if (r) download(r.file.split('/').pop()!, r.serialize());
        else if (dd) download(dungeonFloorPath(dd.data.dungeon, dd.floor.index).split('/').pop()!, dd.serialize());
        else for (const f of doc.dirtyFiles()) download(EDITOR_FILES[f].split('/').pop()!, doc.serialize(f));
    }

    // ---- Abrir y cerrar -------------------------------------------------------------------

    // El lienzo del juego se muda al hueco central para que ratón y tamaño cuadren.
    let home: { parent: HTMLElement; next: ChildNode | null } | null = null;
    const resizer = resizeWatch(() => active && home && view.engine.resize());
    function moveCanvas(): void {
        if (home) return;
        home = { parent: canvas.parentElement!, next: canvas.nextSibling };
        viewport.prepend(canvas);
        resizer.observe(viewport);
        view.engine.resize();
    }
    function restoreCanvas(): void {
        if (!home) return;
        resizer.disconnect();
        home.parent.insertBefore(canvas, home.next);
        home = null;
        view.engine.resize();
    }

    async function setActive(on: boolean): Promise<void> {
        if (on === active || (on && playing)) return;
        if (on && host.closed?.()) return;
        if (!on) {
            if (op) endOp(false);
            // Si se cierra a mitad de un guardado, se espera a que acabe en vez de preguntar por él.
            while (saving) await new Promise((r) => setTimeout(r, 50));
            if (current().dirty().length > 0) {
                const answer = await ui.ask(
                    'Hay cambios sin guardar',
                    'Si sales sin guardar, siguen en el editor hasta que cierres el juego.',
                    [
                        { id: 'leave', label: 'Salir sin guardar' },
                        { id: 'save', label: 'Guardar y salir', main: true },
                    ],
                );
                if (!answer) return;
                if (answer === 'save') {
                    await save();
                    if (current().dirty().length > 0) return;
                }
            }
        }
        active = on;
        document.body.classList.toggle('editor-on', on);
        ui.setVisible(on);
        labels.style.display = on ? '' : 'none';
        edView.setEnabled(on);
        gizmo.setEnabled(false);
        gizmo.detach();
        held.clear();
        // Lo que se ve en la sala es siempre lo que se pisa: fuera del editor, lo aplicado; dentro, el borrador.
        const room = host.interior?.();
        room?.show(on ? roomDoc()!.edit : room.edit);
        if (on) {
            moveCanvas();
            enterScope();
        } else {
            painting = orbiting = panning = false;
            restoreCanvas();
        }
        persist();
    }

    // ---- Ratón ---------------------------------------------------------------------------

    let orbiting = false;
    let panning = false;
    let painting = false;
    let lastPaint: { x: number; y: number } | null = null;
    /** Botón izquierdo sobre una pieza: si el ratón se aleja, empieza a moverla. */
    let press: { x: number; y: number; key: string } | null = null;
    let hoverDirty = false;

    function paintTo(p: { x: number; y: number }): void {
        // Trazo continuo aunque el ratón vaya rápido: pinceladas cada medio radio.
        const sd = current();
        const from = lastPaint ?? p;
        const n = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / Math.max(0.25, brushRadius * 0.5)));
        const mode = sd.kind === 'propio' ? brushMode.propio : brushMode.otro;
        for (let i = 1; i <= n; i++)
            sd.paint(from.x + ((p.x - from.x) * i) / n, from.y + ((p.y - from.y) * i) / n, brushRadius, mode);
        lastPaint = p;
    }

    const onCanvas = (e: Event): boolean => e.target === canvas || e.target === viewport;
    function track(e: MouseEvent): void {
        const r = canvas.getBoundingClientRect();
        mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
        mouseInside = onCanvas(e);
    }

    function under(): EditorObject | null {
        const live = host.ownMaps?.current();
        let exact: { key: string; distance: number } | null | undefined;
        if (live) {
            const hit = live.view.pick(
                scene.createPickingRay(mouse.x, mouse.y, Matrix.IdentityReadOnly as Matrix, view.rig.camera),
            );
            exact = hit && { key: `pieza:${hit.index}`, distance: hit.distance };
        }
        return edView.pick(view.rig.camera, mouse.x, mouse.y, ground(), cam.focus, exact);
    }

    const grab = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void): void =>
        window.addEventListener(type, (e) => active && !ui.dialogOpen && fn(e), { capture: true, passive: false });

    grab('pointerdown', (e) => {
        if (!onCanvas(e)) return;
        (document.activeElement as HTMLElement | null)?.blur();
        track(e);
        // Los ejes y anillos de la herramienta los mueve Babylon.
        if (e.button === 0 && !op && isTransform(tool) && gizmo.isHovered) return;
        e.stopPropagation();
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        if (e.button === 2) {
            if (op) endOp(false);
            else orbiting = true;
        }
        if (e.button === 1) panning = true;
        if (e.button !== 0) return;
        if (op) return endOp(true);
        const g = ground();
        if (tool === 'paint') {
            if (!g) return;
            current().begin(current().kind === 'propio' ? 'Pintar el suelo' : 'Pintar el paso');
            painting = true;
            lastPaint = null;
            paintTo(g);
            return;
        }
        if (card) return carry();
        const hit = under();
        select(hit?.key ?? null);
        press = hit && { ...mouse, key: hit.key };
    });

    grab('pointermove', (e) => {
        track(e);
        if (!mouseInside && !orbiting && !panning && !painting && !op) return;
        // Babylon necesita los movimientos para sus ejes.
        if (!isTransform(tool) || orbiting || panning || op) e.stopPropagation();
        if (orbiting) return cam.orbit(e.movementX, e.movementY);
        if (panning) return cam.pan(e.movementX, e.movementY);
        if (press && Math.hypot(mouse.x - press.x, mouse.y - press.y) > 5) {
            const o = current().find(press.key);
            press = null;
            if (o) begin('move', o, { drag: true });
        }
        if (card && !op) carry();
        if (op) {
            op.modal.pointer(mouse, ground(), { fine: e.shiftKey, snap: snapOn !== e.ctrlKey });
            applyOp();
            ui.setHud(op.modal.hud());
            return;
        }
        if (tool === 'paint') {
            const g = ground();
            edView.brush(g, brushRadius);
            if (painting && g) paintTo(g);
        } else hoverDirty = true;
    });

    grab('pointerup', (e) => {
        press = null;
        if (gizmo.isDragging) return;
        if (onCanvas(e) || orbiting || panning || painting) e.stopPropagation();
        if (e.button === 2) orbiting = false;
        if (e.button === 1) panning = false;
        if (e.button !== 0) return;
        if (op?.drag) endOp(true);
        if (painting) {
            painting = false;
            lastPaint = null;
            current().commit();
            refresh();
        }
    });

    grab('contextmenu', (e) => {
        if (onCanvas(e)) e.preventDefault();
    });

    grab('wheel', (e) => {
        if (!onCanvas(e)) return;
        e.stopPropagation();
        e.preventDefault();
        // Con Mayús muchos ratones mandan la rueda en horizontal.
        const d = e.deltaY || e.deltaX;
        if (e.shiftKey && tool === 'paint') {
            brushRadius = Math.min(12, Math.max(0.5, brushRadius - Math.sign(d) * 0.5));
            edView.brush(ground(), brushRadius);
            refresh();
        }
        // Rueda de ratón (±100 por muesca) o trackpad (pasos pequeños y seguidos).
        else cam.zoom(Math.max(-4, Math.min(4, d / 100)));
    });

    // ---- Teclado -------------------------------------------------------------------------

    const held = new Set<string>();
    const typing = (e: KeyboardEvent): boolean => {
        const t = e.target as HTMLInputElement | null;
        if (!t || !['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName)) return false;
        return t.type !== 'checkbox' && t.type !== 'range';
    };
    const CAMERA = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];

    /** Teclas con el editor abierto. Devuelve si la tecla era suya. */
    function shortcut(e: KeyboardEvent): boolean {
        const ctrl = e.ctrlKey || e.metaKey;
        if (op && !ctrl) {
            if (op.card && e.code === 'KeyR') {
                const sd = current();
                const o = sd.find(op.key);
                if (o && abilities(sd, op.key).rotate)
                    op.key = sd.setRot(op.key, o.rotDeg + (e.shiftKey ? -1 : 1) * sd.rotStep(op.key));
                select(op.key);
                return true;
            }
            const what = op.modal.key(e.key);
            if (what === 'confirm') endOp(true);
            else if (what === 'cancel') endOp(false);
            else if (what === 'update') {
                applyOp();
                ui.setHud(op.modal.hud());
            }
            if (what !== 'ignored') return true;
            // Cambiar de mover a girar sin soltar, como en Blender.
        }
        if (ctrl) {
            if (e.code === 'KeyZ') history(e.shiftKey ? 'redo' : 'undo');
            else if (e.code === 'KeyY') history('redo');
            else if (e.code === 'KeyS') void save();
            else return false;
            return true;
        }
        const o = selected();
        const kind = ({ KeyG: 'move', KeyR: 'rotate', KeyS: 'scale' } as Record<string, ModalKind>)[e.code];
        if (o && kind && !op?.card && !orbiting) {
            if (op) endOp(true);
            const now = selected();
            if (now) begin(kind, now);
            return true;
        }
        if (o && !op && e.code === 'KeyD' && e.shiftKey) {
            duplicate();
            return true;
        }
        if (o && !op && (e.code === 'KeyX' || e.code === 'Delete' || e.code === 'Backspace')) {
            remove();
            return true;
        }
        if (CAMERA.includes(e.code)) {
            if (e.code.startsWith('Arrow') || !o || orbiting) held.add(e.code);
            return true;
        }
        switch (e.code) {
            case 'ShiftLeft':
            case 'ShiftRight':
                held.add('Shift');
                return true;
            case 'F1':
                ui.showGuide();
                return true;
            case 'KeyF':
                focusSelected();
                return true;
            case 'KeyQ':
                setTool('select');
                return true;
            case 'KeyB':
                setTool(tool === 'paint' ? 'select' : 'paint');
                return true;
            case 'KeyP':
                enterPlay();
                return true;
            case 'Escape':
                if (card) {
                    card = null;
                    refresh();
                } else if (tool !== 'select') setTool('select');
                else select(null);
                return true;
        }
        return false;
    }

    window.addEventListener(
        'keydown',
        (e) => {
            const toggle = host.keys().includes(e.code);
            if (!active) {
                if (e.repeat || typing(e) || !(toggle || (playing && e.code === 'Escape'))) return;
                e.stopPropagation();
                e.preventDefault();
                if (playing) stopPlay();
                else void setActive(true);
                return;
            }
            if (ui.dialogOpen) {
                e.stopPropagation();
                if (e.code === 'Escape' || e.code === 'F1') {
                    e.preventDefault();
                    ui.closeDialog();
                }
                return;
            }
            if (typing(e)) {
                e.stopPropagation();
                if (e.code === 'Enter' || e.code === 'Escape') (e.target as HTMLElement).blur();
                return;
            }
            e.stopPropagation();
            if (toggle) {
                if (!e.repeat) void setActive(false);
                e.preventDefault();
            } else if (shortcut(e)) e.preventDefault();
        },
        true,
    );
    window.addEventListener('keyup', (e) => held.delete(e.code.startsWith('Shift') ? 'Shift' : e.code), true);
    window.addEventListener('blur', () => held.clear());

    // ---- Fotograma -------------------------------------------------------------------------

    let panelTimer = 0;
    scene.onBeforeRenderObservable.add(() => {
        view.fixedTime = active && daylight ? NOON : null;
        view.atmosphere.workLight = active && daylight;
        view.watch = active ? cam.focus : null;
        // De lejos la bruma lo pintaría todo de azul: mientras se edita no hay.
        if (scene.fogEnabled === active) scene.fogEnabled = !active;
        if (!active) return;
        const dt = Math.min(0.1, view.engine.getDeltaTime() / 1000);
        const on = (a: string, b: string): number => (held.has(a) || held.has(b) ? 1 : 0);
        const fwd = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown');
        const right = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
        if (fwd || right) cam.move(fwd, right, dt * (held.has('Shift') ? 3 : 1));
        if (toPlayer > 0) {
            toPlayer--;
            const p = view.player.model.root.position;
            cam.focus = { x: p.x, y: p.z };
        }
        const own = ownDoc();
        const floor = host.dungeon?.()?.floor;
        cam.apply(
            view.rig.camera,
            heights,
            own ? { width: own.map.ancho, depth: own.map.fondo, ...OWN_MAP_ORIGIN } : (floor ?? zone),
        );
        host.ownMaps?.current()?.view.update(dt, view.atmosphere.state.lampsOn, cam.focus.x, cam.focus.y);
        sync();
        if (hoverDirty) {
            hoverDirty = false;
            const o = tool === 'paint' || card || op || !mouseInside ? null : under();
            edView.setHover(o && o.key !== selectedKey && o.category !== 'zones' ? o : null);
        }
        edView.syncGrid(walkGrid(), (tool === 'paint' && ground()) || cam.focus, tool === 'paint' && !own);
        panelTimer -= dt;
        if (panelTimer > 0) return;
        panelTimer = 0.25;
        refresh();
        thumbs.want(ui.visibleThumbs());
        persist();
    });

    // Etiquetas: nombres de zona en cada área y el objeto elegido.
    const pool: HTMLDivElement[] = [];
    scene.onAfterRenderObservable.add(() => {
        if (!active) return;
        const engine = view.engine;
        const camera = view.rig.camera;
        const w = engine.getRenderWidth();
        const h = engine.getRenderHeight();
        const vp = camera.viewport.toGlobal(w, h);
        const tm = scene.getTransformMatrix();
        const sx = canvas.clientWidth / w;
        const sy = canvas.clientHeight / h;
        const sd = current();
        const items: Array<{ text: string; x: number; y: number; cls: string }> = [];
        const zonesById = new Map(doc.zoneList().map((z) => [z.id, z]));
        if (sd.kind === 'mundo' && edView.layers.has('zones')) {
            for (const o of edView.visibleObjects(cam.focus)) {
                if (o.category !== 'zones') continue;
                const z = zonesById.get(o.zoneId ?? '');
                items.push({ text: z?.name ?? o.label, x: o.x, y: o.y, cls: z?.safe ? 'safe' : '' });
            }
        }
        const sel = op ? null : selected();
        if (sel) items.push({ text: sel.label, x: sel.x, y: sel.y, cls: 'sel' });
        let used = 0;
        for (const it of items) {
            const lift = it.cls === 'sel' && sel && 'h' in sel.shape ? sel.shape.h + 0.6 : 2;
            const p = Vector3.Project(
                new Vector3(it.x, heights.sample(it.x, it.y) + lift, it.y),
                Matrix.IdentityReadOnly,
                tm,
                vp,
            );
            if (p.z < 0 || p.z > 1 || p.x < 0 || p.y < 0 || p.x > w || p.y > h) continue;
            const div = pool[used] ?? labels.appendChild(document.createElement('div'));
            pool[used] = div;
            used++;
            div.className = `ed-label ${it.cls}`;
            div.textContent = it.text;
            div.style.left = `${p.x * sx}px`;
            div.style.top = `${p.y * sy}px`;
            div.style.display = '';
        }
        for (let i = used; i < pool.length; i++) pool[i]!.style.display = 'none';
    });

    labels.style.display = 'none';
    if (stored?.active) void setActive(true);

    return {
        get active() {
            return active;
        },
        setActive: (on) => void setActive(on),
        serialize: (f) => doc.serialize(f),
        applied: (f) => doc.applied[f],
        scope: scopeId,
        objects: () =>
            current()
                .objects()
                .map(({ key, kind, label }) => ({ key, kind, label })),
        selected: () => {
            const o = selected();
            const scale =
                o &&
                current()
                    .fields(o.key)
                    .find((f) => f.name === 'scale')?.value;
            return o ? { key: o.key, x: o.x, y: o.y, rotDeg: o.rotDeg, ...(scale ? { scale } : {}) } : null;
        },
        gizmoPosition: () => gizmo.position,
        gizmoAxisPoint: () => gizmo.moveAxisPoint,
        gizmoHandlePoint: () => gizmo.activeHandlePoint,
        gizmoHovered: () => gizmo.isHovered,
    };
}
