// Estanques y pesca en pantalla (Slice 05): superficie de agua con brillo que
// ondula, corcho con sedal hasta la mano del jugador, temblor en el amago,
// hundimiento y anillos al picar, y salpicadura al sacar el pez.
import {
    Color3,
    Matrix,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    TransformNode,
    Vector3,
    VertexBuffer,
    VertexData,
    type LinesMesh,
    type Scene,
    type Texture,
} from '@babylonjs/core';
import type { GameEvent } from '../sim/events';
import type { World } from '../sim/world';
import { staticMesh, staticTexture } from './staticModels';
import { PondKit } from './pondKit';
import { fishSpecies, PondFish } from './pondFish';

/** Color del agua en la orilla (clara, deja ver el fondo) y en el centro (honda y oscura). */
const SHALLOW = [0.32, 0.62, 0.58, 0.45] as const;
const DEEP = [0.03, 0.14, 0.2, 0.93] as const;

/** Color de un vértice del estanque según lo lejos que está del centro (0 centro, 1 orilla). */
export function pondColor(t: number): [number, number, number, number] {
    const k = Math.min(1, Math.max(0, t)) ** 0.8;
    return [0, 1, 2, 3].map((i) => DEEP[i]! + (SHALLOW[i]! - DEEP[i]!) * k) as [number, number, number, number];
}
import { pondWaterLevel, type HeightField, type PondDef, type TerrainDef } from '../world/terrain';
import { pondBounds, pondReach, type PondShape } from '../world/pondShape';

/** Corte de un rayo con la superficie del primer estanque que atraviesa (mira hacia abajo). */
export function waterPointAlongRay(
    ponds: ReadonlyArray<PondShape & { level: number }>,
    o: { x: number; y: number; z: number },
    d: { x: number; y: number; z: number },
): { x: number; y: number } | null {
    if (d.y >= -1e-6) return null;
    let best: { x: number; y: number } | null = null;
    let bestT = Infinity;
    for (const p of ponds) {
        const t = (p.level - o.y) / d.y;
        if (t <= 0 || t >= bestT) continue;
        const x = o.x + d.x * t;
        const z = o.z + d.z * t;
        if (pondReach(p, x, z) > p.radius) continue;
        best = { x, y: z };
        bestT = t;
    }
    return best;
}

/** CDX-PN1-02: metros del jugador a un banco a los que sus peces llevan modelo. */
const FISH_MODEL_RANGE = 45;
/** Más allá, el banco de peces no se dibuja ni se mueve (m). */
const SHOAL_RANGE = 90;
/** Hondura del lomo de los peces modelados bajo la lámina de agua (m). */
const FISH_DEPTH = 0.12;

interface Ring {
    mesh: Mesh;
    ttl: number;
}

/** Banco de peces en pantalla: círculo que late, onda que se abre y siluetas que nadan en corro. */
interface ShoalMark {
    node: TransformNode;
    ring: Mesh;
    ripple: Mesh;
    fish: Mesh[];
}

export class WaterView {
    private readonly surfaces: Mesh[] = [];
    private readonly waterMat: StandardMaterial;
    private readonly ripples: Texture;
    private readonly bobber: Mesh;
    private line: LinesMesh | null = null;
    private readonly rings: Ring[] = [];
    private readonly ringMat: StandardMaterial;
    private time = 0;
    /** Temblor del amago y de la picada (segundos que quedan). */
    private twitch = 0;
    private waterY = 0;
    private readonly shoalMarks = new Map<number, ShoalMark>();
    /** Piezas de los bancos, una por forma y radio: los bancos comparten su geometría (PERF-01). */
    private readonly shoalParts = new Map<string, Mesh>();
    private readonly shoalMat: StandardMaterial;
    private readonly fishMat: StandardMaterial;
    private visible = true;
    /** CDX-PN1-02: orillas, rocas y plantas del kit de Codex; se monta con el primer `sync`. */
    private kit: PondKit | null = null;
    /** CDX-PN1-02: peces modelados en lugar de las siluetas, cerca del jugador. */
    private readonly pondFish: PondFish;
    private hand = { x: 0, z: 0 };

