// Bancos de peces: zonas circulares dentro de cada estanque donde se puede
// pescar. Cada banco aguanta unas cuantas capturas; al agotarse desaparece y,
// pasado un rato, sale otro en otro sitio del agua. Puro: sin DOM ni render.
// Usa su propio generador para no alterar la secuencia del resto de la simulación.
//
// PN1-20: cada banco lleva sus peces, tantos como capturas aguanta. Nadan dentro
// del círculo, uno se acerca al corcho al lanzar, pica, y si tiras pronto o tarde
// huye y vuelve pasado un rato. Contra el abuso, cada captura añade presión al
// estanque y la presión alarga la reaparición del banco.
import { Rng } from '../core/rng';
import type { Vec2 } from '../core/vec2';
import { waterCircles, waterDistance } from './navGrid';

export interface ShoalRules {
    /** Bancos activos por estanque. */
    perSpot: number;
    /** Radio del círculo en metros. */
    radius: number;
    /** Capturas que aguanta antes de agotarse. */
    charges: number;
    /** Segundos hasta que reaparece en otro punto. */
    respawnSeconds: number;
    /** PN1-20: peces con IA propia. Sin este bloque los bancos funcionan como antes. */
    fish?: FishRules;
}

export interface FishRules {
    /** Metros por segundo nadando. */
    speed: number;
    /** Segundos que tarda en volver un pez que se escapó. */
    returnSeconds: number;
    /** Presión que añade cada captura al estanque. */
    pressurePerCatch: number;
    /** Presión que se pierde por segundo. */
    pressureDecay: number;
    /** Tope del multiplicador de reaparición (1 + presión). */
    maxRespawnFactor: number;
}

export type FishState = 'swim' | 'lured' | 'hooked' | 'fled' | 'caught';

export interface Fish {
    id: number;
    shoalId: number;
    x: number;
    y: number;
    heading: number;
    state: FishState;
    /** Segundos que faltan para volver (`fled`). */
    timer: number;
    /** A dónde nada: un punto del banco o el corcho. */
    goal: Vec2;
}

export interface ShoalSpot {
    id: string;
    x: number;
    y: number;
    radius: number;
    /** PN1-20: lóbulos del estanque; los bancos también se reparten por ellos. */
    lobes?: ReadonlyArray<{ x: number; y: number; radius: number }>;
}

export interface Shoal {
    id: number;
    spotId: string;
    x: number;
    y: number;
    radius: number;
    charges: number;
    /** Segundos que faltan para reaparecer; 0 = activo. */
    respawn: number;
}

export class ShoalField {
    readonly list: Shoal[] = [];
    /** PN1-20: los peces de todos los bancos (vacío si los datos no traen `fish`). */
    readonly fish: Fish[] = [];
    /** PN1-20: presión de pesca por estanque. */
    readonly pressure: Record<string, number> = {};
    private readonly rng: Rng;

    constructor(
        private readonly spots: readonly ShoalSpot[],
        private readonly rules: ShoalRules,
        seed: number,
    ) {
        this.rng = new Rng(seed ^ 0x51f15);
        let id = 1;
        for (const spot of spots) {
            for (let i = 0; i < rules.perSpot; i++) {
                const shoal: Shoal = {
                    id: id++,
                    spotId: spot.id,
                    x: spot.x,
                    y: spot.y,
                    radius: rules.radius,
                    charges: rules.charges,
                    respawn: 0,
                };
                this.place(shoal, spot);
                this.list.push(shoal);
            }
        }
        if (rules.fish) {
            let fid = 1;
            for (const s of this.list)
                for (let i = 0; i < rules.charges; i++) {
                    const f: Fish = { id: fid++, shoalId: s.id, x: s.x, y: s.y, heading: 0, state: 'swim', timer: 0, goal: { x: s.x, y: s.y } };
                    this.scatter(f, s);
                    this.fish.push(f);
                }
        }
    }

    /** Pone el pez en un punto al azar del banco, con otro punto a donde nadar. */
    private scatter(f: Fish, s: Shoal): void {
        const p = this.inside(s);
        f.x = p.x;
        f.y = p.y;
        f.goal = this.inside(s);
        f.heading = Math.atan2(f.goal.y - f.y, f.goal.x - f.x);
    }

