// NAV-03: el mapa de Navidad (src/world/navidad.ts). Suelo nevado, paseo, piedra de vuelta y las piezas
// de assets/models/navidad.glb con una instancia fina por sitio (un dibujo por pieza y material).
// Las luces de colores parpadean; faroles y ventanas siguen al encendido de las farolas.
import {
    Color3,
    Constants,
    Matrix,
    Mesh,
    MeshBuilder,
    PBRMaterial,
    Quaternion,
    StandardMaterial,
    TransformNode,
    Vector3,
    VertexBuffer,
    VertexData,
    type AbstractMesh,
    type Scene,
} from '@babylonjs/core';
import {
    NAVIDAD,
    guirnaldaEscala,
    navidadAltura,
    navidadArboles,
    navidadBombillos,
    navidadBocas,
    navidadBounds,
    navidadCerca,
    navidadGuirnaldas,
    navidadGuirnaldasPaseo,
    navidadLosas,
    navidadLuces,
    navidadMatas,
    navidadPiedra,
    navidadPisado,
    navidadRincon,
    navidadPiezas,
} from '../world/navidad';
import { buildCryptEntrance } from './dungeonView';
import { goldOutline } from './interactOutline';
import { modelFile } from './modelFiles';
import { OcclusionPlugin } from './occlusion';
import { staticMesh } from './staticModels';
import type { LampPost } from './vegetationView';

interface Sitio {
    x: number;
    y: number;
    yawDeg: number;
    /** Escala a lo largo del eje de la pieza (guirnaldas, cerca). */
    largo?: number;
    escala?: number;
    alto?: number;
}

/** Brillo que parpadea: material emisivo, su color de base y un desfase propio. */
interface Brillo {
    mat: { emissiveColor: Color3 };
    base: Color3;
    fase: number;
    /** true: luz de colores, parpadea siempre; false: farol o ventana, sigue a las farolas. */
    parpadea: boolean;
}

/** Colores del suelo (RGB 0–1). La nieve es crema: de noche la luz ya es azul. */
const NIEVE: Rgb = [0.93, 0.92, 0.89];
const NIEVE_SOMBRA: Rgb = [0.79, 0.83, 0.89];
const TIERRA: Rgb = [0.6, 0.5, 0.41];
const LOSA: Rgb[] = [
    [0.43, 0.4, 0.37],
    [0.62, 0.61, 0.6],
];
/** Pino de pocas caras para las lomas de fuera. */
const PINO_LEJOS = 'pino_nevado_lejos';
type Rgb = [number, number, number];
const mezcla = (a: Rgb, b: Rgb, t: number): Rgb => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
];

/** Franjas del tapete del nacimiento (RGB 0–1): rojo, crema, verde y mostaza de pollera. */
const TAPETE: Rgb[] = [
    [0.5, 0.3, 0.27],
    [0.74, 0.68, 0.58],
    [0.34, 0.42, 0.34],
    [0.66, 0.54, 0.37],
];

/** Color de lo pisado: tierra en la plaza y la de cada rincón en el suyo. */
function sueloPisado(x: number, y: number): Rgb {
    const r = navidadRincon(x, y);
    if (!r) return TIERRA;
    const propio: Rgb =
        r.rincon.alfombra && r.dist < r.rincon.radio - 2
            ? mezcla(r.rincon.suelo, TAPETE[Math.floor(r.dist / 3) % TAPETE.length]!, 0.7)
            : r.rincon.suelo;
    return mezcla(TIERRA, propio, r.peso);
}

/** Bombillos de las guirnaldas: ámbar, rojo, verde y azul. */
const BOMBILLOS: Rgb[] = [
    [1, 0.72, 0.28],
    [1, 0.22, 0.16],
    [0.3, 0.95, 0.4],
    [0.35, 0.6, 1],
];

