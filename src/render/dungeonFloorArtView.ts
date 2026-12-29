// MAZ-DISENO-01: malla del dibujo del suelo (`src/world/dungeonFloorArt.ts`): una sola, con el color y la
// opacidad en los vértices, un dedo por encima de las losas.
import {
    Color3,
    Constants,
    Mesh,
    RawTexture,
    StandardMaterial,
    Texture,
    VertexData,
    type Scene,
} from '@babylonjs/core';
import type { Rgb } from '../data/dungeonSchema';
import type { DungeonFloor } from '../world/dungeon';
import { floorArt, type FloorTone } from '../world/dungeonFloorArt';
import { cloudNoise } from './dungeonFog';
import { MAX_SCENE_LIGHTS } from './sceneLights';

/** Altura (m): por encima de la losa y por debajo de avisos, sombras de hechizo y objetos. */
const ART_LIFT = 0.012;
/** Opacidad del trazo entero: deja ver la losa y sus juntas. */
const PAINT_ALPHA = 0.8;
/** Piedra incrustada, no pintura fresca: el color se apaga hacia su gris y se oscurece. */
const MUTE = 0.2;
const DIM = 0.86;
/** Desgaste: metros que cubre el ruido y lo que queda del trazo donde más se ha pisado. */
const WEAR_METERS = 9;
const WEAR_LEFT = 0.5;
const WEAR_SIZE = 128;

function aged(c: Rgb): Rgb {
    const grey = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    return c.map((v) => (v + (grey - v) * MUTE) * DIM) as Rgb;
}

/** Máscara del desgaste (en el alfa). */
function wearTexture(scene: Scene): RawTexture {
    const noise = cloudNoise(WEAR_SIZE);
    const data = new Uint8Array(noise.length * 4).fill(255);
    noise.forEach((v, i) => {
        const t = Math.max(0, Math.min(1, (v / 255 - 0.34) / 0.2));
        data[i * 4 + 3] = Math.round(255 * (WEAR_LEFT + (1 - WEAR_LEFT) * t * t * (3 - 2 * t)));
    });
    const t = RawTexture.CreateRGBATexture(
        data,
        WEAR_SIZE,
        WEAR_SIZE,
        scene,
        true,
        false,
        Texture.TRILINEAR_SAMPLINGMODE,
        Constants.TEXTURETYPE_UNSIGNED_BYTE,
    );
    t.hasAlpha = true;
    return t;
}

/** Colores del dibujo: los de la arena, los del tema o, a falta de ellos, sacados de la luz del tema. */
export function artColors(floor: Pick<DungeonFloor, 'theme' | 'def'>, torch: Rgb): Record<FloorTone, Rgb> {
    const th = floor.theme;
    const light = th.torchColor ?? torch;
    const accent = th.accent ?? (light.map((v, i) => Math.min(1, v * 0.42 + th.floor[i]! * 0.3)) as Rgb);
    const pale = accent.map((v) => Math.min(1, v * 0.45 + 0.5)) as Rgb;
    const [a, b] = floor.def.arena?.colors ?? [accent, pale];
    return { 0: aged(a), 1: aged(b), 2: [0.03, 0.03, 0.03], 3: accent.map((v) => v * 0.7) as Rgb };
}

export function buildFloorArt(
    scene: Scene,
    floor: DungeonFloor,
    torch: Rgb,
    skip: (c: number, r: number) => boolean,
): Mesh | null {
    const art = floorArt(floor, skip);
    if (art.tones.length === 0) return null;
    const colors = artColors(floor, torch);
    const n = art.tones.length * 3;
    const positions = new Float32Array(n * 3);
    const normals = new Float32Array(n * 3);
    const uvs = new Float32Array(n * 2);
    const rgba = new Float32Array(n * 4);
    const indices = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
        const tone = art.tones[Math.floor(i / 3)]!;
        positions.set([art.vertices[i * 3]!, 0, art.vertices[i * 3 + 1]!], i * 3);
        normals[i * 3 + 1] = 1;
        uvs.set([art.vertices[i * 3]! / WEAR_METERS, art.vertices[i * 3 + 1]! / WEAR_METERS], i * 2);
        rgba.set([...colors[tone], art.vertices[i * 3 + 2]! * (tone < 2 ? PAINT_ALPHA : 1)], i * 4);
        indices[i] = i;
    }
    const mesh = new Mesh('dFloorArt', scene);
    const data = new VertexData();
    data.positions = positions;
    data.normals = normals;
    data.uvs = uvs;
    data.colors = rgba;
    data.indices = indices;
    data.applyToMesh(mesh);
    mesh.hasVertexAlpha = true;
    mesh.position.y = ART_LIFT;
    const mat = new StandardMaterial('dFloorArtMat', scene);
    mat.diffuseColor = Color3.White();
    mat.specularColor = Color3.Black();
    mat.opacityTexture = wearTexture(scene);
    mat.maxSimultaneousLights = MAX_SCENE_LIGHTS;
    mat.backFaceCulling = false;
    mat.zOffset = -1;
    mat.freeze();
    mesh.material = mat;
    mesh.receiveShadows = true;
    mesh.isPickable = false;
    // Lo transparente se ordena por distancia al centro de la malla: el suelo va siempre el primero.
    mesh.alphaIndex = -100;
    return mesh;
}