    private inside(s: Shoal): Vec2 {
        const a = this.rng.next() * Math.PI * 2;
        const r = Math.sqrt(this.rng.next()) * s.radius * 0.85;
        return { x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r };
    }

    /** Busca sitio dentro del agua, alejado de los demás bancos si puede. */
    private place(shoal: Shoal, spot: ShoalSpot): void {
        if (spot.lobes?.length) return this.placeInLobes(shoal, spot);
        const reach = Math.max(0, spot.radius * 0.8 - shoal.radius);
        let best: Vec2 = { x: spot.x, y: spot.y };
        let bestGap = -Infinity;
        for (let tries = 0; tries < 12; tries++) {
            const a = this.rng.next() * Math.PI * 2;
            const r = Math.sqrt(this.rng.next()) * reach;
            const p = { x: spot.x + Math.cos(a) * r, y: spot.y + Math.sin(a) * r };
            let gap = Infinity;
            for (const o of this.list)
                if (o !== shoal && o.spotId === spot.id && o.respawn <= 0)
                    gap = Math.min(gap, Math.hypot(o.x - p.x, o.y - p.y));
            if (gap > bestGap) {
                bestGap = gap;
                best = p;
            }
            if (gap >= shoal.radius * 2.2) break;
        }
        shoal.x = best.x;
        shoal.y = best.y;
    }

    /**
     * Estanque irregular: elige un círculo del agua (por área), un punto dentro, y lo acepta si el
     * banco entero queda tan dentro del agua como en un estanque redondo (0,2 × radio de margen).
     */
    private placeInLobes(shoal: Shoal, spot: ShoalSpot): void {
        const circles = waterCircles(spot);
        const area = circles.reduce((a, c) => a + c.radius * c.radius, 0);
        const margin = spot.radius * 0.2 + shoal.radius;
        let best: Vec2 = { x: spot.x, y: spot.y };
        let bestGap = -Infinity;
        for (let tries = 0; tries < 40; tries++) {
            let pick = this.rng.next() * area;
            let c = circles[0]!;
            for (const k of circles) {
                c = k;
                pick -= k.radius * k.radius;
                if (pick <= 0) break;
            }
            const a = this.rng.next() * Math.PI * 2;
            const r = Math.sqrt(this.rng.next()) * c.radius;
            const p = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
            if (waterDistance(spot, p) > -margin) continue;
            let gap = Infinity;
            for (const o of this.list)
                if (o !== shoal && o.spotId === spot.id && o.respawn <= 0)
                    gap = Math.min(gap, Math.hypot(o.x - p.x, o.y - p.y));
            if (gap > bestGap) {
                bestGap = gap;
                best = p;
            }
            if (gap >= shoal.radius * 2.2) break;
        }
        shoal.x = best.x;
        shoal.y = best.y;
    }

    tick(dt: number): void {
        for (const s of this.list) {
            if (s.respawn <= 0) continue;
            s.respawn -= dt;
            if (s.respawn > 0) continue;
            s.respawn = 0;
            s.charges = this.rules.charges;
            const spot = this.spots.find((p) => p.id === s.spotId);
            if (spot) this.place(s, spot);
            for (const f of this.fish)
                if (f.shoalId === s.id) {
                    f.state = 'swim';
                    f.timer = 0;
                    this.scatter(f, s);
                }
        }
        const fr = this.rules.fish;
        if (!fr) return;
        for (const id of Object.keys(this.pressure)) this.pressure[id] = Math.max(0, this.pressure[id]! - fr.pressureDecay * dt);
        for (const f of this.fish) this.swim(f, fr, dt);
    }

    private swim(f: Fish, fr: FishRules, dt: number): void {
        const s = this.shoal(f.shoalId);
        if (!s || f.state === 'caught' || f.state === 'hooked') return;
        if (f.state === 'fled') {
            f.timer -= dt;
            if (f.timer > 0) return;
            // Vuelve al banco desde un borde, como si regresara del fondo.
            f.state = 'swim';
            f.timer = 0;
            this.scatter(f, s);
            return;
        }
        const dx = f.goal.x - f.x;
        const dy = f.goal.y - f.y;
        const d = Math.hypot(dx, dy);
        const step = fr.speed * dt;
        if (d <= step) {
            f.x = f.goal.x;
            f.y = f.goal.y;
            // El que nada al corcho se queda rondándolo; los demás buscan otro punto.
            if (f.state === 'swim') f.goal = this.inside(s);
            return;
        }
        f.heading = Math.atan2(dy, dx);
        f.x += (dx / d) * step;
        f.y += (dy / d) * step;
    }

