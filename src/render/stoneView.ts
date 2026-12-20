// Piedras Pintadas en el mundo: la Piedra tallada de Codex (plataforma, cuatro pilares y altar,
// CDX-BLENDER-02, revisada en CDX-BLENDER-03) con un cristal que flota y gira. Brilla más cuando el jugador ya la conoce.
// Clic = elegir destino.
import { Color3, StandardMaterial, TransformNode, type Mesh, type Scene } from '@babylonjs/core';
import { staticMesh, staticTexture } from './staticModels';
import type { StoneDef } from '../world/stones';
import { stoneIdFromMesh, stoneVisualState } from './stoneVisualLogic';

interface StoneEls {
    root: TransformNode;
    crystal: Mesh;
    phase: number;
}

/** Ladrillo y concreto del atlas de Codex (CDX-BLENDER-03); el color de vértice es casi blanco. */
export function travelStoneMaterial(scene: Scene): StandardMaterial {
    const mat = new StandardMaterial('stoneStone', scene);
    mat.diffuseTexture = staticTexture(scene, 'piedra_viaje_albedo');
    mat.bumpTexture = staticTexture(scene, 'piedra_viaje_normal');
    mat.diffuseColor = new Color3(1, 1, 1);
    mat.specularColor = new Color3(0.05, 0.05, 0.05);
    return mat;
}

export class StoneView {
    private readonly els = new Map<string, StoneEls>();
    private readonly stone: StandardMaterial;
    private readonly lit: StandardMaterial;
    private readonly dim: StandardMaterial;
    private time = 0;

    constructor(
        private readonly scene: Scene,
        private readonly ground: { sample(x: number, z: number): number },
    ) {
        this.stone = travelStoneMaterial(scene);
        this.lit = new StandardMaterial('stoneLit', scene);
        this.lit.diffuseColor = new Color3(0.3, 0.8, 0.9);
        this.lit.emissiveColor = new Color3(0.25, 0.75, 0.85);
        this.dim = new StandardMaterial('stoneDim', scene);
        this.dim.diffuseColor = new Color3(0.35, 0.4, 0.45);
        this.dim.emissiveColor = new Color3(0.08, 0.12, 0.15);
    }

    static stoneIdOf(mesh: { metadata?: unknown } | null | undefined): string | null {
        return stoneIdFromMesh(mesh);
    }

    /** Coloca las piedras (posiciones ya ajustadas al suelo caminable). */
    build(stones: readonly StoneDef[], at: (z: StoneDef) => { x: number; y: number }): void {
        for (const e of this.els.values()) e.root.dispose();
        this.els.clear();
        for (const z of stones) {
            const p = at(z);
            const root = new TransformNode(`stone_${z.id}`, this.scene);
            root.position.set(p.x, this.ground.sample(p.x, p.y), p.y);
            const md = { stoneId: z.id };
            const base = staticMesh(this.scene, 'pv_base', `stoneBase_${z.id}`);
            base.material = this.stone;
            const crystal = staticMesh(this.scene, 'pv_cristal', `stoneCrystal_${z.id}`);
            crystal.position.y = 1.6;
            for (const m of [base, crystal]) {
                m.parent = root;
                m.metadata = md;
            }
            // Sólo el cristal abre los destinos: el piso se camina y un clic en él es para andar.
            base.isPickable = false;
            crystal.isPickable = true;
            this.els.set(z.id, { root, crystal, phase: this.els.size * 1.3 });
        }
    }

    /** Dentro de una mazmorra las piedras del exterior no se ven. */
    setVisible(on: boolean): void {
        for (const e of this.els.values()) if (e.root.isEnabled() !== on) e.root.setEnabled(on);
    }

    pick(screenX: number, screenY: number): string | null {
        const hit = this.scene.pick(
            screenX,
            screenY,
            (m) => m.isPickable && m.isEnabled() && StoneView.stoneIdOf(m) !== null,
        );
        return hit?.hit ? StoneView.stoneIdOf(hit.pickedMesh) : null;
    }

    sync(dt: number, known: (id: string) => boolean): void {
        this.time += dt;
        for (const [id, e] of this.els) {
            const visual = stoneVisualState(known(id));
            const mat = visual.material === 'lit' ? this.lit : this.dim;
            // El suelo de una página lejana llega después de crear la piedra.
            e.root.position.y = this.ground.sample(e.root.position.x, e.root.position.z);
            e.crystal.material = mat;
            e.crystal.rotation.y = this.time * visual.rotationSpeed + e.phase;
            e.crystal.position.y = 1.6 + Math.sin(this.time * 1.6 + e.phase) * visual.bobAmplitude;
        }
    }
}