    constructor(
        private readonly scene: Scene,
        private terrain: TerrainDef,
        private readonly ground: HeightField,
    ) {
        this.waterMat = new StandardMaterial('waterMat', scene);
        // Profundidad: el color va de claro y transparente en la orilla a oscuro en el centro,
        // y el relieve del mar (scripts/blender/mar.py) se desplaza para que el agua se mueva.
        this.waterMat.diffuseColor = new Color3(1, 1, 1);
        this.waterMat.specularColor = new Color3(0.9, 0.95, 1);
        this.waterMat.specularPower = 96;
        this.waterMat.emissiveColor = new Color3(0.02, 0.06, 0.08);
        this.waterMat.backFaceCulling = false;
        this.ripples = staticTexture(scene, 'mar_relieve');
        this.ripples.uScale = this.ripples.vScale = 1.5;
        this.waterMat.bumpTexture = this.ripples;
        this.rebuildPonds();

        const bobberMat = new StandardMaterial('bobberMat', scene);
        bobberMat.diffuseColor = new Color3(0.9, 0.2, 0.15);
        bobberMat.emissiveColor = new Color3(0.35, 0.06, 0.04);
        this.bobber = staticMesh(scene, 'c_corcho', 'bobber');
        this.bobber.material = bobberMat;
        this.bobber.isPickable = false;
        this.bobber.setEnabled(false);

        this.ringMat = new StandardMaterial('ringMat', scene);
        this.ringMat.diffuseColor = new Color3(0.85, 0.95, 1);
        this.ringMat.emissiveColor = new Color3(0.4, 0.5, 0.55);
        this.ringMat.alpha = 0.6;

        this.shoalMat = new StandardMaterial('shoalMat', scene);
        this.shoalMat.diffuseColor = new Color3(0.55, 0.95, 1);
        this.shoalMat.emissiveColor = new Color3(0.3, 0.75, 0.85);
        this.shoalMat.alpha = 0.8;
        this.fishMat = new StandardMaterial('shoalFishMat', scene);
        this.fishMat.diffuseColor = new Color3(0.02, 0.05, 0.08);
        this.fishMat.specularColor = Color3.Black();
        this.fishMat.alpha = 0.55;
        this.pondFish = new PondFish(scene);
    }

    /** Borra los círculos de bancos (modo edición: el campo nuevo puede reusar ids). */
    clearShoalMarks(): void {
        for (const m of this.shoalMarks.values()) m.node.dispose(false, false);
        this.shoalMarks.clear();
        this.pondFish.prune(new Set());
    }

    /** Copias y triángulos del kit del estanque, y peces modelados ahora (medida de coste). */
    get kitStats(): { copies: number; triangles: number; fish: number } {
        return { ...(this.kit?.stats ?? { copies: 0, triangles: 0 }), fish: this.pondFish.count };
    }

    /** Los discos de agua, uno por estanque (modo edición: se rehacen al cambiar la forma del terreno). */
    rebuildPonds(terrain?: TerrainDef): void {
        if (terrain) this.terrain = terrain;
        for (const d of this.surfaces) d.dispose(false, false);
        this.surfaces.length = 0;
        for (const p of this.terrain.ponds) {
            const radius = p.radius + p.shore * 0.6;
            if (p.lobes?.length) {
                this.surfaces.push(this.lobedSurface(p, radius));
                continue;
            }
            const disc = MeshBuilder.CreateDisc(`pond-${p.x}-${p.y}`, { radius, tessellation: 64 }, this.scene);
            const pos = disc.getVerticesData(VertexBuffer.PositionKind)!;
            const colors: number[] = [];
            for (let i = 0; i < pos.length; i += 3)
                colors.push(...pondColor(Math.hypot(pos[i]!, pos[i + 1]!) / radius));
            disc.setVerticesData(VertexBuffer.ColorKind, colors);
            disc.hasVertexAlpha = true;
            disc.rotation.x = Math.PI / 2;
            disc.position.set(p.x, pondWaterLevel(this.terrain, p), p.y);
            disc.material = this.waterMat;
            disc.isPickable = false;
            this.surfaces.push(disc);
        }
    }