/** Mata → nodos de flora_rebanada.glb que se reparten (los montículos los hace la vista). */
const MATAS: Record<'pasto' | 'flor' | 'arbusto', string[]> = {
    pasto: ['pasto_seco_a', 'pasto_seco_b', 'pasto_mata_c'],
    flor: ['flores_rojas_a'],
    // El matorral pesa tres veces más: uno de cada cuatro.
    arbusto: ['heliconia_a', 'heliconia_a', 'matorral_verde_a', 'heliconia_a'],
};

export class NavidadView {
    readonly root: TransformNode;
    /** Piedra de vuelta: clic = salir del mapa. */
    readonly stone: Mesh;
    /** Boca de cada mazmorra de la isla y el id de la mazmorra. */
    readonly mouths = new Map<TransformNode, string>();
    private crystal: Mesh;
    private time = 0;
    /** Farolitos de papel: la atmósfera enciende los más cercanos de noche. */
    readonly lamps: LampPost[] = navidadLuces();
    private charcos: StandardMaterial | null = null;
    /** Materiales claros del suelo y su color de día. */
    private readonly claros: Array<{ mat: StandardMaterial; dia: Color3 }> = [];
    private readonly brillos: Brillo[] = [];
    /** Materiales ya preparados (niebla, oclusión): varias piezas comparten los `nav_*`. */
    private readonly listos = new Set<unknown>();

    constructor(
        private readonly scene: Scene,
        private readonly shadows?: { addShadowCaster(m: AbstractMesh, includeDescendants?: boolean): void },
    ) {
        this.root = new TransformNode('navidad', scene);
        this.suelo();
        this.losas();
        this.monticulos();
        this.bombillos();
        this.luzEnElSuelo();
        this.hielo();
        this.bocas();

        // Piedra de vuelta: las mismas piezas que las Piedras Pintadas.
        const p = navidadPiedra();
        const stoneRoot = new TransformNode('navidad:piedra', scene);
        stoneRoot.position.set(p.x, 0.08, p.y);
        stoneRoot.parent = this.root;
        const rock = new StandardMaterial('navidad-piedra', scene);
        rock.diffuseColor = new Color3(0.55, 0.53, 0.5);
        rock.specularColor = new Color3(0.05, 0.05, 0.05);
        const lit = new StandardMaterial('navidad-cristal', scene);
        lit.diffuseColor = new Color3(0.3, 0.8, 0.9);
        lit.emissiveColor = new Color3(0.25, 0.75, 0.85);
        this.stone = staticMesh(scene, 'p_base', 'navidad:piedra-base');
        this.stone.material = rock;
        const ring = staticMesh(scene, 'p_aro', 'navidad:piedra-aro');
        ring.material = lit;
        this.crystal = staticMesh(scene, 'p_cristal', 'navidad:piedra-cristal');
        this.crystal.material = lit;
        this.crystal.position.y = 1.6;
        for (const m of [this.stone, ring, this.crystal]) {
            m.parent = stoneRoot;
            m.isPickable = m === this.stone;
        }
        this.root.setEnabled(false);
        void this.pieces();
    }

    /** Las tres bocas: la misma puerta de piedra que la Cripta, con el montículo nevado. */
    private bocas(): void {
        for (const b of navidadBocas()) {
            const root = buildCryptEntrance(
                this.scene,
                { entrance: { x: b.x, y: b.y, facingDeg: b.facingDeg, reach: 2.4 } },
                { sample: () => 0 },
                `navidadBoca:${b.dungeon}`,
                [0.86, 0.9, 0.96],
            );
            root.parent = this.root;
            for (const m of root.getChildMeshes()) goldOutline(m);
            this.mouths.set(root, b.dungeon);
        }
    }

    setVisible(on: boolean): void {
        this.root.setEnabled(on);
    }

