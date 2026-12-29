// Enemigos y avisos (telegraph). Cada arquetipo se dibuja con el personaje
// animado de `enemy.<arquetipo>` en data/assets.json (silueta procedural o
// glTF); si no hay entrada, un humanoide con el color de `look`. El aviso es el
// área exacta que la simulación va a resolver, con un relleno que crece hasta
// el golpe, y la animación de ataque se acompasa para golpear al acabar el aviso.
// Encima de la barra, un cartel con nombre y nivel (color según la diferencia
// de nivel con el jugador; lo decide quien llama a `sync`).
import {
    Color3,
    DynamicTexture,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    TransformNode,
    Vector3,
    VertexData,
    type AbstractMesh,
    type Scene,
} from '@babylonjs/core';
import type { ShapeDef } from '../data/schema';
import type { AnimationDataDef, AssetEntry, AssetManifest } from '../data/worldSchema';
import { ENEMY_MOVE_SECONDS, moveSecondsLeft, type Enemy, type EnemyState } from '../sim/enemies';
import type { PlacedShape } from '../sim/shapes';
import type { AnimEvent } from '../world/anim';
import type { AssetCache } from './assetCache';
import { createCharacter, type CharacterModel } from './characters/characterModel';
import { inDetailRange, type DetailDef } from '../world/detail';
import { devVisual } from './devVisual';
import { starOutline } from './starOutline';
import { plateSize, type PlateSize } from './plateSize';
import { labelInView, nearShrink, stackLabels, topBarCeiling } from './labelStack';
import { VisualSlide } from './visualSlide';

interface EnemyVisual {
    model: CharacterModel;
    /** Cápsula invisible para el picking (las piezas del modelo no son pickables). */
    proxy: Mesh;
    barBg: Mesh;
    barFill: Mesh;
    height: number;
    lastState: EnemyState | null;
    /** Cartel de nombre y nivel (se crea con el primer texto). */
    plate: { mesh: Mesh; tex: DynamicTexture; mat: StandardMaterial; text: string; key: string; width: number } | null;
    /** Texto de vida "HP / maxHP" (UI-04: jefes siempre, hover para el resto). */
    healthText: { mesh: Mesh; tex: DynamicTexture; mat: StandardMaterial; text: string } | null;
}

/** Texto y color CSS del cartel de un enemigo, o null para no enseñarlo. */
export type EnemyLabel = (e: Enemy) => { text: string; color: string } | null;

export interface EnemyCharacters {
    assets: AssetManifest;
    animation: AnimationDataDef;
    cache: AssetCache;
    /** Registro de sombras (se añaden y quitan al nacer y desaparecer). */
    shadows: { addCasters(m: readonly AbstractMesh[]): void; removeCasters(m: readonly AbstractMesh[]): void };
}

interface TelegraphVisual {
    shape: PlacedShape;
    node: TransformNode;
    fill: Mesh;
}

const BAR_WIDTH = 1;
/** Altura (m) del arco de un salto. */
const LEAP_HEIGHT = 1.8;
const HEALTH_TEXT_W = 256;
const HEALTH_TEXT_H = 48;
const HEALTH_FONT_SIZE = 28;
const PLATE_H = 80;
/** Medio alto del texto del cartel, en metros. */
const PLATE_HALF = 0.22;

/** Mide el texto con el canvas real y devuelve textura, fuente y plano (J15, `plateSize.ts`). */
function measurePlate(text: string): PlateSize {
    const ctx = document.createElement('canvas').getContext('2d')!;
    return plateSize(text, (t, fontSize) => {
        ctx.font = `bold ${fontSize}px "Trebuchet MS", "Segoe UI", sans-serif`;
        return ctx.measureText(t).width;
    });
}

export class EnemyView {
    private readonly visuals = new Map<number, EnemyVisual>();
    private readonly telegraphs = new Map<number, TelegraphVisual>();
    /** Empujes y atracciones, dibujados con recorrido; `teleported` los corta. */
    readonly slide = new VisualSlide();
    private readonly slideAt = { x: 0, y: 0 };
    /** Segundos de destello por golpe recibido, por id. */
    private readonly hitFlash = new Map<number, number>();
    private readonly outlineMat: StandardMaterial;
    private readonly fillMat: StandardMaterial;
    private readonly summonMat: StandardMaterial;
    private readonly quietMat: StandardMaterial;
    private readonly barBgMat: StandardMaterial;
    private readonly barFillMat: StandardMaterial;
    private readonly healthTextMat: StandardMaterial;

