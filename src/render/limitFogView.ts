// Banco de niebla sobre lo que se ve pero no se pisa: las fronteras con Costa Rica y Colombia.
// Varias láminas pegadas al relieve, cada una más alta y más adentro. Lejos de un límite no existe.
import {
    Color3,
    Constants,
    Effect,
    Mesh,
    RawTexture,
    ShaderMaterial,
    Texture,
    VertexBuffer,
    VertexData,
    type Scene,
    type TransformNode,
} from '@babylonjs/core';
import { limitBank, limitField, limitOrigin } from '../world/limitFog';
import { cloudNoise } from './dungeonFog';

const NOISE_SIZE = 64;

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute float fade;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vWorld;
varying float vFade;
void main() {
  vec4 w = world * vec4(position, 1.0);
  vWorld = w.xyz;
  vFade = fade;
  gl_Position = viewProjection * w;
}`;

const FRAGMENT = `
precision highp float;
varying vec3 vWorld;
varying float vFade;
uniform sampler2D noiseMap;
uniform vec3 haze;
uniform float time;
void main() {
  // Cada altura mira otro trozo del ruido: las láminas no se repiten una encima de otra.
  vec2 p = vWorld.xz + vWorld.y * vec2(1.7, -1.1);
  float slow = texture2D(noiseMap, p * 0.009 + vec2(time * 0.004, -time * 0.003)).r;
  float body = texture2D(noiseMap, p * 0.026 + vec2(-time * 0.007, time * 0.005) + slow * 0.3).r;
  float curl = texture2D(noiseMap, p * 0.061 + vec2(time * 0.010, time * 0.006) - slow * 0.4 + body * 0.12).r;
  float puff = body * 0.6 + curl * 0.4;
  float a = smoothstep(0.0, 1.0, vFade + (puff - 0.5) * 0.9 * step(0.001, vFade));
  float crest = smoothstep(0.3, 0.72, puff);
  gl_FragColor = vec4(haze * mix(0.46, 1.0, crest) * (0.88 + slow * 0.24), a);
}`;

export class LimitFogView {
    private meshes: Mesh[] = [];
    private veil: ShaderMaterial | null = null;
    private solid: ShaderMaterial | null = null;
    private noise: RawTexture | null = null;
    private shown = '';
    private time = 0;

    constructor(
        private readonly scene: Scene,
        private readonly outside: (x: number, z: number) => boolean,
        private readonly height: (x: number, z: number) => number,
        private readonly parent: TransformNode,
    ) {}

    update(x: number, z: number, dt: number): void {
        this.time += dt;
        const o = limitOrigin(x, z);
        const key = `${o.x0}:${o.z0}`;
        if (key === this.shown) return;
        this.shown = key;
        for (const m of this.meshes) m.dispose();
        this.meshes = [];
        const field = limitField(this.outside, o.x0, o.z0);
        if (!field) return;
        const bank = limitBank(field, this.height);
        // Lo macizo se dibuja como cualquier cosa opaca: tapa las matas y también su contorno.
        if (bank.solid.length) this.add(bank, bank.solid, (this.solid ??= this.build(false)));
        if (bank.veil.length) this.add(bank, bank.veil, (this.veil ??= this.build(true)));
    }

    private add(bank: { positions: number[]; fade: number[] }, indices: number[], material: ShaderMaterial): void {
        const mesh = new Mesh('limitFog', this.scene);
        const data = new VertexData();
        data.positions = bank.positions;
        data.indices = indices;
        data.applyToMesh(mesh);
        mesh.setVerticesBuffer(new VertexBuffer(this.scene.getEngine(), bank.fade, 'fade', { stride: 1 }));
        mesh.parent = this.parent;
        mesh.isPickable = false;
        mesh.material = material;
        this.meshes.push(mesh);
    }

    private build(veil: boolean): ShaderMaterial {
        Effect.ShadersStore['limitFogVertexShader'] = VERTEX;
        Effect.ShadersStore['limitFogFragmentShader'] = FRAGMENT;
        this.noise ??= RawTexture.CreateRTexture(
            cloudNoise(NOISE_SIZE),
            NOISE_SIZE,
            NOISE_SIZE,
            this.scene,
            false,
            false,
            Texture.BILINEAR_SAMPLINGMODE,
            Constants.TEXTURETYPE_UNSIGNED_BYTE,
        );
        this.noise.wrapU = this.noise.wrapV = Texture.WRAP_ADDRESSMODE;
        const m = new ShaderMaterial('limitFogMat', this.scene, 'limitFog', {
            attributes: ['position', 'fade'],
            uniforms: ['world', 'viewProjection', 'haze', 'time'],
            samplers: ['noiseMap'],
            needAlphaBlending: veil,
        });
        m.setTexture('noiseMap', this.noise);
        m.disableDepthWrite = veil;
        m.backFaceCulling = false;
        const haze = new Color3();
        m.onBindObservable.add(() => {
            const e = m.getEffect();
            if (!e) return;
            // El color del aire a esa hora, algo más claro: de noche no brilla y de día es bruma.
            const f = this.scene.fogColor;
            const grey = (f.r + f.g + f.b) / 3;
            haze.set(0.07 + grey * 0.8 + f.r * 0.12, 0.09 + grey * 0.82 + f.g * 0.12, 0.09 + grey * 0.8 + f.b * 0.12);
            e.setColor3('haze', haze);
            e.setFloat('time', this.time);
        });
        return m;
    }
}
