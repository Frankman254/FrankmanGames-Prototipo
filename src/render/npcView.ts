// PNJ del pueblo en pantalla. Slice 05: mercaderes (personaje procedural en
// reposo que mira al jugador cuando está cerca, cartel con nombre y oficio, y
// una moneda que flota encima para que se reconozcan como tienda desde lejos).
// Slice 06: cualquier PNJ, con «!» (misión disponible) o «?» (misión por
// entregar) flotando encima; el signo tapa la moneda mientras está.
import {
    Color3,
    DynamicTexture,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    TransformNode,
    type AbstractMesh,
    type AssetContainer,
    type Scene,
    Vector3,
} from '@babylonjs/core';
import { language } from '../i18n';
import type { NpcMarkerState } from '../rpg/contracts';
import {
    drawQuestMarker,
    QUEST_MARKER_MODELS,
    QUEST_MARKER_SCALE,
    questMarkerFacing,
    questMarkerPhase,
    questMarkerPose,
    questMarkerTilt,
} from './questMarkerArt';
import { loadModelContainer } from './modelContainer';
import type { World } from '../sim/world';
import type { AnimationDataDef, AssetManifest } from '../data/worldSchema';
import type { HeightField } from '../world/terrain';
import type { AssetCache } from './assetCache';
import { createCharacter, type CharacterModel } from './characters/characterModel';
import { labelInView, nearShrink, stackLabels, topBarCeiling, type StackedLabel } from './labelStack';
import { npcModelAssetId, npcOutfit, npcSignText, npcYawTowardPlayer } from './npcVisualLogic';

interface NpcEls {
    model: CharacterModel;
    sign: Mesh;
    /** Sólo los mercaderes. */
    coin: Mesh | null;
    /** Signo dibujado: respaldo mientras no ha cargado la malla de su estado. */
    marker: Mesh;
    /** CDX-PN1-01: una copia de la malla por estado, creada la primera vez que hace falta. */
    marker3d: Partial<Record<NpcMarkerState, TransformNode>>;
    phase: number;
    x: number;
    z: number;
    /** Ancho del cartel pintado y lo que sube para no pisar a otro (ROTULOS-02). */
    signWidth: number;
    lift: number;
    /** De cerca el cartel encoge para no crecer en pantalla (1: su tamaño). */
    shrink: number;
    /** Nombre y oficio pintados en el cartel: si cambian, hay que rehacerlo. */
    signKey: string;
}

/** Lo que la vista necesita de un PNJ o mercader (`MerchantDef` y `NpcDef` lo cumplen). */
export interface NpcLook {
    name: string;
    title: string;
    /** Paleta de `data/assets.json` → `npc`. */
    look: string;
    /** GLB de `data/assets.json` para este PNJ (p. ej. `npc_diablica_espejo`); sin él, humanoide. */
    model?: string;
}

/** Distancia a la que el PNJ se gira hacia el jugador. */
const LOOK_RANGE = 8;
/** Más allá, el cartel del nombre no se lee: deja de dibujarse. */
const SIGN_RANGE = 22;
/** Más allá, el vecino no se dibuja (como las casas de `detail.json`); con margen para no parpadear. */
const SHOW_RANGE = 90;
const HIDE_RANGE = 105;
/** Más allá y fuera de cámara, se para (WIN-02: en el pueblo eran 204 pistas por vecino a la espalda). */
const ANIMATE_RANGE = 12;
/**
 * Hueco entre la cabeza y el borde inferior del cartel del nombre (0,85 m de alto). Con la cámara
 * alta, a 0,7 m de centro el cartel tapaba la corona de los PNJ con tocado (La Espeja).
 */