    /** `lampsOn` 0–1: faroles y ventanas brillan de noche; las luces de colores parpadean siempre. */
    update(dt: number, lampsOn = 0): void {
        if (!this.root.isEnabled()) return;
        this.time += dt;
        this.crystal.position.y = 1.6 + Math.sin(this.time * 1.6) * 0.12;
        this.crystal.rotation.y = this.time * 0.8;
        for (const b of this.brillos) {
            const k = b.parpadea ? luzNavidad(this.time, b.fase) : 0.35 + 0.65 * lampsOn;
            b.base.scaleToRef(k, b.mat.emissiveColor);
        }
        if (this.charcos) this.charcos.alpha = 0.3 * lampsOn;
        // De noche varias farolas se suman sobre la nieve y la queman: el suelo se oscurece con ellas.
        for (const c of this.claros) {
            c.dia.scaleToRef(1 - 0.5 * lampsOn, c.mat.diffuseColor);
            // Reflejo de luna: lejos de los faroles la nieve queda azulada y se sigue viendo por dónde ir.
            c.mat.emissiveColor.set(0.05 * lampsOn, 0.065 * lampsOn, 0.115 * lampsOn);
        }
    }

    /** Terreno de una malla: plano donde se camina, lomas por fuera, con la tierra y la nieve en los vértices. */
    private suelo(): void {
        const b = navidadBounds();
        // 1 m dentro del mapa (el borde del camino se ve de cerca) y 5 m en las lomas.
        const eje = (n: number): number[] => {
            const out: number[] = [];
            for (let v = -90; v < 0; v += 5) out.push(v);
            for (let v = 0; v <= n; v++) out.push(v);
            for (let v = n + 5; v <= n + 90; v += 5) out.push(v);
            return out;
        };
        const xs = eje(b.x1 - b.x0);
        const ys = eje(b.y1 - b.y0);
        const pos: number[] = [];
        const col: number[] = [];
        const idx: number[] = [];
        ys.forEach((dy, j) =>
            xs.forEach((dx, i) => {
                const x = b.x0 + dx;
                const y = b.y0 + dy;
                pos.push(x, navidadAltura(x, y) - 0.01, y);
                const onda =
                    0.5 + 0.25 * Math.sin(dx * 0.31 + Math.sin(dy * 0.17) * 2) + 0.25 * Math.sin(dy * 0.37 + dx * 0.09);
                const c = mezcla(mezcla(NIEVE, NIEVE_SOMBRA, onda * 0.55), sueloPisado(x, y), navidadPisado(x, y));
                col.push(...c, 1);
                if (i === 0 || j === 0) return;
                const k = j * xs.length + i;
                const w = xs.length;
                idx.push(k - w - 1, k, k - w, k - w - 1, k - 1, k);
            }),
        );
        const normals: number[] = [];
        VertexData.ComputeNormals(pos, idx, normals);
        // El sentido de los triángulos se fija por la normal: el suelo siempre mira hacia arriba.
        if (normals[1]! < 0) {
            for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!];
            VertexData.ComputeNormals(pos, idx, normals);
        }
        const v = new VertexData();
        v.positions = pos;
        v.indices = idx;
        v.normals = normals;
        v.colors = col;
        const ground = new Mesh('navidad:suelo', this.scene);
        v.applyToMesh(ground);
        ground.material = this.claro('navidad-suelo', [1, 1, 1]);
        ground.isPickable = true;
        ground.receiveShadows = true;
        ground.parent = this.root;
        ground.freezeWorldMatrix();
    }

    private mate(name: string, c: Rgb): StandardMaterial {
        const m = new StandardMaterial(name, this.scene);
        m.diffuseColor = new Color3(...c);
        m.specularColor = new Color3(0.03, 0.03, 0.04);
        m.fogEnabled = false;
        return m;
    }

    /** Material de suelo: como `mate`, pero baja de tono cuando se encienden las farolas. */
    private claro(name: string, c: Rgb): StandardMaterial {
        const mat = this.mate(name, c);
        this.claros.push({ mat, dia: mat.diffuseColor.clone() });
        return mat;
    }

    /** Empedrado de la plaza y del paseo: losas bajas, unas limpias y otras con nieve. */
    private losas(): void {
        const todas = navidadLosas();
        LOSA.forEach((c, tono) => {
            const m = MeshBuilder.CreateCylinder(
                `navidad:losa-${tono}`,
                { diameterBottom: 2, diameterTop: 1.84, height: 0.09, tessellation: 6 },
                this.scene,
            );
            m.scaling.set(0.74, 1, 0.58);
            // Cantos desiguales: las esquinas de arriba y de abajo se mueven a la vez.
            const p = m.getVerticesData(VertexBuffer.PositionKind)!;
            for (let i = 0; i < p.length; i += 3) {
                if (Math.hypot(p[i]!, p[i + 2]!) < 0.1) continue;
                const lado = Math.round((Math.atan2(p[i + 2]!, p[i]!) / Math.PI) * 3 + 6) % 6;
                const k = [1.06, 0.86, 1.1, 0.94, 1.08, 0.84][(lado + tono * 2) % 6]!;
                p[i]! *= k;
                p[i + 2]! *= k;
            }
            m.setVerticesData(VertexBuffer.PositionKind, p);
            m.position.y = 0.015;
            m.bakeCurrentTransformIntoVertices();
            m.convertToFlatShadedMesh();
            m.material = this.claro(`navidad-losa-${tono}`, c);
            const sitios = todas.filter((l) => l.tono === tono);
            this.reparte(
                m,
                sitios.map((l) => ({ x: l.x, y: l.y, yawDeg: l.rotDeg, escala: l.escala })),
                false,
            );
            // Cada piedra con su tono, para que no parezca un tablero.
            const c4 = new Float32Array(sitios.length * 4);
            sitios.forEach((l, i) => {
                const v = 0.78 + 0.34 * Math.abs(Math.sin(l.x * 12.9 + l.y * 78.2));
                c4.set([v, v * 0.985, v * 0.96, 1], i * 4);
            });
            if (sitios.length) m.thinInstanceSetBuffer('color', c4, 4, true);
        });
    }

    /** Nieve apartada a los lados del camino y contra las casitas. */
    private monticulos(): void {
        const m = MeshBuilder.CreateSphere('navidad:monticulo', { diameter: 2, segments: 3, slice: 0.5 }, this.scene);
        m.scaling.set(0.95, 0.24, 0.62);
        m.bakeCurrentTransformIntoVertices();
        // Normales casi verticales: se lee como nieve amontonada y no como una piedra redonda.
        const n = m.getVerticesData(VertexBuffer.NormalKind)!;
        for (let i = 0; i < n.length; i += 3) {
            const v = new Vector3(n[i]! * 0.3, 1, n[i + 2]! * 0.3).normalize();
            [n[i], n[i + 1], n[i + 2]] = [v.x, v.y, v.z];
        }
        m.setVerticesData(VertexBuffer.NormalKind, n);
        m.material = this.claro('navidad-monticulo', NIEVE);
        const sitios: Sitio[] = navidadMatas()
            .filter((t) => t.tipo === 'monticulo')
            .map((t) => ({ x: t.x, y: t.y, yawDeg: t.rotDeg, escala: t.escala }));
        // Contra la pared trasera de cada casita, que es lo primero que se ve al llegar.
        for (const c of NAVIDAD.casitas) {
            const a = (c.rotDeg * Math.PI) / 180;
            for (const lado of [-2.6, -0.9, 1.1, 2.9])
                sitios.push({
                    x: NAVIDAD.origen.x + c.x - Math.sin(a) * 3 + Math.cos(a) * lado,
                    y: NAVIDAD.origen.y + c.y + Math.cos(a) * 3 + Math.sin(a) * lado,
                    yawDeg: -c.rotDeg,
                    escala: 1.15 + 0.25 * Math.sin(lado * 7 + c.rotDeg),
                });
        }
        this.reparte(m, sitios, false);
    }

    /** Bombillos de colores en las guirnaldas de tela: cuatro mallas, una por color, con su parpadeo. */
    private bombillos(): void {
        const todos = navidadBombillos();
        BOMBILLOS.forEach((c, k) => {
            const m = MeshBuilder.CreatePolyhedron(`navidad:bombillo-${k}`, { type: 1, size: 0.05 }, this.scene);
            const mat = this.mate(`navidad-bombillo-${k}`, [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4]);
            mat.emissiveColor = new Color3(...c);
            m.material = mat;
            this.brillos.push({ mat, base: mat.emissiveColor.clone(), fase: k * 1.9 + 0.6, parpadea: true });
            this.reparte(
                m,
                todos
                    .filter((_, i) => i % BOMBILLOS.length === k)
                    .map((b) => ({ x: b.x, y: b.z, yawDeg: 0, alto: b.y })),
                false,
            );
        });
    }

    /** Charco cálido bajo cada luz: solo hay 6 luces reales a la vez y las demás dejarían la nieve azul. */
    private luzEnElSuelo(): void {
        const m = MeshBuilder.CreateDisc('navidad:charco', { radius: 1, tessellation: 24 }, this.scene);
        m.rotation.x = Math.PI / 2;
        m.bakeCurrentTransformIntoVertices();
        const p = m.getVerticesData(VertexBuffer.PositionKind)!;
        const c: number[] = [];
        for (let i = 0; i < p.length; i += 3) c.push(1, 1, 1, Math.hypot(p[i]!, p[i + 2]!) < 0.5 ? 1 : 0);
        m.setVerticesData(VertexBuffer.ColorKind, c);
        m.hasVertexAlpha = true;
        const mat = this.mate('navidad-charco', [0, 0, 0]);
        mat.emissiveColor = new Color3(1, 0.78, 0.54);
        mat.disableLighting = true;
        mat.alphaMode = Constants.ALPHA_ADD;
        mat.disableDepthWrite = true;
        mat.backFaceCulling = false;
        mat.alpha = 0;
        this.charcos = mat;
        m.material = mat;
        this.reparte(
            m,
            navidadLuces().map((l, i) => ({ x: l.x, y: l.z, yawDeg: 0, escala: l.radio, alto: 0.03 + i * 0.0006 })),
            false,
        );
        m.receiveShadows = false;
    }

    /** Puntas de hielo alrededor del rincón del frío, fuera del claro para no cerrar el paso. */
    private hielo(): void {
        const r = NAVIDAD.rincones.find((k) => k.id === 'frio');
        if (!r) return;
        const m = MeshBuilder.CreateCylinder(
            'navidad:hielo',
            { diameterBottom: 0.62, diameterTop: 0.06, height: 2, tessellation: 5 },
            this.scene,
        );
        m.position.y = 0.9;
        m.bakeCurrentTransformIntoVertices();
        m.convertToFlatShadedMesh();
        m.material = this.mate('navidad-hielo', [0.55, 0.78, 0.92]);
        (m.material as StandardMaterial).emissiveColor = new Color3(0.08, 0.16, 0.24);
        const sitios: Sitio[] = [];
        for (let i = 0; i < 26; i++) {
            const a = (i / 26) * 2 * Math.PI;
            // Libre el lado por donde se entra (oeste) y el de la boca (este).
            if (Math.abs(Math.sin(a)) < 0.35) continue;
            for (let k = 0; k < 3; k++) {
                const d = r.radio + 0.6 + k * 0.55;
                sitios.push({
                    x: NAVIDAD.origen.x + r.x + Math.cos(a + k * 0.03) * d,
                    y: NAVIDAD.origen.y + r.y + Math.sin(a + k * 0.03) * d,
                    yawDeg: i * 47 + k * 80,
                    escala: 0.45 + 0.75 * Math.abs(Math.sin(i * 5.3 + k * 2.1)),
                });
            }
        }
        this.reparte(m, sitios, true);
    }

    /** Las piezas de navidad.glb y las que presta el resto del juego, un archivo cada vez. */
    private async pieces(): Promise<void> {
        const porArchivo = new Map<string, Map<string, Sitio[]>>();
        const pon = (glb: string, nodo: string, s: Sitio): void => {
            const nodos = porArchivo.get(glb) ?? new Map<string, Sitio[]>();
            porArchivo.set(glb, nodos);
            nodos.set(nodo, [...(nodos.get(nodo) ?? []), s]);
        };
        // Como la barriada: la fachada está en −Y de Blender y rotDeg cuenta desde −Z.
        for (const p of navidadPiezas()) pon('navidad', p.modelo, { x: p.x, y: p.y, yawDeg: p.rotDeg + 180 });
        // La guirnalda va de 0 a 6 m por la X de Blender, que llega como −x: se gira hacia el farol siguiente.
        for (const g of [...navidadGuirnaldas(), ...navidadGuirnaldasPaseo()])
            pon('navidad', 'guirnalda', {
                x: g.desde.x,
                y: g.desde.y,
                yawDeg: (Math.atan2(g.hasta.y - g.desde.y, -(g.hasta.x - g.desde.x)) * 180) / Math.PI,
                largo: guirnaldaEscala(g),
            });
        // CDX-NAV-02: el pino detallado, también en la primera fila de fuera, que se ve pegada a la cerca.
        const b = navidadBounds();
        for (const a of navidadArboles()) {
            const cerca = a.x > b.x0 - 5 && a.x < b.x1 + 5 && a.y > b.y0 - 5 && a.y < b.y1 + 5;
            pon('navidad', cerca ? 'pino_nevado' : PINO_LEJOS, {
                x: a.x,
                y: a.y,
                yawDeg: a.rotDeg,
                escala: a.escala,
                alto: a.alto,
            });
        }
        const o = NAVIDAD.origen;
        for (const d of NAVIDAD.decorado)
            pon(d.glb, d.modelo, {
                x: o.x + d.x,
                y: o.y + d.y,
                yawDeg: d.rotDeg + 180,
                ...(d.escala ? { escala: d.escala } : {}),
            });
        for (const f of NAVIDAD.fogatas) pon('utileria', 'prop_fogata', { x: o.x + f.x, y: o.y + f.y, yawDeg: 0 });
        for (const c of navidadCerca())
            pon('caminos_rurales', 'camino_cerca_4m', { x: c.x, y: c.y, yawDeg: c.rotDeg, largo: c.largo });
        navidadMatas().forEach((m, i) => {
            if (m.tipo === 'monticulo') return;
            const nodos = MATAS[m.tipo];
            pon('flora_rebanada', nodos[i % nodos.length]!, {
                x: m.x,
                y: m.y,
                yawDeg: m.rotDeg,
                escala: m.escala * (m.tipo === 'flor' ? 1.5 : 1),
            });
        });
        await Promise.all([...porArchivo].map(([glb, sitios]) => this.archivo(glb, sitios)));
    }

    private async archivo(glb: string, sitios: ReadonlyMap<string, Sitio[]>): Promise<void> {
        let container: Awaited<ReturnType<typeof modelFile>>;
        try {
            container = await modelFile(this.scene, glb);
        } catch (e) {
            console.warn(`[navidad] no se pudo cargar ${glb}.glb`, e);
            return;
        }
        const entries = container.instantiateModelsToScene((n) => `navidad:${n}`, true, { doNotInstantiate: true });
        for (const g of entries.animationGroups) g.stop();
        const porNodo = new Map<string, Mesh[]>();
        const sobran: Mesh[] = [];
        for (const node of entries.rootNodes)
            for (const m of [node, ...node.getChildMeshes(false)]) {
                const mesh = m as Mesh;
                if (typeof mesh.getTotalVertices !== 'function' || mesh.getTotalVertices() === 0) continue;
                // Los primitivos de un nodo con varios materiales llegan como hijos «nodo_primitive0…».
                const nodo = mesh.name.replace(/^navidad:/, '').replace(/_primitive\d+$/, '');
                porNodo.set(nodo, [...(porNodo.get(nodo) ?? []), mesh]);
            }
        let fase = 0.4;
        const vistos = new Set<unknown>();
        for (const [nodo, meshes] of porNodo) {
            const list = sitios.get(nodo);
            if (!list?.length) {
                sobran.push(...meshes);
                continue;
            }
            // Las matas no dan sombra (son cientos y muy bajas) y los pinos de las lomas tampoco.
            for (const m of meshes) this.instance(m, list, glb !== 'flora_rebanada' && nodo !== PINO_LEJOS);
            for (const m of meshes) {
                const mat = m.material;
                if (!mat || vistos.has(mat) || !('emissiveColor' in mat)) continue;
                vistos.add(mat);
                const name = mat.name
                    .split(':')
                    .pop()!
                    .replace(/^Clone of /, '');
                const e = (mat as unknown as { emissiveColor: Color3 }).emissiveColor;
                if (e.r + e.g + e.b < 0.05) continue;
                const parpadea = name.startsWith('nav_luz_') || name === 'Lumbre';
                if (!parpadea && !/^nav_(ventana|papel_)/.test(name)) continue;
                this.brillos.push({
                    mat: mat as unknown as { emissiveColor: Color3 },
                    base: e.clone(),
                    fase: fase++ * 1.7,
                    parpadea,
                });
            }
        }
        for (const m of sobran) m.dispose(false, false);
        for (const node of entries.rootNodes) node.dispose(true, false);
    }

    /** La malla horneada en coordenadas de la pieza, con una instancia fina por sitio. */
    private instance(m: Mesh, list: readonly Sitio[], sombra: boolean): void {
        const world = m.computeWorldMatrix(true).clone();
        m.setParent(null);
        m.position.setAll(0);
        m.rotationQuaternion = null;
        m.rotation.setAll(0);
        m.scaling.setAll(1);
        m.makeGeometryUnique();
        // Ver BarriadaView.instance: la escala −1 del glTF ya da vuelta las caras al hornear.
        m.bakeTransformIntoVertices(world);
        if (m.material && !this.listos.has(m.material)) {
            this.listos.add(m.material);
            m.material.fogEnabled = false;
            new OcclusionPlugin(m.material);
            // Con la caída física las farolas no llegan a las piezas y de noche salían negras.
            if (m.material instanceof PBRMaterial) m.material.usePhysicalLightFalloff = false;
            // Los banderines son láminas finas: se ven por los dos lados.
            if (m.material.name.includes('pollera')) m.material.backFaceCulling = false;
        }
        this.reparte(m, list, sombra);
    }

    /** Una instancia fina de la malla (ya en coordenadas de la pieza) por sitio. */
    private reparte(m: Mesh, list: readonly Sitio[], sombra: boolean): void {
        if (list.length === 0) return m.dispose(false, false);
        const mats = new Float32Array(list.length * 16);
        const m4 = new Matrix();
        const q = new Quaternion();
        const sc = new Vector3();
        const t = new Vector3();
        list.forEach((s, i) => {
            Quaternion.RotationYawPitchRollToRef((s.yawDeg * Math.PI) / 180, 0, 0, q);
            const e = s.escala ?? 1;
            sc.set(e * (s.largo ?? 1), e, e);
            t.set(s.x, s.alto ?? 0, s.y);
            Matrix.ComposeToRef(sc, q, t, m4);
            m4.copyToArray(mats, i * 16);
        });
        m.parent = this.root;
        m.isPickable = false;
        m.thinInstanceSetBuffer('matrix', mats, 16, true);
        m.thinInstanceRefreshBoundingInfo(false);
        m.receiveShadows = true;
        if (sombra) this.shadows?.addShadowCaster(m, false);
        m.freezeWorldMatrix();
    }
}

/** Parpadeo de las luces de colores: dos ondas lentas desfasadas, nunca del todo apagadas (0,25–1). */
export function luzNavidad(t: number, fase: number): number {
    const a = 0.5 + 0.5 * Math.sin(t * 2.1 + fase);
    const b = 0.5 + 0.5 * Math.sin(t * 0.7 + fase * 2.3);
    return 0.25 + 0.75 * Math.max(a, b * b);
}