    private shoal(id: number): Shoal | undefined {
        return this.list.find((x) => x.id === id);
    }

    private fishById(id: number): Fish | undefined {
        return this.fish.find((x) => x.id === id);
    }

    /**
     * Al lanzar: el pez libre más cercano del banco nada hacia el corcho.
     * Devuelve su id, o null si no hay peces o todos huyeron.
     */
    lure(shoalId: number, bobber: Vec2): number | null {
        const s = this.shoal(shoalId);
        if (!s || s.respawn > 0) return null;
        let best: Fish | null = null;
        let bestD = Infinity;
        for (const f of this.fish) {
            if (f.shoalId !== shoalId || f.state !== 'swim') continue;
            const d = Math.hypot(f.x - bobber.x, f.y - bobber.y);
            if (d < bestD) {
                best = f;
                bestD = d;
            }
        }
        if (!best) return null;
        best.state = 'lured';
        best.goal = { x: bobber.x, y: bobber.y };
        return best.id;
    }

    /** Pica: el pez queda en el corcho. Sin bloque `fish` siempre pica. */
    hook(fishId: number | null): boolean {
        if (!this.rules.fish) return true;
        const f = fishId === null ? undefined : this.fishById(fishId);
        if (!f || f.state !== 'lured') return false;
        f.state = 'hooked';
        f.x = f.goal.x;
        f.y = f.goal.y;
        return true;
    }

    /** Se escapa (tiraste pronto o tarde): huye y vuelve tras `returnSeconds`. */
    escape(fishId: number | null): void {
        const fr = this.rules.fish;
        const f = fishId === null ? undefined : this.fishById(fishId);
        if (!fr || !f || (f.state !== 'lured' && f.state !== 'hooked')) return;
        f.state = 'fled';
        f.timer = fr.returnSeconds;
    }

    /** Recogiste el sedal sin más: el pez vuelve a nadar con los otros. */
    release(fishId: number | null): void {
        const f = fishId === null ? undefined : this.fishById(fishId);
        const s = f ? this.shoal(f.shoalId) : undefined;
        if (!f || !s || (f.state !== 'lured' && f.state !== 'hooked')) return;
        f.state = 'swim';
        f.goal = this.inside(s);
    }

    /** Peces que nadan ahora en el banco (para la vista y las pruebas). */
    swimming(shoalId: number): number {
        let n = 0;
        for (const f of this.fish) if (f.shoalId === shoalId && (f.state === 'swim' || f.state === 'lured' || f.state === 'hooked')) n++;
        return n;
    }

    /** Banco activo que contiene el punto. */
    at(point: Vec2): Shoal | null {
        for (const s of this.list) if (s.respawn <= 0 && Math.hypot(point.x - s.x, point.y - s.y) <= s.radius) return s;
        return null;
    }

    /** Banco activo de un estanque más cercano al punto. */
    nearest(spotId: string, point: Vec2): Shoal | null {
        let best: Shoal | null = null;
        let bestD = Infinity;
        for (const s of this.list) {
            if (s.spotId !== spotId || s.respawn > 0) continue;
            const d = Math.hypot(point.x - s.x, point.y - s.y);
            if (d < bestD) {
                best = s;
                bestD = d;
            }
        }
        return best;
    }

    /**
     * Una captura: resta una carga y, si se acaba, el banco se va. Con peces,
     * el pez pescado sale del agua y la presión del estanque alarga la reaparición.
     */
    consume(id: number, fishId: number | null = null): void {
        const s = this.list.find((x) => x.id === id);
        if (!s || s.respawn > 0) return;
        const fr = this.rules.fish;
        if (fr) {
            const f = fishId === null ? undefined : this.fishById(fishId);
            if (f) f.state = 'caught';
            this.pressure[s.spotId] = (this.pressure[s.spotId] ?? 0) + fr.pressurePerCatch;
        }
        s.charges--;
        if (s.charges > 0) return;
        const factor = fr ? Math.min(fr.maxRespawnFactor, 1 + (this.pressure[s.spotId] ?? 0)) : 1;
        s.respawn = this.rules.respawnSeconds * factor;
        for (const f of this.fish) if (f.shoalId === s.id) f.state = 'caught';
    }
}