const SIGN_LIFT = 1.15;
/** Medio alto del cartel pintado y lo más que puede subir uno para no pisar a otro (m). */
const SIGN_HALF = 0.36;
const MAX_LIFT = 3;
/** Cuánto puede bajar un cartel para librar la barra de arriba, en metros. */
const MAX_DROP = 1.2;
const COIN_HALF = [
    [0, 0.034],
    [0.07, 0.03],
    [0.085, 0.012],
    [0.15, 0.012],
    [0.165, 0.036],
    [0.205, 0.036],
    [0.215, 0.022],
] as const;
/** Media sección de la moneda del mercader (radio, alto) y su espejo por debajo. */
const COIN_PROFILE = [
    ...COIN_HALF.map(([r, y]) => new Vector3(r, y, 0)),
    ...[...COIN_HALF].reverse().map(([r, y]) => new Vector3(r, -y, 0)),
];
const NAME_FONT = 'bold 46px "Trebuchet MS", "Segoe UI", sans-serif';
const TITLE_FONT = '30px "Trebuchet MS", "Segoe UI", sans-serif';

const MARKER_URLS: Record<string, string> = import.meta.glob('/assets/models/mision/*.glb', {
    query: '?url',
    import: 'default',
    eager: true,
});

export class NpcView {
    private readonly npcs = new Map<string, NpcEls>();
    private readonly coinMat: StandardMaterial;
    private readonly markerMats: Record<NpcMarkerState, StandardMaterial>;
    /** CDX-PN1-01: plantillas cargadas de los signos 3D (sin ellas, el dibujo). */
    private readonly markerModels: Partial<Record<NpcMarkerState, AssetContainer>> = {};
    private time = 0;
    /** Idioma con el que se pintaron los carteles. */
    private signLanguage = language();

    constructor(
        private readonly scene: Scene,
        private readonly chars: { assets: AssetManifest; animation: AnimationDataDef },
        private readonly cache: AssetCache,
        private readonly ground: HeightField,
        /** Mercaderes y PNJ por id (Slice 05 pasaba sólo los mercaderes). */
        private defs: Record<string, NpcLook>,
        private readonly shadows: { addCasters(meshes: readonly AbstractMesh[]): void },
    ) {
        this.coinMat = new StandardMaterial('npcCoin', scene);
        this.coinMat.diffuseColor = new Color3(1, 0.82, 0.25);
        this.coinMat.emissiveColor = new Color3(0.42, 0.3, 0.06);
        this.markerMats = {
            available: this.markerMaterial('available'),
            ready: this.markerMaterial('ready'),
            active: this.markerMaterial('active'),
        };
        for (const kind of Object.keys(QUEST_MARKER_MODELS) as NpcMarkerState[]) {
            const url = MARKER_URLS[QUEST_MARKER_MODELS[kind]];
            if (!url) continue;
            loadModelContainer(url, scene).then(
                (c) => {
                    this.markerModels[kind] = c;
                },
                (e: unknown) => console.warn('[npcView] signo de misión sin cargar', kind, e),
            );
        }
    }

    /** Malla de un PNJ → su id (picking del clic). */
    static npcIdOf(mesh: { metadata?: unknown } | null | undefined): string | null {
        const md = mesh?.metadata as { npcId?: string } | undefined;
        return typeof md?.npcId === 'string' ? md.npcId : null;
    }

    /** Id del PNJ bajo el cursor (en un mercader, el id del mercader). */
    pick(screenX: number, screenY: number): string | null {
        const hit = this.scene.pick(
            screenX,
            screenY,
            (m) => m.isPickable && m.isVisible && m.isEnabled() && NpcView.npcIdOf(m) !== null,
        );
        return hit?.hit ? NpcView.npcIdOf(hit.pickedMesh) : null;
    }

    private show(els: NpcEls, on: boolean): void {
        els.model.root.setEnabled(on);
        els.model.setPaused?.(!on);
        els.sign.setEnabled(on);
        if (!on) {
            els.marker.setEnabled(false);
            for (const n of Object.values(els.marker3d)) n.setEnabled(false);
        }
        els.coin?.setEnabled(on);
    }

    /** Muestra u oculta todos los PNJ ya creados (interiores: el mundo no los tiene). */
    setVisible(on: boolean): void {
        for (const els of this.npcs.values()) this.show(els, on);
    }

