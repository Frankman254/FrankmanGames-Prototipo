// Cómo se nombra cada ficha del Compendio cuando el nombre solo no basta. Puro: sin DOM.
import type { CompendiumCreature, CompendiumZone } from '../../rpg/compendium';

/** «1–10», o «zona segura» donde no hay criaturas que midan un nivel. */
export function zoneLevels(z: CompendiumZone): string {
    return z.safe || z.levelMax === 0 ? 'zona segura' : `${z.levelMin}–${z.levelMax}`;
}

/** Un sitio partido en dos trozos con el mismo nombre y nivel sale una sola vez. */
export function distinctZones(zones: readonly CompendiumZone[]): CompendiumZone[] {
    const seen = new Set<string>();
    return zones.filter((z) => {
        const key = `${z.name}|${z.levelMin}|${z.levelMax}`;
        return !seen.has(key) && !!seen.add(key);
    });
}

/** Dos criaturas que se llaman igual se distinguen por su primera zona. */
export function creatureLabel(c: CompendiumCreature, all: readonly CompendiumCreature[]): string {
    const repeated = all.some((o) => o.id !== c.id && o.name === c.name);
    return repeated && c.zones[0] ? `${c.name} · ${c.zones[0]}` : c.name;
}

/** La criatura con ese nombre; si hay varias, la que sale en `zone`. */
export function creatureNamed(
    all: readonly CompendiumCreature[],
    name: string,
    zone?: string,
): CompendiumCreature | undefined {
    const named = all.filter((c) => c.name === name);
    return named.find((c) => zone !== undefined && c.zones.includes(zone)) ?? named[0];
}
