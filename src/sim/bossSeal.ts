// Protección de los jefes (creador, 2026-12-31): el jefe no recibe daño hasta que se cumple su paso
// (encender faroles, que su golpe toque una campana, arrastrarlo a un fogón, tumbar a sus guardias);
// entonces queda abierto un rato y se vuelve a proteger. Lógica pura: el mundo le cuenta dónde está
// cada uno, qué golpes avisados cayeron y cuántos guardias viven. Datos en `data/bosses.json` › `sellos`.
import bossesJson from '../../data/bosses.json';
import type { Vec2 } from '../core/vec2';
import { shapeHitsCircle, type PlacedShape } from './shapes';

export type SealKind = 'tocar' | 'golpe' | 'arrastrar' | 'guardias';
const PROPS = [
    'fogon',
    'campana',
    'bombillo',
    'farol',
    'cirio',
    'tinaja',
    'regalo',
    'nasa',
    'roca',
    'fumarola',
    'espejo',
    'nido',
    'barril',
    'ancla',
    'valvula',
    'poste',
] as const;
export type SealProp = (typeof PROPS)[number];

export interface SealStepDef {
    tipo: SealKind;
    /** Lo que se le dice al jugador. */
    texto: string;
    /** Cuántas veces hay que hacerlo (objetos tocados, golpes, guardias). */
    cantidad: number;
    /** Metros del jefe a los que salen los objetos o los guardias. */
    distancia: number;
    objeto?: SealProp;
    /** Objetos que se ponen (por lo menos `cantidad`). */
    puestos?: number;
    enOrden?: boolean;
    /** `arrastrar`: segundos junto al objeto. */
    segundos?: number;
    guardia?: string;
}

export interface SealDef {
    abiertoSegundos: number;
    rendirseSegundos: number;
    /** Parte del daño que le entra protegido (0 = ninguna). */
    deja?: number;
    /** Segundos que queda aturdido al abrirse por haber cumplido el paso. */
    aturde?: number;
    /** Solo pelea protegido como guardián de un piso: en el campo es un bicho más. */
    soloGuardian?: boolean;
    pasos: SealStepDef[];
}

/** Objeto del suelo que abre la protección. `lit` = ya usado; `next` = el que toca ahora. */
export interface SealObject {
    kind: SealProp;
    pos: Vec2;
    lit: boolean;
    next: boolean;
}

/** Radio de un objeto: para tocarlo y para que un golpe lo alcance. */
export const SEAL_OBJECT_RADIUS = 0.8;
/** Segundos desde que salen las campanas hasta que un golpe cuenta: el que ya venía en camino no vale. */
export const SEAL_BLOW_GRACE = 1.5;
/** Metros entre el cuerpo del jefe y el objeto que cuentan como «junto a él». */
export const SEAL_DRAG_REACH = 1.2;

const KINDS: readonly SealKind[] = ['tocar', 'golpe', 'arrastrar', 'guardias'];

export function parseSeals(raw: Record<string, unknown>): Map<string, SealDef> {
    const out = new Map<string, SealDef>();
    for (const [id, value] of Object.entries(raw)) {
        if (id.startsWith('_')) continue;
        const def = value as SealDef;
        const bad = (what: string): never => {
            throw new Error(`bosses.json: sellos.${id}: ${what}`);
        };
        const positive = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n) && n > 0;
        if (!positive(def.abiertoSegundos) || !positive(def.rendirseSegundos)) bad('los segundos deben ser positivos');
        if (def.deja !== undefined && !(def.deja >= 0 && def.deja < 1)) bad('«deja» va de 0 a menos de 1');
        if (def.aturde !== undefined && !positive(def.aturde)) bad('«aturde» debe ser positivo');
        if (!Array.isArray(def.pasos) || def.pasos.length === 0) bad('necesita al menos un paso');
        for (const p of def.pasos) {
            if (!KINDS.includes(p.tipo)) bad(`tipo desconocido «${p.tipo}»`);
            if (typeof p.texto !== 'string' || !p.texto) bad('el paso no dice qué hacer');
            if (!Number.isInteger(p.cantidad) || p.cantidad < 1 || !positive(p.distancia)) bad('cantidad o distancia');
            if (p.tipo === 'guardias') {
                if (typeof p.guardia !== 'string' || !p.guardia) bad('faltan los guardias');
                continue;
            }
            if (!p.objeto || !PROPS.includes(p.objeto)) bad(`objeto desconocido «${p.objeto}»`);
            if (!Number.isInteger(p.puestos) || p.puestos! < p.cantidad) bad('puestos menores que cantidad');
            if (p.tipo === 'arrastrar' && !positive(p.segundos)) bad('faltan los segundos junto al objeto');
        }
        out.set(id, def);
    }
    return out;
}

export const BOSS_SEALS: ReadonlyMap<string, SealDef> = parseSeals(
    (bossesJson as { sellos: Record<string, unknown> }).sellos,
);