    /** `marker` dice qué signo lleva encima cada PNJ (sin él, ninguno). */
    sync(world: World, dt: number, marker?: (npcId: string) => NpcMarkerState | null): void {
        this.time += dt;
        // El cartel lleva el texto pintado: al cambiar de idioma se rehacen los que cambian.
        if (this.signLanguage !== language()) {
            this.signLanguage = language();
            for (const [id, els] of [...this.npcs]) if (this.nameOf(id) !== els.signKey) this.forget(id);
        }
        // Un mapa propio puede traer a alguien que ya existía fuera, y quedarse sin él al borrarlo.
        const here = new Set(world.npcs.map((n) => n.npcId));
        for (const [id, els] of this.npcs) if (els.model.root.isEnabled(false) && !here.has(id)) this.show(els, false);
        this.stackSigns(dt);
        for (const n of world.npcs) {
            let els = this.npcs.get(n.npcId);
            if (!els) {
                els = this.create(n.npcId, n.merchantId !== null);
                this.npcs.set(n.npcId, els);
            }
            els.x = n.pos.x;
            els.z = n.pos.y;
            const y = this.ground.sample(els.x, els.z);
            const m = els.model;
            const p = world.player.pos;
            const dx = p.x - els.x;
            const dz = p.y - els.z;
            // WIN-02: los vecinos de los otros pueblos se repasaban pieza por pieza en cada fotograma.
            const on = m.root.isEnabled(false);
            const near = Math.hypot(dx, dz) < (on ? HIDE_RANGE : SHOW_RANGE);
            if (near !== on) this.show(els, near);
            if (!near) {
                // WIN-07: el modelo termina de cargar después de `show`, y arranca animado: se vuelve a parar.
                m.setPaused?.(true);
                continue;
            }
            m.root.position.set(els.x, y, els.z);
            if (dx * dx + dz * dz < LOOK_RANGE * LOOK_RANGE)
                m.root.rotation.y = npcYawTowardPlayer(els.x, els.z, p.x, p.y);
            // Un clip suelto (mascara, saludo) manda: no se le pisa con el reposo.
            if (!m.gesturing && m.state !== 'idle') m.play('idle');
            m.update(dt, 0);
            m.setPaused?.(dx * dx + dz * dz > ANIMATE_RANGE * ANIMATE_RANGE && !this.onScreen(m));
            const top = y + m.height + els.lift;
            els.sign.position.set(els.x, top + SIGN_LIFT, els.z);
            els.sign.scaling.setAll(els.shrink);
            const above = top + SIGN_LIFT - SIGN_HALF * (1 - els.shrink);
            // El nombre sólo se lee de cerca: a más de 22 m era una llamada por fotograma sin
            // servicio. La moneda del mercader aguanta más (buscas la tienda desde el muelle).
            const d2 = dx * dx + dz * dz;
            els.sign.isVisible = d2 < SIGN_RANGE * SIGN_RANGE;
            const mk = marker?.(n.npcId) ?? null;
            const node = mk ? this.marker3dOf(n.npcId, els, mk) : null;
            for (const [k, other] of Object.entries(els.marker3d)) if (k !== mk) other.setEnabled(false);
            els.marker.setEnabled(mk !== null && node === null);
            if (mk) {
                const pose = questMarkerPose(this.time, els.phase);
                // El 3D mide ~1 m: más alto que el dibujo, para no tapar el cartel del nombre.
                const y = above + (node ? 1.2 : 0.95) + pose.bob;
                if (node) {
                    node.setEnabled(true);
                    node.position.set(els.x, y, els.z);
                    const cam = this.scene.activeCamera?.globalPosition;
                    node.rotation.y = (cam ? questMarkerFacing(els.x, els.z, cam.x, cam.z) : 0) + pose.yaw;
                    node.rotation.x = cam ? -questMarkerTilt(cam.y - y, Math.hypot(cam.x - els.x, cam.z - els.z)) : 0;
                } else {
                    els.marker.material = this.markerMats[mk];
                    els.marker.position.set(els.x, y, els.z);
                }
            }
            if (els.coin) {
                els.coin.setEnabled(mk === null);
                els.coin.position.set(els.x, above + 0.8 + Math.sin(this.time * 2) * 0.08, els.z);
                els.coin.rotation.y = this.time * 1.8;
            }
        }
    }

