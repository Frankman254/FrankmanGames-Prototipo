// RUMBO-01: la marca de la orilla de Iguanera (primera pista del Socio). Una espiral grabada en
// la arena mojada, limpia, y a su lado una firma pequeña (trazos, sin texto: se lee en la tarjeta).
// Sitio y giro en `data/rpg/rumbo.json`. No se elige con el ratón: se lee al acercarse.
import { Color3, DynamicTexture, MeshBuilder, StandardMaterial, type Mesh, type Scene } from '@babylonjs/core';
import { RUMBO } from '../rpg/rumbo';

const SIZE_M = 1.8;

function markTexture(scene: Scene): DynamicTexture {
    const px = 256;
    const tex = new DynamicTexture('shoreMarkTex', { width: px, height: px }, scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, px, px);
    const c = px * 0.42;
    // Surco: sombra oscura y un borde claro desplazado, como arena removida.
    const spiral = (dx: number, dy: number, color: string, width: number): void => {
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 7; a += 0.05) {
            const r = 4 + a * 4.4;
            const x = c + dx + Math.cos(a) * r;
            const y = c + dy + Math.sin(a) * r;
            if (a === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.stroke();
    };
    spiral(1.5, 1.5, 'rgba(255,240,210,0.55)', 7);
    spiral(0, 0, 'rgba(40,28,16,0.85)', 6);
    // Firma: unos trazos pequeños y prolijos abajo a la derecha.
    ctx.beginPath();
    let x = px * 0.7;
    const y = px * 0.88;
    ctx.moveTo(x, y);
    for (let i = 0; i < 9; i++) {
        x += 6;
        ctx.quadraticCurveTo(x - 3, y - (i % 2 ? 9 : -2), x, y);
    }
    ctx.strokeStyle = 'rgba(40,28,16,0.8)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    tex.hasAlpha = true;
    tex.update();
    return tex;
}

export class ShoreMarkView {
    private readonly mesh: Mesh;

    constructor(scene: Scene, ground: { sample(x: number, z: number): number }) {
        const m = RUMBO.marca;
        this.mesh = MeshBuilder.CreateGround('shoreMark', { width: SIZE_M, height: SIZE_M }, scene);
        const mat = new StandardMaterial('shoreMarkMat', scene);
        const tex = markTexture(scene);
        mat.diffuseTexture = tex;
        mat.useAlphaFromDiffuseTexture = true;
        mat.specularColor = Color3.Black();
        mat.zOffset = -2;
        this.mesh.material = mat;
        this.mesh.isPickable = false;
        this.mesh.position.set(m.x, ground.sample(m.x, m.y) + 0.03, m.y);
        this.mesh.rotation.y = (m.rotDeg * Math.PI) / 180;
    }

    setVisible(on: boolean): void {
        this.mesh.setEnabled(on);
    }
}