    /**
     * PN1-20: estanque con lóbulos. Una rejilla de medio metro sobre la caja del agua, con el mismo
     * degradado que el disco (`pondColor`) medido con `pondReach`; los triángulos que quedan del todo
     * fuera de la orilla no se crean. El agua es una sola malla: los lóbulos no se pisan entre sí.
     */
    private lobedSurface(p: PondDef, radius: number): Mesh {
        const STEP = 0.5;
        const b = pondBounds(p, radius - p.radius + STEP);
        const nx = Math.ceil((b.x1 - b.x0) / STEP);
        const nz = Math.ceil((b.y1 - b.y0) / STEP);
        const positions: number[] = [];
        const colors: number[] = [];
        const t: number[] = [];
        for (let j = 0; j <= nz; j++)
            for (let i = 0; i <= nx; i++) {
                const x = b.x0 + i * STEP;
                const z = b.y0 + j * STEP;
                positions.push(x - p.x, 0, z - p.y);
                const k = pondReach(p, x, z) / radius;
                t.push(k);
                colors.push(...pondColor(k));
            }
        const indices: number[] = [];
        const row = nx + 1;
        const tri = (a: number, c: number, d: number): void => {
            if (t[a]! <= 1 || t[c]! <= 1 || t[d]! <= 1) indices.push(a, c, d);
        };
        for (let j = 0; j < nz; j++)
            for (let i = 0; i < nx; i++) {
                const v = j * row + i;
                tri(v, v + 1, v + 1 + row);
                tri(v, v + 1 + row, v + row);
            }
        const normals: number[] = [];
        VertexData.ComputeNormals(positions, indices, normals);
        const data = new VertexData();
        Object.assign(data, { positions, indices, normals, colors });
        const mesh = new Mesh(`pond-${p.x}-${p.y}`, this.scene);
        data.applyToMesh(mesh);
        mesh.hasVertexAlpha = true;
        mesh.position.set(p.x, pondWaterLevel(this.terrain, p), p.y);
        mesh.material = this.waterMat;
        mesh.isPickable = false;
        return mesh;
    }

    /** Círculos de los bancos de peces: aparecen, nadan y se quitan al agotarse. */
    private syncShoals(world: World): void {
        const seen = new Set<number>();
        const modelled = new Set<number>();
        for (const s of world.shoals?.list ?? []) {
            if (s.respawn > 0) continue;
            seen.add(s.id);
            let m = this.shoalMarks.get(s.id);
            if (!m) {
                m = this.buildShoal(s.id, s.radius);
                this.shoalMarks.set(s.id, m);
            }
            const spot = world.fishingSpots[s.spotId];
            const pond = spot ? this.terrain.ponds.find((p) => p.x === spot.x && p.y === spot.y) : undefined;
            const y = pond ? pondWaterLevel(this.terrain, pond) : this.ground.sample(s.x, s.y);
            m.node.position.set(s.x, y + 0.03, s.y);
            m.node.setEnabled(this.visible);
            // WIN-02: a esa distancia no se distingue (ni se dibuja: ver `buildShoal`); eran 60 piezas
            // moviéndose por toda la isla.
            if (Math.hypot(s.x - this.hand.x, s.y - this.hand.z) > SHOAL_RANGE) continue;
            const t = this.time + s.id * 1.3;
            m.ring.scaling.setAll(1 + Math.sin(t * 1.7) * 0.03);
            const k = (t * 0.45) % 1;
            m.ripple.scaling.setAll(0.25 + k * 0.75);
            m.ripple.visibility = 1 - k;
            // PN1-20: con peces en la simulación, cada silueta es un pez y se esconde si huyó o lo pescaste.
            const live = world.shoals?.fish.filter((f) => f.shoalId === s.id) ?? [];
            if (live.length) {
                // CDX-PN1-02: cerca del jugador, cada pez lleva el modelo de una especie que pica aquí a esta hora.
                const near = this.visible && Math.hypot(s.x - this.hand.x, s.y - this.hand.z) < FISH_MODEL_RANGE;
                const table = spot ? world.content.lootTables[world.night && spot.nightLootTable ? spot.nightLootTable : spot.lootTable] : undefined;
                m.fish.forEach((mesh, i) => {
                    const f = live[i];
                    const shown = !!f && (f.state === 'swim' || f.state === 'lured' || f.state === 'hooked');
                    if (f && near && table) {
                        const species = fishSpecies(f.id, table.entries);
                        if (species) {
                            modelled.add(f.id);
                            if (!shown) this.pondFish.hide(f.id);
                            else if (this.pondFish.place(f.id, species, f.x, y - FISH_DEPTH, f.y, f.heading, f.state)) {
                                mesh.setEnabled(false);
                                return;
                            }
                        }
                    }
                    mesh.setEnabled(shown);
                    if (!f || !shown) return;
                    mesh.position.set(f.x - s.x, 0, f.y - s.y);
                    mesh.rotation.y = -f.heading;
                });
                continue;
            }
            m.fish.forEach((f, i) => {
                const a = t * (0.55 + i * 0.12) + (i * Math.PI * 2) / m!.fish.length;
                const r = s.radius * (0.35 + 0.3 * Math.sin(t * 0.3 + i));
                f.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
                f.rotation.y = -a;
            });
        }
        this.pondFish.prune(modelled);
        for (const [id, m] of this.shoalMarks) {
            if (seen.has(id)) continue;
            m.node.dispose(false, false);
            this.shoalMarks.delete(id);
        }
    }