    /** Eventos de animación del último `sync` (hit, cast, footstep). */
    animEvents: AnimEvent[] = [];
    private readonly proxyMat: StandardMaterial;

    /** ID del enemigo bajo el cursor (UI-04: mostrar vida al hover). */
    hoveredId: number | null = null;

    /** Piso actual de la cripta (null = fuera). Lo usa entryFor para elegir variantes. */
    dungeonFloor: number | null = null;

    constructor(
        private readonly scene: Scene,
        private readonly chars: EnemyCharacters | null = null,
    ) {
        this.proxyMat = flatMaterial(scene, 'enemyProxy', [1, 1, 1], 0);
        this.outlineMat = flatMaterial(scene, 'teleOutline', [0.95, 0.25, 0.2], 0.25);
        this.fillMat = flatMaterial(scene, 'teleFill', [1, 0.35, 0.2], 0.55);
        this.quietMat = flatMaterial(scene, 'teleQuiet', [1, 0.2, 0.15], 0.13);
        this.summonMat = flatMaterial(scene, 'teleSummon', [0.7, 0.4, 1], 0.45);
        this.barBgMat = flatMaterial(scene, 'barBg', [0.1, 0.1, 0.1], 0.8);
        this.barFillMat = flatMaterial(scene, 'barFill', [0.9, 0.2, 0.2], 1);
        this.healthTextMat = flatMaterial(scene, 'healthText', [1, 1, 1], 1);
    }

    /** Malla pickable → id de enemigo. */
    static enemyIdOf(mesh: { metadata?: unknown } | null | undefined): number | null {
        const md = mesh?.metadata as { enemyId?: number } | undefined;
        return typeof md?.enemyId === 'number' ? md.enemyId : null;
    }

    /** Modelo de un enemigo ya creado (para copiarlo en la vista previa). */
    modelRoot(id: number): TransformNode | null {
        return this.visuals.get(id)?.model.root ?? null;
    }

    private entryFor(e: Enemy): AssetEntry {
        // FA-03: si es un enemigo de cripta y hay piso activo, usar la variante por tramo.
        let key = `enemy.${e.def.id}`;
        if (this.dungeonFloor !== null && e.def.id.startsWith('cripta_')) {
            const variant = this.dungeonFloor >= 71 ? 'huaca' : this.dungeonFloor >= 31 ? 'cueva' : null;
            if (variant) {
                const variantKey = `enemy.${e.def.id}_${variant}`;
                if (this.chars?.assets[variantKey]) {
                    key = variantKey;
                }
            }
        }
        const entry = this.chars?.assets[key];
        if (entry) return entry;
        // Sin entrada en el manifiesto: humanoide con el color del arquetipo.
        const c = e.def.look.color;
        const dark: [number, number, number] = [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5];
        return {
            kind: 'procedural',
            model: 'humanoid',
            scale: e.def.look.height / 1.8,
            palettes: { default: { skin: c, cloth: dark, trim: c, hair: dark, gear: c } },
            ghost: false,
            looks: {},
            gear: {},
        };
    }

