// MASC-SKINS (creador, 2026-12-22): aspecto de la mascota, solo cosmético.
// El id elegido se guarda en `ItemInstance.look` del amuleto que la invoca, como la
// apariencia de las monturas; sin él (o con uno que ya no existe) se usa el de por defecto.
// No da ventajas ni tiene precio: nada de aquí toca estadísticas.
import type { ItemDef, PetDef } from './contracts';

export interface PetSkinOption {
    id: string;
    name: string;
}

/** Mascota que invoca este objeto (un amuleto con `use.summonPet`), si tiene aspectos. */
export function skinnedPetOf(content: { pets: Record<string, PetDef> }, item: ItemDef | undefined): PetDef | null {
    if (item?.use?.kind !== 'summonPet') return null;
    const pet = content.pets[item.use.petId];
    return pet?.skins?.options.length ? pet : null;
}

export function petSkinOptions(pet: PetDef | null | undefined): PetSkinOption[] {
    return pet?.skins?.options.map((o) => ({ ...o })) ?? [];
}

export function petSkinAllowed(pet: PetDef | null | undefined, look: string): boolean {
    return !!pet?.skins?.options.some((o) => o.id === look);
}

/** Aspecto que se ve: el guardado si sigue existiendo; si no, el de por defecto (null sin aspectos). */
export function petSkinOf(pet: PetDef | null | undefined, look: string | undefined): string | null {
    if (!pet?.skins) return null;
    return look !== undefined && petSkinAllowed(pet, look) ? look : pet.skins.default;
}