    /** Copia de una pieza que comparte su geometría con las demás; el molde queda apagado. */
    private shoalPart(name: string, shape: string, build: (name: string) => Mesh): Mesh {
        let mold = this.shoalParts.get(shape);
        if (!mold) {
            mold = build(`molde-banco:${shape}`);
            mold.isPickable = false;
            mold.setEnabled(false);
            this.shoalParts.set(shape, mold);
        }
        const copy = mold.clone(name, null, true);
        copy.setEnabled(true);
        return copy;
    }

    private buildShoal(id: number, radius: number): ShoalMark {
        const s = this.scene;
        const node = new TransformNode(`shoal${id}`, s);
        const torus = (name: string, thickness: number): Mesh =>
            this.shoalPart(name, `${thickness}:${radius}`, (n) =>
                MeshBuilder.CreateTorus(n, { diameter: radius * 2, thickness, tessellation: 48 }, s),
            );
        const ring = torus(`shoalRing${id}`, 0.05);
        const ripple = torus(`shoalRipple${id}`, 0.03);
        ring.material = this.shoalMat;
        ripple.material = this.shoalMat;
        const fish: Mesh[] = [];
        for (let i = 0; i < 4; i++) {
            const f = this.shoalPart(`shoalFish${id}:${i}`, 'pez', (n) => {
                const disc = MeshBuilder.CreateDisc(n, { radius: 0.2, tessellation: 10 }, s);
                disc.bakeTransformIntoVertices(Matrix.Scaling(1, 0.42, 1).multiply(Matrix.RotationX(Math.PI / 2)));
                return disc;
            });
            f.material = this.fishMat;
            f.parent = node;
            f.isPickable = false;
            fish.push(f);
        }
        for (const m of [ring, ripple]) {
            m.parent = node;
            m.isPickable = false;
        }
        for (const m of [ring, ripple, ...fish]) m.addLODLevel(SHOAL_RANGE, null);
        return { node, ring, ripple, fish };
    }

    /**
     * Punto bajo el cursor sobre la superficie de un estanque. El terreno baja bajo
     * el agua: el rayo contra el fondo cae desplazado respecto a lo que se ve.
     */
    pickWater(ray: { origin: Vector3; direction: Vector3 }): { x: number; y: number } | null {
        if (!this.visible) return null;
        return waterPointAlongRay(
            this.terrain.ponds.map((p) => ({
                x: p.x,
                y: p.y,
                radius: p.radius,
                lobes: p.lobes,
                level: pondWaterLevel(this.terrain, p),
            })),
            ray.origin,
            ray.direction,
        );
    }

    /** Muestra u oculta los estanques (interiores). */
    setVisible(on: boolean): void {
        for (const s of this.surfaces) s.setEnabled(on);
        this.visible = on;
        this.kit?.setVisible(on);
    }

