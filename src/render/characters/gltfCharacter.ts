// Personaje desde un glTF/GLB de assets/ con sus AnimationGroups. Mismo
// contrato que el procedural: estados → animaciones por nombre (data/assets.json),
// fundido por pesos y eventos por tiempo normalizado. Mientras carga no se ve
// nada; si falla, lo dice en consola y queda vacío.
import {
    Color3,
    Matrix,
    TransformNode,
    Vector3,
    type AbstractMesh,
    type AnimationGroup,
    type AssetContainer,
    type Material,
    type Node,
    type Observer,
    type Scene,
    type Mesh,
} from '@babylonjs/core';
import type { AssetEntry } from '../../data/worldSchema';
import { crossedEvents, type AnimEvent } from '../../world/anim';
import { pickStride, type Stride } from '../../world/locomotion';
import { modelPartsFor, type BodyType, type CharacterLook } from '../../world/look';
import type { AnimState } from '../../world/rigs';
import type { AssetCache } from '../assetCache';
import { spellSpeed } from './castPace';
import type { CharacterModel, PlayOptions } from './characterModel';
import ajusteEquipo from '../../../data/art/ajusteEquipo.json';
import posesManos from '../../../data/art/poses_manos.json';
import {
    attachFitted,
    attachHeld,
    HAND_JOINT,
    DESIGN_PARTS,
    HAIR_PARTS,
    heldJoint,
    WORN_PARTS,
    type BoneFit,
    type HeldSlot,
} from './heldGear';
import { addFaceOverlay, applyBrows, browPiece, softenFaceAlpha, type FaceMaterial } from './faceDetails';
import { applyBodyMass, massMeters, residualWidth } from './bodyMass';
import {
    coversPart,
    FLAT_HAIR_HEADS,
    inSkinnedSet,
    pieceItemId,
    SKINNED_DROPS,
    SKINNED_SETS,
    SkinnedSet,
    skinnedSetUrl,
} from './skinnedSet';
import { cordClipFor } from './setCordsMath';
import { RiderPose } from './riderPose';
import { IRIS_SELF_LIGHT, isVroidHero, lightIris, paletteGain, type IrisMaterial } from './eyeTint';
import { drawsBow, freeProfile, handGrips, handProfiles } from './gripPose';
import { HandGrip, type BakedHands } from './handGrip';
import { RunningLegs } from './runningLegs';
import { RestGestures } from './restGestures';
import type { WorkTool } from './workAnim';
import { mountWorkTool, toolTip } from './workTools';
import { dropsHair, hoodHairDrops } from './headHair';
import { SecondaryPhysics, DEFAULT_CHAIN_CONFIG, type Vec3 } from './secondaryPhysics';

/** Tabla de ajuste de las piezas a medida (EQ-10), por GLB (nombre sin `.glb`) y hueso. */
const FIT = ajusteEquipo as unknown as Readonly<Record<string, Readonly<Record<string, BoneFit>>>>;

/** Dedos medidos de cada héroe (CDX-MANOS-01), por GLB (nombre sin `.glb`). */
const HANDS = posesManos.heroes as unknown as Readonly<Record<string, BakedHands>>;

type GltfEntry = Extract<AssetEntry, { kind: 'gltf' }>;
type Palette = GltfEntry['palettes'][string];
type Tintable = { name: string; albedoColor?: Color3; emissiveColor?: Color3 };

/**
 * PERF-01: peso de un grupo que suena solo. Babylon trata cualquier peso distinto de -1 como
 * mezcla y pasa cada pista por la mezcla tardía (~200 pistas por personaje y fotograma); con -1
 * las escribe directo. El resultado es idéntico cuando no hay fundido ni gesto.
 */
const SOLO = -1;
const GHOST_GLOW = new Color3(0.25, 0.35, 0.55);

/** Segundos de entrada y de salida de un clip suelto (saludo, máscara, emote). */
const GESTURE_BLEND = 0.22;
const MIN_WEIGHT = 0.001;
export function gestureWeight(t: number, seconds: number): number {
    const k = Math.min(1, Math.max(0, Math.min(t, seconds - t) / Math.min(GESTURE_BLEND, seconds / 2)));
    // Nunca 0: Babylon da por parado un clip sin peso y no avanzaría jamás.
    return Math.max(MIN_WEIGHT, k * k * (3 - 2 * k));
}
const BODY_WIDTH: Readonly<Record<BodyType, number>> = { slim: 0.9, average: 1, stout: 1.14 };

/** Lo que baja el jinete sentado (la cadera queda sobre la silla), en altura del modelo. */
export const RIDE_SEAT_DROP = 0.42;

export class GltfCharacter implements CharacterModel {
    readonly root: TransformNode;
    readonly height: number;
    readonly meshes: AbstractMesh[] = [];
    /** Se cumple cuando el modelo ya está en la escena: entonces hay mallas que etiquetar. */
    readonly ready: Promise<void>;
    private readonly inner: TransformNode;
    private groups = new Map<AnimState, AnimationGroup>();
    /** Todos los AnimationGroups del GLB por nombre de pista (para `playNamed`). */
    private readonly byName = new Map<string, AnimationGroup>();
    /** Clip suelto en curso (máscara, saludo): se reproduce una vez y devuelve al reposo. */
    private gesture: { group: AnimationGroup; onDone?: () => void; speed: number; loop: boolean; t: number } | null =
        null;
    /** `playNamed` pedido antes de que el GLB terminara de cargar. */
    private pendingNamed: { clip: string; onDone?: () => void; speed?: number; loop?: boolean } | null = null;
    /** `spell`: el clip es una danza de hechizo (`spellClips`) que hace de `cast` hasta que cambie el estado. */
    private cur: {
        state: AnimState;
        key: string;
        group: AnimationGroup;
        last: number;
        spell?: boolean;
        /** MARCHA-02: índice del estilo de `strides` que suena (-1: aún el clip general). */
        stride?: number;
    } | null = null;
    private fading: Array<{ group: AnimationGroup; w: number }> = [];
    private pending: { state: AnimState; opts: PlayOptions } | null = null;
    private disposed = false;
    /** Copia del modelo: esqueleto y clips no se van con el nodo y hay que soltarlos aparte. */
    private inst: {
        skeletons: Array<{ dispose(): void; returnToRest(): void }>;
        animationGroups: Array<{ dispose(): void }>;
    } | null = null;
    private readonly joints = new Map<string, Node>();
    /** Raíz del glTF instanciado: los sitios de `wear` se miden en su espacio. */
    private gltfRoot: Node | null = null;
    /** Montado: postura de jinete por encima del clip (la aplica cada fotograma tras las animaciones). */
    private pose: 'ride' | null = null;
    private riderPose: RiderPose | null = null;
    private poseMount: string | undefined;
    private poseObserver: Observer<Scene> | null = null;
    /** PERS-PUL-01: postura de las manos según el arma (héroes VRoid). */
    private handGrip: HandGrip | null = null;
    private runCarry = 0;
    /** ANIM-CARGA: gestos del personaje quieto (mirar alrededor, estirarse…). */
    private rest: RestGestures | null = null;
    private readonly sceneRef: Scene;
    /** Materiales teñibles con su color base y la ranura de la paleta que los tiñe. */
    private readonly tints: Array<{ mat: Tintable; base: Color3; slot: string; glows: boolean }> = [];
    private shade = 1;
    /** PERS-PUL-01: luz propia de cada iris VRoid, que `setEmissive` suma en vez de pisar. */
    private readonly irisGlow = new Map<unknown, Color3>();
    /** Físicas secundarias: huesos `fis_*` con muelle y amortiguación. */
    private secondaryPhys: SecondaryPhysics | null = null;
    /** Huesos `fis_*` por grupo de cadena (nombre → TransformNode). */
    private secondaryBones: Array<Array<{ node: TransformNode; restPos: Vec3 }>> = [];
    /** Ajuares con piel montados (CDX-PJ-02). */
    private readonly skinnedSets: SkinnedSet[] = [];
    /** Piernas que corren mientras se lanza andando. */
    private legs: RunningLegs | null = null;
    /** Inercia pendiente para aplicar en el observer. */
    private inertiaVec: Vec3 = { x: 0, y: 0, z: 0 };
    /** MASC-SKINS: variante de material (`KHR_materials_variants`) pedida y la ya puesta. */
    private variant: string | null = null;
    private shownVariant: string | null = null;
    /** Variante → material del archivo cargado, por nombre de malla (sin el prefijo de la copia). */
    private variantTable: Map<string, Map<string, Material>> | null = null;
    private readonly variantName: string;

