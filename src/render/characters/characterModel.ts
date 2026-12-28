// Interfaz común de los personajes animados y fábrica que elige la
// implementación según `data/assets.json`: procedural (piezas por código) o glTF.
import type { AbstractMesh, Scene, TransformNode, Vector3 } from '@babylonjs/core';
import type { AnimationDataDef, AssetEntry, Palette } from '../../data/worldSchema';
import type { AnimEvent } from '../../world/anim';
import { lookFor, type CharacterLook } from '../../world/look';
import type { AnimState } from '../../world/rigs';
import type { AssetCache } from '../assetCache';
import { GltfCharacter } from './gltfCharacter';
import { ProceduralCharacter } from './proceduralCharacter';
import type { WorkTool } from './workAnim';

export interface PlayOptions {
    /** Multiplicador de velocidad de reproducción. */
    speed?: number;
    /** Reinicia aunque ya esté sonando (golpes repetidos). */
    restart?: boolean;
}

export interface CharacterModel {
    /** Nodo que la vista coloca en el suelo y orienta (+X local = hacia delante). */
    readonly root: TransformNode;
    /** Altura aproximada (para barras de vida). */
    readonly height: number;
    /** Mallas visibles (sombras) y la que sirve para el picking. */
    readonly meshes: readonly AbstractMesh[];
    /** Solo los que cargan aparte: se cumple cuando `meshes` ya está lleno. */
    readonly ready?: Promise<void>;
    readonly state: AnimState | null;
    /** ¿Terminó la animación actual (si no es en bucle)? */
    readonly finished: boolean;
    /** Si el modelo trae clip propio para ese estado (caminar es opcional). */
    hasClip?(state: AnimState): boolean;
    /** Velocidad natural (m/s) del clip de correr: la marcha la usa de banda. */
    readonly runSpeed?: number;
    /** Velocidad natural (m/s) del clip de caminar, si se conoce. */
    readonly walkSpeed?: number;
    /** Instante del primer evento `hit`/`cast` del clip, normalizado (para sincronizar avisos). */
    impactTime(state: AnimState): number;
    /** Duración en segundos de un clip a velocidad 1. */
    clipSeconds(state: AnimState): number;
    play(state: AnimState, opts?: PlayOptions): void;
    /**
     * Reproduce un clip extra del GLB por su nombre de pista (`MascaraOn`, un
     * emote…): una vez, y avisa al terminar. `speed` lo reproduce más despacio
     * (0,8 = un 20 % más largo, para danzas de diálogo pausadas). Devuelve false
     * si el modelo no lo tiene (o no es GLB). `loop` lo repite sin volver al reposo hasta `stopGesture`.
     */
    playNamed?(clip: string, onDone?: () => void, speed?: number, loop?: boolean): boolean;
    /** Cambia el arma por la herramienta del oficio mientras trabaja; `null` devuelve el arma. */
    setWorkTool?(tool: WorkTool | null, grip?: string): void;
    /** Punta de la herramienta en la mano, en el mundo (de ahí sale el sedal); null sin herramienta. */
    workToolTip?(): Vector3 | null;
    /** MASC-SKINS: variante de material del GLB (`KHR_materials_variants`); sin variantes no hace nada. */
    setVariant?(id: string | null): void;
    /**
     * Danza del hechizo `n` del enemigo (clips `spellClips` del GLB), acompasada al aviso; hace de
     * `cast` hasta que cambie el estado. Devuelve false si el modelo no tiene danzas.
     */
    playSpell?(n: number, telegraphSeconds: number): boolean;
    /** Gesto de reposo por id (`restGestures.ts`), sin esperar a que toque. Solo el jugador. */
    restGesture?(id: string): boolean;
    /** Hay un clip suelto (`playNamed`) en curso: la vista no debe cambiar de estado. */
    readonly gesturing?: boolean;
    /** Detiene el clip suelto en curso y vuelve al estado base. */
    stopGesture?(): void;
    /**
     * Vuelve a teñir piel, pelo y ropa sin rehacer la malla (REB-12). Cada copia tiene sus
     * materiales clonados, así que no toca a otros personajes. Sin él, hay que rehacer el modelo.
     */
    setColors?(palette: Palette): void;
    /** Avanza la animación; `moveSpeed` (m/s) ajusta la cadencia al correr. */
    update(dt: number, moveSpeed: number): AnimEvent[];
    /** Posición en el mundo de una articulación (mano, cabeza…); sin ella, el centro del cuerpo. */
    socket(joint: string, out: Vector3): Vector3;
    /** Punto de apoyo más bajo, en coordenadas del mundo (para los pasos). */
    lowestFoot(out: Vector3): Vector3;
    /** Brillo añadido a todo el personaje (golpes, avisos). */
    setEmissive(r: number, g: number, b: number): void;
    /** Multiplicador del color base (muerto, inactivo). */
    setShade(k: number): void;
    /** Pose fija por encima del clip: `ride` = sentado en la montura (piernas dobladas). Opcional. */
    setPose?(pose: 'ride' | null, mountModel?: string): void;
    /** Punto de contacto de la pelvis respecto al origen visual (en ejes del mundo). */
    riderContact?(out: Vector3): boolean;
    /** Detiene o reanuda la animación base donde estaba, para quien no se ve. Opcional. */
    setPaused?(on: boolean): void;
    /**
     * Inercia del cuerpo para las físicas secundarias (faldas, capas, pelo).
     * `accel` = aceleración lineal (m/s²), `yawRate` = velocidad de giro (rad/s).
     * Opcional: sin huesos `fis_` no hace nada.
     */
    setInertia?(accel: number, yawRate: number, dt: number): void;
    dispose(): void;
}

export function createCharacter(
    scene: Scene,
    assetId: string,
    /** Nombre único de esta copia (nodos y materiales). */
    name: string,
    entry: AssetEntry,
    anim: AnimationDataDef,
    cache: AssetCache,
    /** Paleta y aspecto (`looks`) de la clase o del PNJ; sin ellos, los `default`. */
    paletteId = 'default',
    /** Aspecto ya resuelto (p. ej. con el equipo del jugador); sin él, el de `paletteId`. */
    look?: CharacterLook,
    /** Colores elegidos por el jugador: sustituyen a la paleta de `paletteId`. */
    paletteOverride?: Palette,
): CharacterModel {
    if (entry.kind === 'procedural') {
        const palette = paletteOverride ?? entry.palettes[paletteId] ?? entry.palettes['default']!;
        return new ProceduralCharacter(
            scene,
            name,
            entry.model,
            entry.scale,
            palette,
            anim.models[entry.model],
            anim.blendSeconds,
            entry.ghost,
            look ?? lookFor(entry.looks, paletteId),
        );
    }
    return new GltfCharacter(
        scene,
        assetId,
        name,
        entry,
        cache,
        anim.blendSeconds,
        paletteOverride ?? entry.palettes[paletteId] ?? entry.palettes['default'],
        look ?? lookFor(entry.looks, paletteId),
    );
}