    /** ROTULOS-02: decide cuánto sube cada cartel visible, con lo que se dibujó en el fotograma anterior. */
    private stackSigns(dt: number): void {
        const camera = this.scene.activeCamera;
        if (!camera) return;
        const view = camera.getViewMatrix().m;
        const shown: NpcEls[] = [];
        const labels: StackedLabel[] = [];
        const scales: number[] = [];
        const ceiling = topBarCeiling(camera.fov, this.scene.getEngine().getRenderingCanvas()?.clientHeight ?? 0);
        // La subida del mundo se ve más corta cuanto más desde arriba mira la cámara.
        const upY = Math.max(0.25, view[5]!);
        for (const els of this.npcs.values()) {
            if (!els.sign.isEnabled(false) || !els.sign.isVisible) {
                els.lift = 0;
                continue;
            }
            const p = els.sign.position;
            const y = p.y - els.lift;
            const signed = els.marker.isEnabled(false) || Object.values(els.marker3d).some((m) => m.isEnabled(false));
            shown.push(els);
            const seen = labelInView(view, { x: p.x, y, z: p.z });
            els.shrink = nearShrink(seen.depth);
            const k = seen.scale;
            const half = SIGN_HALF * els.shrink;
            scales.push(k);
            labels.push({
                across: seen.across * k,
                up: seen.up * k,
                width: els.signWidth * els.shrink * k,
                below: half * k,
                above: (signed ? 1.7 * upY : els.coin ? 1.05 * upY : half) * k,
                text: half * k,
                maxDrop: MAX_DROP * upY * k,
            });
        }
        const lifts = stackLabels(labels, MAX_LIFT * upY, ceiling);
        shown.forEach((els, i) => {
            const lift = scales[i] ? lifts[i]! / scales[i]! : 0;
            els.lift += (lift / upY - els.lift) * Math.min(1, dt * 10);
        });
    }

    private onScreen(m: CharacterModel): boolean {
        const camera = this.scene.activeCamera;
        return !camera || m.meshes.some((mesh) => camera.isInFrustum(mesh));
    }

    /**
     * Reproduce un clip suelto del PNJ (máscara on/off, baile). `MascaraOn`/`MascaraOff` ya no
     * encienden ni apagan la malla: mueven el hueso `careta` del GLB, que lleva la careta de la
     * cara a la mano izquierda y la deja ahí (o la devuelve). Se ve la transición, sin pop.
     * False si el modelo no tiene ese clip.
     */
    playGesture(npcId: string, clip: string): boolean {
        const els = this.npcs.get(npcId);
        if (!els) return false;
        // Las danzas pedidas desde el diálogo van un 20 % más despacio que el compás de combate:
        // así se leen los pasos y duran más. En combate `playSpell` sigue usando su propia cadencia.
        const speed = clip.startsWith('Danza_') ? 0.8 : 1;
        return els.model.playNamed?.(clip, undefined, speed) ?? false;
    }