    handleEvents(events: readonly GameEvent[]): void {
        for (const e of events) {
            if (e.type === 'fishCast') this.splash(e.x, e.y, 0.5);
            else if (e.type === 'fishNibble') this.twitch = 0.35;
            else if (e.type === 'fishBite') {
                this.twitch = 1;
                const b = this.bobber.position;
                this.splash(b.x, b.z, 0.9);
            } else if (e.type === 'fishCatch' || e.type === 'fishEscape') {
                const b = this.bobber.position;
                this.splash(b.x, b.z, e.type === 'fishCatch' ? 1.4 : 0.7);
            }
        }
    }

    /** `hand`: punto de la caña (aprox. la mano del jugador), en coordenadas del mundo. */
    sync(world: World, hand: Vector3, dt: number, rodTip: Vector3 | null = null): void {
        this.time += dt;
        this.ripples.uOffset = (this.time * 0.03) % 1;
        this.ripples.vOffset = (this.time * 0.02) % 1;
        // Brillo que ondula: la especular sube y baja muy despacio.
        this.waterMat.specularPower = 80 + Math.sin(this.time * 0.9) * 24;
        for (const r of this.rings) {
            if (r.ttl <= 0) continue;
            r.ttl -= dt;
            const k = 1 - Math.max(0, r.ttl) / 1.2;
            r.mesh.scaling.setAll(0.3 + k * 2.4);
            r.mesh.visibility = 1 - k;
            if (r.ttl <= 0) r.mesh.setEnabled(false);
        }

        this.hand = { x: hand.x, z: hand.z };
        this.kit ??= new PondKit(this.scene, this.terrain, this.ground, world.fishingSpots);
        this.kit.update(hand.x, hand.z);
        this.syncShoals(world);

        const f = world.fishing;
        if (!f) {
            this.bobber.setEnabled(false);
            this.line?.setEnabled(false);
            this.twitch = 0;
            return;
        }
        const spot = world.fishingSpots[f.spotId];
        const pond = spot ? this.terrain.ponds.find((p) => p.x === spot.x && p.y === spot.y) : undefined;
        this.waterY = pond ? pondWaterLevel(this.terrain, pond) : this.ground.sample(f.bobber.x, f.bobber.y);
        this.twitch = Math.max(0, this.twitch - dt);
        // En reposo flota y cabecea; al picar se hunde y tiembla.
        const bob = Math.sin(this.time * 2.2) * 0.025;
        const shake = this.twitch > 0 ? Math.sin(this.time * 55) * 0.05 * this.twitch : 0;
        const sink = f.state === 'bite' ? -0.12 : 0;
        this.bobber.setEnabled(true);
        this.bobber.position.set(f.bobber.x + shake, this.waterY + 0.04 + bob + sink, f.bobber.y);

        const tip = rodTip?.clone() ?? new Vector3(hand.x, hand.y + 1.1, hand.z);
        const mid = Vector3.Lerp(tip, this.bobber.position, 0.5);
        mid.y -= 0.6; // el sedal cuelga
        const pts = [
            tip,
            Vector3.Lerp(tip, mid, 0.5),
            mid,
            Vector3.Lerp(mid, this.bobber.position, 0.5),
            this.bobber.position.clone(),
        ];
        if (!this.line) {
            this.line = MeshBuilder.CreateLines('fishLine', { points: pts, updatable: true }, this.scene);
            this.line.color = new Color3(0.85, 0.85, 0.8);
            this.line.isPickable = false;
        } else {
            MeshBuilder.CreateLines('fishLine', { points: pts, instance: this.line });
        }
        this.line.setEnabled(true);
    }

    private splash(x: number, z: number, size: number): void {
        let r = this.rings.find((q) => q.ttl <= 0);
        if (!r) {
            const mesh = MeshBuilder.CreateTorus(
                `ring${this.rings.length}`,
                { diameter: 1, thickness: 0.04, tessellation: 32 },
                this.scene,
            );
            mesh.material = this.ringMat;
            mesh.isPickable = false;
            r = { mesh, ttl: 0 };
            this.rings.push(r);
        }
        r.mesh.position.set(x, this.waterY + 0.03, z);
        r.mesh.scaling.setAll(0.3 * size);
        r.mesh.setEnabled(true);
        r.ttl = 1.2;
    }
}