    constructor(
        scene: Scene,
        assetId: string,
        name: string,
        private readonly entry: GltfEntry,
        cache: AssetCache,
        private readonly blendSeconds: number,
        private palette?: Palette,
        private readonly look?: CharacterLook,
    ) {
        // Proporciones elegidas al crear el personaje (sólo el aspecto; la simulación no cambia).
        const [sy, sxz] = look?.bodyScale ?? [1, 1];
        this.height = entry.height * entry.scale * sy;
        this.sceneRef = scene;
        this.variantName = name;
        this.root = new TransformNode(name, scene);
        this.inner = new TransformNode(`${name}:inner`, scene);
        this.inner.parent = this.root;
        this.inner.rotation.y = (entry.yawDeg * Math.PI) / 180;
        this.inner.scaling.setAll(entry.scale);
        this.inner.scaling.y *= sy;
        // CLA-CR1: la complexión ya no es solo ancho; una parte queda como escala y el resto es masa.
        this.inner.scaling.x *= residualWidth(sxz);
        this.inner.scaling.z *= residualWidth(sxz);
        if (look && entry.parts) {
            const k = BODY_WIDTH[look.bodyType];
            this.inner.scaling.x *= k;
            this.inner.scaling.z *= k;
        }
        this.ready = Promise.all([cache.instantiate(assetId, name), cache.load(assetId)])
            .then(([inst, container]) => {
                if (this.disposed) {
                    inst.dispose();
                    return;
                }
                this.inst = inst;
                for (const n of inst.rootNodes) n.parent = this.inner;
                this.gltfRoot = inst.rootNodes[0] ?? null;
                const wanted = look && entry.parts ? modelPartsFor(look) : null;
                const parts = new Set<string>();
                for (const n of inst.rootNodes)
                    for (const m of n.getChildMeshes(false))
                        parts.add(m.name.slice(m.name.indexOf(':') + 1).replace(/_primitive\d+$/, ''));
                const pick = pieceChooser(look, parts);
                const unused: AbstractMesh[] = [];
                for (const n of inst.rootNodes) {
                    for (const d of n.getDescendants(false)) this.joints.set(d.name.slice(d.name.indexOf(':') + 1), d);
                    for (const m of n.getChildMeshes(false)) {
                        const part = m.name.slice(m.name.indexOf(':') + 1).replace(/_primitive\d+$/, '');
                        if ((!wanted || wanted.has(part)) && pick(part)) this.meshes.push(m);
                        else unused.push(m);
                    }
                }
                // Un aspecto no cambia en una copia (otro aspecto es otra copia): lo que no usa se borra.
                const kept = new Set(this.meshes.map((m) => m.material));
                for (const m of unused) {
                    if (m.material && !kept.has(m.material)) {
                        kept.add(m.material);
                        m.material.dispose(false, true);
                    }
                    m.dispose(false, false);
                }
                // CLA-CR1: masa de la complexión (tronco y miembros, no cabeza ni manos).
                if (sxz !== 1) {
                    this.root.computeWorldMatrix(true);
                    const rootScale = Math.abs(this.root.absoluteScaling.y) || 1;
                    applyBodyMass(this.meshes, massMeters(sxz), (mesh) => {
                        mesh.computeWorldMatrix(true);
                        const a = mesh.absoluteScaling;
                        return (Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z)) / 3 / rootScale;
                    });
                }
                this.dressFace(scene);
                // Físicas secundarias: buscar huesos `fis_*` y construir cadenas.
                this.buildSecondaryPhysics();
                this.variantTable = variantTableOf(container);
                this.applyVariant();
                this.applyPalette();
                for (const [state, clip] of Object.entries(entry.clips)) {
                    const g = inst.animationGroups.find((a) => a.name.endsWith(clip));
                    if (g) this.groups.set(state as AnimState, g);
                    else console.warn(`[gltf] ${name}: no hay animación «${clip}» para ${state}`);
                }
                // Índice por nombre de pista para `playNamed` (clips extra: máscara, saludos).
                for (const g of inst.animationGroups) if (!this.byName.has(g.name)) this.byName.set(g.name, g);
                // La careta viaja por el hueso `careta` sólo en `MascaraOn`/`MascaraOff`. El
                // exportador glTF mete un canal por hueso en CADA animación, así que en el resto
                // la pista dejaría la careta pegada a la cara. Se quitan esos canales: tras
                // `MascaraOff` la máscara se queda en la mano y `Reposo` no la devuelve de golpe.
                for (const g of inst.animationGroups) {
                    const esGesto = /Mascara(On|Off)$/.test(g.name);
                    if (esGesto) continue;
                    for (const ta of [...g.targetedAnimations]) {
                        const nm = ta.target.name ?? '';
                        if (nm === 'careta' || nm.endsWith(':careta')) g.removeTargetedAnimation(ta.animation);
                    }
                }
                for (const g of inst.animationGroups) g.stop();
                if (name === 'player') {
                    for (const skeleton of inst.skeletons) skeleton.returnToRest();
                    this.riderPose = new RiderPose(this.root, this.joints);
                    const rest = new RestGestures(this.root, this.joints);
                    if (rest.ok) this.rest = rest;
                }
                if (look) {
                    const legs = new RunningLegs(this.joints);
                    if (legs.ok) this.legs = legs;
                }
                // PERS-PUL-01: los dedos se cierran según el arma; los ejes se miden en reposo.
                if (look && isVroidHero(entry.file)) {
                    if (name !== 'player') for (const skeleton of inst.skeletons) skeleton.returnToRest();
                    const heroKey = entry.file.replace(/^.*\//, '').replace(/\.glb$/, '');
                    const grip = new HandGrip(this.joints, HANDS[heroKey] ?? null);
                    if (grip.ok) {
                        grip.set(handGrips(look.weapon, look.offhand), handProfiles(look.weapon, look.offhand));
                        this.handGrip = grip;
                        if (!this.poseObserver)
                            this.poseObserver = this.sceneRef.onAfterAnimationsObservable.add(() =>
                                this.applyPoseAndSecondary(),
                            );
                    }
                }
                // Tras medir la mano: AGARRE-ARMAS-01 coloca el arma con esos ejes.
                void this.holdGear(scene, name);
                const p = this.pending ?? { state: 'idle' as AnimState, opts: {} };
                this.pending = null;
                this.play(p.state, p.opts);
                if (this.pendingNamed) {
                    const n = this.pendingNamed;
                    this.pendingNamed = null;
                    this.playNamed(n.clip, n.onDone, n.speed, n.loop);
                }
            })
            .catch((err: unknown) => console.error(`[gltf] ${name}: no se pudo cargar`, err));
    }