    private create(id: string, merchant: boolean): NpcEls {
        const def = this.defs[id] ?? { name: id, title: '', look: 'default' };
        // Un PNJ con `model` usa su GLB (clips propios, máscara); los demás, el
        // humanoide procedural con la paleta `npc`.
        const assetId = npcModelAssetId(def.model, this.chars.assets);
        const entry = this.chars.assets[assetId] ?? this.chars.assets['player'];
        if (!entry) throw new Error('[assets] falta la entrada «npc» (o «player»)');
        const model = createCharacter(
            this.scene,
            assetId,
            `npc-${id}`,
            entry,
            this.chars.animation,
            this.cache,
            assetId === 'npc' ? def.look : 'default',
        );
        const tag = (): void => {
            for (const mesh of model.meshes) {
                mesh.isPickable = true;
                mesh.metadata = { ...(mesh.metadata as object | undefined), npcId: id };
            }
            this.shadows.addCasters(model.meshes);
        };
        if (model.ready) void model.ready.then(tag);
        else tag();
        const palette = entry.palettes[assetId === 'npc' ? def.look : 'default'] ?? entry.palettes['default'];
        if (palette && !this.defs[id]?.model?.startsWith('npc_')) model.setColors?.({ ...palette, ...npcOutfit(id) });
        model.play('idle');

        const { name, title, key: signKey } = npcSignText(def);
        const { sign, width: signWidth } = this.nameplate(id, name, title);
        let coin: Mesh | null = null;
        if (merchant) {
            // Perfil torneado: canto alto, fondo hundido y botón en el centro, para que se lea como moneda.
            coin = MeshBuilder.CreateLathe(`npc-coin-${id}`, { shape: COIN_PROFILE, tessellation: 28 }, this.scene);
            coin.convertToFlatShadedMesh();
            // El fondo hundido, más oscuro: de lejos el relieve solo no se ve.
            const at = coin.getVerticesData('position')!;
            const tone: number[] = [];
            for (let i = 0; i < at.length; i += 9) {
                const r = [0, 3, 6].reduce((sum, k) => sum + Math.hypot(at[i + k]!, at[i + k + 2]!), 0) / 3;
                const c = r > 0.075 && r < 0.16 ? 0.45 : 1;
                for (let k = 0; k < 3; k++) tone.push(c, c * (c < 1 ? 0.85 : 1), c * (c < 1 ? 0.6 : 1), 1);
            }
            coin.setVerticesData('color', tone);
            coin.rotation.x = Math.PI / 2;
            coin.bakeCurrentTransformIntoVertices();
            coin.material = this.coinMat;
            coin.isPickable = false;
        }
        const marker = MeshBuilder.CreatePlane(`npc-marker-${id}`, { width: 0.75, height: 0.75 }, this.scene);
        marker.billboardMode = Mesh.BILLBOARDMODE_ALL;
        marker.isPickable = false;
        marker.setEnabled(false);
        return {
            model,
            sign,
            coin,
            marker,
            marker3d: {},
            phase: questMarkerPhase(id),
            x: 0,
            z: 0,
            signWidth,
            lift: 0,
            shrink: 1,
            signKey,
        };
    }

    /**
     * CDX-PN1-01: la copia de la malla de `kind` para este PNJ (null si aún no cargó). Los clips
     * `giro` y `vaiven` del archivo no se usan: el giro y el vaivén van por código
     * (`questMarkerPose`), sin un grupo de animación por PNJ. Materiales compartidos.
     */
    private marker3dOf(id: string, els: NpcEls, kind: NpcMarkerState): TransformNode | null {
        const have = els.marker3d[kind];
        if (have) return have;
        const tpl = this.markerModels[kind];
        if (!tpl) return null;
        const inst = tpl.instantiateModelsToScene((name) => `npc-marker-${id}-${kind}:${name}`, false, {
            doNotInstantiate: true,
        });
        for (const g of inst.animationGroups) {
            g.stop();
            g.dispose();
        }
        const holder = new TransformNode(`npc-marker3d-${id}-${kind}`, this.scene);
        holder.scaling.setAll(QUEST_MARKER_SCALE);
        for (const r of inst.rootNodes) {
            r.parent = holder;
            for (const m of r.getChildMeshes(false)) m.isPickable = false;
        }
        els.marker3d[kind] = holder;
        return holder;
    }