/** La protección con la que pelea este enemigo, si tiene. */
export function sealOf(
    e: { def: { id: string }; guardian: boolean },
    defs: ReadonlyMap<string, SealDef> = BOSS_SEALS,
): SealDef | undefined {
    const def = defs.get(e.def.id);
    return def?.soloGuardian && !e.guardian ? undefined : def;
}

/** Lo que pasa en el mundo en este tic. */
export interface SealInput {
    boss: { pos: Vec2; radius: number };
    /** Participantes con vida. */
    players: readonly Vec2[];
    /** Ataques avisados del jefe que acaban de caer. */
    blows: readonly PlacedShape[];
    /** Guardias del paso que siguen vivos. */
    guards: number;
}

export type SealEvent = 'open' | 'gaveUp' | 'closed' | 'progress';

/** Protección de un jefe concreto, mientras dura la pelea. */
export class BossSeal {
    /** Paso en curso (sigue contando: el ciclo usa el resto). */
    private turn = 0;
    openLeft = 0;
    private waited = 0;
    private near = 0;
    done = 0;
    objects: SealObject[] = [];
    /** El mundo tiene que poner los objetos o los guardias de este paso. */
    needsSetup = true;

    constructor(readonly def: SealDef) {}

    get step(): SealStepDef {
        return this.def.pasos[this.turn % this.def.pasos.length]!;
    }

    get sealed(): boolean {
        return this.openLeft <= 0;
    }

    /** Pone los objetos del paso (vacío si son guardias). */
    setup(spots: readonly Vec2[]): void {
        const step = this.step;
        this.objects = step.objeto
            ? spots.map((pos) => ({ kind: step.objeto!, pos: { ...pos }, lit: false, next: !step.enOrden }))
            : [];
        if (step.enOrden && this.objects[0]) this.objects[0].next = true;
        this.needsSetup = false;
    }

    tick(dt: number, input: SealInput): SealEvent | null {
        if (this.openLeft > 0) {
            this.openLeft -= dt;
            if (this.openLeft > 0) return null;
            this.openLeft = 0;
            this.turn++;
            this.waited = 0;
            this.near = 0;
            this.done = 0;
            this.objects = [];
            this.needsSetup = true;
            return 'closed';
        }
        if (this.needsSetup) return null;
        this.waited += dt;
        const before = this.done;
        this.advance(dt, input);
        if (this.done >= this.step.cantidad) return this.open(1, 'open');
        if (this.waited >= this.def.rendirseSegundos) return this.open(0.5, 'gaveUp');
        return this.done > before ? 'progress' : null;
    }

    private open(share: number, why: SealEvent): SealEvent {
        this.openLeft = this.def.abiertoSegundos * share;
        for (const o of this.objects) o.next = false;
        return why;
    }

    private light(o: SealObject): void {
        o.lit = true;
        o.next = false;
        this.done++;
        if (!this.step.enOrden) return;
        const after = this.objects.find((x) => !x.lit);
        if (after) after.next = true;
    }

    private advance(dt: number, input: SealInput): void {
        const step = this.step;
        if (step.tipo === 'guardias') {
            this.done = Math.max(0, step.cantidad - input.guards);
            return;
        }
        if (step.tipo === 'arrastrar') {
            const reach = input.boss.radius + SEAL_OBJECT_RADIUS + SEAL_DRAG_REACH;
            const at = this.objects.find((o) => !o.lit && gap(o.pos, input.boss.pos) <= reach);
            this.near = at ? this.near + dt : 0;
            if (at && this.near >= step.segundos!) {
                this.near = 0;
                this.light(at);
            }
            return;
        }
        for (const o of this.objects) {
            if (o.lit || !o.next) continue;
            const hit =
                step.tipo === 'tocar'
                    ? input.players.some((p) => gap(p, o.pos) <= SEAL_OBJECT_RADIUS + 0.4)
                    : this.waited > SEAL_BLOW_GRACE &&
                      input.blows.some((b) => shapeHitsCircle(b, o.pos, SEAL_OBJECT_RADIUS));
            if (!hit) continue;
            this.light(o);
            // Uno por tic: con «en orden», el siguiente se enciende ahora y hay que ir a él.
            break;
        }
    }
}

function gap(a: Vec2, b: Vec2): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

/** `count` sitios alrededor de `at`, repartidos por igual; `place` los lleva a suelo pisable (o null). */
export function sealSpots(
    at: Vec2,
    count: number,
    radius: number,
    turn: number,
    place: (p: Vec2) => Vec2 | null,
): Vec2[] {
    const out: Vec2[] = [];
    for (let k = 0; k < count; k++) {
        const a = turn + (k / count) * Math.PI * 2;
        for (const r of [radius, radius * 0.75, radius * 0.5]) {
            const p = place({ x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r });
            if (!p || out.some((o) => gap(o, p) < SEAL_OBJECT_RADIUS * 2.5)) continue;
            out.push(p);
            break;
        }
    }
    return out;
}