    /** CREADOR-02: forma y grosor de las cejas, y la capa de rubor y pecas. */
    private dressFace(scene: Scene): void {
        const look = this.look;
        if (!look) return;
        const partOf = (m: AbstractMesh): string => m.name.slice(m.name.indexOf(':') + 1);
        for (const m of [...this.meshes]) {
            if (/^Ceja_/.test(partOf(m))) applyBrows(m as Mesh, look.brows, look.browThickness ?? 0);
            else if (/^Cara_\d/.test(partOf(m)) && m.material && paletteSlot(m.material.name) === 'skin') {
                const layer = addFaceOverlay(m as Mesh, this.entry.file, look.blush ?? 0, look.freckles ?? 0, scene);
                if (layer) this.meshes.push(layer);
            }
        }
    }

    /**
     * Lo que el personaje lleva en las manos (F17): el modelo del objeto equipado, si existe,
     * sustituye a la pieza del diseño o genérica de ese hueco. Sin nada equipado en un hueco,
     * la pieza del diseño solo se queda si es del tipo que lleva (p. ej. la lanza para una lanza).
     */
    private async holdGear(scene: Scene, name: string): Promise<void> {
        const look = this.look;
        if (!look || look.weaponItem === undefined) return;
        // Lo puesto se coloca con la pose de reposo. La copia nace con la pose que tuviera el original
        // (tumbado, agachado…), no en reposo: se devuelve el esqueleto al reposo antes de medir y la
        // animación lo vuelve a mover en el siguiente fotograma (creador 2026-11-24: el ajuar de la
        // Diablica se descolocaba al cambiar de equipo).
        for (const sk of this.inst?.skeletons ?? []) sk.returnToRest();
        const worn = this.wornPlacements(look);
        // Piezas a medida (EQ-10): una malla por hueso, pegadas con la tabla de ajuste de este GLB.
        const fitted = new Set<string>();
        const root = this.gltfRoot as TransformNode | null;
        const items = [look.weaponItem, look.headItem, look.backItem, ...(look.bodyItems ?? [])].filter(
            (i): i is string => !!i,
        );
        // Ajuar con piel (CDX-PJ-02): si el héroe tiene el archivo del conjunto, sus piezas van
        // pesadas a su esqueleto y sustituyen a las rígidas de `equipo.glb`.
        const heroKey = this.entry.file.replace(/^.*\//, '').replace(/\.glb$/, '');
        const skinnedDrop = new Set<string>();
        if (root) {
            for (const setId of SKINNED_SETS) {
                // Lo de la izquierda también puede ser del conjunto (dos bastones, CDX-PJ-05).
                const wanted = new Set([...items, look.offhandItem ?? ''].filter((i) => inSkinnedSet(setId, i)));
                const url = wanted.size > 0 ? skinnedSetUrl(setId, heroKey) : undefined;
                if (!url) continue;
                const set = await SkinnedSet.mount(scene, url, name, wanted, this.inner, this.joints, root, {
                    R: look.weaponItem ?? null,
                    L: look.offhandItem ?? null,
                });
                if (this.disposed) {
                    set?.dispose();
                    return;
                }
                if (!set) continue;
                this.skinnedSets.push(set);
                this.meshes.push(...set.meshes);
                for (const id of set.items) {
                    fitted.add(id);
                    const slot = /_(chest|waist|feet|hands)$/.exec(id)?.[1];
                    const drop =
                        setId === 'iguanera' && slot === 'feet' ? ['Botas'] : (slot && SKINNED_DROPS[slot]) || [];
                    for (const part of drop) skinnedDrop.add(part);
                }
                if (!this.poseObserver)
                    this.poseObserver = this.sceneRef.onAfterAnimationsObservable.add(() =>
                        this.applyPoseAndSecondary(),
                    );
            }
        }
        const fit = FIT[this.entry.file.replace(/^.*\//, '').replace(/\.glb$/, '')];
        if (root && fit) {
            // Reposo de cada hueso de la tabla, medido ya: tras el primer `await` la animación
            // y el movimiento del personaje cambian los huesos.
            const rootInv = freshWorld(root).invert();
            const restRel = new Map<string, Matrix>();
            for (const bone of Object.keys(fit)) {
                const j = this.joints.get(bone) as TransformNode | undefined;
                if (j) restRel.set(bone, freshWorld(j).multiply(rootInv));
            }
            for (const item of items) {
                if (fitted.has(item)) continue;
                const parts = await attachFitted(scene, item, this.joints, name, fit, restRel);
                if (this.disposed) return;
                if (parts.length === 0) continue;
                fitted.add(item);
                this.meshes.push(...parts);
            }
            // La ropa del héroe asoma por las piezas a medida: la blusa tapa `Ropa` (torso y brazos),
            // la falda `Ropa2` (cadera y muslos) y el traje entero solo se quita con pecho, falda y pies.
            const slots = new Set(
                [...fitted]
                    .filter((id) => !id.startsWith('iguanera_'))
                    .map((id) => /_(chest|waist|feet|hands|amulet|head|back|staff)$/.exec(id)?.[1]),
            );
            const drop = [
                ...skinnedDrop,
                ...(slots.has('chest') ? ['Ropa'] : []),
                ...(slots.has('waist') ? ['Ropa2'] : []),
                ...(slots.has('chest') && slots.has('waist') && slots.has('feet') ? ['Traje'] : []),
            ];
            for (const m of [...this.meshes]) {
                const part = m.name.slice(m.name.indexOf(':') + 1).replace(/_primitive\d+$/, '');
                if (!drop.includes(part) && ![...fitted].some((id) => coversPart(id, part))) continue;
                this.meshes.splice(this.meshes.indexOf(m), 1);
                m.dispose(false, false);
            }
        }
        for (const slot of ['weapon', 'offhand'] as HeldSlot[]) {
            const item = slot === 'weapon' ? look.weaponItem : look.offhandItem;
            const joint = heldJoint(slot, look.weapon);
            const hand = this.joints.get(joint);
            // AGARRE-ARMAS-01 (b): en la mano VRoid el mango cruza la palma, centrado en el puño.
            const kind = slot === 'weapon' ? look.weapon : look.offhand;
            const side = joint === HAND_JOINT.offhand ? 'L' : 'R';
            const hold = this.handGrip?.holdMatrix(side, kind) ?? undefined;
            const gripped = this.handGrip?.holdMatrix(side, kind, true) ?? undefined;
            const own =
                item && (slot === 'offhand' ? this.skinnedSets.some((s) => s.leftItem === item) : fitted.has(item))
                    ? true
                    : item && hand
                      ? await attachHeld(scene, item, hand, name, hold, gripped)
                      : false;
            if (this.disposed) return;
            const keepDesign = !own && (slot === 'weapon' ? look.weapon !== 'none' : look.offhand !== 'none');
            if (keepDesign) continue;
            for (const m of [...this.meshes]) {
                const part = m.name.slice(m.name.indexOf(':') + 1).replace(/_primitive\d+$/, '');
                if (!DESIGN_PARTS[slot].includes(part)) continue;
                this.meshes.splice(this.meshes.indexOf(m), 1);
                m.dispose(false, false);
            }
        }
        for (const w of worn) {
            const own = fitted.has(w.item) || (await attachHeld(scene, w.item, w.joint, name, w.local));
            if (this.disposed) return;
            if (!own) continue;
            const drop: readonly string[] =
                w.slot === 'head' && dropsHair(look.headKind, this.entry.file)
                    ? [...WORN_PARTS.head, ...HAIR_PARTS]
                    : WORN_PARTS[w.slot];
            for (const m of [...this.meshes]) {
                const part = m.name.slice(m.name.indexOf(':') + 1).replace(/_primitive\d+$/, '');
                if (!drop.includes(part)) continue;
                this.meshes.splice(this.meshes.indexOf(m), 1);
                m.dispose(false, false);
            }
        }
        // PERS-PUL-01: bajo capucha, el pelo aplastado si el modelo lo trae; si no, el normal.
        const flat = look.headKind === 'hood' || (fitted.has(look.headItem ?? '') && FLAT_HAIR_HEADS.has(look.headItem ?? ''));
        const hooded = !!look.headItem && flat && !dropsHair(look.headKind, this.entry.file);
        const partOf = (m: AbstractMesh) => m.name.slice(m.name.indexOf(':') + 1).replace(/_primitive\d+$/, '');
        const { drop: hairDrop } = hoodHairDrops(this.meshes.map(partOf), hooded);
        for (const m of [...this.meshes]) {
            if (!hairDrop.includes(partOf(m))) continue;
            this.meshes.splice(this.meshes.indexOf(m), 1);
            m.dispose(false, false);
        }
        const holders = new Set<Node>(worn.map((w) => w.joint));
        for (const slot of ['weapon', 'offhand'] as HeldSlot[]) {
            const hand = this.joints.get(heldJoint(slot, look.weapon));
            if (hand) holders.add(hand);
        }
        for (const h of holders)
            for (const m of (h as TransformNode).getChildMeshes(false))
                if (!this.meshes.includes(m)) this.meshes.push(m);
    }

    /**
     * Cabeza y espalda: el objeto va al hueso de su sitio en `wear`, con la transformación local
     * que lo deja en `at` (espacio del glTF) y a su escala con el hueso en reposo.
     */
    private wornPlacements(
        look: CharacterLook,
    ): Array<{ slot: 'head' | 'back'; item: string; joint: Node; local: Matrix }> {
        const out: Array<{ slot: 'head' | 'back'; item: string; joint: Node; local: Matrix }> = [];
        const root = this.gltfRoot as TransformNode | null;
        if (!root) return out;
        const rootInv = freshWorld(root).invert();
        for (const slot of ['head', 'back'] as const) {
            const item = slot === 'head' ? look.headItem : look.backItem;
            const anchor = this.entry.wear[slot];
            const joint = anchor ? (this.joints.get(anchor.joint) as TransformNode | undefined) : undefined;
            if (!item || !anchor || !joint) continue;
            const place = (slot === 'head' && look.headKind && anchor.kinds[look.headKind]) || anchor;
            const rel = freshWorld(joint).multiply(rootInv);
            const local = Matrix.Scaling(place.scale, place.scale, place.scale)
                .multiply(Matrix.Translation(...place.at))
                .multiply(rel.invert());
            out.push({ slot, item, joint, local });
        }
        return out;
    }

    /** Velocidad natural del clip de caminar: la medida o, sin ella, la de correr por las duraciones. */
    get walkSpeed(): number {
        return this.entry.walkSpeed ?? this.entry.runSpeed * (this.clipSeconds('run') / this.clipSeconds('walk'));
    }

    get state(): AnimState | null {
        return this.cur?.state ?? this.pending?.state ?? null;
    }

    /** Clip real para ese estado (los animales no traen «Caminar»). */
    hasClip(state: AnimState): boolean {
        return this.groups.has(state);
    }

    get runSpeed(): number {
        return this.entry.runSpeed;
    }

    get finished(): boolean {
        if (!this.cur) return false;
        return !this.isLoop(this.cur.state) && !this.cur.group.isPlaying;
    }

    private isLoop(state: AnimState): boolean {
        return state === 'idle' || state === 'walk' || state === 'run';
    }

    impactTime(state: AnimState): number {
        const ev = (this.entry.events[state] ?? []).find((e) => e.type === 'hit' || e.type === 'cast');
        return ev ? ev.t : 0.5;
    }

    clipSeconds(state: AnimState): number {
        const g = this.groups.get(state);
        if (!g) return 1;
        const fps = g.targetedAnimations[0]?.animation.framePerSecond ?? 60;
        return (g.to - g.from) / fps;
    }

    private normalized(g: AnimationGroup): number {
        const a = g.animatables[0];
        if (!a || g.to <= g.from) return 0;
        return Math.min(1, Math.max(0, (a.masterFrame - g.from) / (g.to - g.from)));
    }

    play(state: AnimState, opts: PlayOptions = {}): void {
        if (this.groups.size === 0) {
            this.pending = { state, opts };
            return;
        }
        // Sin clip «Caminar» (animales, procedurales de bicho) el walk usa el de
        // correr y sus eventos: mismo aspecto que antes de existir la marcha.
        let key: string = state;
        let g = this.groups.get(state);
        if (!g && state === 'walk') {
            g = this.groups.get('run');
            key = 'run';
        }
        if (!g) {
            g = this.groups.get('idle')!;
            key = 'idle';
        }
        // Una danza de hechizo sigue sonando mientras dure su estado (aviso → ataque → recuperación).
        if (this.cur && !opts.restart && (this.cur.group === g || ((this.cur.spell || this.cur.stride !== undefined) && this.cur.state === state))) {
            this.cur.group.speedRatio = opts.speed ?? 1;
            this.cur.state = state;
            return;
        }
        this.startGroup(g, state, key, this.isLoop(state), opts.speed ?? 1);
    }

    /** Arranca un grupo como estado base, fundiendo el anterior. */
    private startGroup(
        g: AnimationGroup,
        state: AnimState,
        key: string,
        loop: boolean,
        speed: number,
        spell = false,
    ): void {
        this.setPaused(false);
        // Si vuelve a un clip que aún se apagaba, deja de apagarse: al terminar lo pararía y quedaría congelado.
        this.fading = this.fading.filter((f) => f.group !== g);
        if (this.cur && this.cur.group !== g) {
            // Con SOLO el grupo escribía directo; para mezclarse tiene que tener peso real.
            this.cur.group.setWeightForAllAnimatables(1);
            this.fading.push({ group: this.cur.group, w: 1 });
        }
        // Entre marchas se conserva la fase: el pie que estaba apoyado sigue apoyado.
        const phase = this.cur && this.strides(state) && this.strides(this.cur.state) ? this.normalized(this.cur.group) : 0;
        g.start(loop, speed, g.from, g.to, false);
        if (phase > 0) g.goToFrame(g.from + phase * (g.to - g.from));
        g.setWeightForAllAnimatables(this.fading.length > 0 ? 0 : SOLO);
        this.cur = { state, key, group: g, last: phase, spell, ...(this.strides(state) ? { stride: -1 } : {}) };
    }

    private strides(state: AnimState): readonly Stride[] | undefined {
        return state === 'walk' || state === 'run' ? this.entry.strides[state] : undefined;
    }

    /** MARCHA-02: pone el estilo que toca a esta velocidad, sin perder el paso. Devuelve su velocidad natural. */
    private strideFor(moveSpeed: number): number | null {
        const c = this.cur!;
        const list = this.strides(c.state);
        if (!list) return null;
        const at = pickStride(list, c.stride ?? -1, moveSpeed);
        if (at !== c.stride) {
            const g = this.named(list[at]!.clip);
            if (!g) return null;
            if (g !== c.group) {
                const { state, key, group } = c;
                // Si aún estaba entrando, se releva sin más: fundirlo desde peso 1 daría un tirón.
                const entering = this.fading.length > 0;
                const last = this.normalized(group);
                this.startGroup(g, state, key, true, 1);
                if (entering) {
                    this.fading = this.fading.filter((f) => f.group !== group);
                    group.stop();
                }
                this.cur!.last = last;
            }
            this.cur!.stride = at;
        }
        return list[at]!.speed;
    }

    /**
     * Danza del hechizo `n` (de `spellClips`, el hechizo k usa el clip k mod n), acompasada para que
     * su impacto caiga al acabar el aviso. Devuelve false si el modelo no tiene danzas o el clip.
     */
    playSpell(n: number, telegraphSeconds: number): boolean {
        const list = this.entry.spellClips;
        if (list.length === 0 || this.groups.size === 0) return false;
        const pick = list[((n % list.length) + list.length) % list.length]!;
        const g = this.named(pick.clip);
        if (!g) return false;
        const fps = g.targetedAnimations[0]?.animation.framePerSecond ?? 60;
        const seconds = (g.to - g.from) / fps;
        this.startGroup(g, 'cast', pick.clip, false, spellSpeed(pick.t, seconds, telegraphSeconds), true);
        return true;
    }

    /** El GLB puede traer el grupo como `clip` o `algo:clip`: busca exacto y luego por sufijo. */
    private named(clip: string): AnimationGroup | undefined {
        const g = this.byName.get(clip);
        if (g) return g;
        for (const [k, v] of this.byName) if (k.endsWith(clip)) return v;
        return undefined;
    }

    playNamed(clip: string, onDone?: () => void, speed = 1, loop = false): boolean {
        const g = this.named(clip);
        if (!g) return false;
        const v = Math.max(0.25, speed);
        if (!this.cur) {
            this.pendingNamed = { clip, onDone, speed: v, loop };
            return true;
        }
        this.setPaused(false);
        this.gesture?.group.stop();
        // Entra fundiéndose desde el reposo (`blendGesture`); antes aparecía de golpe.
        this.cur.group.setWeightForAllAnimatables(1);
        g.start(loop, v, g.from, g.to, false);
        g.setWeightForAllAnimatables(MIN_WEIGHT);
        this.gesture = { group: g, onDone, speed: v, loop, t: 0 };
        return true;
    }

    /** Herramienta del oficio en la mano (CDX-ANIM-OFI-01) y lo que se apagó para tomarla. */
    private workTool: WorkTool | null = null;
    private readonly workTools = new Map<WorkTool, TransformNode>();
    private readonly stowed: AbstractMesh[] = [];

    setWorkTool(tool: WorkTool | null, grip = 'axe'): void {
        if (tool === this.workTool) return;
        for (const t of this.workTools.values()) t.setEnabled(false);
        for (const m of this.stowed.splice(0)) if (!m.isDisposed()) m.setEnabled(true);
        this.workTool = tool;
        if (!tool) return;
        for (const m of this.heldMeshes()) {
            if (!m.isEnabled(false)) continue;
            m.setEnabled(false);
            this.stowed.push(m);
        }
        const ready = this.workTools.get(tool);
        if (ready) return ready.setEnabled(true);
        const hand = this.joints.get(HAND_JOINT.weapon) as TransformNode | undefined;
        const hold = this.handGrip?.holdMatrix('R', grip, true);
        if (!hand || !hold) return;
        void mountWorkTool(this.sceneRef, tool, hand, this.root.name, hold).then((node) => {
            if (!node) return;
            if (this.disposed || this.workTools.has(tool)) return node.dispose(false, false);
            this.workTools.set(tool, node);
            this.meshes.push(...node.getChildMeshes(false));
            node.setEnabled(this.workTool === tool);
        });
    }

    workToolTip(): Vector3 | null {
        const node = this.workTool ? this.workTools.get(this.workTool) : undefined;
        return node ? Vector3.TransformCoordinates(toolTip(node), node.computeWorldMatrix(true)) : null;
    }

    /** Mallas de lo que lleva en las manos: arma y escudo sueltos, del diseño o del ajuar con piel. */
    private heldMeshes(): AbstractMesh[] {
        const look = this.look;
        const held = new Set([look?.weaponItem, look?.offhandItem].filter((i): i is string => !!i));
        const design = [...DESIGN_PARTS.weapon, ...DESIGN_PARTS.offhand];
        const tools = new Set([...this.workTools.values()].flatMap((t) => t.getChildMeshes(false)));
        const hands = [HAND_JOINT.weapon, HAND_JOINT.offhand].map((j) => this.joints.get(j));
        return this.meshes.filter((m) => {
            if (m.isDisposed() || tools.has(m)) return false;
            const part = m.name.slice(m.name.indexOf(':') + 1).replace(/_primitive\d+$/, '');
            if (design.includes(part)) return true;
            const item = pieceItemId(m.name);
            if (item && held.has(item)) return true;
            // Un guante a medida (`obj_x@handR`) se queda puesto.
            return !m.name.includes('@') && hands.some((h) => h && m.isDescendantOf(h));
        });
    }

    private paused = false;

    /** WIN-01: cada PNJ mueve unas 200 pistas por fotograma aunque esté en otra provincia. */
    setPaused(on: boolean): void {
        if (on === this.paused || !this.cur) return;
        // Un gesto o un fundido a medias se dejan terminar: se pausa después.
        if (on && (this.gesture || this.fading.length > 0)) return;
        this.paused = on;
        if (on) this.cur.group.pause();
        else this.cur.group.restart();
    }

    /** Gesto de reposo por id, sin esperar a que toque. */
    restGesture(id: string): boolean {
        return this.rest?.start(id) ?? false;
    }

    get gesturing(): boolean {
        return this.gesture !== null;
    }

    /** Detiene el clip suelto en curso (emote, máscara…) y devuelve al estado base. */
    stopGesture(): void {
        if (this.gesture) {
            this.gesture.group.stop();
            this.gesture = null;
            this.pendingNamed = null;
            this.cur?.group.setWeightForAllAnimatables(SOLO);
        }
    }

    /** Apaga un poco más los estados anteriores (escalados por `share`) y devuelve el peso del actual. */
    private fadePrevious(dt: number, share: number): number {
        const step = this.blendSeconds > 0 ? dt / this.blendSeconds : 1;
        let curW = 1;
        this.fading = this.fading.filter((f) => {
            f.w -= step;
            if (f.w <= 0) {
                f.group.stop();
                return false;
            }
            f.group.setWeightForAllAnimatables(f.w * share);
            curW = Math.min(curW, 1 - f.w);
            return true;
        });
        return curW;
    }

    /** Peso del clip suelto: sube al empezar y baja antes de acabar, para que no dé tirones. */
    private blendGesture(dt: number): void {
        const gesture = this.gesture!;
        const { group, speed } = gesture;
        gesture.t += dt;
        const fps = group.targetedAnimations[0]?.animation.framePerSecond ?? 60;
        const seconds = (group.to - group.from) / fps / speed;
        const t = this.normalized(group) * seconds;
        // En bucle solo hay entrada: entre vuelta y vuelta no asoma el reposo.
        const w = gesture.loop ? gestureWeight(gesture.t, Infinity) : gestureWeight(t, seconds);
        group.setWeightForAllAnimatables(w);
        // El estado anterior sigue apagándose por debajo (saludar justo al dejar de correr).
        this.cur!.group.setWeightForAllAnimatables((1 - w) * this.fadePrevious(dt, 1 - w));
    }

    /** El clip suelto terminó: se apaga y el estado base recupera el peso. */
    private endGesture(): void {
        if (!this.gesture) return;
        const { group, onDone } = this.gesture;
        this.gesture = null;
        group.stop();
        onDone?.();
        this.cur?.group.setWeightForAllAnimatables(SOLO);
    }

    update(dt: number, moveSpeed: number): AnimEvent[] {
        const out: AnimEvent[] = [];
        if (!this.cur) return out;
        let c = this.cur;
        const carry = c.state === 'run' && !this.gesture && !this.pose ? 1 : 0;
        this.runCarry += (carry - this.runCarry) * Math.min(1, dt * 10);
        this.handGrip?.setRunning(this.runCarry);
        this.rest?.update(dt, c.state === 'idle' && !this.gesture && !this.pose);
        this.legs?.update(dt, c.state === 'cast' && moveSpeed > 0.3 && !this.pose, ...this.runClipAt(moveSpeed));
        // Con un clip suelto en curso, el grupo base solo cede su peso (`blendGesture`):
        // el gesto termina solo (no en bucle) y devuelve el peso al estado base.
        if (this.gesture) {
            if (!this.gesture.group.isPlaying) {
                this.endGesture();
                this.pendingNamed = null;
            } else this.blendGesture(dt);
            return out;
        }
        if (c.state === 'run' || c.state === 'walk') {
            // Cadencia: el clip de correr está hecho para `runSpeed`; caminar es el
            // mismo paso más lento, así que su velocidad natural es la proporción de
            // duraciones (medido en los GLB: 0,667 s correr / 1,067 s caminar). Sin
            // clip propio (c.key==='run') sigue valiendo la regla antigua.
            const natural =
                this.strideFor(moveSpeed) ??
                (c.key === 'walk' && this.groups.has('walk') ? this.walkSpeed : this.entry.runSpeed);
            c = this.cur;
            c.group.speedRatio = Math.min(this.entry.maxAnimRate, Math.max(0.3, moveSpeed / natural));
        }
        const curW = this.fadePrevious(dt, 1);
        c.group.setWeightForAllAnimatables(this.fading.length > 0 ? curW : SOLO);
        const t = this.normalized(c.group);
        const wrapped = t < c.last;
        for (const e of crossedEvents(this.entry.events[c.key] ?? [], c.last, t, wrapped))
            out.push({ type: e.type, clip: c.state });
        c.last = t;
        return out;
    }

    private applyPalette(): void {
        const seen = new Set<Tintable>();
        for (const m of this.meshes) {
            const mat = m.material as unknown as Tintable | null;
            if (!mat?.albedoColor || seen.has(mat)) continue;
            seen.add(mat);
            const slot = paletteSlot(mat.name);
            const glows = slot.startsWith('brillo_');
            // ROPA-VECINOS-01: el pantalón es una ranura aparte, que sin color propio sigue a la camisa.
            const key = glows ? slot.slice(7) : slot === 'cloth' && mat.name.includes('_trousers:') ? 'legs' : slot;
            const rgb = slotColor(this.palette, key);
            if (rgb) {
                mat.albedoColor = new Color3(rgb[0], rgb[1], rgb[2]).toLinearSpace();
                if (glows && mat.emissiveColor) mat.emissiveColor = mat.albedoColor.clone();
            }
            if (this.entry.ghost) {
                const t = mat as unknown as { alpha: number; disableDepthWrite: boolean };
                t.alpha = 0.55;
                t.disableDepthWrite = true;
                if (!slot.startsWith('brillo_')) mat.emissiveColor = GHOST_GLOW.clone();
            }
            if (isVroidHero(this.entry.file)) softenFaceAlpha(mat as unknown as FaceMaterial);
            // PERS-PUL-01: el iris VRoid es una textura oscura; la ganancia le devuelve el color.
            const gain = paletteGain(key, this.entry.file);
            if (gain !== 1) lightIris(mat as unknown as IrisMaterial);
            this.tints.push({ mat, base: mat.albedoColor.scale(gain), slot: key, glows });
        }
        this.setShade(this.shade, true);
    }

    /**
     * MASC-SKINS: pone la variante de material del GLB (`KHR_materials_variants`). Cada copia lleva
     * su propio clon del material (las texturas se comparten con el archivo cargado), así que
     * cambiarla o borrar la copia no toca a las demás. Sin variantes en el archivo no hace nada.
     */
    setVariant(id: string | null): void {
        this.variant = id;
        if (this.variantTable) this.applyVariant();
    }

    private applyVariant(): void {
        const id = this.variant;
        if (id === this.shownVariant || !this.variantTable) return;
        const table = id ? this.variantTable.get(id) : undefined;
        if (!table) return;
        for (const m of this.meshes) {
            const src = table.get(m.name.slice(m.name.indexOf(':') + 1));
            if (!src) continue;
            const old = m.material;
            const mat = src.clone(`${this.variantName}:${src.name}`);
            if (!mat) continue;
            m.material = mat;
            for (const t of this.tints) if (t.mat === (old as unknown as Tintable)) t.mat = mat as unknown as Tintable;
            if (old && old !== mat && !this.meshes.some((o) => o.material === old)) old.dispose(false, true);
        }
        this.shownVariant = id;
        this.setShade(this.shade, true);
    }

    setColors(palette: Palette): void {
        this.palette = palette;
        // Aún cargando: `applyPalette` usará la nueva al terminar.
        for (const t of this.tints) {
            const rgb = slotColor(palette, t.slot);
            if (!rgb) continue;
            t.base = new Color3(rgb[0], rgb[1], rgb[2]).toLinearSpace().scale(paletteGain(t.slot, this.entry.file));
            if (t.glows && t.mat.emissiveColor) t.mat.emissiveColor = t.base.clone();
        }
        this.setShade(this.shade, true);
    }

    socket(joint: string, out: Vector3): Vector3 {
        const node = this.joints.get(joint) as TransformNode | undefined;
        if (node?.getAbsolutePosition) return out.copyFrom(node.getAbsolutePosition());
        // Sin ese hueso: a media altura del personaje.
        return out.copyFrom(this.root.getAbsolutePosition()).addInPlaceFromFloats(0, this.height * 0.6, 0);
    }

    lowestFoot(out: Vector3): Vector3 {
        const l = this.joints.get('footL') as TransformNode | undefined;
        const r = this.joints.get('footR') as TransformNode | undefined;
        if (!l || !r) return out.copyFrom(this.root.getAbsolutePosition());
        const a = l.getAbsolutePosition();
        const b = r.getAbsolutePosition();
        // El hueso está en el tobillo; la suela, un poco más abajo.
        out.copyFrom(a.y < b.y ? a : b);
        out.y -= 0.09 * this.entry.scale;
        return out;
    }

    setEmissive(r: number, g: number, b: number): void {
        for (const m of this.meshes) {
            const mat = m.material as {
                name: string;
                emissiveColor?: { set(r: number, g: number, b: number): void };
            } | null;
            if (mat?.name.includes('brillo_')) continue;
            const iris = mat && this.irisGlow.get(mat);
            if (iris) mat.emissiveColor?.set(iris.r + r, iris.g + g, iris.b + b);
            else if (this.entry.ghost) mat?.emissiveColor?.set(GHOST_GLOW.r + r, GHOST_GLOW.g + g, GHOST_GLOW.b + b);
            else mat?.emissiveColor?.set(r, g, b);
        }
    }

    setShade(k: number, force = false): void {
        // Asignar `albedoColor` marca el material para recompilar: sólo cuando cambia el tono
        // (se llama en cada fotograma por enemigo).
        if (k === this.shade && !force) return;
        this.shade = k;
        this.irisGlow.clear();
        for (const { mat, base, slot } of this.tints) {
            mat.albedoColor = base.scale(k);
            if (paletteGain(slot, this.entry.file) === 1 || !mat.emissiveColor) continue;
            const glow = base.scale(k * IRIS_SELF_LIGHT);
            this.irisGlow.set(mat, glow);
            mat.emissiveColor = glow.clone();
        }
    }

    /** Pelvis a la silla: la distancia bajo la cadera se midió en las mallas VRoid en postura de jinete. */
    riderContact(out: Vector3): boolean {
        if (!this.entry.file.startsWith('assets/models/heroes_vroid/') || !this.riderPose) return false;
        const hips = this.joints.get('hips');
        if (!(hips instanceof TransformNode)) return false;
        this.root.computeWorldMatrix(true);
        hips.computeWorldMatrix(true);
        out.copyFrom(hips.getAbsolutePosition()).subtractInPlace(this.root.getAbsolutePosition());
        const depth = this.entry.file.endsWith('_f.glb') ? 0.041 : 0.088;
        out.y -= depth * this.inner.scaling.y;
        return true;
    }

    /** Jinete: pose anatómica ajustada al ancho del asiento, incluso al lanzar hechizos. */
    setPose(pose: 'ride' | null, mountModel?: string): void {
        if (pose === this.pose && mountModel === this.poseMount) return;
        if (!pose) this.riderPose?.clear();
        this.pose = pose;
        this.poseMount = mountModel;
        if (pose && !this.poseObserver)
            this.poseObserver = this.sceneRef.onAfterAnimationsObservable.add(() => this.applyPoseAndSecondary());
    }

    /** Clip de correr que toca a esta velocidad y su ritmo. */
    private runClipAt(moveSpeed: number): [AnimationGroup | null, number] {
        const list = this.entry.strides.run;
        const s = list ? list[pickStride(list, -1, moveSpeed)] : undefined;
        const clip = (s && this.named(s.clip)) ?? this.groups.get('run') ?? null;
        return [clip, Math.min(this.entry.maxAnimRate, Math.max(0.3, moveSpeed / (s?.speed ?? this.entry.runSpeed)))];
    }

    private applyPoseAndSecondary(): void {
        this.legs?.apply();
        if (this.pose) this.riderPose?.apply(this.poseMount, this.cur?.state === 'idle' && !this.gesture);
        this.rest?.apply();
        // El clip del oficio trae sus propios dedos, cerrados sobre la herramienta.
        if (this.workTool) return this.finishPose();
        this.handGrip?.setFree(this.gesture || this.pose ? null : freeProfile(this.cur?.state ?? null));
        this.handGrip?.setDrawing(drawsBow((this.gesture ?? this.cur)?.group.name));
        this.handGrip?.apply();
        this.finishPose();
    }

    private finishPose(): void {
        // Cintas y falda del ajuar con piel, al compás del clip que suena.
        if (this.skinnedSets.length > 0) {
            const clip = this.cur && this.cur.key === this.cur.state ? cordClipFor(this.cur.state) : null;
            const phase = this.cur ? this.normalized(this.cur.group) : 0;
            const dt = this.sceneRef.getEngine().getDeltaTime() / 1000;
            for (const set of this.skinnedSets) set.update(clip, phase, dt);
        }
        // Aplicar físicas secundarias después de las animaciones y la pose.
        this.applySecondaryPhysics();
    }

    /**
     * Construye las cadenas de físicas secundarias a partir de los huesos `fis_*`.
     * Se llama una vez, después de cargar el GLB.
     */
    private buildSecondaryPhysics(): void {
        // Buscar huesos `fis_*` y agruparlos por cadena.
        // Cada cadena empieza con un hueso raíz (no `fis_`) y sigue con hijos `fis_`.
        // Por simplicidad, agrupamos todos los `fis_*` en una sola cadena por ahora.
        const fisBones: Array<{ node: TransformNode; restPos: Vec3 }> = [];
        const rootInv =
            this.gltfRoot instanceof TransformNode ? this.gltfRoot.computeWorldMatrix(true).clone().invert() : null;
        if (!rootInv) return;

        for (const [name, node] of this.joints) {
            if (!name.startsWith('fis_')) continue;
            const tn = node as TransformNode | undefined;
            if (!tn) continue;
            // Posición de reposo en espacio del gltfRoot.
            const worldPos = tn.getAbsolutePosition();
            const localPos = Vector3.TransformCoordinates(worldPos, rootInv);
            fisBones.push({ node: tn, restPos: { x: localPos.x, y: localPos.y, z: localPos.z } });
        }

        if (fisBones.length === 0) return;

        this.secondaryPhys = new SecondaryPhysics();
        this.secondaryPhys.buildChains(
            fisBones.map((b) => [{ restPos: b.restPos }]),
            DEFAULT_CHAIN_CONFIG,
            [],
        );
        this.secondaryBones = fisBones.map((b) => [b]);
        // Registrar el observer para aplicar las físicas después de las animaciones.
        if (!this.poseObserver) {
            this.poseObserver = this.sceneRef.onAfterAnimationsObservable.add(() => this.applyPoseAndSecondary());
        }
    }

    /** Aplica las posiciones calculadas por las físicas secundarias a los huesos. */
    private applySecondaryPhysics(): void {
        if (this.paused || !this.secondaryPhys || this.secondaryBones.length === 0) return;
        const positions = this.secondaryPhys.update(0, this.inertiaVec);
        const rootInv =
            this.gltfRoot instanceof TransformNode ? this.gltfRoot.computeWorldMatrix(true).clone().invert() : null;
        if (!rootInv) return;

        for (let i = 0; i < positions.length; i++) {
            const chain = positions[i];
            if (!chain || chain.length === 0) continue;
            const boneGroup = this.secondaryBones[i];
            if (!boneGroup || boneGroup.length === 0) continue;
            const bone = boneGroup[0];
            if (!bone) continue;
            const pos = chain[0];
            if (!pos) continue;
            // Convertir de espacio local a world.
            const worldPos = Vector3.TransformCoordinates(new Vector3(pos.x, pos.y, pos.z), rootInv);
            // Desplazamiento relativo a la posición de reposo.
            const restWorld = Vector3.TransformCoordinates(
                new Vector3(bone.restPos.x, bone.restPos.y, bone.restPos.z),
                rootInv,
            );
            const dx = worldPos.x - restWorld.x;
            const dy = worldPos.y - restWorld.y;
            const dz = worldPos.z - restWorld.z;
            const parent = bone.node.parent as TransformNode | null;
            if (parent) {
                const parentInv = parent.computeWorldMatrix(true).clone().invert();
                const currentWorld = bone.node.getAbsolutePosition();
                const currentLocal = Vector3.TransformCoordinates(currentWorld, parentInv);
                bone.node.position.set(currentLocal.x + dx, currentLocal.y + dy, currentLocal.z + dz);
            }
        }
    }

    /**
     * Inercia del cuerpo para las físicas secundarias.
     * `accel` = aceleración lineal (m/s²), `yawRate` = velocidad de giro (rad/s).
     */
    setInertia(accel: number, yawRate: number, dt: number): void {
        if (!this.secondaryPhys) return;
        // La inercia lineal se aplica en el eje X (hacia delante del personaje).
        // La gravedad ya está en el motor; aquí solo pasamos la aceleración del personaje.
        this.inertiaVec = { x: accel * 0.5, y: 0, z: yawRate * 0.3 };
        this.secondaryPhys.update(dt, this.inertiaVec);
    }

    /** Congela las físicas secundarias (lejos de la cámara). */
    freezeSecondary(): void {
        this.secondaryPhys?.freeze();
    }

    /** Descongela las físicas secundarias (cerca de la cámara). */
    thawSecondary(): void {
        this.secondaryPhys?.thaw();
    }

    dispose(): void {
        this.disposed = true;
        this.secondaryPhys?.dispose();
        this.secondaryPhys = null;
        this.secondaryBones = [];
        if (this.poseObserver) this.sceneRef.onAfterAnimationsObservable.remove(this.poseObserver);
        this.poseObserver = null;
        for (const set of this.skinnedSets) set.dispose();
        this.skinnedSets.length = 0;
        for (const g of this.groups.values()) g.stop();
        // Las copias de equipo.glb comparten material y textura con el archivo cargado (y con los
        // demás personajes): se quitan antes, sin sus materiales, para que el siguiente modelo
        // (otro aspecto, otro sexo) no reciba un material ya borrado.
        for (const m of this.root.getChildMeshes(false))
            if (m.name.includes(':obj_') && !m.isDisposed()) m.dispose(false, false);
        this.root.dispose(false, true);
        for (const g of this.inst?.animationGroups ?? []) g.dispose();
        for (const s of this.inst?.skeletons ?? []) s.dispose();
        this.inst = null;
    }
}

/** Color de una ranura en la paleta; `legs` sin color propio es el de `cloth`. */
function slotColor(palette: Palette | undefined, slot: string): Palette['cloth'] | undefined {
    return palette?.[slot as keyof Palette] ?? (slot === 'legs' ? palette?.cloth : undefined);
}

/**
 * Ranura de tinte de un material: el tramo tras el último `:` sin el sufijo `.NNN` de Blender.
 * La copia antepone su nombre (`player:`) y los héroes llevan el suyo (`heroe_cazador:cloth`),
 * así que el primer `:` no basta (PJ-H01).
 */
export function paletteSlot(materialName: string): string {
    return materialName.slice(materialName.lastIndexOf(':') + 1).replace(/\.\d+$/, '');
}

/**
 * Héroes por piezas (scripts/blender/heroe_piezas.py): de las variantes `Cara_N` sólo queda
 * la elegida (la 0 si no hay elección) y de los peinados `Pelo_<corte>`, el elegido; `bald`
 * no deja ninguno. Sin corte elegido queda el primero que aparezca. De las cejas `Ceja_<estilo>`
 * (PJ-H01), la elegida o `natural`. El resto pasa siempre.
 */
export function pieceChooser(look?: CharacterLook, parts?: ReadonlySet<string>): (part: string) => boolean {
    // Un modelo con una sola cara (la cabeza anime de PJ-H04) la usa para cualquier variante.
    const wantedFace = `Cara_${look?.face ?? 0}`;
    const face = !parts || parts.has(wantedFace) ? wantedFace : 'Cara_0';
    const wantedBrow = browPiece(look?.brows);
    const brow = !parts || parts.has(wantedBrow) ? wantedBrow : 'Ceja_natural';
    let firstHair: string | null = null;
    return (part) => {
        if (/^Cara_\d+$/.test(part)) return part === face;
        if (/^Ceja_[a-z]+$/.test(part)) return part === brow;
        if (!/^Pelo_(short|long|bun)$/.test(part)) return true;
        if (look?.hairCut !== undefined) return part === `Pelo_${look.hairCut}`;
        firstHair ??= part;
        return part === firstHair;
    };
}

/**
 * Matriz de mundo del nodo con toda su cadena de padres recalculada. `computeWorldMatrix(true)`
 * solo rehace la del propio nodo y usa la que tengan guardada sus padres; en una copia recién
 * instanciada esas pueden ser viejas o la identidad, y las piezas del ajuar caían lejos del hueso
 * (creador 2026-11-24, ajuar de la Diablica al cambiar de equipo andando o montado).
 */
function freshWorld(node: Node): Matrix {
    const chain: Node[] = [];
    for (let n: Node | null = node; n; n = n.parent) chain.push(n);
    for (let i = chain.length - 1; i >= 0; i--) chain[i]!.computeWorldMatrix(true);
    return node.getWorldMatrix().clone();
}

/**
 * MASC-SKINS: tabla de variantes del archivo cargado (la deja el cargador de `KHR_materials_variants`
 * en la raíz del glTF): variante → (nombre de malla → material). Vacía si el archivo no las trae.
 */
function variantTableOf(container: AssetContainer): Map<string, Map<string, Material>> {
    const out = new Map<string, Map<string, Material>>();
    for (const root of container.meshes) {
        const meta = (root as unknown as { _internalMetadata?: { gltf?: Record<string, unknown> } })._internalMetadata
            ?.gltf?.['KHR_materials_variants'] as
            { variants?: Record<string, Array<{ mesh: AbstractMesh; material: Material }>> } | undefined;
        if (!meta?.variants) continue;
        for (const [variant, entries] of Object.entries(meta.variants)) {
            const byMesh = out.get(variant) ?? new Map<string, Material>();
            for (const e of entries) byMesh.set(e.mesh.name.slice(e.mesh.name.indexOf(':') + 1), e.material);
            out.set(variant, byMesh);
        }
    }
    return out;
}
