// Suelo que la vista puede cambiar en caliente: el campo de alturas del mundo
// abierto o un plano a altura fija (pisos de mazmorra). Todas las vistas
// reciben este mismo objeto, así que basta con cambiar `flatHeight`.
// PN1-06: encima del terreno van los tablados de los muelles y la cubierta de la lancha en
// marcha; quien pisa (personaje, PNJ, clic) los ve, la malla del suelo no (`sampleTerrain`).
import { HeightField } from './terrain';
import { onPier, type PierDef } from './piers';

export class SwitchableHeightField extends HeightField {
    /** Altura fija del interior, o null para usar el terreno. */
    flatHeight: number | null = null;
    /** Relieve del interior (gradas), sumado a `flatHeight`. */
    relief: ((x: number, z: number) => number) | null = null;
    /** Muelles del mundo abierto y el nivel del mar en reposo al que se miden. */
    piers: readonly PierDef[] = [];
    seaLevel = 0;
    /** Cubierta de la lancha en marcha: círculo de radio `r` a altura `top`. */
    ride: { x: number; y: number; r: number; top: number } | null = null;

    constructor(base: HeightField) {
        super(base.width, base.depth, base.step, base.heights, base.originX, base.originZ, base.paging);
    }

    override sampleTerrain(x: number, z: number): number {
        if (this.flatHeight === null) return super.sample(x, z);
        return this.flatHeight + (this.relief?.(x, z) ?? 0);
    }

    override sample(x: number, z: number): number {
        const h = this.sampleTerrain(x, z);
        if (this.flatHeight !== null) return h;
        const r = this.ride;
        if (r && (x - r.x) ** 2 + (z - r.y) ** 2 <= r.r * r.r) return Math.max(h, r.top);
        for (const p of this.piers) if (onPier(p, x, z)) return Math.max(h, this.seaLevel + p.deck);
        return h;
    }
}