    private create(e: Enemy): EnemyVisual {
        const r = e.radius;
        if (!this.chars) throw new Error('EnemyView: faltan los datos de personajes');
        const model = createCharacter(
            this.scene,
            `enemy.${e.def.id}`,
            `enemy${e.id}`,
            this.entryFor(e),
            this.chars.animation,
            this.chars.cache,
        );
        const shadows = this.chars.shadows;
        if (model.ready) void model.ready.then(() => shadows.addCasters(model.meshes));
        else shadows.addCasters(model.meshes);
        // F20: crece o encoge un poco con el nivel (la cápsula y la barra van con él).
        if (e.size !== 1) model.root.scaling.setAll(e.size);
        const h = Math.max(model.height * e.size, 0.6);
        // Caja de clic más holgada que el cuerpo (creador 2026-11-20: «la hitbox de cada enemigo
        // debe ser más grande»); además el motor toma el enemigo más cercano al cursor.
        // Un jefe grande se marca por su bulto, no sólo por su base.
        const hitR = Math.max(r * 1.6, 0.6, h > 2.4 ? h * 0.26 : 0);
        const proxy = MeshBuilder.CreateCapsule(
            `enemyHit${e.id}`,
            { radius: hitR, height: Math.max(h * 1.15, 2 * hitR), tessellation: 8 },
            this.scene,
        );
        proxy.parent = model.root;
        proxy.position.y = h / 2 / e.size;
        proxy.material = this.proxyMat;
        proxy.isVisible = false;
        proxy.isPickable = true;
        proxy.metadata = { enemyId: e.id };

        const barBg = MeshBuilder.CreatePlane(`barBg${e.id}`, { width: BAR_WIDTH, height: 0.12 }, this.scene);
        barBg.billboardMode = Mesh.BILLBOARDMODE_ALL;
        barBg.material = this.barBgMat;
        barBg.isPickable = false;
        const barFill = MeshBuilder.CreatePlane(`barFill${e.id}`, { width: BAR_WIDTH, height: 0.1 }, this.scene);
        barFill.billboardMode = Mesh.BILLBOARDMODE_ALL;
        barFill.material = this.barFillMat;
        barFill.isPickable = false;
        const v: EnemyVisual = { model, proxy, barBg, barFill, height: h, lastState: null, plate: null, healthText: null };
        this.visuals.set(e.id, v);
        return v;
    }

    /** Posición en el mundo de una articulación del modelo de un enemigo (p. ej. su arco), o null. */
    socketOf(id: number, joint: string, out: Vector3): Vector3 | null {
        const v = this.visuals.get(id);
        return v ? v.model.socket(joint, out) : null;
    }

    /** Altura del modelo de un enemigo, o null si no está en pantalla. */
    heightOf(id: number): number | null {
        return this.visuals.get(id)?.height ?? null;
    }

    flashHit(id: number): void {
        this.hitFlash.set(id, 0.12);
    }

    /** Altura del suelo (terreno del Slice 02); sin ella, plano y = 0. */
    ground: { sample(x: number, z: number): number } | null = null;
    /** Distancias de detalle y punto desde el que se miden; sin ellos, se dibuja todo. */
    detail: DetailDef['enemies'] | null = null;
    focus: { x: number; y: number } | null = null;
    /** Cuándo se ve la barra de vida (Opciones → Juego). */
    barMode: 'siempre' | 'heridos' | 'objetivo' | 'nunca' = 'heridos';
    /** Enemigo al que apunta el jugador (para `barMode = 'objetivo'`). */
    targetId: number | null = null;

    private groundY(x: number, z: number): number {
        return this.ground ? this.ground.sample(x, z) : 0;
    }