    /**
     * Signo de misión («!», «?» o «?» apagado), sin luz de escena (se ve de noche). PN1-05: a
     * trazos, provisional hasta el arte de CDX-PN1-01 (`questMarkerArt.ts`).
     */
    private markerMaterial(kind: NpcMarkerState): StandardMaterial {
        const size = 128;
        const tex = new DynamicTexture(`npc-marker-tex-${kind}`, { width: size, height: size }, this.scene, true);
        tex.hasAlpha = true;
        drawQuestMarker(tex.getContext() as CanvasRenderingContext2D, kind, size);
        tex.update();
        const mat = new StandardMaterial(`npc-marker-mat-${kind}`, this.scene);
        mat.diffuseTexture = tex;
        mat.emissiveColor = Color3.White();
        mat.disableLighting = true;
        mat.useAlphaFromDiffuseTexture = true;
        mat.backFaceCulling = false;
        return mat;
    }

    /** Cartel que siempre mira a la cámara, con el nombre y el oficio. */
    private nameplate(id: string, name: string, title: string): { sign: Mesh; width: number } {
        const w = 512;
        const h = 128;
        const tex = new DynamicTexture(`npc-sign-tex-${id}`, { width: w, height: h }, this.scene, true);
        tex.hasAlpha = true;
        const ctx = tex.getContext() as CanvasRenderingContext2D;
        ctx.clearRect(0, 0, w, h);
        // El fondo, a la medida del texto: un nombre corto no tapa al vecino con cartel vacío.
        ctx.font = NAME_FONT;
        const nameWidth = ctx.measureText(name).width;
        ctx.font = TITLE_FONT;
        const box = Math.min(w - 16, Math.max(nameWidth, ctx.measureText(title).width) + 52);
        ctx.fillStyle = 'rgba(20, 16, 12, 0.72)';
        ctx.beginPath();
        ctx.roundRect((w - box) / 2, 10, box, h - 20, 24);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f2d98a';
        ctx.font = NAME_FONT;
        ctx.fillText(name, w / 2, 60, w - 48);
        ctx.fillStyle = '#d8cbb0';
        ctx.font = TITLE_FONT;
        ctx.fillText(title, w / 2, 100, w - 48);
        tex.update();
        const mat = new StandardMaterial(`npc-sign-mat-${id}`, this.scene);
        mat.diffuseTexture = tex;
        mat.emissiveColor = Color3.White();
        mat.disableLighting = true;
        mat.useAlphaFromDiffuseTexture = true;
        mat.backFaceCulling = false;
        const plane = MeshBuilder.CreatePlane(`npc-sign-${id}`, { width: 3.4, height: 0.85 }, this.scene);
        plane.material = mat;
        plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
        plane.isPickable = false;
        return { sign: plane, width: (box / w) * 3.4 };
    }

    /**
     * Cambia las definiciones sin recargar (modo edición): las fichas con nombre
     * y oficio nuevos se rehacen, las que desaparecen se retiran del escenario.
     */
    setDefs(defs: Record<string, NpcLook>): void {
        this.defs = defs;
        for (const id of [...this.npcs.keys()]) {
            const els = this.npcs.get(id)!;
            if (!(id in defs)) {
                this.forget(id);
                continue;
            }
            // El cartel lleva el nombre pintado en la textura: si cambió, fuera y se
            // vuelve a crear en el próximo `sync`.
            if (this.nameOf(id) !== els.signKey) this.forget(id);
        }
    }

    /** Retira un PNJ del escenario y de la memoria de la vista. */
    forget(id: string): void {
        const els = this.npcs.get(id);
        if (!els) return;
        this.npcs.delete(id);
        els.model.dispose();
        (els.sign.material as StandardMaterial | null)?.diffuseTexture?.dispose();
        els.sign.material?.dispose();
        els.sign.dispose(false, false);
        els.coin?.dispose(false, false);
        els.marker.dispose(false, false);
        // Los materiales son de la plantilla, compartidos: no se tiran con la copia.
        for (const n of Object.values(els.marker3d)) n.dispose(false, false);
    }

    private nameOf(id: string): string {
        return npcSignText(this.defs[id] ?? { name: id, title: '' }).key;
    }
}