    /** Dibuja (o redibuja si cambió) el cartel de nombre y nivel. */
    private syncPlate(
        e: Enemy,
        v: EnemyVisual,
        label: { text: string; color: string } | null,
        x: number,
        y: number,
        z: number,
    ): void {
        if (!label) {
            v.plate?.mesh.setEnabled(false);
            return;
        }
        const dims = measurePlate(label.text);
        // WIN-01: se compara con el texto, no con la clave texto|color; antes no coincidían nunca y el
        // cartel (textura y material) se recreaba en cada fotograma, ensuciando todas las mallas.
        if (!v.plate || v.plate.text !== label.text) {
            // Texto nuevo o primera vez: recrear con las dimensiones correctas.
            this.disposePlate(v);
            const tex = new DynamicTexture(
                `enemyPlateTex${e.id}`,
                { width: dims.width, height: PLATE_H },
                this.scene,
                true,
            );
            tex.hasAlpha = true;
            const mat = new StandardMaterial(`enemyPlateMat${e.id}`, this.scene);
            mat.diffuseTexture = tex;
            mat.emissiveColor = Color3.White();
            mat.disableLighting = true;
            mat.useAlphaFromDiffuseTexture = true;
            mat.backFaceCulling = false;
            const mesh = MeshBuilder.CreatePlane(
                `enemyPlate${e.id}`,
                { width: dims.planeWidth, height: (dims.planeWidth * PLATE_H) / dims.width },
                this.scene,
            );
            mesh.material = mat;
            mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
            mesh.isPickable = false;
            mesh.renderingGroupId = 1; // por encima de la hierba y las palmas, que se comían las letras
            v.plate = { mesh, tex, mat, text: label.text, key: '', width: dims.planeWidth };
        }
        const p = v.plate;
        // Redibujar si cambió el color (el texto es el mismo por el key check).
        const key = `${label.text}|${label.color}`;
        if (p.key !== key) {
            p.key = key;
            const ctx = p.tex.getContext() as CanvasRenderingContext2D;
            ctx.clearRect(0, 0, dims.width, PLATE_H);
            ctx.textAlign = 'center';
            ctx.font = `bold ${dims.fontSize}px "Trebuchet MS", "Segoe UI", sans-serif`;
            ctx.lineWidth = 7;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.strokeText(label.text, dims.width / 2, 54);
            ctx.fillStyle = label.color;
            ctx.fillText(label.text, dims.width / 2, 54);
            p.tex.update();
        }
        p.mesh.setEnabled(true);
        p.mesh.position.set(x, y, z);
    }

    private disposePlate(v: EnemyVisual): void {
        if (!v.plate) return;
        v.plate.mesh.dispose();
        v.plate.mat.dispose();
        v.plate.tex.dispose();
        v.plate = null;
    }

    /** Dibuja (o actualiza) el texto de vida "HP / maxHP" sobre la barra. */
    private syncHealthText(
        e: Enemy,
        v: EnemyVisual,
        show: boolean,
        x: number,
        y: number,
        z: number,
    ): void {
        if (!show) {
            if (v.healthText) {
                v.healthText.mesh.setEnabled(false);
            }
            return;
        }
        const hpText = `${Math.ceil(Math.max(0, e.health))} / ${Math.ceil(e.def.maxHealth)}`;
        // PERF-01: el cartel se crea una vez y el lienzo se redibuja solo si cambia la cifra
        // (antes: cada fotograma, y un cartel nuevo en cada golpe).
        let redraw = false;
        if (!v.healthText) {
            redraw = true;
            const tex = new DynamicTexture(
                `healthTextTex${e.id}`,
                { width: HEALTH_TEXT_W, height: HEALTH_TEXT_H },
                this.scene,
                true,
            );
            tex.hasAlpha = true;
            const mat = this.healthTextMat.clone(`healthTextMat${e.id}`);
            mat.diffuseTexture = tex;
            mat.emissiveColor = Color3.White();
            mat.useAlphaFromDiffuseTexture = true;
            const mesh = MeshBuilder.CreatePlane(
                `healthText${e.id}`,
                { width: 0.8, height: 0.15 },
                this.scene,
            );
            mesh.material = mat;
            mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
            mesh.isPickable = false;
            v.healthText = { mesh, tex, mat, text: hpText };
        }
        const ht = v.healthText;
        if (redraw || ht.text !== hpText) {
            ht.text = hpText;
            this.drawHealthText(ht.tex, hpText);
        }
        ht.mesh.setEnabled(true);
        ht.mesh.position.set(x, y, z);
    }

    private drawHealthText(tex: DynamicTexture, hpText: string): void {
        const ctx = tex.getContext() as CanvasRenderingContext2D;
        ctx.clearRect(0, 0, HEALTH_TEXT_W, HEALTH_TEXT_H);
        ctx.textAlign = 'center';
        ctx.font = `bold ${HEALTH_FONT_SIZE}px "Trebuchet MS", "Segoe UI", sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.strokeText(hpText, HEALTH_TEXT_W / 2, HEALTH_TEXT_H - 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(hpText, HEALTH_TEXT_W / 2, HEALTH_TEXT_H - 12);
        tex.update();
    }

    private disposeHealthText(v: EnemyVisual): void {
        if (!v.healthText) return;
        v.healthText.mesh.dispose();
        v.healthText.mat.dispose();
        v.healthText.tex.dispose();
        v.healthText = null;
    }

    sync(list: readonly Enemy[], alpha: number, frameSeconds = 0, label: EnemyLabel | null = null): void {
        this.animEvents = [];
        const seen = new Set<number>();
        let creates = this.detail?.createsPerFrame ?? Infinity;
        for (const e of list) {
            seen.add(e.id);
            let v = this.visuals.get(e.id);
            if (this.detail && this.focus) {
                const near = inDetailRange(
                    v !== undefined,
                    Math.hypot(e.pos.x - this.focus.x, e.pos.y - this.focus.y),
                    this.detail,
                );
                if (!near) {
                    if (v) this.release(e.id, v);
                    continue;
                }
            }
            if (!v) {
                if (creates <= 0) continue;
                creates--;
                v = this.create(e);
            }
            const { x, y: z } = this.slide.at(e.id, e, alpha, frameSeconds, this.slideAt);
            const dead = e.state === 'dead';
            const gone = dead && e.stateTime >= e.def.corpseSeconds;
            const m = v.model;
            m.root.setEnabled(!gone && !e.hidden);
            v.proxy.isPickable = !dead && !e.hidden;
            const gy = this.groundY(x, z);
            const left = e.current.move === 'leap' ? moveSecondsLeft(e) : null;
            const k = left === null ? 0 : 1 - left / ENEMY_MOVE_SECONDS;
            // HZ-CONTROL: el salto dibuja un arco; la simulación sólo sabe del suelo.
            m.root.position.set(x, gy + 4 * k * (1 - k) * LEAP_HEIGHT, z);
            m.root.rotation.y = -e.facing;
            if (e.state !== v.lastState) this.enterState(e, v);
            v.lastState = e.state;
            for (const ev of m.update(frameSeconds, e.state === 'pursue' ? e.def.speed : 0)) this.animEvents.push(ev);

            // Brillo según estado: el aviso parpadea, aturdido blanquea, muerto e inactivo oscurecen.
            m.setShade(dead ? 0.35 : e.state === 'idle' ? 0.8 : 1);
            m.setEmissive(0, 0, 0);
            if (e.state === 'telegraph') {
                const blink = 0.5 + 0.5 * Math.sin(e.stateTime * 30);
                m.setEmissive(0.6 * blink, 0.15 * blink, 0.05 * blink);
            } else if (e.state === 'stagger') {
                m.setEmissive(0.35, 0.35, 0.35);
            }
            const flash = this.hitFlash.get(e.id) ?? 0;
            if (flash > 0) {
                m.setEmissive(0.8, 0.8, 0.8);
                this.hitFlash.set(e.id, flash - frameSeconds);
            }

            const mode = this.barMode;
            const showBar =
                !dead &&
                !e.hidden &&
                (mode === 'siempre' ||
                    (mode === 'heridos' && e.health < e.def.maxHealth) ||
                    (mode === 'objetivo' && e.id === this.targetId));
            v.barBg.setEnabled(showBar);
            v.barFill.setEnabled(showBar);
            if (showBar) {
                const y = gy + v.height + 0.45;
                const f = Math.max(0, e.health / e.def.maxHealth);
                v.barBg.position.set(x, y, z);
                v.barFill.position.set(x, y + 0.001, z);
                v.barFill.scaling.x = Math.max(0.001, f);
            }
            // UI-04: mostrar números de vida para guardianes (siempre) y para el enemigo bajo el cursor.
            const showHealthNumbers = !dead && !e.hidden && (e.guardian || e.id === this.hoveredId);
            if (showHealthNumbers) {
                const barY = gy + v.height + 0.45;
                this.syncHealthText(e, v, true, x, barY + 0.2, z);
            } else {
                this.syncHealthText(e, v, false, x, 0, z);
            }
            this.syncPlate(e, v, dead || e.hidden || !label ? null : label(e), x, gy + v.height + 0.8, z);
            this.syncTelegraph(e);
        }
        for (const [id, v] of this.visuals) {
            if (!seen.has(id)) this.release(id, v);
        }
        this.stackPlates();
    }

    /** ROTULOS-02: los nombres de dos criaturas juntas no se pisan. */
    private stackPlates(): void {
        const camera = this.scene.activeCamera;
        const view = camera?.getViewMatrix().m;
        const plates = [...this.visuals.values()].flatMap((v) => (v.plate?.mesh.isEnabled(false) ? [v.plate] : []));
        if (!camera || !view || plates.length === 0) return;
        const upY = Math.max(0.25, view[5]!);
        const seen = plates.map(({ mesh }) => labelInView(view, mesh.position));
        const shrink = seen.map(({ depth }) => nearShrink(depth));
        plates.forEach((p, i) => p.mesh.scaling.setAll(shrink[i]!));
        const lifts = stackLabels(
            seen.map(({ across, up, scale: k }, i) => ({
                across: across * k,
                up: up * k,
                width: plates[i]!.width * shrink[i]! * k,
                below: PLATE_HALF * shrink[i]! * k,
                above: PLATE_HALF * shrink[i]! * k,
                maxDrop: 1.2 * upY * k,
            })),
            2 * upY,
            topBarCeiling(camera.fov, this.scene.getEngine().getRenderingCanvas()?.clientHeight ?? 0),
        );
        plates.forEach((p, i) => {
            const k = seen[i]!.scale;
            if (k > 0) p.mesh.position.y += lifts[i]! / k / upY;
        });
    }

    /** Quita el modelo de un enemigo: desapareció o quedó lejos. La simulación no se entera. */
    private release(id: number, v: EnemyVisual): void {
        this.chars?.shadows.removeCasters(v.model.meshes);
        v.model.dispose();
        v.barBg.dispose();
        v.barFill.dispose();
        this.disposePlate(v);
        this.disposeHealthText(v);
        this.visuals.delete(id);
        this.hitFlash.delete(id);
        this.slide.forget(id);
        this.disposeTelegraph(id);
    }

    /** Estado de la simulación → animación. El ataque se acompasa con el aviso. */
    private enterState(e: Enemy, v: EnemyVisual): void {
        const m = v.model;
        switch (e.state) {
            case 'idle':
            case 'acquire':
                m.play('idle');
                break;
            case 'pursue':
                m.play('run');
                break;
            case 'telegraph': {
                // Un hechizo (no el golpe básico) baila su danza si el modelo la tiene (La Espeja).
                const spell = e.def.spells.indexOf(e.current);
                if (spell >= 0 && m.playSpell?.(spell, e.current.telegraphSeconds)) break;
                const state = e.current.effect === 'summon' ? 'cast' : 'attack';
                const impact = m.impactTime(state) * m.clipSeconds(state);
                m.play(state, { restart: true, speed: impact / e.current.telegraphSeconds });
                break;
            }
            case 'attack':
            case 'recover':
                // Sigue el clip del aviso, ya a velocidad normal.
                if (m.state === 'attack' || m.state === 'cast') m.play(m.state, { speed: 1 });
                break;
            case 'stagger':
                m.play('hit', { restart: true });
                break;
            case 'dead':
                m.play('death');
                break;
        }
    }

    private syncTelegraph(e: Enemy): void {
        const t = e.telegraph;
        let tv = this.telegraphs.get(e.id);
        if (tv && tv.shape !== t) {
            this.disposeTelegraph(e.id);
            tv = undefined;
        }
        if (!t) return;
        if (!tv) {
            tv = this.buildTelegraph(e.id, t, e.current.effect === 'summon', this.styled(e));
            this.telegraphs.set(e.id, tv);
        }
        const progress = Math.min(1, e.stateTime / e.current.telegraphSeconds);
        setFill(tv.fill, t.def, progress);
    }

    /** ¿Pinta ya su propio aviso (HZ-ENE-01)? Entonces la mancha roja baja y solo marca el avance. */
    private styled(e: Enemy): boolean {
        return (
            devVisual().enemySpells !== 'actual' &&
            e.current.effect !== 'trap' &&
            !e.current.homing &&
            e.def.spells.includes(e.current)
        );
    }

    private buildTelegraph(id: number, s: PlacedShape, summon: boolean, styled = false): TelegraphVisual {
        const node = new TransformNode(`tele${id}`, this.scene);
        node.position.set(s.origin.x, this.groundY(s.origin.x, s.origin.y) + 0.08, s.origin.y);
        const outline = shapeMesh(this.scene, `teleOut${id}`, s.def);
        outline.parent = node;
        outline.material = styled ? this.quietMat : summon ? this.summonMat : this.outlineMat;
        const fill = shapeMesh(this.scene, `teleFill${id}`, s.def);
        fill.parent = node;
        fill.position.y += 0.01;
        fill.material = styled ? this.quietMat : summon ? this.summonMat : this.fillMat;
        if (s.def.type === 'cone') node.rotation.y = -(s.dir - (s.def.angleDeg * Math.PI) / 360);
        else node.rotation.y = -s.dir;
        return { shape: s, node, fill };
    }

    private disposeTelegraph(id: number): void {
        const tv = this.telegraphs.get(id);
        if (!tv) return;
        tv.node.dispose(false, false);
        this.telegraphs.delete(id);
    }

    dispose(): void {
        this.sync([], 0);
    }
}

/** Malla plana de la forma en el espacio local: el eje +X es la dirección del ataque. */
export function shapeMesh(scene: Scene, name: string, def: ShapeDef): Mesh {
    let m: Mesh;
    if (def.type === 'square') {
        m = MeshBuilder.CreateGround(name, { width: def.size, height: def.size }, scene);
    } else if (def.type === 'cross') {
        const a = MeshBuilder.CreateGround(`${name}A`, { width: def.arm * 2, height: def.width }, scene);
        const b = MeshBuilder.CreateGround(`${name}B`, { width: def.width, height: def.arm * 2 }, scene);
        m = Mesh.MergeMeshes([a, b], true)!;
        m.name = name;
    } else if (def.type === 'star') {
        // Estrella de 8 puntas como una sola malla, sin superposiciones: abanico desde el centro
        // sobre el contorno de `starOutline`. Sin el polígono de Babylon: necesita earcut, que no se
        // carga, y lanzaba dentro del bucle de dibujo (Estrella de vendaval congelaba el render).
        const ring = starOutline(def.arm, def.width ?? 1);
        const positions = [0, 0, 0];
        const normals = [0, 1, 0];
        for (const [x, z] of ring) positions.push(x, 0, z), normals.push(0, 1, 0);
        const indices: number[] = [];
        for (let i = 0; i < ring.length; i++) indices.push(0, 1 + ((i + 1) % ring.length), 1 + i);
        m = new Mesh(name, scene);
        const vd = new VertexData();
        vd.positions = positions;
        vd.normals = normals;
        vd.indices = indices;
        vd.applyToMesh(m);
    } else if (def.type === 'line') {
        m = MeshBuilder.CreateGround(name, { width: def.length, height: def.width }, scene);
        m.position.x = def.length / 2;
    } else {
        const radius = def.type === 'circle' ? def.radius : def.length;
        const arc = def.type === 'cone' ? Math.min(1, def.angleDeg / 360) : 1;
        // El disco nace en el plano XY empezando en +X; girado 90° en X queda en el
        // suelo y su arco avanza de +X hacia +Z, el mismo sentido que atan2 en la sim.
        m = MeshBuilder.CreateDisc(name, { radius, arc, tessellation: 48, sideOrientation: Mesh.DOUBLESIDE }, scene);
        m.rotation.x = Math.PI / 2;
    }
    m.isPickable = false;
    return m;
}

function setFill(fill: Mesh, def: ShapeDef, progress: number): void {
    const p = Math.max(0.001, progress);
    if (def.type === 'line') {
        fill.scaling.x = p;
        fill.position.x = (def.length * p) / 2;
    } else {
        fill.scaling.x = p;
        fill.scaling.y = p;
    }
}

export function flatMaterial(
    scene: Scene,
    name: string,
    rgb: [number, number, number],
    alpha: number,
): StandardMaterial {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = new Color3(...rgb);
    m.emissiveColor = new Color3(...rgb).scale(0.6);
    m.specularColor = Color3.Black();
    m.alpha = alpha;
    m.backFaceCulling = false;
    m.disableLighting = alpha < 1;
    return m;
}
